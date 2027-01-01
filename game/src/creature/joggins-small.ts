import * as THREE from 'three/webgpu';
import { attribute, float, positionGeometry, vec4 } from 'three/tsl';
import { lerp, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { both, Kit, type P3 } from './kit.ts';

/** The small animals of Joggins that are drawn many at a time: insects and millipedes. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** One unit from head to tail. */
function insectBody(k: Kit, winged: boolean, trail = 1): Kit {
  const dark: P3 = winged ? [0.13, 0.08, 0.045] : [0.26, 0.17, 0.08], pale: P3 = winged ? [0.34, 0.22, 0.1] : [0.74, 0.56, 0.27]; k.tube([[0, 0.02, -0.5], [0, 0.02, -0.2], [0, 0.035, 0.1], [0, 0.03, 0.3]], (t) => (winged ? 0.042 : 0.095) * Math.sin(0.35 + t * 2.1) * (1 + 0.1 * Math.sin(t * 62)), { color: (t) => mix3(dark, pale, 0.5 + 0.5 * Math.sin(t * 62)) }, 30, 9, 0.8);
  k.ball([0, 0.045, 0.24], [winged ? 0.075 : 0.11, 0.06, 0.13], { color: dark }, 9, 12); k.ball([0, 0.035, 0.42], [0.06, 0.045, 0.06], { color: pale }, 8, 10); both((s) => { k.ball([s * 0.048, 0.05, 0.43], [0.027, 0.03, 0.034], { color: [0.02, 0.015, 0.012] }, 6, 8); k.tube([[s * 0.02, 0.05, 0.47], [s * 0.1, 0.09, 0.64], [s * 0.2, 0.06, 0.82]], (t) => 0.007 * (1.2 - t), { color: dark }, 7, 4); k.tube([[s * 0.02, 0.03, -0.47], [s * 0.07, 0.04, -0.47 - 0.25 * trail], [s * 0.15 * (1 + 0.4 * (trail - 1)), 0.02, -0.47 - 0.55 * trail]], (t) => 0.008 * (1.2 - t) * (trail > 1 ? 1.7 : 1), { color: trail > 1 ? (t) => mix3(dark, pale, 0.5 + 0.5 * Math.sin(t * 90)) : dark }, trail > 1 ? 16 : 7, 4);
    for (let i = 0; i < 3; i++) { const z = 0.33 - i * 0.1, a = (i - 1) * 0.75, l = 0.22 + i * 0.05; k.tube([[s * 0.04, 0.02, z], [s * (0.04 + l * 0.55), 0.09, z - a * l * 0.5], [s * (0.05 + l), -0.07, z - a * l]], (t) => 0.014 * (1.1 - 0.7 * t), { color: mix3(dark, pale, 0.4) }, 8, 5); } }); k.tube([[0, 0.0, 0.46], [0, -0.05, 0.5], [0, -0.09, 0.5]], (t) => 0.014 * (1 - 0.6 * t), { color: dark }, 4, 5); // a beak for sucking, as its whole group had
  if (!winged) both((s) => k.surface(8, 6, (u, v) => [s * (0.03 + 0.1 * v * Math.sin(0.5 + u * 2.3)), 0.085 - 0.05 * v * v, 0.24 - 0.36 * u], { color: (u) => mix3(pale, dark, 0.3 + 0.5 * u) })); return k;
}
/** One pair of wings on one side, held straight out: they could not be folded back. Dark bands cross them. */
function wings(k: Kit, s: 1 | -1, slim = false): Kit { for (const [z, lean, l, w] of slim ? [[0.29, 0.1, 0.78, 0.17], [0.16, -0.14, 0.74, 0.175]] : [[0.3, 0.16, 1.02, 0.24], [0.17, -0.2, 0.96, 0.27]]) k.surface(22, 7, (u, v) => { const wide = w * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.85 * u) ** 0.85) ** 0.6, f = v - 0.28; return [s * (0.03 + l * u), 0.012 * Math.sin(v * 9) + 0.03 * Math.sin(u * 2), z + lean * u - f * wide]; }, { color: (u, v) => { const band = Math.max(smooth(0.06, 0, Math.abs(u - 0.34 - 0.03 * Math.sin(v * 7)) - 0.035), smooth(0.06, 0, Math.abs(u - 0.62 + 0.03 * Math.sin(v * 6)) - 0.05), smooth(0.86, 0.95, u)), vein = Math.abs(Math.sin(v * Math.PI * 5.5)) < 0.16 ? 0.5 : 0; return mix3(mix3([0.62, 0.5, 0.3], [0.3, 0.2, 0.1], vein), [0.09, 0.05, 0.03], band * 0.9); }, thin: 0.8 }); return k; }
const stuff = (rough: number, glow: number) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: THREE.DoubleSide }), c = (attribute('tint', 'vec4') as any).xyz; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(glow); return m; };
const batch = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; return o; };
/** Insects of one sort. Between `begin` and `end`, `show` adds one. */
export class Bugs {
  readonly group = new THREE.Group(); private body: THREE.InstancedMesh; private pair: THREE.InstancedMesh[]; private n = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private w = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  /** `trailing`: narrow wings and two long tail threads. */
  constructor(most: number, winged: boolean, low: boolean, trailing = false) { this.body = batch(plain(insectBody(new Kit(low ? 0.5 : 1), winged, trailing ? 3.4 : 1)), stuff(0.45, winged ? 0.05 : 0.16), most); this.pair = winged ? ([1, -1] as const).map((s) => batch(plain(wings(new Kit(low ? 0.6 : 1), s, trailing)), stuff(0.3, 0.16), most)) : []; this.group.add(this.body, ...this.pair); }
  begin(): void { this.n = 0; }
  /** `up` is 1 in flight. */
  show(x: number, y: number, z: number, yaw: number, size: number, up: number, t: number): void { if (this.n >= this.body.instanceMatrix.count) return; this.at.set(x, y, z); this.s.setScalar(size); this.q.setFromEuler(this.e.set(up * -0.15, yaw, 0)); this.body.setMatrixAt(this.n, this.M.compose(this.at, this.q, this.s)); const beat = up ? Math.sin(t * 92) * 0.85 + 0.1 : 0.06 + 0.05 * Math.sin(t * 1.3); this.pair.forEach((o, i) => o.setMatrixAt(this.n, this.M.compose(this.at, this.w.copy(this.q).multiply(ROLL.setFromAxisAngle(Z, (i ? -1 : 1) * beat)), this.s))); this.n++; }
  end(): void { for (const o of [this.body, ...this.pair]) { o.count = this.n; o.visible = this.n > 0; o.instanceMatrix.needsUpdate = true; } }
}
const ROLL = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
/** Pygocephalus, a shrimp that probably walked on the bottom: a broad shield over the front, a tail curled under, long feelers and thin legs. One unit long. */
function mudshrimp(k: Kit): Kit {
  const back: P3 = [0.34, 0.27, 0.17], dark: P3 = [0.12, 0.085, 0.055], pale: P3 = [0.62, 0.5, 0.34];
  k.surface(14, 14, (u, v) => { const z = 0.34 - u * 0.48, w = 0.155 * Math.sin(0.42 + u * 2.0) ** 0.7, a = (v - 0.5) * Math.PI * 1.25; return [Math.sin(a) * w, 0.02 + Math.cos(a) * w * 0.72, z]; }, { color: (u, v) => mix3(mix3(back, pale, 0.4 * Math.abs(v - 0.5) * 2), dark, 0.4 * Math.max(0, Math.sin(u * 15 + v * 9))), thin: 0.3 });
  for (let i = 0; i < 6; i++) { const u = i / 6, z = -0.14 - u * 0.34, w = 0.115 * (1 - u * 0.5), y = 0.02 - u * u * 0.05; k.surface(4, 12, (s, v) => { const a = (v - 0.5) * Math.PI * 1.3; return [Math.sin(a) * w, y + Math.cos(a) * w * 0.68 * (1.04 - 0.1 * s), z + 0.012 - s * 0.075]; }, { color: (s) => mix3(back, dark, 0.15 + 0.6 * s * s), thin: 0.3 }); }
  both((s) => { for (const [x, l] of [[0.03, 0.15], [0.1, 0.15]]) k.surface(5, 4, (u, v) => [s * (x * 0.6 + u * x + (v - 0.5) * 0.07), -0.03 - u * 0.01, -0.47 - u * l], { color: (u) => mix3(back, pale, u), thin: 0.7 }); k.ball([s * 0.07, 0.085, 0.33], [0.03, 0.03, 0.034], { color: [0.015, 0.012, 0.01] }, 7, 8); k.tube([[s * 0.03, 0.05, 0.34], [s * 0.15, 0.12, 0.62], [s * 0.36, 0.06, 0.9]], (t) => 0.008 * (1.15 - t), { color: pale }, 8, 4); k.tube([[s * 0.02, 0.06, 0.34], [s * 0.06, 0.13, 0.5], [s * 0.1, 0.13, 0.62]], (t) => 0.007 * (1.15 - t), { color: pale }, 6, 4);
    for (let i = 0; i < 6; i++) { const z = 0.25 - i * 0.065, a = (i - 2.4) * 0.3; k.tube([[s * 0.07, -0.02, z], [s * 0.19, 0.035, z - a * 0.1], [s * 0.26, -0.115, z - a * 0.22]], (t) => 0.012 * (1.15 - 0.8 * t), { color: mix3(pale, back, 0.4) }, 6, 4); } }); return k;
}
/** All the shrimps in the mud of the channel. */
export class Shrimps {
  readonly mesh: THREE.InstancedMesh; private n = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, low: boolean) { this.mesh = batch(plain(mudshrimp(new Kit(low ? 0.6 : 1))), stuff(0.4, 0.12), most); } begin(): void { this.n = 0; }
  show(x: number, y: number, z: number, yaw: number, size: number, nod: number): void { if (this.n >= this.mesh.instanceMatrix.count) return; this.mesh.setMatrixAt(this.n++, this.M.compose(this.at.set(x, y, z), this.q.setFromEuler(this.e.set(nod, yaw, 0)), this.s.setScalar(size))); } end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
