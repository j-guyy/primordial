import * as THREE from 'three/webgpu';
import { mix, uniform, vec3, vec4 } from 'three/tsl';
import { bertie, type Kind } from './bertie.ts';
import type { ScorpionBody } from './scorpions.ts';

/** A sea scorpion on the last screen. Its whole shape is known from fossils, so only its colours drain away, and a dotted ring marks the eyes, which were studied on a relative. */
export class KnownScorpion {
  readonly group = new THREE.Group(); private bare = uniform(0); private kind: Kind; private body: ScorpionBody; private dots: THREE.InstancedMesh; private ink = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); private rings: [number, number, number][] = []; private was = 0;
  constructor(detail: number, id: 'eurypterus' | 'acutiramus' | 'proscorpius' = 'eurypterus') {
    this.kind = bertie(id, 1, detail); this.kind.troupe.room = 0; this.body = this.kind.animal() as ScorpionBody; this.body.swim = id === 'proscorpius' ? 0 : 1;
    const m = this.kind.troupe.mesh.material as THREE.MeshPhysicalNodeMaterial, col = m.colorNode as any, light = col.xyz.dot(vec3(0.3, 0.5, 0.2)); m.colorNode = (vec4 as any)(mix(col.xyz, (vec3 as any)(0.6, 0.55, 0.46).mul(light.mul(1.7).add(0.2)), this.bare as any), 1);
    // The eyes are the darkest part of the head shield.
    const g = this.kind.troupe.shape.geometry, p = g.attributes.position, c = g.attributes.aColor, b = g.attributes.aBone, head = this.body.places?.head ?? 1; /* its own eyes are known */ if (id !== 'proscorpius') for (const side of [-1, 1]) { const at: THREE.Vector3[] = []; for (let i = 0; i < p.count; i++) if (Math.round(b.getX(i)) === head && c.getX(i) < 0.045 && c.getY(i) < 0.045 && p.getX(i) * side > 0.01 && p.getY(i) > 0) at.push(new THREE.Vector3().fromBufferAttribute(p, i)); if (!at.length) continue; const box = new THREE.Box3().setFromPoints(at), o = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; this.rings.push([o.x + Math.cos(a) * (s.x * 0.5 + 0.007), box.max.y * 0.86, o.z + Math.sin(a) * (s.z * 0.5 + 0.007)]); } }
    this.ink.colorNode = vec4(1, 0.62, 0.2, 1); this.ink.opacityNode = this.bare as any; this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0026, 8, 6), this.ink, Math.max(1, this.rings.length)); this.dots.frustumCulled = false; this.group.add(this.kind.troupe.mesh, this.dots);
  }
  /** `bare`: 0 for the whole animal as it was played, 1 for what fossils show. */
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    const b = this.body, now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)); this.was = now; if (Math.abs(b.length - size) > size * 0.2) b.place(at.x, at.y, at.z, yaw); b.length = size; Object.assign(b, { x: at.x, y: at.y, z: at.z, yaw }); b.update(dt); this.kind.troupe.show(0, b.pose); this.bare.value = bare; this.dots.visible = bare > 0.02 && this.rings.length > 0;
    if (this.dots.visible) { const m = new THREE.Matrix4(); this.rings.forEach((r, i) => { const q = b.pose.out(b.places?.head ?? 1, r); m.makeScale(size, size, size).setPosition(q[0], q[1], q[2]); this.dots.setMatrixAt(i, m); }); this.dots.instanceMatrix.needsUpdate = true; }
  }
}
