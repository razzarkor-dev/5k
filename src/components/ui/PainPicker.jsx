import { useRef, useState } from 'react';
import BottomSheet from './BottomSheet.jsx';
import { PAIN_LEVELS, nearestLevel, painColor } from '../../logic/pain.js';

const LONG_PRESS_MS = 450; // hold time that opens the exact 0–10 picker
const UNSELECTED_ALPHA = '2E'; // hex alpha ≈ 18%

/**
 * Knee pain picker: 5 big buttons (0, 2, 5, 7, 10). Long-press any button for an exact 0–10 value.
 * The value is stored as a plain number, as before.
 */
export default function PainPicker({ value, onChange, label = 'כאב ברך' }) {
  const [exact, setExact] = useState(false);
  const timer = useRef(null);
  const longFired = useRef(false);
  const selected = nearestLevel(value);

  const startPress = () => {
    longFired.current = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { longFired.current = true; setExact(true); }, LONG_PRESS_MS);
  };
  const endPress = () => clearTimeout(timer.current);

  return (
    <div className="pain-picker">
      <div className="row between">
        <span className="pain-label">{label}</span>
        <b className="pain-value"><bdi>{value ?? '—'}/10</bdi></b>
      </div>
      <div className="pain-buttons" role="radiogroup" aria-label={label}>
        {PAIN_LEVELS.map((l) => {
          const on = selected === l.v;
          return (
            <button key={l.v} type="button" role="radio" aria-checked={on}
              aria-label={`כאב ${on ? value : l.v} מתוך 10`}
              className={on ? 'on' : ''}
              style={{ '--pain': l.color, '--pain-soft': l.color + UNSELECTED_ALPHA }}
              onPointerDown={startPress} onPointerUp={endPress} onPointerLeave={endPress} onPointerCancel={endPress}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                if (longFired.current) { longFired.current = false; return; }
                onChange(l.v);
              }}>
              {on ? value : l.v}
            </button>
          );
        })}
      </div>
      <div className="row between small muted">
        <span>אין כאב</span>
        <span>כואב מאוד</span>
      </div>
      <p className="small muted">לחיצה ארוכה: ערך מדויק בין 0 ל-10</p>

      {exact && (
        <BottomSheet title={label} onClose={() => setExact(false)}>
          <div className="pain-exact" role="radiogroup" aria-label={`${label}, ערך מדויק`}>
            {Array.from({ length: 11 }, (_, v) => (
              <button key={v} type="button" role="radio" aria-checked={value === v}
                className={value === v ? 'on' : ''}
                style={{ '--pain': painColor(v), '--pain-soft': painColor(v) + UNSELECTED_ALPHA }}
                onClick={() => { onChange(v); setExact(false); }}>{v}</button>
            ))}
          </div>
          <div className="row between small muted"><span>אין כאב</span><span>כואב מאוד</span></div>
        </BottomSheet>
      )}
    </div>
  );
}
