import { describe, it, expect } from 'vitest';
import { menuIdFor, eatenTotals, shoppingWeekStart, groupBySection } from './nutrition.js';
import { getMenu } from '../plan/index.js';

describe('nutrition', () => {
  it('menu follows the rotation (Monday → 2)', () => {
    expect(menuIdFor('2026-12-07')).toBe('2');
    expect(menuIdFor('2026-12-06')).toBe('1'); // Sunday
  });
  it('a per-date override wins', () => {
    expect(menuIdFor('2026-12-07', { 'menuOverride:2026-12-07': '4' })).toBe('4');
    expect(menuIdFor('2026-12-08', { 'menuOverride:2026-12-07': '4' })).toBe('3');
  });
  it('eatenTotals sums checked meals', () => {
    const m = getMenu('1');
    expect(eatenTotals(m, [0, 1])).toEqual({ kcal: 740, protein: 68, fat: 17, carbs: 81 });
    expect(eatenTotals(m, [])).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 });
  });
});

describe('shopping', () => {
  it('week starts on the latest Friday', () => {
    expect(shoppingWeekStart('2026-12-11')).toBe('2026-12-11'); // Friday
    expect(shoppingWeekStart('2026-12-10')).toBe('2026-12-04'); // Thursday
    expect(shoppingWeekStart('2026-12-13')).toBe('2026-12-11'); // Sunday
  });
  it('groups items by section in plan order', () => {
    const g = groupBySection();
    expect(g[0].section).toBe('בשר ודגים');
    expect(g.reduce((a, s) => a + s.items.length, 0)).toBe(22);
  });
});
