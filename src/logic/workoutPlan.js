// What a strength workout looks like today (exercises + targets), the free-choice picker and the
// in-workout exercise list. Pure functions over the stored records.
import { plan } from '../plan/index.js';
import { planWeek, phaseFor, sessionCounts, runWeekFor, todayPlan } from './schedule.js';
import { resolveWorkout, kneeCalmForTwoWeeks, painEventsFrom } from './workout.js';
import { exerciseHistory, nextTarget, kneeAdjust, plateau } from './progression.js';
import { parseTempo } from './tempo.js';
import { mondayOf, addDays } from './dates.js';
import { clampHold } from './hold.js';

const WARMUP_MIN = 8;          // estimate: warm-up before the first exercise
const SEC_PER_REP = 4;         // estimate: one rep incl. setup
const SET_SETUP_SEC = 15;      // estimate: getting into position for a set
export const SAME_WORKOUT_WINDOW_H = 48;

/** Plan week shown on the workout screens (before the start → week 1, after the race → last week). */
export function weekForScreen(today) {
  const w = planWeek(today);
  if (w === 0) return 1;
  if (typeof w !== 'number') return plan.weeks;
  return w;
}

/**
 * Every exercise of `workoutId` for `today`: resolved exercise + target + plateau + tempo.
 * data = { strengthSessions, runSessions, bodyEntries, meta }; existingId = today's saved session (excluded from history).
 */
export function buildExercisePlans(workoutId, today, data, existingId) {
  const week = weekForScreen(today);
  const sessions = data.strengthSessions || [];
  const usedIds = new Set(sessions.flatMap((s) => (s.sets || []).map((x) => x.exerciseId)));
  const conditionalSwapOk = kneeCalmForTwoWeeks(painEventsFrom(data), today);
  const phase = phaseFor(week);
  const exercises = resolveWorkout(workoutId, week, { conditionalSwapOk, usedExerciseIds: usedIds }) || [];
  const prev = sessions.filter((s) => s.id !== existingId && s.date < today && s.kneePainDuring != null);
  const lastKneePain = prev.length ? prev[prev.length - 1].kneePainDuring : null;
  const isDeloadWeek = (w) => !!phaseFor(w)?.isDeload;
  const overrides = data.meta?.timeOverride || {};

  return {
    week, phase,
    items: exercises.map((ex) => {
      const hist = exerciseHistory(ex.id, sessions, { excludeSessionId: existingId }).filter((h) => h.date < today);
      let base = nextTarget(ex, hist, { deload: phase?.isDeload, holdWeight: ex.holdWeight });
      if (ex.kind === 'time' && overrides[ex.id] != null) {
        base = { ...base, seconds: clampHold(overrides[ex.id]), reason: `הזמן שבחרת בפעם הקודמת: ${overrides[ex.id]} שנ'` };
      }
      const target = kneeAdjust(ex, base, lastKneePain);
      return { ex, target, plateau: plateau(ex, hist, { isDeloadWeek }), tempo: parseTempo(ex.note, ex.name) };
    }),
  };
}

/** Rough minutes for a workout: warm-up + Σ sets × (work + setup + rest). */
export function estimateMinutes(items) {
  let sec = WARMUP_MIN * 60;
  for (const { ex, target } of items) {
    const work = ex.kind === 'time' ? (target?.seconds ?? ex.durationSec ?? 30) : (target?.reps ?? ex.repRange?.[1] ?? 10) * SEC_PER_REP;
    sec += ex.sets * (work + SET_SETUP_SEC + (ex.restSec || 60));
  }
  return Math.round(sec / 60 / 5) * 5;
}

/** Was `workoutId` done (≥1 set) in the plan week of `today`? */
export function strengthDoneThisWeek(workoutId, today, strengthSessions = []) {
  const from = mondayOf(today);
  return strengthSessions.some((s) => s.workoutId === workoutId && s.date >= from && s.date <= today && sessionCounts(s));
}

/** The two runs of this plan week (tuesday, saturday) with their done state. */
export function runsThisWeek(today, history = {}) {
  const week = weekForScreen(today);
  const rw = plan.runWeeks.find((w) => w.week === runWeekFor(week, history.runWeekShift));
  if (!rw) return [];
  const from = mondayOf(today);
  const to = addDays(from, 6);
  const runs = (history.runSessions || []).filter((r) => r.date >= from && r.date <= to);
  return ['tuesday', 'saturday'].map((slot) => ({
    slot, runWeek: rw.week, run: rw[slot],
    done: runs.some((r) => r.slot === slot),
  }));
}

/**
 * Non-blocking warnings before starting `workoutId` today:
 *  - another strength session already logged today
 *  - the same workout done in the last 48 hours
 */
export function startWarnings(workoutId, today, strengthSessions = [], now = Date.now()) {
  const out = [];
  const counted = strengthSessions.filter(sessionCounts);
  if (counted.some((s) => s.date === today && s.workoutId !== workoutId)) out.push('כבר התאמנת כוח היום. בטוח?');
  const recent = counted.some((s) => {
    if (s.workoutId !== workoutId || s.date === today) return false;
    const t = s.finishedAt ?? s.startedAt ?? s.updatedAt;
    if (t != null) return now - t < SAME_WORKOUT_WINDOW_H * 3600 * 1000;
    return s.date >= addDays(today, -2);
  });
  if (recent) out.push(`${plan.workouts[workoutId]?.title || 'האימון הזה'} כבר בוצע ב-48 השעות האחרונות.`);
  return out;
}

/** True when starting `workoutId` today is not what todayPlan suggests. */
export function isOffSchedule(workoutId, today, history = {}) {
  const m = todayPlan(today, history).main;
  return !(m.type === 'strength' && m.workoutId === workoutId);
}

/**
 * Status of each exercise in the in-workout list:
 * 'done' (all sets) · 'now' (current) · 'skipped' · 'partial' (some sets) · 'todo'.
 */
export function exerciseStatus(exerciseId, sets, { current = false, skipped = [] } = {}) {
  const ss = sets.filter((s) => s.exerciseId === exerciseId);
  const done = ss.filter((s) => s.done).length;
  if (ss.length && done === ss.length) return { state: 'done', done, total: ss.length };
  if (current) return { state: 'now', done, total: ss.length };
  if (skipped.includes(exerciseId)) return { state: 'skipped', done, total: ss.length };
  if (done) return { state: 'partial', done, total: ss.length };
  return { state: 'todo', done, total: ss.length };
}

/** Planned exercises with no completed set (for "נשארו N תרגילים"). */
export function exercisesLeft(items, sets) {
  return items.filter((i) => !sets.some((s) => s.exerciseId === i.ex.id && s.done)).length;
}

/** Next exercise to go to after `fromIdx`: first not-complete, not-skipped one after it (wrapping), else -1. */
export function nextOpenIndex(items, sets, fromIdx, skipped = []) {
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (fromIdx + k) % n;
    if (i === fromIdx) break;
    const id = items[i].ex.id;
    const ss = sets.filter((s) => s.exerciseId === id);
    if (!skipped.includes(id) && ss.some((s) => !s.done)) return i;
  }
  return -1;
}
