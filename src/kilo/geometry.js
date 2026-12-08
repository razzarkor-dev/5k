// Kilo's body: shape, colours, proportions (copied from the approved prototype), attachment points,
// hand/foot presets, and the pure pose → skeleton solve used by the rig and the tests.
//
// Coordinates: prototype units, origin on the floor between the feet, y negative = up.
// (Prototype world → here: x - 200, y - 420.)
import { ik } from './ik.js';

export const C = {
  coral: '#FF7A45', coralL: '#FFA174', far: '#E5683A', ink: '#2B1A14', lime: '#C6FF3D', limeD: '#8FC21A',
  mouth: '#4A1712', tongue: '#FF6B81', cheek: '#FF5E7A', gray: '#4A4A55', grayL: '#6E6E7C', box: '#3A3A46',
  metal: '#7A7A88', sweat: '#7AD7FF', water: '#3DA9FF', shoe: '#FFFFFF', shoeFar: '#E4E4EA',
};

export const BODY_D = 'M-88 -40 C-96 -150 -62 -238 2 -238 C66 -238 98 -150 90 -40 C86 4 50 14 0 14 C-50 14 -84 4 -88 -40 Z';
export const LO = 12;            // outline thickness added to every limb (6 px each side)
export const LEG = [60, 60];     // thigh, shin
export const ARM = [46, 46];     // upper arm, forearm (to the hand centre)
export const LEG_W = 30, ARM_W = 24, HAND_R = 15;
export const ANKLE_UP = 16;      // ankle above the sole
export const STAND_HIP_Y = -124; // hip height standing straight
export const FACE_SHIFT = 18;    // side view: eyes/mouth move this far towards where Kilo looks
export const FAR_EYE = 0.85;     // side view: the far eye's size
export const CAMERA = { x: -235, y: -455, s: 470 }; // default square view box
export const SIDE_SHOULDER_X = 24;  // side view: the near shoulder sits this far towards the front of the body
export const SIDE_SHOULDER_Y = -86; // side view: shoulder height (below the mouth, so arms never cross the face)

const lerp = (a, b, k) => a + (b - a) * k;

/** Shoulder and hip attachment points (body-local) for a turn: 0 = front view, ±1 = side view facing right/left. */
export function attachments(turn = 0) {
  const a = Math.min(1, Math.abs(turn));
  const f = turn < 0 ? -1 : 1;
  const near = turn < 0 ? 0 : 1; // in side view the limb on the facing side is the near one
  const sh = [[-70, -112], [70, -112]];
  const hp = [[-40, -6], [40, -6]];
  const sideSh = [], sideHp = [];
  sideSh[near] = [f * SIDE_SHOULDER_X, SIDE_SHOULDER_Y]; sideSh[1 - near] = [f * (SIDE_SHOULDER_X - 14), SIDE_SHOULDER_Y - 5];
  sideHp[near] = [f * 8, -6]; sideHp[1 - near] = [-f * 4, -9];
  return {
    shoulders: sh.map((p, i) => [lerp(p[0], sideSh[i][0], a), lerp(p[1], sideSh[i][1], a)]),
    hips: hp.map((p, i) => [lerp(p[0], sideHp[i][0], a), lerp(p[1], sideHp[i][1], a)]),
    far: a >= 0.5 ? 1 - near : -1, // index of the far arm/leg, -1 in front view
  };
}

