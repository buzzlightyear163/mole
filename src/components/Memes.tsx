import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { config } from '../config';
import { downloadBlob } from '../lib/util';
import { IconCheck, IconClose, IconNext, IconPlus, IconPrev } from './Icons';
import { toast } from './Toast';

interface Meme {
  thumb: string;
  big: string;
  alt: string;
  name: string;
}

const slug = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const MAIN: Meme[] = config.memes.items.map((m, i) => ({
  thumb: m.src,
  big: m.src,
  alt: m.alt,
  name: `${slug}-meme-${String(i + 1).padStart(2, '0')}`,
}));

/* ---------- karusell ---------- */
function Carousel({ id, label, children, count }: { id: string; label: string; children: ReactNode; count: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [inView, setIn] = useState(false);

  const update = useCallback(() => {
    const t = track.current;
    if (!t) return;
    const max = t.scrollWidth - t.clientWidth - 2;
    setEdge({ start: t.scrollLeft <= 2, end: t.scrollLeft >= max });
  }, []);

  useEffect(() => {
    const t = track.current!;
    update();
    t.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    const ro = new ResizeObserver(update);
    ro.observe(t);
    const io = new IntersectionObserver(
      (e) => {
        if (e[0].isIntersecting) {
          setIn(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(t);
    return () => {
      t.removeEventListener('scroll', update);
      removeEventListener('resize', update);
      ro.disconnect();
      io.disconnect();
    };
  }, [update]);

  useEffect(update, [count, update]);

  const go = (dir: number) => {
    const t = track.current!;
    const from = t.scrollLeft;
    const d = dir * Math.max(t.clientWidth * 0.82, 200);
    t.scrollBy({ left: d, behavior: 'smooth' });
    setTimeout(() => {
      if (Math.abs(t.scrollLeft - from) < 2) t.scrollLeft = from + d;
    }, 380);
  };

  return (
    <div className="car" id={id}>
      <button className="arrow prev" type="button" aria-label={`scroll ${label} back`} disabled={edge.start} onClick={() => go(-1)}>
        <IconPrev />
      </button>
      <div className={'track' + (inView ? ' in' : '')} ref={track}>
        {children}
      </div>
      <button className="arrow next" type="button" aria-label={`scroll ${label} forward`} disabled={edge.end} onClick={() => go(1)}>
        <IconNext />
      </button>
    </div>
  );
}

function MemeCard({ m, i, delay, onOpen }: { m: Meme; i: number; delay?: number; onOpen: (i: number) => void }) {
  return (
    <button className="meme" type="button" style={{ ['--i' as string]: delay ?? i }} onClick={() => onOpen(i)}>
      <img src={m.thumb} alt={m.alt} loading="lazy" decoding="async" />
    </button>
  );
}

/* ---------- lightbox ---------- */
function Lightbox({ list, index, onClose, onIndex }: { list: Meme[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const downX = useRef<number | null>(null);
  const n = list.length;
  const m = list[index];

  useEffect(() => {
    const d = dlg.current!;
    if (!d.open) d.showModal();
    const close = () => onClose();
    d.addEventListener('close', close);
    return () => d.removeEventListener('close', close);
  }, [onClose]);

  useEffect(() => {
    [index + 1, index - 1].forEach((k) => (new Image().src = list[(k + n) % n].big));
  }, [index, list, n]);

  const step = (d: number) => onIndex((index + d + n) % n);

  const save = async () => {
    try {
      const b = await (await fetch(m.big)).blob();
      await downloadBlob(b, m.name + (/png/.test(b.type) ? '.png' : /webp/.test(b.type) ? '.webp' : '.jpg'));
      toast('saved');
    } catch {
      toast("couldn't save. try again.");
    }
  };

  return (
    <dialog
      className="mbox"
      ref={dlg}
      aria-label="meme"
      onClick={(e) => e.target === dlg.current && dlg.current!.close()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          step(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          step(1);
        }
      }}
    >
      <div
        className="mview"
        onPointerDown={(e) => (downX.current = e.clientX)}
        onPointerUp={(e) => {
          if (downX.current == null) return;
          const dx = e.clientX - downX.current;
          downX.current = null;
          if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (downX.current = null)}
      >
        <img src={m.big} alt={m.alt} draggable={false} />
      </div>
      <div className="mbar">
        <div className="mnav">
          <button className="pill mbtn" aria-label="previous meme" onClick={() => step(-1)}>
            <IconPrev />
          </button>
          <span>
            {index + 1} / {n}
          </span>
          <button className="pill mbtn" aria-label="next meme" onClick={() => step(1)}>
            <IconNext />
          </button>
        </div>
        <div className="mnav">
          <button className="pill hot" onClick={save}>
            save
          </button>
          <button className="pill mbtn" aria-label="close" onClick={() => dlg.current!.close()}>
            <IconClose />
          </button>
        </div>
      </div>
    </dialog>
  );
}

/* ---------- drop zone för community-memes ---------- */
type DropState = 'idle' | 'ready' | 'busy' | 'err' | 'done' | 'closed';

async function prepare(file: File): Promise<Blob> {
  if (!file || !/^image\//.test(file.type)) throw new Error("that's not an image");
  if (file.size > 3e7) throw new Error('that file is too big');
  let src: ImageBitmap | HTMLImageElement;
  let w: number, h: number;
  let url = '';
  try {
    src = await createImageBitmap(file);
    w = src.width;
    h = src.height;
  } catch {
    url = URL.createObjectURL(file);
    src = await new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("couldn't read that one. try a jpg or png"));
      im.src = url;
    });
    w = src.naturalWidth;
    h = src.naturalHeight;
  }
  if (w < 200 || h < 200) throw new Error('that one is too small');
  const k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  if (url) URL.revokeObjectURL(url);
  (src as ImageBitmap).close?.();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88));
  if (!blob) throw new Error("couldn't read that one. try a jpg or png");
  return blob;
}

function DropZone({ open, hostRef }: { open: boolean; hostRef: React.RefObject<HTMLDivElement> }) {
  const [state, setState] = useState<DropState>(open ? 'idle' : 'closed');
  const [msg, setMsg] = useState('');
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState('');
  const blob = useRef<Blob | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state === 'idle' || state === 'closed') setState(open ? 'idle' : 'closed');
  }, [open]);

  const reset = () => {
    blob.current = null;
    if (preview) URL.revokeObjectURL(preview);
    setPreview('');
    setMsg('');
    setState(open ? 'idle' : 'closed');
  };

  const take = async (f: File) => {
    if (!open || state === 'busy') return;
    try {
      const b = await prepare(f);
      blob.current = b;
      if (preview) URL.revokeObjectURL(preview);
      setPreview(URL.createObjectURL(b));
      setState('ready');
    } catch (e) {
      blob.current = null;
      setMsg((e as Error).message);
      setState('err');
    }
  };

  const send = async () => {
    if (!blob.current || state === 'busy') return;
    setState('busy');
    try {
      let dup = false;
      if (config.community.submitUrl) {
        const r = await fetch(config.community.submitUrl, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: blob.current });
        let j: { error?: string; dup?: boolean } = {};
        try {
          j = await r.json();
        } catch {
          /* */
        }
        if (!r.ok) throw new Error(j.error || (r.status === 413 ? 'that image is too big' : 'something broke. try again'));
        dup = !!j.dup;
      } else {
        // TODO(backend): ingen submitUrl satt – demo-läge
        await new Promise((r) => setTimeout(r, 700));
      }
      blob.current = null;
      if (preview) URL.revokeObjectURL(preview);
      setPreview('');
      setMsg(dup ? "we already have this one. it shows up here once it's approved." : "it shows up here once it's approved.");
      setState('done');
      setTimeout(() => setState((s) => (s === 'done' ? (open ? 'idle' : 'closed') : s)), 6000);
    } catch (e) {
      const m = (e as Error).message;
      setMsg(m === 'Failed to fetch' ? 'no connection. try again' : m);
      setState('err');
    }
  };

  // drag & drop på hela community-karusellen
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const enter = (e: DragEvent) => {
      if (open && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) {
        e.preventDefault();
        setOver(true);
      }
    };
    const leave = (e: DragEvent) => {
      if (!host.contains(e.relatedTarget as Node)) setOver(false);
    };
    const drop = (e: DragEvent) => {
      if (e.dataTransfer?.files.length) {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files[0]);
        host.querySelector('.track')?.scrollTo({ left: 0, behavior: 'smooth' });
      }
    };
    host.addEventListener('dragenter', enter);
    host.addEventListener('dragover', enter);
    host.addEventListener('dragleave', leave);
    host.addEventListener('dragend', leave);
    host.addEventListener('drop', drop);
    return () => {
      host.removeEventListener('dragenter', enter);
      host.removeEventListener('dragover', enter);
      host.removeEventListener('dragleave', leave);
      host.removeEventListener('dragend', leave);
      host.removeEventListener('drop', drop);
    };
  });

  const has = !!blob.current;
  const cls = 'drop' + (state === 'idle' ? '' : ' ' + state) + (has && (state === 'err' || state === 'ready' || state === 'busy') ? ' has' : '') + (over ? ' over' : '');
  const pickFile = () => {
    if (open && (state === 'idle' || (state === 'err' && !has))) input.current?.click();
  };

  return (
    <div
      className={cls}
      role="button"
      tabIndex={0}
      aria-label="drop your meme, or pick one to send"
      aria-busy={state === 'busy'}
      style={{ ['--i' as string]: 0 }}
      onClick={pickFile}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
          e.preventDefault();
          pickFile();
        }
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) take(f);
        }}
      />
      {state === 'idle' || state === 'closed' || (state === 'err' && !has) ? (
        <>
          <span className="ico">
            <IconPlus />
          </span>
          <b>{state === 'closed' ? 'drops are closed' : 'drop your meme'}</b>
          <small>{state === 'closed' ? 'check back soon' : 'or tap to pick one'}</small>
          {state === 'err' && (
            <span className="dmsg" role="alert">
              {msg}
            </span>
          )}
        </>
      ) : state === 'done' ? (
        <>
          <span className="ico">
            <IconCheck />
          </span>
          <b>pending approval</b>
          <small>{msg}</small>
        </>
      ) : (
        <>
          <img className="pv" alt="your meme" src={preview} />
          {state === 'busy' && <span className="dmsg">sending…</span>}
          {state === 'err' && (
            <span className="dmsg" role="alert">
              {msg}
            </span>
          )}
          {state !== 'busy' && (
            <span className="dacts">
              <button
                className="pill"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  reset();
                }}
              >
                cancel
              </button>
              <button
                className="pill hot"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  send();
                }}
              >
                {state === 'err' ? 'try again' : 'send it'}
              </button>
            </span>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- sektionen ---------- */
