const ITEMS = [
  { name: 'today', label: 'היום', ico: '◉' },
  { name: 'nutrition', label: 'תזונה', ico: '🍽' },
  { name: 'shopping', label: 'קניות', ico: '🛒' },
  { name: 'progress', label: 'התקדמות', ico: '📈' },
];

export default function BottomNav({ current }) {
  return (
    <nav className="bottom-nav" aria-label="ניווט ראשי">
      {ITEMS.map((it) => (
        <a key={it.name} href={`#/${it.name}`} className={current === it.name ? 'active' : ''}
           aria-current={current === it.name ? 'page' : undefined}>
          <span className="ico" aria-hidden="true">{it.ico}</span>
          {it.label}
        </a>
      ))}
    </nav>
  );
}