/** Body-local → floor coordinates for a resolved pose. */
export function makeW(r) {
  const rad = (r.rot * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
  return ([x, y]) => {
    const lx = x * r.sx, ly = y * r.sy;
    return [r.hip[0] + lx * c - ly * s, r.hip[1] + lx * s + ly * c];
  };
}

// ---- Hand presets: (i, s, ctx) → floor point. s = -1 left / +1 right. ----
export const HAND_PRESETS = {
  sides: (i, s, { sh, t = 0, br = 0 }) => [sh[i][0] + s * (20 + 2 * Math.sin(t * 1.1 + i)), sh[i][1] + 80 - br * 1.5],
  hang: (i, s, { sh, br = 0 }) => [sh[i][0] + s * 16, sh[i][1] + 84 + br * 1.5],
  up: (i, s, { sh }) => [sh[i][0] + s * 42, sh[i][1] - 74],
  crouch: (i, s, { sh }) => [sh[i][0] + s * 40, sh[i][1] + 50],
  // Goblet (fixed vs. the prototype): hands under the dumbbell, close to the chest, ~70 above the hip.
  goblet: (i, s, { W }) => W([s * 17, -70]),
  overhead: (i, s, { sh }) => [sh[i][0] + s * 8, sh[i][1] - 90],
  rack: (i, s, { sh }) => [sh[i][0] + s * 12, sh[i][1] - 18],
  flex: (i, s, { sh }) => [sh[i][0] + s * 38, sh[i][1] - 52],
  hips: (i, s, { W }) => W([s * 84, -40]),
};
// ---- Foot presets: sole points on the floor ----
export const FOOT_PRESETS = {
  stance: (i, s) => [s * 44, 0],
  wide: (i, s) => [s * 64, 0],
  together: (i, s) => [s * 30, 0],
  side: (i, s, { f }) => [(i === (f < 0 ? 0 : 1) ? 1 : -1) * f * 8, 0], // side view: near foot a bit forward
};

/**
 * Resolve one limb target. Forms: preset name · [x, y] floor point · { b: [x, y] } body-local ·
 * { sh: [dx, dy] } from the own shoulder · { mix: [a, b, k] } blend of two targets.
 */
export function resolveTarget(v, i, presets, ctx) {
  const s = i === 0 ? -1 : 1;
  if (v == null) return null;
  if (typeof v === 'string') return (presets[v] || presets.sides || presets.stance)(i, s, ctx);
  if (Array.isArray(v) && typeof v[0] === 'number') return v;
  if (Array.isArray(v)) return resolveTarget(v[i], i, presets, ctx);
  if (v.mix) {
    const a = resolveTarget(v.mix[0], i, presets, ctx), b = resolveTarget(v.mix[1], i, presets, ctx);
    return [lerp(a[0], b[0], v.mix[2]), lerp(a[1], b[1], v.mix[2])];
  }
  if (v.b) return ctx.W(v.b);
  if (v.sh) return [ctx.sh[i][0] + v.sh[0], ctx.sh[i][1] + v.sh[1]];
  return null;
}

const NEUTRAL_FACE = { effort: 0, smile: 1, oh: 0, lidBase: 0, browT: 0, tired: 0, wink: 0, sleep: 0, lookX: null, lookY: 0 };

/**
 * Spec pose (presets, partial) → resolved pose (numbers only, mixable).
 * spec: { turn, hip:[x,y], torso (deg, + = lean towards facing), sx, sy, jy, hands, feet, footRot,
 *         bendArms, bendLegs, face:{…}, props:{…}, fx:{…} }
 */
export function resolvePose(spec, extra = {}) {
  const turn = spec.turn ?? 0;
  const f = turn < 0 ? -1 : 1;
  const jy = spec.jy ?? 0;
  const r = {
    turn,
    hip: [spec.hip?.[0] ?? 0, (spec.hip?.[1] ?? STAND_HIP_Y) + jy],
    rot: (spec.torso ?? 0) * f,
    sx: spec.sx ?? 1, sy: spec.sy ?? 1,
  };
  const W = makeW(r);
  const att = attachments(turn);
  const sh = att.shoulders.map(W);
  const ctx = { W, sh, f, t: extra.t ?? 0, br: extra.br ?? 0 };
  const side = Math.abs(turn) >= 0.5;
  r.hands = [0, 1].map((i) => resolveTarget(spec.hands ?? 'sides', i, HAND_PRESETS, ctx));
  r.feet = [0, 1].map((i) => {
    const p = resolveTarget(spec.feet ?? (side ? 'side' : 'stance'), i, FOOT_PRESETS, ctx);
    return [p[0], p[1] + jy];
  });
  r.footRot = Array.isArray(spec.footRot) ? spec.footRot : [spec.footRot ?? 0, spec.footRot ?? 0];
  const defArm = (i) => (side ? [-f, 0.2] : [i === 0 ? -1 : 1, 0]);
  const defLeg = (i) => (side ? [f, 0] : [i === 0 ? -1 : 1, 0]);
  const bend = (v, def) => [0, 1].map((i) => (v == null ? def(i) : typeof v[0] === 'number' ? v : v[i]));
  r.bendArms = bend(spec.bendArms, defArm);
  r.bendLegs = bend(spec.bendLegs, defLeg);
  r.face = { ...NEUTRAL_FACE, ...(spec.face || {}) };
  r.props = { ...(spec.props || {}) };
  r.fx = { ...(spec.fx || {}) };
  return r;
}

/** Linear blend of two resolved poses (transitions). Non-numeric fields switch at the middle. */
export function mixPoses(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const L = (x, y) => (typeof x === 'number' && typeof y === 'number' ? lerp(x, y, k) : k < 0.5 ? x : y);
  const P = (p, q) => [L(p[0], q[0]), L(p[1], q[1])];
  const obj = (x = {}, y = {}) => {
    const o = {};
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const xv = x[key] ?? (typeof y[key] === 'number' ? 0 : y[key]);
      const yv = y[key] ?? (typeof x[key] === 'number' ? 0 : x[key]);
      o[key] = L(xv, yv);
    }
    return o;
  };
  return {
    turn: L(a.turn, b.turn), hip: P(a.hip, b.hip), rot: L(a.rot, b.rot), sx: L(a.sx, b.sx), sy: L(a.sy, b.sy),
    hands: [P(a.hands[0], b.hands[0]), P(a.hands[1], b.hands[1])],
    feet: [P(a.feet[0], b.feet[0]), P(a.feet[1], b.feet[1])],
    footRot: [L(a.footRot[0], b.footRot[0]), L(a.footRot[1], b.footRot[1])],
    bendArms: [P(a.bendArms[0], b.bendArms[0]), P(a.bendArms[1], b.bendArms[1])],
    bendLegs: [P(a.bendLegs[0], b.bendLegs[0]), P(a.bendLegs[1], b.bendLegs[1])],
    face: obj(a.face, b.face), props: obj(a.props, b.props), fx: k < 0.5 ? a.fx : b.fx,
  };
}

/** Joints for a resolved pose: legs [{ root, joint, end }], arms [{ root, joint, end }], far index. */
export function solveSkeleton(r) {
  const W = makeW(r);
  const att = attachments(r.turn);
  const legs = [0, 1].map((i) => {
    const root = W(att.hips[i]);
    const fr = ((r.footRot[i] || 0) * Math.PI) / 180;
    const ankle = [r.feet[i][0] + Math.sin(fr) * ANKLE_UP, r.feet[i][1] - Math.cos(fr) * ANKLE_UP];
    const s = ik(root[0], root[1], ankle[0], ankle[1], LEG[0], LEG[1], r.bendLegs[i][0], r.bendLegs[i][1]);
    return { root, joint: s.j, end: s.e, target: ankle };
  });
  const arms = [0, 1].map((i) => {
    const root = W(att.shoulders[i]);
    const s = ik(root[0], root[1], r.hands[i][0], r.hands[i][1], ARM[0], ARM[1], r.bendArms[i][0], r.bendArms[i][1]);
    return { root, joint: s.j, end: s.e, target: r.hands[i] };
  });
  return { legs, arms, far: att.far, W };
}
