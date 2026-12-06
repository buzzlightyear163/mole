import { config, fill, type IntroCue } from '../../config';
import { at, BEAT } from '../audio';
import { atlas } from '../fits';
import { clamp, easeOut3, easeOutBack, hash1, seeded } from '../util';
import { chromeGradient, DISPLAY_FONT } from './text';

/* ------------------------------------------------------------------ */
/*  Textstilar                                                          */
/* ------------------------------------------------------------------ */
type Fill = 'chrome' | 'caption' | 'serif' | 'term';
type Anim = 'pop' | 'rise' | 'type' | 'solo';
interface Style {
  font: (px: number) => string;
  size: number;
  lh: number;
  fill: Fill;
  upper?: boolean;
  anim: Anim;
  karaoke?: boolean;
}
const STYLES: Record<string, Style> = {
  chrome: { font: (p) => `400 ${p}px ${DISPLAY_FONT}`, size: 1, lh: 1.1, fill: 'chrome', anim: 'pop' },
  caption: {
    font: (p) => `italic 900 ${p}px Montserrat, "Arial Black", sans-serif`,
    size: 0.86,
    lh: 1.14,
    fill: 'caption',
    upper: true,
    anim: 'pop',
    karaoke: true,
  },
  serif: { font: (p) => `italic 400 ${p}px "Instrument Serif", Georgia, serif`, size: 1.55, lh: 0.98, fill: 'serif', anim: 'rise' },
  terminal: { font: (p) => `700 ${p}px "JetBrains Mono", ui-monospace, monospace`, size: 0.6, lh: 1.4, fill: 'term', anim: 'type' },
  punch: { font: (p) => `400 ${p}px ${DISPLAY_FONT}`, size: 1, lh: 1.1, fill: 'chrome', upper: true, anim: 'solo' },
};

interface Bmp {
  c: HTMLCanvasElement;
  w: number;
  h: number;
  bx: number;
  by: number;
  adv: number;
}
interface Word {
  s: string;
  j: number;
  t: number;
  r: number;
  last: boolean;
  bmp?: Bmp;
  hi?: Bmp;
  ol?: Bmp;
  x?: number;
  y?: number;
  cx?: number;
  cy?: number;
  px?: number;
}
interface Line {
  c: IntroCue;
  text: string;
  t0: number;
  len: number;
  words: Word[];
  tEnd: number;
  tfxT: number | null;
  px?: number;
  lh?: number;
  rows?: { ws: Word[]; w: number }[];
  sp?: number;
  solo?: boolean;
  scrim?: { cx: number; cy: number; rx: number; ry: number };
  // terminal
  line?: string;
  bmp?: Bmp;
  dim?: Bmp;
  cw?: number;
  x?: number;
  y?: number;
  cps?: number;
  big?: boolean;
}

const CUES = [...config.intro].sort((a, b) => a.beat - b.beat);

class Overlay {
  canvas!: HTMLCanvasElement;
  g!: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private pw = 0;
  private ph = 0;
  private dpr = 1;
  private style = 'chrome';
  private lines: Line[] = [];
  private ver = 0;
  private drawnVer = -1;
  private dirty = true;
  private gateKey = '';
  private readyAt = -1;
  progress = 0;
  private bmps = new Map<string, Bmp>();

  init(c: HTMLCanvasElement) {
    this.canvas = c;
    this.g = c.getContext('2d')!;
    this.resize();
    if (STYLES[config.introStyle]) this.style = config.introStyle;
  }

  domMode(on: boolean) {
    this.canvas.style.display = on ? 'block' : '';
  }

  resize() {
    const d = window.devicePixelRatio || 1;
    const W = innerWidth,
      H = innerHeight;
    let r = Math.min(d, 1.5);
    const cap = 2.4e6;
    if (W * H * r * r > cap) r = Math.sqrt(cap / (W * H));
    const pw = Math.round(W * r),
      ph = Math.round(H * r);
    if (pw === this.pw && ph === this.ph && W === this.W) return false;
    this.W = W;
    this.H = H;
    this.pw = this.canvas.width = pw;
    this.ph = this.canvas.height = ph;
    this.dpr = r;
    this.bmps.clear();
    this.layout();
    this.ver++;
    this.gateKey = '';
    return true;
  }

  relayout() {
    this.bmps.clear();
    this.layout();
    this.ver++;
    this.gateKey = '';
  }

