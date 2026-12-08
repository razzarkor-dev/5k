// Props (equipment) drawn in SVG. Each prop: { layer, build(g) → handle, place(handle, ctx) }.
// layer: 'back' (behind Kilo: wall, bench, machine) · 'held' (in the hands, under the near arm) · 'front' (over Kilo).
// ctx = { r: resolved pose, sk: skeleton, variant, def }.
import { C } from './geometry.js';

export const NS = 'http://www.w3.org/2000/svg';
export function svgEl(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
export function setAttrs(e, attrs) {
  for (const k in attrs) e.setAttribute(k, attrs[k]);
}
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const tr = (x, y, rot = 0, sc = 1) => `translate(${f1(x)} ${f1(y)})${rot ? ` rotate(${f1(rot)})` : ''}${sc !== 1 ? ` scale(${sc})` : ''}`;
const deg = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// Goblet grip: palms cupped under the TOP head, the dumbbell hangs down in front of the chest (the fix vs. the
// prototype's "moustache"). Centre this far below the hands, at this scale.
const GOBLET_DOWN = 12;
const GOBLET_SCALE = 0.85;

/** A dumbbell drawn upright around (0,0), prototype proportions. */
function dumbbellShape(g) {
  svgEl('rect', { x: -6, y: -26, width: 12, height: 52, rx: 4, fill: C.grayL, stroke: C.ink, 'stroke-width': 4 }, g);
  svgEl('rect', { x: -26, y: -44, width: 52, height: 20, rx: 7, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, g);
  svgEl('rect', { x: -26, y: 24, width: 52, height: 20, rx: 7, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, g);
  svgEl('rect', { x: -20, y: -40, width: 40, height: 4, rx: 2, fill: C.metal }, g);
  return g;
}

/** Barbell seen from the side: one big plate + the bar end. */
function barbellSide(g) {
  svgEl('rect', { x: -60, y: -5, width: 120, height: 10, rx: 4, fill: C.grayL, stroke: C.ink, 'stroke-width': 4 }, g);
  svgEl('circle', { r: 40, fill: C.gray, stroke: C.ink, 'stroke-width': 5 }, g);
  svgEl('circle', { r: 26, fill: 'none', stroke: C.metal, 'stroke-width': 4 }, g);
  svgEl('circle', { r: 7, fill: C.grayL, stroke: C.ink, 'stroke-width': 4 }, g);
  return g;
}

/** Barbell seen from the front: a long bar with plates at both ends. */
function barbellFront(g) {
  svgEl('rect', { x: -150, y: -5, width: 300, height: 10, rx: 4, fill: C.grayL, stroke: C.ink, 'stroke-width': 4 }, g);
  for (const s of [-1, 1]) {
    svgEl('rect', { x: s * 128 - 9, y: -40, width: 18, height: 80, rx: 6, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, g);
    svgEl('rect', { x: s * 112 - 6, y: -30, width: 12, height: 60, rx: 5, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, g);
  }
  return g;
}

export const PROPS = {
  box: {
    layer: 'back',
    build(g) {
      svgEl('rect', { x: -82, y: -68, width: 164, height: 72, rx: 12, fill: C.box, stroke: C.ink, 'stroke-width': 5 }, g);
      svgEl('rect', { x: -72, y: -61, width: 144, height: 8, rx: 4, fill: '#5A5A68' }, g);
      return { g };
    },
    place() {},
  },

  dumbbell: {
    layer: 'held',
    build(g, variant) {
      if (variant === 'goblet') return { g, one: dumbbellShape(svgEl('g', {}, g)) };
      return { g, pair: [0, 1].map(() => dumbbellShape(svgEl('g', {}, g))) };
    },
    place(h, { r, sk, variant }) {
      if (h.one) {
        // Goblet: upright, top head resting on the cupped hands, against the chest.
        const m = mid(sk.arms[0].end, sk.arms[1].end);
        setAttrs(h.one, { transform: tr(m[0], m[1] + GOBLET_DOWN, r.rot * 0.6, GOBLET_SCALE) });
        return;
      }
      // One dumbbell per hand, across the fist (perpendicular to the forearm), smaller.
      const ori = variant === 'along' ? 0 : 90;
      h.pair.forEach((d, i) => {
        const a = sk.arms[i];
        setAttrs(d, { transform: tr(a.end[0], a.end[1], deg(a.joint, a.end) + ori, 0.72) });
        d.setAttribute('opacity', sk.far === i ? 0.9 : 1);
      });
    },
  },

  barbell: {
    layer: 'held',
    build(g, variant) {
      return { g, bar: variant === 'front' ? barbellFront(svgEl('g', {}, g)) : barbellSide(svgEl('g', {}, g)) };
    },
    place(h, { r, sk, variant }) {
      if (variant === 'back') {
        // Back squat: on the upper back, behind the neck.
        const p = sk.W([0, -150]);
        setAttrs(h.bar, { transform: tr(p[0], p[1], 0, 0.9) });
        return;
      }
      const m = mid(sk.arms[0].end, sk.arms[1].end);
      setAttrs(h.bar, { transform: tr(m[0], m[1]) });
    },
  },
};

/** Parse "dumbbell:goblet" → { id, name, variant }. */
export function parseProp(spec) {
  const [name, variant = null] = String(spec).split(':');
  return { id: spec, name, variant };
}
