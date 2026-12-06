import { config } from '../config';
import { B0, BEAT, DROP, song } from './audio';
import { atlas } from './fits';
import { clamp, hash3, makeCanvas, PALETTE, reducedMotion } from './util';
import { chromeGradient, DISPLAY_FONT } from './edit/text';

/** Footerns stora ticker – fylld med en rullande mosaik av alla fits */
export function footerMark(el: HTMLCanvasElement) {
  const out = el.getContext('2d')!;
  const tiles = makeCanvas(2, 2);
  const tg = tiles.getContext('2d')!;
  let W = 0,
    H = 0,
    dpr = 1,
    lastParentW = 0;
  let layers: { mask: HTMLCanvasElement; glow: HTMLCanvasElement; back: HTMLCanvasElement; rim: HTMLCanvasElement; top: number; bot: number } | null = null;
  let raf = 0,
    active = false,
    inView = false;
  let hover = 0,
    hoverT = 0,
    mx = 0.5,
    my = 0.5;
  const t0 = performance.now();

  function build() {
    const pw = el.parentElement?.clientWidth || innerWidth;
    lastParentW = pw;
    const cssW = Math.round(Math.min(pw * (pw < 600 ? 0.86 : 0.62), 660));
    const cssH = Math.round(cssW / 3.05);
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.round(cssW * dpr);
    H = Math.round(cssH * dpr);
    el.width = tiles.width = W;
    el.height = tiles.height = H;
    el.style.width = cssW + 'px';
    el.style.height = cssH + 'px';
    const text = config.ticker;
    const mk = () => makeCanvas(W, H);
    const mask = mk();
    const mg = mask.getContext('2d')!;
    let px = H * 0.92;
    mg.font = `400 ${px}px ${DISPLAY_FONT}`;
    let m = mg.measureText(text);
    px = Math.min(px, (px * (W * 0.9)) / (m.width || 1));
    const font = `400 ${px}px ${DISPLAY_FONT}`;
    mg.font = font;
    m = mg.measureText(text);
    const asc = m.actualBoundingBoxAscent || px * 0.75;
    const desc = m.actualBoundingBoxDescent || px * 0.1;
    const base = H / 2 + (asc - desc) / 2;
    const prep = (g: CanvasRenderingContext2D) => {
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.lineJoin = 'round';
    };
    prep(mg);
    mg.fillStyle = '#fff';
    mg.fillText(text, W / 2, base);
    // inre glöd: skugga från inverterad mask, klippt till texten
    const inv = mk();
    const ig = inv.getContext('2d')!;
    ig.fillStyle = '#000';
    ig.fillRect(0, 0, W, H);
    ig.globalCompositeOperation = 'destination-out';
    ig.drawImage(mask, 0, 0);
    const glow = mk();
    const gg = glow.getContext('2d')!;
    const sh = (blur: number, color: string, a: number) => {
      gg.save();
      gg.globalAlpha = a;
      gg.shadowColor = color;
      gg.shadowBlur = blur;
      gg.shadowOffsetX = W * 3;
      gg.drawImage(inv, -W * 3, 0);
      gg.restore();
    };
    sh(px * 0.26, 'rgba(40,110,255,1)', 1);
    sh(px * 0.26, 'rgba(40,110,255,1)', 0.8);
    sh(px * 0.09, 'rgba(120,190,255,1)', 1);
    sh(px * 0.028, 'rgba(225,240,255,1)', 0.9);
    gg.globalCompositeOperation = 'destination-in';
    gg.drawImage(mask, 0, 0);
    const back = mk();
    const bg = back.getContext('2d')!;
    prep(bg);
    bg.shadowColor = 'rgba(90,169,255,.6)';
    bg.shadowBlur = px * 0.22;
    bg.lineWidth = px * 0.075;
    bg.strokeStyle = '#05060a';
    bg.strokeText(text, W / 2, base);
    bg.shadowBlur = 0;
    bg.strokeText(text, W / 2, base);
    const rim = mk();
    const rg = rim.getContext('2d')!;
    prep(rg);
    rg.lineWidth = px * 0.026;
    rg.strokeStyle = chromeGradient(rg, base - asc, base + desc);
    rg.strokeText(text, W / 2, base);
    layers = { mask, glow, back, rim, top: base - asc, bot: base + desc };
  }

  function frame(now: number) {
    raf = active ? requestAnimationFrame(frame) : 0;
    if (!layers || !atlas.canvas) return;
    const el2 = (now - t0) / 1000;
    hover += (hoverT - hover) * 0.08;
    const s = song.raw();
    const playing = s != null;
    const beat = ((playing ? s : el2) - (playing ? B0 : 0)) / BEAT;
    const bi = Math.floor(beat);
    const pulse = playing && s >= DROP ? song.kick(s - DROP) : 0.5 * Math.exp(-(beat - bi) * 6);
    const cell = Math.max(24 * dpr, (layers.bot - layers.top) / 2.6);
    const ox = el2 * cell * 0.32 + (mx - 0.5) * cell * 1.1 * hover;
    const oy = el2 * cell * 0.1 + (my - 0.5) * cell * 0.6 * hover;
    const C = atlas.C;
    tg.globalCompositeOperation = 'source-over';
    tg.globalAlpha = 1;
    tg.fillStyle = '#0b0b10';
    tg.fillRect(0, 0, W, H);
    const gap = Math.max(0.5, dpr * 0.5);
    const c0 = Math.floor(-ox / cell) - 1;
    const r0 = Math.floor((layers.top - oy) / cell) - 1;
    const r1 = Math.ceil((layers.bot - oy) / cell) + 1;
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c < c0 + W / cell + 3; c++) {
        const x = c * cell + ox,
          y = r * cell + oy;
        const phase = hash3(c, r, 9) * 5;
        const local = (beat + phase) % 5;
        const gen = Math.floor((beat + phase) / 5);
        const id = Math.floor(hash3(c, r, gen) * atlas.N) % atlas.N;
        const col = PALETTE[Math.floor(hash3(c, r, gen + 0.5) * 7) % 7];
        const flash = Math.max(0, 1 - local / 0.3);
        tg.fillStyle = `rgb(${(col[0] * 150) | 0},${(col[1] * 150) | 0},${(col[2] * 150) | 0})`;
        tg.fillRect(x + gap, y + gap, cell - 2 * gap, cell - 2 * gap);
        const big = cell * (1 + 0.25 * flash),
          off = (big - cell) / 2;
        tg.drawImage(atlas.canvas, (id % atlas.COLS) * C, Math.floor(id / atlas.COLS) * C, C, C, x - off + gap, y - off + gap, big - 2 * gap, big - 2 * gap);
        if (flash > 0) {
          tg.globalAlpha = flash * 0.75;
          tg.fillStyle = '#fff';
          tg.fillRect(x + gap, y + gap, cell - 2 * gap, cell - 2 * gap);
          tg.globalAlpha = 1;
        }
      }
    const sx = hover > 0.2 ? mx : ((el2 * 0.22) % 1.8) - 0.4;
    const sw = tg.createLinearGradient(W * (sx - 0.18), 0, W * (sx + 0.18), H * 0.4);
    sw.addColorStop(0, 'rgba(255,255,255,0)');
    sw.addColorStop(0.5, `rgba(255,244,230,${0.16 + 0.14 * hover})`);
    sw.addColorStop(1, 'rgba(255,255,255,0)');
    tg.globalCompositeOperation = 'lighter';
    tg.fillStyle = sw;
    tg.fillRect(0, 0, W, H);
    tg.globalCompositeOperation = 'destination-in';
    tg.drawImage(layers.mask, 0, 0);
    out.clearRect(0, 0, W, H);
    out.globalAlpha = 0.85 + 0.15 * pulse;
    out.drawImage(layers.back, 0, 0);
    out.globalAlpha = 1;
    out.drawImage(tiles, 0, 0);
    out.globalCompositeOperation = 'lighter';
    out.globalAlpha = Math.min(1, 0.62 + 0.5 * pulse + 0.3 * hover);
    out.drawImage(layers.glow, 0, 0);
    out.globalCompositeOperation = 'source-over';
    out.globalAlpha = 1;
    out.drawImage(layers.rim, 0, 0);
  }

  const run = (on: boolean) => {
    if (on === active) return;
    active = on;
    if (on && !raf) raf = requestAnimationFrame(frame);
  };

  build();
  atlas.build();
  const io = new IntersectionObserver((e) => {
    inView = e[0].isIntersecting;
    run(inView && !document.hidden);
  }, { rootMargin: '120px' });
  io.observe(el);
  const onVis = () => run(inView && !document.hidden);
  document.addEventListener('visibilitychange', onVis);
  let rt = 0;
  const onResize = () => {
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      if ((el.parentElement?.clientWidth || 0) !== lastParentW || Math.min(devicePixelRatio || 1, 2) !== dpr) build();
    }, 150);
  };
  addEventListener('resize', onResize);
  const host = el.closest('footer') || el.parentElement!;
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    mx = clamp((e.clientX - r.left) / r.width, 0, 1);
    my = clamp((e.clientY - r.top) / r.height, 0, 1);
    hoverT = 1;
    if (!reducedMotion)
      el.style.transform = `perspective(900px) rotateX(${(10 * (0.5 - my)).toFixed(2)}deg) rotateY(${(16 * (mx - 0.5)).toFixed(2)}deg) scale(1.03)`;
  };
  const onLeave = () => {
    hoverT = 0;
    el.style.transform = '';
  };
  host.addEventListener('pointermove', onMove as EventListener);
  host.addEventListener('pointerleave', onLeave);
  document.fonts?.ready.then(build);

  return () => {
    active = false;
    io.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    removeEventListener('resize', onResize);
    host.removeEventListener('pointermove', onMove as EventListener);
    host.removeEventListener('pointerleave', onLeave);
  };
}
