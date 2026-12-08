// Romanian deadlift: side view, hinge at the hips (torso 0 → 70°), knees almost straight, the bar
// hangs straight under the shoulders and slides down in front of the legs.
export default {
  id: 'rdl', view: 'side', facing: 1, holds: true,
  props: ['barbell:side'],
  // Hands hang straight down from the shoulders the whole way (gravity), so they always reach.
  keys: {
    top: { hip: [-20, -124], torso: 0, hands: { sh: [3, 87] }, feet: 'side' },
    bottom: { hip: [-50, -116], torso: 70, hands: { sh: [3, 87] }, feet: 'side' },
  },
  path: { ecc: ['top', 'bottom'], hold: 'bottom', con: ['bottom', 'top'], rest: 'top' },
  effort: { ecc: 0.5, hold: 1, con: 1, rest: 0 },
};
