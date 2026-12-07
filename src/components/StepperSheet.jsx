import { useState } from 'react';

/** Bottom sheet with big +/− buttons for quick number edits. */
export default function StepperSheet({ title, value, step = 1, min = 0, unit = '', onSave, onClose, extra }) {
  const [v, setV] = useState(value ?? 0);
  const round = (x) => Math.round(x * 100) / 100;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <div className="stepper">
          <button className="btn" aria-label="הוסף" onClick={() => setV(round((Number(v) || 0) + step))}>+</button>
          <div className="val"><span className="ltr">{v}</span>{unit && <div className="small muted">{unit}</div>}</div>
          <button className="btn" aria-label="הפחת" onClick={() => setV(round(Math.max(min, (Number(v) || 0) - step)))}>−</button>
        </div>
        <input className="input ltr" type="number" inputMode="decimal" value={v}
          onChange={(e) => setV(e.target.value === '' ? '' : Number(e.target.value))} aria-label="ערך מדויק" />
        {extra}
        <div className="row">
          <button className="btn ghost grow" onClick={onClose}>ביטול</button>
          <button className="btn primary grow" onClick={() => onSave(v === '' ? null : Number(v))}>שמירה</button>
        </div>
      </div>
    </div>
  );
}
