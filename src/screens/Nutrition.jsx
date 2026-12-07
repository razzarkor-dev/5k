import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import { plan, getMenu, KOSHER_LABEL } from '../plan/index.js';
import { getMealCheck, setMealCheck, setMeta, useLive } from '../db/index.js';
import { menuIdFor, eatenTotals } from '../logic/nutrition.js';
import { dayKey as dayKeyOf } from '../logic/dates.js';

const fmtAmount = (it) => (it.unit === 'g' ? `${it.amount} גר'` : `${it.amount} ${it.unit}`);

export default function Nutrition({ today, data }) {
  const menuId = menuIdFor(today, data.meta);
  const menu = getMenu(menuId);
  const check = useLive(() => getMealCheck(today), [today], null);
  // Checks belong to a specific menu; switching menus starts fresh.
  const doneIdx = check && check.menuId === menuId ? check.doneMealIndexes : [];
  const eaten = eatenTotals(menu, doneIdx);
  const t = plan.targets;

  const toggle = (i) => {
    const next = doneIdx.includes(i) ? doneIdx.filter((x) => x !== i) : [...doneIdx, i].sort((a, b) => a - b);
    setMealCheck(today, menuId, next);
  };

  return (
    <>
      <TopBar title="תזונה" settings />
      <main className="screen">
        <Card>
          <div className="row between">
            <h2>תפריט {menu.id}: {menu.title}</h2>
          </div>
          <span className="small muted">החלפת תפריט להיום</span>
          <div className="segmented">
            {plan.menus.map((m) => (
              <button key={m.id} className={m.id === menuId ? 'on' : ''}
                onClick={() => setMeta(`menuOverride:${today}`, m.id === plan.menuRotation[dayKeyOf(today)] ? null : m.id)}>
                {m.id}
              </button>
            ))}
          </div>
        </Card>

        {menu.meals.map((meal, i) => {
          const done = doneIdx.includes(i);
          return (
            <Card key={i} className={done ? 'done' : ''}>
              <div className="row between">
                <h3 className="ltr">{meal.time}</h3>
                <span className={`tag ${meal.kosherType}`}>{KOSHER_LABEL[meal.kosherType]}</span>
              </div>
              <ul className="plain">
                {meal.items.map((it, j) => (
                  <li key={j} className="row between"><span>{it.name}</span><span className="muted">{fmtAmount(it)}</span></li>
                ))}
              </ul>
              <p className="small muted">{meal.kcal} קלוריות · {meal.protein} גר' חלבון</p>
              <label className={`check-row ${done ? 'checked' : ''}`}>
                <input type="checkbox" checked={done} onChange={() => toggle(i)} />
                <span>נאכל</span>
              </label>
            </Card>
          );
        })}

        <Card>
          <h3>סך היום</h3>
          <div className="kv">
            <div><b>{eaten.kcal}</b><span>מתוך {menu.totals.kcal} קל'</span></div>
            <div><b>{eaten.protein}</b><span>מתוך {menu.totals.protein} חלבון</span></div>
            <div><b>{eaten.carbs}</b><span>מתוך {menu.totals.carbs} פחמ'</span></div>
            <div><b>{eaten.fat}</b><span>מתוך {menu.totals.fat} שומן</span></div>
          </div>
          <p className="small muted">
            יעד יומי: {t.kcal[0]}–{t.kcal[1]} קלוריות · חלבון {t.protein[0]}–{t.protein[1]} גר' · סיבים {t.fiber_min}+ גר' (בתפריט: {menu.totals.fiber}) · מים {t.water_l} ליטר
          </p>
        </Card>

        <Card>
          <h3>טבלת החלפות</h3>
          <p className="small muted">כל שורה באותה עמודה שווה בערך לאחרות</p>
          <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
            <div className="grow">
              <b>פחמימות</b>
              <ul className="plain small">{plan.swaps.carbs.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="grow">
              <b>חלבונים</b>
              <ul className="plain small">{plan.swaps.protein.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          </div>
        </Card>
      </main>
    </>
  );
}
