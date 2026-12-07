import { useEffect, useState } from 'react';
import Card from './Card.jsx';
import { plan } from '../plan/index.js';
import { upsertBodyEntry, setMeta } from '../db/index.js';

export function WeighIn({ today, entry }) {
  const [weight, setWeight] = useState(entry?.weightKg ?? '');
  const [waist, setWaist] = useState(entry?.waistCm ?? '');
  const [saved, setSaved] = useState(false);
  useEffect(() => { setWeight(entry?.weightKg ?? ''); setWaist(entry?.waistCm ?? ''); }, [entry?.weightKg, entry?.waistCm]);

  const save = async () => {
    await upsertBodyEntry(today, {
      weightKg: weight === '' ? null : Number(weight),
      waistCm: waist === '' ? null : Number(waist),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  const done = entry?.weightKg != null;

  return (
    <Card className={done ? 'done' : ''}>
      <div className="row between">
        <h3>שקילה</h3>
        {done && <span className="tag">✓ {entry.weightKg} ק"ג</span>}
      </div>
      <p className="small muted">בבוקר, אחרי שירותים ולפני אוכל</p>
      <div className="row">
        <label className="grow stack" style={{ gap: 2 }}>
          <span className="small">משקל (ק"ג)</span>
          <input className="input ltr" type="number" inputMode="decimal" step="0.1" value={weight}
            onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label className="grow stack" style={{ gap: 2 }}>
          <span className="small">מותניים (ס"מ, לא חובה)</span>
          <input className="input ltr" type="number" inputMode="decimal" step="0.5" value={waist}
            onChange={(e) => setWaist(e.target.value)} />
        </label>
      </div>
      <button className="btn primary block" onClick={save} disabled={weight === ''}>{saved ? 'נשמר ✓' : 'שמירה'}</button>
    </Card>
  );
}

export function MorningKnee({ today, entry }) {
  const [v, setV] = useState(entry?.kneePainMorning ?? 0);
  useEffect(() => { if (entry?.kneePainMorning != null) setV(entry.kneePainMorning); }, [entry?.kneePainMorning]);
  const done = entry?.kneePainMorning != null;
  const commit = (val) => upsertBodyEntry(today, { kneePainMorning: Number(val) });

  return (
    <Card className={done ? 'done' : ''}>
      <div className="row between">
        <h3>כאב ברך בבוקר</h3>
        <b className="big">{v}/10</b>
      </div>
      <input type="range" min="0" max="10" step="1" value={v} className="slider" aria-label="כאב ברך בבוקר"
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={(e) => commit(e.target.value)}
        onKeyUp={(e) => commit(e.target.value)}
        onTouchEnd={(e) => commit(e.target.value)} />
      <div className="row between small muted"><span>0 · אין כאב</span><span>10 · חזק מאוד</span></div>
      {!done && <button className="btn block" onClick={() => commit(v)}>שמירה ({v}/10)</button>}
      {done && <p className="small muted">נשמר. אפשר לשנות בגרירה.</p>}
    </Card>
  );
}

export function KneeRoutine({ today, checked = [] }) {
  const key = `kneeRoutine:${today}`;
  const toggle = (i) => {
    const next = checked.includes(i) ? checked.filter((x) => x !== i) : [...checked, i];
    setMeta(key, next);
  };
  const all = checked.length === plan.kneeRoutine.length;
  return (
    <Card className={all ? 'done' : ''}>
      <div className="row between">
        <h3>שגרת ברך</h3>
        <span className="muted small">{checked.length}/{plan.kneeRoutine.length}</span>
      </div>
      {plan.kneeRoutine.map((x, i) => (
        <label key={x} className={`check-row ${checked.includes(i) ? 'checked' : ''}`}>
          <input type="checkbox" checked={checked.includes(i)} onChange={() => toggle(i)} />
          <span>{x}</span>
        </label>
      ))}
    </Card>
  );
}
