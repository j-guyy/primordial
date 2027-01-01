import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, screenCoordinate, sin, smoothstep, texture, time, varying, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { bed, type Raft, type Rafts, type Sponge } from '../game/rafts.ts';
import type { Model } from '../ui/studio.ts';
import { lookThrough } from './coral.ts';
import { reefSkin } from './gogo-reef.ts';
import { clams, conulariids, spinyshells, starfish, twigbush } from './bear-gulch-floor.ts';
import { stalklily } from './garden.ts';
import { plain } from './orsten.ts';
import { mudTexture } from './textures.ts';

/** What grows in the bay: sponges that branch like small trees, and tangles of seaweed with clams on them. Their outlines follow what is written about the fossils; the finer shape and every colour are ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Arborispongia, one unit tall: a stout foot that forks again and again into blunt fingers. Every branch keeps clear of the others. */
export function arborispongia(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), foot: P3 = [0.42, 0.33, 0.22], live: P3 = [0.78, 0.56, 0.31], tip: P3 = [0.92, 0.76, 0.52], branch = (at: P3, way: number, out: number, long: number, wide: number, step: number): void => {
    const bend = (r() - 0.5) * 0.9, end: P3 = [at[0] + Math.sin(way) * long * out, at[1] + long * Math.sqrt(Math.max(0.2, 1 - out * out)), at[2] + Math.cos(way) * long * out], mid: P3 = [(at[0] + end[0]) / 2 + Math.sin(way + 1.57) * bend * wide, (at[1] + end[1]) / 2 - long * out * 0.12, (at[2] + end[2]) / 2 + Math.cos(way + 1.57) * bend * wide], last = step >= (fine ? 4 : 2);
    const round = (t: number) => (last ? Math.sqrt(clamp((1.02 - t) / 0.14)) : 1); k.tube([at, mid, end], (t) => wide * lerp(1, last ? 0.9 : 0.8, t) * (1 + 0.13 * Math.sin(t * 9 + seed + step)) * round(t), { color: (t) => mix3(mix3(foot, live, smooth(0.05, 0.45, at[1] + t * (end[1] - at[1]))), tip, last ? smooth(0.4, 1, t) : 0), thin: (t) => lerp(0.6, 1, smooth(0.05, 0.4, at[1] + t * 0.2)) }, fine ? 9 : 4, fine ? 10 : 5);
    if (last) return; const n = step === 0 ? 3 : 2, turn = r() * TAU; for (let i = 0; i < n; i++) branch([end[0], end[1] - wide * 0.3, end[2]], step === 0 ? turn + (i * TAU) / n : way + (i - 0.5) * 1.9 + (r() - 0.5) * 0.5, clamp(out * 0.75 + 0.26 + r() * 0.16, 0, 0.72), long * lerp(0.78, 1.02, r()), wide * (fine ? 0.82 : 0.86), step + 1);
  };
  branch([0, -0.05, 0], r() * TAU, 0.05, 0.2, 0.044, 0); k.surface(4, fine ? 16 : 8, (u, v) => { const a = v * TAU, q = 0.12 - 0.08 * u; return [Math.cos(a) * q * (1 + 0.2 * Math.sin(a * 5 + seed)), -0.03 + 0.1 * u * u, Math.sin(a) * q * (1 + 0.2 * Math.sin(a * 5 + seed))]; }, { color: foot, thin: 0.2 }); return k;
}
/** The sponge on the turntable. */
export const spongeModel = (): Model => { const g = new THREE.Group(), m = new THREE.Mesh(plain(arborispongia(new Kit(1.4), 3, 1)), reefSkin(512, false, 1.1)); m.scale.setScalar(4.4); g.add(m); return { group: g, size: 4.4, mid: 2.1 }; };

