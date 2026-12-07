// Knee-pain levels for the quick picker. Values are stored as plain 0–10 numbers.

// The five quick levels, right → left in RTL (first = rightmost).
export const PAIN_LEVELS = [
  { v: 0, color: '#3DDC84' },
  { v: 2, color: '#A6E23D' },
  { v: 5, color: '#FFC83D' },
  { v: 7, color: '#FF8A3D' },
  { v: 10, color: '#FF4D6D' },
];

/** Quick level closest to an exact value (ties go to the lower level). */
export function nearestLevel(v) {
  if (v == null || Number.isNaN(Number(v))) return null;
  return PAIN_LEVELS.reduce((best, l) => (Math.abs(l.v - v) < Math.abs(best.v - v) ? l : best)).v;
}

/** Colour for any 0–10 value (colour of its nearest quick level). */
export const painColor = (v) => PAIN_LEVELS.find((l) => l.v === nearestLevel(v))?.color ?? null;
