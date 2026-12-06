import { config } from '../../config';
import { makeCanvas } from '../util';

export const DISPLAY_FONT = '"Dela Gothic One", "Arial Black", Impact, sans-serif';

/** Krom-gradient (samma känsla som .chrome i CSS) */
export function chromeGradient(g: CanvasRenderingContext2D, top: number, bot: number) {
  const gr = g.createLinearGradient(0, top, 0, bot);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.34, '#e3e9f3');
  gr.addColorStop(0.5, '#7d8aa0');
  gr.addColorStop(0.535, '#2a3344');
  gr.addColorStop(0.62, '#eef2f8');
  gr.addColorStop(0.86, '#a6b3c6');
  gr.addColorStop(1, '#ffffff');
  return gr;
}

/** Tickern som textur (2048x640) – fylld krom eller bara kontur. Används till vägg + slam. */
export function wordCanvas(outline: boolean): HTMLCanvasElement {
  const c = makeCanvas(2048, 640);
  const g = c.getContext('2d')!;
  const text = config.ticker;
  let px = 560;
  g.font = `400 ${px}px ${DISPLAY_FONT}`;
  let m = g.measureText(text);
  let asc = m.actualBoundingBoxAscent || px * 0.8;
  let desc = m.actualBoundingBoxDescent || px * 0.1;
  px = Math.min((1930 * px) / (m.width || 1), (560 * px) / (asc + desc));
  g.font = `400 ${px}px ${DISPLAY_FONT}`;
  m = g.measureText(text);
  asc = m.actualBoundingBoxAscent || px * 0.8;
  desc = m.actualBoundingBoxDescent || px * 0.1;
  const base = 320 + (asc - desc) / 2;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  if (outline) {
    g.lineWidth = px * 0.03;
    g.strokeStyle = '#ffffff';
    g.strokeText(text, 1024, base);
    return c;
  }
  g.lineWidth = px * 0.07;
  g.strokeStyle = '#04050a';
  g.strokeText(text, 1024, base + px * 0.02);
  g.fillStyle = chromeGradient(g, base - asc, base + desc);
  g.fillText(text, 1024, base);
  g.globalCompositeOperation = 'source-atop';
  const warm = g.createLinearGradient(124, 0, 1924, 0);
  warm.addColorStop(0.2, 'rgba(120,190,255,0)');
  warm.addColorStop(0.5, 'rgba(160,210,255,.35)');
  warm.addColorStop(0.8, 'rgba(120,170,255,0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, 2048, 640);
  g.globalCompositeOperation = 'source-over';
  g.lineWidth = px * 0.01;
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.strokeText(text, 1024, base);
  return c;
}
