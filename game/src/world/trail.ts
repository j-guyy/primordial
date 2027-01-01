import * as THREE from 'three/webgpu';
import { positionGeometry, smoothstep, vec4 } from 'three/tsl';
import { WIDE } from '../creature/arthropleura.ts';
import type { Path } from '../game/long-body.ts';

/** The trail of a large Arthropleura in soft ground: two rows of close prints, as in the trackway called Diplichnites. */
const MOST = 1400;
export class Trail {
  readonly mesh: THREE.InstancedMesh; private next = 0; private at = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor() {
    const g = new THREE.PlaneGeometry(2, 2, 3, 3).rotateX(-Math.PI / 2), m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), p = positionGeometry as any, d = (p.x.mul(p.x).add(p.z.mul(p.z)) as any).sqrt(); m.colorNode = vec4(0.03, 0.022, 0.014, 1); m.opacityNode = smoothstep(1, 0.5, d).mul(0.85) as any; this.mesh = new THREE.InstancedMesh(g, m, MOST); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.clear();
  }
  clear(): void { this.mesh.count = 0; this.next = 0; this.at = 0; this.mesh.visible = false; }
  /** Presses the feet of its last segments into the ground for as far as it has walked since. */
  walk(walked: number, path: Path, L: number, ground: (x: number, z: number) => number): void {
    const step = L * 0.021; if (walked < this.at - L) this.at = walked; let n = 0; while (walked - this.at > step && n++ < 12) { this.at += step; const d = L * 0.8 + (walked - this.at), b = path.at(Math.min(d, L * 1.15)), c = Math.cos(b.yaw), s = Math.sin(b.yaw), i = Math.round(this.at / step); for (const k of [-1, 1]) { const w = k * L * (WIDE * 0.44 + 0.018 * (i % 3)), x = b.x + c * w, z = b.z - s * w; this.mesh.setMatrixAt(this.next, this.M.compose(this.v.set(x, ground(x, z) + 0.3, z), this.q.setFromEuler(this.e.set(0, b.yaw + k * 0.5, 0)), this.s.set(L * 0.018, 1, L * 0.0082))); this.next = (this.next + 1) % MOST; this.mesh.count = Math.max(this.mesh.count, this.next); } } if (n) { this.mesh.visible = true; this.mesh.instanceMatrix.needsUpdate = true; }
  }
}
