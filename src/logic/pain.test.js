import { describe, it, expect } from 'vitest';
import { PAIN_LEVELS, nearestLevel, painColor } from './pain.js';

describe('pain levels', () => {
  it('has the five quick levels in order 0, 2, 5, 7, 10', () => {
    expect(PAIN_LEVELS.map((l) => l.v)).toEqual([0, 2, 5, 7, 10]);
  });
  it('maps exact values to the nearest quick level', () => {
    expect(nearestLevel(0)).toBe(0);
    expect(nearestLevel(1)).toBe(0); // tie → lower
    expect(nearestLevel(3)).toBe(2);
    expect(nearestLevel(4)).toBe(5);
    expect(nearestLevel(6)).toBe(5);
    expect(nearestLevel(8)).toBe(7);
    expect(nearestLevel(9)).toBe(10);
    expect(nearestLevel(null)).toBeNull();
  });
  it('colours follow the level', () => {
    expect(painColor(0)).toBe('#3DDC84');
    expect(painColor(10)).toBe('#FF4D6D');
    expect(painColor(undefined)).toBeNull();
  });
});
