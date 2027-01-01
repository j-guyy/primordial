import { clamp, lerp, noise2, rng, smooth } from '../core/noise.ts';

/**
 * Three waters round the wood at Cairo besides the flooded wood itself: a rain-filled pool in an old, cut-off bend, the river, and the gullies by which the flood
 * runs off again. That there was a river nearby and an old channel is known. Where they lie, and how wide they are, is ours. Lengths are cm. No graphics here.
 */
export type P2 = { x: number; z: number };
const gauss = (d: number, w: number) => Math.exp(-((d / w) ** 2)), rough = (x: number, z: number, a: number, b: number) => (noise2(x / 90 + 31, z / 90 + 31, 5) - 0.5) * a + (noise2(x / 21 + 7, z / 21 + 7, 7) - 0.5) * b;

// The pool in the old bend
export const POND = { x: 1950, z: -1300, long: 330, wide: 125 };
export const pondMid = (u: number): number => POND.x + 60 * Math.sin(u / 190);
/** -1 in the middle of the pool, 0 at the edge of the water, more on land. */
export const pondShape = (x: number, z: number): number => Math.hypot((x - pondMid(z - POND.z)) / POND.wide, (z - POND.z) / POND.long) - 1;
/** A branch that has come down from a tree: it lies arched on the mud, its butt at (x, z), and its tufts of twigs spread out at the far end. */
export interface Branch { x: number; z: number; yaw: number; long: number; seed: number }
/** Where a place lies along a branch, from butt (0) to tips (1), and how far to its side. */
export const alongBranch = (b: Branch, x: number, z: number): { a: number; b: number } => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return { a: (dx * s + dz * c) / b.long, b: dx * c - dz * s }; };
export const roofHalf = (a: number): number => lerp(4.5, 15, clamp(a) ** 0.8);
export const underBranch = (b: Branch, x: number, z: number): boolean => { const q = alongBranch(b, x, z); return q.a > 0.2 && q.a < 1 && Math.abs(q.b) < roofHalf(q.a); };
export const branchMid = (b: Branch, a = 0.62): P2 => ({ x: b.x + Math.sin(b.yaw) * b.long * a, z: b.z + Math.cos(b.yaw) * b.long * a });
/** They lie where they fell, but never one on another. */
export const BRANCHES: Branch[] = []; { const r = rng(77), across = [0, 0.33, 0.66, 1]; for (let n = 0; n < 6000 && BRANCHES.length < 13; n++) { const u = (r() - 0.5) * 540, seed = BRANCHES.length, b = { x: pondMid(u) + (r() - 0.5) * 190, z: POND.z + u, yaw: r() * 6.28, long: 50 + ((seed * 7) % 5) * 5, seed }; if (pondShape(b.x, b.z) > -0.3 || pondShape(branchMid(b, 1).x, branchMid(b, 1).z) > -0.42) continue; if (BRANCHES.every((o) => across.every((i) => across.every((k) => Math.hypot(branchMid(b, i).x - branchMid(o, k).x, branchMid(b, i).z - branchMid(o, k).z) > roofHalf(i) + roofHalf(k) + 9)))) BRANCHES.push(b); } }

// The river
export const RIVER = { from: -2000, to: 2000, half: 235 };
export const riverMid = (z: number): number => -2080 + 130 * Math.sin(z / 520);
/** Which way the water runs, as an angle like a yaw. */
export const riverWay = (z: number): number => Math.atan2((130 / 520) * Math.cos(z / 520), 1);
/** A place where food comes drifting along the bottom, beside a sunken log. */
export interface Feed extends P2 { side: number }
export const FEEDS: Feed[] = Array.from({ length: 17 }, (_, i) => { const z = RIVER.from + 210 + i * 212, side = i % 2 ? 1 : -1; return { z, x: riverMid(z) + side * (34 + ((i * 37) % 64)), side }; });
export const SUNKEN = FEEDS.map((f, i) => { const way = riverWay(f.z), off = f.side * 34, long = 58 + ((i * 13) % 30); return { x: f.x + Math.cos(way) * off, z: f.z - Math.sin(way) * off, yaw: way + 0.12 * Math.sin(i * 2.3), long, r: 8 + (i % 3) * 1.6, seed: i }; });
/** Speed of the water, in cm a second, so high above the bottom. It dies away in front of the jam of logs at the lower end. */
export const flow = (z: number, high: number): number => (11 + 62 * smooth(4, 48, high)) * smooth(RIVER.to - 30, RIVER.to - 330, z) * lerp(0.5, 1, smooth(RIVER.from - 60, RIVER.from + 120, z));

