// 7. Body weight: weekly averages and calorie-adjustment suggestions.
import { plan } from '../plan/index.js';
import { planWeek } from './schedule.js';

const W = plan.rules.weight;
const round2 = (x) => Math.round(x * 100) / 100;

function weeklyAvg(entries, field) {
  const byWeek = new Map();
  for (const e of entries) {
    const v = e[field];
    if (v == null || v === '' || Number.isNaN(Number(v))) continue;
    const wk = planWeek(e.date);
    if (typeof wk !== 'number' || wk < 1) continue;
    if (!byWeek.has(wk)) byWeek.set(wk, []);
    byWeek.get(wk).push(Number(v));
  }
  return [...byWeek.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([week, vals]) => ({ week, avg: round2(vals.reduce((a, b) => a + b, 0) / vals.length), count: vals.length }));
}

/** Average weigh-in per plan week: [{ week, avg, count }]. */
export function weeklyAvgWeight(entries) {
  return weeklyAvg(entries, 'weightKg');
}

export function weeklyAvgWaist(entries) {
  return weeklyAvg(entries, 'waistCm');
}

/**
 * weightTrendAlert(entries, currentWeek)
 * Looks at the last `consecutiveWeeks` week-to-week changes among completed weeks (before currentWeek).
 *  - every weekly loss < minWeeklyLossKg (0.2) and the waist did not shrink → suggest −150 kcal
 *  - every weekly loss > maxWeeklyLossKg (0.7) → suggest +150 kcal
 * Weeks must be consecutive. Returns an alert or null.
 */
export function weightTrendAlert(entries, currentWeek = Infinity) {
  const k = W.consecutiveWeeks;
  const weeks = weeklyAvgWeight(entries).filter((w) => w.week < currentWeek);
  if (weeks.length < k + 1) return null;
  const win = weeks.slice(-(k + 1));
  for (let i = 1; i < win.length; i++) if (win[i].week !== win[i - 1].week + 1) return null;

  const losses = [];
  for (let i = 1; i < win.length; i++) losses.push(round2(win[i - 1].avg - win[i].avg));
  const lastWeek = win[win.length - 1].week;
  const lossText = losses.map((l) => `${l > 0 ? '−' : '+'}${Math.abs(l)}`).join(', ');

  if (losses.every((l) => l < W.minWeeklyLossKg)) {
    const waist = weeklyAvgWaist(entries).filter((w) => w.week >= win[0].week && w.week <= lastWeek);
    const waistShrank = waist.length >= 2 && waist[waist.length - 1].avg < waist[0].avg;
    if (waistShrank) return null;
    return {
      id: `weight-low-w${lastWeek}`,
      severity: 'info',
      title: `להוריד ${W.kcalAdjust} קלוריות ביום`,
      why: `${k} שבועות ברצף הירידה במשקל קטנה מ-${W.minWeeklyLossKg} ק"ג (${lossText} ק"ג) והמותניים לא קטנו`,
      suggestion: `להוריד כ-${W.kcalAdjust} קלוריות ביום (למשל חצי מנת פחמימה בערב)`,
    };
  }
  if (losses.every((l) => l > W.maxWeeklyLossKg)) {
    return {
      id: `weight-high-w${lastWeek}`,
      severity: 'info',
      title: `להוסיף ${W.kcalAdjust} קלוריות ביום`,
      why: `${k} שבועות ברצף הירידה במשקל גדולה מ-${W.maxWeeklyLossKg} ק"ג (${lossText} ק"ג)`,
      suggestion: `להוסיף כ-${W.kcalAdjust} קלוריות ביום כדי לשמור על שריר וביצועים`,
    };
  }
  return null;
}
