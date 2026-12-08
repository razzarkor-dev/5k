// Two-segment IK, from the approved prototype (docs/kilo-reference.html).
// One change: the bend side is chosen by a preferred direction (prefX, prefY) instead of "smaller/greater x",
// so knees and elbows bend correctly in side view and lying down too. pref = (side, 0) is the prototype exactly.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * From root (ax, ay) towards target (bx, by) with segment lengths l1, l2.
 * Returns { j: joint [x, y], e: end [x, y] }. A target out of reach is approached as far as the limb goes
 * (the limb straightens, never stretches); lengths always stay l1 and l2.
 */
export function ik(ax, ay, bx, by, l1, l2, prefX = 1, prefY = 0) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  d = clamp(d, Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.5);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const base = Math.atan2(uy, ux);
  const j1 = [ax + l1 * Math.cos(base + a), ay + l1 * Math.sin(base + a)];
  const j2 = [ax + l1 * Math.cos(base - a), ay + l1 * Math.sin(base - a)];
  const score = (j) => (j[0] - ax) * prefX + (j[1] - ay) * prefY;
  const j = score(j1) >= score(j2) ? j1 : j2;
  const e = [ax + ux * d, ay + uy * d];
  // Exact segment lengths: place the end from the joint (keeps |e-j| = l2 to float precision).
  const ex = e[0] - j[0], ey = e[1] - j[1], el = Math.hypot(ex, ey) || 1;
  return { j, e: [j[0] + (ex / el) * l2, j[1] + (ey / el) * l2] };
}
