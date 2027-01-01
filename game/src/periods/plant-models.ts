import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { Kit } from '../creature/kit.ts';
import type { Model } from '../ui/studio.ts';
import { shaped } from '../world/garden.ts';
import * as flora from '../world/rift-plants.ts';

/** Plants and insects in the colours of their own leaves and shells. `set`: where each stands, and how large it is. */
export const still = (make: (k: Kit, s: number) => Kit, size: number, mid: number, set: [number, number, number][], skin?: () => THREE.Material) => (): Model => {
  const group = new THREE.Group(), g = shaped(make(new Kit(1.2), 2)), m = skin?.() ?? new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide, colorNode: attribute('tint', 'vec4') as any }); g.setAttribute('grow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1.0006), 1));
  for (const [x, z, s] of set) { const o = new THREE.Mesh(g, m); o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 2 + 0.4; o.castShadow = o.receiveShadow = true; group.add(o); } return { group, size, mid };
};
/** A tree with its stem. */
export const tree = (crown: (k: Kit, s: number) => Kit) => (): Model => { const M = still(crown, 4.6, 3.7, [[0, 0, 7.4]])(), t = new THREE.Mesh(flora.bole(20, 14), new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.95 })); t.scale.setScalar(7.4); t.castShadow = true; M.group.add(t); return M; };
