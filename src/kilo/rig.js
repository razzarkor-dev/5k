// KiloRig: builds Kilo's SVG layers once, then updates attributes from a resolved pose every frame
// (no React render per frame). Layer order = merged-outline technique from the approved prototype:
//   1 shadow + props behind · far limbs (complete, darker) · 2 outlines (legs, near arms, body)
//   3 fills (legs, shoes, body + face, held props) · 4 near-arm edge, masked to the body silhouette
//   (not within 30 of the shoulder) · 5 near-arm fill · 6 props in front, particles.
import {
  C, BODY_D, LO, LEG_W, ARM_W, HAND_R, FACE_SHIFT, FAR_EYE, CAMERA, solveSkeleton,
} from './geometry.js';
import { faceShapes, tailStep } from './layers.js';
import { PROPS, parseProp, svgEl as el, setAttrs as set } from './props.js';

let uid = 0;
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const f2 = (v) => (Math.round(v * 100) / 100).toString();
const P = (p) => `${f1(p[0])} ${f1(p[1])}`;
const limbD = (a, b, c) => `M${P(a)} L${P(b)} L${P(c)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SHOULDER_HOLE = 30; // no arm edge within this radius of the shoulder

export const CONFETTI_COLORS = [C.lime, '#FF7A45', '#3DDC84', '#FFC83D', '#7AD7FF', '#FF5E7A'];

export class KiloRig {
  constructor(svg, { camera = CAMERA } = {}) {
    this.svg = svg;
    this.id = `k${++uid}`;
    this.setCamera(camera);
    this.tail = { a: 0, v: 0 };
    this.prevHy = null;
    this.particles = { sweat: [], conf: [], z: [] };
    this.props = [];
    this.build();
  }

  setCamera(cam) {
    this.svg.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.s} ${cam.s}`);
  }

  build() {
    const sv = this.svg;
    const id = this.id;
    const defs = el('defs', {}, sv);
    ['L', 'R'].forEach((s) => { const cp = el('clipPath', { id: `${id}eye${s}` }, defs); el('ellipse', { cx: 0, cy: 0, rx: 13, ry: 17 }, cp); });

    this.gBack = el('g', {}, sv);
    this.shadow = el('ellipse', { cx: 0, cy: 6, rx: 96, ry: 12, fill: '#000', opacity: 0.12 }, sv);

    // Far limbs: complete (outline + darker fill), behind everything of the near side.
    const gFar = el('g', {}, sv);
    const limb = (g, w, color) => el('path', { fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    this.farLeg = [0, 1].map(() => ({ o: limb(gFar, LEG_W + LO, C.ink) }));
    this.farArm = [0, 1].map(() => ({ o: limb(gFar, ARM_W + LO, C.ink), ho: el('circle', { r: HAND_R + LO / 2, fill: C.ink }, gFar) }));
    this.farLeg.forEach((l) => { l.f = limb(gFar, LEG_W, C.far); });
    this.farLeg.forEach((l) => { l.shoe = this.shoe(gFar, C.shoeFar); });
    this.farArm.forEach((a) => { a.f = limb(gFar, ARM_W, C.far); a.h = el('circle', { r: HAND_R, fill: C.far }, gFar); });

    // 2 · outlines
    const gO = el('g', {}, sv);
    this.legO = [0, 1].map(() => limb(gO, LEG_W + LO, C.ink));
    this.armO = [0, 1].map(() => ({ p: limb(gO, ARM_W + LO, C.ink), h: el('circle', { r: HAND_R + LO / 2, fill: C.ink }, gO) }));
    this.bodyO = el('g', {}, gO);
    el('path', { d: BODY_D, fill: C.ink, stroke: C.ink, 'stroke-width': 12, 'stroke-linejoin': 'round' }, this.bodyO);

    // 3 · fills
    const gF = el('g', {}, sv);
    this.legF = [0, 1].map(() => limb(gF, LEG_W, C.coral));
    this.shoes = [0, 1].map(() => this.shoe(gF, C.shoe));
    this.buildBody(gF);
    this.gHeld = el('g', {}, sv);

    // 4 · near-arm edge, only over the body silhouette and away from the shoulder
    const mask = el('mask', { id: `${id}over`, maskUnits: 'userSpaceOnUse', x: -1000, y: -1000, width: 2000, height: 2000 }, defs);
    this.maskBody = el('path', { d: BODY_D, fill: '#fff' }, mask);
    this.maskSh = [0, 1].map(() => el('circle', { r: SHOULDER_HOLE, fill: '#000' }, mask));
    const gD = el('g', { mask: `url(#${id}over)` }, sv);
    this.armD = [0, 1].map(() => ({ p: limb(gD, ARM_W + LO - 4, C.ink), h: el('circle', { r: HAND_R + LO / 2 - 2, fill: C.ink }, gD) }));

    // 5 · near-arm fill
    const gA = el('g', {}, sv);
    this.armF = [0, 1].map(() => ({ p: limb(gA, ARM_W, C.coral), h: el('circle', { r: HAND_R, fill: C.coral }, gA) }));

    // 6 · front props, particles, debug skeleton
    this.gFront = el('g', {}, sv);
    this.gSweat = el('g', {}, sv);
    this.gConf = el('g', {}, sv);
    this.gZ = el('g', { fill: C.ink, 'font-weight': 900, 'font-family': 'Rubik, system-ui, sans-serif' }, sv);
    this.gSkel = el('g', { opacity: 0 }, sv);
    this.skel = {
      bones: [0, 1, 2, 3].map(() => el('path', { fill: 'none', stroke: '#1E88FF', 'stroke-width': 3 }, this.gSkel)),
      joints: Array.from({ length: 12 }, () => el('circle', { r: 5, fill: '#1E88FF', stroke: '#fff', 'stroke-width': 2 }, this.gSkel)),
      hip: el('circle', { r: 7, fill: '#FF2D55', stroke: '#fff', 'stroke-width': 2 }, this.gSkel),
    };
  }

  shoe(parent, fill) {
    const g = el('g', {}, parent);
    el('ellipse', { cx: 0, cy: 0, rx: 29, ry: 15, fill, stroke: C.ink, 'stroke-width': 6 }, g);
    el('path', { d: 'M-12 -6 L12 -6', stroke: C.lime, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    el('path', { d: 'M-27 6 Q0 14 27 6', fill: 'none', stroke: '#D9D9E0', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    return g;
  }

  buildBody(parent) {
    const id = this.id;
    const body = (this.body = el('g', {}, parent));
    el('path', { d: BODY_D, fill: C.coral }, body);
    el('ellipse', { cx: 0, cy: -62, rx: 54, ry: 44, fill: C.coralL, opacity: 0.5 }, body);
    el('path', { d: 'M-60 -200 C-50 -222 -20 -232 6 -232', fill: 'none', stroke: '#fff', opacity: 0.35, 'stroke-width': 7, 'stroke-linecap': 'round' }, body);
    this.tails = el('g', {}, body);
    el('path', { d: 'M0 0 C16 -8 30 -4 44 -14 L48 -2 C34 8 16 10 0 9 Z', fill: C.lime, stroke: C.ink, 'stroke-width': 4, 'stroke-linejoin': 'round' }, this.tails);
    el('path', { d: 'M0 4 C14 4 26 12 38 10 L38 22 C24 24 12 18 0 14 Z', fill: C.limeD, stroke: C.ink, 'stroke-width': 4, 'stroke-linejoin': 'round' }, this.tails);
    el('path', { d: 'M-84 -202 C-40 -220 40 -220 86 -202 L88 -176 C40 -194 -40 -194 -86 -176 Z', fill: C.lime, stroke: C.ink, 'stroke-width': 5, 'stroke-linejoin': 'round' }, body);
    el('path', { d: 'M-70 -196 C-30 -210 30 -210 72 -196', fill: 'none', stroke: '#fff', opacity: 0.5, 'stroke-width': 3, 'stroke-linecap': 'round' }, body);

    const face = (this.face = el('g', {}, body));
    this.cheeks = [-54, 54].map((x) => el('ellipse', { cx: x, cy: -122, rx: 12, ry: 7, fill: C.cheek, opacity: 0.35 }, face));
    this.eyes = [['L', -32], ['R', 32]].map(([s, x]) => {
      const g = el('g', {}, face);
      const inner = el('g', { 'clip-path': `url(#${id}eye${s})` }, g);
      el('ellipse', { cx: 0, cy: 0, rx: 13, ry: 17, fill: C.ink }, inner);
      el('circle', { cx: 4, cy: -6, r: 4.5, fill: '#fff' }, inner);
      el('circle', { cx: -4, cy: 6, r: 2, fill: '#fff', opacity: 0.7 }, inner);
      const lid = el('rect', { x: -16, y: -19, width: 32, height: 0, fill: C.coral }, inner);
      const lidLine = el('path', { d: '', stroke: C.ink, 'stroke-width': 3.5, 'stroke-linecap': 'round', fill: 'none' }, g);
      return { g, x, lid, lidLine };
    });
    this.brows = [-1, 1].map(() => el('path', { fill: 'none', stroke: C.ink, 'stroke-width': 6, 'stroke-linecap': 'round' }, face));
    this.mSmile = el('g', {}, face);
    el('path', { d: 'M-26 -128 Q0 -96 26 -128 Q0 -120 -26 -128 Z', fill: C.mouth, stroke: C.ink, 'stroke-width': 4, 'stroke-linejoin': 'round' }, this.mSmile);
    el('ellipse', { cx: 0, cy: -110, rx: 9, ry: 4.5, fill: C.tongue }, this.mSmile);
    this.mGrit = el('g', { opacity: 0 }, face);
    el('path', { d: 'M-25 -126 Q0 -118 25 -126 L23 -110 Q0 -104 -23 -110 Z', fill: '#fff', stroke: C.ink, 'stroke-width': 4, 'stroke-linejoin': 'round' }, this.mGrit);
    el('path', { d: 'M-22 -118 Q0 -112 22 -118 M-8 -123 L-8 -107 M8 -123 L8 -107', fill: 'none', stroke: C.ink, 'stroke-width': 2.5 }, this.mGrit);
    this.mOh = el('ellipse', { cx: 0, cy: -116, rx: 10, ry: 10, fill: C.mouth, stroke: C.ink, 'stroke-width': 4, opacity: 0 }, face);
    this.mSleep = el('path', { d: 'M-10 -116 Q0 -110 10 -116', fill: 'none', stroke: C.ink, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }, face);
  }

  /** Replace the props (e.g. ['box', 'dumbbell:goblet']). With fade, old ones fade out and new ones in (fadeProps). */
  setProps(list = [], { fade = false } = {}) {
    for (const p of this.leaving || []) p.wrap.remove();
    this.leaving = fade ? this.props : [];
    if (!fade) for (const p of this.props) p.wrap.remove();
    this.props = list.map(parseProp).filter((p) => PROPS[p.name]).map((p) => {
      const def = PROPS[p.name];
      const which = def.layerFor ? def.layerFor(p.variant) : def.layer;
      const layer = which === 'back' ? this.gBack : which === 'front' ? this.gFront : this.gHeld;
      const wrap = el('g', { opacity: fade ? 0 : 1 }, layer);
      const g = el('g', {}, wrap);
      return { ...p, def, wrap, h: { ...def.build(g, p.variant), g } };
    });
  }

  /** Cross-fade props during a transition (e: 0 → 1). */
  fadeProps(e) {
    for (const p of this.props) p.wrap.setAttribute('opacity', f2(e));
    for (const p of this.leaving || []) p.wrap.setAttribute('opacity', f2(1 - e));
    if (e >= 1 && this.leaving?.length) { for (const p of this.leaving) p.wrap.remove(); this.leaving = []; }
  }

  showSkeleton(on) { this.gSkel.setAttribute('opacity', on ? 1 : 0); }

  /**
   * Draw one frame. r = resolved pose; life = { lid, look:[x,y], breath, t }; dt in seconds.
   */
  render(r, life, dt) {
    const sk = solveSkeleton(r);
    const turn = r.turn, at = Math.min(1, Math.abs(turn)), f = turn < 0 ? -1 : 1;
    const bt = `translate(${f1(r.hip[0])} ${f1(r.hip[1])}) rotate(${f2(r.rot)}) scale(${f2(r.sx)} ${f2(r.sy)})`;
    set(this.body, { transform: bt }); set(this.bodyO, { transform: bt }); set(this.maskBody, { transform: bt });

    // Tails: spring on the vertical speed; they swing to the back in side view.
    const vy = this.prevHy == null ? 0 : (r.hip[1] - this.prevHy) / Math.max(dt, 0.001);
    this.prevHy = r.hip[1];
    tailStep(this.tail, dt > 0 ? vy : 0, dt);
    const tx = 86 + (-86 * f - 86) * (f > 0 ? at : 0);
    const tailFlap = r.fx.tailFlap || 0;
    const tailRot = this.tail.a + Math.sin((life.t || 0) * (2.2 + tailFlap * 10)) * (4 + tailFlap * 14);
    set(this.tails, { transform: `translate(${f1(tx)} -192) scale(${f2(clamp(tx / 86, -1, 1) || 0.05)} 1) rotate(${f2(tailRot)})` });

    // Face: turn → eyes/mouth shift, far eye smaller.
    const fc = r.face;
    set(this.face, { transform: `translate(${f1(turn * FACE_SHIFT)} 0)` });
    const farEye = turn > 0 ? 1 : 0;
    const look = life.look || [0, 0];
    const lookX = fc.lookX != null ? fc.lookX : look[0];
    const blink = life.lid || 0;
    this.eyes.forEach((e, i) => {
      const sc = i === farEye ? 1 - (1 - FAR_EYE) * at : 1;
      const wink = i === 1 ? fc.wink || 0 : 0;
      const lid = clamp(Math.max(fc.lidBase || 0, fc.sleep || 0, blink, wink), 0, 1);
      set(e.g, { transform: `translate(${f2(e.x * (1 - 0.18 * at) + lookX)} ${f2(-150 + (fc.lookY || 0) + look[1])}) scale(${f2(sc)})` });
      const h = 36 * lid;
      set(e.lid, { height: f1(h) });
      set(e.lidLine, { d: lid > 0.04 ? `M-13 ${f1(-19 + h)} Q0 ${f1(-15 + h)} 13 ${f1(-19 + h)}` : '' });
    });
    const fs = faceShapes(fc, life.breath || 0);
    this.brows.forEach((b, i) => {
      const s = i ? 1 : -1;
      const sc = i === farEye ? 1 - 0.15 * at : 1;
      const x1 = s * 18 * sc, x2 = s * 46 * sc;
      set(b, { d: `M${f1(x2)} ${f1(fs.browOuter)} Q${f1(s * 32 * sc)} ${f1(Math.min(fs.browInner, fs.browOuter) - 6)} ${f1(x1)} ${f1(fs.browInner)}` });
    });
    set(this.mSmile, { opacity: f2(fs.smile) });
    set(this.mGrit, { opacity: f2(fs.grit * (1 - (fc.sleep || 0))) });
    set(this.mOh, { opacity: f2(fs.oh), ry: f2(fs.ohRy), rx: f2(fs.ohRx) });
    set(this.mSleep, { opacity: f2(fs.sleepMouth) });
    this.cheeks.forEach((c, i) => set(c, { opacity: f2(fs.cheek * (i === farEye ? 1 - 0.5 * at : 1)) }));

    // Limbs: far ones in the far layer, the rest in the near layers.
    sk.legs.forEach((L, i) => {
      const d = limbD(L.root, L.joint, L.end);
      const far = sk.far === i;
      set(this.farLeg[i].o, { d: far ? d : '' }); set(this.farLeg[i].f, { d: far ? d : '' });
      set(this.legO[i], { d: far ? '' : d }); set(this.legF[i], { d: far ? '' : d });
      const s = i === 0 ? -1 : 1;
      const ox = s * 6 * (1 - at) + f * 10 * at;
      const rotS = r.footRot[i] || 0;
      const shoeT = `translate(${f1(L.end[0] + ox)} ${f1(L.end[1] + 8)}) rotate(${f1(rotS)})`;
      set(this.farLeg[i].shoe, { transform: shoeT, opacity: far ? 1 : 0 });
      set(this.shoes[i], { transform: shoeT, opacity: far ? 0 : 1 });
    });
    sk.arms.forEach((A, i) => {
      const d = limbD(A.root, A.joint, A.end);
      const far = sk.far === i;
      const hc = { cx: f1(A.end[0]), cy: f1(A.end[1]) };
      const fa = this.farArm[i];
      set(fa.o, { d: far ? d : '' }); set(fa.f, { d: far ? d : '' });
      set(fa.ho, { ...hc, opacity: far ? 1 : 0 }); set(fa.h, { ...hc, opacity: far ? 1 : 0 });
      const show = far ? 0 : 1;
      set(this.armO[i].p, { d: far ? '' : d }); set(this.armO[i].h, { ...hc, opacity: show });
      set(this.armD[i].p, { d: far ? '' : d }); set(this.armD[i].h, { ...hc, opacity: show });
      set(this.armF[i].p, { d: far ? '' : d }); set(this.armF[i].h, { ...hc, opacity: show });
      set(this.maskSh[i], { cx: f1(A.root[0]), cy: f1(A.root[1]) });
    });

    // Props
    for (const p of this.props) {
      p.def.place(p.h, { r, sk, variant: p.variant });
      const o = r.props[`${p.name}O`];
      if (o != null) p.h.g.setAttribute('opacity', f2(o));
    }

    // Shadow follows the hip and shrinks with a jump.
    const lift = Math.max(0, -Math.min(r.feet[0][1], r.feet[1][1]));
    set(this.shadow, { cx: f1(r.hip[0]), rx: f1(Math.max(40, 96 - lift * 0.5)), opacity: f2(Math.max(0.04, 0.12 - lift * 0.0008)), display: r.fx.noShadow ? 'none' : 'inline' });

    this.renderParticles(r, sk, life, dt);
    if (this.gSkel.getAttribute('opacity') === '1') this.renderSkeleton(r, sk);
    return sk;
  }

  renderParticles(r, sk, life, dt) {
    const P0 = this.particles;
    const rand = life.rand || Math.random;
    // Sweat: drops per second from r.fx.sweat, from the top of the head.
    const rate = r.fx.sweat || 0;
    if (rate > 0 && rand() < rate * dt) {
      const side = rand() < 0.5 ? -1 : 1;
      const p = sk.W([side * (40 + rand() * 30), -200]);
      P0.sweat.push({ x: p[0], y: p[1], vy: 0, life: 1.6 });
    }
    P0.sweat = P0.sweat.filter((p) => (p.life -= dt) > 0);
    P0.sweat.forEach((p) => { p.vy += 260 * dt; p.y += p.vy * dt; });
    this.gSweat.innerHTML = P0.sweat.map((p) => `<path d="M${f1(p.x)} ${f1(p.y)} q-6 10 0 14 q6 -4 0 -14z" fill="${C.sweat}" stroke="${C.ink}" stroke-width="2" opacity="${f2(Math.min(1, p.life * 1.5))}"/>`).join('');

    // Confetti burst (celebrate), prototype physics.
    if (r.fx.burst) {
      for (let i = 0; i < 46; i++) {
        const a = -Math.PI / 2 + (rand() - 0.5) * 2.2, v = 260 + rand() * 260;
        P0.conf.push({ x: r.hip[0], y: -380, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand() * 360, vr: (rand() - 0.5) * 720, c: CONFETTI_COLORS[i % 6], w: 6 + rand() * 6, h: 10 + rand() * 8, life: 2.2 });
      }
      r.fx.burst = false;
    }
    P0.conf = P0.conf.filter((p) => (p.life -= dt) > 0);
    P0.conf.forEach((p) => { p.vy += 700 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; });
    this.gConf.innerHTML = P0.conf.map((p) => `<rect x="${f1(-p.w / 2)}" y="${f1(-p.h / 2)}" width="${f1(p.w)}" height="${f1(p.h)}" rx="2" fill="${p.c}" transform="translate(${f1(p.x)} ${f1(p.y)}) rotate(${Math.round(p.r)})" opacity="${f2(Math.min(1, p.life))}"/>`).join('');

    // Z letters (sleep): rise and fade from above the head.
    if (r.fx.zzz && (!P0.zNext || (life.t || 0) > P0.zNext)) {
      P0.zNext = (life.t || 0) + 1.3;
      const p = sk.W([30, -230]);
      P0.z.push({ x: p[0] + 20, y: p[1] - 20, life: 2.6, s: 22 + rand() * 10 });
    }
    P0.z = P0.z.filter((p) => (p.life -= dt) > 0);
    P0.z.forEach((p) => { p.y -= 28 * dt; p.x += 10 * dt; });
    this.gZ.innerHTML = P0.z.map((p) => `<text x="${f1(p.x)}" y="${f1(p.y)}" font-size="${f1(p.s)}" opacity="${f2(Math.min(1, p.life / 1.2))}">Z</text>`).join('');
  }

  renderSkeleton(r, sk) {
    const limbs = [...sk.legs, ...sk.arms];
    limbs.forEach((L, i) => {
      set(this.skel.bones[i], { d: limbD(L.root, L.joint, L.end) });
      [L.root, L.joint, L.end].forEach((p, j) => set(this.skel.joints[i * 3 + j], { cx: f1(p[0]), cy: f1(p[1]) }));
    });
    set(this.skel.hip, { cx: f1(r.hip[0]), cy: f1(r.hip[1]) });
  }

  clearParticles() { this.particles = { sweat: [], conf: [], z: [] }; }
}
