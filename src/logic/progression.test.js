import { describe, it, expect } from 'vitest';
import { nextTarget, kneeAdjust, plateau, exerciseHistory } from './progression.js';
import { resolveWorkout, kneeCalmForTwoWeeks } from './workout.js';
import { plan } from '../plan/index.js';
import { phaseFor } from './schedule.js';

const ex = (id) => Object.values(plan.workouts).flatMap((w) => w.exercises).find((e) => e.id === id);
const bench = ex('bench'); // 55kg, 8-10, +2.5
const legPress = ex('leg_press'); // machine, startWeight null
const wallsit = ex('wallsit');
const goblet = ex('goblet_box_squat'); // kneeLoad

const entry = (date, weight, reps, extra = {}) => ({
  date, planWeek: extra.planWeek ?? 2, sets: reps.map((r, i) => ({ exerciseId: 'x', setIndex: i, weight, reps: r, done: true })),
});

describe('nextTarget (double progression)', () => {
  it('no history → start weight, bottom of the rep range', () => {
    expect(nextTarget(bench, [])).toMatchObject({ weight: 55, reps: 8 });
  });
  it('all sets at the top → weight + increment, back to the bottom', () => {
    expect(nextTarget(bench, [entry('2026-12-01', 55, [10, 10, 10])])).toMatchObject({ weight: 57.5, reps: 8 });
  });
  it('otherwise → same weight, previous reps + 1', () => {
    expect(nextTarget(bench, [entry('2026-12-01', 55, [9, 8, 8])])).toMatchObject({ weight: 55, reps: 9 });
  });
  it('never targets above the top of the range', () => {
    expect(nextTarget(bench, [entry('2026-12-01', 55, [10, 10, 9])])).toMatchObject({ weight: 55, reps: 10 });
  });
  it('time exercises keep the same duration', () => {
    expect(nextTarget(wallsit, [])).toMatchObject({ seconds: 45, weight: null });
  });
  it('machine with null start weight → empty first time, then from history', () => {
    expect(nextTarget(legPress, []).weight).toBeNull();
    expect(nextTarget(legPress, [entry('2026-12-01', 80, [12, 12, 12])])).toMatchObject({ weight: 85, reps: 10 });
  });
  it('deload holds the weight', () => {
    expect(nextTarget(bench, [entry('2026-12-01', 55, [10, 10, 10])], { deload: true }).weight).toBe(55);
  });
  it('holdWeight (peak legs) does not add weight', () => {
    expect(nextTarget(goblet, [entry('2026-12-01', 20, [10, 10, 10])], { holdWeight: true }).weight).toBe(20);
  });
});

describe('kneeAdjust', () => {
  const t = { weight: 20, reps: 8 };
  it('80% for knee-loading exercises after pain > 3', () => {
    expect(kneeAdjust(goblet, t, 4)).toMatchObject({ weight: 16, kneeAdjusted: true, originalWeight: 20 });
  });
  it('no change at pain 3 or below', () => {
    expect(kneeAdjust(goblet, t, 3)).toEqual(t);
  });
  it('isometric holds: 10 s shorter after pain > 3, never below 5 s', () => {
    const wallsit = { id: 'wallsit', kind: 'time', kneeLoad: true, durationSec: 45 };
    expect(kneeAdjust(wallsit, { weight: null, seconds: 45 }, 5)).toMatchObject({ seconds: 35, kneeAdjusted: true, originalSeconds: 45 });
    expect(kneeAdjust(wallsit, { weight: null, seconds: 12 }, 5).seconds).toBe(5);
    expect(kneeAdjust(wallsit, { weight: null, seconds: 45 }, 3).seconds).toBe(45);
  });
  it('no change for exercises without knee load', () => {
    expect(kneeAdjust(bench, { weight: 55, reps: 8 }, 8)).toEqual({ weight: 55, reps: 8 });
  });
});

