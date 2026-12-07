import { describe, it, expect } from 'vitest';
import { runProgressGate } from './runGate.js';
import { buildSegments, continuousRunMin, totalRunMin, describeRun, timerPosition, upcomingTransitions, transitionText } from './runPlan.js';

describe('runProgressGate', () => {
  // 8.12.2026 is in plan week 2. Stored planWeek is ignored (old records use pre-v2 numbering).
  const run = (date, pain) => ({ date, planWeek: 99, kneePainDuring: pain });

  it('no runs → null', () => {
    expect(runProgressGate(2, [], [])).toBeNull();
  });
  it('pain during a run > 3 → suggest repeating', () => {
    const a = runProgressGate(2, [run('2026-12-08', 4)], []);
    expect(a).toMatchObject({ id: 'runGate-w2', action: 'repeatRunWeek' });
  });
  it('pain of exactly 3 is fine', () => {
    expect(runProgressGate(2, [run('2026-12-08', 3)], [])).toBeNull();
  });
  it('next-morning pain above the previous 7-day average → suggest', () => {
    const body = [
      { date: '2026-12-05', kneePainMorning: 1 },
      { date: '2026-12-06', kneePainMorning: 1 },
      { date: '2026-12-07', kneePainMorning: 2 },
      { date: '2026-12-09', kneePainMorning: 3 },
    ];
    expect(runProgressGate(2, [run('2026-12-08', 1)], body)).not.toBeNull();
  });
  it('next-morning pain at or below the average → no alert', () => {
    const body = [
      { date: '2026-12-07', kneePainMorning: 2 },
      { date: '2026-12-09', kneePainMorning: 2 },
    ];
    expect(runProgressGate(2, [run('2026-12-08', 1)], body)).toBeNull();
  });
  it('only looks at the requested week', () => {
    expect(runProgressGate(3, [run('2026-12-08', 6)], [])).toBeNull();
  });
});

describe('run segments', () => {
  it('intervals: warmup, run/walk cycles without trailing walk, cooldown', () => {
    const segs = buildSegments({ type: 'intervals', reps: 3, runMin: 2, walkMin: 1 }, 5, 5);
    expect(segs.map((s) => s.kind)).toEqual(['warmup', 'run', 'walk', 'run', 'walk', 'run', 'cooldown']);
    expect(segs[1]).toMatchObject({ sec: 120, cycle: 1, cycles: 3 });
  });
  it('continuous run', () => {
    expect(buildSegments({ type: 'continuous', runMin: 20 }).map((s) => s.sec)).toEqual([300, 1200, 300]);
  });
  it('race is open-ended', () => {
    expect(buildSegments({ type: 'race', distanceKm: 5 })[1].sec).toBeNull();
  });
  it('minutes helpers', () => {
    expect(continuousRunMin({ type: 'intervals', reps: 4, runMin: 5, walkMin: 2 })).toBe(5);
    expect(totalRunMin({ type: 'intervals', reps: 4, runMin: 5, walkMin: 2 })).toBe(20);
    expect(describeRun({ type: 'continuous', runMin: 20, label: 'רציף' })).toContain('20');
  });
});


describe('timerPosition', () => {
  const segs = buildSegments({ type: 'intervals', reps: 2, runMin: 1, walkMin: 1 }, 1, 1); // 60s each ×5
  const t0 = 1_000_000;
  it('computes the segment from timestamps', () => {
    expect(timerPosition(segs, { startedAt: t0 }, t0 + 30_000)).toMatchObject({ index: 0, segRemaining: 30 });
    expect(timerPosition(segs, { startedAt: t0 }, t0 + 90_000)).toMatchObject({ index: 1, segRemaining: 30 });
  });
  it('jumps correctly after a long gap (screen locked)', () => {
    expect(timerPosition(segs, { startedAt: t0 }, t0 + 250_000).index).toBe(4);
    expect(timerPosition(segs, { startedAt: t0 }, t0 + 400_000).finished).toBe(true);
  });
  it('subtracts paused time', () => {
    expect(timerPosition(segs, { startedAt: t0, pausedTotal: 60_000 }, t0 + 90_000).index).toBe(0);
    expect(timerPosition(segs, { startedAt: t0, pausedAt: t0 + 10_000 }, t0 + 500_000).elapsed).toBe(10);
  });
  it('upcoming transitions are absolute times after now, ending with "end"', () => {
    const tr = upcomingTransitions(segs, { startedAt: t0 }, t0 + 90_000);
    expect(tr.map((x) => x.kind)).toEqual(['walk', 'run', 'cooldown', 'end']);
    expect(tr[0].at).toBe(t0 + 120_000);
    expect(transitionText(tr[1])).toEqual({ title: 'רוץ! 1:00', body: 'סבב 2 מתוך 2' });
    expect(transitionText(tr[3]).title).toBe('סיימת! כל הכבוד');
  });
  it('no transitions while paused; paused time shifts them', () => {
    expect(upcomingTransitions(segs, { startedAt: t0, pausedAt: t0 + 10_000 }, t0 + 20_000)).toEqual([]);
    expect(upcomingTransitions(segs, { startedAt: t0, pausedTotal: 30_000 }, t0)[0].at).toBe(t0 + 90_000);
  });
  it('stops at an open-ended segment until it is finished', () => {
    const race = buildSegments({ type: 'race', distanceKm: 5 }, 1, 1);
    expect(upcomingTransitions(race, { startedAt: t0 }, t0).map((x) => x.kind)).toEqual(['run']);
    expect(upcomingTransitions(race, { startedAt: t0, openRunSec: 1800 }, t0).map((x) => x.kind)).toEqual(['run', 'cooldown', 'end']);
  });
  it('open-ended run waits for openRunSec', () => {
    const race = buildSegments({ type: 'race', distanceKm: 5 }, 1, 1);
    expect(timerPosition(race, { startedAt: t0 }, t0 + 5_000_000).index).toBe(1);
    expect(timerPosition(race, { startedAt: t0, openRunSec: 1800 }, t0 + 1_870_000).index).toBe(2);
  });
});
