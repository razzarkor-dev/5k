// Pure scheduling logic: which plan week, which phase, what to do today.
import { plan } from '../plan/index.js';
import { addDays, dayKey, daysBetween, mondayIndex, mondayOf, toISO } from './dates.js';

export const PLAN_DONE = 'done';
const STRENGTH_ORDER = ['A', 'B', 'C'];

/**
 * 1. planWeek(date): 0 before the start, 1..plan.weeks (13) during, PLAN_DONE after the race.
 * Weeks run Monday→Sunday; week 1 starts on plan.startDate (a Monday).
 */
export function planWeek(date, p = plan) {
  const iso = toISO(date);
  if (iso > p.raceDate) return PLAN_DONE;
  const diff = daysBetween(p.startDate, iso);
  if (diff < 0) return 0;
  return Math.min(Math.floor(diff / 7) + 1, p.weeks);
}

function parseSets(sets) {
  if (typeof sets === 'number') return { base: sets, max: sets };
  const [lo, hi] = String(sets).split('-').map(Number);
  return { base: lo, max: hi || lo };
}

/**
 * 2. phaseFor(week): the phase object for a week, plus deload detection and set counts.
 * In a deload week the set count drops to 2 (and weights hold — see nextTarget).
 */
export function phaseFor(week, p = plan) {
  if (typeof week !== 'number' || week < 1 || week > p.weeks) return null;
  const phase = p.phases.find((ph) => week >= ph.weeks[0] && week <= ph.weeks[1]);
  if (!phase) return null;
  const isDeload = (phase.deloadWeeks || []).includes(week);
  const { base, max } = parseSets(phase.sets);
  return {
    ...phase,
    isDeload,
    setsBase: isDeload ? 2 : base,
    setsMax: isDeload ? 2 : max,
  };
}

/** Strength workouts planned for a week (last week: only A, per the taper note). */
export function workoutsForWeek(week, p = plan) {
  if (week === p.weeks) return ['A'];
  return STRENGTH_ORDER;
}

/** A strength session "counts" once it has a completed set or was finished. */
export function sessionCounts(s) {
  return !!(s && (s.finished || (s.sets || []).some((x) => x.done)));
}

function scheduledDayOf(workoutId, p = plan) {
  return Object.keys(p.schedule).find(
    (k) => p.schedule[k].type === 'strength' && p.schedule[k].workout === workoutId
  );
}

/** Days that can host a strength session: strength days and rest days (never run days). */
function isStrengthWindow(dk, p = plan) {
  const t = p.schedule[dk]?.type;
  return t === 'strength' || t === 'rest';
}

/** Run week after "repeat week" shifts (stored in meta). Never below 1. */
export function runWeekFor(week, shift = 0) {
  if (typeof week !== 'number' || week < 1) return null;
  return Math.max(1, week - (shift || 0));
}

/**
 * 3. todayPlan(date, history)
 * history = { strengthSessions: [], runSessions: [], runWeekShift: 0 }
 *
 * A strength window shows the first of A→B→C not done yet in this plan week (so B on Monday →
 * A on Wednesday → C on Friday). Missed workouts move to the next free window (mon/wed/fri or a
 * rest day), and never two strength sessions in one day. All three done on a strength day → weekDone.
 */
