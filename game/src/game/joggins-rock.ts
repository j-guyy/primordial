import * as THREE from 'three/webgpu';
import { mix, uniform, vec3, vec4 } from 'three/tsl';
import { joints, Plated } from '../creature/arthropleura.ts';
import { trackway } from '../creature/trackway.ts';
import { Path } from './long-body.ts';
import { Herd } from '../creature/flesh.ts';
import { Sprawler, SKIN, WalkerHide } from '../creature/joggins-walkers.ts';
import type { Turning } from '../creature/known-body.ts';
import { JointedBones } from '../creature/jointed-bones.ts';
import { LooseBones } from '../creature/loose-bones.ts';
import type { Rock } from '../ui/fossil.ts';

/** An animal on the last screen: it walks on the spot, and the colours that nobody knows drain away. */
export class KnownWalker implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private herd: Herd; private art: Sprawler; private was = 0;
  constructor(id: 'hylonomus' | 'dendrerpeton' | 'petrolacosaurus' | 'haptodus', high: boolean) {
    const hide = new WalkerHide(id, 0, high ? 1.8 : 1); this.art = new Sprawler(hide); this.herd = new Herd(hide, 1, SKIN[id]); this.herd.room = 0; const m = this.herd.mesh.material as THREE.MeshPhysicalNodeMaterial, c = m.colorNode as any, bare = this.bare as any; m.colorNode = (vec4 as any)(mix(c.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(c.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.6).add(0.2)), bare), 1); this.group.add(this.herd.mesh);
  }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)), s = this.art.stance; this.was = now; s.length = size; this.art.reset(); this.art.update(dt, { x: at.x, y: at.y, z: at.z, yaw }, () => at.y - size * 0.06); s.place.set(at.x, at.y, at.z); this.herd.show(0, s, 0); this.bare.value = bare; }
}
/** Arthropleura on the last screen: it walks on the spot, along a line that bends a little. */
class KnownPlated implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private body: Plated; private path = new Path(); private t = 0; private was = 0;
  constructor(high: boolean) { this.body = new Plated(1, 30, high ? 1.3 : 0.8); const seen = new Set<THREE.Material>(); this.group.add(this.body.group); this.body.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshPhysicalNodeMaterial | undefined; if (!m || seen.has(m)) return; seen.add(m); const c = m.colorNode as any; m.colorNode = (vec4 as any)(mix(c.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(c.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.9).add(0.16)), this.bare as any), 1); }); }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)), L = Math.max(0.01, size); this.was = now; this.t += dt; this.bare.value = bare; this.path.lay(0, L * 0.5, 0, L); this.path.points.forEach((p) => { p.x = 0.035 * L * Math.sin((p.z / L) * 5 + this.t * 0.9); }); this.path.turn(yaw, { x: 0, z: 0 }); this.path.shift(at.x, at.z); this.body.begin(); this.body.show(joints(this.path, () => at.y - size * 0.03, L), L, this.t * L * 0.16, 0, this.t); this.body.end(); }
}
/** The sand that filled a hollow tree, as stone: a block out of its foot, with loose bones and charcoal on it. Dendrerpeton lies whole in a boulder from the beach, and of Arthropleura there is only the trail. */
export const SANDSTONE: Rock = {
  drawn: { hylonomus: 21, dendrerpeton: 11, arthropleura: 19 }, sideways: new Set(), soft: new Set(), relief: { hylonomus: 0.62, dendrerpeton: 0.62, arthropleura: 1.5 }, films: { arthropleura: [[0.035, 0.028, 0.02], [0.34, 0.29, 0.22]] }, span: { arthropleura: 9.4 }, face: [[0.17, 0.15, 0.12], [0.36, 0.325, 0.265]], edge: [[0.11, 0.1, 0.08], [0.34, 0.3, 0.24]], stain: [0.3, 0.19, 0.1], film: [[0.012, 0.011, 0.011], [0.66, 0.53, 0.36]], shine: 0.02, floor: [[0.12, 0.1, 0.085], [0.3, 0.26, 0.22]], hills: true, rise: 0.3, turns: true, halo: 0.22,
  press(scene, remains, size) { if (remains.id === 'arthropleura') { const o = trackway(size, 13.2, 0.07, new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.8 })); o.rotation.y = 1.05; scene.add(o); return; } if (remains.id !== 'dendrerpeton') { scene.add(new LooseBones(size, 5.4, true).group); return; } const o = new JointedBones(size, true).group; o.rotation.y = 2.5; scene.add(o); },
  known: (id, high) => (id === 'arthropleura' ? new KnownPlated(high) : new KnownWalker(id as 'hylonomus', high)),
};
