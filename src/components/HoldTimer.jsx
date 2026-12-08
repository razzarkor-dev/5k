import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Ring from './ui/Ring.jsx';
import Button from './ui/Button.jsx';
import Kilo from './ui/Kilo.jsx';
import { cue, fmtClock, unlockAudio } from './feedback.js';
import { holdPosition, holdEndAt, pauseHold, resumeHold, HOLD_WARN_LAST_SEC } from '../logic/hold.js';

const TICK_MS = 100;            // screen refresh of the countdown
const LIVE_END_GRACE_MS = 5000; // the end sound plays only if the hold ended "live", not long ago (screen lock)

/**
 * Full-screen countdown for an isometric set: "מוכן?" 3-2-1 → big emptying ring → done.
 * Timestamp-based: `initial` = { prepAt, seconds, pausedAt, pausedTotal, painFlag } (persisted by the caller
 * through onChange, so it survives a reload / screen lock).
 *
 * Props: seconds, onDone(actualSeconds, { endedAt, painFlag }), onCancel(),
 *        initial?, onChange?(state), title?, subtitle?
 */
export default function HoldTimer({ seconds, initial, onChange, onDone, onCancel, title, subtitle }) {
  const [state, setState] = useState(() => initial || { prepAt: Date.now(), seconds, pausedAt: null, pausedTotal: 0, painFlag: false });
  const [now, setNow] = useState(Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const lastBeep = useRef(null);
  const finished = useRef(false);
  const pos = holdPosition(state, now);

  const commit = (next) => { setState(next); onChange?.(next); };

  // Clock: timestamps, re-read immediately when the app is visible again.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  // Beeps: each 3-2-1 number, and each of the last seconds of the hold.
  useEffect(() => {
    if (state.pausedAt || document.visibilityState !== 'visible') return;
    let key = null;
    if (pos.phase === 'prep') key = `p${pos.prepLeft}`;
    else if (pos.phase === 'hold' && pos.remaining <= HOLD_WARN_LAST_SEC) key = `h${Math.ceil(pos.remaining)}`;
    if (key && key !== lastBeep.current) { lastBeep.current = key; cue('tick'); }
  }, [pos.phase, pos.prepLeft, pos.remaining, state.pausedAt]);

  // End: sound (if live) and hand the held time back.
  useEffect(() => {
    if (pos.phase !== 'done' || finished.current) return;
    finished.current = true;
    const endedAt = holdEndAt(state);
    if (Date.now() - endedAt < LIVE_END_GRACE_MS) cue('end');
    onDone(state.seconds, { endedAt, painFlag: !!state.painFlag });
  }, [pos.phase, state, onDone]);

  const togglePause = () => {
    unlockAudio();
    commit(state.pausedAt ? resumeHold(state) : pauseHold(state));
  };
  const finishEarly = () => {
    if (finished.current) return;
    finished.current = true;
    const held = Math.max(0, Math.round(pos.elapsed));
    onDone(held, { endedAt: Date.now(), painFlag: !!state.painFlag });
  };
  const togglePain = () => commit({ ...state, painFlag: !state.painFlag });

  const warn = pos.phase === 'hold' && pos.remaining <= HOLD_WARN_LAST_SEC;
  const ringSize = Math.min(300, window.innerWidth - 48);
  const progress = state.seconds ? pos.elapsed / state.seconds : 0;

  return createPortal(
    <div className="hold-screen" role="dialog" aria-label={`טיימר: ${title || ''}`}>
      <header className="hold-head">
        <button className="icon-btn" aria-label="ביטול הסט בלי לשמור" onClick={() => setConfirmCancel(true)}>✕</button>
        <div className="stack grow" style={{ gap: 0 }}>
          <b>{title}</b>
          {subtitle && <span className="small muted">{subtitle}</span>}
        </div>
        <button className={`pill pain-chip ${state.painFlag ? 'on' : ''}`} aria-pressed={!!state.painFlag} onClick={togglePain}>
          {state.painFlag ? '✓ כואב' : 'כואב'}
        </button>
      </header>

      {confirmCancel && (
        <div className="hold-confirm" role="alertdialog" aria-label="לבטל את הסט?">
          <span className="grow">לבטל את הסט בלי לשמור?</span>
          <Button small variant="danger" onClick={onCancel}>בטל סט</Button>
          <Button small variant="ghost" onClick={() => setConfirmCancel(false)}>המשך</Button>
        </div>
      )}

      <div className="hold-face" aria-live="polite">
        <Ring size={ringSize} stroke={16} value={pos.phase === 'prep' ? 1 : 1 - progress} className={warn ? 'warn' : ''}>
          {pos.phase === 'prep' ? (
            <>
              <span className="hold-ready">מוכן?</span>
              <div className="hold-clock" role="timer"><bdi>{pos.prepLeft}</bdi></div>
            </>
          ) : (
            <>
              <div className="kilo-circle hold-kilo"><Kilo pose="flex" size={84} /></div>
              <div className="hold-clock" role="timer"><bdi>{fmtClock(Math.ceil(pos.remaining))}</bdi></div>
              <span className="small muted">מתוך <bdi>{fmtClock(state.seconds)}</bdi></span>
            </>
          )}
        </Ring>
        {state.pausedAt && <span className="pill coral">בהשהיה</span>}
        {state.painFlag && <p className="small warn-text">הסט הבא יוצע עם 10 שניות פחות</p>}
      </div>

      <div className="hold-controls">
        <Button variant="primary" className="big-btn" onClick={togglePause}>{state.pausedAt ? 'המשך' : 'השהה'}</Button>
        <Button onClick={finishEarly} disabled={pos.phase === 'prep'}>סיימתי מוקדם</Button>
      </div>
    </div>,
    document.body
  );
}
