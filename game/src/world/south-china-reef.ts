import * as THREE from 'three/webgpu';
import { positionGeometry, positionLocal, sin, time, vec3 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { seen } from './coral.ts';
import { crust, glove, knobs, lumps, plate, reefSkin, stem, steps, stump, type Shape } from './gogo-reef.ts';
import { plain } from './orsten.ts';

/**
 * What built the last reefs of the Permian in South China, about 252 million years ago. They were the work of sponges with skeletons of lime, in strings of beads, tubes and plates, glued together by crusts of algae and microbes;
 * sea lilies, lace animals and lampshells lived among them. No coral of a kind that builds reefs today existed. Their colours are our guess, and so are the tall groves.
 * Each is one unit high, reaches about one unit to every side and stands on y = 0. A tint's fourth number says how alive a place is.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], DEAD: P3 = [0.42, 0.38, 0.3], DEEP: P3 = [0.13, 0.1, 0.09], CREAM: P3 = [0.98, 0.9, 0.72], FLESH: P3[] = [[0.72, 0.45, 0.25], [0.66, 0.4, 0.36], [0.7, 0.56, 0.3]];

/** A tube with a wall: up the outside, over a rounded lip and down into the dark. `w` is its half width by the share of the way up. */
function pipe(k: Kit, pts: P3[], w: (t: number) => number, tone: P3, seed: number, nu: number, nv: number, o: { ring?: number; rough?: number; ridges?: number; mouth?: number; /** Dark openings all over, and a lip that is worn down unevenly. */ pores?: number; /** How wide it is for its height once it is drawn: keeps the lip of a tall, thin one level. */ flat?: number } = {}): void {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), at = new THREE.Vector3(), t3 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.1, 0.94), OUT = 0.74, LIP = 0.86, M = o.mouth ?? 0.62;
  const where = (u: number): { t: number; r: number; lift: number } => { if (u < OUT) return { t: u / OUT, r: 1, lift: 0 }; if (u < LIP) { const q = ((u - OUT) / (LIP - OUT)) * Math.PI; return { t: 1, r: lerp(M, 1, 0.5 + 0.5 * Math.cos(q)), lift: Math.sin(q) * (1 - M) * 0.55 }; } const q = (u - LIP) / (1 - LIP); return { t: 1 - q * 0.22, r: M * (1 - 0.3 * q), lift: 0 }; };
  const skin = (u: number, v: number): { p: P3; t: number; h: number } => { const { t, r, lift } = where(u), q = v * TAU; c.getPoint(t, at); c.getTangent(t, t3); if (o.flat) { a.set(1, 0, 0); b.set(0, 0, 1); t3.set(0, 1, 0); } else { a.crossVectors(up, t3).normalize(); b.crossVectors(t3, a); } const W = w(t), h = u < OUT ? (o.ring ? steps(t, o.ring) - 0.5 : 0) * 0.14 + (o.ridges ? 0.06 * Math.cos(q * o.ridges + t * 2) : 0) + (o.rough ?? 0.1) * lumps(Math.cos(q) * 2.2 + seed, at.y * 7, Math.sin(q) * 2.2 + seed, seed) : 0, R = W * r * (1 + h); at.addScaledVector(a, Math.cos(q) * R).addScaledVector(b, Math.sin(q) * R).addScaledVector(t3, lift * W * (o.flat ?? 1) + (o.pores ? 0.028 * smooth(0.8, 1, t) * lumps(Math.cos(q) * 1.6, 1, Math.sin(q) * 1.6, seed + 2) : 0)); return { p: [at.x, at.y, at.z], t, h }; };
  k.surface(nu, nv, (u, v) => skin(u, v).p, { color: (u, v) => { const { t, h, p } = skin(u, v); if (u > LIP) return mix3(mix3(tone, DEEP, 0.5), [0.03, 0.022, 0.025], smooth(LIP, LIP + 0.05, u)); let s = mix3(mix3(DEAD, tone, smooth(0.02, 0.3, t)), DEEP, 0.6 * smooth(0.02, -0.1, h) + 0.6 * smooth(0.14, 0, p[1])); s = mix3(s, CREAM, 0.3 * smooth(0.02, 0.12, h)); if (o.pores) s = mix3(s, DEEP, 0.75 * smooth(0.5, 0.9, Math.sin(v * TAU * 11 + Math.floor(t * 40) * 1.7) * Math.sin(t * 125)) * smooth(0.9, 0.8, t) + 0.25 * smooth(0.1, -0.25, lumps(Math.cos(v * TAU) * 3, p[1] * 5, Math.sin(v * TAU) * 3, seed + 7))); return mix3(s, CREAM, 0.7 * smooth(OUT - 0.06, OUT + 0.02, u)); }, thin: (u) => (u > LIP ? 0 : 0.35 + 0.5 * smooth(0.4, 0.74, u)) });
}
/** A tall sponge of the groves, as thick as a leg and taller than most swimmers are long, with a smaller one at its foot. */
const trunk: Shape = (k, seed, fine) => {
  const r = rng(seed), tone = FLESH[seed % 3], bow = (r() < 0.5 ? -1 : 1) * (0.2 + 0.22 * r()), way = r() * TAU;
  // It is cemented to the rock by a spreading foot, and a smaller branch leaves it on one side.
  k.surface(fine ? 14 : 7, fine ? 40 : 14, (u, v) => { const a = v * TAU, root = 0.5 + 0.5 * Math.cos(a * 5 + seed + 1.4 * Math.sin(a * 2)), w = lerp(1.25 + 0.42 * root, 0.66, clamp((u - 0.42) / 0.58) ** 0.6) * (1 + 0.1 * lumps(Math.cos(a) * 2 + 4, u * 3, Math.sin(a) * 2 + 4, seed)); return [Math.cos(a) * w, u < 0.3 ? lerp(-0.42, -0.06, u / 0.3) /* deep enough for the lower side of a slope */ : lerp(-0.06, 0.14 + 0.03 * root, ((u - 0.3) / 0.7) ** 1.5), Math.sin(a) * w]; }, { color: (u, v) => mix3(mix3(DEEP, DEAD, 0.25 + 0.5 * u), tone, 0.55 * smooth(0.35, 0.9, u + 0.25 * Math.sin(v * TAU * 5))), thin: (u) => 0.5 * smooth(0.4, 1, u) });
  const wide = (t: number) => 0.72 * (0.84 + 0.2 * Math.sin(t * (2.2 + (seed % 3)) + 0.3) + 0.1 * Math.sin(t * 9 + seed)) * (1 + 0.45 * smooth(0.16, 0, t)) * (1 - 0.2 * smooth(0.8, 1, t));
  pipe(k, [[0, -0.05, 0], [bow * 0.5, 0.3, 0.06], [bow, 0.66, -0.08], [bow * 0.2, 0.97, 0]], wide, tone, seed, fine ? 84 : 28, fine ? 38 : 16, { ring: [7, 11, 9][seed % 3], rough: 0.3, ridges: fine ? 9 : 0, flat: 0.12, pores: 1 });
  { const c = Math.cos(way), s = Math.sin(way), h = 0.5 + 0.25 * r(); pipe(k, [[bow * 0.5 + c * 0.2, 0.2, s * 0.2], [bow * 0.6 + c * 0.66, 0.33, s * 0.66], [bow * 0.5 + c * 0.88, h * 0.8, s * 0.88], [bow * 0.5 + c * 0.92, h, s * 0.92]], (t) => 0.33 * (1 + 0.14 * Math.sin(t * 8 + seed)), mix3(tone, CREAM, 0.06), seed + 4, fine ? 34 : 12, fine ? 22 : 10, { ring: 6, rough: 0.3, flat: 0.12, pores: 1 }); }
  if (fine) for (let i = 0; i < 2; i++) { const a = way + 2 + i * 1.7 + r(), x = Math.cos(a) * 0.86, z = Math.sin(a) * 0.86, h = 0.14 + 0.16 * r(); pipe(k, [[x * 0.9, -0.05, z * 0.9], [x, h * 0.5, z], [x * 1.08, h, z * 1.08]], (t) => 0.27 * (1 - 0.22 * t), mix3(tone, CREAM, 0.08), seed + i, 26, 18, { ring: 4, rough: 0.3, flat: 0.12, pores: 1 }); }
  return k;
};
/** Sponges like organ pipes, in a bunch that spreads. */
const tubes: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 8 : 6, p0 = r() * TAU, tone = FLESH[(seed + 1) % 3]; stump(k, 0, 0, [0.72, 0.3], [-0.05, 0.16], seed, fine ? 7 : 2, fine ? 24 : 8);
  for (let i = 0; i < n; i++) { const a = p0 + i * 2.4 + r() * 0.4, q = Math.sqrt((i + 0.15) / n), x = Math.cos(a) * q * 0.36, z = Math.sin(a) * q * 0.36, h = lerp(0.97, 0.5, q) * lerp(0.82, 1, r()), o = 0.36 * q, W = lerp(0.14, 0.19, r()); pipe(k, [[x, -0.02, z], [x + Math.cos(a) * o * 0.45, h * 0.45, z + Math.sin(a) * o * 0.45], [x + Math.cos(a) * o, h, z + Math.sin(a) * o]], (t) => W * lerp(0.72, 1.12, t), mix3(tone, CREAM, 0.16 * r()), seed + i, fine ? 30 : 11, fine ? 16 : 10, { ring: 6, rough: 0.12, flat: 0.65 }); }
  return k;
};
/** Sponges that grew chamber upon chamber, like strings of beads. */
const beads: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 13 : 8, p0 = r() * TAU, tone = FLESH[(seed + 2) % 3]; stump(k, 0, 0, [0.7, 0.3], [-0.05, 0.12], seed, fine ? 7 : 2, fine ? 22 : 8);
  for (let i = 0; i < n; i++) {
    const a = p0 + i * 2.4 + r() * 0.5, q = Math.sqrt((i + 0.2) / n), x = Math.cos(a) * q * 0.45, z = Math.sin(a) * q * 0.45, h = lerp(1, 0.46, q ** 1.4) * lerp(0.76, 1, r()), o = 0.38 * q, m = Math.max(3, Math.round(h * 8)), W = lerp(0.085, 0.12, r()), bead = (t: number) => Math.sqrt(Math.max(0, 1 - (((t * m) % 1) * 2 - 1) ** 2 * 0.72));
    stem(k, [[x, -0.05, z], [x + Math.cos(a + 0.5) * o * 0.4, h * 0.4, z + Math.sin(a + 0.5) * o * 0.4], [x + Math.cos(a) * o, h * 0.98, z + Math.sin(a) * o]], (t) => W * lerp(0.8, 1.1, t) * (fine ? 0.66 + 0.46 * bead(t) : 1), (t) => { const b = bead(t); return mix3(mix3(mix3(mix3(DEAD, tone, smooth(0.04, 0.3, t)), DEEP, 0.75 * smooth(0.75, 0.5, b) * fine), CREAM, 0.34 * smooth(0.85, 1, b) * fine + 0.5 * smooth(0.93, 0.97, t)), DEEP, 0.85 * smooth(0.985, 1, t)); }, fine ? m * 6 : 5, fine ? 11 : 5, seed + i, 0.1 * fine, 0.55);
  }
  return k;
};
/** Sponges in broad plates, one over the other like shelves on a wall. */
const shelf: Shape = (k, seed, fine) => {
  const r = rng(seed), a = r() * TAU, tone = FLESH[seed % 3], n = 3; stump(k, 0, 0, [0.48, 0.24], [-0.06, 0.74], seed, fine ? 14 : 3, fine ? 24 : 8);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), w = a + i * 2.1 + r() * 0.5, q = lerp(0.3, 0.06, t); plate(k, { x: Math.cos(w) * q, y: lerp(0.24, 0.85, t), z: Math.sin(w) * q, r: lerp(0.6, 0.78, t) * lerp(0.9, 1.05, r()), thick: 0.11, seed: r() * 6, lean: 0.1 * (1 - t), way: w, cup: 0.1 + 0.1 * r(), ring: 7 }, fine, fine ? 34 : 7, fine ? 60 : 15, mix3(tone, CREAM, 0.14 * i)); }
  return k;
};
/** Mounds of algae and microbes that wrapped everything in lime and held the reef together, with young sponges on top. */
const mound: Shape = (k, seed, fine) => {
  const r = rng(seed), turn = r() * 6, tones: P3[] = [[0.6, 0.34, 0.36], [0.5, 0.42, 0.28], [0.66, 0.54, 0.38]];
  const skin = (u: number, v: number) => { const a = v * TAU, e = u * 1.6, d: P3 = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], big = lumps(d[0] * 1.9 + 5, d[1] * 1.9, d[2] * 1.9 + turn, seed), kn = fine ? knobs(d[0] * 4.6 + 9, d[1] * 4.6 + 9, d[2] * 4.6 + 9, seed) : 0.6, R = (0.8 + 0.24 * big) * (1 + 0.15 * kn * smooth(1.6, 1.1, e)); return { p: [d[0] * R, Math.max(-0.06, d[1] * R), d[2] * R] as P3, kn, big, e }; };
  k.surface(fine ? 46 : 12, fine ? 76 : 22, (u, v) => skin(u, 1 - v).p, { color: (u, v) => { const { p, kn, big, e } = skin(u, 1 - v), m = lumps(p[0] * 3.4 + 2, p[1] * 3.4, p[2] * 3.4, seed + 4); let c = mix3(mix3(tones[0], tones[1], smooth(-0.15, 0.25, m)), tones[2], smooth(0.1, 0.6, big)); c = mix3(c, CREAM, 0.4 * smooth(0.82, 1, kn) * fine); return mix3(mix3(c, DEEP, 0.6 * smooth(0.66, 0.35, kn) * fine), DEEP, 0.5 * smooth(1.2, 1.6, e)); }, thin: (u) => 0.55 * smooth(1, 0.7, u) });
  if (fine) for (let i = 0; i < 6; i++) { const a = r() * TAU, e = 0.3 + r() * 0.8, s = skin(e / 1.6, a / TAU).p, h = 0.16 + 0.16 * r(); pipe(k, [[s[0] * 0.92, s[1] * 0.9, s[2] * 0.92], [s[0] * 1.02, s[1] + h * 0.5, s[2] * 1.02], [s[0] * 1.07, s[1] + h, s[2] * 1.07]], (t) => 0.055 * (0.8 + 0.4 * t), FLESH[i % 3], seed + i, 14, 9, { ring: 3 }); }
  return k;
};
/** Sea lilies: stalks of stacked rings, each with a crown of feathered arms. */
const lily: Shape = (k, seed, fine) => {
  const r = rng(seed), n = fine ? 4 : 3, p0 = r() * TAU, tones: P3[] = [[0.86, 0.5, 0.32], [0.82, 0.66, 0.36], [0.7, 0.36, 0.44]], tone = tones[seed % 3];
  for (let i = 0; i < n; i++) {
    const a = p0 + i * 1.9, q = i ? 0.42 : 0.1, x = Math.cos(a) * q, z = Math.sin(a) * q, h = (i ? lerp(0.5, 0.8, r()) : 0.84), lx = x + Math.cos(a) * 0.2, lz = z + Math.sin(a) * 0.2;
    stem(k, [[x, -0.03, z], [x * 1.1, h * 0.4, z * 1.1], [lx, h, lz]], (t) => 0.05 * (1 + 0.14 * Math.cos(t * 190) * fine), (t) => mix3(mix3(DEAD, tone, 0.35 + 0.5 * t), DEEP, 0.3 * (0.5 + 0.5 * Math.cos(t * 95)) * fine), fine ? 46 : 5, fine ? 7 : 4, seed, 0, 0.4); k.ball([lx, h + 0.012, lz], [0.12, 0.034, 0.12], { color: tone, thin: 0.3 }, fine ? 8 : 4, fine ? 10 : 6);
    const arms = fine ? 14 : 8; for (let j = 0; j < arms; j++) { const b = (j / arms) * TAU + i, c = Math.cos(b), s = Math.sin(b), W = 0.5 + 0.08 * Math.sin(j * 3.1), pts: P3[] = [[lx + c * 0.09, h + 0.01, lz + s * 0.09], [lx + c * W * 0.55, h + 0.055, lz + s * W * 0.55], [lx + c * W, h + 0.13, lz + s * W], [lx + c * W * 0.92, h + 0.18, lz + s * W * 0.92]];
      // Each arm is a feather: a thin rod with a broad fringe.
      const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), P = new THREE.Vector3(); k.surface(fine ? 18 : 4, 2, (u, v) => { line.getPoint(u, P); const w = (v - 0.5) * 2, f = 0.085 * Math.sin(Math.PI * clamp(0.1 + 0.86 * u)) * (fine ? 0.72 + 0.28 * Math.cos(u * TAU * 9) : 1); return [P.x - s * w * f, P.y + 0.012 * Math.abs(w), P.z + c * w * f]; }, { color: (u, v) => mix3(mix3(tone, CREAM, 0.55 * u), DEEP, v === 0.5 ? 0.25 : 0), thin: 0.9 }); }
  }
  return k;
};
/** Lace animals (bryozoans): a colony of tiny animals that built a funnel of net. */
const lace: Shape = (k, seed, fine) => {
  const r = rng(seed), tone: P3 = [[0.8, 0.66, 0.5], [0.72, 0.46, 0.5], [0.78, 0.7, 0.42]][seed % 3] as P3, turn = r() * TAU, span = 3.7, rays = fine ? 34 : 12, rows = fine ? 11 : 4, at = (u: number, v: number): P3 => { const a = turn + (v - 0.5) * span, q = (0.09 + 0.8 * u ** 0.85) * (1 + 0.13 * Math.sin(a * 3 + seed) * u), y = u ** 1.1 * (0.94 + 0.06 * Math.sin(a * 2 + 1)); return [Math.cos(a) * q, y, Math.sin(a) * q]; }, paint = (u: number): P3 => mix3(mix3(DEAD, tone, smooth(0, 0.3, u)), CREAM, 0.5 * smooth(0.75, 1, u));
  if (!fine) return k.surface(5, 14, at, { color: (u) => paint(u), thin: 0.8 });
  stem(k, [[0, -0.05, 0], [0, 0.03, 0], [0, 0.08, 0]], () => 0.11, () => DEAD, 4, 8, seed);
  for (let i = 0; i <= rays; i++) k.tube(Array.from({ length: 7 }, (_, j) => at(j / 6, i / rays)), (t) => 0.0145 * (1.1 - 0.35 * t), { color: (t) => paint(t), thin: 0.7 }, 12, 4);
  for (let j = 1; j <= rows; j++) { const u = j / rows; k.tube(Array.from({ length: 23 }, (_, i) => at(u, i / 22)), () => 0.0095, { color: () => paint(u), thin: 0.7 }, 44, 3); }
  return k;
};
const BUILD: Record<string, Shape> = { trunk, tubes, beads, shelf, mound, lily, lace, crust, glove };
/** Every builder by name. `fine` is 1 close by and 0 from afar. */
export const PERMIAN: Record<string, (seed: number, fine: number) => THREE.BufferGeometry> = Object.fromEntries(Object.entries(BUILD).map(([id, f]) => [id, (seed: number, fine: number) => plain(f(new Kit(1), seed, fine ? 1 : 0))]));

/** The skin of those that sway: they lean with the water, and away from whoever swims through them. */
export function swaying(size: number, tall: number, plainer: boolean): THREE.MeshStandardNodeMaterial {
  const m = reefSkin(size, true, 5, plainer, true, true), q = positionLocal as any, h = (positionGeometry as any).y.max(0).pow(1.6).mul(tall) as any, w = time.mul(0.9).add(q.x.mul(0.013)).add(q.z.mul(0.017)) as any, off = q.xz.sub((seen.at as any).xz) as any, d = off.length().max(0.5), push = off.div(d).mul((d.div((seen.wide as any).mul(3).add(8)).oneMinus() as any).clamp(0, 1)).mul((q.y.sub((seen.at as any).y).abs().div(70).oneMinus() as any).clamp(0, 1)).mul(h).mul(4.5) as any;
  m.positionNode = q.add((vec3 as any)(sin(w).mul(h).add(push.x), 0, sin(w.mul(0.83).add(1.7)).mul(h).mul(0.7).add(push.y))); return m;
}
