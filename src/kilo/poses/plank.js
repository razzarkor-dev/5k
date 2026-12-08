// Forearm plank (isometric): side view, lying face down on the forearms, body straight, on the toes.
const hold = {
  hip: [-70, -98], torso: 90,
  hands: [[62, -14], [70, -14]],      // forearms flat on the floor (far, near)
  bendArms: [[0, 1], [0, 1]],         // elbows down under the shoulders
  feet: [[-140, 0], [-150, 0]], footRot: 25, // on the toes
  bendLegs: [[0, -1], [0, -1]],
};
export default {
  id: 'plank', view: 'side', facing: 1, timed: true, durationSec: 40, standing: false,
  camera: { x: -220, y: -330, s: 440 },
  keys: { hold },
  path: { ecc: ['hold', 'hold'], hold: 'hold', con: ['hold', 'hold'], rest: 'hold' },
};
