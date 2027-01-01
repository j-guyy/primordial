import { bed } from '../core/thrift.ts';
import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, texture, time, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Local } from './community.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Terrain } from './terrain.ts';
import { mudTexture } from './textures.ts';
import { hollow, settled } from './wet.ts';

/**
 * What grows on the sea floor besides the things an animal can bump into: seaweeds, and soft animals that stay in one place and look like plants. Each shape is
 * one unit tall and stands on the mud. All of them bend aside for the player. Their outlines follow fossils; every colour, and how thickly they stand, is our guess.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Sinocylindra: long, bare threads that never fork, a third of a millimetre wide, curling as they rise. */
export function threadweed(k: Kit, seed: number): Kit {
  const r = rng(seed); for (let i = 0; i < 15; i++) {
    const a = r() * TAU, out = 0.1 + r() * 0.42, top = 0.45 + r() * 0.55, curl = (r() - 0.5) * 2.6, at = (t: number): P3 => { const q = a + curl * t * t, w = 0.03 + out * t ** 1.3; return [Math.cos(q) * w, t * top * (1 - 0.18 * t * t) - 0.02, Math.sin(q) * w]; }, k0 = 0.75 + r() * 0.5;
    k.tube([at(0), at(0.3), at(0.6), at(0.85), at(1)], (t) => 0.0095 * (1 - 0.45 * t), { color: (t) => mix3([0.1 * k0, 0.11 * k0, 0.045], [0.33 * k0, 0.36 * k0, 0.13], t) }, 12, 4);
  } return k;
}
/** A chancelloriid: a closed bag of skin set with little stars of hollow spines. `spines` is long on Chancelloria and short on Allonnia. */
export function thornbag(k: Kit, seed: number, wide: number, spines: number): Kit {
  const r = rng(seed), bend = (r() - 0.5) * 0.22, c = (t: number): [number, number] => [bend * t * t, bend * 0.6 * Math.sin(t * 2.4)], R = (t: number) => wide * lerp(0.34, 1, smooth(0, 0.62, t)) * Math.sqrt(clamp((1.015 - t) / 0.16)) ** 0.8, low: P3 = [0.17, 0.1, 0.07], high: P3 = [0.46, 0.27, 0.17];
  k.surface(k.detail < 0.7 ? 14 : 24, k.detail < 0.7 ? 12 : 20, (t, v) => { const [x, z] = c(t), a = v * TAU, q = R(t) * (1 + 0.05 * Math.sin(a * 5 + t * 9)); return [x + Math.sin(a) * q, t - 0.03, z + Math.cos(a) * q]; }, { color: (t, v) => { const n = 0.5 + 0.5 * Math.sin(v * TAU * 9 + t * 60) * Math.sin(t * 74 - v * 20); return mix3(low, high, smooth(0, 0.8, t) * (0.62 + 0.38 * n)); } });
  const many = k.detail < 0.7 ? 30 : 60; for (let i = 0; i < many; i++) {
    const t = 0.1 + 0.88 * ((i + 0.5) / many), a = i * 2.4 + r() * 0.3, [x, z] = c(t), q = R(t), up: P3 = [Math.sin(a), 0.25, Math.cos(a)], side: P3 = [Math.cos(a), 0, -Math.sin(a)];
    for (let s = 0; s < 4; s++) { const w = (s / 4) * TAU + 0.6 + i, L = spines * (0.7 + 0.5 * r()), o = (f: number, g: number): P3 => [x + up[0] * (q + L * f) + side[0] * Math.cos(w) * L * g, t - 0.03 + (Math.sin(w) * 0.8 + 0.35) * L * g + L * f * 0.2, z + up[2] * (q + L * f) + side[2] * Math.cos(w) * L * g]; k.tube([o(-0.05, 0), o(0.3, 0.4), o(0.62, 1)], (f) => (k.detail < 0.7 ? 0.008 : 0.006) * (1.05 - f), { color: [0.6, 0.51, 0.36] }, 3, 3); }
  } return k;
}
/** Choia: a low disc with long, glassy needles all round, propped up on them just clear of the mud. One unit across the needles. */
export function needledisc(k: Kit, seed: number): Kit {
  const r = rng(seed); k.surface(7, 26, (u, v) => { const a = v * TAU, q = 0.22 * u; return [Math.sin(a) * q, 0.07 + 0.075 * Math.sqrt(1 - u * u * 0.96), Math.cos(a) * q]; }, { color: (u, v) => mix3([0.62, 0.52, 0.32], [0.36, 0.29, 0.17], 0.5 + 0.5 * Math.cos(v * TAU * 21) * u) });
  for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU + r() * 0.1, L = i % 3 ? 0.3 + r() * 0.06 : 0.42 + r() * 0.08, dip = i % 3 ? 0.075 : 0.015; k.tube([[Math.sin(a) * 0.15, 0.095, Math.cos(a) * 0.15], [Math.sin(a) * L * 0.7, 0.09, Math.cos(a) * L * 0.7], [Math.sin(a) * L, dip, Math.cos(a) * L]], (t) => 0.007 * (1.1 - t), { color: [0.78, 0.7, 0.48] }, 3, 3); } return k;
}
/** Takakkawia: a slim sponge a few centimetres tall, whose spicules make blades that stand out like fins and flare towards the top. */
export function finsponge(k: Kit, seed: number): Kit {
  const r = rng(seed), bend = (r() - 0.5) * 0.2, R = (t: number) => 0.035 + 0.055 * smooth(0, 0.8, t), body: P3 = [0.27, 0.19, 0.1], fin: P3 = [0.46, 0.35, 0.19];
  k.surface(12, 14, (t, v) => { const a = v * TAU; return [bend * t * t + Math.sin(a) * R(t), t * 0.9 - 0.02, Math.cos(a) * R(t)]; }, { color: (t) => mix3([0.27, 0.21, 0.14], body, smooth(0, 0.6, t)) });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + seed, big = i % 2 ? 0.6 : 1; k.surface(12, 3, (t, v) => { const f = v * big * 0.17 * smooth(0.05, 0.85, t) * (1 + 0.05 * Math.sin(t * 40)); return [bend * t * t + Math.sin(a) * (R(t) * 0.9 + f), t * 0.9 + v * 0.1 * t, Math.cos(a) * (R(t) * 0.9 + f)]; }, { color: (t, v) => mix3(body, fin, clamp(v + 0.35 * Math.abs(Math.sin(t * 38 + v * 3)))) }); } return k;
}
/** Dictyophycus: a tuft of small, leaf-like lobes made of a fine net. The skin cuts the meshes of the net. */
export function netweed(k: Kit, seed: number): Kit {
  const r = rng(seed); for (let i = 0; i < 11; i++) {
    const q = i / 11, a = i * 2.4 + r() * 0.5, top = lerp(0.95, 0.5, q) * (0.9 + r() * 0.15), out = lerp(0.05, 0.52, q), wide = 0.13 + r() * 0.05, p = r() * 6, tone = 0.75 + r() * 0.45, s = Math.sin(a), c = Math.cos(a);
    k.surface(12, 6, (t, v) => { const w = wide * Math.sqrt(clamp(Math.sin(Math.PI * clamp(t * 0.985 + 0.012) ** 1.35))) * (v * 2 - 1), lie = out * t ** 1.3 + 0.035 * Math.sin(t * 6 + v * 3 + p) * t + 1.6 * w * w; return [s * lie + c * w, t * top * (1 - 0.12 * q * t) - 0.02, c * lie - s * w]; }, { color: (t) => mix3([0.13 * tone, 0.04, 0.045], [0.52 * tone, 0.16, 0.15], t) });
  } return k;
}
/** Cyclocrinites: a green ball the size of a cherry or a plum, tiled with little facets, on a short stalk. A few stand together. */
export function ballweed(k: Kit, seed: number): Kit {
  const r = rng(seed), balls: [number, number, number][] = [[0, 0, 0.36], [0.5, 0.2, 0.24], [-0.24, 0.5, 0.19]];
  for (const [x, z, R] of balls.slice(0, 1 + (seed % 3))) {
    const y = R === 0.36 ? 0.62 : R * 1.75, dots = Array.from({ length: Math.round(70 + R * 330) }, (_, i, A = Math.round(70 + R * 330)) => { const h = 1 - (2 * (i + 0.5)) / A, a = i * 2.39996, q = Math.sqrt(1 - h * h); return [Math.cos(a) * q, h, Math.sin(a) * q]; });
    const facet = (n: number[]) => { let a = -1, b = -1; for (const d of dots) { const m = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (m > a) { b = a; a = m; } else if (m > b) b = m; } return clamp((Math.acos(Math.min(1, b)) - Math.acos(Math.min(1, a))) * 11); }, way = (u: number, v: number) => { const e = Math.PI * u; return [Math.sin(e) * Math.sin(v * TAU), Math.cos(e), Math.sin(e) * Math.cos(v * TAU)]; };
    k.tube([[x * 0.6, -0.04, z * 0.6], [x * 0.9, y * 0.2, z * 0.9], [x, y - R * 0.9, z]], () => 0.045, { color: [0.2, 0.21, 0.1] }, 5, 6);
    const n = k.detail < 0.7 ? 19 : 28; k.surface(n, Math.round(n * 1.8), (u, v) => { const d = way(u, v), q = R * (1 + 0.035 * facet(d) + 0.02 * Math.sin(d[0] * 4 + seed)); return [x + d[0] * q, y + d[1] * q, z + d[2] * q]; }, { color: (u, v) => mix3([0.075, 0.115, 0.045], [0.25, 0.33, 0.13], facet(way(u, v)) * (0.55 + 0.45 * (1 - u))) });
  } r(); return k;
}
/** A bush of slim upright tubes, as in Prismostylus, long known as Tetradium. It is one unit high and reaches about one to every side. */
export function tubebush(k: Kit, seed: number): Kit {
  const r = rng(seed), n = k.detail < 0.7 ? 46 : 84; for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.39996, lean = q * 1.05, L = (0.86 + r() * 0.16) * lerp(1, 0.86, q), foot = q * 0.4, tip: P3 = [Math.cos(a) * (foot + Math.sin(lean) * L * 0.62), Math.cos(lean * 0.92) * L, Math.sin(a) * (foot + Math.sin(lean) * L * 0.62)]; k.tube([[Math.cos(a) * foot, -0.08, Math.sin(a) * foot], [lerp(Math.cos(a) * foot, tip[0], 0.4), tip[1] * 0.52, lerp(Math.sin(a) * foot, tip[2], 0.4)], tip], (t) => 0.043 * (1 + 0.12 * t), { color: (t, v) => mix3([0.13, 0.085, 0.08], [0.4, 0.21, 0.19], smooth(0.25, 1, t) * (0.75 + 0.25 * Math.sin(v * TAU * 4))) }, 6, 6); } return k;
}
/** A stromatoporoid, a sponge that laid down thin sheets of lime one on the other: a low, wide, wavy mound. */
export function sheetmound(k: Kit, seed: number): Kit {
  const r = rng(seed), p = r() * 6, q = r() * 6, n = k.detail < 0.7 ? 18 : 40, high = (u: number, a: number) => { const step = Math.sqrt(Math.max(0, 1 - u ** 2.6)); return step + 0.05 * Math.sin(step * 26 + Math.sin(a * 2 + p)) + 0.09 * Math.sin(a * 3 + p) * u * (1 - u) * 2; };
  return k.surface(n, n * 2, (u, v) => { const a = v * TAU, w = u * (1 + 0.12 * Math.sin(a * 2 + p) + 0.07 * Math.sin(a * 5 + q)); return [Math.sin(a) * w, high(u, a) + 0.035 * Math.sin(w * 31 * Math.cos(a) + p) * Math.sin(w * 31 * Math.sin(a) + q) - 0.05, Math.cos(a) * w]; }, { color: (u, v) => { const a = v * TAU, bump = 0.5 + 0.5 * Math.sin(u * 31 * Math.cos(a) + p) * Math.sin(u * 31 * Math.sin(a) + q); return mix3(mix3([0.15, 0.12, 0.09], [0.36, 0.27, 0.17], high(u, a)), [0.5, 0.36, 0.22], 0.5 * bump); } });
}
/** A plain sea lily: a jointed stalk, a small cup and ten feathered arms. An animal, kin of the starfish. */
export function stalklily(k: Kit, seed: number): Kit {
  const r = rng(seed), lean = (r() - 0.5) * 0.24, H = 0.74, stem = (t: number): P3 => [lean * t * t, H * t - 0.03, 0.05 * Math.sin(t * 3 + seed)], top = stem(1), pale: P3 = [0.5, 0.39, 0.25], warm: P3 = [0.55, 0.22, 0.12];
  k.tube([stem(0), stem(0.33), stem(0.66), top], (t) => 0.0125 * (1 + 0.22 * Math.sign(Math.sin(t * 190))) * lerp(1.15, 0.9, t), { color: (t) => mix3([0.36, 0.3, 0.22], pale, 0.35 + 0.5 * t) }, k.detail < 0.7 ? 14 : 44, 6);
  k.surface(6, 14, (u, v) => { const a = v * TAU, q = 0.014 + 0.034 * Math.sin(u * 1.7); return [top[0] + Math.sin(a) * q, top[1] + u * 0.07 - 0.005, top[2] + Math.cos(a) * q]; }, { color: (u) => mix3(pale, warm, 0.5 * u) });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, wide = 0.17 + r() * 0.05, tall = 0.19 + r() * 0.03, at = (t: number): P3 => { const q = 0.04 + wide * t ** 1.5; return [top[0] + Math.cos(a) * q, top[1] + 0.055 + tall * Math.sin(t * 1.6), top[2] + Math.sin(a) * q]; };
    k.tube([at(0), at(0.35), at(0.7), at(1)], (t) => 0.008 * (1.15 - t), { color: (t) => mix3(warm, [0.72, 0.42, 0.22], t) }, 8, 4);
    for (const s of [1, -1]) k.surface(k.detail < 0.7 ? 8 : 20, 1, (t, v) => { const p = at(0.12 + 0.86 * t), w = s * v * 0.024 * Math.sqrt(clamp(1.02 - t)) * Math.min(1, 0.4 + t * 4) * (0.55 + 0.45 * Math.abs(Math.sin(t * 46))); return [p[0] - Math.sin(a) * w, p[1] + Math.abs(w) * 0.5, p[2] + Math.cos(a) * w]; }, { color: (t, v) => mix3([0.58, 0.27, 0.14], [0.78, 0.52, 0.29], v * 0.7 + t * 0.3) }); } return k;
}
/** Medusaegraptus: green bottle-brushes. A thin main stalk, bare below, with a thick coat of fine hairs above. */
export function brushweed(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7, hairs = few ? 44 : 130, thick = few ? 0.0085 : 0.0052; for (let b = 0; b < 3; b++) {
    const a = b * 2.2 + r(), out = b ? 0.16 + r() * 0.2 : 0.05, top = b ? 0.55 + r() * 0.25 : 0.94, foot = b * 0.05, at = (t: number): P3 => [Math.cos(a) * (foot + out * t * t), t * top - 0.03, Math.sin(a) * (foot + out * t * t)], tone = 0.8 + r() * 0.4; k.tube([at(0), at(0.5), at(1)], (t) => 0.011 * (1.2 - t * 0.6), { color: [0.17 * tone, 0.23 * tone, 0.08] }, 7, 5);
    for (let i = 0; i < hairs; i++) { const t = 0.24 + 0.76 * (i / hairs), q = i * 2.4 + r(), p = at(t), L = 0.17 * Math.sin(0.5 + t * 2.2) * (0.75 + 0.4 * r()) * lerp(0.75, 1, top), h = 0.5 + 0.45 * t; k.tube([p, [p[0] + Math.cos(q) * L * 0.6, p[1] + L * h * 0.45, p[2] + Math.sin(q) * L * 0.6], [p[0] + Math.cos(q) * L, p[1] + L * h * 1.15, p[2] + Math.sin(q) * L]], (f) => thick * (1.15 - f), { color: (f) => mix3([0.13 * tone, 0.22 * tone, 0.06], [0.42 * tone, 0.58 * tone, 0.2], f) }, 3, 3); }
  } return k;
}