const shown = (list: [(k: Kit, seed: number) => Kit, number, number, number][], size: number, mid: number): Model => { const g = new THREE.Group(), skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); for (const [make, s, x, z] of list) { const m = new THREE.Mesh(plain(make(new Kit(1.6), 3)), skin); m.scale.setScalar(s); m.position.set(x, 0, z); g.add(m); } return { group: g, size, mid }; };
/** What lives at the feet of the sponges, and the starfish, on the turntable. */
export const settlersModel = (): Model => shown([[spinyshells, 2.4, -0.9, 0.9], [clams, 2.2, 1.1, 0.9], [conulariids, 2.4, 0.9, -0.8], [twigbush, 2.2, -1, -0.8], [stalklily, 3.6, 0, -0.2]], 4.6, 1.5), starfishModel = (): Model => shown([[starfish, 4.2, 0, 0]], 4, 0.3);

/** Every sponge in the bay, of which those around the eye are drawn: in full close by, and more simply from afar. */
export class Sponges {
  readonly group = new THREE.Group(); private batches: { near: THREE.InstancedMesh; far: THREE.InstancedMesh; list: (Sponge & { y: number })[] }[] = []; private last = new THREE.Vector3(1e9, 0, 0); private low: boolean; /** How far each sponge has thinned out, and which of them are drawn in full, in their order. */ private gone = new Map<Sponge, number>(); private close: Sponge[][] = [];
  constructor(list: Sponge[], size: number, low: boolean) {
    // One that stands between the lens and the animal goes as a whole. Thinned out only where it is in the way, a sponge looked like torn cloth.
    this.low = low; const skin = reefSkin(size, true, 4.2), dots = (screenCoordinate as any).x.mul(0.06711056).add((screenCoordinate as any).y.mul(0.00583715)).fract().mul(52.9829189).fract(); skin.maskNode = (skin.maskNode as any).and((varying(attribute('gone', 'float') as any) as any).mul(1.02).lessThan(dots.add(0.015)));
    const seeds = low ? [3, 12] : [3, 12, 27];
    seeds.forEach((seed, i) => { const make = (fine: number, most: number) => { const g = plain(arborispongia(new Kit(fine ? 1 : 0.8), seed, fine)); for (const n of ['hue', 'gone']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); const m = new THREE.InstancedMesh(g, skin, most); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!fine || !low; m.count = 0; this.group.add(m); return m; }; this.batches.push({ near: make(1, low ? 14 : 30), far: make(0, 170), list: list.filter((_, n) => n % seeds.length === i).map((s) => ({ ...s, y: bed(s.x, s.z) })) }); });
  }
  /** `wide` is how much room round the animal has to stay clear. */
  update(eye: THREE.Vector3, at: THREE.Vector3, wide: number): void { this.place(eye); this.clear(eye, at, wide); }
  private clear(eye: THREE.Vector3, at: THREE.Vector3, wide: number): void {
    const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, flat = dx * dx + dz * dz; this.batches.forEach((b, i) => {
      const hide = b.near.geometry.attributes.gone as THREE.BufferAttribute; (this.close[i] ?? []).forEach((s, n) => {
        // Where the line from the lens to the animal passes this sponge, and whether it does so lower than its top. The one it winds round, or lies under, stays.
        const t = clamp(((s.x - eye.x) * dx + (s.z - eye.z) * dz) / Math.max(1, flat), 0, 1), off = Math.hypot(s.x - eye.x - dx * t, s.z - eye.z - dz * t), high = eye.y + dy * t - bed(s.x, s.z), own = Math.hypot(s.x - at.x, s.z - at.z) < 5 + s.h * 0.16, want = !own && t < 0.97 && off < s.h * 0.34 + wide * 0.5 && high < s.h * 1.05 + wide ? 1 : 0, was = this.gone.get(s) ?? 0, now = was + clamp(want - was, -0.07, 0.07);
        if (now > 0) this.gone.set(s, now); else this.gone.delete(s); if (hide.getX(n) !== now) { hide.setX(n, now); hide.needsUpdate = true; }
      });
    });
  }
  private place(eye: THREE.Vector3): void {
    if (this.last.distanceTo(eye) < 9) return; this.last.copy(eye); const reach = this.low ? 380 : 520, M = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3();
    for (const [k, b] of this.batches.entries()) {
      const close = b.list.map((s) => ({ s, d: Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z) })).filter((e) => e.d < reach).sort((x, y) => x.d - y.d); let n = 0, f = 0; const mine: Sponge[] = (this.close[k] = []);
      for (const { s, d } of close) { const m = d < 130 && n < b.near.instanceMatrix.count ? b.near : b.far, i = m === b.near ? (mine.push(s), n++) : f++; if (i >= m.instanceMatrix.count) break; m.setMatrixAt(i, M.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw), size.set(s.h * 0.92, s.h, s.h * 0.92))); (m.geometry.attributes.hue as THREE.BufferAttribute).setX(i, s.tone < 0.42 ? s.tone * 0.3 : s.tone < 0.56 ? 0.27 : 0.5 + s.tone * 0.22); }
      for (const [m, count] of [[b.near, n], [b.far, Math.min(f, b.far.instanceMatrix.count)]] as const) { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.hue.needsUpdate = true; }
    }
  }
}