/** Dendropupa, a land snail: a slim, blunt shell of nine ribbed whorls, carried lying back over a soft foot with two feelers that bear eyes. The shell is one unit high. */
function snail(k: Kit): Kit {
  const horn: P3 = [0.46, 0.28, 0.12], groove: P3 = [0.13, 0.07, 0.035], flesh: P3 = [0.13, 0.11, 0.09], a = 0.5, s = Math.sin(a), c = Math.cos(a), W = 9, wide = (u: number) => 0.145 * Math.sin(Math.PI * Math.min(0.5, 0.06 + u * 1.05)) ** 0.75 * (u > 0.93 ? 1 - (u - 0.93) * 4 : 1);
  k.surface(72, 26, (u, v) => { const q = v * TAU, w = (u * W + v) % 1, r = wide(u) * (0.84 + 0.2 * Math.sin(Math.PI * w) ** 0.6) * (1 + 0.025 * Math.sin(q * 24)), h = 0.9 - u * 0.95; return [Math.cos(q) * r, 0.17 + h * s + Math.sin(q) * r * c, 0.2 - h * c + Math.sin(q) * r * s]; }, { color: (u, v) => mix3(groove, horn, Math.sin(Math.PI * ((u * W + v) % 1)) ** 0.5 * (0.84 + 0.16 * Math.sin(v * TAU * 24))) });
  k.tube([[0, 0.03, -0.42], [0, 0.045, -0.1], [0, 0.06, 0.2], [0, 0.1, 0.42]], (t) => 0.085 * Math.sin(0.25 + t * 2.3) ** 0.6, { color: (t) => mix3(flesh, [0.24, 0.2, 0.16], t * 0.5) }, 14, 10, 0.55); k.ball([0, 0.1, 0.42], [0.06, 0.05, 0.07], { color: flesh }, 8, 10);
  both((d) => { k.tube([[d * 0.03, 0.12, 0.45], [d * 0.06, 0.2, 0.52], [d * 0.09, 0.27, 0.58]], (t) => 0.013 * (1.1 - 0.4 * t), { color: flesh }, 6, 6); k.ball([d * 0.09, 0.275, 0.585], [0.02, 0.02, 0.02], { color: [0.02, 0.015, 0.01] }, 6, 6); }); return k;
}
/** All the snails: they sit where they sit, and creep a little. */
export class Snails {
  readonly mesh: THREE.InstancedMesh; private n = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, low: boolean) { this.mesh = batch(plain(snail(new Kit(low ? 0.6 : 1))), stuff(0.3, 0.1), most); } begin(): void { this.n = 0; }
  show(x: number, y: number, z: number, yaw: number, size: number, t: number): void { if (this.n >= this.mesh.instanceMatrix.count) return; const w = Math.sin(t * 1.1); this.mesh.setMatrixAt(this.n++, this.M.compose(this.at.set(x, y, z), this.q.setFromEuler(this.e.set(0, yaw + 0.12 * Math.sin(t * 0.4), 0)), this.s.set(size, size * (1 - 0.02 * w), size * (1 + 0.03 * w)))); } end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