export function Memes() {
  const [box, setBox] = useState<{ list: Meme[]; i: number } | null>(null);
  const [comm, setComm] = useState<Meme[]>([]);
  const [open, setOpen] = useState(true);
  const commHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const url = config.community.listUrl;
    if (!config.community.enabled || !url) return;
    let last = '';
    const load = async () => {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error('no api');
        const j = (await r.json()) as { open?: boolean; items?: { id: string; url: string }[] };
        setOpen(j.open !== false);
        const items = (j.items || []).filter((x) => x && x.url);
        const key = items.map((x) => x.id).join(',');
        if (key !== last) {
          last = key;
          setComm(items.map((x, i) => ({ thumb: x.url, big: x.url, alt: 'community meme ' + (i + 1), name: `${slug}-community-${x.id}` })));
        }
      } catch {
        /* behåll */
      }
    };
    load();
    const iv = setInterval(() => !document.hidden && load(), 60000);
    return () => clearInterval(iv);
  }, []);

  const close = useCallback(() => setBox(null), []);

  return (
    <section className="memes" id="memes" aria-labelledby="memeTitle">
      <div className="maker-h">
        <h2 className="chrome" id="memeTitle">
          {config.memes.title}
        </h2>
      </div>
      {MAIN.length > 0 && (
        <Carousel id="carMain" label="memes" count={MAIN.length}>
          {MAIN.map((m, i) => (
            <MemeCard key={m.thumb + i} m={m} i={i} onOpen={(k) => setBox({ list: MAIN, i: k })} />
          ))}
        </Carousel>
      )}
      {config.community.enabled && (
        <div id="comm" ref={commHost}>
          <div className="sub-h">
            <h3 className="chrome">{config.community.title}</h3>
            <span>{comm.length ? comm.length + (comm.length === 1 ? ' meme' : ' memes') : 'be the first'}</span>
          </div>
          <Carousel id="carComm" label="community memes" count={comm.length}>
            <DropZone open={open} hostRef={commHost} />
            {comm.map((m, i) => (
              <MemeCard key={m.thumb} m={m} i={i} delay={Math.min(i + 1, 12)} onOpen={(k) => setBox({ list: comm, i: k })} />
            ))}
          </Carousel>
        </div>
      )}
      {box && <Lightbox list={box.list} index={box.i} onClose={close} onIndex={(i) => setBox((b) => (b ? { ...b, i } : b))} />}
    </section>
  );
}
