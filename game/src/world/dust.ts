import * as THREE from 'three/webgpu';
import { cameraPosition, instancedBufferAttribute, smoothstep, uv, vec3, vec4 } from 'three/tsl';

/** Soft round specks that are moved one by one: food, silt and smells. */
export class Dust {
  readonly mesh: THREE.Sprite; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; readonly count: number; private used = 0; private shown = 0;
  /** `near` is how close to the lens one fades away, and `soft` how blurred its edge is. */
  constructor(count: number, o: { near: any; soft?: number; fog?: boolean; tall?: number }) {
    this.count = count; const make = () => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.a = make(); this.b = make();
    const a = instancedBufferAttribute(this.a) as any, b = instancedBufferAttribute(this.b) as any, m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }); m.fog = o.fog ?? true;
    m.positionNode = a.xyz; m.scaleNode = (o.tall ? vec3(a.w, a.w.mul(o.tall), 1) : a.w) as any; m.colorNode = vec4(b.xyz, 1); m.opacityNode = smoothstep(0.5, o.soft ?? 0.08, uv().sub(0.5).length()).mul(b.w).mul(smoothstep(o.near.mul(0.4), o.near, a.xyz.sub(cameraPosition).length()));
    this.mesh = new THREE.Sprite(m as any); this.mesh.count = count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  /** Adds one more. Those that would not be seen are left out. */
  add(x: number, y: number, z: number, size: number, c: readonly number[], alpha: number): void { if (alpha < 0.006 || this.used >= this.count) return; const A = this.a.array as Float32Array, B = this.b.array as Float32Array, k = this.used++ * 4; A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = size; B[k] = c[0]; B[k + 1] = c[1]; B[k + 2] = c[2]; B[k + 3] = alpha; }
  /** Draws what was added since the last time. */
  send(): void { const n = this.used; this.used = 0; if (!n && !this.shown) { this.mesh.visible = false; return; } this.shown = n; this.mesh.visible = n > 0; this.mesh.count = Math.max(1, n); this.a.needsUpdate = this.b.needsUpdate = true; }
}
