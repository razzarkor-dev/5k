/**
 * Progress ring (SVG). Track in --surface-2, arc in --accent, starts at 12 o'clock and grows clockwise.
 * value: 0..1. Children are centred inside.
 */
export default function Ring({ size = 120, stroke = 10, value = 0, children, label, className = '' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number(value) || 0));
  return (
    <div className={`ring ${className}`} style={{ width: size, height: size }}
      role={label ? 'img' : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle className="ring-arc" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ opacity: v > 0 ? 1 : 0 }} />
      </svg>
      <div className="ring-body">{children}</div>
    </div>
  );
}
