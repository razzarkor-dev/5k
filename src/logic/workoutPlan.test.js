import { describe, it, expect } from 'vitest';
import {
  buildExercisePlans, estimateMinutes, strengthDoneThisWeek, runsThisWeek, startWarnings,
  isOffSchedule, exerciseStatus, exercisesLeft, nextOpenIndex,
} from './workoutPlan.js';

const done = (date, workoutId, extra = {}) => ({ date, workoutId, finished: true, sets: [{ done: true }], ...extra });
const empty = { strengthSessions: [], runSessions: [], bodyEntries: [], meta: {} };

describe('buildExercisePlans', () => {
  it('builds every exercise of C with a target', () => {
    const p = buildExercisePlans('C', '2026-12-09', empty);
    expect(p.items.length).toBe(7);
    expect(p.items[0].ex.id).toBe('wallsit_c');
    expect(p.items[0].target.seconds).toBe(45);
  });
  it('uses the saved time override for a hold', () => {
    const p = buildExercisePlans('A', '2026-12-09', { ...empty, meta: { timeOverride: { wallsit: 50 } } });
    expect(p.items.find((i) => i.ex.id === 'wallsit').target.seconds).toBe(50);
  });
  it('knee pain > 3 last time → the hold is 10 s shorter (after the override)', () => {
    const data = { ...empty, meta: { timeOverride: { wallsit: 50 } }, strengthSessions: [done('2026-12-07', 'B', { id: 1, kneePainDuring: 5 })] };
    expect(buildExercisePlans('A', '2026-12-09', data).items.find((i) => i.ex.id === 'wallsit').target.seconds).toBe(40);
  });
  it('estimates a plausible duration', () => {
    const m = estimateMinutes(buildExercisePlans('A', '2026-12-09', empty).items);
    expect(m).toBeGreaterThanOrEqual(35);
    expect(m).toBeLessThanOrEqual(90);
    expect(m % 5).toBe(0);
  });
});

describe('week status', () => {
  it('strength done this plan week', () => {
    const ss = [done('2026-12-07', 'B'), done('2026-12-04', 'A')];
    expect(strengthDoneThisWeek('B', '2026-12-09', ss)).toBe(true);
    expect(strengthDoneThisWeek('A', '2026-12-09', ss)).toBe(false); // last week
  });
  it('the two runs of the week with their state', () => {
    const r = runsThisWeek('2026-12-09', { runSessions: [{ date: '2026-12-08', slot: 'tuesday' }] });
    expect(r.map((x) => [x.slot, x.done])).toEqual([['tuesday', true], ['saturday', false]]);
    expect(r[1].runWeek).toBe(2);
    expect(r[1].run).toBeTruthy();
  });
});

describe('startWarnings', () => {
  const now = Date.parse('2026-12-09T18:00:00');
  it('another strength workout already today', () => {
    expect(startWarnings('C', '2026-12-09', [done('2026-12-09', 'A')], now)).toEqual(['כבר התאמנת כוח היום. בטוח?']);
  });
  it('the same workout within 48 hours', () => {
    const w = startWarnings('B', '2026-12-09', [done('2026-12-08', 'B', { finishedAt: now - 20 * 3600e3 })], now);
    expect(w).toHaveLength(1);
    expect(w[0]).toContain('48');
    expect(startWarnings('B', '2026-12-09', [done('2026-12-07', 'B', { finishedAt: now - 49 * 3600e3 })], now)).toEqual([]);
  });
  it('no warning for a fresh pick', () => {
    expect(startWarnings('C', '2026-12-09', [done('2026-12-07', 'A')], now)).toEqual([]);
  });
});

describe('isOffSchedule', () => {
  it('Wednesday: A is planned (B on Monday), C is off schedule', () => {
    const h = { strengthSessions: [done('2026-12-07', 'B')] };
    expect(isOffSchedule('A', '2026-12-09', h)).toBe(false);
    expect(isOffSchedule('C', '2026-12-09', h)).toBe(true);
  });
});

describe('exercise list', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ ex: { id } }));
  const sets = [
    { exerciseId: 'a', done: true }, { exerciseId: 'a', done: true },
    { exerciseId: 'b', done: true }, { exerciseId: 'b', done: false },
    { exerciseId: 'c', done: false }, { exerciseId: 'c', done: false },
  ];
  it('status per exercise', () => {
    expect(exerciseStatus('a', sets).state).toBe('done');
    expect(exerciseStatus('b', sets)).toMatchObject({ state: 'partial', done: 1, total: 2 });
    expect(exerciseStatus('c', sets, { current: true }).state).toBe('now');
    expect(exerciseStatus('c', sets, { skipped: ['c'] }).state).toBe('skipped');
    expect(exerciseStatus('a', sets, { skipped: ['a'] }).state).toBe('done');
  });
  it('counts exercises without any set done', () => {
    expect(exercisesLeft(items, sets)).toBe(1);
  });
  it('next open exercise skips finished and skipped ones, wrapping', () => {
    expect(nextOpenIndex(items, sets, 0)).toBe(1);
    expect(nextOpenIndex(items, sets, 0, ['b'])).toBe(2);
    expect(nextOpenIndex(items, sets, 2)).toBe(1);
    expect(nextOpenIndex(items, sets, 1, ['c'])).toBe(-1);
  });
});
