export type V3 = [number, number, number];

export interface Sprite {
  fit: number;
  tx: number;
  ty: number;
  s: number;
  rot: number;
  yaw: number;
  a: number;
}

/** Allt som beskriver en bildruta i edit-motorn */
export interface Frame {
  cut: number;
  s0: Sprite;
  s1: Sprite | null;
  bgMix: number;
  flash: number;
  inv: number;
  rgb: number;
  zb: number;
  glitch: number;
  shake: [number, number];
  bloom: number;
  echo: number;
  glow: number;
  tint: V3;
  bgFlash: number;
  bgDark: number;
  sat: number;
  bg: number;
  bgA: V3;
  bgB: V3;
  bgP: [number, number, number, number];
  txt: number;
  txtO: number;
  txtFront: number;
  txtX: number;
  txtY: number;
  txtW: number;
  wall: number;
  wallRows: number;
  wallH: number;
  wallGap: number;
  wallOff: [number, number];
  wallY: number;
  wallMode: number;
  wallC: V3;
  grid: number;
  gridN: number;
  gridRev: number;
  gridSeed: number;
  gridInv: number;
  shad: number;
  drop: number;
  ovA: number;
  sweep: V3;
  leak: V3;
  bars: number;
}

export const BG = { room: 0, solid: 1, rays: 2, halftone: 3, speed: 4, synth: 5, smoke: 6, checker: 7, none: 8 } as const;

export function baseFrame(W: number, H: number, base: number): Frame {
  return {
    cut: 0,
    s0: { fit: 0, tx: 0, ty: H * 0.03, s: base, rot: 0, yaw: 0, a: 1 },
    s1: null,
    bgMix: 0,
    flash: 0,
    inv: 0,
    rgb: 0.15,
    zb: 0,
    glitch: 0,
    shake: [0, 0],
    bloom: 1.05,
    echo: 0,
    glow: 0.45,
    tint: [1, 0.48, 0.1],
    bgFlash: 0,
    bgDark: 0.5,
    sat: 1,
    bg: 0,
    bgA: [0, 0, 0],
    bgB: [0, 0, 0],
    bgP: [0, 0, 0, 0],
    txt: 0,
    txtO: 0,
    txtFront: 1,
    txtX: 0,
    txtY: H * 0.31,
    txtW: Math.min(W * 0.62, H * 1.05),
    wall: 0,
    wallRows: 4,
    wallH: 0,
    wallGap: 0,
    wallOff: [0, 0],
    wallY: 0,
    wallMode: 2,
    wallC: [1, 1, 1],
    grid: 0,
    gridN: 6,
    gridRev: 1,
    gridSeed: 0,
    gridInv: 0,
    shad: 0,
    drop: 0,
    ovA: 1,
    sweep: [0, 0.1, 0],
    leak: [0, 0, 0],
    bars: 0,
  };
}
