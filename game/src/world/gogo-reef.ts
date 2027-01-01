import * as THREE from 'three/webgpu';
import { attribute, bool, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionGeometry, positionViewDirection, positionWorld, screenCoordinate, smoothstep, texture, vec3, vec4 , varying } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { seen } from './coral.ts';
import { plain } from './orsten.ts';
import { maskTexture } from './textures.ts';
import { settled } from './wet.ts';

/**
 * What built the reef at Gogo, about 380 million years ago. Most of it is stromatoporoids: sponges with a skeleton of lime, laid down in thin layers. The shapes and sizes of each are known from the
 * reef's rock (Cockbain 1984; Wood 2000; Playford 2014; see sheet 2-place.md, section 2). Living skin leaves no fossil, so the colours, and how much of a colony was alive, are our guess.
 * Each is one unit high, reaches about one unit to every side and stands on y = 0. A tint's fourth number says how alive a place is: 0 for bare lime, 1 for a growing edge.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));
const DEAD: P3 = [0.3, 0.27, 0.2], LIME: P3 = [0.6, 0.55, 0.42], BROWN: P3 = [0.36, 0.23, 0.12], GOLD: P3 = [0.68, 0.48, 0.2], OLIVE: P3 = [0.4, 0.4, 0.19], ROSE: P3 = [0.62, 0.36, 0.31], TIP: P3 = [0.95, 0.87, 0.68], DEEP: P3 = [0.13, 0.11, 0.08];
export type Shape = (k: Kit, seed: number, fine: number) => Kit;

const spot = (i: number, j: number, l: number, s: number): number => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(l, 1440662683) ^ Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth lumps in space, from -1 to 1. */
export function lumps(x: number, y: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), e = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = e(x - i), v = e(y - j), w = e(z - l), at = (a: number, b: number, c: number) => spot(i + a, j + b, l + c, s);
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v), lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}
/** Knobs packed side by side: 1 on top of each and 0 in the clefts between. */
export function knobs(x: number, y: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z); let near = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const p = i + a, q = j + b, r = l + c; near = Math.min(near, (p + spot(p, q, r, s) - x) ** 2 + (q + spot(p, q, r, s + 7) - y) ** 2 + (r + spot(p, q, r, s + 19) - z) ** 2); }
  return clamp(1 - near);
}
/** Growth stops now and then, which leaves a step: a slow rise to a lip and a quick fall back, `n` of them on the way from 0 to 1. */
export const steps = (t: number, n: number): number => { const g = (((t * n) % 1) + 1) % 1; return smooth(0, 0.74, g) * smooth(1, 0.76, g); };

/** Actinostroma, the main builder of the rim: a dome with a layered flank and low bumps all over, on each of which a star of fine canals met. */
const dome: Shape = (k, seed, fine) => {
  const r = rng(seed), lobes = Array.from({ length: 6 }, (_, i) => { const a = i * 2.4 + r(), e = i ? 0.55 + r() * 0.6 : 0.2 * r(); return { d: [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)] as P3, h: 0.1 + 0.14 * r(), w: 0.3 + 0.2 * r() }; }), tone = r();
  const skin = (u: number, v: number): { p: P3; bump: number; lip: number; e: number } => {
    const a = -v * TAU, e = u * 1.66, d: P3 = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]; let R = 0.76 + 0.09 * lumps(d[0] * 1.7 + 5, d[1] * 1.7, d[2] * 1.7, seed); for (const l of lobes) R += l.h * ridge(Math.acos(clamp(d[0] * l.d[0] + d[1] * l.d[1] + d[2] * l.d[2], -1, 1)), l.w);
    const bump = fine ? knobs(d[0] * 5.4 + 9, d[1] * 5.4 + 9, d[2] * 5.4 + 9, seed) : 0.6, y = Math.max(-0.05, d[1] * R * 1.03), lip = steps(y + 0.05 * lumps(d[0] * 3, 1, d[2] * 3, seed + 3), 6.5) * smooth(0.66, 0.45, y) * smooth(0.5, 0.9, e);
    const out = R * (1 + 0.075 * bump * smooth(1.6, 0.9, e) + 0.07 * lip) * (1 - 0.13 * smooth(0.17, 0, y)); return { p: [d[0] * out, Math.min(1.02, Math.max(-0.06, d[1] * out * 1.03)), d[2] * out], bump, lip, e };
  };
  return k.surface(fine ? 54 : 13, fine ? 90 : 25, (u, v) => skin(u, v).p, { color: (u, v) => {
    const { p, bump, lip, e } = skin(u, v), live = smooth(0.12, 0.42, p[1] + 0.12 * lumps(p[0] * 4, p[1] * 4, p[2] * 4, seed + 5)); let c = mix3(mix3(BROWN, GOLD, 0.25 + 0.5 * tone), OLIVE, 0.5 * smooth(-0.3, 0.6, lumps(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2, seed + 9)));
    c = mix3(c, DEEP, 0.55 * smooth(0.72, 0.42, bump) * fine); c = mix3(c, TIP, 0.38 * smooth(0.8, 0.99, bump) * fine + 0.3 * smooth(0.7, 1, lip)); return mix3(mix3(mix3(DEAD, LIME, 0.55 * lip), c, live), DEEP, 0.6 * smooth(0.14, 0, p[1]) + 0.3 * smooth(1.4, 1.66, e));
  }, thin: (u, v) => { const { p, lip } = skin(u, v); return smooth(0.12, 0.42, p[1]) * (0.35 + 0.5 * smooth(0.7, 1, lip)); } });
};

