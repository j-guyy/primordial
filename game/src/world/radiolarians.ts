import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { Kit, type P3 } from '../creature/kit.ts';
import { plain } from './orsten.ts';

/** Radiolarians: single cells with a round, pored shell of glass and fine spines. They are drawn far larger than they were, or nobody could see them. */
export class Balls {
  readonly mesh: THREE.InstancedMesh; private n = 0; private M = new THREE.Matrix4(); private at = new THREE.Vector3(); private turn = new THREE.Quaternion(); private size = new THREE.Vector3(); private axis = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
  constructor(count: number) {
    const k = new Kit(0.7), pale: P3 = [0.86, 0.6, 0.27]; k.ball([0, 0, 0], [0.62, 0.62, 0.62], { color: (u, v) => { const q = 0.55 + 0.45 * Math.abs(Math.sin(u * 16) * Math.sin(v * 25)); return [pale[0] * q, pale[1] * q, pale[2] * q]; } }, 9, 12);
    for (let i = 0; i < 9; i++) { const u = 1 - (2 * i + 1) / 9, a = i * 2.4, r = Math.sqrt(1 - u * u), d: P3 = [Math.cos(a) * r, u, Math.sin(a) * r]; k.tube([[d[0] * 0.55, d[1] * 0.55, d[2] * 0.55], [d[0] * 0.9, d[1] * 0.9, d[2] * 0.9], [d[0] * 1.3, d[1] * 1.3, d[2] * 1.3]], (t) => 0.07 * (1 - 0.85 * t), { color: pale }, 3, 4); }
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, side: THREE.DoubleSide }), hue = (attribute('tint', 'vec4') as any).xyz; m.colorNode = vec4(hue, 1); m.emissiveNode = hue.mul(0.22); this.mesh = new THREE.InstancedMesh(plain(k), m, count); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, size: number, turn: number): void { if (this.n >= this.mesh.instanceMatrix.count) return; this.mesh.setMatrixAt(this.n++, this.M.compose(this.at.set(x, y, z), this.turn.setFromAxisAngle(this.axis, turn), this.size.setScalar(size))); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = true; }
}
