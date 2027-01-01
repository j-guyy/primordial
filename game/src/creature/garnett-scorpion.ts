import * as THREE from 'three/webgpu';
import { attribute, mx_noise_float, positionGeometry, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { both, Kit, type P3 } from './kit.ts';

/** Garnettius, the scorpion of Garnett, and the pieces of bark it hides under. Its shape is that of scorpions in general: no picture with measurements of the fossil was found, so its size and colours are ours. */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DARK: P3 = [0.07, 0.034, 0.02], RUST: P3 = [0.27, 0.115, 0.04], PALE: P3 = [0.5, 0.29, 0.11], HORN: P3 = [0.1, 0.03, 0.018], LINKS = 6, /** Where the tail begins. */ ROOT = -0.3, LINK = 0.115;
/** One unit from the claws to the end of the trunk, without its tail. Its belly lies at y = 0. */
function trunk(k: Kit): Kit {
  k.ball([0, 0.085, 0.13], [0.095, 0.05, 0.11], { color: (_u, v) => mix3(DARK, RUST, 0.5 + 0.5 * Math.sin(v * 9)) }, 10, 14); for (const s of [1, -1]) k.ball([s * 0.02, 0.137, 0.14], [0.011, 0.011, 0.012], { color: [0.005, 0.005, 0.005] }, 5, 6);
  for (let i = 0; i < 7; i++) { const t = i / 6, w = 0.1 + 0.022 * Math.sin(Math.PI * (0.25 + 0.6 * t)) - 0.03 * t * t; k.surface(5, 14, (u, v) => { const a = (v - 0.5) * 2; return [a * w, 0.045 + (0.088 + 0.006 * u) * Math.sqrt(Math.max(0, 1 - a * a * 0.98)) * (1 - 0.12 * t), 0.045 - i * 0.05 - u * 0.056]; }, { color: (u, v) => mix3(mix3(RUST, DARK, smooth(0.4, 1, u)), PALE, 0.35 * smooth(0.55, 0.95, Math.abs(v - 0.5) * 2)) }); } k.ball([0, 0.055, -0.1], [0.095, 0.04, 0.24], { color: PALE }, 8, 12);
  both((s) => {
    // The claws: a thick arm, bent forwards, and a hand with two fingers.
    k.tube([[s * 0.06, 0.07, 0.19], [s * 0.19, 0.095, 0.25], [s * 0.2, 0.085, 0.37]], (t) => 0.027 * (0.8 + 0.3 * Math.sin(t * 6)), { color: RUST }, 10, 8); k.ball([s * 0.175, 0.08, 0.42], [0.042, 0.035, 0.07], { color: mix3(RUST, DARK, 0.4) }, 8, 10); k.tube([[s * 0.195, 0.085, 0.46], [s * 0.205, 0.085, 0.53], [s * 0.165, 0.08, 0.6]], (t) => 0.019 * (1 - 0.8 * t), { color: HORN }, 8, 6); k.tube([[s * 0.15, 0.078, 0.46], [s * 0.125, 0.078, 0.53], [s * 0.15, 0.08, 0.595]], (t) => 0.016 * (1 - 0.8 * t), { color: HORN }, 8, 6);
    for (let i = 0; i < 4; i++) { const a = [0.65, 0.15, -0.35, -0.85][i], z = 0.13 - i * 0.045, l = 0.24 + i * 0.03; k.tube([[s * 0.07, 0.07, z], [s * (0.07 + l * 0.45), 0.15, z + a * l * 0.35], [s * (0.07 + l * 0.8), 0.08, z + a * l * 0.75], [s * (0.07 + l), 0, z + a * l]], (t) => 0.0165 * (1.1 - 0.85 * t), { color: (u) => mix3(PALE, RUST, 0.5 + 0.5 * Math.sin(u * 14)) }, 12, 6); }
  }); return k;
}
const link = (k: Kit): Kit => { k.surface(7, 9, (u, v) => { const a = v * Math.PI * 2, r = 0.042 * (0.78 + 0.3 * Math.sin(Math.PI * clamp(u * 1.05))) * (1 + 0.1 * Math.cos(a * 4)); return [Math.cos(a) * r, Math.sin(a) * r, -u * LINK * 1.04]; }, { color: (u, v) => mix3(mix3(RUST, DARK, 0.5 + 0.5 * Math.cos(v * Math.PI * 8)), DARK, smooth(0.8, 1, u)) }); return k; };
const sting = (k: Kit): Kit => { k.ball([0, 0, -0.045], [0.034, 0.036, 0.05], { color: mix3(RUST, DARK, 0.5) }, 8, 10); k.tube([[0, 0.005, -0.08], [0, 0.012, -0.125], [0, -0.018, -0.165]], (t) => 0.014 * (1 - 0.92 * t), { color: HORN }, 8, 6); return k; };
export class Stingers {
  readonly group = new THREE.Group(); private o: THREE.InstancedMesh[]; private n = 0; private M = new THREE.Matrix4(); private A = new THREE.Matrix4(); private B = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(private most: number, low: boolean) { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, side: THREE.DoubleSide }), c = (attribute('tint', 'vec4') as any).xyz; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.12); this.o = ([[trunk, 1], [link, LINKS - 1], [sting, 1]] as const).map(([f, k]) => { const o = new THREE.InstancedMesh(plain(f(new Kit(low ? 0.6 : 1.2))), m, most * k); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.group.add(o); return o; }); }
  begin(): void { this.n = 0; }
  /** `tail` is 1 held high over the back, 0 trailing, and below 0 thrown forward over the head. */
  show(x: number, y: number, z: number, yaw: number, size: number, tail: number, t: number): void {
    if (this.n >= this.most) return; const i = this.n++; this.A.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, yaw, 0)), this.s.setScalar(size)); this.o[0].setMatrixAt(i, this.A); const up = clamp(tail), over = clamp(-tail * 2.5); this.M.copy(this.A).multiply(this.B.makeTranslation(0, 0.075, ROOT + 0.02));
    for (let j = 0; j < LINKS; j++) { const bend = lerp(lerp(j ? -0.05 : 0.1, j ? 0.47 : 0.75, up), j ? 0.66 : 1.05, over) + 0.02 * Math.sin(t * 2.2 - j); this.M.multiply(this.B.makeRotationFromEuler(this.e.set(bend, 0.03 * Math.sin(t * 1.4 - j * 0.7), 0))); if (j < LINKS - 1) { this.o[1].setMatrixAt(i * (LINKS - 1) + j, this.M); this.M.multiply(this.B.makeTranslation(0, 0, -LINK)); } else this.o[2].setMatrixAt(i, this.M); }
  }
  end(): void { [1, LINKS - 1, 1].forEach((k, j) => { const o = this.o[j]; o.count = this.n * k; o.visible = this.n > 0; o.instanceMatrix.needsUpdate = true; }); }
}

