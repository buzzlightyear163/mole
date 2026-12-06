import { useEffect, useRef, useState } from 'react';
import { config } from '../config';
import { B0, BEAT, song } from '../lib/audio';
import { FITS } from '../lib/fits';
import { BGS, bgCanvas, bgThumb, renderPfp, RollFx, SIZE, type PfpState } from '../lib/pfp';
import { downloadBlob, getImage, reducedMotion, sleep } from '../lib/util';
import { toast } from './Toast';

function BgButton({ k, name, pressed, onPick }: { k: string; name: string; pressed: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    bgThumb(k, ref.current!).catch(() => {});
  }, [k]);
  return (
    <button type="button" className="bg" title={name} aria-label={name} aria-pressed={pressed} onClick={onPick}>
      <canvas ref={ref} width={92} height={92} />
    </button>
  );
}

export function PfpMaker() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const fitsRef = useRef<HTMLDivElement>(null);
  const fx = useRef<RollFx | null>(null);
  const ver = useRef(0);
  const rolling = useRef(false);
  const [st, setSt] = useState<PfpState>({ fit: 0, bg: 'room', glow: true, close: true });
  const [pop, setPop] = useState(0);

  const draw = (s: PfpState) => {
    const v = ++ver.current;
    return renderPfp(canvas.current!, s, () => v === ver.current).catch(() => {});
  };

  useEffect(() => {
    draw(st);
  }, [st]);

  useEffect(() => {
    fx.current = new RollFx(frame.current!, canvas.current!);
    document.fonts?.ready.then(() => draw(st));
  }, []);

  const pick = (p: Partial<PfpState>) => {
    if (rolling.current) return;
    setSt((s) => ({ ...s, ...p }));
  };

  const random = async () => {
    if (rolling.current) return;
    rolling.current = true;
    const steps = reducedMotion ? 1 : 8;
    const seq: PfpState[] = [];
    let last = st.fit;
    for (let i = 0; i < steps; i++) {
      let f = last,
        guard = 0;
      while (f === last && guard++ < 8 && FITS.length > 1) f = Math.floor(Math.random() * FITS.length);
      last = f;
      let bg = BGS[Math.floor(Math.random() * BGS.length)].key;
      if (i < steps - 1 && bg === 'room' && Math.random() < 0.6) bg = BGS[1 + Math.floor(Math.random() * (BGS.length - 1))].key;
      seq.push({ ...st, fit: f, bg });
    }
    const last2 = seq[seq.length - 1];
    last2.glow = Math.random() > 0.25;
    last2.close = Math.random() > 0.25;
    const fxOn = fx.current?.start() ?? false;
    await Promise.race([Promise.all(seq.map((s) => Promise.all([getImage(config.fitPath(s.fit)).catch(() => null), bgCanvas(s.bg).catch(() => null)]))), sleep(1600)]);
    // klipp i takt med musiken om den spelar
    const offs = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
    let t0 = performance.now() + 40;
    const s = song.raw();
    if (s != null && !song.muted) {
      const b = (s - B0) / BEAT;
      const nb = Math.ceil(b * 4 + 0.2) / 4;
      t0 = performance.now() + (nb - b) * BEAT * 1000;
    }
    for (let i = 0; i < seq.length; i++) {
      const wait = t0 + offs[Math.min(i, offs.length - 1)] * BEAT * 1000 - performance.now();
      if (wait > 0) await sleep(wait);
      ver.current++;
      const v = ver.current;
      await renderPfp(canvas.current!, seq[i], () => v === ver.current).catch(() => {});
      if (fxOn) fx.current!.cut(i === seq.length - 1, i === 3 || i === 5);
    }
    setPop((p) => p + 1);
    rolling.current = false;
    setSt(last2);
    setTimeout(() => {
      fitsRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, 30);
    if (fxOn) {
      await sleep(800);
      fx.current!.stop();
    }
  };

  const download = () => {
    canvas.current!.toBlob((b) => {
      if (!b) return toast("couldn't export. try again.");
      downloadBlob(b, config.pfp.fileName);
      toast('downloaded');
    }, 'image/png');
  };

  useEffect(() => {
    if (!pop) return;
    const f = frame.current!;
    f.classList.remove('pop');
    void f.offsetWidth;
    f.classList.add('pop');
  }, [pop]);

  const bgName = BGS.find((b) => b.key === st.bg)?.name || '';

  return (
    <section className="maker" id="pfp" aria-labelledby="pfpTitle">
      <div className="maker-h">
        <h2 className="chrome" id="pfpTitle">
          {config.pfp.title}
        </h2>
        <p>{config.pfp.sub}</p>
      </div>
      <div className="rig">
        <div className="panel stage">
          <div className="frame" ref={frame}>
            <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label={`your ${config.ticker} pfp`} />
          </div>
          <div className="acts">
            <button className="pill" onClick={random}>
              random
            </button>
            <button className="pill hot" onClick={download}>
              download
            </button>
          </div>
        </div>
        <div className="panel ctrl">
          <div className="row">
            <div className="row-h">
              <span>fit</span>
              <span>{FITS.length} fits</span>
            </div>
            <div className="fits" ref={fitsRef} role="group" aria-label="fit">
              {FITS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className="fit"
                  aria-label={'fit ' + String(f.i).padStart(2, '0')}
                  aria-pressed={st.fit === f.i}
                  onClick={() => pick({ fit: f.i })}
                >
                  <img src={f.src} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <div className="row-h">
              <span>background</span>
              <span>{bgName}</span>
            </div>
            <div className="bgs" role="group" aria-label="background">
              {BGS.map((b) => (
                <BgButton key={b.key} k={b.key} name={b.name} pressed={st.bg === b.key} onPick={() => pick({ bg: b.key })} />
              ))}
            </div>
          </div>
          <div className="row">
            <div className="toggles">
              <button className="tog" aria-pressed={st.glow} onClick={() => pick({ glow: !st.glow })}>
                glow
              </button>
              <button className="tog" aria-pressed={st.close} onClick={() => pick({ close: !st.close })}>
                close-up
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
