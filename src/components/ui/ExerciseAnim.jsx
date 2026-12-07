import { useEffect, useRef, useState } from 'react';
import Kilo from './Kilo.jsx';
import useReducedMotion from './useReducedMotion.js';
import { parseTempo, spriteFor } from '../../logic/tempo.js';

const CROSSFADE_MS = 120;  // frame crossfade (CSS .ex-frames img transition)
const SQUASH_SCALE_Y = 0.98; // small squash when reaching the bottom (frame b)
const SQUASH_MS = 260;

/**
 * Two-frame exercise demo: a ↔ b with a 120 ms crossfade and a small squash at the bottom (frame b).
 * tempo: { aMs, bMs } from parseTempo(); default 1.2 s per frame. Reduced motion → frame a only.
 * Exercises without frames show Kilo (flex).
 */
export default function ExerciseAnim({ id, tempo, playing = true, size = 240, alt = '' }) {
  const sprite = spriteFor(id);
  const reduced = useReducedMotion();
  const t = tempo || parseTempo();
  const [frame, setFrame] = useState('a');
  const framesRef = useRef(null);
  const animate = playing && !reduced && !!sprite;

  useEffect(() => {
    if (!animate) { setFrame('a'); return undefined; }
    let alive = true;
    let timer;
    const step = (next) => {
      if (!alive) return;
      setFrame(next);
      if (next === 'b') {
        framesRef.current?.animate?.(
          [{ transform: 'scaleY(1)' }, { transform: `scaleY(${SQUASH_SCALE_Y})` }, { transform: 'scaleY(1)' }],
          { duration: SQUASH_MS, easing: 'ease-out' }
        );
      }
      timer = setTimeout(() => step(next === 'a' ? 'b' : 'a'), next === 'a' ? t.aMs : t.bMs);
    };
    step('a');
    return () => { alive = false; clearTimeout(timer); };
  }, [animate, t.aMs, t.bMs, sprite]);

  if (!sprite) return <Kilo pose="flex" size={size} alt={alt} />;

  return (
    <div className="ex-anim" style={{ width: size, height: size, '--xfade': `${CROSSFADE_MS}ms` }} role="img" aria-label={alt}>
      <div ref={framesRef} className="ex-frames">
        <img src={`/sprites/${sprite}-a.webp`} alt="" draggable="false" className={frame === 'a' ? 'on' : ''} />
        <img src={`/sprites/${sprite}-b.webp`} alt="" draggable="false" className={frame === 'b' ? 'on' : ''} />
      </div>
    </div>
  );
}
