import { useEffect, useRef, useState } from 'react';

const EVT = 'mall:toast';
export const toast = (msg: string) => window.dispatchEvent(new CustomEvent(EVT, { detail: msg }));

export function Toast() {
  const [msg, setMsg] = useState('');
  const [on, setOn] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    const f = (e: Event) => {
      setMsg((e as CustomEvent<string>).detail);
      setOn(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setOn(false), 2600);
    };
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return (
    <div className={'toast' + (on ? ' on' : '')} role="status" aria-live="polite">
      {msg}
    </div>
  );
}