interface Plate { x: number; y: number; z: number; r: number; thick: number; seed: number; /** How far it leans, and which way. */ lean?: number; way?: number; /** How far its rim turns up. */ cup?: number; ring?: number }
/** One thick plate: over the top, round a layered rim and back underneath. */
export function plate(k: Kit, o: Plate, fine: number, nu: number, nv: number, tone: P3): void {
  const wave = (a: number) => 1 + 0.1 * Math.sin(a * 2 + o.seed) + 0.075 * Math.sin(a * 3 + o.seed * 2.3) + 0.035 * Math.sin(a * 7 + o.seed * 1.7), lean = o.lean ?? 0, cx = Math.cos(o.way ?? 0), cz = Math.sin(o.way ?? 0), S = Math.round(o.seed * 10);
  const shape = (u: number, v: number) => {
    const a = -v * TAU /* this way round its faces look out, which the light setting needs */, top = u < 0.62, t = top ? u / 0.62 : (1 - u) / 0.38, rim = Math.sqrt(clamp((1 - t) / 0.12)), side = top ? 1 : -1, q = t * o.r * wave(a), x = Math.cos(a) * q, z = Math.sin(a) * q, bump = fine && top ? knobs((o.x + x) * 5.5 + 9, o.seed, (o.z + z) * 5.5 + 9, S) : 0.6;
    // The rim is a stack of layers, and rings of growth run over the top.
    const h = side * o.thick * 0.5 * Math.min(1, rim) * (top ? 1 : lerp(1.5, 1, t)), y = h + (o.cup ?? 0) * t ** 3 + (top ? (0.05 * bump + 0.016 * steps(t, o.ring ?? 5)) * fine * Math.min(1, rim) : 0) + 0.035 * lumps((o.x + x) * 2.4 + 4, 2, (o.z + z) * 2.4 + 4, S), ledge = fine * 0.02 * Math.cos((h / o.thick) * TAU * 3) * smooth(0.8, 0.97, t);
    return { p: [o.x + x * (1 + ledge), o.y + y + lean * (x * cx + z * cz), o.z + z * (1 + ledge)] as P3, t, top, bump, h: h / o.thick };
  };
  k.surface(nu, nv, (u, v) => shape(u, v).p, { color: (u, v) => {
    const { p, t, top, bump, h } = shape(u, v); let c = mix3(tone, OLIVE, 0.45 * smooth(-0.2, 0.7, lumps(p[0] * 2.4, p[1] * 2, p[2] * 2.4, S + 4))); c = mix3(c, DEEP, (0.55 * smooth(0.7, 0.4, bump) + 0.3 * smooth(0.3, 0, steps(t, o.ring ?? 5))) * fine); c = mix3(c, TIP, 0.35 * smooth(0.8, 0.98, bump) * fine + 0.42 * smooth(0.9, 0.985, t) * (top ? 1 : 0.3));
    return top ? c : mix3(mix3(mix3(DEAD, LIME, 0.5 + 0.5 * Math.cos(h * TAU * 3)), c, smooth(0.86, 1, t)), DEEP, 0.75 * smooth(1, 0.55, t));
  }, thin: (u) => (u < 0.62 ? 0.35 + 0.6 * smooth(0.88, 0.99, u / 0.62) : 0.1) });
}
/** A plain rough stump or mound that others stand on. */
export function stump(k: Kit, x: number, z: number, r: [number, number], y: [number, number], seed: number, nu: number, nv: number): void { k.surface(nu, nv, (u, v) => { const a = v * TAU, w = lerp(r[0], r[1], u ** 0.7) * (1 + 0.2 * lumps(Math.cos(a) * 1.6 + 4, u * 3, Math.sin(a) * 1.6 + 4, seed)); return [x + Math.cos(a) * w, lerp(y[0], y[1], u), z + Math.sin(a) * w]; }, { color: (u) => mix3(DEEP, DEAD, 0.35 + 0.6 * Math.abs(Math.sin(u * 11))) }); }

/** Actinostroma grown out into thick tables, to 22 cm thick and a metre across: one great plate over a smaller one. */
const table: Shape = (k, seed, fine) => {
  const r = rng(seed), a = r() * TAU, tone = mix3(GOLD, BROWN, 0.35 + 0.4 * r()), s = r() * 6, off = 0.1 + 0.1 * r();
  stump(k, 0, 0, [0.5, 0.3], [-0.06, 0.72], seed, fine ? 14 : 3, fine ? 26 : 9);
  plate(k, { x: Math.cos(a) * off, y: 0.83, z: Math.sin(a) * off, r: 0.76, thick: 0.2, seed: s, lean: 0.05, way: a, ring: 6 }, fine, fine ? 44 : 8, fine ? 70 : 17, tone);
  plate(k, { x: -Math.cos(a + 0.5) * 0.26, y: 0.4, z: -Math.sin(a + 0.5) * 0.26, r: 0.56, thick: 0.17, seed: s + 2, lean: 0.12, way: a + 3.6, ring: 4 }, fine, fine ? 32 : 8, fine ? 50 : 13, tone); return k;
};
/** Clathrocoilona: thin crusts, one grown over the next, that sealed the rim. */
export const crust: Shape = (k, seed, fine) => {
  const r = rng(seed), n = 7, turn = r() * TAU, tones: P3[] = [ROSE, mix3(ROSE, BROWN, 0.5), GOLD, mix3(OLIVE, GOLD, 0.4)];
  if (fine) stump(k, 0, 0, [0.8, 0.2], [-0.06, 0.62], seed, 8, 26);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = turn + i * 2.4 + r() * 0.4, q = lerp(0.4, 0.14, t); plate(k, { x: Math.cos(a) * q, y: lerp(0.1, 0.86, t ** 0.9), z: Math.sin(a) * q, r: lerp(0.56, 0.36, t) * lerp(0.8, 1.05, r()), thick: 0.12, seed: r() * 6, lean: lerp(-0.16, 0, t) - 0.08 * r(), way: a, cup: 0.05 + 0.05 * r(), ring: 4 }, fine, fine ? 18 : 4, fine ? 36 : 11, mix3(tones[i % 2], tones[2 + (seed % 2)], r() * 0.55)); }
  return k;
};

