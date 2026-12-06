import { config } from '../config';
import { MuteButton, SocialLinks } from './Links';

export function Header() {
  return (
    <header className="top">
      <a className="logo chrome" href="#top" aria-label={`${config.ticker}, back to top`}>
        {config.ticker}
      </a>
      <nav className="btns" aria-label="links">
        <MuteButton id="mute" />
        <SocialLinks buy />
      </nav>
    </header>
  );
}
