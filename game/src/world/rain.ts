import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, smoothstep, uniform, vec4 } from 'three/tsl';

/** Rain round the lens. The drops hang in a box that comes along with it, so a few hundred of them fill any place. `size` is the side of the box, in the units of the level. */
export class Rain {
  readonly mesh: THREE.LineSegments; private on = uniform(0); private gone = uniform(new THREE.Vector3()); private way = uniform(new THREE.Vector3(0, -1, 0)); private glow = uniform(0.5); private size: number;
  constructor(size: number, count: number, long: number) {
    this.size = size; const base = new Float32Array(count * 6), end = new Float32Array(count * 2); for (let i = 0; i < count; i++) { const p = [Math.random() * size, Math.random() * size, Math.random() * size]; base.set([...p, ...p], i * 6); end[i * 2 + 1] = 0.6 + 0.8 * Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1)); const m = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), at = attribute('position', 'vec3') as any, e = attribute('end', 'float') as any, rel = at.add(this.gone).sub(cameraPosition).mod(size).sub(size / 2) as any;
    m.positionNode = (cameraPosition as any).add(rel).sub((this.way as any).mul(e.mul(long))); m.colorNode = vec4((vec4 as any)(0.75, 0.83, 0.95, 1).xyz.mul(this.glow), 1); m.opacityNode = smoothstep(size * 0.5, size * 0.2, rel.length()).mul(smoothstep(size * 0.02, size * 0.08, rel.length())).mul(this.on).mul(e.greaterThan(0).select(float(0.55), float(0.15))) as any;
    this.mesh = new THREE.LineSegments(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  /** `hard` from 0 to 1, the wind in units per second, and how bright the drops are just now. */
  update(dt: number, hard: number, x = 0, z = 0, speed = this.size * 1.6, glow = 0.5): void { this.on.value = hard; this.glow.value = glow; this.mesh.visible = hard > 0.01; if (!this.mesh.visible) return; const w = this.way.value as THREE.Vector3, o = this.gone.value as THREE.Vector3, s = this.size; w.set(x, -speed, z); o.addScaledVector(w, dt); o.set(((o.x % s) + s) % s, ((o.y % s) + s) % s, ((o.z % s) + s) % s); w.normalize(); }
}
