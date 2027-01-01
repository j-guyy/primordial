import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { lerp, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { both, Kit, type P3 } from './kit.ts';

/** The cockroach-like insects of Garnett: a broad shield over the head, and leathery wings folded flat over the back, which the insects that only flew could not do. */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** One unit from head to the tips of the wings. Its belly lies at y = 0. */
function roach(k: Kit): Kit {
  const dark: P3 = [0.085, 0.045, 0.022], rust: P3 = [0.23, 0.1, 0.035], pale: P3 = [0.4, 0.23, 0.09];
  k.ball([0, 0.075, -0.06], [0.17, 0.07, 0.4], { color: dark }, 10, 14); k.surface(8, 16, (u, v) => { const a = (v - 0.5) * 2, w = 0.235 * Math.sin(0.35 + u * 2.1) ** 0.6; return [a * w, 0.165 - 0.075 * a * a - 0.03 * (1 - Math.sin(0.4 + u * 2.2)), 0.44 - u * 0.24]; }, { color: (u, v) => mix3(pale, mix3(rust, dark, 0.5 + 0.5 * Math.sin(v * 19)), smooth(1, 0.55, Math.abs(v - 0.5) * 2) * smooth(0, 0.2, u)) });
  k.ball([0, 0.07, 0.42], [0.075, 0.05, 0.06], { color: dark }, 8, 10);
  for (const s of [1, -1] as const) k.surface(20, 8, (u, v) => { const w = 0.215 * Math.sin(0.55 + u * 2.3) ** 0.55, x = s * (v * 1.12 - 0.12) * w; return [x, 0.168 - 0.06 * (x / 0.21) ** 2 + (s > 0 ? 0.008 : 0) - 0.05 * u * u, 0.22 - 0.74 * u]; }, { color: (u, v) => { const vein = Math.abs(Math.sin((v * 7 + u * 2.4 * (1 - v)) * Math.PI)) < 0.2 ? 0.55 : 0; return mix3(mix3(rust, pale, 0.35 * u + 0.25 * Math.sin(u * 17 + v * 5) ** 2), dark, vein + 0.3 * smooth(0.25, 0, v)); }, thin: 0.25 });
  both((s) => { k.tube([[s * 0.03, 0.09, 0.47], [s * 0.2, 0.17, 0.72], [s * 0.42, 0.1, 1.06]], (t) => 0.011 * (1.15 - t), { color: rust }, 9, 4); k.ball([s * 0.055, 0.08, 0.45], [0.02, 0.028, 0.026], { color: [0.01, 0.008, 0.006] }, 5, 6); k.tube([[s * 0.05, 0.07, -0.46], [s * 0.1, 0.07, -0.58]], (t) => 0.016 * (1.2 - t), { color: rust }, 3, 4);
    for (let i = 0; i < 3; i++) { const z = 0.24 - i * 0.14, a = (i - 0.8) * 0.9, l = 0.2 + i * 0.07; k.tube([[s * 0.1, 0.05, z], [s * (0.1 + l * 0.6), 0.1, z - a * l * 0.5], [s * (0.12 + l), 0.0, z - a * l * 1.1]], (t) => 0.021 * (1.15 - 0.85 * t), { color: mix3(rust, pale, 0.3) }, 8, 5); } }); return k;
}
/** All of them. They can sit on a trunk as well as on the ground. */
export class Roaches {
  readonly mesh: THREE.InstancedMesh; private n = 0; private M = new THREE.Matrix4(); private R = new THREE.Matrix4(); private at = new THREE.Vector3(); private s = new THREE.Vector3(); private q = new THREE.Quaternion(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3();
  constructor(most: number, low: boolean) { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.34, side: THREE.DoubleSide }), c = (attribute('tint', 'vec4') as any).xyz; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.14); this.mesh = new THREE.InstancedMesh(plain(roach(new Kit(low ? 0.6 : 1))), m, most); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  /** On bark that faces `turn`, with its head up and a little to one side. */
  show(x: number, y: number, z: number, turn: number, size: number, lean: number): void { if (this.n >= this.mesh.instanceMatrix.count) return; this.y.set(Math.sin(turn), 0, Math.cos(turn)); this.z.set(Math.cos(turn) * Math.sin(lean), Math.cos(lean), -Math.sin(turn) * Math.sin(lean)); this.x.crossVectors(this.y, this.z); this.q.setFromRotationMatrix(this.R.makeBasis(this.x, this.y, this.z)); this.mesh.setMatrixAt(this.n++, this.M.compose(this.at.set(x, y, z), this.q, this.s.setScalar(size))); }
  /** On the ground. */
  flat(x: number, y: number, z: number, yaw: number, size: number): void { if (this.n >= this.mesh.instanceMatrix.count) return; this.q.setFromAxisAngle(this.y.set(0, 1, 0), yaw); this.mesh.setMatrixAt(this.n++, this.M.compose(this.at.set(x, y, z), this.q, this.s.setScalar(size))); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