/** A round stem that ends in a blunt, living tip. `knot` roughens it. */
export function stem(k: Kit, pts: P3[], w: (t: number) => number, paint: (t: number, p: P3) => P3, nu: number, nv: number, seed: number, knot = 0, alive = 0.4): void {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), at = new THREE.Vector3(), t3 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.1, 0.94);
  // A coarse stem keeps its last ring for the blunt tip, or it would end in a spike.
  const last = 1 - 1 / nu, way = (u: number) => (nu > 5 ? u : u <= last ? (u / last) * 0.94 : lerp(0.94, 1, (u - last) * nu));
  k.surface(nu, nv, (s, v) => { const u = clamp(way(s)); c.getPoint(u, at); c.getTangent(u, t3); a.crossVectors(up, t3).normalize(); b.crossVectors(t3, a); const q = -v * TAU, cap = Math.sqrt(clamp((1.004 - u) / 0.09)), dx = Math.cos(q), dy = Math.sin(q); let R = w(u) * cap; at.addScaledVector(a, dx * R).addScaledVector(b, dy * R); if (knot) { R *= knot * lumps(at.x * 9 + 20, at.y * 9 + 20, at.z * 9 + 20, seed); at.addScaledVector(a, dx * R).addScaledVector(b, dy * R); } return [at.x, at.y, at.z]; },
    { color: (s) => { const u = way(s); c.getPoint(u, at); return paint(u, [at.x, at.y, at.z]); }, thin: (s) => alive * smooth(0.2, 0.7, way(s)) + (0.95 - alive) * smooth(0.8, 0.97, way(s)) });
}
/** One species of Actinostroma rose in slim columns, 7 to 25 mm wide and 10 cm or more high. */
const columns: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 18 : 13, tone = mix3(GOLD, OLIVE, 0.25 + 0.4 * r()), p0 = r() * TAU;
  if (fine) k.surface(8, 34, (u, v) => { const a = -v * TAU, q = u * 0.86 * (1 + 0.1 * Math.sin(a * 3 + p0)); return [Math.cos(a) * q, 0.13 * Math.sqrt(1 - u ** 3) * (1 + 0.4 * lumps(Math.cos(a) * q * 4 + 9, 1, Math.sin(a) * q * 4 + 9, seed)) - 0.05 * u, Math.sin(a) * q]; }, { color: (u) => mix3(mix3(DEAD, tone, 0.3), DEEP, 0.4 + 0.4 * u) });
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + p0 + r() * 0.4, q = Math.sqrt((i + 0.3) / n) * 0.74, x = Math.cos(a) * q, z = Math.sin(a) * q, h = lerp(1, 0.52, q ** 1.6) * lerp(0.78, 1, r()), w = lerp(0.058, 0.105, r()) * (fine ? 1 : 1.12), g = 5 + r() * 3, ph = r() * 6, lx = Math.cos(a) * 0.1 * q + (r() - 0.5) * 0.09, lz = Math.sin(a) * 0.1 * q + (r() - 0.5) * 0.09;
    const ring = (t: number) => steps(t * h + ph, g); stem(k, [[x, -0.06, z], [x + lx * 0.3, h * 0.35, z + lz * 0.3], [x + lx * 0.9, h * 0.7, z + lz * 0.9], [x + lx, h, z + lz]], (t) => w * lerp(1.12, 0.92, t) * (1 + (0.2 * ring(t) - 0.08) * fine + 0.05 * smooth(0.75, 0.93, t)), (t) => { let c = mix3(mix3(DEAD, tone, smooth(0.15, 0.6, t)), DEEP, 0.62 * smooth(0.5, 0, t * h) + 0.4 * smooth(0.25, 0, ring(t)) * fine); c = mix3(c, LIME, 0.3 * smooth(0.6, 1, ring(t)) * fine); return mix3(c, TIP, 0.6 * smooth(0.86, 1, t)); }, fine ? 24 : 5, fine ? 11 : 5, seed, 0.16 * fine);
  }
  return k;
};
/** Stachyodes costulata: stout stems, each over 5 mm, that fork again and again and stand packed close in thickets of this one kind. */
const thicket: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 11 : 9, tone = mix3(BROWN, ROSE, 0.25 + 0.45 * r()), p0 = r() * TAU;
  const paint = (from: number, to: number) => (t: number, p: P3): P3 => { const h = lerp(from, to, t); let c = mix3(mix3(DEAD, tone, smooth(0.12, 0.5, h)), GOLD, 0.4 * smooth(0.45, 0.85, h)); c = mix3(c, LIME, 0.3 * smooth(0.1, 0.7, lumps(p[0] * 13, p[1] * 13, p[2] * 13, seed)) * fine); return mix3(mix3(c, DEEP, 0.75 * smooth(0.55, 0.05, h) * smooth(1.05, 0.5, Math.hypot(p[0], p[2]))), TIP, 0.7 * smooth(0.88, 1, t) * (to > 0.95 ? 1 : 0)); };
  for (let i = 0; i < n; i++) {
    const a = p0 + i * 2.4 + r() * 0.5, q = Math.sqrt((i + 0.25) / n), foot = q * 0.5, w = 0.086 * lerp(0.88, 1.12, r()) * (fine ? 1 : 1.3), out = lerp(0.12, 0.36, q), tall = lerp(0.46, 0.36, q), P: P3 = [Math.cos(a) * foot, -0.06, Math.sin(a) * foot], F: P3 = [Math.cos(a) * (foot + out * 0.45), tall, Math.sin(a) * (foot + out * 0.45)];
    stem(k, [P, [lerp(P[0], F[0], 0.3), tall * 0.45, lerp(P[2], F[2], 0.3)], F], (t) => w * lerp(1.1, 0.95, t), paint(0, 0.5), fine ? 7 : 2, fine ? 9 : 4, seed, 0.2 * fine);
    const arms = fine ? 3 : 2, b0 = r() * TAU; for (let j = 0; j < arms; j++) {
      const b = b0 + (j / arms) * TAU + r() * 0.5, sp = lerp(0.12, 0.3, r()), T: P3 = [F[0] + Math.cos(b) * sp + Math.cos(a) * out * 0.4, lerp(1, 0.7, q * q) * lerp(0.7, 1, r()), F[2] + Math.sin(b) * sp + Math.sin(a) * out * 0.4], l = Math.hypot(T[0], T[2]); if (l > 0.92) { T[0] *= 0.92 / l; T[2] *= 0.92 / l; }
      const M: P3 = [lerp(F[0], T[0], 0.62), lerp(F[1], T[1], 0.45), lerp(F[2], T[2], 0.62)]; stem(k, [[F[0], F[1] - 0.05, F[2]], M, T], (t) => w * lerp(0.92, 0.74, t) * (1 + 0.05 * smooth(0.7, 0.9, t)), paint(0.45, 1), fine ? 11 : 3, fine ? 8 : 4, seed + j, 0.2 * fine);
      if (fine && r() < 0.6) { const c = b + 1.6 + r(), S: P3 = [M[0] + Math.cos(c) * 0.13, Math.min(0.93, M[1] + 0.17 + 0.08 * r()), M[2] + Math.sin(c) * 0.13]; stem(k, [M, [lerp(M[0], S[0], 0.65), lerp(M[1], S[1], 0.4), lerp(M[2], S[2], 0.65)], S], (t) => w * lerp(0.74, 0.62, t) * (1 + 0.05 * smooth(0.7, 0.9, t)), paint(0.55, 1), 7, 7, seed + 9, 0.2); }
    }
  }
  return k;
};
/** Amphipora: brittle twigs about 3 mm thick, in dense beds in the quiet water behind the rim. Some lie broken. */
const twigs: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 74 : 30, p0 = r() * TAU, W = fine ? 0.03 : 0.045;
  for (let i = 0; i < n; i++) {
    const a = p0 + i * 2.4 + r(), q = Math.sqrt((i + 0.4) / n) * 0.86, x = Math.cos(a) * q, z = Math.sin(a) * q, fallen = fine > 0 && i % 9 === 4, h = fallen ? 0.12 : lerp(1, 0.55, q * q) * lerp(0.62, 1, r()), way = r() * TAU, l = fallen ? 0.45 : 0.1 + 0.14 * r(), dx = Math.cos(way) * l, dz = Math.sin(way) * l, kink = (r() - 0.5) * 0.16, warm = r();
    const paint = (t: number): P3 => mix3(mix3(mix3(DEAD, mix3(OLIVE, GOLD, 0.35 + 0.6 * warm), fallen ? 0.15 : smooth(0.1, 0.55, t * h)), DEEP, 0.7 * smooth(0.5, 0, t * h) * smooth(1, 0.4, q)), TIP, fallen ? 0 : 0.8 * smooth(0.78, 0.97, t)), pts: P3[] = [[x, fallen ? 0.05 : -0.05, z], [x + dx * 0.3 - dz * kink, h * 0.4, z + dz * 0.3 + dx * kink], [x + dx * 0.55 + kink * 0.4, h * 0.72, z + dz * 0.55 - kink * 0.3], [x + dx, h, z + dz]];
    stem(k, pts, (t) => W * lerp(1.1, 0.85, t) * (1 + 0.14 * Math.sin(t * 19 + i) * fine), paint, fine ? 9 : 3, fine ? 5 : 3, seed, 0, 0.45);
    if (fine && !fallen && i % 2) { const s = way + 1.3 + r(), f = pts[1], g = pts[2], m: P3 = [(f[0] + g[0]) / 2, (f[1] + g[1]) / 2, (f[2] + g[2]) / 2], e: P3 = [m[0] + Math.cos(s) * 0.13, Math.min(0.96, m[1] + 0.26 * h), m[2] + Math.sin(s) * 0.13]; stem(k, [m, [lerp(m[0], e[0], 0.7), lerp(m[1], e[1], 0.45), lerp(m[2], e[2], 0.7)], e], (t) => W * lerp(0.9, 0.75, t), (t) => paint(lerp(0.5, 1, t)), 5, 5, seed, 0, 0.45); }
  }
  return k;
};
/** An unnamed giant from behind the rim, with whorls of leaves that were compared to elkhorn coral, up to 5 m across. How the leaves were cut at the edge is our guess. */
const leaves: Shape = (k, seed, fine) => {
  const r = rng(seed), rows: [number, number, number, number][] = [[8, 0.97, 0.44, 0.16], [6, 0.74, 0.76, 0.11], [4, 0.42, 1, 0.05]], p0 = r() * TAU, tone = mix3(GOLD, BROWN, 0.2 + 0.4 * r()); stump(k, 0, 0, [0.34, 0.12], [-0.06, 0.4], seed, fine ? 9 : 2, fine ? 18 : 6);
  rows.forEach(([n, out, high, foot], row) => { for (let i = 0; i < n; i++) {
    const a = p0 + row * 0.6 + (i / n) * TAU + (r() - 0.5) * 0.5, L = lerp(0.76, 1, r()), H = high * lerp(0.76, 1, r()), wide = (0.27 - 0.035 * row) * lerp(0.8, 1.15, r()), s = r() * 6, ca = Math.cos(a), sa = Math.sin(a), S = Math.round(s * 9), thick = 0.03;
    const mid = (t: number): [number, number] => [lerp(foot, out * L, t ** (row === 2 ? 1.5 : 0.95)), lerp(0.1 + 0.1 * row, H, row === 2 ? t : Math.sin(t * 1.62) / Math.sin(1.62) * (1 - 0.06 * t ** 4))], spread = (t: number) => wide * lerp(0.22, 1, smooth(0.12, 0.85, t));
    // Its edge is cut into blunt fingers, like an elkhorn's.
    const edge = (x: number) => 1 - 0.2 * x * x - 0.2 * smooth(0.45, 1, 0.5 - 0.5 * Math.cos(x * 4.9 + s)) * smooth(1.1, 0.5, Math.abs(x)), shape = (u: number, v: number) => {
      const q = -v * TAU, x = Math.sin(q), face = Math.cos(q), t = u * edge(x), [m, y] = mid(t), across = x * spread(u) * Math.sqrt(clamp((1.05 - u) / 0.3)) ** 0.8, e = 0.02, [m2, y2] = mid(t + e), g = Math.hypot(m2 - m, y2 - y) || 1, nx = -(y2 - y) / g, ny = (m2 - m) / g, cup = 0.5 * (across / wide) ** 2 * wide * 0.7 + 0.025 * Math.sin(across * 9 + s + t * 4) * t;
      const tk = thick * lerp(2, 0.8, t) * Math.sign(face) * Math.abs(face) ** 0.6 * Math.sqrt(clamp((1 - u) / 0.1)) + 0.012 * fine * smooth(1, 0.9, u) * steps(t + 0.1 * x * x, 7) * (face > 0 ? 1 : -1) * smooth(0.1, 0.4, Math.abs(face)), M = m + nx * (tk + cup), Y = y + ny * (tk + cup); return { p: [ca * M - sa * across, Y, sa * M + ca * across] as P3, t: u, x, face };
    };
    k.surface(fine ? 11 : 3, fine ? 26 : 6, (u, v) => shape(u, v).p, { color: (u, v) => { const { p, t, x, face } = shape(u, v), rim = Math.max(smooth(0.86, 0.985, t), 0.5 * smooth(0.95, 1, Math.abs(x)) * smooth(0.4, 0.8, t)); let c = mix3(tone, OLIVE, 0.5 * smooth(-0.3, 0.6, lumps(p[0] * 3, p[1] * 3, p[2] * 3, S))); c = mix3(c, DEEP, 0.36 * smooth(0.3, 0, steps(t * edge(x) + 0.1 * x * x, 7)) * fine + 0.6 * smooth(0.4, 0, t)); if (face < 0) c = mix3(c, DEAD, 0.4); return mix3(c, TIP, 0.68 * rim); }, thin: (u, v) => 0.4 * smooth(0.1, 0.5, u) + 0.55 * Math.max(smooth(0.86, 0.985, u), smooth(0.95, 1, Math.abs(Math.sin(v * TAU))) * smooth(0.3, 0.7, u)) });
  } }); return k;
};
/** A coral head of many-sided cups, wall to wall. Corals are recorded on the reef flat; that this kind stood at Gogo itself is not confirmed. The pale mouths in the cups are borrowed from living corals. */
export const honeycomb: Shape = (k, seed, fine) => {
  const r = rng(seed), p = r() * 6, tone = mix3(OLIVE, GOLD, 0.2 + 0.4 * r()), N = fine ? 112 : 0, body = (d: P3, lift: number): P3 => { const a = Math.atan2(d[2], d[0]), l = (0.93 + 0.07 * lumps(d[0] * 2 + 7, d[1] * 2, d[2] * 2 + 7, seed) + 0.03 * Math.sin(a * 3 + p) * (1 - d[1])) * lift; return [d[0] * l, Math.max(-0.06, d[1] * l), d[2] * l]; };
  k.surface(fine ? 14 : 12, fine ? 30 : 25, (u, v) => { const a = -v * TAU, e = u * 1.64; return body([Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], fine ? 0.955 : 1); }, { color: (u) => mix3(mix3(DEAD, tone, fine ? 0.2 : 0.8), DEEP, (fine ? 0.45 : 0.15) + 0.5 * smooth(0.78, 1, u)), thin: fine ? 0 : 0.35 });
  const at = Array.from({ length: N }, (_, i): P3 => { const y = 1 - ((i + 0.5) / N) * 1.05, a = i * 2.39996 + (r() - 0.5) * 0.12, q = Math.sqrt(Math.max(0, 1 - y * y)); return [q * Math.cos(a), y, q * Math.sin(a)]; }), turn = r() * TAU;
  at.forEach((c, i) => {
    // Each cup reaches halfway to its neighbours, which gives it four to seven sides.
    const A: P3 = Math.abs(c[1]) > 0.95 ? [1, 0, 0] : [-c[2], 0, c[0]], la = Math.hypot(...A), U: P3 = [A[0] / la, 0, A[2] / la], V: P3 = [c[1] * U[2], c[2] * U[0] - c[0] * U[2], -c[1] * U[0]], near = at.filter((_, j) => j !== i).map((o): [number, number] => [o[0] * U[0] + o[2] * U[2] - (c[0] * U[0] + c[2] * U[2]), (o[0] - c[0]) * V[0] + (o[1] - c[1]) * V[1] + (o[2] - c[2]) * V[2]]).filter(([x, y], j) => Math.hypot(x, y) < 0.55 && at[j < i ? j : j + 1][0] * c[0] + at[j < i ? j : j + 1][1] * c[1] + at[j < i ? j : j + 1][2] * c[2] > 0.6);
    const far = (q: number) => { let m = 0.165; for (const [x, y] of near) { const l = Math.hypot(x, y), w = (x * Math.cos(q) + y * Math.sin(q)) / l; if (w > 0.05) m = Math.min(m, l / 2 / w); } return m; }, live = smooth(0.05, 0.3, c[1] + 0.1 * Math.sin(i)), own = mix3(tone, i % 3 ? BROWN : ROSE, 0.3 * r());
    k.surface(4, 10, (u, v) => { const q = turn - v * TAU, row = (a: number[]) => { const i = Math.min(3, Math.floor(clamp(u) * 4)); return lerp(a[i], a[i + 1], clamp(u) * 4 - i); }, m = far(q) * row([1.02, 0.86, 0.68, 0.4, 0.02]), h = row([0.965, 1.015, 0.985, 0.945, 0.965]), d: P3 = [c[0] + U[0] * Math.cos(q) * m + V[0] * Math.sin(q) * m, c[1] + V[1] * Math.sin(q) * m, c[2] + U[2] * Math.cos(q) * m + V[2] * Math.sin(q) * m], l = Math.hypot(...d); return body([d[0] / l, d[1] / l, d[2] / l], h); },
      { color: (u, v) => { const s = Math.round(u * 4), c2 = [mix3(own, DEEP, 0.5), mix3(own, TIP, 0.7), own, mix3(own, DEEP, 0.55), mix3(own, TIP, 0.45)][s]; return mix3(mix3(DEAD, s === 3 ? DEEP : LIME, 0.35), mix3(c2, DEEP, s === 2 && Math.round(v * 10) % 2 ? 0.35 : 0), live); }, thin: (u) => (u > 0.2 && u < 0.3 ? 0.75 : 0.35) * live });
  }); return k;
};
/** Renalcis: microbes that wrapped dead branches like a glove in a knobbly crust of lime, and were builders here in their own right. */
export const glove: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 8 : 7, p0 = r() * TAU, moss: P3 = [0.34, 0.37, 0.24], ash: P3 = [0.66, 0.63, 0.5], plum: P3 = [0.42, 0.29, 0.28];
  for (let i = 0; i < n; i++) {
    const a = p0 + i * 2.4 + r() * 0.5, q = Math.sqrt((i + 0.2) / n), x = Math.cos(a) * q * 0.5, z = Math.sin(a) * q * 0.5, h = lerp(1, 0.52, q) * lerp(0.8, 1, r()), o = 0.3 * q, lx = Math.cos(a) * o + (r() - 0.5) * 0.15, lz = Math.sin(a) * o + (r() - 0.5) * 0.15, W = lerp(0.11, 0.165, r()), end = lerp(0.56, 0.9, r());
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, -0.08, z), new THREE.Vector3(x + lx * 0.35, h * 0.35, z + lz * 0.35), new THREE.Vector3(x + lx * 0.8, h * 0.7, z + lz * 0.8), new THREE.Vector3(x + lx, h, z + lz)]), P = new THREE.Vector3();
    const skin = (u: number, v: number): { p: P3; knob: number } => { const b = v * TAU, t = u * end; curve.getPoint(t, P); const dx = Math.cos(b), dz = Math.sin(b), w = W * lerp(1.15, 0.8, u) * lerp(0.36, 1, Math.sqrt(1 - (1 - clamp((1 - u) / 0.42)) ** 2)) * (1 + 0.28 * lumps(P.x * 4 + dx + 5, t * 5, P.z * 4 + dz + 5, seed + i)), px = P.x + dx * w, pz = P.z + dz * w, kn = fine ? smooth(0.45, 1, knobs(px * 5.4 + 30, P.y * 5.4 + 30, pz * 5.4 + 30, seed)) : 0.7, g = (fine ? 0.115 * kn : 0.06) * lerp(0.35, 1, clamp((1 - u) / 0.2)); return { p: [px + dx * g, P.y + g * 0.6 * u, pz + dz * g], knob: kn }; };
    k.surface(fine ? 25 : 6, fine ? 21 : 6, (u, v) => skin(u, v).p, { color: (u, v) => { const { p, knob } = skin(u, v), m = lumps(p[0] * 3 + 3, p[1] * 3, p[2] * 3 + 3, seed + 2); let c = mix3(mix3(moss, plum, smooth(0.0, 0.55, m)), ash, 0.6 * smooth(0.6, 1, knob) * fine + 0.1); c = mix3(c, DEEP, 0.8 * smooth(0.5, 0.08, knob) * fine); return mix3(c, DEEP, 0.7 * smooth(0.4, 0, p[1])); }, thin: 0.12 });
    // The dead branch still sticks out of its glove, bare and broken off.
    stem(k, [end - 0.12, (end + 1) / 2, 1].map((t): P3 => { curve.getPoint(t, P); return [P.x, P.y, P.z]; }), (t) => 0.062 * lerp(1, 0.86, t), (t) => mix3(mix3(DEAD, LIME, 0.55), DEEP, 0.75 * smooth(0.45, 0.2, t) + 0.6 * smooth(0.95, 1, t)), fine ? 8 : 2, fine ? 8 : 4, seed, 0.12 * fine, 0);
    if (fine && end < 0.8) { curve.getPoint(end + 0.05, P); const b = r() * TAU, f: P3 = [P.x, P.y, P.z], L = 0.13 + 0.07 * r(); stem(k, [f, [f[0] + Math.cos(b) * L * 0.6, f[1] + L * 0.35, f[2] + Math.sin(b) * L * 0.6], [f[0] + Math.cos(b) * L, f[1] + L * 0.95, f[2] + Math.sin(b) * L]], (t) => 0.042 * lerp(1, 0.8, t), (t) => mix3(mix3(DEAD, LIME, 0.5), DEEP, 0.6 * smooth(0.94, 1, t)), 6, 7, seed, 0.12, 0); }
  }
  return k;
};
const BUILD: Record<string, Shape> = { dome, table, columns, thicket, twigs, crust, leaves, honeycomb, glove };
/** Turns every piece of a shape so that its outside is its front. Otherwise a material that leaves out the inner faces, as on the light setting, would leave out the outer ones. */
export function outward(g: THREE.BufferGeometry, /** The middle of the whole, for a shape whose pieces all face away from there. Otherwise each faces away from its own. */ middle?: P3): THREE.BufferGeometry {
  const p = g.attributes.position.array, n = g.attributes.normal.array as Float32Array, ix = g.index!.array, count = p.length / 3, root = Int32Array.from({ length: count }, (_, i) => i), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, twin = new Map<string, number>();
  for (let i = 0; i < count; i++) { const k = `${p[i * 3].toFixed(4)} ${p[i * 3 + 1].toFixed(4)} ${p[i * 3 + 2].toFixed(4)}`, o = twin.get(k); if (o === undefined) twin.set(k, i); else root[find(i)] = find(o); } for (let k = 0; k < ix.length; k += 3) { root[find(ix[k])] = find(ix[k + 1]); root[find(ix[k])] = find(ix[k + 2]); }
  const sum = new Map<number, number[]>(); for (let i = 0; i < count; i++) { const r = find(i), s = sum.get(r) ?? [0, 0, 0, 0, 0]; s[0] += p[i * 3]; s[1] += p[i * 3 + 1]; s[2] += p[i * 3 + 2]; s[3]++; sum.set(r, s); } if (middle) for (const s of sum.values()) { s[0] = middle[0]; s[1] = middle[1]; s[2] = middle[2]; s[3] = 1; }
  for (let k = 0; k < ix.length; k += 3) { const s = sum.get(find(ix[k]))!, at = (i: number) => [p[i * 3] - s[0] / s[3], p[i * 3 + 1] - s[1] / s[3], p[i * 3 + 2] - s[2] / s[3]], [a, b, c] = [at(ix[k]), at(ix[k + 1]), at(ix[k + 2])]; s[4] += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  for (let i = 0; i < count; i++) if (sum.get(find(i))![4] < 0) { n[i * 3] *= -1; n[i * 3 + 1] *= -1; n[i * 3 + 2] *= -1; } for (let k = 0; k < ix.length; k += 3) if (sum.get(find(ix[k]))![4] < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } return g;
}
/** Every builder by name. `fine` is 1 close by and 0 from afar. */
export const REEF: Record<string, (seed: number, fine: number) => THREE.BufferGeometry> = Object.fromEntries(Object.entries(BUILD).map(([id, f]) => [id, (seed: number, fine: number) => outward(plain(f(new Kit(1), seed, fine ? 1 : 0)))]));

let canals: THREE.DataTexture | undefined;
/** The skin of a stromatoporoid: fine pores everywhere, and stars of shallow canals that led the used water out. Red and green lean the light, blue is how deep a place lies, and alpha is a soft stain. */
export function pores(): THREE.DataTexture {
  if (canals) return canals; const N = 256, h = new Float32Array(N * N), data = new Uint8Array(N * N * 4), stars = 4, cells = 30, near = (x: number, y: number, n: number, s: number): [number, number, number, number, number] => { const i = Math.floor(x * n), j = Math.floor(y * n); let best = 9, bx = 0, by = 0, id = 0, next = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const p = (i + a + n) % n, q = (j + b + n) % n, dx = i + a + 0.15 + 0.7 * spot(p, q, 1, s) - x * n, dy = j + b + 0.15 + 0.7 * spot(p, q, 2, s) - y * n, d = Math.hypot(dx, dy); if (d < best) { next = best; best = d; bx = dx; by = dy; id = p * 31 + q; } else if (d < next) next = d; } return [best, bx, by, id, next]; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [d] = near(x / N, y / N, cells, 3), [e, dx, dy, id] = near(x / N, y / N, stars, 8), a = Math.atan2(dy, dx), arm = Math.pow(0.5 + 0.5 * Math.cos(a * (6 + (id % 3)) + id + 1.4 * Math.sin(e * 9 + id)), 5); h[y * N + x] = 0.62 - 0.42 * smooth(0.42, 0.12, d) - 0.5 * arm * smooth(0.62, 0.3, e) * smooth(0.03, 0.1, e) - 0.5 * smooth(0.07, 0.03, e) + 0.22 * smooth(0.5, 0, e); }
  const H = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, sx = H(x - 1, y) - H(x + 1, y), sy = H(x, y - 1) - H(x, y + 1); data[i] = 255 * clamp(0.5 + sx * 0.75); data[i + 1] = 255 * clamp(0.5 + sy * 0.75); data[i + 2] = 255 * clamp(H(x, y)); data[i + 3] = 255 * near(x / N, y / N, 7, 5)[0]; }
  canals = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); canals.wrapS = canals.wrapT = THREE.RepeatWrapping; canals.magFilter = THREE.LinearFilter; canals.minFilter = THREE.LinearMipmapLinearFilter; canals.generateMipmaps = true; canals.anisotropy = 8; canals.needsUpdate = true; return canals;
}
/** Lets a thing thin out where it would hide the player, or where the lens stands right in front of it. */
export function opening(m: THREE.MeshStandardNodeMaterial, /** A clean cut with a narrow dotted edge, where the usual one fades over a wide band. */ clean = false, /** How far the whole thing has faded, 0 to 1, where its keeper works that out. */ faded: any = null): void {
  const p = positionWorld as any, eye = cameraPosition as any, to = (seen.at as any).sub(eye), far = to.dot(to).max(1e-3), along = p.sub(eye).dot(to).div(far), off = p.sub(eye.add(to.mul(along.clamp(0, 1)))).length(), W = seen.wide as any, open = smoothstep(W.mul(clean ? 1.3 : 1.5), W.mul(clean ? 1.02 : 0.75), off).mul(smoothstep(1.04, 0.9, along)).max(smoothstep(W.mul(clean ? 2.7 : 3.4), W.mul(clean ? 2.25 : 1.6), p.sub(eye).length())), sc = screenCoordinate as any, dots = sc.x.mul(0.06711056).add(sc.y.mul(0.00583715)).fract().mul(52.9829189).fract();
  m.maskNode = (faded ?? open).mul(1.02).lessThan(dots.add(0.015)); m.maskShadowNode = bool(true);
}
/**
 * The skin of every reef builder. The geometry brings the colour; this adds pores, canals, layers and mud. With `own`, each colony takes a tone of its own from an instanced `hue` (0 to 1), and thins out where it
 * would hide the player, as the corals of the bay do (see coralSkin). `tile` is how wide one patch of pores is in the sea.
 */
