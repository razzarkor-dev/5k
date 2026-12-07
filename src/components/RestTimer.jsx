import { useEffect, useRef, useState } from 'react';
import { cue, fmtClock } from './feedback.js';

/**
 * Rest countdown bar. Timestamp-based (endAt), so it stays correct after the screen locks.
 * timer = { endAt, total } or null.
 */
export default function RestTimer({ timer, onDone, onSkip }) {
  const [now, setNow] = useState(Date.now());
  const fired = useRef(null);

  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [timer]);

  const remaining = timer ? (timer.endAt - now) / 1000 : 0;

  useEffect(() => {
    if (timer && remaining <= 0 && fired.current !== timer.endAt) {
      fired.current = timer.endAt;
      // Only cue if we finished "live" (not when re-opening long after).
      if (remaining > -5) cue('end');
      onDone?.();
    }
  }, [timer, remaining, onDone]);

  if (!timer || remaining <= 0) return null;
  const pct = Math.max(0, Math.min(100, (remaining / timer.total) * 100));
  return (
    <div className="rest-bar" role="timer" aria-live="off">
      <span>מנוחה <span className="ltr">{fmtClock(remaining)}</span></span>
      <button onClick={onSkip}>דלג</button>
      <div className="track" style={{ width: `${pct}%` }} />
    </div>
  );
}