export function todayPlan(date, history = {}, p = plan) {
  const iso = toISO(date);
  const dk = dayKey(iso);
  const week = planWeek(iso, p);
  const sched = p.schedule[dk];
  const strength = history.strengthSessions || [];
  const runs = history.runSessions || [];
  const daysToRace = daysBetween(iso, p.raceDate);

  const base = {
    date: iso,
    dayKey: dk,
    week,
    phase: typeof week === 'number' ? phaseFor(week, p) : null,
    daysToRace,
    kneeRoutine: sched.task === 'kneeRoutine',
    weighDay: p.rules.weight.weighDays.includes(dk),
  };

  if (week === PLAN_DONE) return { ...base, status: 'done', main: { type: 'finished' } };
  if (week === 0) return { ...base, status: 'before', main: { type: 'before', startsIn: daysBetween(iso, p.startDate) } };

  if (iso === p.raceDate) {
    const loggedRun = runs.find((r) => r.date === iso);
    return { ...base, status: 'active', main: { type: 'race', done: !!loggedRun, session: loggedRun } };
  }

  // Strength already logged today → that's today's session (no second one).
  const today = strength.find((s) => s.date === iso);
  if (today) {
    return {
      ...base, status: 'active',
      main: {
        type: 'strength', workoutId: today.workoutId, done: !!today.finished, inProgress: !today.finished,
        session: today, moved: scheduledDayOf(today.workoutId, p) !== dk, scheduledDay: scheduledDayOf(today.workoutId, p),
      },
    };
  }

  const pending = pendingWorkouts(iso, strength, p);
  const first = pending[0];
  if (first && isStrengthWindow(dk, p)) {
    const schedDay = scheduledDayOf(first, p);
    // Due once its scheduled day (or a later window this week) has arrived.
    if (mondayIndex(iso) >= dayOffset(schedDay)) {
      return {
        ...base, status: 'active',
        main: { type: 'strength', workoutId: first, done: false, moved: schedDay !== dk, scheduledDay: schedDay },
      };
    }
  }

  if (sched.type === 'run') {
    const runWeek = runWeekFor(week, history.runWeekShift);
    const rw = p.runWeeks.find((w) => w.week === runWeek);
    // Today's run, or this slot's run already done earlier this week (free choice of workout).
    const weekStart = mondayOf(iso);
    const loggedRun = runs.find((r) => r.date === iso)
      || runs.find((r) => r.slot === sched.slot && r.date >= weekStart && r.date < iso);
    return {
      ...base, status: 'active',
      main: {
        type: 'run', slot: sched.slot, runWeek, run: rw ? rw[sched.slot] : null,
        warmupWalkMin: rw?.warmupWalkMin ?? 5, cooldownWalkMin: rw?.cooldownWalkMin ?? 5,
        done: !!loggedRun, session: loggedRun,
      },
    };
  }

  const allDone = workoutsForWeek(week, p).every((w) => !pending.includes(w));
  // A strength day with A, B and C all done already: "השבוע הושלם" (free choice still possible).
  // (Not in the taper week, where Wednesday/Friday are rest by plan.)
  if (allDone && sched.type === 'strength' && workoutsForWeek(week, p).includes(sched.workout)) return { ...base, status: 'active', main: { type: 'weekDone' } };
  return { ...base, status: 'active', main: { type: 'rest', strengthWeekDone: allDone } };
}

function dayOffset(dk) {
  return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(dk);
}

/** Workouts of the current plan week not logged yet (before `iso`), in A→B→C order. */
export function pendingWorkouts(iso, strengthSessions, p = plan) {
  const week = planWeek(iso, p);
  if (typeof week !== 'number' || week < 1) return [];
  const weekStart = mondayOf(iso);
  const done = new Set(
    strengthSessions
      .filter((s) => s.date >= weekStart && s.date <= iso && sessionCounts(s))
      .map((s) => s.workoutId)
  );
  return workoutsForWeek(week, p).filter((w) => !done.has(w));
}

/**
 * Next day (from `fromIso`, inclusive) whose plan is a strength session, looking up to 7 days ahead.
 * Returns { date, workoutId } or null.
 */
export function nextStrengthWindow(fromIso, history = {}, p = plan) {
  for (let i = 0; i < 7; i++) {
    const d = addDays(fromIso, i);
    const tp = todayPlan(d, history, p);
    if (tp.main.type === 'strength' && !tp.main.done && !tp.main.inProgress) {
      return { date: d, workoutId: tp.main.workoutId };
    }
  }
  return null;
}
