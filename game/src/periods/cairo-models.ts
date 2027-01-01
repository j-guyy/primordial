import * as THREE from 'three/webgpu';
import { CAIRO, cairoFlock } from '../creature/cairo-fish.ts';
import type { Model } from '../ui/studio.ts';
import { attribute, uv } from 'three/tsl';
import { Kit } from '../creature/kit.ts';
import { aneurophyte, brush, crown, places, stem } from '../world/cairo-flora.ts';
import { shaped } from '../world/garden.ts';
import { mussel } from '../world/greenland-wild.ts';
import { fish } from './greenland-models.ts';
import { still } from './plant-models.ts';

/** The leaves of the trees, cut out of their straps as in the wood. */
const leaves = (): THREE.Material => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide, colorNode: attribute('tint', 'vec4') as any }), U = uv() as any, across = U.y.sub(0.5).abs().mul(2), row = U.x.mul(13).sub(across.mul(0.9)).fract().sub(0.5).abs().mul(2); m.maskNode = (attribute('tint', 'vec4') as any).w.greaterThan(0.5).not().or(row.lessThan(across.pow(0.7).mul(0.35).add(0.6))); return m; };
/** A whole tree with its trunk, `r` being how thick that is. */
const tree = (palm: boolean, r: number) => (): Model => { const group = new THREE.Group(), k = new Kit(1.2), S = 4.6, top = new THREE.Mesh(palm ? shaped(brush(k, 2)) : places(shaped(crown(k, 2)), k), palm ? new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide, colorNode: attribute('tint', 'vec4') as any }) : leaves()), bole = new THREE.Mesh(stem(false, palm), new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.95, side: THREE.DoubleSide })); top.scale.setScalar(S); bole.scale.set(r * S, S, r * S); group.add(top, bole); group.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return { group, size: 5, mid: palm ? 2.6 : 2.4 }; };

const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
/** The animals of the flooded wood on the turntable. `open` holds the jaws at one place. */
export const cairoModels = (_texture = 512, open?: number): Record<string, () => Model> => ({
  archaeopteris: tree(false, 0.018), eospermatopteris: tree(true, 0.06), aneurophytes: still(aneurophyte, 4.6, 2, [[0, 0, 4], [1.4, -1, 3.2], [-1.4, -0.8, 3.5]]), archanodon: still((k) => mussel(k), 4, 0.35, [[0, 0, 4]]),
  'cairo-lobefin': fish('eusthenodon', open === undefined ? () => ({ speed: 0.4 }) : () => ({ speed: 0.4, jaw: open })), ...Object.fromEntries(Object.entries(CAIRO).map(([id, m]) => [id, (): Model => {
  const f = cairoFlock(id, 1, 2), group = new THREE.Group(), y = 2.4; let t = 0; group.add(f.mesh);
  return { group, size: 4.4, mid: y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, m.long ?? 8, 0, m.pitch ?? 0.04, t * (m.beat ?? 4), m.effort ?? 0.6, open ?? (m.act === 'still' ? 0 : gape(t)), 0, 0); } };
}])) });
