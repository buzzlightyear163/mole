import { useEffect, useRef } from 'react';
import { config } from '../config';
import { engine } from '../lib/edit/engine';
import { MuteButton } from './Links';

/** Edit-bakgrunden (WebGL), overlay-texter, ENTER-gaten och intro-kontrollerna */
export function EditStage() {
  const edit = useRef<HTMLCanvasElement>(null);
  const ov = useRef<HTMLCanvasElement>(null);
  const fb = useRef<HTMLImageElement>(null);

  useEffect(() => {
    engine.boot(edit.current!, ov.current!, fb.current!);
  }, []);

  return (
    <>
      <canvas id="edit" ref={edit} aria-hidden="true" />
      <img id="editFallback" ref={fb} alt="" />
      <div id="calm" aria-hidden="true" />
      <canvas id="ov" ref={ov} aria-hidden="true" />
      {config.music.enabled && (
        <div
          id="gate"
          role="button"
          tabIndex={0}
          aria-label="enter, sound on"
          onClick={() => engine.enter()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              engine.enter();
            }
          }}
          onPointerEnter={() => engine.setHover(true)}
          onPointerLeave={() => engine.setHover(false)}
        >
          <div className="gate-fb" aria-hidden="true">
            <span className="chrome">ENTER</span>
            <p>sound on</p>
          </div>
        </div>
      )}
      <div className="ictl">
        <MuteButton id="mute2" />
        <button className="pill" id="skip" onClick={() => engine.skip()}>
          skip intro
        </button>
      </div>
    </>
  );
}
