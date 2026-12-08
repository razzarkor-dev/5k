// "Life" layers on top of any pose: breathing, blinking, looking around, the sweatband tails' spring,
// and the effort face. Pure functions of time + a seeded RNG (same seed → same blinks), timings from the prototype.

/** Small fast seeded RNG (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BLINK = { first: 1.5, dur: 0.16, gapMin: 1.8, gapRand: 3.2, doubleChance: 0.25 };
export const LOOK = { first: 2, gapMin: 2, gapRand: 3.5, rangeX: 10, rangeY: 4, ease: 0.45 };
export const BREATH = { idle: { p: 3.4, a: 1 }, work: { p: 2.4, a: 1.3 }, tired: { p: 1.25, a: 2.6 }, sleep: { p: 4.6, a: 1.4 } };
export const BREATH_SY = 0.022, BREATH_SX = 0.01; // body scale per breath unit

/** Blink schedule for a seed: lid(t) → 0 (open) … 1 (closed); times(until) lists blink starts (for tests). */
export function blinker(seed = 7) {
  const r = rng(seed);
  const ev = [];
  let next = BLINK.first;
  const fill = (t) => {
    while (next <= t + 10) {
      const double = r() < BLINK.doubleChance;
      ev.push({ at: next, double });
      next = next + (double ? BLINK.dur * 2.2 : BLINK.dur) + BLINK.gapMin + r() * BLINK.gapRand;
    }
  };
  const lid = (t) => {
    fill(t);
    const d = BLINK.dur;
    for (let i = ev.length - 1; i >= 0; i--) {
      const e = ev[i];
      if (e.at > t) continue;
      const k = t - e.at;
      if (k < d) return Math.sin((k / d) * Math.PI);
      if (e.double && k >= d * 1.2 && k < d * 2.2) return Math.sin(((k - d * 1.2) / d) * Math.PI);
      return 0;
    }
    return 0;
  };
  const times = (until) => { fill(until); return ev.filter((e) => e.at <= until).map((e) => +e.at.toFixed(4)); };
  return { lid, times };
}

/** Where the eyes look: new random target every 2–5.5 s, eased in. look(t) → [x, y]. */
export function looker(seed = 11) {
  const r = rng(seed);
  const ev = [{ at: 0, x: 0, y: 0 }];
  let next = LOOK.first;
  const fill = (t) => {
    while (next <= t + 10) {
      ev.push({ at: next, x: (r() - 0.5) * LOOK.rangeX, y: (r() - 0.5) * LOOK.rangeY });
      next += LOOK.gapMin + r() * LOOK.gapRand;
    }
  };
  return (t) => {
    fill(t);
    let i = ev.length - 1;
    while (i > 0 && ev[i].at > t) i--;
    const cur = ev[i], prev = ev[Math.max(0, i - 1)];
    const k = Math.min(1, (t - cur.at) / LOOK.ease);
    const e = 1 - Math.pow(1 - k, 3);
    return [prev.x + (cur.x - prev.x) * e, prev.y + (cur.y - prev.y) * e];
  };
}

/** Breathing value (−a … a) from an accumulated phase (radians), so period changes never jump. */
export const breathValue = (phase, a) => Math.sin(phase) * a;

/** Sweatband tails: damped spring driven by the body's vertical speed (prototype constants). */
export function tailStep(s, vy, dt) {
  s.v += (-60 * s.a - 7 * s.v + -vy * 0.08) * dt;
  s.a += s.v * dt;
  return s;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Face shapes from the face intent (prototype formulas): brows, gritted teeth, smile, "oh" mouth, cheeks. */
export function faceShapes(face, breath = 0) {
  const grit = clamp01(face.effort * 1.4 - 0.3);
  const browInner = -176 + face.effort * 7 + face.browT * -4;
  const browOuter = -180 - face.effort * 2 + face.browT * 6;
  const ohOpen = face.oh * (0.55 + 0.45 * Math.max(0, breath / 2.6));
  return {
    grit,
    browInner, browOuter,
    smile: clamp01(face.smile * (1 - grit) * (1 - face.oh) * (1 - face.sleep)),
    oh: clamp01(face.oh * (1 - face.sleep)),
    ohRy: 4 + 10 * ohOpen, ohRx: 9 + 2 * ohOpen,
    sleepMouth: clamp01(face.sleep),
    cheek: 0.3 + 0.35 * face.effort + 0.15 * face.tired,
  };
}
