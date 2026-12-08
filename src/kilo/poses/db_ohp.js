// Dumbbell overhead press: front view, from the shoulders straight up and back.
const ELBOWS = [[-1, 0.8], [1, 0.8]]; // elbows out and down
export default {
  id: 'db_ohp', view: 'front', holds: true,
  props: ['dumbbell'],
  keys: {
    up: { hip: [0, -124], hands: [{ sh: [-6, -90] }, { sh: [6, -90] }], feet: 'stance', bendArms: ELBOWS },
    rack: { hip: [0, -124], hands: [{ sh: [-14, -30] }, { sh: [14, -30] }], feet: 'stance', bendArms: ELBOWS },
  },
  // ecc = lowering to the shoulders, con = pressing up
  path: { ecc: ['up', 'rack'], hold: 'rack', con: ['rack', 'up'], rest: 'up' },
  effort: { ecc: 0.35, hold: 0.6, con: 1, rest: 0.1 },
  squash: { rack: [1.02, 0.98] },
};
