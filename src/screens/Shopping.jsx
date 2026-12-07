import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import { getShoppingCheck, setShoppingCheck, setMeta, useLive } from '../db/index.js';
import { groupBySection, shoppingWeekStart } from '../logic/nutrition.js';
import { formatHe } from '../logic/dates.js';

const GROUPS = groupBySection();

export default function Shopping({ today, data }) {
  const mode = data.meta.shoppingMode || 'me';
  const weekStart = shoppingWeekStart(today);
  const check = useLive(() => getShoppingCheck(weekStart), [weekStart], null);
  const checked = check?.checkedItems || [];

  const toggle = (item) => {
    const next = checked.includes(item) ? checked.filter((x) => x !== item) : [...checked, item];
    setShoppingCheck(weekStart, next);
  };
  const total = GROUPS.reduce((a, g) => a + g.items.length, 0);

  return (
    <>
      <TopBar title="קניות" settings right={<span className="muted small">{checked.length}/{total}</span>} />
      <main className="screen">
        <Card>
          <div className="segmented">
            <button className={mode === 'me' ? 'on' : ''} onClick={() => setMeta('shoppingMode', 'me')}>לי</button>
            <button className={mode === 'two' ? 'on' : ''} onClick={() => setMeta('shoppingMode', 'two')}>לשניים</button>
          </div>
          <p className="small muted">רשימה שבועית מיום שישי {formatHe(weekStart)}. הסימונים מתאפסים כל יום שישי.</p>
        </Card>

        {GROUPS.map((g) => (
          <Card key={g.section}>
            <h3>{g.section}</h3>
            {g.items.map((it) => {
              const on = checked.includes(it.item);
              return (
                <label key={it.item} className={`check-row ${on ? 'checked' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(it.item)} />
                  <span className="grow">{it.item}</span>
                  <span className="muted">{it[mode]}</span>
                </label>
              );
            })}
          </Card>
        ))}

        {checked.length > 0 && (
          <button className="btn ghost block" onClick={() => setShoppingCheck(weekStart, [])}>ניקוי כל הסימונים</button>
        )}
      </main>
    </>
  );
}
