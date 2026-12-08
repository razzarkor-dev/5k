// KiloEngine: drives one rig. One shared requestAnimationFrame loop for all engines on the page,
// running only engines that are on screen (IntersectionObserver) while the page is visible.
import { KiloRig } from './rig.js';
import { resolvePose, mixPoses, CAMERA } from './geometry.js';
import { blinker, looker, rng, BREATH, BREATH_SX, BREATH_SY } from './layers.js';
import { sampleExercise, eio } from './timeline.js';
import { sourceFor } from './poses/index.js';

export const TRANSITION_SEC = 0.32;   // every state/exercise change blends over this (spec: 250–400 ms)
export const HAND_FOLLOW = 17.6;      // hand smoothing rate (prototype: k · 1.1 with k = 1 − e^(−16 dt))
export const MAX_DT = 0.05;
export const SLOW_FACTOR = 0.4;       // lab "slow motion"

let seedCounter = 1;

export class KiloEngine {
  constructor(svg, { seed } = {}) {
    this.rig = new KiloRig(svg);
    const s = seed ?? seedCounter++ * 977;
    this.blink = blinker(s);
    this.look = looker(s + 3);
    this.rand = rng(s + 5);
    this.t = 0; this.srcT = 0; this.breathPhase = 0;
    this.opts = { pose: 'idle', playing: true, slow: false };
    this.last = null; this.trans = null; this.hands = null;
    this.camera = { ...CAMERA };
    this.source = null;
    this.frameMs = 0;
  }

  /** Update what Kilo does. A change of pose/exercise starts a smooth transition. */
  set(opts) {
    const prev = this.opts;
    this.opts = { ...prev, ...opts };
    if (!this.source || opts.pose !== undefined && opts.pose !== prev.pose) this.switchTo(this.opts.pose);
    if (opts.skeleton !== undefined) this.rig.showSkeleton(!!opts.skeleton);
  }

  switchTo(name) {
    const src = sourceFor(name) || sourceFor('idle');
    if (this.last) this.trans = { from: this.last, t0: this.t, camFrom: { ...this.camera } };
    this.source = src;
    this.srcT = 0;
    this.rig.setProps(src.def.props || [], { fade: !!this.last });
    this.camTarget = { ...CAMERA, ...(src.def.camera || {}) };
    if (!this.trans) { this.camera = { ...this.camTarget }; this.rig.setCamera(this.camera); }
  }

  breath() {
    const d = this.source?.def;
    if (d?.breath) return d.breath;
    return this.source?.kind === 'exercise' ? BREATH.work : BREATH.idle;
  }

  /** Spec pose of the current source at its own time. */
  sample(dt) {
    const { def, kind } = this.source;
    if (kind === 'state') return def.sample(this.srcT, { dt, opts: this.opts });
    const timed = this.opts.timed ?? def.timed;
    // A timed exercise outside the hold timer (demo): effort builds over the exercise's duration, then repeats.
    let progress = this.opts.progress;
    if (timed && progress == null) {
      const dur = this.opts.durationSec ?? def.durationSec ?? 30;
      progress = (this.srcT % dur) / dur;
    }
    return sampleExercise(def, this.srcT, { tempo: this.opts.tempo, timed, progress });
  }

  /** Advance by dt seconds and draw. */
  tick(dtRaw) {
    const t0 = performance.now();
    const dt = Math.min(MAX_DT, dtRaw) * (this.opts.slow ? SLOW_FACTOR : 1);
    this.t += dt;
    if (this.opts.at != null) this.srcT = this.opts.at; // frozen moment (lab screenshots)
    else if (this.opts.playing !== false || this.source.kind === 'state') this.srcT += dt;

    const b = this.breath();
    this.breathPhase += (dt * 2 * Math.PI) / b.p;
    const br = Math.sin(this.breathPhase) * b.a;

    const spec = this.sample(dt);
    spec.sy = (spec.sy ?? 1) * (1 + BREATH_SY * br);
    spec.sx = (spec.sx ?? 1) * (1 - BREATH_SX * br);
    let r = resolvePose(spec, { t: this.t, br });

    // Hands follow their targets a little behind (prototype), so preset changes never jump.
    if (this.hands && dt > 0) {
      const k = 1 - Math.exp(-dt * HAND_FOLLOW);
      this.hands = this.hands.map((h, i) => [h[0] + (r.hands[i][0] - h[0]) * k, h[1] + (r.hands[i][1] - h[1]) * k]);
      r.hands = this.hands;
    } else this.hands = r.hands.map((h) => [...h]);

    if (this.trans) {
      const w = Math.min(1, (this.t - this.trans.t0) / TRANSITION_SEC);
      const e = eio(w);
      r = mixPoses(this.trans.from, r, e);
      this.hands = r.hands.map((h) => [...h]);
      const cf = this.trans.camFrom, ct = this.camTarget;
      this.camera = { x: cf.x + (ct.x - cf.x) * e, y: cf.y + (ct.y - cf.y) * e, s: cf.s + (ct.s - cf.s) * e };
      this.rig.setCamera(this.camera);
      this.rig.fadeProps(e);
      if (w >= 1) { this.trans = null; this.rig.fadeProps(1); }
    }
    const burst = spec.fx?.burst;
    if (burst) r.fx = { ...r.fx, burst: true };
    this.last = r;
    this.rig.render(r, { lid: this.blink.lid(this.t), look: this.look(this.t), breath: br, t: this.t, rand: this.rand }, dt);
    this.frameMs = this.frameMs * 0.9 + (performance.now() - t0) * 0.1;
    this.phase = spec.phase;
  }

  /** One still frame (reduced motion): the source at its representative moment, no life layers moving. */
  still() {
    const d = this.source.def;
    this.srcT = d.staticT ?? 0;
    this.trans = null; this.hands = null;
    this.camera = { ...this.camTarget }; this.rig.setCamera(this.camera);
    this.rig.fadeProps(1);
    const spec = this.sample(0);
    const r = resolvePose(spec, { t: 0, br: 0 });
    r.fx = { ...r.fx, burst: false, sweat: 0, zzz: false };
    this.last = r;
    this.rig.clearParticles();
    this.rig.render(r, { lid: 0, look: [0, 0], breath: 0, t: 0 }, 0);
  }
}

// ---- One loop for every Kilo on the page ----
const active = new Set();
let raf = 0, lastNow = 0;

function frame(now) {
  const dt = lastNow ? (now - lastNow) / 1000 : 1 / 60;
  lastNow = now;
  for (const e of active) e.tick(dt);
  raf = active.size ? requestAnimationFrame(frame) : 0;
  if (!raf) lastNow = 0;
}

export function startEngine(e) {
  active.add(e);
  if (!raf) { lastNow = 0; raf = requestAnimationFrame(frame); }
}
export function stopEngine(e) {
  active.delete(e);
  if (!active.size && raf) { cancelAnimationFrame(raf); raf = 0; lastNow = 0; }
}
export const activeEngines = () => active.size;
