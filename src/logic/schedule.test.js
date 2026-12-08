import { describe, it, expect } from 'vitest';
import { planWeek, phaseFor, todayPlan, PLAN_DONE, nextStrengthWindow, runWeekFor } from './schedule.js';

const done = (date, workoutId) => ({ date, workoutId, finished: true, sets: [{ done: true }] });

describe('planWeek', () => {
  it('is 0 before the start', () => {
    expect(planWeek('2026-11-29')).toBe(0);
  });
  it('week 1 starts on Monday 30.11.2026 and ends Sunday', () => {
    expect(planWeek('2026-11-30')).toBe(1);
    expect(planWeek('2026-12-06')).toBe(1);
  });
  it('7.12.2026 is week 2, 14.12 is week 3', () => {
    expect(planWeek('2026-12-07')).toBe(2);
    expect(planWeek('2026-12-14')).toBe(3);
  });
  it('22.2.2027 is week 13, race day too, 28.2.2027 is done', () => {
    expect(planWeek('2027-02-22')).toBe(13);
    expect(planWeek('2027-02-26')).toBe(13);
    expect(planWeek('2027-02-28')).toBe(PLAN_DONE);
  });
});

describe('phaseFor', () => {
  it('maps weeks to phases', () => {
    expect(phaseFor(1).id).toBe('return');
    expect(phaseFor(5).id).toBe('build');
    expect(phaseFor(10).id).toBe('peak');
    expect(phaseFor(12).id).toBe('peak');
    expect(phaseFor(13).id).toBe('taper');
  });
  it('detects deload weeks with 2 sets', () => {
    expect(phaseFor(4).isDeload).toBe(true);
    expect(phaseFor(4).setsBase).toBe(2);
    expect(phaseFor(8).isDeload).toBe(true);
    expect(phaseFor(3).isDeload).toBe(false);
    expect(phaseFor(3).setsBase).toBe(3);
  });
  it('parses a 3-4 set range', () => {
    expect(phaseFor(6)).toMatchObject({ setsBase: 3, setsMax: 4 });
  });
  it('returns null outside the plan', () => {
    expect(phaseFor(0)).toBeNull();
    expect(phaseFor(14)).toBeNull();
  });
});

