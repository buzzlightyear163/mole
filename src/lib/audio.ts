import { config } from '../config';
import { defaultKicks, type Kick, LOOP_BEATS, SECTIONS } from './plan';

const M = config.music;
export const BEAT = 60 / M.bpm;
export const B0 = M.firstBeat;
export const DROP = B0 + M.introBeats * BEAT;
export const LOOP_END = DROP + LOOP_BEATS * BEAT;
/** låttid (s) för beat k */
export const at = (k: number) => B0 + k * BEAT;

type Ctx = AudioContext;

/* ------------------------------------------------------------------ */
/*  Inbyggd synt-beat (används när ingen mp3 är angiven)               */
/* ------------------------------------------------------------------ */
async function renderSynth(kicks: Kick[]): Promise<AudioBuffer> {
  const sr = 44100;
  const len = Math.ceil((LOOP_END + 0.5) * sr);
  const ac = new OfflineAudioContext(2, len, sr);
  const master = ac.createGain();
  master.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master.connect(comp).connect(ac.destination);

  const noise = ac.createBuffer(1, sr, sr);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const env = (g: GainNode, t: number, peak: number, dur: number, attack = 0.002) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };
  const kick = (t: number, amp: number) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(165, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
    env(g, t, amp * 0.95, 0.42);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.45);
  };
  const noiseHit = (t: number, amp: number, type: BiquadFilterType, f: number, dur: number, q = 0.8) => {
    const s = ac.createBufferSource();
    s.buffer = noise;
    const fl = ac.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ac.createGain();
    env(g, t, amp, dur);
    s.connect(fl).connect(g).connect(master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  };
  const snare = (t: number, amp: number) => {
    noiseHit(t, amp * 0.5, 'bandpass', 1900, 0.2);
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 190;
    const g = ac.createGain();
    env(g, t, amp * 0.25, 0.12);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.14);
  };
  const hat = (t: number, amp: number, open = false) => noiseHit(t, amp * 0.12, 'highpass', 7600, open ? 0.24 : 0.05);
  const tone = (t: number, f: number, dur: number, amp: number, type: OscillatorType, cutoff: number) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const fl = ac.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = cutoff;
    fl.Q.value = 3;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.012);
    g.gain.exponentialRampToValueAtTime(amp * 0.5, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl).connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  const impact = (t: number, amp: number) => {
    kick(t, amp);
    noiseHit(t, amp * 0.45, 'lowpass', 3200, 0.5);
    tone(t, 55, 0.7, amp * 0.3, 'sine', 400);
  };
  const riser = (t0: number, t1: number, amp: number) => {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const fl = ac.createBiquadFilter();
    fl.type = 'bandpass';
    fl.Q.value = 1.4;
    fl.frequency.setValueAtTime(380, t0);
    fl.frequency.exponentialRampToValueAtTime(6500, t1);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp, t1);
    g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.05);
    s.connect(fl).connect(g).connect(master);
    s.start(t0);
    s.stop(t1 + 0.06);
  };
  const pad = (t0: number, t1: number, freqs: number[], amp: number) => {
    const fl = ac.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(280, t0);
    fl.frequency.linearRampToValueAtTime(1500, t1);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.6);
    g.gain.setValueAtTime(amp, t1 - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t1);
    fl.connect(g).connect(master);
    freqs.forEach((f, i) => {
      [-6, 6].forEach((det) => {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det + i;
        o.connect(fl);
        o.start(t0);
        o.stop(t1);
      });
    });
  };

  // ackord (A-moll): Am F C G
  const roots = [55, 43.65, 65.41, 49];
  const chords = [
    [220, 261.6, 329.6],
    [174.6, 220, 261.6],
    [196, 261.6, 329.6],
    [196, 246.9, 293.7],
  ];

  /* ---------- intro ---------- */
  const cueBeats = config.intro.map((c) => c.beat);
  const cStart = config.chart.start;
  const cCrash = config.chart.crash;
  const cEnd = config.chart.end;
  for (let bar = 0; bar * 4 < cStart; bar++) {
    pad(at(bar * 4), at(Math.min(cStart, bar * 4 + 4)), chords[bar % 4], 0.03);
  }
  for (let b = 2; b < cStart; b++) {
    kick(at(b), 0.5);
    if (b >= 8) hat(at(b + 0.5), 0.8);
    if (b >= 14 && b % 2 === 1) snare(at(b), 0.5);
  }
  config.intro.forEach((c) => {
    if (c.beat >= cStart && c.fx !== 'one' && c.fx !== 'big') return;
    const hard = c.fx === 'punch' || c.fx === 'rug2' || c.fx === 'up';
    impact(at(c.beat), hard ? 1 : 0.7);
    if (c.fx === 'rug' || c.fx === 'rug2') tone(at(c.beat + 0.5), 300, 0.6, 0.12, 'square', 900);
  });
  // launch: pumpande hats + riser
  for (let b = cStart; b < cCrash; b += 0.5) {
    hat(at(b), 1 + (b - cStart) / (cCrash - cStart));
    if (b % 1 === 0) kick(at(b), 0.75);
  }
  riser(at(cStart), at(cCrash), 0.22);
  impact(at(cCrash), 1);
  {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    const t = at(cCrash);
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 1.1);
    const g = ac.createGain();
    env(g, t, 0.18, 1.2, 0.01);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 1.25);
  }
  // en blev kvar: klocka
  [659.3, 880, 1318.5].forEach((f, i) => tone(at(cEnd) + i * 0.02, f, 1.6, 0.06 / (i + 1), 'sine', 4000));
  // upptakt till droppet
  const lastCue = cueBeats.length ? Math.max(...cueBeats) : M.introBeats - 1;
  riser(at(lastCue - 0.5), DROP, 0.3);
  for (let b = lastCue; b < M.introBeats; b += 0.25) snare(at(b), 0.25 + 0.5 * ((b - lastCue) / (M.introBeats - lastCue)));

  /* ---------- loop ---------- */
  kicks.forEach(([b, s]) => {
    const t = DROP + b * BEAT;
    kick(t, 0.6 + 0.4 * s);
  });
  let start = 0;
  SECTIONS.forEach((sec) => {
    for (let b = 0; b < sec.len; b++) {
      const beat = start + b;
      const t = DROP + beat * BEAT;
      const bar = Math.floor(beat / 4) % 4;
      if (sec.mode === 'break') {
        if (b === 0) pad(t, t + sec.len * BEAT, chords[bar], 0.035);
        continue;
      }
      if (sec.mode === 'slow') {
        if (b === 0) {
          pad(t, t + sec.len * BEAT, chords[bar], 0.04);
          if (sec.drop) impact(t, 1);
        }
        hat(t + BEAT * 0.5, 0.6, b % 2 === 1);
        if (b === sec.len - 1) riser(t, t + BEAT, 0.2);
        continue;
      }
      if (beat % 2 === 1) snare(t, 0.9);
      hat(t + BEAT * 0.5, 1, beat % 4 === 3);
      if (sec.mode === 'strobe' || sec.mode === 'punch') hat(t + BEAT * 0.25, 0.6), hat(t + BEAT * 0.75, 0.6);
      tone(t, roots[bar], BEAT * 0.45, 0.22, 'sawtooth', 520);
      tone(t + BEAT * 0.5, roots[bar] * 2, BEAT * 0.3, 0.14, 'sawtooth', 640);
    }
    start += sec.len;
  });

  return ac.startRendering();
}

