import { describe, it, expect } from 'vitest';
import { EXERCISES, STATES } from './poses/index.js';
import { resolvePose, solveSkeleton, LEG, ARM, ANKLE_UP } from './geometry.js';
import { sampleExercise, tempoFrom, cycleLength } from './timeline.js';
import { exerciseIndex } from '../plan/index.js';
import { parseTempo } from '../logic/tempo.js';

const SAMPLES = 60;
const names = exerciseIndex();
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const finite = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? 'NaN!' : v)).includes('NaN!') === false;

function checkPose(spec, def, label) {
  const r = resolvePose(spec, { t: 0, br: 0 });
  const sk = solveSkeleton(r);
  expect(finite(r) && finite(sk.legs) && finite(sk.arms), `${label}: NaN`).toBe(true);
  for (const L of sk.legs) {
    expect(Math.abs(dist(L.root, L.joint) - LEG[0]), `${label}: thigh length`).toBeLessThan(0.5);
    expect(Math.abs(dist(L.joint, L.end) - LEG[1]), `${label}: shin length`).toBeLessThan(0.5);
  }
  for (const A of sk.arms) {
    expect(Math.abs(dist(A.root, A.joint) - ARM[0]), `${label}: upper arm length`).toBeLessThan(0.5);
    expect(Math.abs(dist(A.joint, A.end) - ARM[1]), `${label}: forearm length`).toBeLessThan(0.5);
  }
  if (def.standing !== false) {
    sk.legs.forEach((L, i) => {
      expect(Math.abs(L.end[1] + ANKLE_UP), `${label}: foot ${i} on the floor`).toBeLessThanOrEqual(1);
      expect(dist(L.end, L.target), `${label}: foot ${i} reaches its spot`).toBeLessThan(1);
    });
  }
  if (def.holds) {
    sk.arms.forEach((A, i) => {
      if (Array.isArray(def.holds) && !def.holds.includes(i)) return;
      expect(dist(A.end, A.target), `${label}: hand ${i} on the equipment`).toBeLessThan(1);
    });
  }
}

describe('exercise poses', () => {
  for (const [id, def] of Object.entries(EXERCISES)) {
    const ex = names[id] || names[def.aliasOf] || {};
    const tempos = [tempoFrom(parseTempo(ex.note, ex.name)), tempoFrom(null)];
    it(`${id}: 60 moments per cycle are valid`, () => {
      for (const tp of tempos) {
        const len = cycleLength(tp);
        for (let i = 0; i < SAMPLES; i++) {
          const t = (i / SAMPLES) * len;
          checkPose(sampleExercise(def, t, { tempo: tp }), def, `${id} t=${t.toFixed(2)}`);
          if (def.timed) checkPose(sampleExercise(def, t, { timed: true, progress: i / (SAMPLES - 1) }), def, `${id} hold ${i}`);
        }
      }
    });
  }
});

describe('states', () => {
  for (const [id, def] of Object.entries(STATES)) {
    it(`${id}: 60 moments are valid`, () => {
      const len = def.cycle ?? 8;
      for (let i = 0; i < SAMPLES; i++) {
        const t = (i / SAMPLES) * len;
        checkPose(def.sample(t, { dt: len / SAMPLES }), def, `${id} t=${t.toFixed(2)}`);
      }
    });
  }
});
