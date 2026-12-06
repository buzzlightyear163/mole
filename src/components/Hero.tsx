import { useState } from 'react';
import { config } from '../config';
import { copyText, useCoin } from '../lib/coin';
import { fmtMcap } from '../lib/util';
import { SocialLinks } from './Links';
import { toast } from './Toast';

export function Hero() {
  const c = useCoin();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await copyText(c.ca);
    setCopied(true);
    toast('ca copied');
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <section className="hero" aria-label={config.ticker}>
      <h1 className="sr">{config.ticker}</h1>
      <div className="ca">
        <b>CA</b>
        <code className={c.ca ? '' : 'soon'} title={c.ca || undefined}>
          {c.ca || 'coming soon'}
        </code>
        {c.ca && (
          <button className="copy" onClick={copy}>
            {copied ? 'copied' : 'copy'}
          </button>
        )}
      </div>
      <div className="under">
        {c.mcap != null && (
          <span className="live">
            <i />
            <span>
              mcap {fmtMcap(c.mcap)}
              {c.ch != null && (
                <>
                  {' '}
                  <span className={c.ch >= 0 ? 'up' : 'down'}>
                    {c.ch >= 0 ? '+' : ''}
                    {c.ch.toFixed(1)}%
                  </span>
                </>
              )}
            </span>
          </span>
        )}
        <span>{config.tagline}</span>
        <a href="#pfp">make your pfp</a>
        <a href="#memes">memes</a>
      </div>
      <div className="heroLinks btns">
        <SocialLinks />
      </div>
    </section>
  );
}