/* ------------------------------------------------------------------ */
/*  Kick-detektering för egen låt                                       */
/* ------------------------------------------------------------------ */
async function detectKicks(buf: AudioBuffer): Promise<Kick[] | null> {
  try {
    const sr = 11025;
    const dur = Math.min(LOOP_END, buf.duration) - DROP;
    if (dur <= 2) return null;
    const ac = new OfflineAudioContext(1, Math.ceil(dur * sr), sr);
    const s = ac.createBufferSource();
    s.buffer = buf;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    s.connect(lp).connect(ac.destination);
    s.start(0, DROP, dur);
    const out = (await ac.startRendering()).getChannelData(0);
    const hop = 128;
    const env: number[] = [];
    for (let i = 0; i + hop <= out.length; i += hop) {
      let e = 0;
      for (let j = 0; j < hop; j++) e += out[i + j] * out[i + j];
      env.push(Math.sqrt(e / hop));
    }
    const on = env.map((v, i) => Math.max(0, v - (env[i - 1] ?? v)));
    const mean = on.reduce((a, b) => a + b, 0) / on.length;
    const sd = Math.sqrt(on.reduce((a, b) => a + (b - mean) ** 2, 0) / on.length);
    const th = mean + 1.4 * sd;
    const minGap = (0.3 * BEAT * sr) / hop;
    const peaks: [number, number][] = [];
    for (let i = 2; i < on.length - 2; i++) {
      if (on[i] > th && on[i] >= on[i - 1] && on[i] >= on[i + 1]) {
        const last = peaks[peaks.length - 1];
        if (last && i - last[0] < minGap) {
          if (on[i] > last[1]) peaks[peaks.length - 1] = [i, on[i]];
        } else peaks.push([i, on[i]]);
      }
    }
    if (peaks.length < 8) return null;
    const mx = Math.max(...peaks.map((p) => p[1]));
    const res: Kick[] = [];
    peaks.forEach(([i, v]) => {
      const beat = Math.round(((i * hop) / sr / BEAT) * 4) / 4;
      if (beat >= LOOP_BEATS) return;
      if (res.length && res[res.length - 1][0] === beat) return;
      res.push([beat, 0.4 + 0.6 * (v / mx)]);
    });
    return res.length >= 8 ? res : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Låt-klocka                                                          */
/* ------------------------------------------------------------------ */
let kicks: Kick[] = defaultKicks();

class Song {
  ctx: Ctx | null = null;
  buf: AudioBuffer | null = null;
  gain: GainNode | null = null;
  src: AudioBufferSourceNode | null = null;
  mode: 0 | 1 | 2 = 0; // 0 = ej startad, 1 = ljud, 2 = tyst klocka
  off = 0;
  perfAt = 0;
  perfSong = 0;
  last = 0;
  held = false;
  muted = false;
  vol = 1;
  watchdog = 0;
  readonly has = M.enabled;

  async load(): Promise<boolean> {
    if (!this.has) return false;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      if (M.src) {
        const data = await (await fetch(M.src)).arrayBuffer();
        this.buf = await this.ctx.decodeAudioData(data);
        const k = await detectKicks(this.buf);
        if (k) kicks = k;
      } else {
        this.buf = await renderSynth(kicks);
      }
      this.gain = this.ctx.createGain();
      this.gain.connect(this.ctx.destination);
      this.applyGain();
      return true;
    } catch (e) {
      console.warn('music off', e);
      this.buf = null;
      return false;
    }
  }

  private applyGain() {
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(this.muted ? 0 : this.vol * M.volume, this.ctx.currentTime, 0.06);
  }

  private silent(t: number) {
    this.mode = 2;
    this.perfAt = performance.now();
    this.perfSong = t;
    this.last = t;
  }

  play(t: number) {
    this.last = t;
    if (!this.buf || !this.ctx) return this.silent(t);
    const ctx = this.ctx;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (this.src) {
      try {
        this.src.stop();
        this.src.disconnect();
      } catch {
        /* */
      }
    }
    const s = ctx.createBufferSource();
    s.buffer = this.buf;
    s.loop = true;
    s.loopStart = DROP;
    s.loopEnd = Math.min(LOOP_END, this.buf.duration);
    s.connect(this.gain!);
    const when = ctx.currentTime + 0.04;
    s.start(when, Math.max(0, t));
    this.src = s;
    this.off = when - t;
    this.mode = 1;
    clearTimeout(this.watchdog);
    this.watchdog = window.setTimeout(() => {
      if (this.mode === 1 && ctx.state !== 'running' && !this.held) {
        try {
          s.stop();
        } catch {
          /* */
        }
        this.silent(this.last);
      }
    }, 1800);
  }

  /** nuvarande låttid i sekunder (null = ej startad) */
  raw(): number | null {
    if (this.mode === 0) return null;
    let t: number;
    if (this.mode === 1) {
      const ctx = this.ctx!;
      if (ctx.state !== 'running') return this.last;
      t = ctx.currentTime - (ctx.outputLatency || 0) - this.off;
      if (t < this.last && this.last - t < 0.12) t = this.last;
    } else {
      t = this.held ? this.last : this.perfSong + (performance.now() - this.perfAt) / 1000;
    }
    return (this.last = t);
  }

  hold(h: boolean) {
    if (h === this.held) return;
    this.held = h;
    if (this.mode === 1 && this.ctx) {
      if (h) this.ctx.suspend().catch(() => {});
      else this.ctx.resume().catch(() => {});
    } else if (this.mode === 2 && !h) {
      this.perfAt = performance.now();
      this.perfSong = this.last;
    }
  }

  setVol(v: number) {
    if (Math.abs(v - this.vol) < 0.01) return;
    this.vol = v;
    this.applyGain();
  }

  mute(m: boolean) {
    this.muted = m;
    this.applyGain();
  }

  /** [index, styrka (avklingande), sekunder sedan kick] för tid sedan droppet */
  kickAt(t: number): [number, number, number] {
    if (t < 0 || !kicks.length) return [-1, 0, 0];
    const L = LOOP_BEATS;
    const b = (t / BEAT) % L;
    let lo = 0,
      hi = kicks.length - 1,
      idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (kicks[mid][0] <= b) {
        idx = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    const k = idx < 0 ? kicks[kicks.length - 1] : kicks[idx];
    const dt = (idx < 0 ? b + L - k[0] : b - k[0]) * BEAT;
    return [idx, k[1] * Math.exp(-dt * 9), dt];
  }

  kick(t: number) {
    return this.kickAt(t)[1];
  }

  get kicks() {
    return kicks;
  }
  get ok() {
    return !!this.buf;
  }
}

export const song = new Song();