// The way out of the wood when the water falls
export const ROUTE: P2[] = [{ x: -470, z: 120 }, { x: -330, z: 90 }, { x: -205, z: 135 }, { x: -195, z: 10 }, { x: -150, z: -130 }, { x: -20, z: -170 }, { x: 100, z: -60 }, { x: 130, z: 80 }, { x: 270, z: 130 }, { x: 385, z: 60 }, { x: 440, z: 200 }, { x: 440, z: 330 }, { x: 490, z: 470 }, { x: 480, z: 690 }];
/** Gullies that lead nowhere. Each leaves the way out at the corner `at`. */
export const BLIND: { at: number; to: P2[] }[] = [{ at: 2, to: [{ x: -215, z: 260 }, { x: -240, z: 400 }] }, { at: 4, to: [{ x: -140, z: -280 }, { x: -175, z: -400 }] }, { at: 7, to: [{ x: 85, z: 200 }, { x: 60, z: 380 }] }, { at: 9, to: [{ x: 400, z: -80 }, { x: 360, z: -230 }] }];
const lens: number[] = [0]; for (let i = 1; i < ROUTE.length; i++) lens.push(lens[i - 1] + Math.hypot(ROUTE[i].x - ROUTE[i - 1].x, ROUTE[i].z - ROUTE[i - 1].z));
export const WAY = lens[lens.length - 1];
/** A place on the way out, so far along it. */
export const onWay = (s: number): P2 => { const q = clamp(s, 0, WAY); let i = 1; while (i < lens.length - 1 && lens[i] < q) i++; const t = (q - lens[i - 1]) / (lens[i] - lens[i - 1]), a = ROUTE[i - 1], b = ROUTE[i]; return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }; };
const near = (a: P2, b: P2, x: number, z: number): { t: number; d: number } => { const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)); return { t, d: Math.hypot(x - a.x - vx * t, z - a.z - vz * t) }; };
/** The nearest place on the way out: how far along it, and how far off. */
export function wayAt(x: number, z: number): { s: number; d: number } { let s = 0, d = 1e9; for (let i = 1; i < ROUTE.length; i++) { const q = near(ROUTE[i - 1], ROUTE[i], x, z); if (q.d < d) { d = q.d; s = lerp(lens[i - 1], lens[i], q.t); } } return { s, d }; }
export const corner = (i: number): number => lens[i];
/** Low sills between one pool of the way out and the next: how far along, and how high. Each falls dry after the one before. */
export const SILLS: { s: number; y: number }[] = [0.2, 0.37, 0.53, 0.74, 0.88].map((f, i) => ({ s: f * WAY, y: -62 - i * 8 }));
/** How deep the gully is at a place along the way. */
const runs = (s: number): number => { let y = -84 - 30 * (s / WAY); for (const q of SILLS) y = Math.max(y, lerp(y, q.y, gauss(s - q.s, 26))); return y; };
/** Cuts the gullies into the floor of the wood. */
export function gully(x: number, z: number, y: number): number {
  const cut = (to: number, d: number) => { y = Math.min(y, lerp(to, y, smooth(17, 52, d))); }, q = wayAt(x, z); if (q.d < 52) cut(runs(q.s), q.d); for (const b of BLIND) { const all = [ROUTE[b.at], ...b.to]; for (let i = 1; i < all.length; i++) { const n = near(all[i - 1], all[i], x, z); if (n.d < 52) cut(-82 - 8 * (i - 1 + n.t), n.d); } } return y;
}

/** The ground round the pool and the river. `y` is what it would be without them. */
export function outskirts(x: number, z: number, y: number): number {
  const p = Math.hypot(x - POND.x, z - POND.z); if (p < 1150) { const q = pondShape(x, z), land = 17 + rough(x, z, 9, 3), bottom = -43 + rough(x, z, 11, 3); y = lerp(y, lerp(bottom, land, smooth(-0.5, 0.14, q)), smooth(1150, 800, p)); }
  const d = Math.abs(x - riverMid(z)); if (d < 900) { const land = 19 + rough(x, z, 9, 3), bottom = -138 + rough(x, z, 26, 5); y = lerp(y, lerp(land, bottom, smooth(RIVER.half + 30, RIVER.half - 120, d)), smooth(900, 560, d)); } return y;
}

/** Trees on the banks of the pool and the river, which stand dry. */
export interface Stand extends P2 { r: number; tall: number; kind: 'archaeopteris' | 'eospermatopteris'; seed: number }
export const BANKS: Stand[] = []; { const r = rng(2203), add = (x: number, z: number) => { if (BANKS.some((t) => Math.hypot(t.x - x, t.z - z) < 110)) return; const palm = r() < 0.36; BANKS.push({ x, z, r: palm ? 27 + r() * 7 : 16 + r() * 9, tall: palm ? 660 + r() * 220 : 1250 + r() * 650, kind: palm ? 'eospermatopteris' : 'archaeopteris', seed: BANKS.length }); };
  for (let i = 0; i < 34; i++) { const a = i * 2.399, f = 1.42 + 1.1 * r(); add(POND.x + 60 * Math.sin((Math.cos(a) * POND.long * f) / 190) + Math.sin(a) * (POND.wide * f + 20), POND.z + Math.cos(a) * POND.long * f); } for (let i = 0; i < 46; i++) { const z = RIVER.from - 150 + (i / 45) * (RIVER.to - RIVER.from + 300), side = i % 2 ? 1 : -1; add(riverMid(z) + side * (RIVER.half + 48 + 230 * r() ** 1.6), z); } }
/** Whether a place belongs to the pool or the river, banks and all, so that nothing tall may stand there. */
export const inWaters = (x: number, z: number): boolean => pondShape(x, z) < 0.35 || Math.abs(x - riverMid(z)) < RIVER.half + 45;
/** The jam of trunks at the lower end of the river. */
export const JAM = [-190, -120, -45, 30, 105, 185].map((d, i) => ({ x: riverMid(RIVER.to) + d, z: RIVER.to + 22 + 16 * Math.sin(i * 2), yaw: 1.1 + 0.5 * Math.sin(i * 1.7), long: 210 + 40 * Math.sin(i * 3), r: 13 + (i % 3) * 2, y: -20 - ((i * 37) % 80), seed: i }));
