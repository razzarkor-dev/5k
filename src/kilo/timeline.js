// Tempo (e.g. "3-1-1") + key poses → the pose at any moment, with easing.
// Exercise cycle: ecc (to the bottom key) → hold → con (back) → rest.

export const lerp = (a, b, k) => a + (b - a) * k;
export const eio = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); // ease in-out (cubic)
export const eout = (k) => 1 - Math.pow(1 - k, 3);
export const ein = (k) => k * k * k;

export const DEFAULT_TEMPO = { ecc: 1.2, hold: 0, con: 1.2, rest: 0.4 };
export const TEMPO_REST = 0.8;        // rest at the top when the plan gives a tempo
export const HOLD_TREMBLE = { amp: 0.7, hz: 55 / (2 * Math.PI) }; // hip tremble at full effort (prototype: 0.7 · sin(55 t))
export const TIMED_EFFORT = [0.3, 1]; // timed sets: effort from the start to the end of the set
export const TIMED_SWEAT_FROM = 0.4;  // timed sets: sweat starts at 40% of the set

/** Tempo from text ("קצב 3-1-1") or from parseTempo()'s result. */
export function tempoFrom(src) {
  if (src && typeof src === 'object' && src.ecc != null) return src;
  const m = String(src?.label ?? src ?? '').match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (!m) return DEFAULT_TEMPO;
  const [ecc, hold, con] = m.slice(1).map(Number);
  return { ecc: Math.max(ecc, 0.3), hold, con: Math.max(con, 0.3), rest: TEMPO_REST };
}

export const cycleLength = (tp) => tp.ecc + tp.hold + tp.con + tp.rest;

/** Phase at time t: { phase: 'ecc'|'hold'|'con'|'rest', k: 0..1, rep }. */
export function phaseAt(t, tp) {
  const cyc = cycleLength(tp);
  const rep = Math.floor(t / cyc);
  let c = t - rep * cyc;
  if (c < tp.ecc) return { phase: 'ecc', k: c / tp.ecc, rep };
  c -= tp.ecc;
  if (c < tp.hold) return { phase: 'hold', k: tp.hold ? c / tp.hold : 1, rep };
  c -= tp.hold;
  if (c < tp.con) return { phase: 'con', k: c / tp.con, rep };
  c -= tp.con;
  return { phase: 'rest', k: tp.rest ? c / tp.rest : 1, rep };
}

const isPoint = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === 'number';
const isTarget = (v) => typeof v === 'string' || isPoint(v) || (v && !Array.isArray(v) && typeof v === 'object');
const pair = (v) => (v == null ? [null, null] : isTarget(v) ? [v, v] : v);

function lerpTarget(a, b, k) {
  if (a == null) return b;
  if (b == null) return a;
  if (a === b) return a;
  if (isPoint(a) && isPoint(b)) return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  if (a.b && b.b) return { b: [lerp(a.b[0], b.b[0], k), lerp(a.b[1], b.b[1], k)] };
  if (a.sh && b.sh) return { sh: [lerp(a.sh[0], b.sh[0], k), lerp(a.sh[1], b.sh[1], k)] };
  return { mix: [a, b, k] };
}
function lerpPair(a, b, k) {
  const pa = pair(a), pb = pair(b);
  return [lerpTarget(pa[0], pb[0], k), lerpTarget(pa[1], pb[1], k)];
}
function lerpNum(a, b, k) {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k);
  return a ?? b;
}
function lerpObj(a = {}, b = {}, k) {
  const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = lerpNum(a[key], b[key], k);
  return o;
}
const lerpBend = (a, b, k) => (a && b ? lerpPair(a, b, k) : a ?? b);

