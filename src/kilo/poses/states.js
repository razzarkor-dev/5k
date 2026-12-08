// Kilo's states outside exercises. Each: { id, label, breath, props, staticT, sample(t, ctx) → spec pose }.
// ctx = { dt } (dt is used to fire one-off events such as the confetti burst).
import { BREATH } from '../layers.js';
import { eio, eout, lerp } from '../timeline.js';

const STAND = -124;

// ---- idle: as "מנוחה" in the prototype: weight shifts, breathing, arms hang loose ----
const idle = {
  id: 'idle', label: 'מנוחה', breath: BREATH.idle, staticT: 0,
  sample: (t) => ({ hip: [3.5 * Math.sin(t * 0.55), STAND + 1.5 * Math.sin(t * 1.1)], hands: 'sides', feet: 'stance' }),
};

// ---- celebrate: prototype jump × 3 with confetti, then a short idle with arms up, loop ----
export const CELEBRATE = { jump: 1.6, jumps: 3, pause: 2.4 };
const celebrate = {
  id: 'celebrate', label: 'חגיגה', breath: { p: 3.4, a: 0.3 }, staticT: 1.3, standing: false, cycle: 7.2,
  sample(t, { dt = 0 } = {}) {
    const loop = CELEBRATE.jump * CELEBRATE.jumps + CELEBRATE.pause;
    const tl = t % loop;
    const s = { hip: [0, STAND], sx: 1, sy: 1, jy: 0, hands: 'up', feet: 'stance', face: { smile: 1, browT: -0.6 }, fx: {} };
    if (tl >= CELEBRATE.jump * CELEBRATE.jumps) {
      // pause: arms come down slowly, a happy sway
      const k = Math.min(1, (tl - CELEBRATE.jump * CELEBRATE.jumps) / 0.5);
      s.hip = [3 * Math.sin(t * 2), STAND];
      s.hands = { mix: ['up', 'sides', eio(k)] };
      return s;
    }
    const c = tl % CELEBRATE.jump;
    if (c < 0.25) {
      const k = eio(c / 0.25);
      s.hip = [0, STAND + 18 * k]; s.sy = 1 - 0.1 * k; s.sx = 1 + 0.1 * k; s.hands = { mix: ['up', 'crouch', k] };
    } else if (c < 0.6) {
      const k = eout((c - 0.25) / 0.35);
      s.jy = -80 * k; s.hip = [0, STAND - 6 * k];
      s.sy = lerp(0.9, 1.08, Math.min(1, k * 2)) - (k > 0.5 ? (k - 0.5) * 0.12 : 0);
      s.sx = lerp(1.1, 0.94, Math.min(1, k * 2));
      s.hands = { mix: ['crouch', 'up', Math.min(1, k * 2.5)] };
      if (c - dt < 0.25) s.fx.burst = true;
    } else if (c < 0.95) {
      const k = (c - 0.6) / 0.35;
      s.jy = -80 * (1 - k * k); s.sy = 1.02; s.sx = 0.99;
    } else if (c < 1.15) {
      const k = Math.sin(((c - 0.95) / 0.2) * Math.PI);
      s.hip = [0, STAND + 14 * k]; s.sy = 1 - 0.09 * k; s.sx = 1 + 0.09 * k; s.hands = { mix: ['up', 'crouch', k] };
    }
    return s;
  },
};

// ---- tired: as in the prototype — panting, heavy lids, sweat, mouth open ----
const tired = {
  id: 'tired', label: 'עייף', breath: BREATH.tired, staticT: 0,
  sample: (t) => ({
    hip: [2 * Math.sin(t * 0.8), STAND + 6], hands: 'hang', feet: 'stance',
    face: { tired: 1, lidBase: 0.42, smile: 0, oh: 1, browT: 0.8 },
    fx: { sweat: 0.85 },
  }),
};

export const STATES = { idle, celebrate, tired };
