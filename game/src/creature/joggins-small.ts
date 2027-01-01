import * as THREE from 'three/webgpu';
import { attribute, float, positionGeometry, vec4 } from 'three/tsl';
import { lerp, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { both, Kit, type P3 } from './kit.ts';

/** The small animals of Joggins that are drawn many at a time: insects and millipedes. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** One unit from head to tail. */
function insectBody(k: Kit, winged: boolean): Kit {
  const dark: P3 = winged ? [0.13, 0.08, 0.045] : [0.2, 0.12, 0.06], pale: P3 = winged ? [0.34, 0.22, 0.1] : [0.44, 0.28, 0.13]; k.tube([[0, 0.02, -0.5], [0, 0.02, -0.2], [0, 0.035, 0.1], [0, 0.03, 0.3]], (t) => (winged ? 0.042 : 0.095) * Math.sin(0.35 + t * 2.1) * (1 + 0.1 * Math.sin(t * 62)), { color: (t) => mix3(dark, pale, 0.5 + 0.5 * Math.sin(t * 62)) }, 30, 9, 0.8);
  k.ball([0, 0.045, 0.24], [winged ? 0.075 : 0.11, 0.06, 0.13], { color: dark }, 9, 12); k.ball([0, 0.035, 0.42], [0.06, 0.045, 0.06], { color: pale }, 8, 10); both((s) => { k.ball([s * 0.048, 0.05, 0.43], [0.027, 0.03, 0.034], { color: [0.02, 0.015, 0.012] }, 6, 8); k.tube([[s * 0.02, 0.05, 0.47], [s * 0.1, 0.09, 0.64], [s * 0.2, 0.06, 0.82]], (t) => 0.007 * (1.2 - t), { color: dark }, 7, 4); k.tube([[s * 0.02, 0.03, -0.47], [s * 0.07, 0.04, -0.72], [s * 0.15, 0.02, -1.02]], (t) => 0.008 * (1.2 - t), { color: dark }, 7, 4);
    for (let i = 0; i < 3; i++) { const z = 0.33 - i * 0.1, a = (i - 1) * 0.75, l = 0.22 + i * 0.05; k.tube([[s * 0.04, 0.02, z], [s * (0.04 + l * 0.55), 0.09, z - a * l * 0.5], [s * (0.05 + l), -0.07, z - a * l]], (t) => 0.014 * (1.1 - 0.7 * t), { color: mix3(dark, pale, 0.4) }, 8, 5); } }); k.tube([[0, 0.0, 0.46], [0, -0.05, 0.5], [0, -0.09, 0.5]], (t) => 0.014 * (1 - 0.6 * t), { color: dark }, 4, 5); // a beak for sucking, as its whole group had
  if (!winged) both((s) => k.surface(8, 6, (u, v) => [s * (0.03 + 0.1 * v * Math.sin(0.5 + u * 2.3)), 0.085 - 0.05 * v * v, 0.24 - 0.36 * u], { color: (u) => mix3(pale, dark, 0.3 + 0.5 * u) })); return k;
}
/** One pair of wings on one side, held straight out: they could not be folded back. Dark bands cross them. */
function wings(k: Kit, s: 1 | -1): Kit { for (const [z, lean, l, w] of [[0.3, 0.16, 1.02, 0.24], [0.17, -0.2, 0.96, 0.27]]) k.surface(22, 7, (u, v) => { const wide = w * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.85 * u) ** 0.85) ** 0.6, f = v - 0.28; return [s * (0.03 + l * u), 0.012 * Math.sin(v * 9) + 0.03 * Math.sin(u * 2), z + lean * u - f * wide]; }, { color: (u, v) => { const band = Math.max(smooth(0.06, 0, Math.abs(u - 0.34 - 0.03 * Math.sin(v * 7)) - 0.035), smooth(0.06, 0, Math.abs(u - 0.62 + 0.03 * Math.sin(v * 6)) - 0.05), smooth(0.86, 0.95, u)), vein = Math.abs(Math.sin(v * Math.PI * 5.5)) < 0.16 ? 0.5 : 0; return mix3(mix3([0.62, 0.5, 0.3], [0.3, 0.2, 0.1], vein), [0.09, 0.05, 0.03], band * 0.9); }, thin: 0.8 }); return k; }
const stuff = (rough: number, glow: number) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: THREE.DoubleSide }), c = (attribute('tint', 'vec4') as any).xyz; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(glow); return m; };
const batch = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; return o; };
/** Insects of one sort. Between `begin` and `end`, `show` adds one. */
export class Bugs {
  readonly group = new THREE.Group(); private body: THREE.InstancedMesh; private pair: THREE.InstancedMesh[]; private n = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private w = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, winged: boolean, low: boolean) { this.body = batch(plain(insectBody(new Kit(low ? 0.5 : 1), winged)), stuff(0.45, 0.05), most); this.pair = winged ? ([1, -1] as const).map((s) => batch(plain(wings(new Kit(low ? 0.6 : 1), s)), stuff(0.3, 0.16), most)) : []; this.group.add(this.body, ...this.pair); }
  begin(): void { this.n = 0; }
  /** `up` is 1 in flight. */
  show(x: number, y: number, z: number, yaw: number, size: number, up: number, t: number): void { if (this.n >= this.body.instanceMatrix.count) return; this.at.set(x, y, z); this.s.setScalar(size); this.q.setFromEuler(this.e.set(up * -0.15, yaw, 0)); this.body.setMatrixAt(this.n, this.M.compose(this.at, this.q, this.s)); const beat = up ? Math.sin(t * 92) * 0.85 + 0.1 : 0.06 + 0.05 * Math.sin(t * 1.3); this.pair.forEach((o, i) => o.setMatrixAt(this.n, this.M.compose(this.at, this.w.copy(this.q).multiply(ROLL.setFromAxisAngle(Z, (i ? -1 : 1) * beat)), this.s))); this.n++; }
  end(): void { for (const o of [this.body, ...this.pair]) { o.count = this.n; o.visible = this.n > 0; o.instanceMatrix.needsUpdate = true; } }
}
const ROLL = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
/** One ring of a millipede with its two pairs of legs, one unit wide. */
function ring(k: Kit): Kit { const dark: P3 = [0.045, 0.028, 0.02], red: P3 = [0.34, 0.12, 0.05]; k.surface(7, 20, (u, v) => { const a = v * TAU, r = 0.47 * (0.86 + 0.14 * Math.sin(u * Math.PI)) * (u > 0.8 ? 1.05 : 1); return [Math.cos(a) * r, Math.sin(a) * r * 0.86 + 0.12, 0.3 - u * 0.62]; }, { color: (u, v) => mix3(dark, red, smooth(0.72, 0.86, u) * 0.9 + 0.25 * smooth(0.1, 0, Math.abs(Math.sin(v * TAU)) - 0.05) * (Math.cos(v * TAU) ** 2)) });
  both((s) => { for (const z of [0.12, -0.14]) k.tube([[s * 0.16, -0.2, z], [s * 0.5, -0.12, z + 0.04], [s * 0.72, -0.34, z + 0.08]], (t) => 0.05 * (1.1 - 0.8 * t), { color: [0.5, 0.3, 0.13] }, 5, 4); }); return k; }
