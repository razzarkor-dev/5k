import { useEffect, useRef } from 'react';
import useReducedMotion from '../components/ui/useReducedMotion.js';
import { KiloEngine, startEngine, stopEngine } from './engine.js';

/**
 * Kilo as a live SVG character. React renders the <svg> once; one shared rAF loop updates it through refs.
 * pose: a state (idle, wave, flex, drink, run, walk, celebrate, tired, sleep, nudge) or an exercise id.
 * tempo: parseTempo() result or "3-1-1"; playing=false freezes the exercise at its start (breathing goes on);
 * timed + progress (0..1): isometric hold driven by the timer. Reduced motion → one still frame per pose.
 */
export default function KiloView({
  pose = 'idle', tempo, playing = true, timed, progress, size = 160, slow = false, skeleton = false,
  at = null, durationSec, alt = '', className = '', engineRef,
}) {
  const svgRef = useRef(null);
  const eng = useRef(null);
  const reduced = useReducedMotion();

  // Create the engine once; run it only while on screen and the page is visible.
  useEffect(() => {
    const e = new KiloEngine(svgRef.current);
    eng.current = e;
    if (engineRef) engineRef.current = e;
    e.set({ pose, tempo, playing, timed, progress, slow, skeleton, at, durationSec });
    e.tick(0);
    let onScreen = false;
    const update = () => {
      if (onScreen && document.visibilityState === 'visible' && !e.reduced) startEngine(e);
      else stopEngine(e);
    };
    const io = new IntersectionObserver((entries) => { onScreen = entries.some((x) => x.isIntersecting); update(); });
    io.observe(svgRef.current);
    document.addEventListener('visibilitychange', update);
    e.updateRun = update;
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', update); stopEngine(e); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const e = eng.current;
    if (!e) return;
    e.set({ pose, tempo, playing, timed, progress, slow, skeleton, at, durationSec });
    e.reduced = reduced;
    if (reduced) { stopEngine(e); e.still(); } else e.updateRun?.();
  }, [pose, tempo, playing, timed, progress, slow, skeleton, at, durationSec, reduced]);

  return (
    <svg ref={svgRef} className={`kilo-svg ${className}`} width={size} height={size}
      role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} />
  );
}