  /* ---------- bitmap-cache för ord ---------- */
  private bmp(text: string, styleKey: string, px: number, variant = ''): Bmp {
    const key = `${styleKey}|${variant}|${px.toFixed(1)}|${text}`;
    const hit = this.bmps.get(key);
    if (hit) return hit;
    const st = STYLES[styleKey] || STYLES.chrome;
    const P = px * this.dpr;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = st.font(P);
    const m = g.measureText(text);
    const asc = Math.max(m.actualBoundingBoxAscent || 0, P * 0.78);
    const desc = Math.max(m.actualBoundingBoxDescent || 0, P * 0.24);
    const pad = P * 0.32;
    const ital = /italic/.test(g.font) ? P * 0.18 : 0;
    c.width = Math.ceil(m.width + pad * 2 + ital);
    c.height = Math.ceil(asc + desc + pad * 2);
    g.font = st.font(P);
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    const x = pad,
      y = pad + asc;
    switch (st.fill) {
      case 'chrome':
        if (variant === 'outline') {
          g.lineWidth = P * 0.035;
          g.strokeStyle = '#fff';
          g.strokeText(text, x, y);
          break;
        }
        g.lineWidth = P * 0.09;
        g.strokeStyle = 'rgba(4,5,10,.95)';
        g.strokeText(text, x, y + P * 0.02);
        g.fillStyle = chromeGradient(g, y - P * 0.8, y + P * 0.06);
        g.fillText(text, x, y);
        g.globalCompositeOperation = 'source-atop';
        {
          const w = g.createLinearGradient(0, 0, c.width, 0);
          w.addColorStop(0, 'rgba(120,190,255,0)');
          w.addColorStop(0.5, 'rgba(150,205,255,.28)');
          w.addColorStop(1, 'rgba(255,154,213,0)');
          g.fillStyle = w;
          g.fillRect(0, 0, c.width, c.height);
        }
        g.globalCompositeOperation = 'source-over';
        g.lineWidth = P * 0.012;
        g.strokeStyle = 'rgba(255,255,255,.8)';
        g.strokeText(text, x, y);
        break;
      case 'caption':
        g.shadowColor = 'rgba(0,0,0,.55)';
        g.shadowBlur = P * 0.12;
        g.shadowOffsetY = P * 0.05;
        g.lineWidth = P * 0.17;
        g.strokeStyle = '#000';
        g.strokeText(text, x, y);
        g.shadowColor = 'transparent';
        g.fillStyle = variant === 'hi' ? '#FFC21A' : '#FFFFFF';
        g.fillText(text, x, y);
        break;
      case 'serif':
        g.shadowColor = 'rgba(0,0,0,.75)';
        g.shadowBlur = P * 0.22;
        g.shadowOffsetY = P * 0.03;
        g.fillStyle = '#FFF2E2';
        g.fillText(text, x, y);
        g.shadowColor = 'transparent';
        g.fillText(text, x, y);
        break;
      case 'term':
        g.shadowColor = variant === 'dim' ? 'rgba(90,169,255,.25)' : 'rgba(90,169,255,.75)';
        g.shadowBlur = P * 0.35;
        g.fillStyle = variant === 'dim' ? '#3C5E9C' : '#9CCBFF';
        g.fillText(text, x, y);
        break;
    }
    const r = this.dpr;
    const b: Bmp = { c, w: c.width / r, h: c.height / r, bx: x / r, by: y / r, adv: m.width / r };
    if (this.bmps.size > 260) this.bmps.delete(this.bmps.keys().next().value as string);
    this.bmps.set(key, b);
    return b;
  }

  private up(s: string) {
    return STYLES[this.style].upper ? s.toUpperCase() : s;
  }

  /* ---------- nya rader ---------- */
  cue(c: IntroCue) {
    const st = STYLES[this.style];
    if (st.anim === 'type') this.lines = c.tfx === 'big' ? [] : this.lines.filter((l) => l.c.tfx !== 'big').slice(-1);
    else if ((c.mode || 'replace') === 'replace') this.lines = [];
    const i = CUES.indexOf(c);
    const next = CUES[i + 1];
    const len = (next ? next.beat : config.music.introBeats) - c.beat;
    const text = fill(c.text);
    const parts = text.split(' ');
    const t0 = at(c.beat);
    const step = Math.min(0.085, (BEAT * 0.5) / parts.length);
    const line: Line = {
      c,
      text,
      t0,
      len,
      words: parts.map((s, j) => ({
        s,
        j,
        t: c.words ? at(c.beat + (c.words[j] ?? j * 0.5)) : t0 + j * step,
        r: 0.35 * (((j * 7 + c.beat * 13) % 9) - 4),
        last: j === parts.length - 1,
      })),
      tEnd: 0,
      tfxT: null,
    };
    if (st.anim === 'solo' && !c.words && c.tfx !== 'big') {
      const per = len / parts.length;
      line.words.forEach((w, j) => (w.t = at(c.beat + Math.floor(j * per * 4) / 4)));
    }
    line.tEnd = line.words[line.words.length - 1].t;
    line.tfxT = c.tfx === 'dip' || c.tfx === 'sink' || c.tfx === 'fall' ? t0 + BEAT * 0.5 : null;
    this.lines.push(line);
    this.layout();
    this.ver++;
  }

