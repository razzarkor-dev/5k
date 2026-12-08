// Streak, end-of-workout summary, next session and greeting. Pure functions.
import { plan } from '../plan/index.js';
import { addDays, dayKey, DAY_NAMES_HE } from './dates.js';
import { todayPlan, sessionCounts } from './schedule.js';

export const USER_NAME = 'רז';
const STREAK_LOOKBACK_DAYS = 120;

/**
 * Streak: consecutive planned sessions (strength / run / race) that were done, counting back from today.
 * Rest days don't break it (and don't add to it). Today doesn't break it while still open.
 * Computed from the existing records — no extra table.
 */
export function streak(today, history = {}) {
  let n = 0;
  for (let i = 0; i < STREAK_LOOKBACK_DAYS; i++) {
    const d = addDays(today, -i);
    const tp = todayPlan(d, history);
    if (tp.status === 'before') break;
    if (tp.status === 'done') continue;
    const m = tp.main;
    if (m.type === 'rest' || m.type === 'weekDone') continue;
    const done = m.type === 'strength' ? !!m.session && sessionCounts(m.session) : !!m.done;
    if (done) n++;
    else if (i === 0) continue; // today is still open
    else break;
  }
  return n;
}

/**
 * End-of-workout numbers.
 *  durationMin: from startedAt to finishedAt (or now), null for older records without startedAt
 *  volumeKg: Σ weight × reps of done rep sets with a weight
 *  prs: exercises whose top weight beats every earlier session (needs earlier history)
 */
export function workoutSummary(session, earlierSessions = [], now = Date.now()) {
  const done = (session.sets || []).filter((s) => s.done);
  const volumeKg = Math.round(done.reduce((a, s) => {
    const w = Number(s.weight), r = Number(s.reps);
    return Number.isFinite(w) && Number.isFinite(r) && s.weight != null && s.reps != null ? a + w * r : a;
  }, 0));
  const end = session.finishedAt || now;
  const durationMin = session.startedAt != null ?Math.max(1, Math.round((end - session.startedAt) / 60000)) : null;

  const topOf = (sets, id) => {
    const ws = sets.filter((s) => s.exerciseId === id && s.done && s.weight != null).map((s) => Number(s.weight));
    return ws.length ? Math.max(...ws) : null;
  };
  const prior = earlierSessions.filter((s) => s.date < session.date || (s.date === session.date && s.id !== session.id && s.id < session.id));
  const ids = [...new Set(done.map((s) => s.exerciseId))];
  const prs = [];
  for (const id of ids) {
    const now = topOf(done, id);
    if (now == null) continue;
    const before = prior.map((s) => topOf(s.sets || [], id)).filter((x) => x != null);
    if (before.length && now > Math.max(...before)) prs.push({ exerciseId: id, weight: now, previous: Math.max(...before) });
  }
  return { durationMin, volumeKg, setsDone: done.length, prs };
}

/** The next planned session after `fromIso` (exclusive), within 8 days: { date, type, workoutId?, label }. */
export function nextSession(fromIso, history = {}) {
  for (let i = 1; i <= 8; i++) {
    const d = addDays(fromIso, i);
    const tp = todayPlan(d, history);
    const m = tp.main;
    const day = DAY_NAMES_HE[dayKey(d)];
    if (m.type === 'strength' && !m.done) return { date: d, type: 'strength', workoutId: m.workoutId, label: `${plan.workouts[m.workoutId].title} · יום ${day}` };
    if (m.type === 'run' && !m.done) return { date: d, type: 'run', label: `ריצה · יום ${day}` };
    if (m.type === 'race') return { date: d, type: 'race', label: `המרוץ · יום ${day}` };
  }
  return null;
}

/** "בוקר טוב" until 12:00, "צהריים טובים" until 18:00, then "ערב טוב". */
export function greeting(hour, name = USER_NAME) {
  const g = hour < 12 ? 'בוקר טוב' : hour < 18 ? 'צהריים טובים' : 'ערב טוב';
  return `${g}, ${name}`;
}
