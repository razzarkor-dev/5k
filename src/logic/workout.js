// Resolve a workout for a given plan week: phase set counts, build-phase swaps, peak additions.
import { plan } from '../plan/index.js';
import { phaseFor } from './schedule.js';
import { addDays } from './dates.js';

// Added in the peak phase per plan note "מוסיפים צעד עלייה 2x10 באימון C".
export const STEP_UP = {
  id: 'step_up', name: 'צעד עלייה', kind: 'reps', sets: 2, startWeight: null, weightUnit: 'kg_each',
  increment: null, restSec: 60, note: 'נוסף בשלב השיא', repRange: [10, 10], region: 'lower', kneeLoad: true,
  fixedSets: true,
};

/**
 * Build-phase swap condition "כאב ברך עד 2/10 שבועיים":
 * every knee-pain reading in the last 14 days is ≤ 2, with readings in both of those weeks.
 * painEvents: [{ date, pain }]
 */
export function kneeCalmForTwoWeeks(painEvents, today) {
  const from = addDays(today, -13);
  const mid = addDays(today, -7);
  const win = painEvents.filter((e) => e.date >= from && e.date <= today && e.pain !== null && e.pain !== undefined);
  if (!win.some((e) => e.date < mid) || !win.some((e) => e.date >= mid)) return false;
  return win.every((e) => e.pain <= 2);
}

/** All knee-pain readings from sessions and morning check-ins. */
export function painEventsFrom({ strengthSessions = [], runSessions = [], bodyEntries = [] }) {
  return [
    ...strengthSessions.filter((s) => s.kneePainDuring != null).map((s) => ({ date: s.date, pain: s.kneePainDuring })),
    ...runSessions.filter((s) => s.kneePainDuring != null).map((s) => ({ date: s.date, pain: s.kneePainDuring })),
    ...bodyEntries.filter((b) => b.kneePainMorning != null).map((b) => ({ date: b.date, pain: b.kneePainMorning })),
  ];
}

/**
 * Exercises for workout `workoutId` in plan week `week`.
 * opts.conditionalSwapOk: whether conditional swaps (knee pain ≤2 for 2 weeks) apply.
 * opts.usedExerciseIds: Set of ids with history — a swap that already started stays in place.
 * Each exercise gets `sets` (planned count) and `setsMax` (allowed extra sets).
 */
export function resolveWorkout(workoutId, week, opts = {}) {
  const w = plan.workouts[workoutId];
  if (!w) return null;
  const phase = phaseFor(week) || phaseFor(1);
  const build = plan.phases.find((p) => p.id === 'build');
  const used = opts.usedExerciseIds || new Set();

  let exercises = w.exercises.map((ex) => {
    if (week < build.weeks[0]) return ex;
    const swap = (build.swaps || []).find((s) => s.workout === workoutId && s.from === ex.id);
    if (!swap) return ex;
    if (swap.condition && !opts.conditionalSwapOk && !used.has(swap.to.id)) {
      return { ...ex, swapPending: `${swap.to.name}: יחליף כש${swap.condition}` };
    }
    const to = { ...swap.to };
    const merged = { ...ex, note: '', startWeight: null, ...to, kind: to.repRange ? 'reps' : ex.kind, swappedFrom: ex.name };
    if (to.id === 'box_squat') merged.weightUnit = 'kg_total'; // barbell
    return merged;
  });

  if (phase.id === 'peak' && workoutId === 'C') exercises = [...exercises, STEP_UP];

  return exercises.map((ex) => {
    let sets = ex.sets;
    let setsMax = ex.sets;
    if (ex.fixedSets) { /* keep */ }
    else if (phase.isDeload) { sets = 2; setsMax = 2; }
    else if (ex.kind === 'reps') { sets = phase.setsBase; setsMax = phase.setsMax; }
    return {
      ...ex,
      sets,
      setsMax,
      holdWeight: phase.id === 'peak' && ex.region === 'lower',
    };
  });
}
