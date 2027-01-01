import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { Herd } from '../creature/flesh.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import { GliderArt, RIFT_COAT, RiftHide, type Hang, type RiftKind } from '../creature/rift-beasts.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import { BeastHide } from '../creature/redbed-beasts.ts';
import type { Model } from '../ui/studio.ts';
import { rooted, shaped } from '../world/garden.ts';
import { stonewort } from '../world/rift-deep.ts';
import * as flora from '../world/rift-plants.ts';
import { still, tree } from './plant-models.ts';
import { BEAST_COAT } from './texas-models.ts';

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
/** A large amphibian, drawn like its relative from Texas: of this one only scraps are known. */
const amphibian = (o: Posing) => (): Model => { const hide = new BeastHide('eryops'), herd = new Herd(hide, 1, BEAST_COAT.eryops), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8; return { group, size: 4.4, mid: 0, live: (dt) => { a.update(dt, { speed: 0.4, land: 0, ...o, at: { x: 0, y: 0, z: 0, yaw: 0 } }, () => -9); herd.show(0, a.stance, 1); } }; };
const small = (id: string, L: number) => (): Model => { const f: Flock = gulchFlock(id, 1, 1.6), group = new THREE.Group(); f.exact.add(0); group.add(f.mesh); let t = 0; return { group, size: 4.2, mid: 0, live: (dt) => { t += dt; f.set(0, { x: 0, y: 0, z: 0 }, L, 0, 0, t * 5, 0, 0, 0, 0.2); } }; };
const PLANTS: Record<string, () => Model> = {
  glossopteris: tree((k, s) => flora.glossopteris(k, s, 1)), conifer: tree((k, s) => flora.conifer(k, s, 0)), schizoneura: still(flora.schizoneura, 4.4, 2.6, [[0, 0, 5.4], [1.5, -1, 4.4], [-1.4, -0.8, 4.8]]), lepidopteris: still(flora.lepidopteris, 4.4, 1.9, [[0, 0, 4.6]]), thinnfeldia: still(flora.thinnfeldia, 4.4, 1.6, [[0, 0, 4.6]]), lycopod: still(flora.lycopod, 4.2, 2, [[0, 0, 4.4], [1.6, -1, 3.4], [-1.5, -0.7, 3.8]]),
  stonewort: still(stonewort, 4.2, 2, [[0, 0, 4.4], [1.4, -1, 3.6]], () => rooted([0.2, 0.18, 0.13], 0, 9)), riftbug: still((k) => flora.sitter(k), 4.2, 0.6, [[0, 0, 6]]),
  riftflyer: () => { const M = still((k) => flora.flyer(k), 4.4, 0.3, [[0, 0, 6]])(), w = new THREE.Mesh(shaped(flora.pinions(new Kit(1.2))), new THREE.MeshStandardNodeMaterial({ roughness: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.62, depthWrite: false, colorNode: attribute('tint', 'vec4') as any })), v = w.clone(); for (const o of [w, v]) { o.scale.setScalar(6); o.rotation.y = 0.4; M.group.add(o); } v.rotation.set(0, 0.4, Math.PI, 'YXZ'); let t = 0; M.live = (dt) => { t += dt; const a = 0.16 * Math.sin(t * 9); w.rotation.set(0, 0.4, a, 'YXZ'); v.rotation.set(0, 0.4, Math.PI - a, 'YXZ'); }; return M; },
};
export const madagascarModels = (_ = 512, o: Posing = {}): Record<string, () => Model> => ({ coelurosauravus: glider('coelurosauravus', o), youngcoelurosauravus: glider('youngcoelurosauravus', o), theriodont: walker('theriodont', o), riftamphibian: amphibian(o), atherstonia: small('kalops', 7), riftshrimp: small('shrimp', 6.5), ...PLANTS, oudenodon: walker('oudenodon', o), acerosodontosaurus: walker('acerosodontosaurus', o), claudiosaurus: swimmer('claudiosaurus', o), barasaurus: o.land ? walker('barasaurus', o) : swimmer('barasaurus', o), ...Object.fromEntries((['hovasaurus', 'younghovasaurus', 'thadeosaurus', 'youngthadeosaurus'] as RiftKind[]).map((k) => [k, k.endsWith('hovasaurus') ? swimmer(k, o) : walker(k, o)])) });
