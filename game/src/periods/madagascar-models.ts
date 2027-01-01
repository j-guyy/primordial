import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import { GliderArt, RIFT_COAT, RiftHide, type Hang, type RiftKind } from '../creature/rift-beasts.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the rift lake, as they stand on their cards and on the sheets of tools/models.cjs (there `pose=air`, `stem` or `ground`, with `speed`, `flare`, `bank`, `facing` and `jaw`). */
export interface Posing extends Partial<Pacing> { pose?: string; flare?: number; bank?: number; facing?: number; pitch?: number }
const glider = (kind: RiftKind, o: Posing) => (): Model => {
  const hide = new RiftHide(kind), herd = new Herd(hide, 1, RIFT_COAT[kind]), art = new GliderArt(hide, herd, 0, false), group = new THREE.Group(), L = 8, air = (o.pose ?? 'air') === 'air', on = o.pose === 'stem'; let t = 0, h = 0; group.add(herd.mesh, art.wings.mesh);
  if (on) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 30, 24), new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.95 })); m.receiveShadow = true; group.add(m); }
  return { group, size: air ? 4.6 : 4.4, mid: on ? 0 : air ? 0.6 : 0.6, live: (dt) => {
    t += dt; h += (o.speed ?? 0) * L * dt; const go: Hang = { x: 0, y: air ? 0.6 : 0, z: on ? 1.6 : 0, yaw: 0, pitch: o.pitch ?? (air ? 0.1 * Math.sin(t * 1.4) : 0), bank: o.bank ?? (air ? 0.25 * Math.sin(t) : 0), speed: (o.speed ?? 0) * L, open: air ? 1 : 0, flare: o.flare ?? 0, jaw: o.jaw ?? 0, look: o.look, nod: o.nod, stem: on ? { a: 0, r: 1.6, facing: o.facing ?? 0, ax: 0, az: 0, h } : undefined };
    art.show(dt, L, go, () => 0);
  } };
};
const walker = (kind: RiftKind, o: Posing) => (): Model => { const hide = new RiftHide(kind), herd = new Herd(hide, 1, RIFT_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8; return { group, size: 4.4, mid: 1.5, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } }; };
const swimmer = (kind: RiftKind, o: Posing) => (): Model => { const hide = new RiftHide(kind), herd = new Herd(hide, 1, RIFT_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8; return { group, size: 4.4, mid: 0, live: (dt) => { a.update(dt, { speed: 0.9, land: 0, ...o, at: { x: 0, y: 0, z: 0, yaw: 0 } }, () => -9); herd.show(0, a.stance, 1); } }; };
export const madagascarModels = (_ = 512, o: Posing = {}): Record<string, () => Model> => ({ coelurosauravus: glider('coelurosauravus', o), youngcoelurosauravus: glider('youngcoelurosauravus', o), theriodont: walker('theriodont', o), ...Object.fromEntries((['hovasaurus', 'younghovasaurus', 'thadeosaurus', 'youngthadeosaurus'] as RiftKind[]).map((k) => [k, k.endsWith('hovasaurus') ? swimmer(k, o) : walker(k, o)])) });