/** Blend two spec poses (keys). */
export function lerpSpec(a, b, k) {
  return {
    ...a, ...b,
    turn: lerpNum(a.turn, b.turn, k),
    hip: a.hip && b.hip ? [lerp(a.hip[0], b.hip[0], k), lerp(a.hip[1], b.hip[1], k)] : a.hip ?? b.hip,
    torso: lerpNum(a.torso ?? 0, b.torso ?? 0, k),
    sx: lerpNum(a.sx ?? 1, b.sx ?? 1, k), sy: lerpNum(a.sy ?? 1, b.sy ?? 1, k),
    jy: lerpNum(a.jy ?? 0, b.jy ?? 0, k),
    hands: lerpPair(a.hands, b.hands, k),
    feet: lerpPair(a.feet, b.feet, k),
    footRot: lerpNum(a.footRot ?? 0, b.footRot ?? 0, k),
    bendArms: lerpBend(a.bendArms, b.bendArms, k),
    bendLegs: lerpBend(a.bendLegs, b.bendLegs, k),
    face: lerpObj(a.face, b.face, k),
    props: lerpObj(a.props, b.props, k),
  };
}

/** Base spec of an exercise (view, facing) merged with a key. */
export function keySpec(def, name) {
  const turn = def.view === 'side' ? (def.facing ?? 1) : 0;
  return { turn, ...(def.base || {}), ...def.keys[name] };
}

/**
 * Spec pose of an exercise at time t.
 * opts: { tempo, timed, progress (0..1, timed sets), playing }
 */
export function sampleExercise(def, t, opts = {}) {
  const timed = opts.timed ?? def.timed;
  if (def.sample) return def.sample(t, opts);

  if (timed) {
    const key = typeof def.path?.hold === 'string' ? def.path.hold : Object.keys(def.keys)[1] || Object.keys(def.keys)[0];
    const s = keySpec(def, key);
    const p = Math.max(0, Math.min(1, opts.progress ?? 0));
    const effort = lerp(TIMED_EFFORT[0], TIMED_EFFORT[1], p);
    const trem = HOLD_TREMBLE.amp * 1.4 * p * Math.sin(t * 55);
    const sq = def.squash?.[key];
    return {
      ...s,
      hip: [s.hip[0], s.hip[1] + trem],
      sx: sq ? sq[0] : s.sx, sy: sq ? sq[1] : s.sy,
      face: { ...(s.face || {}), effort, smile: 1 - effort },
      fx: { ...(s.fx || {}), sweat: p > TIMED_SWEAT_FROM ? (p - TIMED_SWEAT_FROM) * 2.2 : 0 },
      phase: 'hold',
    };
  }

  const tp = tempoFrom(opts.tempo);
  const { phase, k } = phaseAt(t, tp);
  const path = def.path;
  const ef = def.effort || { ecc: 0.45, hold: 1, con: 1, rest: 0 };
  let s, effort, from, to, kk;
  if (phase === 'ecc' || phase === 'con') {
    [from, to] = path[phase];
    kk = phase === 'ecc' ? eio(k) : eout(k);
    s = lerpSpec(keySpec(def, from), keySpec(def, to), kk);
    effort = phase === 'ecc' ? ef.ecc * (0.55 + 0.45 * kk) : lerp(ef.con, ef.con * 0.5, kk);
  } else {
    from = to = path[phase];
    kk = 1;
    s = keySpec(def, path[phase]);
    effort = ef[phase] ?? 0;
  }
  // Squash: per key, blended along the move; a small stretch on the way up (prototype).
  const sqA = def.squash?.[from] || [1, 1], sqB = def.squash?.[to] || [1, 1];
  let sx = lerp(sqA[0], sqB[0], kk) * (s.sx ?? 1), sy = lerp(sqA[1], sqB[1], kk) * (s.sy ?? 1);
  if (phase === 'con' && def.squash) { const st = Math.sin(k * Math.PI); sy *= 1 + 0.045 * st; sx *= 1 - 0.035 * st; }
  let hip = s.hip;
  if (phase === 'hold') hip = [hip[0], hip[1] + HOLD_TREMBLE.amp * effort * Math.sin(t * 55)];
  return { ...s, hip, sx, sy, face: { ...(s.face || {}), effort, smile: 1 - effort }, phase, phaseK: k };
}
