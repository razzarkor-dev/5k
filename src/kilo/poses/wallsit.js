// Wall sit (isometric): side view, back flat on the wall, thighs parallel to the floor.
// Timed: the pose holds; effort, tremble and sweat grow with the set's elapsed time.
const hold = {
  hip: [-40, -70], torso: 0,
  hands: [[-14, -98], [-2, -96]], // resting on the lap (far, near)
  feet: [[16, 0], [28, 0]],
  props: { wallX: -136 },
};
export default {
  id: 'wallsit', alsoFor: ['wallsit_c'], view: 'side', facing: 1, timed: true, durationSec: 45,
  props: ['wall'],
  keys: { hold },
  path: { ecc: ['hold', 'hold'], hold: 'hold', con: ['hold', 'hold'], rest: 'hold' },
};
