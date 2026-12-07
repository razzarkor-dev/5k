// Bottom tab bar: היום · תזונה · קניות · התקדמות. Simple line icons (no icon library).
const icon = (d) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

const ITEMS = [
  { name: 'today', label: 'היום', ico: icon(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>) },
  { name: 'nutrition', label: 'תזונה', ico: icon(<><path d="M7 3v8" /><path d="M4 3v5a3 3 0 0 0 6 0V3" /><path d="M7 11v10" /><path d="M17 21V3c-2 1-3 4-3 7h3" /></>) },
  { name: 'shopping', label: 'קניות', ico: icon(<><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>) },
  { name: 'progress', label: 'התקדמות', ico: icon(<><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>) },
];

export default function TabBar({ current }) {
  return (
    <nav className="tabbar" aria-label="ניווט ראשי">
      {ITEMS.map((it) => (
        <a key={it.name} href={`#/${it.name}`} className={current === it.name ? 'active' : ''}
          aria-current={current === it.name ? 'page' : undefined}>
          <span className="tab-ico">{it.ico}</span>
          {it.label}
        </a>
      ))}
    </nav>
  );
}
