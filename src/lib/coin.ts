import { useSyncExternalStore } from 'react';
import { config } from '../config';

export interface CoinState {
  ca: string;
  x: string;
  community: string;
  pump: string;
  dex: string;
  mcap: number | null;
  ch: number | null;
}

const build = (ca: string, x: string, community: string): CoinState => ({
  ca,
  x,
  community,
  pump: ca ? 'https://pump.fun/coin/' + ca : '',
  dex: ca ? 'https://dexscreener.com/solana/' + ca : '',
  mcap: null,
  ch: null,
});

let state = build(config.ca.trim(), config.links.x.trim(), config.links.community.trim());
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const coin = {
  get: () => state,
  set(p: Partial<Pick<CoinState, 'ca' | 'x' | 'community'>>) {
    const next = build(p.ca ?? state.ca, p.x ?? state.x, p.community ?? state.community);
    next.mcap = state.mcap;
    next.ch = state.ch;
    state = next;
    emit();
    if (state.ca && !polling) poll();
  },
};

let polling = false;
async function poll() {
  if (!state.ca) {
    polling = false;
    return;
  }
  polling = true;
  let ok = false;
  try {
    const r = await fetch('https://api.dexscreener.com/latest/dex/tokens/' + encodeURIComponent(state.ca));
    const j = await r.json();
    const pairs = ((j.pairs || []) as Array<Record<string, unknown>>).filter((p) => !p.chainId || p.chainId === 'solana');
    if (pairs.length) {
      const liq = (p: Record<string, unknown>) => ((p.liquidity as { usd?: number })?.usd as number) || 0;
      pairs.sort((a, b) => liq(b) - liq(a));
      const p = pairs[0] as { marketCap?: number; fdv?: number; priceChange?: { h24?: number } };
      state = { ...state, mcap: p.marketCap ?? p.fdv ?? null, ch: p.priceChange?.h24 ?? null };
      ok = true;
      emit();
    }
  } catch {
    /* tyst */
  }
  setTimeout(poll, ok ? 30000 : 15000);
}
if (state.ca) poll();

export function useCoin() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
}

export async function copyText(t: string) {
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* */
    }
    ta.remove();
  }
}