  clear() {
    this.lines = [];
    this.ver++;
  }

  private spaceW(px: number) {
    this.g.font = STYLES[this.style].font(px);
    return this.g.measureText(' ').width * (this.style === 'serif' ? 1.1 : 1);
  }

  private layout() {
    if (!this.W) return;
    const W = this.W,
      H = this.H;
    const st = STYLES[this.style];
    if (st.anim === 'type') return this.layoutType();
    const blocks: Line[] = [];
    this.lines.forEach((L) => {
      const big = L.c.tfx === 'big';
      if (st.anim === 'solo' && !big) {
        L.words.forEach((w) => {
          const ref = this.bmp(this.up(w.s), this.style, 100);
          const px = Math.min((W * 0.88) / (ref.adv / 100), (H * 0.3) / 0.78, 420);
          w.px = px;
          w.bmp = this.bmp(this.up(w.s), this.style, px);
          w.ol = this.bmp(this.up(w.s), this.style, px, 'outline');
          w.x = W / 2 - w.bmp.adv / 2;
          w.y = H * 0.5 + px * 0.3;
          w.cx = W / 2;
          w.cy = H * 0.5;
        });
        L.solo = true;
        return;
      }
      L.solo = false;
      const px = big
        ? Math.min(W * 0.34, H * 0.5, 470) * (this.style === 'serif' ? 1.3 : this.style === 'caption' ? 0.8 : 1)
        : clamp(W * 0.064, 34, 98) * st.size * (L.c.size || 1);
      L.px = px;
      L.lh = px * st.lh;
      const maxW = W * (W < 700 ? 0.9 : 0.84);
      const sp = this.spaceW(px);
      L.words.forEach((w) => {
        w.bmp = this.bmp(this.up(w.s), this.style, px);
        if (st.karaoke) w.hi = this.bmp(this.up(w.s), this.style, px, 'hi');
      });
      const rows: { ws: Word[]; w: number }[] = [];
      let cur: Word[] = [],
        cw = 0;
      L.words.forEach((w) => {
        const a = w.bmp!.adv;
        if (cur.length && cw + sp + a > maxW) {
          rows.push({ ws: cur, w: cw });
          cur = [];
          cw = 0;
        }
        cw += (cur.length ? sp : 0) + a;
        cur.push(w);
      });
      rows.push({ ws: cur, w: cw });
      L.rows = rows;
      L.sp = sp;
      blocks.push(L);
    });
    if (!blocks.length) return;
    const total = blocks.reduce((a, L) => a + L.rows!.length * L.lh!, 0);
    const pos = blocks[0].c.pos || 'lo';
    const bottom = Math.max(H * 0.1, 56) + (W < 700 ? 18 : 0);
    let y = pos === 'mid' ? H / 2 - total / 2 : pos === 'hi' ? Math.max(H * 0.13, 70) : H - bottom - total;
    const widest = Math.max(...blocks.map((L) => Math.max(...L.rows!.map((r) => r.w))));
    const top = y;
    blocks.forEach((L) => (L.scrim = { cx: W / 2, cy: top + total / 2, rx: widest * 0.62 + 60, ry: total * 0.85 + 40 }));
    blocks.forEach((L) => {
      L.rows!.forEach((r) => {
        let x = W / 2 - r.w / 2;
        const by = y + L.lh! * 0.8;
        r.ws.forEach((w) => {
          w.x = x;
          w.y = by;
          w.cx = x + w.bmp!.adv / 2;
          w.cy = by - L.px! * 0.3;
          x += w.bmp!.adv + L.sp!;
        });
        y += L.lh!;
      });
    });
  }

