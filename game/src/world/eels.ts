import type * as THREE from 'three/webgpu';
import { rng } from '../core/noise.ts';
import { amorphognathusFlock } from '../creature/conodonts.ts';
import type { Ground } from '../creature/walker.ts';
import type { Body } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import { Dwellers, type Folk } from './dwellers.ts';
import type { Threat, Visitor } from './residents.ts';
import type { Danger } from './shoal.ts';
import type { Solids } from './solid.ts';

/** The conodonts of Ohio swim in loose groups, go down to the mud where there is food, and flee from whatever is bigger. How they lived, and every number, is our guess. */
const FOLK: Folk = {
  species: [{ id: 'amorphognathus', style: 'shoal', length: [3.8, 5.2], count: 15, high: [5, 20], pace: 9, kick: 24, beat: 1.4, side: 0, groups: 3 }],
  diets: { amorphognathus: { lasts: 90, fills: 16, range: 44, wakes: 240, rests: 12 } }, flock: (_, count, detail) => amorphognathusFlock(count, detail), dim: () => 0.5,
};
const NEAR = 14;

export class Eels extends Dwellers {
  private rim: number; private was: { x: number; z: number } | null = null;
  constructor(ground: Ground, solids: Solids, density: number, edge: number, rand = rng(1856)) { super(ground, solids, density >= 1 ? 1 : 0.6, density >= 1 ? 1 : 0.8, rand, FOLK); this.rim = edge; }
  /** `others` are dangers besides the player and the hunters, such as the camera. */
  swim(dt: number, me: THREE.Vector3, others: Danger[], seen: { me: Visitor; threats: Threat[]; far: number }): void {
    const { far } = seen, L = seen.me.length; if (!this.was || Math.hypot(this.was.x - me.x, this.was.z - me.z) > far) this.gather(me.x, me.z, NEAR + L * 0.6, far, this.rim); this.was = { x: me.x, z: me.z };
    this.update(dt, me, [{ x: me.x, y: me.y, z: me.z, speed: seen.me.speed, reach: 2 + L * 0.32 }, ...seen.threats.map((t) => ({ x: t.x, y: me.y, z: t.z, speed: 9, reach: t.length * 0.5 + 3 })), ...others], NEAR + L * 0.6, far, this.rim);
  }
  *outlines(): Generator<Body> { for (const t of this.list) if (!away(t)) yield wanderer(t, { front: 0.5, back: 0.5, wide: 0.025, tall: 0.045 }); }
}
