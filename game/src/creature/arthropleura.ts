import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, mix, mx_noise_float, normalWorld, positionGeometry, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { both, Kit, type P3 } from './kit.ts';
import type { Path } from '../game/long-body.ts';

/**
 * Arthropleura: a flat, plated relative of millipedes. Its plates in three lobes with rows of bumps, its two pairs of legs to a segment, and the trails are known. The head is
 * that of young ones from France, which the large ones may have shared: eyes on stalks and feelers of seven parts. The colours are ours. What is known is in data/joggins.ts.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], bump = (d: number, w: number) => Math.exp(-((d / w) ** 2));
const DARK: P3 = [0.07, 0.03, 0.02], RUST: P3 = [0.33, 0.13, 0.05], SAND: P3 = [0.58, 0.36, 0.17], LEG: P3 = [0.4, 0.2, 0.085];
/** How wide the whole back is, and how much of it the middle lobe takes, for a length of 1. */
export const WIDE = 0.2;
/** One plate of the back, 1 wide and about 1 long; the next one behind tucks in under its rear edge. */
function plate(k: Kit, tail = false): Kit {
  const rise = (x: number, z: number): number => { const a = Math.abs(x) * 2, mid = smooth(0.52, 0.4, a), lobe = clamp((a - 0.5) / 0.5), arch = 0.15 * Math.sqrt(Math.max(0, 1 - (a / 0.62) ** 2)) * mid, side = 0.045 * Math.sin(Math.PI * clamp(lobe * 0.9 + 0.1)) * (1 - mid) - 0.085 * lobe * lobe; let y = arch + side - 0.02 * bump(a - 0.5, 0.035); for (const [row, much] of [[0.24, 1], [-0.14, 0.8]] as const) { const q = x * 15 + (row > 0 ? 0 : 0.5), f = q - Math.round(q); y += 0.019 * much * bump(f, 0.25) * bump(z - row, 0.085) * (a < 0.95 ? 1 : 0); } return y + 0.018 * bump(z - 0.05, 0.05) - 0.03 * smooth(0.36, 0.5, z) + 0.016 * smooth(-0.34, -0.48, z); };
  const at = (u: number, v: number): [number, number, number] => { const x = v - 0.5, a = Math.abs(x) * 2, w = tail ? Math.sqrt(Math.max(0.02, 1 - clamp(u - 0.1) ** 2.4)) : 1 - 0.05 * smooth(0.7, 1, Math.abs(u * 2 - 1)), back = 0.17 * smooth(0.55, 1, a) * (tail ? 0 : 1), z = lerp(0.56, -0.56, u) - back; return [x * w, 0, z]; };
  k.surface(18, 54, (u, v) => { const [x, , z] = at(u, v); return [x, rise(x, z + 0.17 * smooth(0.55, 1, Math.abs(x) * 2) * (tail ? 0 : 1)), z]; }, { color: (u, v) => { const a = Math.abs(v - 0.5) * 2, z = lerp(0.56, -0.56, u), q = (v - 0.5) * 15, knob = Math.max(bump(z - 0.24, 0.09) * bump(q - Math.round(q), 0.24), bump(z + 0.14, 0.09) * bump(q + 0.5 - Math.round(q + 0.5), 0.24)); let c = mix3(RUST, DARK, 0.55 * bump(a - 0.5, 0.07) + 0.5 * smooth(0.1, 0.5, z) + 0.25 * bump(a, 0.12)); c = mix3(c, SAND, 0.55 * knob + 0.75 * smooth(0.86, 0.99, a) + 0.5 * smooth(-0.44, -0.54, z)); return c; } });
  // Its thin under side, so that the rim has an edge.
  k.surface(4, 20, (u, v) => { const [x, , z] = at(1 - u, v); return [x * 0.985, rise(x, z) - 0.03, z * 0.97]; }, { color: [0.3, 0.17, 0.09] }); return k;
}
/** A leg for one side, out along +x and down to its foot, in parts of the length of the animal. */
function leg(k: Kit): Kit { k.tube([[0, 0, 0], [0.019, 0.004, 0.001], [0.041, 0.0015, 0.002], [0.056, -0.014, 0.0015], [0.066, -0.037, 0]], (t) => 0.0058 * (1.1 - 0.8 * t) * (1 + 0.16 * Math.abs(Math.sin(t * TAU * 2.5))), { color: (u) => mix3(LEG, DARK, smooth(0.55, 1, u) * 0.8 + 0.3 * bump(Math.sin(u * TAU * 2.5), 0.25)) }, 15, 7); for (const t of [[0.03, 0.0, 0.002], [0.05, -0.009, 0.002], [0.061, -0.027, 0.001]] as P3[]) k.tube([t, [t[0] + 0.002, t[1] - 0.006, t[2] + 0.003]], (u) => 0.0014 * (1 - 0.8 * u), { color: DARK }, 3, 4); return k; }
/** The head, mostly under the first plate. */
function front(k: Kit): Kit {
  k.ball([0, 0.026, 0.0], [0.034, 0.016, 0.025], { color: (u, v) => mix3(RUST, DARK, 0.5 + 0.4 * Math.sin(v * TAU) * Math.sin(u * 3)) }, 14, 20); k.ball([0, 0.015, 0.014], [0.021, 0.009, 0.014], { color: DARK }, 8, 12);
  both((s) => { k.tube([[s * 0.023, 0.034, 0.012], [s * 0.03, 0.041, 0.017], [s * 0.034, 0.045, 0.021]], (t) => 0.0042 * (1 - 0.25 * t), { color: RUST }, 6, 8); k.ball([s * 0.0355, 0.0465, 0.0225], [0.0062, 0.006, 0.0062], { color: [0.012, 0.01, 0.01] }, 9, 12); k.tube([[s * 0.012, 0.013, 0.02], [s * 0.016, 0.008, 0.031], [s * 0.006, 0.006, 0.037]], (t) => 0.005 * (1 - 0.55 * t), { color: DARK }, 7, 7); }); return k;
}
/** A feeler of seven parts, out along +z. */
function feeler(k: Kit): Kit { k.tube([[0, 0, 0], [0.002, 0.004, 0.024], [0.008, 0.003, 0.05], [0.018, -0.006, 0.074]], (t) => 0.0042 * (1 - 0.45 * t) * (0.86 + 0.24 * Math.abs(Math.sin(t * Math.PI * 7)) ** 0.5), { color: (u) => mix3(LEG, SAND, 0.5 * Math.abs(Math.sin(u * Math.PI * 7))) }, 29, 8); return k; }