  private layoutType() {
    const W = this.W,
      H = this.H;
    const px = clamp(W * 0.064, 34, 98) * STYLES.terminal.size;
    const lh = px * 1.4;
    const left = Math.max(18, W * 0.06);
    const small = this.lines.filter((l) => l.c.tfx !== 'big');
    let y = H - Math.max(H * 0.1, 56) - (W < 700 ? 18 : 0) - (small.length - 1) * lh;
    small.forEach((L) => {
      L.px = px;
      L.line = '> ' + L.text;
      L.bmp = this.bmp(L.line, 'terminal', px);
      L.dim = this.bmp(L.line, 'terminal', px, 'dim');
      L.cw = L.bmp.adv / L.line.length;
      L.x = left;
      L.y = y;
      y += lh;
      const dur = L.c.words ? L.tEnd - L.t0 : Math.min(L.len * BEAT * 0.55, L.line.length / 30);
      L.cps = L.line.length / Math.max(0.2, dur);
    });
    this.lines
      .filter((l) => l.c.tfx === 'big')
      .forEach((L) => {
        const p = Math.min(W * 0.26, H * 0.42, 380);
        L.px = p;
        L.line = L.text;
        L.bmp = this.bmp(L.line, 'terminal', p);
        L.cw = L.bmp.adv / L.line.length;
        L.x = W / 2 - L.bmp.adv / 2;
        L.y = H * 0.5 + p * 0.32;
        L.cps = 14;
        L.big = true;
      });
  }

  /* ---------- animation per ord ---------- */
  private wordState(L: Line, w: Word, t: number) {
    const dt = t - w.t;
    if (dt < 0) return null;
    const px = w.px || L.px || 60;
    const st = STYLES[this.style];
    let a: number,
      k = 1,
      dy = 0,
      rot = 0,
      moving = false,
      ghost = 0;
    if (L.c.tfx === 'big') {
      k = (2.8 - 1.8 * (1 - Math.pow(2, -10 * clamp(dt / 0.5, 0, 1)))) * (1 + 0.16 * clamp((dt - 0.5) / (BEAT * 1.2), 0, 1));
      return { a: clamp(dt / 0.08, 0, 1), k, dy: 0, rot: 0, moving: true, ghost: dt < 0.3 ? 0.4 * (1 - dt / 0.3) : 0 };
    }
    if (L.c.tfx === 'rise' || st.anim === 'rise') {
      const d = L.c.tfx === 'rise' ? 0.42 : 0.6;
      const p = clamp(dt / d, 0, 1);
      a = clamp(p / 0.4, 0, 1);
      dy = px * (L.c.tfx === 'rise' ? 1.5 : 0.4) * (1 - easeOutBack(p));
      moving = p < 1;
      ghost = L.c.tfx === 'rise' && p < 0.5 ? 0.4 * (1 - p / 0.5) : 0;
    } else {
      const solo = st.anim === 'solo';
      const p = clamp(dt / (solo ? 0.18 : 0.32), 0, 1);
      const e = easeOut3(p);
      a = clamp(p / 0.3, 0, 1);
      k = 1 + (solo ? 0.3 : 0.32) * (1 - e);
      dy = solo ? 0 : px * 0.28 * (1 - e);
      ghost = p < 0.5 ? 0.3 * (1 - p / 0.5) : 0;
      moving = p < 1;
    }
    if (L.tfxT != null && t >= L.tfxT) {
      const x = t - L.tfxT;
      if (L.c.tfx === 'dip' && w.last) {
        const bounce = x < 0.3 ? 0.62 * easeOut3(x / 0.3) : x < 0.62 ? 0.62 - 0.76 * easeOut3((x - 0.3) / 0.32) : -0.14 * (1 - easeOut3((x - 0.62) / 0.38));
        dy += px * bounce;
        moving = moving || x < 1;
      }
      if (L.c.tfx === 'sink') {
        const q = easeOut3(x / 0.9);
        dy += px * 0.34 * q;
        a *= 1 - 0.62 * q;
        moving = moving || x < 0.9;
      }
      if (L.c.tfx === 'fall') {
        const q = x - w.j * 0.045;
        if (q > 0) {
          dy += this.H * 0.5 * 3.4 * q * q;
          rot = w.r * q * 2.2;
          a *= clamp(1 - q / 0.6, 0, 1);
        }
        moving = moving || q < 0.7;
      }
    }
    return { a, k, dy, rot, moving, ghost };
  }