/** A slab of bark that has come off a trunk: bowed, rough on top, pale inside, and torn at both ends. One unit long along z, and it turns about its edge at x = 0.3. */
function slab(k: Kit, seed: number): Kit {
  const W = 0.3, edge = (v: number, s: number) => 0.5 - 0.05 * Math.abs(Math.sin(v * 9 + seed * 2 + s)) - 0.06 * Math.abs(Math.sin(v * 23 + seed)) - 0.02 * Math.abs(Math.sin(v * 61)), /** Plates with deep furrows between them, which run along the trunk and meet. */ plates = (u: number, v: number) => { const q = v * 7 + 0.55 * Math.sin(u * 7 + seed) + 0.3 * Math.sin(u * 17 + v * 9), f = Math.abs((q % 1) - 0.5) * 2, c = Math.abs(((u * 3.2 + Math.sin(Math.floor(q) * 5.1) * 0.7 + 4) % 1) - 0.5) * 2; return Math.min(smooth(0, 0.42, f), smooth(0, 0.2, c) * 0.6 + 0.4); };
  const at = (u: number, v: number, lift: number): P3 => { const a = (v - 0.5) * 2, w = W * (1 - 0.1 * Math.abs(Math.sin(u * 8 + seed)) - 0.04 * Math.abs(Math.sin(u * 31))), z = lerp(-edge(v, 1), edge(v, 2), u); return [a * w, 0.015 + lift + 0.12 * (1 - a * a) + 0.006 * Math.sin(u * 5 + seed) * (1 - a * a), z]; };
  k.surface(46, 44, (u, v) => { const p = at(u, v, 0.014); p[1] += 0.026 * plates(u, v) * smooth(0, 0.06, Math.min(u, 1 - u, v, 1 - v)); return p; }, { color: (u, v) => mix3([0.022, 0.014, 0.01], mix3([0.13, 0.072, 0.045], [0.24, 0.17, 0.125], 0.5 + 0.5 * Math.sin(v * 131 + 4 * Math.sin(u * 9))), plates(u, v)) }); k.surface(12, 16, (u, v) => at(u, v, 0), { color: (u, v) => mix3([0.5, 0.29, 0.13], [0.27, 0.13, 0.06], 0.5 + 0.5 * Math.sin(v * 22 + Math.sin(u * 5))) });
  for (const s of [0, 1]) { k.surface(16, 1, (u, v) => at(u, s, v * 0.016), { color: [0.2, 0.11, 0.06] }); k.surface(1, 22, (u, v) => at(s, v, u * 0.016), { color: [0.27, 0.15, 0.08] }); } return k;
}
export class Barks {
  readonly group = new THREE.Group(); private o: THREE.InstancedMesh[]; private n = [0, 0]; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private r = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, low: boolean) { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }), c = (attribute('tint', 'vec4') as any).xyz, q = positionGeometry as any, grain = (x: number, z: number) => mx_noise_float((vec3 as any)(q.x.mul(x), q.y.mul(x), q.z.mul(z))) as any; m.colorNode = vec4(c.mul(grain(34, 4).mul(0.75).add(grain(90, 14).mul(0.5)).add(1).clamp(0.25, 1.8)), 1); m.emissiveNode = c.mul(0.05); this.o = [1, 2].map((seed) => { const o = new THREE.InstancedMesh(plain(slab(new Kit(low ? 0.6 : 1), seed)), m, most); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.group.add(o); return o; }); }
  begin(): void { this.n = [0, 0]; }
  /** `open` is how far it is turned over its edge. */
  show(x: number, y: number, z: number, yaw: number, size: number, open: number): void { const k = Math.abs(Math.floor(x * 7)) % 2, o = this.o[k]; if (this.n[k] >= o.instanceMatrix.count) return; const a = -1.95 * smooth(0, 1, open), h = 0.3 * size; this.q.setFromEuler(this.e.set(0, yaw, 0)); this.p.set(h - Math.cos(a) * h, -Math.sin(a) * h, 0).applyQuaternion(this.q); this.r.setFromEuler(this.e.set(0, 0, a)); o.setMatrixAt(this.n[k]++, this.M.compose(this.p.add(this.s.set(x, y, z)), this.q.multiply(this.r), this.s.setScalar(size))); }
  end(): void { this.o.forEach((o, i) => { o.count = this.n[i]; o.visible = this.n[i] > 0; o.instanceMatrix.needsUpdate = true; }); }
}
