import { describe, it, expect } from 'vitest';
import { ik } from './ik.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('ik', () => {
  it('keeps both segment lengths and reaches a target in range', () => {
    for (const [bx, by] of [[10, 100], [60, 60], [-40, 90], [0, 30], [80, -20]]) {
      const r = ik(0, 0, bx, by, 60, 60, 1, 0);
      expect(dist([0, 0], r.j)).toBeCloseTo(60, 6);
      expect(dist(r.j, r.e)).toBeCloseTo(60, 6);
      expect(dist(r.e, [bx, by])).toBeLessThan(0.01);
    }
  });
  it('a target out of reach: the limb straightens towards it, lengths unchanged, no NaN', () => {
    const r = ik(0, 0, 0, 500, 60, 60, 1, 0);
    expect(Number.isFinite(r.j[0]) && Number.isFinite(r.e[1])).toBe(true);
    expect(dist([0, 0], r.j)).toBeCloseTo(60, 6);
    expect(dist(r.j, r.e)).toBeCloseTo(60, 6);
    expect(r.e[1]).toBeGreaterThan(119);
    expect(Math.abs(r.e[0])).toBeLessThan(12);
  });
  it('a target on the root itself does not break', () => {
    const r = ik(5, 5, 5, 5, 46, 46, 1, 0);
    expect(Number.isFinite(r.j[0]) && Number.isFinite(r.e[0])).toBe(true);
    expect(dist(r.j, r.e)).toBeCloseTo(46, 6);
  });
  it('bends towards the preferred side', () => {
    // leg pointing down: knee forward (+x) or backward (−x) as asked
    expect(ik(0, 0, 0, 100, 60, 60, 1, 0).j[0]).toBeGreaterThan(0);
    expect(ik(0, 0, 0, 100, 60, 60, -1, 0).j[0]).toBeLessThan(0);
    // arm pointing sideways: elbow up or down as asked
    expect(ik(0, 0, 80, 0, 46, 46, 0, -1).j[1]).toBeLessThan(0);
    expect(ik(0, 0, 80, 0, 46, 46, 0, 1).j[1]).toBeGreaterThan(0);
  });
});
