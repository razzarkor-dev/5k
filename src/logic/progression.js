// Strength progression: double progression, knee adjustment, plateau detection.
import { plan } from '../plan/index.js';
import { planWeek } from './schedule.js';
import { HOLD_MIN_SEC, HOLD_PAIN_CUT_SEC } from './hold.js';

const RULES = plan.rules;

/** Round to the nearest 0.5 kg. */
export const roundHalf = (w) => Math.round(w * 2) / 2;

/**
 * History of one exercise: [{ date, planWeek, sessionId, kneePainDuring, sets: [done sets] }], oldest first.
 * Only sessions with at least one completed set of that exercise are included.
 */
export function exerciseHistory(exerciseId, sessions, { excludeSessionId } = {}) {
  return sessions
    .filter((s) => s.id !== excludeSessionId)
    .map((s) => ({
      date: s.date,
      // Derived from the date, not the stored field: the plan moved by a week in v2,
      // so records saved before the change carry the old numbering.
      planWeek: planWeek(s.date),
      sessionId: s.id,
      kneePainDuring: s.kneePainDuring,
      sets: (s.sets || []).filter((x) => x.exerciseId === exerciseId && x.done),
    }))
    .filter((h) => h.sets.length > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function lastWeightOf(entry) {
  const ws = entry.sets.map((s) => s.weight).filter((w) => w !== null && w !== undefined && w !== '');
  return ws.length ? Math.max(...ws.map(Number)) : null;
}
const totalReps = (entry) => entry.sets.reduce((sum, s) => sum + (Number(s.reps) || 0), 0);

/**
 * 4. nextTarget(exercise, history, opts) — double progression.
 * opts.deload: hold weight and reps (deload week).
 * opts.holdWeight: no weight increase (e.g. leg exercises during the peak phase).
 * Returns { weight, reps?, seconds?, reason }.
 */
export function nextTarget(exercise, history = [], opts = {}) {
  const last = history[history.length - 1];

  if (exercise.kind === 'time') {
    return {
      weight: last ? lastWeightOf(last) ?? exercise.startWeight : exercise.startWeight,
      seconds: exercise.durationSec,
      reason: 'תרגיל זמן: אותו זמן, בלי התקדמות אוטומטית',
    };
  }

  const [lo, hi] = exercise.repRange;
  if (!last) {
    return {
      weight: exercise.startWeight,
      reps: lo,
      reason: exercise.startWeight === null ? 'פעם ראשונה: מלא את המשקל במכונה' : 'פעם ראשונה: משקל התחלה',
    };
  }

  const weight = lastWeightOf(last);
  const reps = last.sets.map((s) => Number(s.reps) || 0);
  const minReps = Math.min(...reps);
  const allTop = reps.length > 0 && reps.every((r) => r >= hi);

  if (opts.deload) {
    return { weight, reps: Math.min(Math.max(minReps, lo), hi), reason: 'שבוע קל: אותו משקל כמו בפעם הקודמת, 2 סטים' };
  }

  if (allTop) {
    if (opts.holdWeight) {
      return { weight, reps: hi, reason: 'שלב השיא: משקלי רגליים לא עולים' };
    }
    if (exercise.increment && weight !== null) {
      return {
        weight: roundHalf(weight + exercise.increment),
        reps: lo,
        reason: `הגעת ל-${hi} חזרות בכל הסטים: +${exercise.increment} ק"ג`,
      };
    }
    return { weight, reps: hi, reason: 'ראש הטווח: ממשיכים באותו משקל' };
  }

  const target = Math.min(Math.max(minReps + 1, lo), hi);
  return { weight, reps: target, reason: `אותו משקל, יעד ${target} חזרות (פעם קודמת: ${minReps})` };
}

/**
 * 5. kneeAdjust: if knee pain during the previous session was above the limit (3),
 * knee-loading exercises get 80% of the weight, with an explanation.
 */
export function kneeAdjust(exercise, target, lastKneePain) {
  const limit = RULES.painMaxDuring;
  if (!exercise.kneeLoad || lastKneePain === null || lastKneePain === undefined || lastKneePain <= limit) return target;
  if (exercise.kind === 'time' && Number(target.seconds) > 0) {
    // Isometric holds: 10 s shorter instead of a lighter weight.
    return {
      ...target,
      originalSeconds: target.seconds,
      seconds: Math.max(HOLD_MIN_SEC, target.seconds - HOLD_PAIN_CUT_SEC),
      kneeAdjusted: true,
      kneeNote: `כאב ברך ${lastKneePain}/10 בפעם הקודמת (מעל ${limit}): ${HOLD_PAIN_CUT_SEC} שניות פחות`,
    };
  }
  if (!(Number(target.weight) > 0)) {
    return { ...target, kneeAdjusted: true, kneeNote: `כאב ברך ${lastKneePain}/10 בפעם הקודמת: להוריד מאמץ ולעצור אם כואב` };
  }
  return {
    ...target,
    originalWeight: target.weight,
    weight: roundHalf(target.weight * 0.8),
    kneeAdjusted: true,
    kneeNote: `כאב ברך ${lastKneePain}/10 בפעם הקודמת (מעל ${limit}): הצעה של 80% מהמשקל`,
  };
}

/**
 * 6. plateau: neither weight nor total reps went up for `plateauSessions` sessions in a row
 * → suggest dropping `plateauDropPct`%. Deload-week sessions are ignored.
 * Returns null or { suggestedWeight, why }.
 */
export function plateau(exercise, history = [], { isDeloadWeek = () => false } = {}) {
  if (exercise.kind === 'time') return null;
  const n = RULES.plateauSessions;
  const h = history.filter((e) => !isDeloadWeek(e.planWeek));
  if (h.length < n + 1) return null;
  const recent = h.slice(-(n + 1));
  for (let i = 1; i < recent.length; i++) {
    const w0 = lastWeightOf(recent[i - 1]) ?? 0;
    const w1 = lastWeightOf(recent[i]) ?? 0;
    if (w1 > w0 || totalReps(recent[i]) > totalReps(recent[i - 1])) return null;
  }
  const w = lastWeightOf(recent[recent.length - 1]);
  if (!(w > 0)) return null;
  const pct = RULES.plateauDropPct;
  return {
    suggestedWeight: roundHalf(w * (1 - pct / 100)),
    why: `${n} פעמים ברצף בלי עלייה במשקל או בחזרות: הצעה להוריד ${pct}% ולבנות מחדש`,
  };
}
