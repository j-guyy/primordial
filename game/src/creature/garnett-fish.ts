import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { fbm, smooth } from '../core/noise.ts';
import { plain } from '../world/orsten.ts';
import { arms, bump, eye, flow, keel, leaf, mix3, rudder, sail, taper, times, trunk, type Fish } from './gogo-fish.ts';
import { Kit, type P3 } from './kit.ts';

/** Food on the ground at Garnett: a small coelacanth that the tide left behind, and pieces torn off it. */

/**
 * Synaptotylus newelli, a small coelacanth from the same shale, six miles from the quarry (Echols 1963, University of Kansas). Known: the skull in parts, ridged oval scales, a hip fin of 25 mm, and a tail of
 * twelve rays above and twelve below with a small extra fin at its tip. No full length is given, so its 22 cm are ours, like its colours. `torn` opens its side, as after a few bites.
 */
export function synaptotylus(k: Kit, torn = true): Kit {
  const back: P3 = [0.13, 0.15, 0.12], side: P3 = [0.36, 0.34, 0.24], pale: P3 = [0.72, 0.66, 0.5], ink: P3 = [0.07, 0.075, 0.07], raw: P3 = [0.46, 0.13, 0.095], deep: P3 = [0.24, 0.045, 0.04];
  /** How far the skin is gone, 0 to 1, with a ragged edge. */
  const hole = (t: number, a: number): number => { if (!torn || a < 0) return 0; const u = (t - 0.48) / 0.15, v = (a - 0.29) / 0.15; return smooth(1.05, 0.86, Math.hypot(u, v) + 0.34 * (fbm(t * 30, a * 22, 2, 211) - 0.5)); };
  const f: Fish = {
    top: flow([0, 0.02], [0.05, 0.046], [0.13, 0.078], [0.25, 0.102], [0.42, 0.106], [0.62, 0.08], [0.8, 0.052], [1, 0.006]), bot: flow([0, 0.018], [0.05, 0.036], [0.14, 0.064], [0.26, 0.086], [0.42, 0.092], [0.62, 0.07], [0.8, 0.045], [1, 0.006]), wide: flow([0, 0.022], [0.05, 0.039], [0.14, 0.055], [0.26, 0.062], [0.42, 0.057], [0.62, 0.041], [0.8, 0.024], [1, 0.004]), mid: flow([0, -0.012], [0.15, -0.018], [0.4, 0], [1, 0.003]),
    long: 0.9, blunt: 0.045, jaw: 0.14, gill: 0.235, open: 0.5, raise: 0.1, roof: 0.4, rows: 24, round: 13, edge: 0.0028, sway: () => 0,
    skin: (t, a) => { const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 15, b * 9 + 3, 3, 203); let c = mix3(back, side, smooth(0.15, 0.55, x + 0.4 * (n - 0.5))); c = mix3(c, ink, 0.55 * smooth(0.53, 0.66, n) * smooth(0.75, 0.5, x)); c = mix3(c, pale, 0.8 * smooth(0.6, 0.88, x)); const h = hole(t, a); return h > 0 ? mix3(c, mix3(raw, deep, smooth(0.35, 0.7, fbm(t * 60, a * 34, 2, 217))), h) : c; },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(c, 1 - 0.4 * Math.max(bump(t - 0.11, 0.004) * smooth(0.36, 0.3, x), bump(x - 0.34, 0.01) * smooth(0.09, 0.11, t))); },
  };
  trunk(k, f, 22); eye(k, f, 0.078, 0.16, 0.016, [0.5, 0.52, 0.42], 0.12, 0.42);
  const fin = (s: number, v: number): P3 => mix3(mix3([0.3, 0.28, 0.2], ink, 0.6 * smooth(0.45, 0.62, fbm(s * 6, v * 3, 2, 205))), pale, 0.3 * smooth(0.85, 1, v));
  sail(k, f, 0.38, 0.48, 1, leaf(0.1, 0.35, 0.5), [0.45, 1.2], 10, fin); rudder(k, f, 0.79, 0.085, 0.085, 1.0, 24, fin, 0.05, 0.4); arms(k, f, 0.55, 0.42, { long: 0.05, wide: 0.014, thick: 0.009, rays: 12, reach: 0.065, out: [0.42, -0.55, -0.72], tint: fin, fan: [-0.5, 1.1], swing: 0 });
  k.guess(() => { keel(k, f, 0.63, 1, { long: 0.045, wide: 0.017, thick: 0.009, rays: 13, reach: 0.055, lean: 0.8, fan: [-0.5, 1.2], tint: fin }); keel(k, f, 0.67, -1, { long: 0.045, wide: 0.017, thick: 0.009, rays: 13, reach: 0.055, lean: 0.85, fan: [-0.5, 1.2], tint: fin }); arms(k, f, 0.28, 0.33, { long: 0.065, wide: 0.017, thick: 0.011, rays: 14, reach: 0.055, out: [0.6, -0.3, -0.74], tint: fin, fan: [-0.5, 1.1], swing: 0 }); });
  // Ribs stand in the open side.
  if (torn) for (let i = 0; i < 7; i++) { const t = 0.385 + i * 0.031, z = 0.5 - f.long * t, w = f.wide(t) * 1.02, h = f.bot(t); k.tube([[w * 0.95, h * 0.12, z + 0.006], [w * 1.02, -h * 0.28, z], [w * 0.72, -h * 0.7, z - 0.01]], (q) => 0.0034 * (1 - 0.6 * q), { color: [0.82, 0.74, 0.56] }, 7, 5); }
  return k;
}
/** A piece torn off: flesh with a flap of scaly skin and a few thin bones. One unit across, lying on y = 0. */
function scrap(k: Kit, seed: number): Kit {
  const n = (x: number, y: number) => fbm(x * 3 + seed * 7, y * 3 + seed, 3, 221), raw: P3 = [0.5, 0.15, 0.11], pink: P3 = [0.66, 0.3, 0.22], skin: P3 = [0.2, 0.2, 0.15];
  k.surface(14, 22, (u, v) => { const a = v * Math.PI * 2, e = Math.sin(u * Math.PI), r = 0.36 * e * (0.72 + 0.6 * n(Math.cos(a), Math.sin(a) + u)); return [Math.cos(a) * r * 1.35, 0.13 + 0.15 * Math.cos(u * Math.PI) * (0.7 + 0.6 * n(u * 3, v * 2)), Math.sin(a) * r]; }, { color: (u, v) => mix3(raw, pink, smooth(0.35, 0.65, n(u * 7, v * 14))) });
  k.surface(10, 14, (u, v) => { const x = (u - 0.5) * 0.6 * (0.8 + 0.5 * n(v * 2, 4)), z = (v - 0.5) * 0.4; return [x + 0.05, 0.285 - 0.5 * x * x - 0.9 * z * z + 0.05 * n(u * 3, v * 3), z]; }, { color: (u, v) => times(skin, 0.7 + 0.6 * Math.abs(Math.sin(u * 19 + (Math.floor(v * 9) % 2) * 1.57))) });
  for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.13; k.tube([[-0.2, 0.16, z], [-0.42, 0.23, z * 1.2], [-0.62 + 0.06 * (i % 2), 0.18, z * 1.5]], (t) => 0.014 * (1.1 - 0.7 * t), { color: [0.84, 0.77, 0.6] }, 6, 4); }
  return k;
}
/** What lies about: whole fish on their side, and the pieces. */
export class Leavings {
  readonly group = new THREE.Group(); private fish: THREE.InstancedMesh; private bits: THREE.InstancedMesh[]; private n = 0; private m = [0, 0]; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(low: boolean, most = 3) {
    const wet = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.34, side: THREE.DoubleSide, clearcoat: 0.35, clearcoatRoughness: 0.3 }), c = (attribute('tint', 'vec4') as any).xyz; wet.colorNode = vec4(c, 1); wet.emissiveNode = c.mul(0.06); const all = (g: THREE.BufferGeometry, n: number) => { const o = new THREE.InstancedMesh(g, wet, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.group.add(o); return o; };
    this.fish = all(plain(synaptotylus(new Kit(low ? 0.6 : 1))), most); this.bits = [1, 2].map((s) => all(plain(scrap(new Kit(low ? 0.7 : 1), s)), 12));
  }
  begin(): void { this.n = 0; this.m = [0, 0]; }
  /** `up` is the height of the ground. The torn side lies on top. */
  lay(x: number, up: number, z: number, yaw: number, long: number): void { if (this.n >= this.fish.instanceMatrix.count) return; this.fish.setMatrixAt(this.n++, this.M.compose(this.at.set(x, up + long * 0.045, z), this.q.setFromEuler(this.e.set(0, yaw, Math.PI / 2, 'YXZ')), this.s.setScalar(long))); }
  bit(x: number, up: number, z: number, turn: number, size: number, kind: number): void { const i = kind % 2; if (this.m[i] >= 12) return; this.bits[i].setMatrixAt(this.m[i]++, this.M.compose(this.at.set(x, up - size * 0.03, z), this.q.setFromEuler(this.e.set(0, turn, 0)), this.s.setScalar(size))); }
  end(): void { [this.fish, ...this.bits].forEach((o, i) => { o.count = i ? this.m[i - 1] : this.n; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }); }
}