function front(k: Kit): Kit { k.ball([0, 0.08, 0.02], [0.44, 0.38, 0.36], { color: [0.2, 0.075, 0.04] }, 9, 14); both((s) => { k.ball([s * 0.3, 0.2, 0.2], [0.07, 0.08, 0.08], { color: [0.01, 0.01, 0.01] }, 5, 7); k.tube([[s * 0.16, 0.08, 0.3], [s * 0.34, 0.02, 0.62], [s * 0.42, -0.16, 0.86]], (t) => 0.05 * (1.1 - 0.5 * t), { color: [0.42, 0.24, 0.1] }, 6, 5); }); return k; }
/** All millipedes, ring by ring. */
export class Rings {
  readonly mesh = new THREE.Group(); private ring: THREE.InstancedMesh; private head: THREE.InstancedMesh; private n = 0; private h = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, low: boolean) { const m = stuff(0.28, 0.05); m.roughnessNode = float(0.28).add((positionGeometry as any).y.mul(0)); this.ring = batch(plain(ring(new Kit(low ? 0.5 : 1))), m, most * 40); this.head = batch(plain(front(new Kit(low ? 0.5 : 1))), m, most); this.mesh.add(this.ring, this.head); }
  begin(): void { this.n = this.h = 0; }
  /** Rings from the head back, each `wide` across. A wave runs along the legs while it walks. */
  show(at: { x: number; y: number; z: number; yaw: number }[], wide: number, t: number, go: number): void { at.forEach((p, i) => { const thin = 1 - 0.45 * smooth(at.length - 4, at.length, i), o = i ? this.ring : this.head, k = i ? this.n++ : this.h++; if (k >= o.instanceMatrix.count) return; this.q.setFromEuler(this.e.set(0, p.yaw + 0.16 * go * Math.sin(t * 3 - i * 0.9), 0.12 * go * Math.sin(t * 3 - i * 0.9))); o.setMatrixAt(k, this.M.compose(this.at.set(p.x, p.y + wide * 0.4, p.z), this.q, this.s.setScalar(wide * thin))); }); }
  end(): void { this.ring.count = Math.min(this.n, this.ring.instanceMatrix.count); this.head.count = this.h; for (const o of [this.ring, this.head]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } }
}
