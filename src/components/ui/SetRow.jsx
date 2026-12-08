import { useState } from 'react';
import { HOLD_STEP_SEC } from '../../logic/hold.js';

/**
 * One set: index · weight · reps/seconds · ✓ (48px).
 * Ticking it plays a pop (--ease-pop); the caller opens the rest sheet.
 * Timed sets (kind 'time') get −5 / time / +5 and ▶ instead of ✓ until done (onPlay opens the HoldTimer).
 */
export default function SetRow({ set, ex, active, onEdit, onToggle, onPlay, onAdjust }) {
  const [pop, setPop] = useState(false);
  const bodyweight = ex.weightUnit === 'bodyweight';
  const repsUnit = ex.id === 'farmer_walk' ? "מ'" : 'חזרות';
  const timed = ex.kind === 'time';
  const n = set.setIndex + 1;

  return (
    <div className={`set-row ${timed ? 'timed' : ''} ${set.done ? 'is-done' : ''} ${active ? 'active' : ''}`}>
      <span className="idx">{n}</span>
      {bodyweight ? (
        <span className="muted small" style={{ textAlign: 'center' }}>משקל גוף</span>
      ) : (
        <button className="num-btn" onClick={() => onEdit('weight')} aria-label={`משקל, סט ${n}`}>
          <bdi>{set.weight ?? '—'}</bdi><small>ק"ג</small>
        </button>
      )}
      {timed ? (
        <div className="time-ctl">
          {!set.done && <button className="adj-btn" onClick={() => onAdjust(-HOLD_STEP_SEC)} aria-label={`פחות ${HOLD_STEP_SEC} שניות, סט ${n}`}><bdi>−{HOLD_STEP_SEC}</bdi></button>}
          <button className="num-btn" onClick={() => onEdit('seconds')} aria-label={`שניות, סט ${n}`}>
            <bdi>{set.seconds}</bdi><small>שנ'</small>
          </button>
          {!set.done && <button className="adj-btn" onClick={() => onAdjust(HOLD_STEP_SEC)} aria-label={`עוד ${HOLD_STEP_SEC} שניות, סט ${n}`}><bdi>+{HOLD_STEP_SEC}</bdi></button>}
        </div>
      ) : (
        <button className="num-btn" onClick={() => onEdit('reps')} aria-label={`חזרות, סט ${n}`}>
          <bdi>{set.reps}</bdi><small>{repsUnit}</small>
        </button>
      )}
      {timed && !set.done ? (
        <button className="done-btn play" onClick={onPlay} aria-label={`התחל טיימר, סט ${n}`}>▶</button>
      ) : (
        <button className={`done-btn ${set.done ? 'on' : ''} ${pop ? 'pop' : ''}`}
          onAnimationEnd={() => setPop(false)}
          onClick={() => { if (!set.done) setPop(true); onToggle(); }}
          aria-label={set.done ? `בטל סימון סט ${n}` : `סט ${n} בוצע`} aria-pressed={set.done}>✓</button>
      )}
    </div>
  );
}
