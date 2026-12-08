// Goblet box squat (and box squat with a barbell on the back): front view, stand → sit on the box, knees out.
const GOBLET_ELBOWS = [[-0.25, 1], [0.25, 1]];

export default {
  id: 'goblet_box_squat', alsoFor: ['box_squat'], view: 'front',
  props: ['box', 'dumbbell:goblet'],
  propsFor: { box_squat: ['box', 'barbell:back'] },
  // Elbows point down (not out), forearms rise to the hands under the dumbbell → no "moustache" under it.
  keys: {
    top: { hip: [0, -124], torso: 0, hands: 'goblet', feet: 'stance', bendArms: GOBLET_ELBOWS },
    bottom: { hip: [0, -84], torso: 0, hands: 'goblet', feet: 'stance', bendArms: GOBLET_ELBOWS },
  },
  // ecc = the way to bottom, hold = pause, con = back up, rest = at the top
  path: { ecc: ['top', 'bottom'], hold: 'bottom', con: ['bottom', 'top'], rest: 'top' },
  effort: { ecc: 0.45, hold: 1, con: 1, rest: 0 },
  squash: { bottom: [1.03, 0.965] },
  holds: true,
  // Box squat: hands on the bar behind the neck instead of the goblet.
  keysFor: {
    box_squat: {
      top: { hip: [0, -124], hands: [{ b: [-76, -150] }, { b: [76, -150] }], feet: 'stance', bendArms: [[-1, 0.6], [1, 0.6]] },
      bottom: { hip: [0, -84], hands: [{ b: [-76, -150] }, { b: [76, -150] }], feet: 'stance', bendArms: [[-1, 0.6], [1, 0.6]] },
    },
  },
};
