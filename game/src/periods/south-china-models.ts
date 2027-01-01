import * as THREE from 'three/webgpu';
import { REEF_FOLK, reefFlock } from '../creature/south-china.ts';
import { reefSkin } from '../world/gogo-reef.ts';
import { PERMIAN } from '../world/south-china-reef.ts';
import type { Model } from '../ui/studio.ts';

/** Mostly shut, and open for a moment now and then. */
const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
/** The animals of the South China reef on the turntable, all at about one size. `open` holds the jaws at one place. */
export const southChinaModels = (_texture = 512, open?: number): Record<string, () => Model> => Object.fromEntries(Object.entries(REEF_FOLK).map(([id, m]) => [id, (): Model => {
  const f = reefFlock(id, 1, 1.4), group = new THREE.Group(), y = 2.4; let t = 0; group.add(f.mesh);
  return { group, size: 4.4, mid: y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, m.long ?? 8, 0, m.pitch ?? 0.04, t * (m.beat ?? 4), m.effort ?? 0.6, open ?? gape(t), 0, 0); } };
}]));
/** What built the reef, for a look at each shape. */
export const southChinaGrowth = (): Record<string, () => Model> => Object.fromEntries(Object.entries(PERMIAN).map(([id, make]) => [id, (): Model => {
  const group = new THREE.Group(), tall: Record<string, number> = { trunk: 3.6, lily: 3.4, mound: 1.2, shelf: 1.4 }, H = tall[id] ?? 2.4, W = id === 'trunk' ? 0.5 : id === 'lily' ? 1 : 1.5, skin = reefSkin(512, true, 5, false, true, true); [0, 1, 2, 3].forEach((i) => { const g = make(i < 2 ? 3 : 8, i % 2 ? 0 : 1); g.setAttribute('hue', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill([0.05, 0.05, 0.5, 0.5][i]), 1)); const m = new THREE.Mesh(g, skin); m.scale.set(W, H, W); m.position.set(0, 0.6, 0); m.rotation.y = i * 1.5; m.position.x = (i - 1.5) * W * 2.1; group.add(m); }); return { group, size: 7, mid: 2, live: () => {} };
}]));
