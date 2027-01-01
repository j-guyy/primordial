import * as THREE from 'three/webgpu';
import { smooth } from '../core/noise.ts';
import { aside, gape, type Coil } from './reef-edge.ts';

const N = 40, GOLD = 0xe0a92c, BRIGHT = 0xffe27a, PALE = 0xd8f2ff;
/** A band between two radii, over the angles from -a to a round +z, lying flat. */
function band(a: number, inner: number, outer: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p: number[] = [], index: number[] = []; for (let i = 0; i <= N; i++) { const q = -a + (i / N) * 2 * a; for (const r of [inner, outer]) p.push(Math.sin(q) * r, 0, Math.cos(q) * r); if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); return g;
}
/** Shows on which side an ammonoid is open: a thin ring all round it, and a broad arc across the open side. Gold once a bite from where the player is now would get in. */
export class Gate {
  readonly root = new THREE.Group(); private ring: THREE.MeshBasicMaterial; private arc: THREE.MeshBasicMaterial; private now: THREE.MeshBasicMaterial; private front: THREE.Mesh; private wide = 0; private up = new THREE.Vector3(); private q = new THREE.Quaternion(); private spin = new THREE.Quaternion();
  constructor() { const paint = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); this.ring = paint(); this.arc = paint(); this.now = paint(); this.now.color.setHex(BRIGHT); this.front = new THREE.Mesh(band(1, 0.86, 1.12), this.arc); const all = new THREE.Mesh(band(Math.PI, 0.965, 1), this.ring); const full = new THREE.Mesh(band(Math.PI, 0.93, 1.05), this.now); for (const m of [all, this.front, full]) { m.frustumCulled = false; m.renderOrder = 3; this.root.add(m); } this.root.visible = false; }
  hide(): void { this.root.visible = false; }
  /** Only a thin ring, for something small that can be taken from any side. Bright gold once it is in reach. */
  spot(c: { x: number; y: number; z: number; size: number }, eye: THREE.Vector3, share: number, near: boolean): void { const far = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z), R = c.size * 0.75 + far * 0.018; this.up.set(eye.x - c.x, eye.y - c.y, eye.z - c.z).normalize(); this.root.position.set(c.x, c.y, c.z); this.root.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.up); this.root.scale.setScalar(R * this.glow(near, share)); this.arc.opacity = 0; this.ring.color.setHex(PALE); this.ring.opacity = near ? 0 : 0.5 * share; this.root.visible = true; }
  /** The broad, bright ring that says a bite would take it now. It beats, so that it can be told from plain gold by more than its color. */
  private glow(near: boolean, share: number): number { const beat = Math.sin(performance.now() * 0.014); this.now.opacity = near ? (0.82 + 0.18 * beat) * share : 0; return near ? 1 + 0.06 * beat : 1; }
  /** `from` is the body of the hunter and `eye` the lens. The plane leans towards the lens, so that it never shrinks to a line. `share` fades it. */
  show(c: Coil, from: { x: number; z: number }, eye: THREE.Vector3, share: number, near = false): boolean {
    const a = gape(c); if (a !== this.wide) { this.wide = a; this.front.geometry.dispose(); this.front.geometry = band(a, 0.86, 1.12); } const open = aside(c, from) < a, far = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z), dim = share * smooth(30, 75, far), R = c.size * 1.05 + far * 0.022;
    this.up.set(eye.x - c.x, 0, eye.z - c.z).normalize().multiplyScalar(0.75).setY(1).normalize(); this.q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.up).multiply(this.spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, c.yaw)); this.root.position.set(c.x, c.y, c.z); this.root.quaternion.copy(this.q); this.root.scale.setScalar(R * this.glow(near && open, dim));
    this.arc.color.setHex(open ? GOLD : PALE); this.ring.color.setHex(open ? GOLD : PALE); this.arc.opacity = (open ? 0.95 : 0.6) * dim; this.ring.opacity = (open ? 0.6 : 0.3) * dim; this.root.visible = true; return open;
  }
}
