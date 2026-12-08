import { describe, it, expect } from 'vitest';
import { holdPosition, holdEndAt, pauseHold, resumeHold, clampHold } from './hold.js';

const T0 = 1_000_000;
const s = { prepAt: T0, seconds: 45, pausedAt: null, pausedTotal: 0 };

describe('holdPosition', () => {
  it('counts 3-2-1 before the hold', () => {
    expect(holdPosition(s, T0)).toMatchObject({ phase: 'prep', prepLeft: 3 });
    expect(holdPosition(s, T0 + 1500)).toMatchObject({ phase: 'prep', prepLeft: 2 });
    expect(holdPosition(s, T0 + 2999)).toMatchObject({ phase: 'prep', prepLeft: 1 });
  });
  it('counts down from the set time after the prep', () => {
    expect(holdPosition(s, T0 + 3000)).toMatchObject({ phase: 'hold', elapsed: 0, remaining: 45 });
    expect(holdPosition(s, T0 + 13000)).toMatchObject({ phase: 'hold', elapsed: 10, remaining: 35 });
  });
  it('is done at the end (also long after, e.g. after a screen lock)', () => {
    expect(holdPosition(s, T0 + 48000)).toMatchObject({ phase: 'done', elapsed: 45, remaining: 0 });
    expect(holdPosition(s, T0 + 600000).phase).toBe('done');
    expect(holdEndAt(s)).toBe(T0 + 48000);
  });
  it('pause freezes the clock and resume shifts the end', () => {
    const p = pauseHold(s, T0 + 13000);
    expect(holdPosition(p, T0 + 60000)).toMatchObject({ phase: 'hold', elapsed: 10 });
    expect(holdEndAt(p)).toBeNull();
    const r = resumeHold(p, T0 + 20000);
    expect(holdPosition(r, T0 + 20000).elapsed).toBe(10);
    expect(holdEndAt(r)).toBe(T0 + 55000);
  });
  it('clampHold keeps at least 5 s', () => {
    expect(clampHold(2)).toBe(5);
    expect(clampHold(50)).toBe(50);
  });
});
