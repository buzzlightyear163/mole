import { config, type IntroCue } from '../../config';
import { at, B0, BEAT, DROP, song } from '../audio';
import { FITS } from '../fits';
import { LOOP_BEATS, SECTIONS, type Section } from '../plan';
import { clamp, decay, easeOut3, easeOutBack, hash1, PALETTE, reducedMotion } from '../util';
import { BG, baseFrame, type Frame, type V3 } from './frame';

const CUES: IntroCue[] = [...config.intro].sort((a, b) => a.beat - b.beat);
const TINTS: V3[] = [
  [1, 0.55, 0.85],
  [0.35, 0.55, 1],
  [1, 0.35, 0.62],
  [0.85, 0.92, 1],
];

/* ---------- ordning på fits i loopen (deterministisk blandning, fit 0 i mitten) ---------- */
let order: number[] = [];
export function reshuffle() {
  let s = 1234567;
  const rest = FITS.map((_, i) => i).filter((i) => i > 0);
  for (let i = rest.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((s / 4294967296) * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  rest.splice(Math.floor(rest.length / 2), 0, 0);
  order = rest;
}
reshuffle();
export const loopFit = (n: number) => order[((n % order.length) + order.length) % order.length] ?? 0;

/* ---------- klipplista för loopen ---------- */
interface Cut extends Section {
  b: number; // start (beat i loopen)
  cl: number; // längd (beats)
  ci: number; // index inom sektionen
  first: number; // första klippets index i sektionen
  s0: number; // sektionens start
  si: number;
}
let CUTS: Cut[] = [];
export let CUT_COUNT = 0;
/** bygger klipplistan (körs igen när kicks från egen låt är klara) */
export function buildCuts() {
  CUTS = [];
  let start = 0;
  SECTIONS.forEach((sec, si) => {
    const marks: number[] = [];
    if (sec.kick) {
      marks.push(start);
      song.kicks.forEach(([b, v]) => {
        if (v >= 0.6 && b > start + 0.3 && b < start + sec.len - 0.3 && b - marks[marks.length - 1] >= 0.45) marks.push(b);
      });
    } else for (let x = 0; x < sec.len - 1e-6; x += sec.cut || 1) marks.push(start + x);
    const first = CUTS.length;
    marks.forEach((b, ci) => {
      const next = marks[ci + 1] ?? start + sec.len;
      CUTS.push({ ...sec, b, cl: next - b, ci, first, s0: start, si });
    });
    start += sec.len;
  });
  CUT_COUNT = CUTS.length;
}
buildCuts();

function findCut(beat: number) {
  let lo = 0,
    hi = CUTS.length - 1,
    r = 0;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (CUTS[m].b <= beat + 1e-6) {
      r = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  return r;
}

/* ---------- hjälpare ---------- */
function setBg(F: Frame, bg: keyof typeof BG, a?: V3, b?: V3, p?: [number, number, number, number], dark?: number) {
  F.bg = BG[bg];
  F.bgA = a || [0, 0, 0];
  F.bgB = b || [0, 0, 0];
  F.bgP = p || [0, 0, 0, 0];
  if (F.bg !== 0) {
    F.bgDark = dark ?? 1;
    F.shad = 0.42;
    F.drop = 0.38;
  }
}

function setWall(F: Frame, t: number, W: number, H: number, rows: number, mode: number, alpha: number, speed: number) {
  rows = W < 700 ? rows + 2 : rows;
  const pitch = H / rows;
  const h = pitch * 0.78;
  F.wall = alpha;
  F.wallRows = rows;
  F.wallH = h;
  F.wallGap = pitch - h;
  F.wallY = -(pitch - h) / 2;
  F.wallMode = mode;
  const tw = 3.2 * h * 1.16;
  const kk = song.kickAt(t);
  const hits = Math.floor(t / BEAT / LOOP_BEATS) * song.kicks.length + kk[0] + easeOut3(kk[2] / 0.16);
  const drift = t * tw * speed;
  F.wallOff = [drift + hits * tw * 0.19, drift * 0.8 + hits * tw * 0.23];
  const lum = F.bg === 0 ? 0.2 : 0.3 * F.bgA[0] + 0.59 * F.bgA[1] + 0.11 * F.bgA[2];
  F.wallC = lum > 0.72 ? [0.07, 0.07, 0.09] : [1, 1, 1];
}

function setWord(F: Frame, W: number, H: number, a: number) {
  F.txt = a;
  F.txtFront = 1;
  F.txtO = 0;
  F.txtX = 0;
  F.txtY = H * (W < 700 ? 0.2 : 0.17);
  F.txtW = Math.min(W * (W < 700 ? 0.86 : 0.52), H * 0.95);
}

const mul = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];

/* ---------- gate ---------- */
function gateFrame(F: Frame, t: number, hover: number) {
  setBg(F, 'smoke', [0.07, 0.13, 0.42], [0.012, 0.02, 0.06], [0, 0.05, 1.8, 0], 1);
  F.shad = 0;
  F.drop = 0;
  F.s0.a = 0;
  const pulse = decay((t / BEAT) % 1, 4);
  F.bloom = 0.95 + 0.3 * pulse + 0.6 * hover;
  F.rgb = 0.12 + 0.12 * pulse + 0.2 * hover;
  F.sweep = [((t * 0.2) % 1.7) - 0.3, 0.08, 0.85 + 0.4 * hover];
  F.leak = [0.07 + 0.04 * Math.sin(t * 0.6) + 0.05 * hover, t * 0.23, 0.25];
  return F;
}

/* ---------- intro (t < 0) ---------- */
export const preloadQueue: number[] = [];

function introFrame(F: Frame, t: number, W: number, H: number, base: number) {
  const l = t + DROP;
  const beat = (l - B0) / BEAT;
  const s = F.s0;
  const S = base * 0.74;
  const Y = H * 0.05;
  Object.assign(F, { tint: [0.62, 0.8, 1], bgDark: 0.24, glow: 0.55, bloom: 0.85, rgb: 0.12, sat: 0.85, cut: 0 });
  s.s = S;
  s.ty = Y;
  s.fit = 0;
  let d = -1;
  for (let i = 0; i < CUES.length; i++) if (beat >= CUES[i].beat) d = i;
  for (let i = d + 1; i <= d + 2 && i < CUES.length; i++) if (CUES[i].fit != null) preloadQueue.push(CUES[i].fit!);
  if (beat > config.chart.start + 2) for (let i = 0; i < 3; i++) preloadQueue.push(loopFit(i));

  const shake = (amt: number, dt: number, k = 7) => {
    const a = 6.283 * hash1(Math.floor(beat * 2) * 3.7 + 1);
    const e = decay(dt, k);
    F.shake = [(Math.cos(a) * amt * e) / W, (Math.sin(a) * amt * e) / H];
  };

  if (d < 0) {
    const x = Math.max(0, l);
    setBg(F, 'smoke', [0.07, 0.13, 0.42], [0.012, 0.02, 0.06], [0, 0.05, 1.8, 0], clamp(1 - l / 1.1, 0.1, 1));
    F.shad = 0;
    F.drop = 0;
    s.a = 0;
    F.zb = 0.95 * decay(x, 3.2);
    F.flash = 0.85 * decay(x, 7);
    F.rgb = 0.2 + 1.6 * decay(x, 4);
    F.bloom = 0.9 + 1.2 * decay(x, 3);
    F.leak = [0.3 * decay(x, 2), l, 0.3];
    shake(30, x * 2, 3);
    return F;
  }

  const cue = CUES[d];
  const v = beat - cue.beat; // beats sedan cue
  if (cue.fit != null) s.fit = cue.fit;
  s.s = S * (1 + 0.1 * decay(v, 5) + 0.02 * v);
  F.flash = 0.3 * decay(v, 9);
  F.rgb = 0.15 + 0.9 * decay(v, 6);
  F.zb = 0.3 * decay(v, 7);
  shake(8, v);

  switch (cue.fx) {
    case 'open':
      setBg(F, 'room');
      F.bgDark = 0.24;
      F.leak = [0.18 * decay(v, 1.2), l, 0.1];
      F.flash = 0.45 * decay(v, 7);
      break;
    case 'warm':
      setBg(F, 'room');
      F.bgDark = 0.3;
      F.tint = [0.95, 0.72, 1];
      break;
    case 'solid':
      setBg(F, 'solid', [0.55, 0.74, 1], [0.06, 0.1, 0.42]);
      F.sat = 1;
      F.glow = 0.4;
      break;
    case 'halftone':
      setBg(F, 'halftone', [0.3, 0.47, 0.95], [0.02, 0.04, 0.16], [30, 0.12, 0, 0]);
      F.tint = [0.45, 0.72, 1];
      F.glitch = 0.35 * decay(v, 2.5);
      F.rgb += 0.5 * decay(v, 2.5);
      F.sat = 1;
      break;
    case 'punch':
      setBg(F, 'speed', [1, 0.88, 0.82], [0.5, 0.02, 0.02], [28, 0, 0, 0]);
      F.tint = [1, 0.2, 0.12];
      s.s = S * (1.14 + 0.3 * decay(v, 4.5));
      F.flash = 0.75 * decay(v, 8);
      F.inv = v < 0.06 ? 0.9 : 0;
      F.rgb = 0.4 + 1.6 * decay(v, 4);
      F.zb = 0.85 * decay(v, 5);
      F.glitch = 0.55 * decay(v, 3.5);
      F.sat = 1;
      shake(30, v);
      break;
    case 'rays':
      setBg(F, 'rays', [1, 0.7, 0.9], [0.32, 0.08, 0.36], [0.22, 0.08, 14, 0]);
      F.glow = 0.7;
      F.sat = 1;
      F.tint = [1, 0.72, 0.92];
      break;
    case 'grid': {
      setBg(F, 'solid', [0.06, 0.06, 0.08], [0.02, 0.02, 0.03]);
      F.shad = 0;
      F.drop = 0;
      s.a = 0;
      F.grid = 1;
      F.gridN = W < 700 ? 4 : 7;
      F.gridSeed = 3.3;
      F.gridRev = Math.pow(clamp(v / 1.5, 0, 1), 0.75);
      const q = Math.floor(v * 4),
        fr = v * 4 - q;
      F.flash = 0.18 * decay(fr, 6);
      F.rgb = 0.3 + 0.6 * decay(fr, 4);
      F.sat = 1;
      F.bloom = 0.9;
      if (v > 1.5) F.gridInv = q % 2 ? 0.6 : 0;
      break;
    }
    case 'dip': {
      setBg(F, 'halftone', [0.14, 0.78, 0.4], [0.01, 0.08, 0.04], [26, -0.08, 0, 0]);
      F.sat = 1;
      const x = v - 0.5;
      if (x > 0) {
        const k = x < 0.35 ? easeOut3(x / 0.35) : 1 - 1.25 * easeOut3((x - 0.35) / 0.6);
        s.ty = Y + 0.16 * base * k;
        if (x < 0.35) F.bgDark = 1 - 0.45 * easeOut3(x / 0.35);
      }
      break;
    }
    case 'sink': {
      setBg(F, 'room');
      const k = easeOut3((v - 0.45) / 0.9);
      s.ty = Y + 0.15 * base * k;
      s.s = S * (1 + 0.1 * decay(v, 5) - 0.06 * k);
      F.sat = 0.85 - 0.78 * k;
      F.bgDark = 0.22 - 0.1 * k;
      F.tint = [0.7, 0.7, 0.8];
      break;
    }
    case 'rug':
    case 'rug2': {
      setBg(F, 'solid', [1, 0.18, 0.16], [0.28, 0, 0.02]);
      F.tint = [1, 0.25, 0.18];
      F.sat = 1;
      if (cue.fx === 'rug2') {
        F.flash = 0.6 * decay(v, 8);
        F.rgb += 0.8 * decay(v, 5);
        shake(22, v);
      }
      const x = (v - 0.5) * BEAT;
      if (x > 0) {
        s.ty = Y + 0.5 * base * 10 * x * x + 0.02 * base;
        s.rot = (cue.fx === 'rug' ? -1 : 1) * x * 2.4;
        F.zb = Math.max(F.zb, 0.6 * decay(x, 6));
        F.flash = Math.max(F.flash, 0.35 * decay(x * 4, 3));
        F.rgb += 0.8 * decay(x, 5);
        F.drop = 0;
        F.shad = 0.4 * (1 - clamp(x * 3, 0, 1));
      }
      break;
    }
    case 'up': {
      setBg(F, 'speed', [0.75, 1, 0.84], [0.01, 0.2, 0.08], [30, 0, 0, 0]);
      const x = clamp(v / 0.4, 0, 1);
      s.ty = Y + 0.95 * base * (1 - easeOutBack(x));
      F.zb = 0.8 * (1 - x);
      F.tint = [0.35, 1, 0.55];
      F.rgb = 0.3 + 1.1 * (1 - x);
      F.sat = 1;
      F.shad = 0.42 * x;
      break;
    }
    case 'launch': {
      s.a = 0;
      const { start, crash } = config.chart;
      if (beat < crash) {
        setBg(F, 'smoke', [0.12, 1, 0.5], [0.02, 0.035, 0.03], [0.35, 0.1, 1.1, 0], 1);
        F.shad = 0;
        F.drop = 0;
        F.tint = [0.3, 1, 0.5];
        F.bloom = 1;
        F.flash = 0.25 * decay(v, 8);
        F.leak = [0.06, l * 0.5, 0];
        const k = clamp((beat - start) / (crash - start), 0, 1);
        F.rgb = 0.15 + 0.25 * k;
        F.zb = 0.12 * k;
      } else {
        const x = beat - crash;
        setBg(F, 'smoke', [1, 0.1, 0.08], [0.05, 0.01, 0.01], [0, 0.2, 1.6, 1], 1);
        F.shad = 0;
        F.drop = 0;
        F.tint = [1, 0.18, 0.14];
        F.sat = 0.55;
        F.flash = 0.7 * decay(x, 6);
        F.rgb = 0.3 + 1.6 * decay(x, 3.5);
        F.glitch = 0.5 * decay(x, 3);
        F.zb = 0.7 * decay(x, 4);
        F.bloom = 1.1 + 0.8 * decay(x, 3);
        const a = 6.283 * hash1(Math.floor(l * 30));
        const e = decay(x, 3.5);
        F.shake = [(36 * Math.cos(a) * e) / W, (36 * Math.sin(a) * e) / H];
      }
      break;
    }
    case 'one':
      setBg(F, 'smoke', [0.4, 0.62, 1], [0.01, 0.012, 0.03], [0, -0.04, 3.4, 1], 1);
      F.shad = 0.5;
      F.drop = 0;
      s.s = S * (0.6 + 0.04 * v);
      s.ty = Y - 0.1 * base;
      Object.assign(F, { glow: 0.95, echo: 0.3, sat: 0.9, bloom: 1.1, tint: [0.62, 0.8, 1], rgb: 0.12, zb: 0, shake: [0, 0] });
      F.flash = 0.12 * decay(v, 6);
      break;
    case 'big': {
      const k = v * v;
      setBg(F, 'rays', [0.78 - 0.2 * k, 0.9 - 0.1 * k, 1], [0.05, 0.18 + 0.2 * k, 0.5 + 0.4 * k], [0.4 + 1.6 * k, 0.05, 18, 0], 0.55 + 0.6 * k);
      F.shad = 0;
      F.drop = 0.25;
      s.s = S * (0.63 + 0.62 * Math.pow(v, 2.4));
      s.ty = Y - 0.05 * base * (1 - k);
      Object.assign(F, { glow: 0.95, zb: 0.9 * k, rgb: 0.3 + 1.6 * k, bloom: 1.1 + 1.4 * k, echo: 0.4 * k, tint: [0.62, 0.8, 1], sat: 1 });
      F.flash = v > 0.55 ? 0.95 * Math.pow((v - 0.55) / 0.45, 2) : 0.12 * decay(v, 6);
      const a = 6.283 * hash1(Math.floor(l * 40));
      F.shake = [(16 * Math.cos(a) * k) / W, (16 * Math.sin(a) * k) / H];
      break;
    }
  }
  if (reducedMotion) Object.assign(F, { flash: Math.min(F.flash, 0.1), inv: 0, glitch: 0, shake: [0, 0], zb: 0, rgb: Math.min(F.rgb, 0.2) });
  return F;
}

/* ---------- loopen efter droppet (t >= 0) ---------- */
function loopFrame(F: Frame, t: number, W: number, H: number, base: number) {
  const beatAbs = t / BEAT;
  const whole = Math.floor(beatAbs);
  const frac = beatAbs - whole;
  const lap = Math.floor(beatAbs / LOOP_BEATS);
  const b = beatAbs - lap * LOOP_BEATS;
  const ci = findCut(b);
  const cut = CUTS[ci];
  const inSec = b - cut.s0;
  const sinceCut = b - cut.b;
  const prog = clamp(sinceCut / cut.cl, 0, 1);
  const n = lap * CUT_COUNT + ci;
  F.cut = n;
  F.bloom = 1 + 0.25 * decay(frac, 5);
  const beatShake = (amt: number) => {
    const a = 6.283 * hash1(whole * 3.7);
    const e = decay(frac, 7);
    F.shake = [(Math.cos(a) * amt * e) / W, (Math.sin(a) * amt * e) / H];
  };
  F.tint = TINTS[((n % TINTS.length) + TINTS.length) % TINTS.length];
  const s = F.s0;
  s.fit = loopFit(n);
  for (let k = 1; k <= 3; k++) preloadQueue.push(loopFit(n + k));
  const col = PALETTE[((3 * n) % 7 + 7) % 7] as V3;

  switch (cut.bg) {
    case 'room':
      setBg(F, 'room');
      F.bgDark = 0.5;
      break;
    case 'solid':
      setBg(F, 'solid', mul(col, 0.92), mul(col, 0.26));
      break;
    case 'halftone':
      setBg(F, 'halftone', mul(col, 0.95), mul(col, 0.18), [28, 0.25, 0, 0]);
      break;
    case 'rays':
      setBg(F, 'rays', [0.7, 0.85, 1], [0.08, 0.16, 0.55], [0.18, 0.06, 16, 0]);
      break;
    case 'speed':
      setBg(F, 'speed', [0.95, 0.95, 1], mul(col, 0.3), [30, 0, 0, 0]);
      break;
    case 'synth':
      setBg(F, 'synth', [1, 0.25, 0.62], [0.12, 0.02, 0.2], [0.12, 1.6, 0, 0]);
      break;
    case 'checker':
      setBg(F, 'checker', mul(col, 0.9), [0.05, 0.05, 0.07], [9, 0.35, 0.35, 0]);
      break;
    case 'none':
      setBg(F, 'solid', [0.05, 0.05, 0.07], [0.02, 0.02, 0.03]);
      F.shad = 0;
      F.drop = 0;
      break;
  }

  switch (cut.mode) {
    case 'push':
      s.s = base * (1 + 0.07 * prog);
      s.rot = 0.02 * Math.sin(t * 0.9);
      F.flash = 0.5 * decay(sinceCut, 9);
      F.rgb = 0.2 + 0.6 * decay(sinceCut, 8);
      beatShake(10);
      break;
    case 'punch': {
      s.s = base * (1 + 0.18 * decay(sinceCut, 5.5));
      const side = cut.ci % 2 ? 1 : -1;
      s.tx = side * W * 0.55 * (1 - easeOut3(sinceCut / 0.2));
      F.zb = 0.7 * decay(sinceCut, 9);
      F.rgb = 0.3 + 1.1 * decay(sinceCut, 7);
      F.flash = 0.3 * decay(sinceCut, 12);
      beatShake(16);
      break;
    }
    case 'grid': {
      F.grid = 1;
      const sizes = W < 700 ? [3, 4, 3, 4, 5, 4, 5, 6] : [4, 5, 6, 8, 5, 6, 7, 9];
      F.gridN = sizes[cut.ci % sizes.length];
      F.gridSeed = (n % 97) * 1.37;
      F.gridRev = easeOut3(sinceCut / 0.22);
      F.gridInv = cut.ci % 2 ? 0.8 : 0;
      F.rgb = 0.4 + 0.8 * decay(sinceCut, 6);
      F.flash = 0.2 * decay(sinceCut, 9);
      if (cut.ci % 2) {
        s.a = 1;
        s.s = base * 0.82;
        F.drop = 0.55;
        F.shad = 0;
        F.glow = 0.8;
      } else s.a = 0;
      break;
    }
    case 'strobe': {
      s.fit = loopFit(lap * CUT_COUNT + cut.first + (cut.ci % 2));
      s.s = base * (1.04 + 0.05 * decay(sinceCut, 6)) * (cut.ci % 2 ? 1.03 : 1);
      s.rot = 0.025 * (cut.ci % 2 ? 1 : -1);
      F.inv = cut.ci % 4 === 3 && sinceCut < 0.12 ? 0.85 : 0;
      F.glitch = 0.35 + 0.5 * decay(sinceCut, 6);
      F.rgb = 1.2;
      beatShake(12);
      F.bgA = cut.ci % 2 ? [0.95, 0.95, 0.97] : mul(col, 0.9);
      break;
    }
    case 'slow': {
      const k = inSec / cut.len;
      s.s = base * (1.02 + 0.42 * easeOut3(k * 0.9));
      s.ty = H * 0.03 + 0.2 * base * easeOut3(k * 0.9);
      s.rot = 0.015 * Math.sin(t * 0.6);
      F.echo = 0.8 * (1 - 0.5 * k);
      F.glow = 0.75;
      F.bloom = 1.3 + 0.4 * decay(frac, 4);
      F.flash = 0.55 * decay(inSec, 10);
      F.rgb = 0.4 + 1.4 * decay(inSec, 5);
      beatShake(inSec < 0.5 ? 28 : 6);
      if (cut.drop) {
        F.flash = 0.92 * decay(inSec, 5);
        F.zb = 0.9 * decay(inSec, 4);
        F.rgb = 0.4 + 1.9 * decay(inSec, 4);
        F.bloom += 0.6 * decay(inSec, 3);
      }
      F.bgP = [0.1 + 0.5 * decay(inSec, 2), 0.06, 16, 0];
      break;
    }
    case 'swing': {
      const side = cut.ci % 2 ? 1 : -1;
      s.yaw = 0.75 * side * (1 - easeOut3(sinceCut / 0.55));
      s.s = base * (1.06 - 0.06 * easeOut3(prog));
      F.zb = 0.9 * decay(sinceCut, 7);
      F.rgb = 0.3 + 0.8 * decay(sinceCut, 7);
      beatShake(12);
      F.bgFlash = cut.ci % 4 === 0 ? 0.25 * decay(sinceCut, 10) : 0;
      F.glow = 0.6;
      break;
    }
    case 'break':
      s.s = base * (1.02 + 0.05 * easeOut3(inSec / 2));
      s.rot = 0.012 * Math.sin(t * 0.7);
      Object.assign(F, { sat: 0.1, bloom: 0.5, bgDark: 0.17, glow: 0.22, echo: 0.3, rgb: 0.12, tint: [0.8, 0.8, 0.85] });
      break;
  }

  switch (cut.type) {
    case 'wall':
      setWall(F, t, W, H, 4, 2, 0.92, 0.1);
      if (cut.mode === 'strobe') F.wallMode = cut.ci % 2;
      break;
    case 'wall2':
      setWall(F, t, W, H, 3, 1, 0.85, 0.06);
      break;
    case 'ghost':
      setWall(F, t, W, H, 5, 1, 0.32, 0.03);
      F.wallC = [0.8, 0.8, 0.85];
      break;
    case 'front':
      setWord(F, W, H, 1);
      F.txtW *= 1 + 0.05 * decay(sinceCut, 6);
      break;
    case 'slam': {
      setWord(F, W, H, 1);
      const big = Math.min(W * 0.98, H * 1.9);
      const k = easeOut3((inSec - 1.1) / 0.6);
      const pop = 1 + 1.4 * Math.pow(1 - easeOut3(inSec / 0.3), 2);
      F.txtW = (big + (F.txtW - big) * k) * pop;
      F.txtY *= k;
      F.txt = clamp(inSec / 0.05, 0, 1);
      break;
    }
  }

  const kick = cut.mode === 'break' ? 0 : song.kick(t);
  if (kick > 0.01) {
    s.s *= 1 + 0.035 * kick;
    F.rgb += 0.55 * kick;
    F.bloom += 0.4 * kick;
    F.flash = Math.max(F.flash, 0.1 * kick);
    const a = 6.283 * hash1(Math.floor(beatAbs * 4) * 1.37);
    F.shake = [F.shake[0] + (9 * Math.cos(a) * kick) / W, F.shake[1] + (9 * Math.sin(a) * kick) / H];
  }

  // första 1,6 beats efter droppet: tickern slår in över hela skärmen
  if (b < 1.6 && lap === 0) {
    const e = decay(b, 3.2);
    F.flash = Math.max(F.flash, 0.95 * decay(b, 4.2));
    F.rgb += 1.4 * e;
    F.zb = Math.max(F.zb, 0.9 * e);
    F.bloom += 0.8 * e;
    const big = Math.min(W * 0.98, H * 1.9);
    const pop = 1 + 1.3 * Math.pow(1 - easeOut3(b / 0.32), 2);
    F.txt = clamp(b / 0.04, 0, 1) * (1 - easeOut3((b - 1) / 0.5));
    F.txtFront = 1;
    F.txtO = 0;
    F.txtX = 0;
    F.txtY = 0;
    F.txtW = big * pop;
    F.wall *= easeOut3((b - 0.9) / 0.5);
    const a = 6.283 * hash1(Math.floor(t * 30));
    F.shake = [F.shake[0] + (30 * Math.cos(a) * e) / W, F.shake[1] + (30 * Math.sin(a) * e) / H];
    F.leak = [0.35 * e, t, 0.2];
  }

  // mjuk övertoning mellan klipp i rummet
  if (!['slow', 'strobe', 'break', 'grid'].includes(cut.mode) && sinceCut < 0.14 && n > 0 && F.bg === 0) {
    const prev = loopFit(n - 1);
    F.s1 = { ...s };
    F.s0 = { ...s, fit: prev, a: 1 - sinceCut / 0.14 };
    F.s1.a = 1;
    F.bgMix = 1;
  }
  return F;
}

/* ---------- reducerad rörelse: lugn bildspel ---------- */
function calmFrame(F: Frame, t: number, base: number) {
  const per = 3.2;
  const i = Math.floor(t / per);
  const k = (t % per) / per;
  F.cut = i;
  F.s0.fit = loopFit(i);
  F.s0.s = base * (1 + 0.03 * k);
  F.ovA = 0;
  if (k < 0.25) {
    F.s1 = { ...F.s0, a: easeOut3(k / 0.25) };
    F.s0 = { ...F.s0, fit: loopFit(i - 1), a: 1 };
    F.bgMix = easeOut3(k / 0.25);
  }
  return F;
}

export type Stage = 'gate' | 'show';

export function frameAt(stage: Stage, t: number, gateT: number, W: number, H: number, hover: number): Frame {
  const base = Math.min((H * 0.8) / 0.6, (W * 0.95) / 0.42);
  const F = baseFrame(W, H, base);
  if (stage === 'gate') return gateFrame(F, gateT, hover);
  if (t < 0) return introFrame(F, t, W, H, base);
  F.ovA = 0;
  if (reducedMotion) return calmFrame(F, t, base);
  return loopFrame(F, t, W, H, base);
}

export { at };