  private blit(b: Bmp | undefined, x: number, y: number, cx: number, cy: number, s: { a: number; k: number; dy: number; rot: number; ghost: number }, alpha = 1) {
    if (!b || s.a <= 0.003) return;
    const g = this.g;
    g.save();
    g.globalAlpha = s.a * alpha;
    g.translate(cx, cy + s.dy);
    g.rotate(s.rot);
    g.scale(s.k, s.k);
    g.drawImage(b.c, x - b.bx - cx, y - b.by - cy, b.w, b.h);
    g.restore();
    if (s.ghost > 0.01) {
      g.save();
      g.globalAlpha = s.ghost * s.a;
      g.translate(cx, cy + s.dy - b.h * 0.03);
      g.scale(s.k * 1.08, s.k * 1.08);
      g.drawImage(b.c, x - b.bx - cx, y - b.by - cy, b.w, b.h);
      g.restore();
    }
  }

  /* ---------- ENTER-gate ---------- */
  gateReady(now: number) {
    this.readyAt = now;
  }

  private gate(now: number, exit: number) {
    const g = this.g;
    const W = this.W,
      H = this.H;
    const px = Math.min(W * (W < 700 ? 0.21 : 0.16), H * 0.24, 210);
    const word = 'ENTER';
    const full = this.bmp(word, 'chrome', px);
    let k = 1,
      a = 1;
    if (exit >= 0) {
      k = 1 + 2.4 * easeOut3(exit / 0.55);
      a = 1 - easeOut3(exit / 0.42);
      if (a <= 0) return;
    }
    const cx = W / 2,
      cy = H * 0.47;
    g.font = STYLES.chrome.font(px);
    let x = cx - full.adv / 2;
    const since = this.readyAt < 0 ? -1 : now - this.readyAt;
    word.split('').forEach((ch, i) => {
      const b = this.bmp(ch, 'chrome', px);
      const adv = g.measureText(word.slice(0, i + 1)).width - g.measureText(word.slice(0, i)).width;
      let la = 1;
      if (since < 0) la = 0.16;
      else if (since < 0.8) la = hash1(i * 7.3 + Math.floor(since * 26)) > 0.85 * (1 - since / 0.8) ? 1 : 0.12;
      this.blit(b, x, cy + px * 0.3, cx, cy, { a: a * la, k, dy: 0, rot: 0, ghost: 0 });
      x += adv;
    });
    if (exit < 0) {
      const y = cy + px * 0.62;
      if (since < 0) {
        g.fillStyle = 'rgba(255,255,255,.12)';
        g.fillRect(cx - 80, y, 160, 2);
        g.fillStyle = 'rgba(255,200,150,.85)';
        g.fillRect(cx - 80, y, 160 * this.progress, 2);
      } else {
        g.globalAlpha = 0.6 * clamp((since - 0.5) / 0.5, 0, 1);
        g.font = '600 13px "Chakra Petch", system-ui, sans-serif';
        g.fillStyle = '#F4F1EC';
        g.textAlign = 'center';
        try {
          (g as unknown as { letterSpacing: string }).letterSpacing = '5px';
        } catch {
          /* */
        }
        g.fillText('sound on', cx + 2.5, y + 8);
        try {
          (g as unknown as { letterSpacing: string }).letterSpacing = '0px';
        } catch {
          /* */
        }
        g.textAlign = 'left';
        g.globalAlpha = 1;
      }
    }
  }

  /* ---------- launch-chart ---------- */
  private candles = (() => {
    const rnd = seeded(7771);
    const N = 46;
    const out: { o: number; c: number; hi: number; lo: number; v: number }[] = [];
    let o = 0;
    for (let i = 0; i < N; i++) {
      const open = o;
      let close = open + (0.03 + 0.2 * Math.pow(i / N, 2.1)) + 0.12 * (rnd() - 0.4);
      if (rnd() < 0.13 && i > 3 && i < N - 3) close = open - (0.03 + 0.07 * rnd());
      out.push({ o: open, c: close, hi: Math.max(open, close) + 0.05 * rnd(), lo: Math.min(open, close) - 0.04 * rnd(), v: 0.25 + 0.55 * rnd() + (0.5 * i) / N });
      o = close;
    }
    return out;
  })();

