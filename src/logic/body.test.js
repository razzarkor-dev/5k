import { describe, it, expect } from 'vitest';
import { weeklyAvgWeight, weightTrendAlert } from './body.js';

// Week 1 = 30.11–6.12.2026, week 2 = 7–13.12, week 3 = 14–20.12, week 4 = 21–27.12
const e = (date, weightKg, waistCm) => ({ date, weightKg, waistCm });

describe('weeklyAvgWeight', () => {
  it('averages weigh-ins per plan week', () => {
    const r = weeklyAvgWeight([e('2026-12-02', 90), e('2026-12-04', 91), e('2026-12-06', 89), e('2026-12-09', 88)]);
    expect(r).toEqual([{ week: 1, avg: 90, count: 3 }, { week: 2, avg: 88, count: 1 }]);
  });
  it('ignores entries without weight and before the start', () => {
    expect(weeklyAvgWeight([e('2026-11-27', 95), { date: '2026-12-02', kneePainMorning: 2 }])).toEqual([]);
  });
});

describe('weightTrendAlert', () => {
  it('slow loss for 2 weeks, waist unchanged → −150 kcal', () => {
    const a = weightTrendAlert([e('2026-12-02', 90, 95), e('2026-12-09', 89.9, 95), e('2026-12-16', 89.8, 95)]);
    expect(a).toMatchObject({ id: 'weight-low-w3' });
  });
  it('slow loss but waist shrinking → no alert', () => {
    expect(weightTrendAlert([e('2026-12-02', 90, 96), e('2026-12-09', 89.9, 95), e('2026-12-16', 89.8, 94)])).toBeNull();
  });
  it('fast loss for 2 weeks → +150 kcal', () => {
    expect(weightTrendAlert([e('2026-12-02', 90), e('2026-12-09', 89), e('2026-12-16', 88)])).toMatchObject({ id: 'weight-high-w3' });
  });
  it('only one slow week → no alert', () => {
    expect(weightTrendAlert([e('2026-12-02', 90), e('2026-12-09', 89.5), e('2026-12-16', 89.4)])).toBeNull();
  });
  it('healthy loss → no alert', () => {
    expect(weightTrendAlert([e('2026-12-02', 90), e('2026-12-09', 89.5), e('2026-12-16', 89)])).toBeNull();
  });
  it('requires consecutive weeks', () => {
    expect(weightTrendAlert([e('2026-12-02', 90), e('2026-12-09', 89.9), e('2026-12-23', 89.8)])).toBeNull();
  });
  it('ignores the current, incomplete week', () => {
    expect(weightTrendAlert([e('2026-12-02', 90), e('2026-12-09', 89.9), e('2026-12-16', 89.8)], 3)).toBeNull();
  });
});
