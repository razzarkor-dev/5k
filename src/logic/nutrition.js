// Nutrition and shopping helpers.
import { plan } from '../plan/index.js';
import { dayKey, fridayOnOrBefore } from './dates.js';

/** Menu for a date: a per-date override (meta "menuOverride:<date>") or the weekly rotation. */
export function menuIdFor(date, meta = {}) {
  return meta[`menuOverride:${date}`] || plan.menuRotation[dayKey(date)];
}

/** Sum of macros for the checked meals. */
export function eatenTotals(menu, doneIdx = []) {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  doneIdx.forEach((i) => {
    const m = menu.meals[i];
    if (!m) return;
    for (const k of Object.keys(t)) t[k] += m[k] || 0;
  });
  return t;
}

/** Shopping checks reset every Friday: the list "week" starts on the latest Friday. */
export function shoppingWeekStart(date) {
  return fridayOnOrBefore(date);
}

/** [{ section, items: [...] }] keeping the plan's order. */
export function groupBySection(items = plan.shopping) {
  const out = [];
  for (const it of items) {
    let g = out.find((x) => x.section === it.section);
    if (!g) out.push((g = { section: it.section, items: [] }));
    g.items.push(it);
  }
  return out;
}
