import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land by the mountain lake of Commentry, in cm: a wooded shore cut by a stream with a small sandy delta, thickets along the water, and mountains all around.
 * The lake lies towards +z and its surface is at 0. That streams built small deltas into a lake between mountains is read from the rocks; this one shore, and where each tree stands, is ours. No graphics here.
 */
/** The fan of sand that the stream has built out into the lake. */
export const DELTA = { x: 1500, half: 900, out: 1100 };
/** Where the water begins, for each place along the shore. */
export const shore = (x: number): number => 300 * Math.sin(x / 1300 + 1.1) + 110 * Math.sin(x / 390) + DELTA.out * Math.exp(-(((x - DELTA.x) / DELTA.half) ** 2));
/** How far inland a place is, and below 0 how far out on the lake. */
export const inland = (x: number, z: number): number => shore(x) - z;
/** The bed of the stream: where it runs, for each place inland. */
export const stream = (z: number): number => DELTA.x - 120 + 260 * Math.sin(z / 900) + 70 * Math.sin(z / 260);
/** Between two mountains on the far side the valley is open, and the sun goes down there. */
const gap = (x: number, z: number): number => 1 - 0.88 * Math.exp(-(((Math.atan2(x, Math.max(z, 1)) + 0.35) / 0.2) ** 2)) * smooth(4000, 12000, z);
export function land(x: number, z: number): number {
  const X = x + 30000, Z = z + 30000, d = inland(x, z), bumps = (fbm(X / 340, Z / 340, 3, 5) - 0.5) * 70 + (fbm(X / 80, Z / 80, 2, 9) - 0.5) * 12, side = smooth(9000, 26000, Math.abs(x)), peak = 0.35 + 1.2 * fbm(X / 3800, Z / 3800, 4, 21);
  if (d < 0) { const o = -d, far = Math.max(smooth(13000, 30000, z), side * smooth(300, 6000, o) * 0.8); return Math.max(-900, -4 - 0.11 * o - 260 * smooth(600, 3200, o)) * (1 - smooth(0, 0.06, far)) + bumps * 0.2 * smooth(0, 200, o) * (1 - far) + far ** 1.3 * 9000 * peak * gap(x, z); }
  const bed = Math.abs(x - stream(z)), wide = lerp(150, 90, smooth(0, 1500, d)), cut = smooth(wide * 2.4, wide * 0.5, bed) * smooth(4200, 3000, d);
  const wall = smooth(3400, 17000, d) ** 1.3 * 11500 * peak + smooth(3600, 9000, d) * (fbm(X / 800, Z / 800, 3, 23) - 0.5) * 1700, bank = 22 * smooth(0, 120, d) + 230 * smooth(60, 3000, d) + bumps * smooth(20, 420, d) + wall - 3;
  return lerp(bank, Math.min(bank, -7 + 0.02 * d * smooth(300, 1500, d)), cut);
}

export type Stem = 'calamite' | 'cordaite' | 'treefern' | 'needles';
/** Something with a stem that it can perch on. `soft` is half the width of the leaves, from `low` up. */
export interface Plant { i: number; x: number; z: number; foot: number; tall: number; yaw: number; kind: Stem; /** Half the width of the stem. */ r: number; soft: number; low: number }
/** Close growth along the shore, in which the giant finds no room for its wings. */
export interface Thicket { x: number; z: number; r: number; tall: number; foot: number }
export const THICKETS: Thicket[] = [[-3100, 420, 330], [-1750, 300, 420], [-350, 360, 380], [650, 300, 300], [2650, 320, 380], [3650, 340, 360]].map(([x, d, r]) => ({ x, z: shore(x) - d, r, tall: 300, foot: Math.max(0, land(x, shore(x) - d)) }));
/** The bounds of the air it can fly in. */ export const AIR = { side: 4300, deep: 1900, out: 2700, top: 1050 };
export const PLANTS: Plant[] = (() => {
  const r = rng(300), all: Plant[] = [], put = (kind: Stem, x: number, z: number, tall: number, gap: number): boolean => {
    if (inland(x, z) < 40 || Math.abs(x - stream(z)) < 190 || all.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) return false; const w = { calamite: [0.014, 0.1, 0.25], cordaite: [0.017, 0.16, 0.52], treefern: [0.03, 0.34, 0.74], needles: [0.012, 0.16, 0.2] }[kind];
    all.push({ i: all.length, x, z, foot: land(x, z) - 3, tall, yaw: r() * 6.283, kind, r: tall * w[0], soft: tall * w[1], low: tall * w[2] }); return true;
  };
  // Thickets of needle shrubs and young horsetail trees, the landmarks of the shore; then tall trees, loosely along the water and denser behind.
  for (const t of THICKETS) for (let n = 0, i = 0; i < 400 && n < 15; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * t.r; if (put(r() < 0.6 ? 'needles' : 'calamite', t.x + Math.sin(a) * d, t.z + Math.cos(a) * d, 250 + 190 * r(), 88)) n++; }
  for (let i = 0; i < 4000 && all.length < 210; i++) { const x = lerp(-AIR.side - 700, AIR.side + 700, r()), d = 120 + r() ** 1.2 * (AIR.deep + 900), z = shore(x) - d; if (THICKETS.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 130)) continue; const k = r(); put(k < 0.48 ? 'cordaite' : k < 0.78 ? 'treefern' : 'calamite', x, z, k < 0.48 ? 1000 + 700 * r() : k < 0.78 ? 480 + 330 * r() : 520 + 380 * r(), 330 + 150 * r()); }
  return all;
})();
const CELL = 500, grid = new Map<string, Plant[]>(); for (const t of PLANTS) { const k = `${Math.floor(t.x / CELL)} ${Math.floor(t.z / CELL)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(t); }
/** The plants near a place, without going through all of them. */
export function* around(x: number, z: number, r: number): Generator<Plant> { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const t of grid.get(`${i} ${j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) <= r) yield t; }
/** How close the growth is here, 0 to 1. */
export function growth(p: { x: number; y: number; z: number }): number { let c = 0; for (const t of THICKETS) c = Math.max(c, smooth(t.r * 1.15, t.r * 0.8, Math.hypot(t.x - p.x, t.z - p.z)) * smooth(t.tall * 1.1, t.tall * 0.8, p.y - t.foot)); return c; }
/** What lies under a place: the ground, or the surface of the lake. */
export const under = (x: number, z: number): number => (inland(x, z) < 0 ? 0 : Math.max(0, land(x, z)));
/** Keeps somebody inside the air that can be played. Says whether it was out. */
export function within(o: { x: number; z: number }): boolean { const x = clamp(o.x, -AIR.side, AIR.side), s = shore(x), z = clamp(o.z, s - AIR.deep, s + AIR.out), out = x !== o.x || z !== o.z; o.x = x; o.z = z; return out; }
