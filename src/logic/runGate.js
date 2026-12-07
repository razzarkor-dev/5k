// 8. runProgressGate: suggest repeating the run week when the knee complains.
import { plan } from '../plan/index.js';
import { addDays } from './dates.js';
import { planWeek } from './schedule.js';

/**
 * Triggers when, in the given plan week:
 *  - a run had kneePainDuring > painMaxDuring (3), or
 *  - the morning knee pain the day after a run is higher than the average of the 7 mornings before it.
 * Suggestion only — the user decides (button "לחזור על השבוע").
 * Returns an alert object or null.
 */
export function runProgressGate(week, runSessions = [], bodyEntries = []) {
  const limit = plan.rules.painMaxDuring;
  // Week from the date (stored planWeek may use the pre-v2 numbering).
  const runs = runSessions.filter((r) => planWeek(r.date) === week);
  if (!runs.length) return null;
  const morning = Object.fromEntries(
    bodyEntries.filter((b) => b.kneePainMorning != null).map((b) => [b.date, b.kneePainMorning])
  );
  const reasons = [];

  for (const r of runs) {
    if (r.kneePainDuring != null && r.kneePainDuring > limit) {
      reasons.push(`כאב ${r.kneePainDuring}/10 בזמן הריצה ב-${r.date.slice(8)}/${r.date.slice(5, 7)}`);
      continue;
    }
    const next = addDays(r.date, 1);
    const m = morning[next];
    if (m == null) continue;
    const prev = [];
    for (let i = 1; i <= 7; i++) {
      const v = morning[addDays(next, -i)];
      if (v != null) prev.push(v);
    }
    if (!prev.length) continue;
    const avg = prev.reduce((a, b) => a + b, 0) / prev.length;
    if (m > avg) reasons.push(`כאב בוקר ${m}/10 אחרי הריצה, מעל הממוצע השבועי (${avg.toFixed(1)})`);
  }

  if (!reasons.length) return null;
  return {
    id: `runGate-w${week}`,
    severity: 'warn',
    title: 'כדאי לחזור על שבוע הריצה',
    why: reasons.join(' · '),
    suggestion: 'לא להתקדם בשבוע הבא: לחזור על אותה סדרת ריצה. ההחלטה שלך.',
    action: 'repeatRunWeek',
  };
}
