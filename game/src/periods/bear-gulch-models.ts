import * as THREE from 'three/webgpu';
import { GULCH, gulchFlock } from '../creature/bear-gulch.ts';
import type { Model } from '../ui/studio.ts';

/** Mostly shut, and open for a moment now and then. */
const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
/** The animals of the bay at Bear Gulch on the turntable, all at about one size. `open` holds the jaws at one place. */
export const gulchModels = (_texture = 512, open?: number): Record<string, () => Model> => Object.fromEntries(Object.entries(GULCH).map(([id, m]) => [id, (): Model => {
  const f = gulchFlock(id, 1, 2), group = new THREE.Group(), y = 2.4; let t = 0; group.add(f.mesh);
  return { group, size: 4.4, mid: y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, m.long ?? 8, 0, m.pitch ?? 0.04, t * (m.beat ?? 4), m.effort ?? 0.6, open ?? (m.act === 'still' ? 0 : gape(t)), 0, 0); } };
}]));
