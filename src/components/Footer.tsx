import { useEffect, useRef } from 'react';
import { config } from '../config';
import { footerMark } from '../lib/footerMark';
import { SocialLinks } from './Links';

export function Footer() {
  const mark = useRef<HTMLCanvasElement>(null);
  useEffect(() => footerMark(mark.current!), []);
  return (
    <footer className="foot">
      <canvas className="mark" ref={mark} role="img" aria-label={`${config.ticker}, every fit inside the letters`} />
      <nav className="btns" aria-label="links">
        <SocialLinks buy />
      </nav>
      <small>{config.footerLine}</small>
    </footer>
  );
}