/** One ring of a millipede with its two pairs of legs, one unit wide. */
function ring(k: Kit): Kit { const dark: P3 = [0.045, 0.028, 0.02], red: P3 = [0.66, 0.2, 0.06]; k.surface(7, 20, (u, v) => { const a = v * TAU, r = 0.47 * (0.86 + 0.14 * Math.sin(u * Math.PI)) * (u > 0.8 ? 1.05 : 1); return [Math.cos(a) * r, Math.sin(a) * r * 0.86 + 0.12, 0.3 - u * 0.62]; }, { color: (u, v) => mix3(dark, red, smooth(0.72, 0.86, u) * 0.9 + 0.25 * smooth(0.1, 0, Math.abs(Math.sin(v * TAU)) - 0.05) * (Math.cos(v * TAU) ** 2)) });
  both((s) => { for (const z of [0.12, -0.14]) k.tube([[s * 0.16, -0.2, z], [s * 0.5, -0.12, z + 0.04], [s * 0.72, -0.34, z + 0.08]], (t) => 0.05 * (1.1 - 0.8 * t), { color: [0.5, 0.3, 0.13] }, 5, 4); }); return k; }
function front(k: Kit): Kit { k.ball([0, 0.08, 0.02], [0.44, 0.38, 0.36], { color: [0.2, 0.075, 0.04] }, 9, 14); both((s) => { k.ball([s * 0.3, 0.2, 0.2], [0.07, 0.08, 0.08], { color: [0.01, 0.01, 0.01] }, 5, 7); k.tube([[s * 0.16, 0.08, 0.3], [s * 0.34, 0.02, 0.62], [s * 0.42, -0.16, 0.86]], (t) => 0.05 * (1.1 - 0.5 * t), { color: [0.42, 0.24, 0.1] }, 6, 5); }); return k; }
/** All millipedes, ring by ring. */
export class Rings {
  readonly mesh = new THREE.Group(); private ring: THREE.InstancedMesh; private head: THREE.InstancedMesh; private n = 0; private h = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, low: boolean) { const m = stuff(0.28, 0.14); m.roughnessNode = float(0.28).add((positionGeometry as any).y.mul(0)); this.ring = batch(plain(ring(new Kit(low ? 0.5 : 1))), m, most * 40); this.head = batch(plain(front(new Kit(low ? 0.5 : 1))), m, most); this.mesh.add(this.ring, this.head); }
  begin(): void { this.n = this.h = 0; }
  /** Rings from the head back, each `wide` across. A wave runs along the legs while it walks. */
  show(at: { x: number; y: number; z: number; yaw: number }[], wide: number, t: number, go: number): void { at.forEach((p, i) => { const thin = 1 - 0.45 * smooth(at.length - 4, at.length, i), o = i ? this.ring : this.head, k = i ? this.n++ : this.h++; if (k >= o.instanceMatrix.count) return; this.q.setFromEuler(this.e.set(0, p.yaw + 0.16 * go * Math.sin(t * 3 - i * 0.9), 0.12 * go * Math.sin(t * 3 - i * 0.9))); o.setMatrixAt(k, this.M.compose(this.at.set(p.x, p.y + wide * 0.4, p.z), this.q, this.s.setScalar(wide * thin))); }); }
  end(): void { this.ring.count = Math.min(this.n, this.ring.instanceMatrix.count); this.head.count = this.h; for (const o of [this.ring, this.head]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } }
}