export function reefSkin(size: number, own = false, tile = 5, /** For colonies farther off: one look at the grain instead of three, and no dents. */ plainer = false, /** Opens where it would hide the player, also without a tone of its own. */ opens = own, /** Reef sponges: pits of two sizes, earthier colours and no glow at the edges. */ rugged = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }), tint = attribute('tint', 'vec4') as any, live = tint.w, whole = rugged && own, hue = (own ? attribute('hue', 'float') : null) as any /* the tone, and above 2 how far it has faded: see Builders */, p = positionWorld as any, n = normalWorldGeometry as any, map = pores();
  // Seen from above, from the side or from the front, whichever a surface faces most.
  const w3 = n.abs().pow(4), w = w3.div(w3.x.add(w3.y).add(w3.z).max(1e-3)) as any, q = p.div(rugged && plainer ? tile * 3.4 : tile) /* larger pits on the light setting, where the small ones would blur away */, a = texture(map, plainer ? (rugged ? w.y.greaterThan(0.6).select(q.xz, w.x.greaterThan(w.z).select(q.zy, q.xy)) : q.xz.add(q.y.mul((vec3 as any)(0.83, 0.57, 0).xy))) : q.zy) as any, b = plainer ? a : texture(map, q.xz) as any, c = plainer ? a : texture(map, q.xy) as any, s0 = plainer ? a : a.mul(w.x).add(b.mul(w.y)).add(c.mul(w.z)) as any;
  const far = rugged && !plainer ? q.div(5.3) as any : null, wide = far ? (texture(map, mix(far.xy, far.zy, w.x.greaterThan(w.z).select(float(1), float(0)))) as any) : null, s = wide ? (vec4 as any)(s0.xy, s0.z.mul(wide.z.mul(1.1).add(0.3)).clamp(0, 1), s0.w) : s0;
  const da = a.xy.sub(0.5).mul(w.x), db = b.xy.sub(0.5).mul(w.y), dc = c.xy.sub(0.5).mul(w.z), dent = vec3(db.x.add(dc.x), da.y.add(dc.y), da.x.add(db.y)).mul(rugged ? 1.7 : 1.15), g = (cameraViewMatrix as any).mul(vec4(n, 0)).xyz, face = g.mul(g.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1)));
  m.normalNode = plainer && !rugged ? face : face.add((cameraViewMatrix as any).mul(vec4(dent, 0)).xyz).normalize();
  // Bare flanks show the lime in thin layers.
  const stain = texture(maskTexture(Math.min(size, 256)), p.xz.add(p.y.mul(0.7)).div(tile * 3.1)) as any, layer = p.y.mul(15 / tile).add(stain.g.mul(11)).add(s.w.mul(3)).sin().mul(0.5).add(0.5).mul(smoothstep(0.35, 0.75, stain.r)).add(smoothstep(0.75, 0.35, stain.r).mul(0.55)) /* in patches, or they run on from one colony into the next like the lines of a screen */, side = w.y.oneMinus().mul(live.oneMinus());
  let paint = tint.xyz.pow(1.5).mul(1.12).mul(s.z.mul(rugged ? 1.35 : 0.95).add(rugged ? (plainer ? 0.08 : 0.2) : 0.47)).mul(stain.a.mul(0.5).add(0.76)).mul(mix(float(1), layer.mul(0.4).add(0.78), side)) as any; if (own) { const t = (whole ? hue.mod(2) : hue) as any; // Four liveries, and every shade between them: coral red, plum, gold and sea green. Each colony keeps its own.
    const on = (a: number, b: number) => smoothstep(a, b, t) as any, own4 = rugged ? mix(mix(mix(vec3(1.5, 0.6, 0.34), vec3(1.25, 0.5, 0.62), on(0.22, 0.34)), vec3(1.5, 0.95, 0.36), on(0.46, 0.58)), vec3(0.82, 0.98, 0.56), on(0.76, 0.88)) as any : mix(mix(mix(vec3(1.75, 0.62, 0.42), vec3(1.15, 0.52, 1.2), on(0.22, 0.34)), vec3(1.6, 1.0, 0.3), on(0.46, 0.58)), vec3(0.5, 1.15, 0.78), on(0.76, 0.88)) as any, lum = paint.dot(vec3(0.35, 0.5, 0.15)); paint = mix(paint, own4.mul(lum), live.mul(0.72).add(0.08)).mul(plainer ? 0.85 : 1); }
  const h = (positionGeometry as any).y, done = settled(paint, [0.21, 0.19, 0.125], 0.45, tile * 5, smoothstep(0.08, -0.02, h)), rest = mix(done, paint, live.mul(0.85)) as any, rim = float(1).sub(face.dot(positionViewDirection).abs()).pow(2.5);
  m.colorNode = vec4(whole ? rest.mul(smoothstep(-0.16, 0.1, h).mul(0.42).add(0.58)) /* the shade at the foot */ : rest, 1); m.emissiveNode = rest.mul(live.mul(0.1).add(rim.mul(live).mul(rugged ? 0.12 : 0.35)).add(0.03)); m.roughnessNode = mix(float(0.9), float(0.62), live.mul(s.z));
  if (opens) opening(m, rugged, whole ? varying(hue.div(2).floor().div(32) as any) : null);
  return m;
}