/** Where the player is, and how wide a berth soft things give it. */
const passing = { eye: uniform(new THREE.Vector3()), at: uniform(new THREE.Vector3(0, -1e4, 0)), wide: uniform(2) };
/** Living and rooted. `give` is how easily it bends, 0 for stone. `mud` is the colour of what settles on it. */
export function rooted(mud: [number, number, number], give = 1, span = 9, net = false, thin = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz, grow = attribute('grow', 'float') as any, own = grow.mul(917.31).fract(), g3 = positionGeometry as any, h = (positionGeometry as any).y.max(0), foot = smoothstep(0.12, -0.02, (positionGeometry as any).y) as any;
  // A tone of its own for each, taken from its size, which stays with it however the list is drawn.
  const place = positionWorld as any, grain = texture(mudTexture(256), place.xz.add(place.y.mul(0.8)).div(span * 0.45)) as any, paint = tint.mul(grain.a.mul(0.85).add(0.52)).mul(hollow(grain.b, 0.9)).mul(mix(vec3(0.72, 0.8, 0.78), vec3(1.22, 1.12, 1.02), own)), c = settled(paint, mud, 0.45, span, foot) as any; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(float(1).sub((normalView as any).dot(positionViewDirection).abs()).mul(0.16).add(0.04));
  if (net) { const k = g3.x.add(g3.z), l = sin(g3.y.mul(84).add(k.mul(64))).abs().min(sin(g3.y.mul(84).sub(k.mul(64))).abs()); m.maskNode = l.lessThan(0.38).or(h.lessThan(0.1)); }
  // The farthest ones rise out of the mud as the eye comes nearer, so that none pops up.
  const edge = m.userData.edge = uniform(1e6), rise = (p: any) => vec3(p.x, p.y.sub(grow.mul(1.2).mul(smoothstep((edge as any).mul(0.68), edge as any, p.xz.sub((passing.eye as any).xz).length()))), p.z) as any; m.positionNode = rise(positionLocal as any);
  if (give > 0) {
    const p = positionLocal as any, high = h.mul(grow), at = passing.at as any, W = passing.wide as any, off = p.xz.sub(at.xz), far = off.length().max(0.01), press = smoothstep(W.mul(1.5), W.mul(0.35), far).mul(smoothstep(W.mul(2), W.mul(0.8), at.y.sub(p.y))).mul(give), k = own.mul(6.28), slow = sin(time.mul(0.85).add(k).add(p.x.mul(0.05))).mul(0.06).add(sin(time.mul(1.37).add(k.mul(3))).mul(0.03)), bend = high.mul(h.clamp(0, 1)).mul(give);
    const out = off.div(far).mul(press).mul(high.min(W)).mul(thin ? smoothstep(0, W.mul(0.5), far) : 1); // both sides of a thin thread have to go the same way, or it is torn into a sheet
    m.positionNode = rise(p).add((vec3 as any)(out.x.add(slow.mul(bend)), press.mul(high).mul(-0.42), out.y.add(slow.mul(0.7).mul(bend))));
  }
  return m;
}
/** Shapes for a `Garden`: the attribute tells `Lying` to pass on each one's size. */
export const shaped = (k: Kit): THREE.BufferGeometry => { const g = plain(k); g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g; };