/** Where a point of the body is: on the ground, turned, and tipped as the ground is. */
export interface Joint { x: number; y: number; z: number; yaw: number; pitch: number }
/** All the Arthropleura of one size class. Each is a row of plates with legs, laid along a path. */
export class Plated {
  readonly group = new THREE.Group(); /** 1 while the new skin is still pale and soft. */ readonly pale = uniform(0); readonly plates: number; private parts: Record<'plate' | 'tail' | 'leg' | 'head' | 'feeler', THREE.InstancedMesh>; private n = 0; private M = new THREE.Matrix4(); private B = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(most: number, plates: number, detail: number) {
    this.plates = plates; const shell = this.skin(0.36), limb = this.skin(0.45), make = (g: Kit, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(plain(g), m, n * most); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.group.add(o); return o; };
    this.parts = { plate: make(plate(new Kit(detail)), shell, plates + 1), tail: make(plate(new Kit(detail), true), shell, 1), leg: make(leg(new Kit(detail)), limb, plates * 4), head: make(front(new Kit(detail)), shell, 1), feeler: make(feeler(new Kit(detail)), limb, 2) };
  }
  private skin(rough: number): THREE.MeshPhysicalNodeMaterial {
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: rough, side: THREE.DoubleSide, clearcoat: 0.25, clearcoatRoughness: 0.35 }), p = positionGeometry as any, c = (attribute('tint', 'vec4') as any).xyz, n = mx_noise_float(p.mul(rough < 0.4 ? 9 : 160)) as any, f = mx_noise_float(p.mul(rough < 0.4 ? 42 : 500)) as any, tone = c.mul(n.mul(0.35).add(f.mul(0.22)).add(1)) as any; m.colorNode = vec4((mix as any)(tone, (vec3 as any)(0.74, 0.62, 0.45).mul(f.mul(0.12).add(1)), this.pale as any), 1); m.emissiveNode = tone.mul(0.03);
    m.roughnessNode = (n.mul(0.14).add(f.mul(0.12)).add(rough) as any).clamp(0.2, 0.9); m.normalNode = (cameraViewMatrix as any).mul(vec4((normalWorld as any).add((vec3 as any)(f, 0, n).mul(0.1)).normalize(), 0)).xyz.normalize(); return m;
  }
  begin(): void { for (const o of Object.values(this.parts)) o.count = 0; this.n = 0; }
  /** `along` gives the body at a distance behind the head. `walked` is how far it has gone, which moves the legs; `low` presses it to the ground; `sniff` moves the feelers. */
  show(along: (d: number) => Joint, length: number, walked: number, low = 0, sniff = 0, dead = 0): void {
    const { parts: P, plates: N, M, B, q, e, at, s } = this, L = length, pitch = 0.9 / (N + 1), put = (o: THREE.InstancedMesh, own: THREE.Matrix4) => o.setMatrixAt(o.count++, own), base = (j: Joint, lift: number) => B.compose(at.set(j.x, j.y + lift * L, j.z), q.setFromEuler(e.set(j.pitch, j.yaw, 0)), s.setScalar(L)), local = new THREE.Matrix4();
    const high = lerp(0.034, 0.017, low) * (1 - 0.4 * dead), h = along(0); base(h, high - 0.024); put(P.head, M.copy(B)); { const c = along(0.013 * L); base(c, high + 0.002); local.compose(at.set(0, 0.002, 0), q.identity(), s.set(WIDE * 0.66, WIDE * 0.72, 0.036)); put(P.plate, M.multiplyMatrices(B, local)); base(h, high - 0.024); } for (const k of [-1, 1]) { local.compose(at.set(k * 0.014, 0.03, 0.021), q.setFromEuler(e.set(0.12 * Math.sin(sniff * 3.1 + k) + 0.15 + 0.4 * low, k * (0.55 + 0.35 * Math.sin(sniff * 2.3 + k * 1.7)) * (1 - 0.3 * low), 0)), s.set(k, 1, 1)); put(P.feeler, M.multiplyMatrices(B, local)); }
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), j = along((0.03 + pitch * (i + 0.5)) * L), w = WIDE * (0.74 + 0.26 * smooth(0, 0.12, t)) * (1 - 0.45 * smooth(0.66, 1, t) ** 1.5), wave = (walked / L) * 7 - i * 0.3, ripple = 0.0016 * Math.sin(wave * 2) * (1 - low); base(j, high + ripple);
      local.compose(at.set(0, 0.003, 0), q.identity(), s.set(w, w * (1 - 0.25 * low), pitch * 1.28)); put(P.plate, M.multiplyMatrices(B, local));
      for (const k of [-1, 1]) for (const r of [0, 1]) { const a = wave * TAU * 0.5 + r * Math.PI * 0.5 + (k > 0 ? 0 : 0.5), up = Math.max(0, Math.sin(a)) * (1 - low) * (1 - dead), swing = Math.cos(a) * 0.3 * (1 - low * 0.8) * (1 - dead); local.compose(at.set(k * w * 0.2, 0.004 + up * 0.006, (r - 0.5) * pitch * 0.5), q.setFromEuler(e.set(0, k * -swing, k * (up * 0.2 + 0.25 * low))), s.set(k * (w / WIDE) * (1 - 0.16 * low), (high / 0.034) * 1.02, 1)); put(P.leg, M.multiplyMatrices(B, local)); }
    }
    const end = along((0.03 + pitch * (N + 0.35)) * L); base(end, high); local.compose(at.set(0, 0.001, 0), q.identity(), s.set(WIDE * 0.47, WIDE * 0.5, pitch * 1.7)); put(P.tail, M.multiplyMatrices(B, local)); this.n++;
  }
  end(): void { for (const o of Object.values(this.parts)) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } }
}
/** Lays a body of plates on uneven ground. */
export function joints(path: Path, ground: (x: number, z: number) => number, length: number): (d: number) => Joint { const e = length * 0.045; return (d) => { const a = path.at(Math.max(0, d)), b = path.at(Math.max(0, d - e)), c = path.at(d + e), ya = ground(a.x, a.z), yb = ground(b.x, b.z), yc = ground(c.x, c.z), yaw = Math.hypot(b.x - c.x, b.z - c.z) > 1e-4 ? Math.atan2(b.x - c.x, b.z - c.z) : a.yaw; return { x: a.x, y: Math.max(ya, (ya + yb + yc) / 3), z: a.z, yaw, pitch: -Math.atan2(yb - yc, e * 2) }; }; }
