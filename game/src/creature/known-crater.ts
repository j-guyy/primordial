import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, varying, vec3, vec4 } from 'three/tsl';
import { craterFlock } from './iowa.ts';
import { dotted, Known, scatter, stays } from './known.ts';
import type { Turning } from './known-body.ts';
import { pentecopterusTroupe, type PentecopterusBody } from './pentecopterus.ts';
import type { Troupe } from './rig.ts';

/** Iowagnathus on the last screen: only the toothed parts in its mouth stay. */
function knownTeeth(detail: number): Turning { const f = craterFlock('iowagnathus', 1, detail), g = f.mesh.geometry, act = g.attributes.aMove; g.userData.made = Array.from({ length: g.attributes.position.count }, (_, i) => (act.getX(i) === 0 ? 1 : 0)); return new Known(f, {}); }

/** Pentecopterus: everything is known but the top of the head shield, with the eyes on it. */
class KnownPentecopterus implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private troupe: Troupe; private body: PentecopterusBody; private dots: THREE.InstancedMesh; private at: THREE.Vector3[]; private was = 0;
  constructor(detail: number) {
    const one = pentecopterusTroupe(1, detail); this.troupe = one.troupe; this.troupe.room = 0; this.body = one.animal(); const g = this.troupe.mesh.geometry, p = g.attributes.position, b = g.attributes.aBone, head = this.body.places.head, flags = new Float32Array(p.count), v = new THREE.Vector3(), all: THREE.Vector3[] = [];
    for (let i = 0; i < p.count; i++) if (Math.round(b.getX(i)) === head && p.getY(i) > 0) { flags[i] = 1; all.push(v.fromBufferAttribute(p, i).clone()); } this.at = [...scatter(all, 0.0085)];
    // Graphics cards promise only eight buffers, so the marks share one with the bones.
    const pair = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) pair.set([b.getX(i), flags[i]], i * 2); const both = new THREE.InterleavedBuffer(pair, 2); g.setAttribute('aBone', new THREE.InterleavedBufferAttribute(both, 1, 0)); g.setAttribute('aMade', new THREE.InterleavedBufferAttribute(both, 1, 1));
    const m = this.troupe.mesh.material as THREE.MeshPhysicalNodeMaterial, bare = this.bare as any, col = m.colorNode as any, light = col.xyz.dot(vec3(0.3, 0.5, 0.2)); m.colorNode = (vec4 as any)(mix(col.xyz, (vec3 as any)(0.6, 0.55, 0.46).mul(light.mul(1.7).add(0.2)), bare), 1); (m as any).maskNode = (varying(attribute('aMade', 'float') as any) as any).lessThan(0.5).or(stays(bare));
    this.dots = dotted(this.at, bare, 0.0022); this.group.add(this.troupe.mesh, this.dots);
  }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    const b = this.body, now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)); this.was = now; if (Math.abs(b.length - size) > size * 0.2) b.place(at.x, at.y, at.z, yaw); Object.assign(b, { length: size, x: at.x, y: at.y, z: at.z, yaw, swim: 1, reach: 0.3 }); b.update(dt); this.troupe.show(0, b.pose); this.bare.value = bare; this.dots.visible = bare > 0.02; if (!this.dots.visible) return;
    const m = new THREE.Matrix4(); this.at.forEach((r, i) => { const q = b.pose.out(b.places.head, [r.x, r.y, r.z]); m.makeScale(size, size, size).setPosition(q[0], q[1], q[2]); this.dots.setMatrixAt(i, m); }); this.dots.instanceMatrix.needsUpdate = true;
  }
}
export const knownCrater = (id: string, high: boolean): Turning => (id === 'pentecopterus' ? new KnownPentecopterus(high ? 2 : 1.3) : knownTeeth(high ? 2.4 : 1.6));
