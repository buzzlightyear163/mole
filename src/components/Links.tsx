import type { ReactNode } from 'react';
import { config } from '../config';
import { useCoin } from '../lib/coin';
import { engine, useUI } from '../lib/edit/engine';
import { IconCommunity, IconSpeaker, IconX } from './Icons';

/** Länk-pill. Utan href blir den gråad med "coming soon". */
export function LinkPill({ href, hot, id, children }: { href: string; hot?: boolean; id?: string; children: ReactNode }) {
  return (
    <a
      className={'pill' + (hot ? ' hot' : '')}
      id={id}
      target="_blank"
      rel="noopener"
      href={href || undefined}
      aria-disabled={href ? undefined : true}
      title={href ? undefined : 'coming soon'}
    >
      {children}
    </a>
  );
}

export function MuteButton({ id }: { id?: string }) {
  const ui = useUI();
  return (
    <button className="pill mute" id={id} aria-pressed={ui.muted} aria-label={ui.muted ? 'unmute' : 'mute'} onClick={() => engine.toggleMute()}>
      <IconSpeaker />
    </button>
  );
}

export function SocialLinks({ buy }: { buy?: boolean }) {
  const c = useCoin();
  return (
    <>
      <LinkPill href={c.x}>
        <IconX />x
      </LinkPill>
      <LinkPill href={c.community}>
        <IconCommunity />
        community
      </LinkPill>
      <LinkPill href={c.dex}>chart</LinkPill>
      {buy && (
        <LinkPill href={c.pump} hot>
          buy {config.ticker}
        </LinkPill>
      )}
    </>
  );
}
