/**
 * Segmented progress bar that fills right → left (RTL).
 * items: [{ weight, kind?, fill? }] — width is proportional to weight (e.g. seconds); `fill` (0..1) overrides.
 * index: the current segment; progress: 0..1 inside it. Earlier segments are full.
 */
export default function Segments({ items, index = -1, progress = 0, label }) {
  const total = items.reduce((a, s) => a + (s.weight || 1), 0) || 1;
  return (
    <div className="segments" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={Math.max(0, index)}>
      {items.map((s, i) => {
        const fill = s.fill != null ? Math.max(0, Math.min(1, s.fill))
          : i < index ? 1 : i === index ? Math.max(0, Math.min(1, progress)) : 0;
        return (
          <div key={i} className={`seg ${s.kind || ''}`} style={{ flexGrow: (s.weight || 1) / total, flexBasis: 0 }}>
            <i style={{ width: `${fill * 100}%` }} />
          </div>
        );
      })}
    </div>
  );
}
