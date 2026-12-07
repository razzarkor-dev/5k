import { describe, it, expect } from 'vitest';
import { streak, workoutSummary, nextSession, greeting } from './summary.js';

const strength = (date, workoutId) => ({ date, workoutId, finished: true, sets: [{ done: true }] });
const run = (date) => ({ date });

// Week 2: Mon 7.12 A, Tue 8.12 run, Wed 9.12 B, Thu rest, Fri 11.12 C, Sat 12.12 run, Sun rest.
describe('streak', () => {
  it('0 with nothing logged', () => {
    expect(streak('2026-12-09', {})).toBe(0);
  });
  it('counts done sessions; today open does not break it', () => {
    const h = { strengthSessions: [strength('2026-12-07', 'A')], runSessions: [run('2026-12-08')] };
    expect(streak('2026-12-09', h)).toBe(2); // Wed B not done yet
  });
  it('rest days do not break it', () => {
    const h = {
      strengthSessions: [strength('2026-12-07', 'A'), strength('2026-12-09', 'B'), strength('2026-12-11', 'C')],
      runSessions: [run('2026-12-08'), run('2026-12-12')],
    };
    expect(streak('2026-12-14', h)).toBe(5); // Sun 13 rest; Mon 14 open
  });
  it('a missed planned session breaks it', () => {
    const h = { strengthSessions: [strength('2026-12-07', 'A'), strength('2026-12-09', 'B')], runSessions: [] };
    expect(streak('2026-12-10', h)).toBe(1); // Tue run missed → only Wed counts
  });
});

describe('workoutSummary', () => {
  const s = (id, date, sets, extra = {}) => ({ id, date, sets, ...extra });
  const set = (exerciseId, weight, reps, done = true) => ({ exerciseId, weight, reps, done });

  it('volume = Σ weight × reps of done sets, duration from timestamps', () => {
    const cur = s(3, '2026-12-14', [set('bench', 55, 10), set('bench', 55, 9), set('bench', 55, 8, false), { exerciseId: 'plank', seconds: 30, done: true }],
      { startedAt: 0, finishedAt: 50 * 60000 });
    expect(workoutSummary(cur, [])).toMatchObject({ volumeKg: 1045, durationMin: 50, setsDone: 3, prs: [] });
  });
  it('a heavier top set than every earlier session is a PR', () => {
    const earlier = [s(1, '2026-12-07', [set('bench', 55, 10)]), s(2, '2026-12-09', [set('bench', 52.5, 10)])];
    const cur = s(3, '2026-12-14', [set('bench', 57.5, 8)]);
    expect(workoutSummary(cur, earlier).prs).toEqual([{ exerciseId: 'bench', weight: 57.5, previous: 55 }]);
  });
  it('no PR on the first time or at the same weight', () => {
    const cur = s(3, '2026-12-14', [set('bench', 55, 10)]);
    expect(workoutSummary(cur, []).prs).toEqual([]);
    expect(workoutSummary(cur, [s(1, '2026-12-07', [set('bench', 55, 8)])]).prs).toEqual([]);
  });
  it('no duration for older records', () => {
    expect(workoutSummary(s(1, '2026-12-07', []), []).durationMin).toBeNull();
  });
});

describe('nextSession', () => {
  it('after Monday A comes the Tuesday run', () => {
    const h = { strengthSessions: [strength('2026-12-07', 'A')] };
    expect(nextSession('2026-12-07', h)).toMatchObject({ type: 'run', date: '2026-12-08' });
  });
  it('after Tuesday comes Wednesday B', () => {
    const h = { strengthSessions: [strength('2026-12-07', 'A')], runSessions: [run('2026-12-08')] };
    expect(nextSession('2026-12-08', h)).toMatchObject({ type: 'strength', workoutId: 'B' });
  });
});

describe('greeting', () => {
  it('by hour', () => {
    expect(greeting(8)).toBe('בוקר טוב, רז');
    expect(greeting(12)).toBe('צהריים טובים, רז');
    expect(greeting(17)).toBe('צהריים טובים, רז');
    expect(greeting(18)).toBe('ערב טוב, רז');
  });
});
