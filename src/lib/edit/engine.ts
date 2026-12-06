import { useSyncExternalStore } from 'react';
import { config } from '../../config';
import { at, DROP, song } from '../audio';
import { atlas, fitAt } from '../fits';
import { clamp, reducedMotion, sleep } from '../util';
import { buildCuts, frameAt, preloadQueue, reshuffle, type Stage } from './director';
import { overlay } from './overlay';
import { Renderer } from './renderer';

const CUES = [...config.intro].sort((a, b) => a.beat - b.beat);

/* ---------- liten store för UI-läge (mute-knappar m.m.) ---------- */
type UI = { muted: boolean; playing: boolean; revealed: boolean };
let ui: UI = { muted: false, playing: false, revealed: !config.music.enabled };
const subs = new Set<() => void>();
const setUI = (p: Partial<UI>) => {
  ui = { ...ui, ...p };
  subs.forEach((f) => f());
};
export const useUI = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => ui,
  );

class Engine {
  private r: Renderer | null = null;
  private stage: Stage = 'gate';
  private gateAt = performance.now();
  private showAt = performance.now();
  private started = false;
  private ready = false;
  private cueIdx = 0;
  private revealed = false;
  private calm = 0;
  private visible = true;
  private hover = 0;
  private hoverTarget = 0;
  private last = 0;
  private gl = false;
  private booted = false;
  private fallbackTimer = 0;

  async boot(edit: HTMLCanvasElement, ov: HTMLCanvasElement, fallback: HTMLImageElement) {
    if (this.booted) return;
    this.booted = true;
    const body = document.body;
    const hasMusic = song.has;
    if (!hasMusic) {
      body.classList.remove('intro');
      this.stage = 'show';
    }
    const musicP = hasMusic ? song.load().then((ok) => (buildCuts(), ok)) : Promise.resolve(false);

    // typsnitt först så att text-texturer blir rätt
    const fonts = [
      '400 100px "Dela Gothic One"',
      '600 16px "Chakra Petch"',
      '700 16px "Chakra Petch"',
      'italic 900 100px Montserrat',
      'italic 400 100px "Instrument Serif"',
      '700 100px "JetBrains Mono"',
    ];
    try {
      await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))), sleep(3000)]);
    } catch {
      /* */
    }
    overlay.init(ov);
    atlas.build();
    this.bindPage();

    const r = new Renderer(edit);
    this.gl = r.init();
    if (this.gl) {
      this.r = r;
      document.documentElement.classList.add('gl');
      edit.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.gl = false;
        document.documentElement.classList.add('nogl');
        overlay.domMode(true);
        this.startFallback(fallback);
      });
      r.resize();
      [0, ...CUES.slice(0, 4).map((c) => c.fit ?? 0)].forEach((i) => r.want(i));
      this.showAt = this.gateAt = performance.now();
      requestAnimationFrame(this.tick);
    } else {
      document.documentElement.classList.add('nogl');
      overlay.domMode(true);
      this.startFallback(fallback);
      requestAnimationFrame(this.tickNoGL);
    }

    if (hasMusic) {
      let musicDone = false;
      musicP.then(() => (musicDone = true));
      const t0 = performance.now();
      while (performance.now() - t0 < 9000) {
        const fitOk = !this.gl || (this.r?.ready(0) ?? true);
        overlay.progress = (musicDone ? 0.6 : 0.2 * Math.min(1, (performance.now() - t0) / 1500)) + (fitOk ? 0.4 : 0);
        if (musicDone && fitOk) break;
        await sleep(50);
      }
      overlay.progress = 1;
      await sleep(150);
      this.setReady();
    }
    document.fonts?.ready.then(() => {
      this.r?.buildWords();
      overlay.relayout();
    });
  }

  private startFallback(img: HTMLImageElement) {
    let n = 0;
    const step = () => {
      img.src = fitAt(n++).src;
    };
    step();
    clearInterval(this.fallbackTimer);
    this.fallbackTimer = window.setInterval(step, reducedMotion ? 3000 : 900);
  }

  private setReady() {
    if (this.ready) return;
    this.ready = true;
    const gate = document.getElementById('gate');
    gate?.classList.add('rdy');
    overlay.gateReady(performance.now() / 1000);
    try {
      gate?.focus({ preventScroll: true });
    } catch {
      /* */
    }
  }

  /** ENTER klickad */
  enter() {
    if (this.started || !this.ready) return;
    this.started = true;
    song.play(0);
    scrollTo(0, 0);
    this.stage = 'show';
    document.body.classList.add('playing');
    setUI({ playing: true });
    const gate = document.getElementById('gate');
    gate?.classList.add('gone');
    setTimeout(() => gate && (gate.style.display = 'none'), 900);
  }

  setHover(on: boolean) {
    this.hoverTarget = on ? 1 : 0;
  }

  skip() {
    if (this.revealed) return;
    overlay.clear();
    this.cueIdx = Math.max(0, CUES.findIndex((c) => c.tfx === 'big'));
    song.play(DROP - 0.4);
  }

  toggleMute() {
    const m = !song.muted;
    song.mute(m);
    setUI({ muted: m });
  }

  private reveal() {
    overlay.clear();
    if (this.revealed) return;
    this.revealed = true;
    const b = document.body;
    b.classList.add('reveal');
    b.classList.remove('intro');
    setUI({ revealed: true });
    setTimeout(() => b.classList.remove('reveal'), 2600);
  }

  private cues(s: number) {
    if (this.revealed) return;
    while (this.cueIdx < CUES.length && s >= at(CUES[this.cueIdx].beat) - 0.015) overlay.cue(CUES[this.cueIdx++]);
    if (s >= DROP - 0.025) this.reveal();
  }

  private bindPage() {
    const calmEl = document.getElementById('calm');
    const onScroll = () => {
      const c = clamp(scrollY / (innerHeight * 0.7), 0, 1);
      if (calmEl) calmEl.style.opacity = String(c);
      this.calm = c;
      song.setVol(1 - 0.6 * c);
      document.querySelector('.top')?.classList.toggle('solid', scrollY > innerHeight * 0.5);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
    document.addEventListener('visibilitychange', () => {
      this.visible = !document.hidden;
      song.hold(document.hidden);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('intro') && this.started) this.skip();
    });
    addEventListener('resize', () => {
      this.r?.resize();
      overlay.resize();
    });
  }

  private songTime(): number | null {
    if (this.stage === 'gate') return null;
    const s = song.raw();
    if (s != null) return s;
    return DROP + (performance.now() - this.showAt) / 1000;
  }

  private tick = (now: number) => {
    requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.hover += (this.hoverTarget - this.hover) * (1 - Math.exp(-dt * 8));
    const r = this.r;
    if (!r || !this.gl || !this.visible || document.hidden) return;
    r.resize();
    const s = this.songTime();
    if (s != null) this.cues(s);
    const t = s == null ? 0 : s - DROP;
    const gateT = (now - this.gateAt) / 1000;
    const [W, H] = r.size;
    const F = frameAt(this.stage, t, gateT, W, H, this.hover);
    while (preloadQueue.length) r.want(preloadQueue.pop()!);
    const changed = overlay.paint(s, now / 1000);
    r.draw(F, this.stage === 'gate' ? gateT : t, this.calm, changed ? overlay.canvas : null);
  };

  private tickNoGL = (now: number) => {
    requestAnimationFrame(this.tickNoGL);
    const s = this.songTime();
    if (s != null) this.cues(s);
    overlay.paint(s, now / 1000);
  };

  reshuffle() {
    reshuffle();
  }
}

export const engine = new Engine();