/** A raft of weed, one unit from its middle to its rim: a matted top, ribbons that hang from it, and clams that hold on to them. */
export function weed(k: Kit, seed: number, many: number): Kit {
  const r = rng(seed), lobes = [r() * 6, r() * 6], rim = (a: number) => 0.86 + 0.1 * Math.sin(a * 2 + lobes[0]) + 0.08 * Math.sin(a * 5 + lobes[1]), olive: P3 = [0.25, 0.27, 0.07], gold: P3 = [0.66, 0.5, 0.13], rust: P3 = [0.38, 0.2, 0.08];
  // Every blade is a trough with a dark rib and a pale, ruffled rim, and it gets darker towards the heart of the tangle, where no light comes.
  const across = many > 250 ? 4 : 2, ribbon = (way: P3[], wide: number, side: number, tone: number, bits: number) => { const c = new THREE.CatmullRomCurve3(way.map((p) => new THREE.Vector3(...p))), q = new THREE.Vector3(), x = Math.cos(side), z = Math.sin(side), body = tone < 0.55 ? mix3(olive, gold, tone) : mix3(olive, rust, tone - 0.3); k.surface(across > 2 ? bits + 4 : bits, across, (u, v) => { c.getPoint(u, q); const e = v * 2 - 1, w = 0.5 * e * wide * Math.sqrt(clamp((1.03 - u) / 0.18)) * (1 + 0.3 * Math.sin(u * 19 + side * 3)), cup = wide * (0.34 * e * e + 0.13 * Math.abs(e) ** 3 * Math.sin(u * 16 + side * 5 + e * 1.4)); return [q.x + x * w - z * cup, q.y + 0.25 * cup, q.z + z * w + x * cup]; }, { color: (u, v) => { c.getPoint(u, q); const e = Math.abs(v * 2 - 1), deep = lerp(0.22, 1, smooth(0.15, 0.85, Math.max(Math.hypot(q.x, q.z), -q.y * 1.15 + 0.06, q.y * 5))), n = deep * lerp(0.62, 1.16, smooth(0, 0.35, e)), b = mix3(mix3([body[0] * 0.5, body[1] * 0.5, body[2] * 0.5], body, smooth(0, 0.4, u)), gold, 0.5 * smooth(0.7, 1, u) + 0.3 * smooth(0.6, 1, e)); return [b[0] * n, b[1] * n, b[2] * n]; }, thin: 0.8 }); };
  // The mat: long ribbons that wind about each other, a hand high.
  for (let i = 0; i < many * 0.55; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.8 * rim(a), t = r() * TAU, l = 0.16 + r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, y = -0.16 * d * d - 0.06 + 0.3 * r() * (1 - d * d), at = (s: number, h: number): P3 => { const X = x + Math.cos(t + s * 1.2) * l * s, Z = z + Math.sin(t + s * 1.2) * l * s, e = Math.hypot(X, Z), f = e > 0.98 ? 0.98 / e : 1; return [X * f, y + h, Z * f]; }; ribbon([at(-1, -0.04 * r()), at(-0.4, 0.07 * r()), at(0.4, 0.07 * r()), at(1, -0.1 * r())], 0.035 + r() * 0.045, r() * TAU, r(), 7); }
  // The fringe, longest under the middle.
  for (let i = 0; i < many; i++) { const a = i * 2.4, d = Math.sqrt((i + r()) / many) * 0.84 * rim(a), top = 0.06 - 0.2 * d * d, long = lerp(0.74, 0.16, d ** 1.5) * lerp(0.4, 1, r()) * (0.8 + 0.2 * Math.sin(a * 3 + lobes[1])), x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.16 * (r() - 0.5), c = 0.16 * (r() - 0.5); ribbon([[x, top, z], [x + s, top - long * 0.33, z + c], [x - s * 0.6, top - long * 0.68, z - c * 0.6], [x + s * 1.3, top - long, z + c * 1.3]], 0.014 + r() ** 2 * 0.05, r() * TAU, r(), 8); }
  // Small floats among the blades, as on brown seaweeds of today: our guess at what kept it up.
  for (let i = 0; i < many * 0.14; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.86 * rim(a), s = 0.011 + r() * 0.011, c: P3 = [Math.cos(a) * d, 0.05 - 0.2 * d * d - r() * 0.2, Math.sin(a) * d]; k.surface(5, 7, (u, v) => { const e = u * Math.PI, q = v * TAU; return [c[0] + Math.sin(e) * Math.cos(q) * s, c[1] + Math.cos(e) * s * 1.35, c[2] + Math.sin(e) * Math.sin(q) * s]; }, { color: (u) => mix3([0.72, 0.56, 0.2], [0.36, 0.25, 0.08], u), thin: 0.6 }); }
  for (let i = 0; i < many * 0.16; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.7, c: P3 = [Math.cos(a) * d, -r() * 0.42 * (1 - d * 0.6), Math.sin(a) * d], t = r() * TAU, s = 0.022 + r() * 0.02; for (const h of [-1, 1]) k.surface(4, 8, (u, v) => { const q = v * TAU, w = s * u; return [c[0] + Math.cos(t) * Math.cos(q) * w - Math.sin(t) * h * s * 0.45 * Math.sqrt(1 - u * u * 0.98), c[1] + Math.sin(q) * w * 0.75, c[2] + Math.sin(t) * Math.cos(q) * w + Math.cos(t) * h * s * 0.45 * Math.sqrt(1 - u * u * 0.98)]; }, { color: (u) => mix3([0.42, 0.45, 0.5], [0.86, 0.84, 0.76], Math.abs(Math.sin(u * 11))), thin: 0 }); }
  return k;
}
/** Weed that has sunk: a slumped heap of blades, dark with rot, one unit from its middle to its rim. The clams that rode on it lie about it. */
export function wreck(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7, lobe = r() * 6, R = (a: number) => 0.7 + 0.16 * Math.sin(a * 2 + lobe) + 0.08 * Math.sin(a * 5 - lobe), top = (x: number, z: number) => 0.3 * Math.max(0, 1 - (Math.hypot(x, z) / R(Math.atan2(z, x))) ** 1.6), rot: P3 = [0.085, 0.07, 0.03], brown: P3 = [0.27, 0.19, 0.07];
  k.surface(7, 26, (u, v) => { const a = v * TAU, d = u * R(a), x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, top(x, z) * (0.82 + 0.16 * Math.sin(x * 23 + seed) * Math.sin(z * 19)) - 0.02, z]; }, { color: (u) => mix3(rot, [0.14, 0.115, 0.05], u), thin: 0 });
  for (let i = 0; i < (few ? 70 : 170); i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.85 * R(a), t = a + (r() - 0.5) * 2.6, l = 0.22 + r() * 0.42, wide = 0.03 + r() * 0.05, tone = r(), lift = 0.012 + r() * 0.05, bend = (r() - 0.5) * 1.6, x0 = Math.cos(a) * d, z0 = Math.sin(a) * d; k.surface(8, 2, (u, v) => { const way = t + bend * u, x = x0 + Math.cos(way) * l * u, z = z0 + Math.sin(way) * l * u, e = v * 2 - 1, w = e * wide * Math.sqrt(clamp(u / 0.08) * clamp((1.03 - u) / 0.2)); return [x - Math.sin(way) * w, top(x, z) + lift * (0.4 + 0.6 * Math.sin(u * 7 + seed + i) ** 2) + 0.3 * Math.abs(w), z + Math.cos(way) * w]; }, { color: (u, v) => { const e = Math.abs(v * 2 - 1), c = mix3(rot, brown, tone * (0.35 + 0.65 * e)); return mix3(c, [0.36, 0.3, 0.16], 0.35 * smooth(0.75, 1, u) * tone); }, thin: 0.2 }); }
  for (let i = 0; i < (few ? 16 : 34); i++) { const a = r() * TAU, d = (0.35 + 0.75 * r()) * R(a), x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.022 + r() * 0.026, t = r() * TAU, y = top(x, z), tip = 0.3 + r() * 0.5; k.surface(4, 10, (u, v) => { const q = v * TAU, X = Math.cos(q) * s * u, Z = Math.sin(q) * s * 0.76 * u; return [x + X * Math.cos(t) - Z * Math.sin(t), y + 0.012 + s * 0.42 * Math.sqrt(1 - u * u * 0.97) + X * tip * 0.5, z + X * Math.sin(t) + Z * Math.cos(t)]; }, { color: (u) => mix3([0.44, 0.42, 0.38], [0.8, 0.76, 0.64], Math.abs(Math.sin(u * 9))), thin: 0 }); }
  return k;
}
/** A drift of shells, one unit from its middle to its rim, of clams that fell from the weed above. */
export function shellbank(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7, lobe = r() * 6, R = (a: number) => 0.74 + 0.18 * Math.sin(a * 2 + lobe) + 0.07 * Math.sin(a * 3 - lobe * 2), n = few ? 170 : 420;
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) ** 1.2 * R(a) * (1 + 0.5 * r() ** 4), x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.1 * Math.max(0, 1 - (d / 0.8) ** 1.5), s = (0.02 + r() ** 1.6 * 0.05) * (1.15 - 0.3 * d), t = r() * TAU, tip = (r() - 0.5) * 1.3, up = r() < 0.72 ? 1 : -1, tone = 0.68 + r() * 0.4, warm = r(); k.surface(few ? 3 : 4, few ? 8 : 12, (u, v) => { const q = v * TAU, X = Math.cos(q) * s * u, Z = Math.sin(q) * s * 0.76 * u; return [x + X * Math.cos(t) - Z * Math.sin(t), y + s * 0.3 + up * s * 0.4 * (Math.sqrt(1 - u * u * 0.97) - 0.4) + X * tip * 0.5, z + X * Math.sin(t) + Z * Math.cos(t)]; }, { color: (u) => { const b = tone * (0.72 + 0.28 * Math.sin(u * 15 + i)); return mix3([0.5 * b, 0.43 * b, 0.31 * b], warm > 0.8 ? [0.66 * b, 0.6 * b, 0.47 * b] : [0.25 * b, 0.235 * b, 0.21 * b], warm); }, thin: 0 }); }
  return k;
}
/** A sponge that broke off and lies on its side, bleached and half sunk. */
export function fallen(k: Kit, seed: number): THREE.BufferGeometry { const g = plain(arborispongia(k, seed, 1)), t = g.attributes.tint as THREE.BufferAttribute; for (let i = 0; i < t.count; i++) { const b = (t.getX(i) + t.getY(i) + t.getZ(i)) / 3; t.setXYZ(i, lerp(t.getX(i), b, 0.7) * 0.62, lerp(t.getY(i), b, 0.7) * 0.6, lerp(t.getZ(i), b, 0.7) * 0.5); } return g.rotateZ(1.42).translate(0.5, 0.11, 0); }
export const wrecksModel = (): Model => shown([[wreck, 1.8, -1.9, 0], [shellbank, 1.6, 1.8, 0]], 4, 0.3);
function weedSkin(own: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, side: THREE.DoubleSide }), tint = attribute('tint', 'vec4') as any, p = positionWorld as any, g = positionGeometry as any, map = texture(mudTexture(256), g.xz.add(g.y.mul(0.7)).mul(2.3)) as any, paint = tint.xyz.mul(map.a.mul(0.7).add(0.6)) as any, face = (normalView as any).dot(positionViewDirection).abs();
  // Light from above shines through the ribbons, which is what one sees of them from below.
  m.colorNode = vec4(paint, 1); m.emissiveNode = paint.mul(vec3(1.25, 1.07, 0.4)).mul(tint.w).mul(smoothstep(-0.75, 0.15, g.y).mul(0.3).add(0.1)).add(paint.mul(face.oneMinus().pow(2)).mul(0.14));
  if (own) { const q = positionLocal as any, hang = g.y.negate().add(0.06).max(0) as any, w = time.mul(1.05).add(q.x.mul(0.06)).add(q.z.mul(0.045)) as any; m.positionNode = q.add((vec3 as any)(sin(w.add(g.y.mul(3.2))).mul(hang).mul(4.2), sin(w.mul(0.8).add(g.x.mul(3))).mul(0.55), sin(w.mul(0.83).add(1.7).add(g.y.mul(2.7))).mul(hang).mul(3.4))); }
  m.roughnessNode = mix(float(0.75), float(0.42), tint.w); void p; return own ? lookThrough(m) : m;
}
export const weedModel = (): Model => { const g = new THREE.Group(), m = new THREE.Mesh(plain(weed(new Kit(1), 5, 300)), weedSkin(false)); m.scale.setScalar(3); m.position.y = 3; g.add(m); return { group: g, size: 4.4, mid: 2.4 }; };
/** All rafts, drawn where the rules have them. */
export class Weed {
  readonly group = new THREE.Group(); private meshes: THREE.InstancedMesh[]; private X = new THREE.Vector3(); private Y = new THREE.Vector3(0, 1, 0); private a = new THREE.Quaternion(); private b = new THREE.Quaternion(); private at = new THREE.Vector3(); private s = new THREE.Vector3(); private M = new THREE.Matrix4();
  constructor(count: number, low: boolean) { const skin = weedSkin(true); this.meshes = [5, 14, 23].map((seed) => { const m = new THREE.InstancedMesh(plain(weed(new Kit(1), seed, low ? 210 : 420)), skin, Math.ceil(count / 3) + 1); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }); }
  update(rafts: Rafts, eye: { x: number; z: number }): void {
    const n = [0, 0, 0], turn = (r: Raft) => this.a.setFromAxisAngle(this.X.set(Math.cos(r.lean), 0, -Math.sin(r.lean)), r.tilt).multiply(this.b.setFromAxisAngle(this.Y, r.yaw)); for (const r of rafts.list) { if (Math.hypot(r.x - eye.x, r.z - eye.z) > 560) continue; this.meshes[r.form].setMatrixAt(n[r.form]++, this.M.compose(this.at.set(r.x, r.y, r.z), turn(r), this.s.setScalar(r.r))); }
    this.meshes.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}
