import { useState } from 'react';

/**
 * One set: index · weight · reps/seconds · ✓ (48px).
 * Ticking it plays a pop (--ease-pop); the caller opens the rest sheet.
 */
export default function SetRow({ set, ex, active, onEdit, onToggle }) {
  const [pop, setPop] = useState(false);
  const bodyweight = ex.weightUnit === 'bodyweight';
  const repsUnit = ex.id === 'farmer_walk' ? "מ'" : 'חזרות';

  return (
    <div className={`set-row ${set.done ? 'is-done' : ''} ${active ? 'active' : ''}`}>
      <span className="idx">{set.setIndex + 1}</span>
      {bodyweight ? (
        <span className="muted small" style={{ textAlign: 'center' }}>משקל גוף</span>
      ) : (
        <button className="num-btn" onClick={() => onEdit('weight')} aria-label={`משקל, סט ${set.setIndex + 1}`}>
          <bdi>{set.weight ?? '—'}</bdi><small>ק"ג</small>
        </button>
      )}
      {ex.kind === 'time' ? (
        <button className="num-btn" onClick={() => onEdit('seconds')} aria-label={`שניות, סט ${set.setIndex + 1}`}>
          <bdi>{set.seconds}</bdi><small>שנ'</small>
        </button>
      ) : (
        <button className="num-btn" onClick={() => onEdit('reps')} aria-label={`חזרות, סט ${set.setIndex + 1}`}>
          <bdi>{set.reps}</bdi><small>{repsUnit}</small>
        </button>
      )}
      <button className={`done-btn ${set.done ? 'on' : ''} ${pop ? 'pop' : ''}`}
        onAnimationEnd={() => setPop(false)}
        onClick={() => { if (!set.done) setPop(true); onToggle(); }}
        aria-label={set.done ? `בטל סימון סט ${set.setIndex + 1}` : `סט ${set.setIndex + 1} בוצע`} aria-pressed={set.done}>✓</button>
    </div>
  );
}
