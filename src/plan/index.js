// Read-only access to plan.json — the single source of truth for the program.
import planData from '../../plan.json';

export const plan = planData;

export const TOTAL_WEEKS = plan.weeks;
export const START_DATE = plan.startDate;
export const RACE_DATE = plan.raceDate;

export function getRunWeek(n) {
  return plan.runWeeks.find((w) => w.week === n) || null;
}

export function getMenu(id) {
  return plan.menus.find((m) => m.id === String(id)) || null;
}

export function menuIdForDay(dayKey) {
  return plan.menuRotation[dayKey];
}

/** All exercises across workouts (and swap targets), keyed by id. */
export function exerciseIndex() {
  const idx = {};
  for (const [wid, w] of Object.entries(plan.workouts)) {
    for (const ex of w.exercises) idx[ex.id] = { ...ex, workoutId: wid };
  }
  for (const ph of plan.phases) {
    for (const s of ph.swaps || []) idx[s.to.id] = { ...idx[s.from], ...s.to, workoutId: s.workout };
  }
  return idx;
}

export const KOSHER_LABEL = { dairy: 'חלבי', meat: 'בשרי', parve: 'פרווה' };
export const UNIT_LABEL = {
  kg_total: 'ק"ג סה"כ',
  kg_each: 'ק"ג לכל יד',
  kg_dumbbell: 'ק"ג דמבל',
  kg_added: 'ק"ג תוספת',
  machine: 'ק"ג במכונה',
  bodyweight: 'משקל גוף',
};
