import { config } from '../config';

/** Hur loopen efter droppet klipps. Summa = 64 beats (skalas om loopBeats ändras). */
export type Mode = 'punch' | 'push' | 'grid' | 'slow' | 'swing' | 'break' | 'strobe';
export type BgName = 'room' | 'solid' | 'rays' | 'halftone' | 'speed' | 'synth' | 'smoke' | 'checker' | 'none';
export type Overlay = 'wall' | 'wall2' | 'ghost' | 'front' | 'slam' | 'none';

export interface Section {
  len: number;
  mode: Mode;
  kick?: boolean;
  cut?: number;
  drop?: boolean;
  bg: BgName;
  type: Overlay;
}

const BASE: Section[] = [
  { len: 8, mode: 'punch', kick: true, bg: 'solid', type: 'wall' },
  { len: 8, mode: 'push', cut: 2, bg: 'room', type: 'front' },
  { len: 4, mode: 'grid', cut: 0.5, bg: 'none', type: 'none' },
  { len: 4, mode: 'slow', cut: 4, bg: 'rays', type: 'slam' },
  { len: 8, mode: 'swing', kick: true, bg: 'speed', type: 'wall2' },
  { len: 8, mode: 'punch', kick: true, bg: 'halftone', type: 'wall' },
  { len: 6, mode: 'push', cut: 2, bg: 'synth', type: 'front' },
  { len: 2, mode: 'break', cut: 2, bg: 'room', type: 'ghost' },
  { len: 4, mode: 'slow', cut: 4, drop: true, bg: 'rays', type: 'slam' },
  { len: 4, mode: 'strobe', cut: 0.5, bg: 'checker', type: 'wall' },
  { len: 8, mode: 'swing', kick: true, bg: 'solid', type: 'wall2' },
];

const scale = config.music.loopBeats / 64;
export const SECTIONS: Section[] = BASE.map((s) => ({ ...s, len: Math.max(1, Math.round(s.len * scale * 2) / 2) }));
export const LOOP_BEATS = SECTIONS.reduce((a, s) => a + s.len, 0);

export type Kick = [number, number];

/** Standard-kickmönster (används av synt-beaten och som reserv för egen låt) */
export function defaultKicks(): Kick[] {
  const out: Kick[] = [];
  let start = 0;
  SECTIONS.forEach((s, si) => {
    for (let b = 0; b < s.len; b++) {
      const beat = start + b;
      if (s.mode === 'break') continue;
      if (s.mode === 'slow') {
        if (b === 0) out.push([beat, 1]);
        else if (b === s.len - 1) out.push([beat + 0.5, 0.5]);
        continue;
      }
      out.push([beat, b % 4 === 0 ? 1 : b % 2 === 0 ? 0.84 : 0.72]);
      if ((s.mode === 'punch' || s.mode === 'swing') && b % 4 === 3 && (si + b) % 2 === 0) out.push([beat + 0.5, 0.46]);
      if (s.mode === 'strobe' && b % 2 === 1) out.push([beat + 0.5, 0.64]);
    }
    start += s.len;
  });
  return out.sort((a, b) => a[0] - b[0]);
}
