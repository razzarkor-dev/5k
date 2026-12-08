// Barbell bench press: side view, lying on the bench face up (head left), feet up on the bench end;
// the bar comes down to the chest and goes back up. The bar is drawn over Kilo.
const base = {
  hip: [60, -154], torso: -90,
  feet: [[104, -64], [118, -64]],
  bendLegs: [[0.3, -1], [0.3, -1]],   // knees up
  bendArms: [[1, 0.3], [1, 0.3]],     // elbows towards the feet
  props: { benchX: -200, benchTop: -64, benchLen: 330 },
};
export default {
  id: 'bench', view: 'side', facing: 1, standing: false, holds: true,
  props: ['bench', 'barbell:bench'],
  camera: { x: -230, y: -400, s: 440 },
  keys: {
    top: { ...base, hands: [[-30, -254], [-26, -264]] },
    bottom: { ...base, hands: [[-30, -238], [-26, -244]] },
  },
  path: { ecc: ['top', 'bottom'], hold: 'bottom', con: ['bottom', 'top'], rest: 'top' },
  effort: { ecc: 0.4, hold: 0.9, con: 1, rest: 0 },
};