export interface Bed { /** How many clumps, how many in each, and how far they stand apart. */ clumps: number; each: [number, number]; apart: number; size: [number, number]; /** Where a clump may start. `null` tries again. */ at: (r: () => number, i: number) => [number, number] | null; ok?: (x: number, z: number) => boolean; tilt?: number; /** 1 for as many small as large ones, more for mostly small ones. */ mostly?: number }
/** Places for a bed of plants. Always the same for the same seed. */
export function beds(seed: number, o: Bed): Spot[] {
  const r = rng(seed), list: Spot[] = []; for (let i = 0, tries = 0; i < o.clumps && tries < o.clumps * 30; tries++) { const c = o.at(r, i); if (!c) continue; i++; const n = Math.round(lerp(o.each[0], o.each[1], r())); for (let k = 0; k < n; k++) { const a = r() * TAU, d = Math.sqrt((k + r()) / Math.max(1, n)) * o.apart, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, size = lerp(o.size[0], o.size[1], r() ** (o.mostly ?? 1.5)); if (o.ok && !o.ok(x, z)) continue; list.push({ x, z, size, yaw: r() * TAU, tilt: (r() - 0.5) * (o.tilt ?? 0.2), sink: 0 }); } } return list;
}
/** Everything that grows in one place. Only what stands near the eye is drawn. */
export class Garden {
  readonly group = new THREE.Group(); private rows: { row: Lying; far: number; when?: () => boolean }[] = []; private terrain: Terrain; private named: { id: string; spots: Spot[]; when?: () => boolean }[] = []; /** All that grows here. */ readonly grown: Spot[] = [];
  constructor(terrain: Terrain) { this.terrain = terrain; }
  /** `most` of these are drawn at once, out to `far` times the usual reach. `id` is its page in the database, if it has one. `when` is for what only grows in some of the times that are played here. */
  add(shapes: THREE.BufferGeometry[], skin: THREE.Material, most: number, spots: Spot[], o: { far?: number; id?: string; shadow?: boolean; when?: () => boolean } = {}): this {
    for (const s of spots) this.grown.push(s); shapes.forEach((g, i) => { const row = new Lying(this.terrain, g, skin, Math.max(4, Math.ceil(most / shapes.length)), spots.filter((_, n) => n % shapes.length === i), o.shadow ?? true); row.every = 12; bed(row.mesh, row.mesh.geometry.attributes.grow ? ['grow'] : []); this.rows.push({ row, far: o.far ?? 1, when: o.when }); this.group.add(row.mesh); }); if (o.id) this.named.push({ id: o.id, spots, when: o.when }); return this;
  }
  /** Small living things that move about, and that nothing but the player takes notice of. */ live: (() => Iterable<Local>) | null = null;
  /** Tells the database of plants that are drawn elsewhere. */
  note(id: string, spots: Spot[], when?: () => boolean): void { this.named.push({ id, spots, when }); }
  update(eye: THREE.Vector3, me: { position: THREE.Vector3; scale: number }, reach: number): void { passing.at.value.copy(me.position); passing.wide.value = 1.1 + 2.6 * me.scale; passing.eye.value.copy(eye); const edges = new Map<THREE.Material, number>(); for (const { row, far, when } of this.rows) { if (when) { row.mesh.visible = when(); if (!row.mesh.visible) continue; } row.update(eye, reach * far); const skin = row.mesh.material as THREE.Material; edges.set(skin, Math.min(edges.get(skin) ?? 1e6, row.full - 14)); }
    for (const [skin, to] of edges) { const e = skin.userData.edge; e.value += (to - e.value) * (e.value > 1e5 ? 1 : 0.06); } }
  /** Those near a point that have a page in the database. Nothing hunts or eats them, so they are no part of the company. */
  *near(p: { x: number; z: number }, r: number): Generator<Local> { for (const { id, spots, when } of this.named) if (when?.() ?? true) for (const s of spots) if (Math.abs(s.x - p.x) < r + s.size && Math.abs(s.z - p.z) < r + s.size) yield { id, x: s.x, y: this.terrain.height(s.x, s.z) + s.size * 0.2, z: s.z, length: s.size }; if (this.live) yield* this.live(); }
}

