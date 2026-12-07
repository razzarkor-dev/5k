// Exercise demo timing and sprite lookup.

export const DEFAULT_PHASE_MS = 1200; // default: 1.2 s on each frame

/**
 * Tempo from an exercise note/name such as "קצב 3-1-1" or "(3-0-3)":
 * [down, hold, up] seconds. Frame a is shown while moving to b (down);
 * frame b is shown for the hold plus the return (hold + up), then back to a.
 * Without a tempo: 1.2 s per frame.
 */
export function parseTempo(...texts) {
  for (const t of texts) {
    const m = String(t || '').match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/);
    if (m) {
      const [down, hold, up] = m.slice(1).map(Number);
      if (down + hold + up > 0) {
        return { aMs: Math.max(down, 0.3) * 1000, bMs: Math.max(hold + up, 0.3) * 1000, label: `${down}-${hold}-${up}` };
      }
    }
  }
  return { aMs: DEFAULT_PHASE_MS, bMs: DEFAULT_PHASE_MS, label: null };
}

// Exercises that have their own frames (public/sprites/<id>-a.webp / -b.webp).
export const SPRITE_IDS = [
  'goblet_box_squat', 'bench', 'db_row', 'rdl',
  'deadlift', 'db_ohp', 'pullup', 'hip_thrust',
  'lateral_raise', 'plank', 'wallsit', 'leg_ext_iso',
  'farmer_walk', 'side_plank', 'leg_press', 'incline_db',
  'pulldown', 'back_ext', 'calf_raise', 'arms',
];
// Variants that reuse another exercise's frames.
export const SPRITE_ALIAS = { box_squat: 'goblet_box_squat', wallsit_c: 'wallsit', leg_ext_slow: 'leg_ext_iso' };

/** Sprite id for an exercise, or null when there is none (the mascot is shown instead). */
export function spriteFor(exerciseId) {
  const id = SPRITE_ALIAS[exerciseId] || exerciseId;
  return SPRITE_IDS.includes(id) ? id : null;
}