  private flyers = (() => {
    const rnd = seeded(4242);
    const n = innerWidth < 700 ? 120 : 250;
    const out: { ts: number; x: number; z: number; v: number; rot: number; spin: number; k: number; w: number; g: number; dz: number }[] = [];
    for (let i = 0; i < n; i++)
      out.push({
        ts: 5.2 * Math.pow(i / n, 0.9) * BEAT,
        x: rnd(),
        z: Math.pow(rnd(), 2.3),
        v: rnd(),
        rot: 0.6 * (rnd() - 0.5),
        spin: 5 * (rnd() - 0.5),
        k: Math.floor(rnd() * atlas.N),
        w: 6.28 * rnd(),
        g: 0.75 + 0.7 * rnd(),
        dz: rnd(),
      });
    return out.sort((a, b) => a.z - b.z);
  })();

  private chart(t: number) {
    const { start, crash, end, fromMcap, toMcap } = config.chart;
    const t0 = at(start),
      tc = at(crash),
      t1 = at(end);
    if (t < t0 - 0.02 || t > t1 + 0.05) return false;
    const g = this.g;
    const W = this.W,
      H = this.H;
    const N = this.candles.length;
    const dumped = t >= tc;
    const ds = t - tc;
    const mob = W < 700;
    const alpha = clamp(dumped ? 1 - (ds - 0.55) / 0.7 : (t - t0) / 0.25, 0, 1);
    const grow = clamp((t - t0) / (tc - t0), 0, 1);
    const shown = dumped ? N : grow * N;
    const full = Math.floor(shown);
    const part = shown - full;
    const x0 = W * (mob ? 0.05 : 0.07),
      x1 = W * (mob ? 0.8 : 0.86),
      yTop = H * 0.12,
      yBot = H * 0.74;
    const step = (x1 - x0) / N;
    const cw = Math.max(3, step * 0.64);
    let hiMax = 0.6;
    for (let i = 0; i < Math.min(N, full + 1); i++) hiMax = Math.max(hiMax, this.candles[i].hi);
    const lo = -0.08;
    const Y = (v: number) => yBot - ((v - lo) / (hiMax - lo)) * (yBot - yTop);
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = 'rgba(255,255,255,.07)';
    g.lineWidth = 1;
    g.setLineDash([3, 6]);
    for (let i = 0; i <= 5; i++) {
      const y = yTop + ((yBot - yTop) * i) / 5;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x1 + 40, y);
      g.stroke();
    }
    g.setLineDash([]);
    for (let i = 0; i < Math.min(N, full + 1); i++) {
      const c = this.candles[i];
      g.fillStyle = c.c >= c.o ? 'rgba(40,255,140,.22)' : 'rgba(255,60,80,.22)';
      const vh = c.v * H * 0.07 * (i === full ? part : 1);
      g.fillRect(x0 + i * step + (step - cw) / 2, yBot + H * 0.1 - vh, cw, vh);
    }
    let lastY = Y(0),
      lastX = x0;
    for (let i = 0; i < Math.min(N, full + 1); i++) {
      const c = this.candles[i];
      const p = i < full ? 1 : easeOut3(part);
      if (p <= 0) continue;
      const close = c.o + (c.c - c.o) * p;
      const up = close >= c.o;
      const cx = x0 + i * step + step / 2;
      const yo = Y(c.o),
        yc = Y(close);
      const top = Math.min(yo, yc),
        h = Math.max(2, Math.abs(yc - yo));
      g.strokeStyle = up ? '#7dffbd' : '#ff8a96';
      g.lineWidth = Math.max(1, cw * 0.12);
      g.beginPath();
      g.moveTo(cx, Y(c.o + (c.hi - c.o) * p));
      g.lineTo(cx, Y(c.o + (c.lo - c.o) * p));
      g.stroke();
      const gr = g.createLinearGradient(0, top, 0, top + h);
      if (up) {
        gr.addColorStop(0, '#d4ffe6');
        gr.addColorStop(0.25, '#2bff92');
        gr.addColorStop(1, '#0fbf62');
      } else {
        gr.addColorStop(0, '#ffb3bb');
        gr.addColorStop(0.3, '#ff3b4e');
        gr.addColorStop(1, '#b3122a');
      }
      g.fillStyle = gr;
      g.fillRect(cx - cw / 2, top, cw, h);
      lastY = yc;
      lastX = cx;
    }
    const idx = Math.min(N - 1, full);
    const span = this.candles[N - 1].c - lo;
    let mc = fromMcap * Math.pow(toMcap / fromMcap, clamp((this.candles[idx].c - lo) / span, 0, 1));
    if (dumped) {
      const p = easeOut3(ds / 0.14);
      const cx = x0 + N * step + step / 2;
      const len = (H * 1.15 - lastY) * p;
      const gr = g.createLinearGradient(0, lastY, 0, lastY + len);
      gr.addColorStop(0, '#ffc2c8');
      gr.addColorStop(0.08, '#ff2a40');
      gr.addColorStop(1, '#8a0016');
      g.fillStyle = gr;
      g.fillRect(cx - cw * 0.8, lastY, cw * 1.6, len);
      lastX = cx;
      lastY += len;
      mc *= Math.pow(1 - clamp(ds / 0.3, 0, 1), 3);
    }
    const lineY = dumped ? Math.min(lastY, H * 0.86) : lastY;
    const col = dumped ? '#ff3b4e' : '#2bff92';
    g.strokeStyle = col;
    g.globalAlpha = alpha * 0.55;
    g.setLineDash([6, 6]);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x0, lineY);
    g.lineTo(x1 + 10, lineY);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = alpha;
    if (!dumped) {
      const gl = g.createRadialGradient(lastX, lastY, 0, lastX, lastY, cw * 3);
      gl.addColorStop(0, 'rgba(220,255,235,1)');
      gl.addColorStop(0.3, 'rgba(60,255,150,.6)');
      gl.addColorStop(1, 'rgba(60,255,150,0)');
      g.fillStyle = gl;
      g.fillRect(lastX - cw * 3, lastY - cw * 3, cw * 6, cw * 6);
    }
    const fs = mob ? 13 : 17;
    const fmt = (v: number) => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(1) + 'K' : '$' + Math.round(v));
    const label = 'MC ' + (dumped && ds > 0.3 ? '$0' : fmt(mc));
    g.font = `700 ${fs}px "Chakra Petch", system-ui, sans-serif`;
    const pw = g.measureText(label).width + 22;
    const px = Math.min(W - pw - 10, x1 + 14);
    const py = lineY - fs * 0.95,
      ph = fs * 1.9;
    g.beginPath();
    g.roundRect(px, py, pw, ph, 6);
    g.fillStyle = col;
    g.fill();
    g.fillStyle = dumped ? '#fff' : '#03140a';
    g.textBaseline = 'middle';
    g.fillText(label, px + 11, lineY + 1);
    g.textBaseline = 'alphabetic';
    g.restore();

    // flygande fits
    const soft = atlas.soft,
      gray = atlas.gray,
      C = atlas.C;
    if (soft && gray) {
      for (const f of this.flyers) {
        const age = t - t0 - f.ts;
        if (age < 0) continue;
        const sz = (mob ? 0.6 : 1) * (24 + 110 * f.z);
        let y: number, rot: number, img: HTMLCanvasElement, a: number;
        if (dumped) {
          const q = ds - f.dz * 0.4;
          if (q < 0) continue;
          y = -sz + H * 0.5 * 3 * f.g * q * q;
          rot = f.rot + f.spin * q;
          img = gray;
          a = (0.45 + 0.55 * f.z) * clamp(1.5 - q, 0, 1);
          if (y > H + sz) continue;
        } else {
          const vel = H * (0.42 + 0.75 * f.v) * (0.6 + 0.4 * f.z);
          y = H + sz * 0.7 - vel * age - H * 0.32 * age * age;
          rot = f.rot + 0.1 * Math.sin(f.w + age * 3);
          img = soft;
          a = 0.55 + 0.45 * f.z;
          if (y < -sz || y > H + sz) continue;
          if (f.z > 0.35) {
            const fl = sz * 1.9;
            const gr = g.createLinearGradient(0, y + sz * 0.25, 0, y + sz * 0.25 + fl);
            gr.addColorStop(0, `rgba(255,200,120,${0.7 * a})`);
            gr.addColorStop(0.3, `rgba(255,120,40,${0.35 * a})`);
            gr.addColorStop(1, 'rgba(255,90,20,0)');
            g.fillStyle = gr;
            const fx = f.x * W + Math.sin(f.w + age * 1.6) * W * 0.01;
            g.fillRect(fx - sz * 0.07, y + sz * 0.25, sz * 0.14, fl);
          }
        }
        g.globalAlpha = a;
        g.save();
        g.translate(f.x * W + Math.sin(f.w + age * 1.6) * W * 0.01, y);
        g.rotate(rot);
        g.drawImage(img, (f.k % atlas.COLS) * C, Math.floor(f.k / atlas.COLS) * C, C, C, -sz / 2, -sz / 2, sz, sz);
        g.restore();
      }
      g.globalAlpha = 1;
    }
    return true;
  }

  /* ---------- texter ---------- */
  private texts(t: number) {
    const g = this.g;
    let moving = false;
    const st = STYLES[this.style];
    if (st.anim === 'type') {
      this.lines.forEach((L, i) => {
        const dt = t - L.t0;
        if (dt < 0 || !L.bmp) return;
        const n = Math.min(L.line!.length, Math.floor(dt * L.cps!) + 1);
        const done = n >= L.line!.length;
        const last = i === this.lines.length - 1;
        const b = last || L.big ? L.bmp : L.dim!;
        const w = Math.min(b.w, b.bx + n * L.cw! + L.px! * 0.1);
        g.save();
        g.beginPath();
        g.rect(L.x! - b.bx, L.y! - b.by - 4, w, b.h + 8);
        g.clip();
        g.drawImage(b.c, L.x! - b.bx, L.y! - b.by, b.w, b.h);
        g.restore();
        if (last && ((t / (BEAT * 0.5)) % 2 < 1.2 || !done)) {
          g.fillStyle = '#9CCBFF';
          g.shadowColor = 'rgba(90,169,255,.8)';
          g.shadowBlur = L.px! * 0.3 * this.dpr;
          g.fillRect(L.x! + n * L.cw! + L.px! * 0.08, L.y! - L.px! * 0.78, L.px! * 0.55, L.px! * 0.92);
          g.shadowBlur = 0;
        }
        moving = true;
      });
      return moving;
    }
    const lastLine = this.lines[this.lines.length - 1];
    const scrimLine = this.lines.find((l) => l.scrim && !l.solo);
    if (scrimLine) {
      let a = clamp((t - scrimLine.t0) / 0.2, 0, 1);
      if (scrimLine.tfxT != null && scrimLine.c.tfx === 'fall') a *= clamp(1 - (t - scrimLine.tfxT) / 0.5, 0, 1);
      const s = scrimLine.scrim!;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, 'rgba(0,0,0,.5)');
      gr.addColorStop(0.55, 'rgba(0,0,0,.28)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.globalAlpha = a;
      g.translate(s.cx, s.cy);
      g.scale(s.rx, s.ry);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    this.lines.forEach((L) => {
      if (L.solo) {
        let cur: Word | null = null;
        L.words.forEach((w) => {
          if (t >= w.t) cur = w;
        });
        if (!cur || (L !== lastLine && L.c.tfx !== 'big')) return;
        const w = cur as Word;
        const s = this.wordState(L, w, t);
        if (!s) return;
        this.blit(w.j % 2 === 1 ? w.ol : w.bmp, w.x!, w.y!, w.cx!, w.cy!, s);
        moving = moving || s.moving;
        return;
      }
      let hiW: Word | null = null;
      if (st.karaoke && L === lastLine) L.words.forEach((w) => t >= w.t && (hiW = w));
      L.words.forEach((w) => {
        const s = this.wordState(L, w, t);
        if (!s) {
          moving = true;
          return;
        }
        this.blit(w === hiW ? w.hi : w.bmp, w.x!, w.y!, w.cx!, w.cy!, s);
        moving = moving || s.moving;
      });
    });
    return moving;
  }

  private wasMoving = true;
  /** rita overlay. song = låttid (s) eller null i gate-läget. Returnerar true om canvasen ändrats. */
  paint(song: number | null, now: number) {
    const changed = this.resize();
    const g = this.g;
    if (song == null) {
      const since = this.readyAt < 0 ? -1 : now - this.readyAt;
      const key = since < 0 ? 'l' + this.progress.toFixed(2) : since < 1.05 ? 'f' + Math.floor(since * 26) : 'r';
      if (key === this.gateKey && !changed) return false;
      this.gateKey = key;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.pw, this.ph);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.gate(now, -1);
      return true;
    }
    const inChart = song > at(config.chart.start) - 0.05 && song < at(config.chart.end) + 0.1;
    const exiting = song < 0.7;
    if (!(inChart || exiting || this.wasMoving || this.ver !== this.drawnVer || changed || this.dirty)) return false;
    this.dirty = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.pw, this.ph);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (exiting) this.gate(now, song);
    this.chart(song);
    const moving = this.texts(song);
    this.wasMoving = moving || inChart || exiting;
    this.drawnVer = this.ver;
    return true;
  }
}

export const overlay = new Overlay();
