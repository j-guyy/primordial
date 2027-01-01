import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { claraia, REEF_FOLK, reefFlock } from '../creature/south-china.ts';
import { reefSkin } from '../world/gogo-reef.ts';
import { PERMIAN } from '../world/south-china-reef.ts';
import { lampshell } from '../world/south-china.ts';
import type { Model } from '../ui/studio.ts';

/** Mostly shut, and open for a moment now and then. */
const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
/** Walks, and rolls up every ten seconds. */
const roll = (t: number) => Math.min(1, Math.max(0, Math.sin(t * 0.63) * 4 - 2.6));
/** The animals of the South China reef on the turntable, all at about one size. `open` holds the jaws at one place. */
const bodies = (open?: number): Record<string, () => Model> => Object.fromEntries(Object.entries(REEF_FOLK).map(([id, m]) => [id, (): Model => {
  const f = reefFlock(id, 1, 1.4), group = new THREE.Group(), y = 2.4; let t = 0; group.add(f.mesh);
  return { group, size: 4.4, mid: y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, m.long ?? 8, 0, m.pitch ?? 0.04, t * (m.beat ?? 4), m.effort ?? 0.6, open ?? (id === 'pseudophillipsia' ? roll(t) : gape(t)), 0, 0); } };
}]));
/** Something of the reef that stays where it is. */
const grown = (form: string, W: number, H: number, seed = 3): (() => Model) => () => { const group = new THREE.Group(), g = PERMIAN[form](seed, 1); g.setAttribute('hue', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.4), 1)); const m = new THREE.Mesh(g, reefSkin(512, true, 5, false, true, true)); m.scale.set(W, H, W); group.add(m); return { group, size: 4.6, mid: H * 0.5, live: () => {} }; };
export const southChinaModels = (_texture = 512, open?: number): Record<string, () => Model> => ({ ...bodies(open),
  claraia: () => { const f = claraia(1, 2), group = new THREE.Group(); group.add(f.mesh); return { group, size: 4.4, mid: 0.6, live: () => { f.set(0, { x: 0, y: 0.1, z: 0 }, 5, 0.4, -0.5, 0, 0, 0, 0, 0); } }; },
  sphinctozoan: grown('beads', 2.1, 3.4), permianlily: grown('lily', 1.3, 4.2), fenestrate: grown('lace', 2.4, 2.8),
  permianlamp: () => { const group = new THREE.Group(), m = new THREE.Mesh(lampshell(), new THREE.MeshStandardNodeMaterial({ vertexColors: false, roughness: 0.7, side: THREE.DoubleSide })); (m.material as THREE.MeshStandardNodeMaterial).colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); m.scale.setScalar(4.6); m.position.y = 0.3; group.add(m); return { group, size: 4.4, mid: 1.2, live: () => {} }; },
});
/** What built the reef, for a look at each shape. */
export const southChinaGrowth = (): Record<string, () => Model> => Object.fromEntries(Object.entries(PERMIAN).map(([id, make]) => [id, (): Model => {
  const group = new THREE.Group(), tall: Record<string, number> = { trunk: 3.6, lily: 3.4, mound: 1.2, shelf: 1.4 }, H = tall[id] ?? 2.4, W = id === 'trunk' ? 0.5 : id === 'lily' ? 1 : 1.5, skin = reefSkin(512, true, 5, false, true, true); [0, 1, 2, 3].forEach((i) => { const g = make(i < 2 ? 3 : 8, i % 2 ? 0 : 1); g.setAttribute('hue', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill([0.05, 0.05, 0.5, 0.5][i]), 1)); const m = new THREE.Mesh(g, skin); m.scale.set(W, H, W); m.position.set(0, 0.6, 0); m.rotation.y = i * 1.5; m.position.x = (i - 1.5) * W * 2.1; group.add(m); }); return { group, size: 7, mid: 2, live: () => {} };
}]));
