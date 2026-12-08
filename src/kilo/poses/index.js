// Registry: exercise id / state name → pose source.
import { STATES } from './states.js';
import goblet from './goblet_box_squat.js';

const DEFS = [goblet];

export const EXERCISES = {};
for (const d of DEFS) {
  EXERCISES[d.id] = d;
  for (const alias of d.alsoFor || []) {
    EXERCISES[alias] = {
      ...d, id: alias, aliasOf: d.id,
      props: d.propsFor?.[alias] ?? d.props,
      keys: d.keysFor?.[alias] ?? d.keys,
      timed: d.timedFor?.[alias] ?? d.timed,
    };
  }
}
export { STATES };

/** { kind: 'state' | 'exercise', def } for a name, or null. */
export function sourceFor(name) {
  if (STATES[name]) return { kind: 'state', def: STATES[name] };
  if (EXERCISES[name]) return { kind: 'exercise', def: EXERCISES[name] };
  return null;
}
