import { clamp, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { gully, outskirts } from './cairo-map.ts';

/**
 * A flooded corner of the wood at Cairo, New York: what stands where, and how deep the water is. Lengths are cm, and the water stands at 0. Where each tree stands is ours.
 * On the real forest floor most trees were farther apart. No graphics here.
 */
export type Wood = 'archaeopteris' | 'eospermatopteris';
/** Something that neither swimmer can pass: a trunk, round in plan, or a fallen one, which runs from one point to another. */
export interface Post { x: number; z: number; x2: number; z2: number; r: number; kind: Wood | 'log'; /** For a tree: its height. */ tall: number; seed: number }
const tree = (x: number, z: number, r: number, kind: Wood, tall: number, seed: number): Post => ({ x, z, x2: x, z2: z, r, kind, tall, seed });
export const TREES: Post[] = [tree(-70, 50, 23, 'archaeopteris', 1750, 1), tree(255, -120, 33, 'eospermatopteris', 820, 2), tree(190, 285, 21, 'archaeopteris', 1500, 3), tree(-340, 220, 20, 'archaeopteris', 1380, 4), tree(-300, -235, 32, 'eospermatopteris', 760, 5), tree(25, -420, 24, 'archaeopteris', 1850, 6), tree(525, 120, 21, 'archaeopteris', 1450, 7), tree(-85, 545, 22, 'archaeopteris', 1600, 8)];
export const FALLEN: Post[] = [{ x: 330, z: -450, x2: 560, z2: -240, r: 17, kind: 'log', tall: 0, seed: 1 }, { x: -600, z: -60, x2: -440, z2: 20, r: 15, kind: 'log', tall: 0, seed: 2 }];
export const POSTS: Post[] = [...TREES, ...FALLEN];
/** How far from the middle one can swim, and where the water starts to push back. */ export const WOOD = 760, EDGE = 640;

/** The nearest point to (x, z) in the middle of a post. */
export const core = (p: Post, x: number, z: number): { x: number; z: number } => { const a = p.x2 - p.x, b = p.z2 - p.z, l = a * a + b * b, t = l ? clamp(((x - p.x) * a + (z - p.z) * b) / l) : 0; return { x: p.x + a * t, z: p.z + b * t }; };
/** How far a place is from the bark of a post; below 0 inside it. */
export const gap = (p: Post, x: number, z: number): number => { const c = core(p, x, z); return Math.hypot(x - c.x, z - c.z) - p.r; };
export const nearest = (x: number, z: number, of: readonly Post[] = POSTS): Post => of.reduce((a, b) => (gap(a, x, z) < gap(b, x, z) ? a : b));
/** Moves a round body out of every post. Returns the one it touched. */
export function keepOut(p: { x: number; z: number }, room: number): Post | null { let hit: Post | null = null; for (const o of POSTS) { const c = core(o, p.x, p.z), dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1, most = o.r + room; if (d < most) { p.x = c.x + (dx / d) * most; p.z = c.z + (dz / d) * most; hit = o; } } return hit; }
/** Shortest distance between two pieces of straight line. */
function apart(a: { x: number; z: number }, b: { x: number; z: number }, p: Post): number {
  const ends = (q: { x: number; z: number }) => { const vx = b.x - a.x, vz = b.z - a.z, l = vx * vx + vz * vz, t = l ? clamp(((q.x - a.x) * vx + (q.z - a.z) * vz) / l) : 0; return Math.hypot(q.x - a.x - vx * t, q.z - a.z - vz * t); }; let d = Math.min(ends(p), ends({ x: p.x2, z: p.z2 })); if (p.x === p.x2 && p.z === p.z2) return d;
  for (const q of [a, b]) { const c = core(p, q.x, q.z); d = Math.min(d, Math.hypot(q.x - c.x, q.z - c.z)); } const side = (s: { x: number; z: number }, e: { x: number; z: number }, q: { x: number; z: number }) => (e.x - s.x) * (q.z - s.z) - (e.z - s.z) * (q.x - s.x), e = { x: p.x2, z: p.z2 }; return side(a, b, p) * side(a, b, e) < 0 && side(p, e, a) * side(p, e, b) < 0 ? 0 : d;
}
/** What stands between two places, if anything does. `share` is how much of a trunk counts: 1 for all of it. */
export const between = (a: { x: number; z: number }, b: { x: number; z: number }, share = 0.85): Post | null => POSTS.find((p) => apart(a, b, p) < p.r * share) ?? null;

/** Large roots along the ground: which way each runs from its tree, and how far. They are known to reach 11 to 13 m; these end sooner where the flood has covered them. */
export interface Root { tree: number; way: number; long: number; thick: number; seed: number }
export const ROOTS: Root[] = TREES.flatMap((t, i) => { const r = rng(t.seed * 71 + 3); return t.kind !== 'archaeopteris' ? [] : Array.from({ length: 9 }, (_, n) => ({ tree: i, way: (n / 9) * Math.PI * 2 + (r() - 0.5) * 0.5, long: 130 + r() * 190, thick: 3.6 + r() * 3.4, seed: n + i * 9 })); });
/** Height of the ground. */
export function bed(x: number, z: number): number {
  if (x < -1180 || Math.hypot(x - 1950, z + 1300) < 1150) return outskirts(x, z, wood(x, z)); return wood(x, z);
}
function wood(x: number, z: number): number {
  const d = Math.hypot(x, z), broad = noise2(x / 210 + 40, z / 210 + 40, 5), fine = noise2(x / 46 + 9, z / 46 + 9, 7); let y = -62 + 17 * broad + 3.2 * fine; for (const t of TREES) { const g = Math.hypot(x - t.x, z - t.z) - t.r; if (g < 130) y += (t.kind === 'archaeopteris' ? 9 : 15) * Math.exp(-((Math.max(0, g) / 42) ** 1.5)); }
  for (const l of FALLEN) { const g = gap(l, x, z); if (g < 120) y = lerp(y, -l.r * 1.25, smooth(70, 0, g)); }
  // The old channel, deeper than the rest, runs past on the east side; the ground rises out of the water in the west.
  y -= 24 * Math.exp(-(((x - 395 - 90 * Math.sin(z / 300)) / 95) ** 2)); y += 78 * smooth(-640, -1150, x - 110 * Math.sin(z / 380)); if (d < 900) y = gully(x, z, y); return d > WOOD ? y + 4 * smooth(WOOD, WOOD + 500, d) : y;
}

/** A heap of leaves and twigs against the foot of a trunk, with clam shrimps in it. */
/** Where a root lies, from the trunk (0) to its tip (1): the middle of the wood and how thick it is there. */
export function rootAt(o: Root, s: number): { x: number; y: number; z: number; r: number } { const t = TREES[o.tree], d = t.r * 0.72 + o.long * s, a = o.way + 0.34 * Math.sin(o.seed * 1.7 + s * 3) * s, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; return { x, y: bed(x, z) + o.thick * lerp(0.9, -0.62, s ** 0.8), z, r: o.thick * (1.25 - 0.9 * s) }; }
/** The same for the two forks, left (-1) and right (1), that leave it half way. */
export function forkAt(o: Root, side: number, s: number): { x: number; y: number; z: number; r: number } { const b = rootAt(o, 0.5), a = o.way + 0.17 * Math.sin(o.seed * 1.7 + 1.5) + side * 0.55, x = b.x + Math.sin(a) * o.long * 0.42 * s, z = b.z + Math.cos(a) * o.long * 0.42 * s; return { x, y: bed(x, z) + o.thick * lerp(-0.05, -0.5, s), z, r: o.thick * 0.52 * (1.1 - 0.85 * s) }; }
const CELL = 40, lumps = new Map<string, { x: number; z: number; r: number; over: number }[]>(), lump = (p: { x: number; y: number; z: number; r: number }) => { const over = p.y + p.r - bed(p.x, p.z); if (over < 0.3) return; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const key = `${Math.floor(p.x / CELL) + i},${Math.floor(p.z / CELL) + k}`, l = lumps.get(key); if (l) l.push({ x: p.x, z: p.z, r: p.r, over }); else lumps.set(key, [{ x: p.x, z: p.z, r: p.r, over }]); } };
for (const o of ROOTS) { for (let i = 0; i <= 40; i++) lump(rootAt(o, i / 40)); for (const e of [-1, 1]) for (let i = 0; i <= 16; i++) lump(forkAt(o, e, i / 16)); }
/** Height of what one swims over: the ground, and the roots on it with a gentle rise on both sides, so that nobody passes through them or bumps into them. */
export function floor(x: number, z: number): number { let up = 0; for (const l of lumps.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) { const d = Math.hypot(x - l.x, z - l.z) - l.r; if (d < 20) up = Math.max(up, l.over * smooth(20, 5, d)); } return bed(x, z) + up; }
export interface Heap { x: number; z: number; r: number; tree: number }
export const HEAPS: Heap[] = TREES.flatMap((t, i) => [0, 1, 2].map((n) => { const a = t.seed * 1.9 + n * 2.1, r = 13 + ((t.seed * 7 + n * 5) % 4); return { x: t.x + Math.sin(a) * (t.r + r * 0.95), z: t.z + Math.cos(a) * (t.r + r * 0.95), r, tree: i }; }));
/** Open places between the trees that the shark goes through on its rounds. */
export const WAYS: { x: number; z: number }[] = [{ x: 60, z: 190 }, { x: 390, z: 20 }, { x: 400, z: 260 }, { x: 60, z: 430 }, { x: -230, z: 410 }, { x: -210, z: 130 }, { x: -470, z: 120 }, { x: -150, z: -130 }, { x: -430, z: -330 }, { x: -130, z: -400 }, { x: 130, z: -250 }, { x: 330, z: -290 }, { x: 560, z: -60 }, { x: 110, z: -30 }];
