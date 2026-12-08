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

  // Barbell. Variants: 'side' (seen end-on, in the hands) · 'bench' (same, drawn over Kilo) ·
  // 'front' (long bar, front view) · 'back' (front view, behind the neck).
  barbell: {
    layer: 'held',
    layerFor: (v) => (v === 'bench' ? 'front' : v === 'back' ? 'back' : 'held'),
    build(g, variant) {
      const front = variant === 'front' || variant === 'back';
      return { g, bar: front ? barbellFront(svgEl('g', {}, g)) : barbellSide(svgEl('g', {}, g)) };
    },
    place(h, { r, sk, variant }) {
      if (variant === 'back') {
        const p = sk.W([0, -150]);
        setAttrs(h.bar, { transform: tr(p[0], p[1], r.rot, 0.9) });
        return;
      }
      const m = mid(sk.arms[0].end, sk.arms[1].end);
      setAttrs(h.bar, { transform: tr(m[0], m[1], 0, variant === 'front' ? 1 : 0.85) });
    },
  },

  // Wall behind Kilo (side view). r.props.wallX = the wall's surface.
  wall: {
    layer: 'back',
    build(g) {
      const w = svgEl('g', {}, g);
      svgEl('rect', { x: -40, y: -420, width: 40, height: 426, fill: '#E3E5DA', stroke: C.ink, 'stroke-width': 5 }, w);
      for (let y = -380; y < 0; y += 60) svgEl('path', { d: `M-40 ${y} L0 ${y}`, stroke: '#C9CCBE', 'stroke-width': 3 }, w);
      return { w };
    },
    place(h, { r }) { setAttrs(h.w, { transform: tr(r.props.wallX ?? -140, 0) }); },
  },

  // Flat or incline bench (side view). props: benchX (seat end), benchTop, benchLen, benchAng (deg, back rest up).
  bench: {
    layer: 'back',
    build(g) {
      const legs = svgEl('g', {}, g);
      const legA = svgEl('rect', { width: 14, rx: 4, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, legs);
      const legB = svgEl('rect', { width: 14, rx: 4, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, legs);
      const foot = svgEl('rect', { height: 10, rx: 4, fill: C.gray, stroke: C.ink, 'stroke-width': 4 }, legs);
      const seat = svgEl('rect', { height: 22, rx: 10, fill: C.box, stroke: C.ink, 'stroke-width': 5 }, g);
      const back = svgEl('rect', { height: 22, rx: 10, fill: C.box, stroke: C.ink, 'stroke-width': 5 }, g);
      return { legA, legB, foot, seat, back };
    },
    // Seat from benchX to benchX + seatLen (benchDir −1: to the left). An incline back rest starts at the
    // seat's other end and rises at benchAng over (benchLen − seatLen).
    place(h, { r }) {
      const x = r.props.benchX ?? -120, top = r.props.benchTop ?? -64, len = r.props.benchLen ?? 300;
      const ang = r.props.benchAng ?? 0, seatLen = ang ? (r.props.seatLen ?? 110) : len;
      const dir = r.props.benchDir ?? 1;
      const x0 = dir > 0 ? x : x - seatLen;
      setAttrs(h.seat, { x: f(x0), y: f(top), width: f(seatLen) });
      setAttrs(h.legA, { x: f(x0 + 18), y: f(top + 18), height: f(-top - 18) });
      setAttrs(h.legB, { x: f(x0 + seatLen - 32), y: f(top + 18), height: f(-top - 18) });
      setAttrs(h.foot, { x: f(x0), y: -8, width: f(seatLen) });
      if (ang) {
        const L = len - seatLen;
        const px = dir > 0 ? x0 : x0 + seatLen; // pivot: the seat end the back rest starts from
        setAttrs(h.back, {
          x: f(dir > 0 ? px - L : px), y: f(top), width: f(L), display: 'inline',
          transform: `rotate(${f(dir > 0 ? ang : -ang)} ${f(px)} ${f(top + 11)})`,
        });
      } else setAttrs(h.back, { display: 'none' });
    },
  },
};
const f = (v) => (Math.round(v * 10) / 10).toString();

/** Parse "dumbbell:goblet" → { id, name, variant }. */
export function parseProp(spec) {
  const [name, variant = null] = String(spec).split(':');
  return { id: spec, name, variant };
}