describe('plateau', () => {
  it('needs 3 non-improving sessions in a row', () => {
    const h = [
      entry('2026-12-01', 55, [9, 9, 8]),
      entry('2026-12-08', 55, [9, 9, 8]),
      entry('2026-12-15', 55, [9, 8, 8]),
    ];
    expect(plateau(bench, h)).toBeNull();
    h.push(entry('2026-12-22', 55, [9, 8, 8]));
    expect(plateau(bench, h)).toMatchObject({ suggestedWeight: 49.5 });
  });
  it('any improvement resets it', () => {
    const h = [
      entry('2026-12-01', 55, [9, 9, 8]),
      entry('2026-12-08', 55, [9, 9, 8]),
      entry('2026-12-15', 55, [9, 9, 9]),
      entry('2026-12-22', 55, [9, 9, 9]),
    ];
    expect(plateau(bench, h)).toBeNull();
  });
  it('ignores deload weeks', () => {
    const h = [
      entry('2026-12-01', 55, [9, 9, 8], { planWeek: 3 }),
      entry('2026-12-08', 55, [9, 9], { planWeek: 4 }),
      entry('2026-12-15', 55, [9, 9, 8], { planWeek: 5 }),
      entry('2026-12-22', 55, [9, 9, 8], { planWeek: 6 }),
    ];
    expect(plateau(bench, h, { isDeloadWeek: (w) => phaseFor(w)?.isDeload })).toBeNull();
  });
});

describe('exerciseHistory', () => {
  it('collects done sets per exercise, oldest first', () => {
    const sessions = [
      { id: 2, date: '2026-12-09', sets: [{ exerciseId: 'bench', weight: 55, reps: 9, done: true }] },
      { id: 1, date: '2026-12-07', sets: [{ exerciseId: 'bench', weight: 55, reps: 8, done: true }, { exerciseId: 'bench', done: false }] },
    ];
    const h = exerciseHistory('bench', sessions);
    expect(h.map((x) => x.date)).toEqual(['2026-12-07', '2026-12-09']);
    expect(h[0].sets).toHaveLength(1);
    expect(h[0].planWeek).toBe(2); // derived from the date, not a stored field
    expect(exerciseHistory('bench', sessions, { excludeSessionId: 2 })).toHaveLength(1);
  });
});

describe('resolveWorkout', () => {
  it('uses phase sets for rep exercises and keeps isometric sets', () => {
    const a = resolveWorkout('A', 2);
    expect(a.find((e) => e.id === 'bench').sets).toBe(3);
    expect(a.find((e) => e.id === 'wallsit').sets).toBe(5);
  });
  it('deload → 2 sets everywhere', () => {
    expect(resolveWorkout('A', 4).every((e) => e.sets === 2)).toBe(true);
  });
  it('build phase swaps leg extension unconditionally, squat only when the knee is calm', () => {
    const b = resolveWorkout('B', 5);
    expect(b[0].id).toBe('leg_ext_slow');
    expect(resolveWorkout('A', 5).find((e) => e.id === 'goblet_box_squat')).toBeTruthy();
    expect(resolveWorkout('A', 5, { conditionalSwapOk: true }).find((e) => e.id === 'box_squat')).toMatchObject({ startWeight: 50 });
  });
  it('peak adds step-ups to C', () => {
    expect(resolveWorkout('C', 10).some((e) => e.id === 'step_up')).toBe(true);
    expect(resolveWorkout('C', 9).some((e) => e.id === 'step_up')).toBe(false);
  });
  it('kneeCalmForTwoWeeks', () => {
    const ok = [{ date: '2026-12-01', pain: 1 }, { date: '2026-12-10', pain: 2 }];
    expect(kneeCalmForTwoWeeks(ok, '2026-12-12')).toBe(true);
    expect(kneeCalmForTwoWeeks([...ok, { date: '2026-12-11', pain: 3 }], '2026-12-12')).toBe(false);
    expect(kneeCalmForTwoWeeks([{ date: '2026-12-10', pain: 0 }], '2026-12-12')).toBe(false);
  });
});
