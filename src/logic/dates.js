// Date helpers. All app dates are local calendar days as 'YYYY-MM-DD' strings.

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const DAY_NAMES_HE = {
  sun: 'ראשון', mon: 'שני', tue: 'שלישי', wed: 'רביעי', thu: 'חמישי', fri: 'שישי', sat: 'שבת',
};
const MS_DAY = 86400000;

/** Parse 'YYYY-MM-DD' to a Date at local noon (immune to DST edges). */
export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/** Date (or ISO string) → 'YYYY-MM-DD' in local time. */
export function toISO(date) {
  if (typeof date === 'string') return date.slice(0, 10);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso, n) {
  const d = parseISO(toISO(iso));
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a, b) {
  return Math.round((parseISO(toISO(b)) - parseISO(toISO(a))) / MS_DAY);
}

export function dayKey(iso) {
  return DAY_KEYS[parseISO(toISO(iso)).getDay()];
}

/** Monday-based weekday index: mon=0 … sun=6. */
export function mondayIndex(iso) {
  return (parseISO(toISO(iso)).getDay() + 6) % 7;
}

export function mondayOf(iso) {
  return addDays(iso, -mondayIndex(iso));
}

/** Most recent Friday on or before the date (shopping list resets on Friday). */
export function fridayOnOrBefore(iso) {
  const dow = parseISO(toISO(iso)).getDay(); // fri = 5
  return addDays(iso, -((dow - 5 + 7) % 7));
}

export function formatHe(iso) {
  const d = parseISO(toISO(iso));
  return `${d.getDate()}.${d.getMonth() + 1}`;
}

/**
 * "Today" for the app. `?date=YYYY-MM-DD` in the URL overrides it, for previewing other days.
 */
export function getToday() {
  if (typeof window !== 'undefined') {
    const p = new URLSearchParams(window.location.search).get('date');
    if (p && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
  }
  return toISO(new Date());
}
