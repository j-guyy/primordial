import { strikePitch } from '../creature/reef-motion.ts';
import type { Body } from './apart.ts';
import type { Coil } from '../game/reef-edge.ts';
import type { Lurker } from '../game/reef-pup.ts';

/** The live shells and fish at the South China sponge wall. The dimensions approximate
 * the solid part of each model. Do not include distant scenery or discarded husks. */
export function* reefBodies(shells: readonly Coil[], fish: readonly Lurker[]): Generator<Body> {
  for (const c of shells) {
    if (c.state === 'gone') continue;
    const L = c.size;
    yield { at: c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0,
      front: L * 0.47, back: L * 0.46, wide: L * 0.2, tall: L * 0.43,
      floor: c.state === 'lying' };
  }
  for (const q of fish) {
    const L = q.length;
    yield { at: q, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: strikePitch(q),
      front: L * 0.46, back: L * 0.42, wide: L * 0.08, tall: L * 0.11,
      rooted: q.mood === 'wait' || q.mood === 'warn' };
  }
}
