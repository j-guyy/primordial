import * as THREE from 'three/webgpu';
import { mix, uniform, vec3, vec4 } from 'three/tsl';
import { Herd } from '../creature/flesh.ts';
import { Sprawler, SKIN, WalkerHide } from '../creature/joggins-walkers.ts';
import type { Turning } from '../creature/known-body.ts';
import { JointedBones } from '../creature/jointed-bones.ts';
import { LooseBones } from '../creature/loose-bones.ts';
import type { Rock } from '../ui/fossil.ts';

/** An animal of Joggins on the last screen: it walks on the spot, and the colours that nobody knows drain away. */
class KnownWalker implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private herd: Herd; private art: Sprawler; private was = 0;
  constructor(id: 'hylonomus' | 'dendrerpeton', high: boolean) {
    const hide = new WalkerHide(id, 0, high ? 1.8 : 1); this.art = new Sprawler(hide); this.herd = new Herd(hide, 1, SKIN[id]); this.herd.room = 0; const m = this.herd.mesh.material as THREE.MeshPhysicalNodeMaterial, c = m.colorNode as any, bare = this.bare as any; m.colorNode = (vec4 as any)(mix(c.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(c.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.6).add(0.2)), bare), 1); this.group.add(this.herd.mesh);
  }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)), s = this.art.stance; this.was = now; s.length = size; this.art.reset(); this.art.update(dt, { x: at.x, y: at.y, z: at.z, yaw }, () => at.y - size * 0.06); s.place.set(at.x, at.y, at.z); this.herd.show(0, s, 0); this.bare.value = bare; }
}
/** The sand that filled a hollow tree, as stone: a block out of its foot, with loose bones and charcoal on it. Dendrerpeton lies whole in a boulder from the beach. */
export const SANDSTONE: Rock = {
  drawn: { hylonomus: 21, dendrerpeton: 11 }, sideways: new Set(), soft: new Set(), relief: { hylonomus: 0.62, dendrerpeton: 0.62 }, face: [[0.17, 0.15, 0.12], [0.36, 0.325, 0.265]], edge: [[0.11, 0.1, 0.08], [0.34, 0.3, 0.24]], stain: [0.3, 0.19, 0.1], film: [[0.012, 0.011, 0.011], [0.66, 0.53, 0.36]], shine: 0.02, floor: [[0.12, 0.1, 0.085], [0.3, 0.26, 0.22]], hills: true, rise: 0.3, turns: true, halo: 0.22,
  press(scene, remains, size) { if (remains.id !== 'dendrerpeton') { scene.add(new LooseBones(size, 5.4, true).group); return; } const o = new JointedBones(size, true).group; o.rotation.y = 2.5; scene.add(o); },
  known: (id, high) => new KnownWalker(id as 'hylonomus', high),
};
