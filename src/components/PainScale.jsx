import { plan } from '../plan/index.js';

/** 0–10 knee pain picker (big tap targets). Values above the plan limit are marked. */
export default function PainScale({ value, onChange, label = 'כאב ברך' }) {
  const limit = plan.rules.painMaxDuring;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row between">
        <span>{label}</span>
        <b>{value ?? '—'}/10</b>
      </div>
      <div className="pain-scale" role="radiogroup" aria-label={label}>
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={value === i}
            className={`${value === i ? 'on' : ''} ${i > limit ? 'high' : ''}`}
            onClick={() => onChange(i)}>{i}</button>
        ))}
      </div>
    </div>
  );
}
