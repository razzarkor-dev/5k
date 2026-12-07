import { useState } from 'react';
import BottomSheet from './ui/BottomSheet.jsx';
import Button from './ui/Button.jsx';

/** Bottom sheet with big +/− buttons for quick number edits. */
export default function StepperSheet({ title, value, step = 1, min = 0, unit = '', onSave, onClose, extra }) {
  const [v, setV] = useState(value ?? 0);
  const round = (x) => Math.round(x * 100) / 100;
  return (
    <BottomSheet title={title} onClose={onClose}>
      <div className="stepper">
        <Button aria-label="הוסף" onClick={() => setV(round((Number(v) || 0) + step))}>+</Button>
        <div className="val"><bdi>{v}</bdi>{unit && <div className="small muted">{unit}</div>}</div>
        <Button aria-label="הפחת" onClick={() => setV(round(Math.max(min, (Number(v) || 0) - step)))}>−</Button>
      </div>
      <input className="input ltr" type="number" inputMode="decimal" value={v}
        onChange={(e) => setV(e.target.value === '' ? '' : Number(e.target.value))} aria-label="ערך מדויק" />
      {extra}
      <div className="row">
        <Button variant="ghost" className="grow" onClick={onClose}>ביטול</Button>
        <Button variant="primary" className="grow" onClick={() => onSave(v === '' ? null : Number(v))}>שמירה</Button>
      </div>
    </BottomSheet>
  );
}
