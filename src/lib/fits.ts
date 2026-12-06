import { config } from '../config';
import { getImage, loadImage, makeCanvas } from './util';

export interface Fit {
  key: string;
  i: number;
  src: string;
}

export const FITS: Fit[] = Array.from({ length: config.fitCount }, (_, i) => ({
  key: 'F' + i,
  i,
  src: config.fitPath(i),
}));

export const fitAt = (i: number) => FITS[((i % FITS.length) + FITS.length) % FITS.length];

/** Atlas: alla fits som 256px-rutor i 10x8 (max 80) — används av grid, launch-chart och footer */
export const atlas = {
  C: 256,
  COLS: 10,
  ROWS: 8,
  N: Math.min(80, FITS.length),
  canvas: null as HTMLCanvasElement | null,
  soft: null as HTMLCanvasElement | null,
  gray: null as HTMLCanvasElement | null,
  version: 0,
  ready: null as Promise<void> | null,
  build() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const C = this.C;
      const cv = makeCanvas(C * this.COLS, C * this.ROWS);
      const g = cv.getContext('2d')!;
      const ims = await Promise.all(FITS.slice(0, this.N).map((f) => loadImage(f.src).catch(() => null)));
      ims.forEach((im, n) => {
        if (!im) return;
        // beskär till överkroppen så rutan fylls av figuren
        const s = im.naturalWidth / 1024;
        g.drawImage(im, 150 * s, 200 * s, 724 * s, 724 * s, (n % this.COLS) * C, Math.floor(n / this.COLS) * C, C, C);
      });
      this.canvas = cv;
      this.version++;
      // mjuk + grå variant för launch-sekvensen
      const soft = makeCanvas(cv.width, cv.height);
      const sg = soft.getContext('2d', { willReadFrequently: true })!;
      sg.drawImage(cv, 0, 0);
      const gray = makeCanvas(cv.width, cv.height);
      const gg = gray.getContext('2d')!;
      try {
        const d = sg.getImageData(0, 0, soft.width, soft.height);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          const l = 0.62 * (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]);
          p[i] = l * 1.08;
          p[i + 1] = l * 0.92;
          p[i + 2] = l * 0.9;
        }
        gg.putImageData(d, 0, 0);
      } catch {
        gg.globalAlpha = 0.5;
        gg.drawImage(cv, 0, 0);
      }
      this.soft = soft;
      this.gray = gray;
    })();
    return this.ready;
  },
};

export const fitImage = (i: number) => getImage(fitAt(i).src);