/** The ones with a page of their own, for the turntable. */
export const ON_SHOW: Record<string, { make: (k: Kit, seed: number) => Kit; size: number; set: [number, number, number][] }> = {
  iowathreads: { make: threadweed, size: 4.2, set: [[0, 0, 5.6], [2.1, -1.3, 4.6], [-1.8, -1.6, 3.8]] }, sinocylindra: { make: threadweed, size: 4.2, set: [[0, 0, 5.6], [-2.2, -1.2, 4], [1.9, -1.6, 4.4]] }, dictyophycus: { make: netweed, size: 3.8, set: [[0, 0, 5]] }, cyclocrinites: { make: ballweed, size: 3.6, set: [[0, 0, 4.6]] },
  takakkawia: { make: finsponge, size: 3.8, set: [[0, 0, 5], [1.9, -1.2, 3.8]] }, chancelloria: { make: (k, s) => thornbag(k, s, 0.1, 0.075), size: 3.8, set: [[0, 0, 6]] }, allonnia: { make: (k, s) => thornbag(k, s, 0.115, 0.022), size: 3.8, set: [[0, 0, 6], [2, -1.4, 4.4]] },
  chinachoia: { make: needledisc, size: 3.8, set: [[0, 0, 6]] }, tetradium: { make: tubebush, size: 3.8, set: [[0, 0, 4.6]] }, stromatocerium: { make: sheetmound, size: 4, set: [[0, 0, 4]] },
  kuanticrinoid: { make: stalklily, size: 4.4, set: [[0, 0, 7.4], [2, -1.6, 5.4]] }, medusaegraptus: { make: brushweed, size: 4.2, set: [[0, 0, 6]] },
};
export const onShow = (id: string) => () => {
  const { make, size, set } = ON_SHOW[id], group = new THREE.Group(), g = shaped(make(new Kit(1.6), 2)), skin = rooted([0.2, 0.18, 0.13], 0, 9, id === 'dictyophycus'); g.setAttribute('grow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1.0006), 1));
  for (const [x, z, s] of set) { const m = new THREE.Mesh(g, skin); m.position.set(x, 0, z); m.scale.setScalar(s); m.rotation.y = x * 2; m.castShadow = m.receiveShadow = true; group.add(m); } return { group, size, mid: set[0][2] * 0.46 };
};