describe('todayPlan', () => {
  it('follows the schedule on a normal week', () => {
    expect(todayPlan('2026-12-07').main).toMatchObject({ type: 'strength', workoutId: 'A', moved: false });
    const h = { strengthSessions: [done('2026-12-07', 'A')] };
    expect(todayPlan('2026-12-08', h).main).toMatchObject({ type: 'run', slot: 'tuesday', runWeek: 2 });
    expect(todayPlan('2026-12-09', h).main).toMatchObject({ type: 'strength', workoutId: 'B' });
  });

  it('moves a missed workout to the next free window, keeping A→B→C', () => {
    // Monday A missed → Tuesday is a run day (not a window) → Wednesday does A.
    expect(todayPlan('2026-12-08').main.type).toBe('run');
    const wed = todayPlan('2026-12-09');
    expect(wed.main).toMatchObject({ type: 'strength', workoutId: 'A', moved: true });
    // A on Wednesday → B moves to Thursday (rest day) → C stays Friday.
    const h = { strengthSessions: [done('2026-12-09', 'A')] };
    expect(todayPlan('2026-12-10', h).main).toMatchObject({ type: 'strength', workoutId: 'B', moved: true });
    h.strengthSessions.push(done('2026-12-10', 'B'));
    expect(todayPlan('2026-12-11', h).main).toMatchObject({ type: 'strength', workoutId: 'C', moved: false });
  });

  it('never schedules two strength sessions on one day', () => {
    const h = { strengthSessions: [done('2026-12-09', 'A')] };
    const wed = todayPlan('2026-12-09', h);
    expect(wed.main).toMatchObject({ type: 'strength', workoutId: 'A', done: true });
  });

  it('a rest day stays rest when nothing is pending', () => {
    const h = { strengthSessions: [done('2026-12-07', 'A'), done('2026-12-09', 'B')] };
    expect(todayPlan('2026-12-10', h).main.type).toBe('rest'); // C is due Friday, not yet
    expect(todayPlan('2026-12-10', h).kneeRoutine).toBe(true);
  });

  it('missed Friday C moves to Sunday', () => {
    const h = { strengthSessions: [done('2026-12-07', 'A'), done('2026-12-09', 'B')] };
    expect(todayPlan('2026-12-12', h).main.type).toBe('run'); // Saturday run
    expect(todayPlan('2026-12-13', h).main).toMatchObject({ type: 'strength', workoutId: 'C' });
  });

  it('a new week starts again at A', () => {
    const h = { strengthSessions: [done('2026-12-07', 'A')] };
    expect(todayPlan('2026-12-14', h).main).toMatchObject({ type: 'strength', workoutId: 'A' });
  });

  it('week 13 has only A on Monday, and race day on 26.2', () => {
    const h = { strengthSessions: [done('2027-02-22', 'A')] };
    expect(todayPlan('2027-02-24', h).main.type).toBe('rest');
    expect(todayPlan('2027-02-26', h).main.type).toBe('race');
  });

  it('before start and after the race', () => {
    expect(todayPlan('2026-11-20').status).toBe('before');
    expect(todayPlan('2027-03-01').status).toBe('done');
  });

  it('marks weigh days and days to race', () => {
    expect(todayPlan('2026-12-09').weighDay).toBe(true);
    expect(todayPlan('2026-12-08').weighDay).toBe(false);
    expect(todayPlan('2027-02-25').daysToRace).toBe(1);
  });

  it('repeat-week shift holds the run week back', () => {
    expect(runWeekFor(5, 1)).toBe(4);
    expect(runWeekFor(1, 3)).toBe(1);
    expect(todayPlan('2026-12-15', { runWeekShift: 1 }).main.runWeek).toBe(2);
    expect(todayPlan('2026-12-08', { runWeekShift: 1 }).main.runWeek).toBe(1);
  });

  it('B on Monday (free choice) → A on Wednesday → C on Friday', () => {
    const h = { strengthSessions: [done('2026-12-07', 'B')] };
    expect(todayPlan('2026-12-07', h).main).toMatchObject({ type: 'strength', workoutId: 'B', done: true });
    expect(todayPlan('2026-12-09', h).main).toMatchObject({ type: 'strength', workoutId: 'A' });
    h.strengthSessions.push(done('2026-12-09', 'A'));
    expect(todayPlan('2026-12-10', h).main.type).toBe('rest'); // C is due Friday
    expect(todayPlan('2026-12-11', h).main).toMatchObject({ type: 'strength', workoutId: 'C', moved: false });
  });

  it('a strength day with A, B and C already done shows "week done"', () => {
    const h = { strengthSessions: [done('2026-12-07', 'A'), done('2026-12-08', 'B'), done('2026-12-09', 'C')] };
    expect(todayPlan('2026-12-11', h).main.type).toBe('weekDone');
    expect(todayPlan('2026-12-10', h).main).toMatchObject({ type: 'rest', strengthWeekDone: true });
  });

  it('a run slot done earlier in the week shows as done on its day', () => {
    const h = { runSessions: [{ date: '2026-12-09', slot: 'saturday', runMinutes: 10 }] };
    expect(todayPlan('2026-12-12', h).main).toMatchObject({ type: 'run', slot: 'saturday', done: true });
    expect(todayPlan('2026-12-08', h).main).toMatchObject({ type: 'run', slot: 'tuesday', done: false });
    expect(todayPlan('2026-12-19', h).main.done).toBe(false); // next week
  });

  it('nextStrengthWindow finds the next free strength day', () => {
    expect(nextStrengthWindow('2026-12-08')).toEqual({ date: '2026-12-09', workoutId: 'A' });
  });
});
