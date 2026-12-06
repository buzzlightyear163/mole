import { createRoot } from 'react-dom/client';
import App from './App';
import { config } from './config';
import './styles/global.css';

// färger från config → CSS-variabler
const hexRgb = (h: string) => {
  const n = parseInt(h.replace('#', ''), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};
const root = document.documentElement.style;
root.setProperty('--bg', config.colors.bg);
root.setProperty('--paper', config.colors.paper);
root.setProperty('--accent', config.colors.accent);
root.setProperty('--accent-2', config.colors.accent2);
root.setProperty('--accent-rgb', hexRgb(config.colors.accent));
root.setProperty('--accent2-rgb', hexRgb(config.colors.accent2));
if (config.music.enabled) document.body.classList.add('intro');

// skydda bilder från högerklick/drag (som referensen)
document.addEventListener('contextmenu', (e) => {
  if ((e.target as HTMLElement).closest?.('img,canvas,video')) e.preventDefault();
});
document.addEventListener('dragstart', (e) => {
  if ((e.target as HTMLElement).closest?.('img,canvas')) e.preventDefault();
});

createRoot(document.getElementById('root')!).render(<App />);
