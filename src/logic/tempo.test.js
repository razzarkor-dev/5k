import { describe, it, expect } from 'vitest';
import { parseTempo, spriteFor, DEFAULT_PHASE_MS } from './tempo.js';
import { plan } from '../plan/index.js';

describe('parseTempo', () => {
  it('defaults to 1.2 s per frame', () => {
    expect(parseTempo('', undefined)).toMatchObject({ aMs: DEFAULT_PHASE_MS, bMs: DEFAULT_PHASE_MS, label: null });
  });
  it('3-1-1: 3 s to frame b, then hold 1 + return 1', () => {
    expect(parseTempo('קצב 3-1-1, ספסל בגובה הברך')).toEqual({ aMs: 3000, bMs: 2000, label: '3-1-1' });
  });
  it('reads the tempo from the name when the note has none', () => {
    expect(parseTempo('', 'פשיטת ברכיים איטית (3-0-3)')).toEqual({ aMs: 3000, bMs: 3000, label: '3-0-3' });
  });
});

describe('spriteFor', () => {
  it('every exercise in the plan has frames, directly or by alias', () => {
    const ids = Object.values(plan.workouts).flatMap((w) => w.exercises.map((e) => e.id));
    expect(ids).toHaveLength(21);
    for (const id of ids) expect(spriteFor(id), id).not.toBeNull();
  });
  it('swaps reuse frames', () => {
    expect(spriteFor('box_squat')).toBe('goblet_box_squat');
    expect(spriteFor('leg_ext_slow')).toBe('leg_ext_iso');
    expect(spriteFor('wallsit_c')).toBe('wallsit');
  });
  it('no frames → null (mascot fallback)', () => {
    expect(spriteFor('step_up')).toBeNull();
  });
});
