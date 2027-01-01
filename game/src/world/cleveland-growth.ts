import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalView, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, texture, time, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { mix3 } from '../creature/scorpions.ts';
import { SEA, type Logs } from '../game/shale-sea.ts';
import type { Model } from '../ui/studio.ts';
import { lookThrough } from './coral.ts';
import { plain } from './orsten.ts';
import { mudTexture } from './textures.ts';
import { hollow } from './wet.ts';

const TAU = Math.PI * 2, times3 = (c: P3, m: number): P3 => [c[0] * m, c[1] * m, c[2] * m];
/**
 * A trunk of Archaeopteris, one unit long and lying along z, with its garden on the underside. Known: wood of this tree (named Callixylon) in the black shales of this time, some of it with sea lilies and lampshells
 * that had settled on it while it drifted (uky.edu/KGS/fossils/fossil-of-the-month_2022-03-Callixylon.php). Which sea lilies hung here, how many and how long they were is our guess.
 */
export function trunk(k: Kit, seed: number, many = 26, garden = true): Kit {
  const r = rng(seed), p = r() * 9, bend = (r() - 0.5) * 0.05, R = 0.047, fine = k.detail >= 0.8, mid = (t: number): P3 => [bend * Math.sin(t * Math.PI), 0.012 * Math.sin(t * 5 + p), t - 0.5], thick = (t: number) => R * lerp(1.16, 0.8, t) * (1 + 0.5 * smooth(0.09, 0, t)) * Math.sqrt(clamp(1 - smooth(0.985, 1, t) * 0.5));
  const stub: { t: number; a: number; l: number }[] = Array.from({ length: 7 }, () => ({ t: lerp(0.16, 0.93, r()), a: r() * TAU, l: 0.03 + r() * 0.07 }));
  // Bark in long ridges that split and join, and broken ends with splinters.
  const tone = (t: number, a: number, h: number): P3 => { const under = smooth(0.25, -0.5, Math.cos(a)), slime = fbm(t * 15 + p, a * 1.3, 2, 8); return mix3(mix3([0.085, 0.062, 0.04], [0.33, 0.25, 0.165], h), [0.13, 0.16, 0.06], clamp(0.75 * smooth(0.4, 0.7, slime) * (1 - under * 0.5))); };
  k.surface(fine ? 120 : 64, fine ? 64 : 34, (u, v) => { const a = v * TAU, c = mid(u), ridge = Math.abs(Math.sin(a * 9 + 1.6 * fbm(u * 10 + p, a, 2, 3) * 4)) ** 0.7, q = thick(u) * (0.93 + 0.11 * ridge + 0.1 * (fbm(u * 9, a * 1.1 + p, 2, 6) - 0.5)); return [c[0] + Math.sin(a) * q, c[1] + Math.cos(a) * q, c[2]]; }, { color: (u, v) => { const a = v * TAU, ridge = Math.abs(Math.sin(a * 9 + 1.6 * fbm(u * 10 + p, a, 2, 3) * 4)); return tone(u, a, ridge * 0.75 + 0.25 * fbm(u * 60, a * 6, 2, 9)); } });
  for (const t of [0, 1]) k.surface(6, fine ? 40 : 22, (u, v) => { const a = v * TAU, c = mid(t), q = thick(t) * 0.95 * (1 - u), out = (0.02 + 0.03 * Math.abs(Math.sin(a * 7 + p))) * smooth(0, 0.35, u) * (0.6 + 0.8 * fbm(a * 3, u * 6 + p, 2, 5)); return [c[0] + Math.sin(a) * q, c[1] + Math.cos(a) * q, c[2] + (t ? 1 : -1) * out]; }, { color: (u, v) => mix3([0.36, 0.25, 0.13], [0.17, 0.11, 0.06], 0.5 + 0.5 * Math.sin(u * 30 + v * 40)) });
  for (const s of stub) { const c = mid(s.t), q = thick(s.t), d: P3 = [Math.sin(s.a), Math.cos(s.a), 0.5]; k.tube([c, [c[0] + d[0] * (q + s.l * 0.5), c[1] + d[1] * (q + s.l * 0.5), c[2] + d[2] * s.l * 0.6], [c[0] + d[0] * (q + s.l), c[1] + d[1] * (q + s.l), c[2] + d[2] * s.l * 1.3]], (t) => q * lerp(0.42, 0.2, t) * Math.sqrt(1.02 - t ** 8), { color: (t) => mix3([0.2, 0.15, 0.09], [0.38, 0.28, 0.15], t ** 4) }, 9, 9); }
  // Broken roots at the thick end.
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + r(), c = mid(0.02), l = 0.07 + r() * 0.07; k.tube([[c[0], c[1], c[2] + 0.01], [c[0] + Math.sin(a) * l * 0.7, c[1] + Math.cos(a) * l * 0.7, c[2] - 0.02], [c[0] + Math.sin(a + 0.3) * l * 1.2, c[1] + Math.cos(a + 0.3) * l * 1.2, c[2] - 0.05 - r() * 0.04]], (t) => 0.017 * (1.15 - t), { color: (t) => mix3([0.2, 0.145, 0.085], [0.13, 0.09, 0.055], t) }, 9, 7); }
  if (!garden) return k;
  // Sea lilies hang head down by a short stalk, with their arms spread like an umbrella in the passing water.
  for (let i = 0; i < many; i++) {
    const clump = Math.floor(i / 3.4), t = clamp(0.08 + 0.86 * ((clump * 0.618 + p) % 1) + (r() - 0.5) * 0.09, 0.04, 0.97), a = Math.PI + (r() - 0.5) * 1.7, c = mid(t), q = thick(t), foot: P3 = [c[0] + Math.sin(a) * q * 0.95, c[1] + Math.cos(a) * q * 0.95, c[2]], H = lerp(0.07, 0.2, r() ** 1.3), sx = (r() - 0.5) * 0.06 + Math.sin(a) * 0.03, sz = (r() - 0.5) * 0.08, top: P3 = [foot[0] + sx, foot[1] - H, foot[2] + sz], rosy = r(), dark: P3 = mix3([0.4, 0.13, 0.11], [0.42, 0.28, 0.1], rosy), light: P3 = mix3([0.82, 0.42, 0.33], [0.86, 0.68, 0.34], rosy), w = lerp(0.028, 0.046, r());
    k.tube([foot, [foot[0] + sx * 0.2, foot[1] - H * 0.35, foot[2] + sz * 0.1], [foot[0] + sx * 0.7, foot[1] - H * 0.75, foot[2] + sz * 0.6], top], (u) => 0.0026 * (1 + 0.25 * Math.sign(Math.sin(u * 120))), { color: (u) => mix3([0.42, 0.34, 0.24], light, u * 0.6) }, fine ? 26 : 9, fine ? 6 : 4);
    k.ball([top[0], top[1] - 0.004, top[2]], [0.0065, 0.008, 0.0065], { color: mix3(dark, light, 0.4) }, 8, 8); const arms = fine ? 14 : 9, open = lerp(0.5, 1.06, r() ** 0.7), tx = (r() - 0.5) * 1.1, tz = (r() - 0.5) * 1.1;
    for (let j = 0; j < arms; j++) { const b = (j / arms) * TAU + r() * 0.2, L = w * (0.85 + 0.3 * r()), at = (u: number): P3 => { const d = 0.004 + L * Math.sin(u * 1.75 * open) * (0.35 + 0.65 * open), y = -0.004 - L * (0.95 + 0.7 * (1 - open) * u) * (1 - Math.cos(u * 1.9)) * 0.6 - L * 0.25 * u; return [top[0] + Math.cos(b) * d + tx * L * u, top[1] + y * (1 - 0.15 * Math.abs(tx)), top[2] + Math.sin(b) * d + tz * L * u]; }; k.tube([at(0), at(0.35), at(0.7), at(1)], (u) => 0.0015 * (1.25 - u), { color: (u) => mix3(dark, light, u) }, fine ? 8 : 4, fine ? 4 : 3);
      for (const s of [1, -1]) k.surface(fine ? 12 : 4, 1, (u, v) => { const g = at(0.1 + 0.88 * u), m = s * v * 0.0062 * Math.sqrt(clamp(1.03 - u)) * (fine ? 0.5 + 0.5 * Math.abs(Math.sin(u * 32)) : 1); return [g[0] - Math.sin(b) * m, g[1] - Math.abs(m) * 0.6, g[2] + Math.cos(b) * m]; }, { color: (_u, v) => mix3(dark, light, 0.4 + 0.6 * v), thin: 0.7 }); }
  }
  // Lampshells and small clams in crowds, and threads of weed along the waterline.
  for (let i = 0; i < many * 2.4; i++) { const t = clamp(0.06 + 0.88 * ((Math.floor(i / 5) * 0.381 + p) % 1) + (r() - 0.5) * 0.05), a = Math.PI + (r() - 0.5) * 2.6, c = mid(t), q = thick(t) * 1.01, s = 0.004 + r() ** 1.6 * 0.011, o: P3 = [c[0] + Math.sin(a) * (q + s * 0.4), c[1] + Math.cos(a) * (q + s * 0.4), c[2]]; const d: P3 = [Math.sin(a + (r() - 0.5)), Math.cos(a + (r() - 0.5)), (r() - 0.5) * 0.9], spin = r() * TAU, e: P3 = [Math.cos(a) * Math.cos(spin), -Math.sin(a) * Math.cos(spin), Math.sin(spin)], g: P3 = [Math.cos(a) * -Math.sin(spin), Math.sin(a) * Math.sin(spin), Math.cos(spin)], hue = r(), flat = 0.4 + r() * 0.25;
    /* Two ribbed valves that meet in a sharp edge, narrow where they hold on. */ k.surface(fine ? 9 : 5, fine ? 20 : 9, (u, v) => { const w = v * TAU, q = Math.sin(u * Math.PI), x = -Math.cos(u * Math.PI), W = q * (0.72 + 0.34 * x) * s, rib = 1 + 0.05 * Math.sin(w * 9), A = Math.cos(w) * W * rib, B = Math.sign(Math.sin(w)) * Math.abs(Math.sin(w)) ** 1.5 * W * flat * rib; return [o[0] + d[0] * x * s + e[0] * A + g[0] * B, o[1] + d[1] * x * s + e[1] * A + g[1] * B, o[2] + d[2] * x * s + e[2] * A + g[2] * B]; }, { color: (u, v) => times3(mix3([0.34, 0.27, 0.2], mix3([0.72, 0.66, 0.54], [0.5, 0.42, 0.36], hue), 0.35 + 0.65 * u), 0.8 + 0.2 * Math.sin(u * 30) + 0.08 * Math.sin(v * TAU * 9)) }); }
  for (let i = 0; i < many * 3; i++) { const t = r(), a = (r() < 0.5 ? 1 : -1) * lerp(1.1, 2.5, r()), c = mid(t), q = thick(t) * 0.97, l = 0.018 + r() ** 2 * 0.075, f: P3 = [c[0] + Math.sin(a) * q, c[1] + Math.cos(a) * q, c[2]], g = 0.6 + r() * 0.7, x = Math.sign(a) * 0.012 + (r() - 0.5) * 0.02, z = (r() - 0.5) * 0.04; k.tube([f, [f[0] + x, f[1] - l * 0.5, f[2] + z * 0.4], [f[0] + x * 0.6, f[1] - l, f[2] + z]], (u) => 0.0017 * (1.15 - u), { color: (u) => mix3([0.1 * g, 0.16 * g, 0.045], [0.34 * g, 0.4 * g, 0.11], u), thin: 0.7 }, 5, 3); }
  return k;
}
/** Wood and its garden. What hangs sways with the swell. */
function woodSkin(own: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, side: THREE.DoubleSide }), tint = attribute('tint', 'vec4') as any, g = positionGeometry as any, map = texture(mudTexture(256), g.zy.add(g.x.mul(0.7)).mul(own ? 9 : 5)) as any, paint = tint.xyz.mul(map.a.mul(0.9).add(0.55)).mul(hollow(map.b, 0.9)) as any, face = (normalView as any).dot(positionViewDirection).abs();
  m.colorNode = vec4(paint, 1); m.emissiveNode = paint.mul(tint.w.mul(0.35)).mul(smoothstep(-0.3, 0.9, (normalWorldGeometry as any).y.abs().oneMinus())).add(paint.mul(face.oneMinus().pow(2)).mul(0.13)); m.roughnessNode = float(0.86).sub(map.a.mul(0.3));
  if (own) { const q = positionLocal as any, hang = g.y.negate().sub(0.045).max(0).mul(5) as any, w = time.mul(0.8).add(q.x.mul(0.05)).add(q.z.mul(0.04)) as any; m.positionNode = q.add((vec3 as any)(sin(w.add(g.y.mul(5))).mul(hang).mul(1.7), 0, sin(w.mul(0.83).add(1.7).add(g.y.mul(4))).mul(hang).mul(1.5))); return lookThrough(m); } return m;
}
/** Old wood on the bottom, black and soft, half sunk in the mud. */
export function sunkenSkin(): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }), tint = attribute('tint', 'vec4') as any, map = texture(mudTexture(256), (positionWorld as any).xz.div(11)) as any, up = (normalWorldGeometry as any).y as any; m.colorNode = vec4(mix(tint.xyz.mul(0.35), vec3(0.055, 0.052, 0.045).mul(map.a.add(0.5)), smoothstep(0.35, 0.9, up.add(map.a.sub(0.5).mul(0.5)))), 1); return m; }
export const logModel = (): Model => { const g = new THREE.Group(), m = new THREE.Mesh(plain(trunk(new Kit(1.2), 5, 30)), woodSkin(false)); m.scale.setScalar(8); m.position.y = 3.3; g.add(m); return { group: g, size: 5, mid: 2.6 }; };

/** All logs, drawn where the rules have them. */
export class Driftwood {
  readonly group = new THREE.Group(); private meshes: THREE.InstancedMesh[]; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private s = new THREE.Vector3(); private clock = 0;
  constructor(count: number, low: boolean) { const skin = woodSkin(true); this.meshes = [5, 14, 23].map((seed) => { const m = new THREE.InstancedMesh(plain(trunk(new Kit(low ? 0.6 : 1), seed, low ? 20 : 34)), skin, Math.ceil(count / 3) + 1); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }); }
  update(dt: number, logs: Logs, eye: { x: number; z: number }, far: number): void { this.clock += dt; const n = [0, 0, 0]; for (const l of logs.list) { if (Math.hypot(l.x - eye.x, l.z - eye.z) > Math.min(far, SEA * 1.5)) continue; this.meshes[l.form].setMatrixAt(n[l.form]++, this.M.compose(this.at.set(l.x, l.y, l.z), this.q.setFromEuler(this.e.set(0.02 * Math.sin(this.clock * 0.5 + l.seed), l.yaw, 0.05 * Math.sin(this.clock * 0.37 + l.seed * 2), 'YXZ')), this.s.setScalar(l.long))); } this.meshes.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); }
}
