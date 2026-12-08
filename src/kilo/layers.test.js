import { describe, it, expect } from 'vitest';
import { blinker, looker, rng, faceShapes } from './layers.js';

describe('layers', () => {
  it('same seed → same blink sequence; another seed differs', () => {
    const a = blinker(42).times(60), b = blinker(42).times(60), c = blinker(43).times(60);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a[0]).toBeCloseTo(1.5, 6); // first blink as in the prototype
    for (let i = 1; i < a.length; i++) expect(a[i] - a[i - 1]).toBeGreaterThanOrEqual(1.8 + 0.16);
  });
  it('lid is closed mid-blink and open between blinks, deterministic in time', () => {
    const bl = blinker(5);
    const first = bl.times(3)[0];
    expect(bl.lid(first + 0.08)).toBeGreaterThan(0.9);
    expect(bl.lid(first + 1)).toBe(0);
    expect(blinker(5).lid(first + 0.08)).toBe(bl.lid(first + 0.08));
  });
  it('look is deterministic and small', () => {
    const l1 = looker(9), l2 = looker(9);
    for (const t of [0, 1, 2.3, 5, 12.7]) {
      expect(l1(t)).toEqual(l2(t));
      expect(Math.abs(l1(t)[0])).toBeLessThanOrEqual(5);
    }
  });
  it('rng is in [0,1)', () => {
    const r = rng(3);
    for (let i = 0; i < 100; i++) { const v = r(); expect(v >= 0 && v < 1).toBe(true); }
  });
  it('effort face: teeth show and the smile goes at full effort', () => {
    const base = { effort: 0, smile: 1, oh: 0, browT: 0, tired: 0, sleep: 0 };
    expect(faceShapes(base).grit).toBe(0);
    const f = faceShapes({ ...base, effort: 1 });
    expect(f.grit).toBe(1);
    expect(f.smile).toBe(0);
  });
});
