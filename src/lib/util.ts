export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const easeOut3 = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeOutBack = (t: number) => {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
};
/** exponentiell avklingning: 1 vid t=0, mot 0 */
export const decay = (t: number, k: number) => Math.exp(-Math.max(0, t) * k);
/** deterministisk 0..1 hash */
export const hash1 = (x: number) => {
  const v = Math.sin(x * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
export const hash3 = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const reducedMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('img ' + src));
    im.src = src;
  });
}

/** liten LRU-cache för bilder */
const cache = new Map<string, Promise<HTMLImageElement>>();
export function getImage(src: string) {
  let p = cache.get(src);
  if (p) {
    cache.delete(src);
    cache.set(src, p);
    return p;
  }
  p = loadImage(src);
  p.catch(() => cache.delete(src));
  cache.set(src, p);
  while (cache.size > 40) cache.delete(cache.keys().next().value as string);
  return p;
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function fmtMcap(v: number | null | undefined) {
  if (v == null || !isFinite(v)) return '';
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'b';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'm';
  if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'k';
  return '$' + Math.round(v);
}

export async function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** palett som används i grid, footer och färgade bakgrunder */
export const PALETTE: [number, number, number][] = [
  [0.35, 0.66, 1],
  [0.11, 0.25, 0.84],
  [1, 0.31, 0.64],
  [0.71, 1, 0.23],
  [1, 0.18, 0.18],
  [0.48, 0.23, 1],
  [0.96, 0.91, 0.85],
  [0.07, 0.07, 0.09],
];
