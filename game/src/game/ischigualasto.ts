import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land at Ischigualasto in Argentina, in cm: one open plain, nearly half a kilometre across. A river runs along its eastern side and never fails. Out on the plain lie
 * shallow pans, joined by channels that only carry water after rain, and the only shrubs grow along those. Everywhere else one sees for hundreds of metres. No graphics here.
 */
export const REACH = 24000;
export interface Spot { x: number; z: number }
/** A hollow that holds water after rain: its middle, how wide it is, and how high its deepest place lies. */
export interface Pan extends Spot { r: number; low: number }
/** How high the water of a full pan stands. Everything outside the pans and the river lies higher, by `DRY` at least. */ export const BRIM = 6, DRY = 18;
export const PANS: Pan[] = [[-3000, 2000, 1300], [6500, 7500, 1100], [-12500, 6500, 1500], [-9000, -6000, 1200], [3000, -5500, 1500], [11500, -2500, 1000], [-3500, 14500, 1300], [-2500, -15500, 1400], [9500, -13500, 1300]].map(([x, z, r]) => ({ x, z, r, low: -42 }));
/** The river: where its middle is at this place along it, half its width, and how high it stands. */
export const river = (z: number): number => 18600 + 900 * Math.sin(z / 5200) + 350 * Math.sin(z / 1900 + 1), HALF = 800, FLOW = -12;
/** How far a place is from the edge of the river, above 0 on land. */ export const ashore = (x: number, z: number): number => river(z) - HALF - x;
/** Which pans the channels join. -1 is the river. */
const JOIN: [number, number, number][] = [[2, 0, 700], [0, 4, -800], [3, 4, 900], [4, 5, 600], [5, -1, 300], [6, 1, -900], [1, -1, 700], [7, 8, 1000], [8, -1, -500], [2, 3, -900]];
export const CHANNELS: Spot[][] = JOIN.map(([a, b, bend], k) => {
  const p = PANS[a], q = b < 0 ? { x: river(p.z + 1400) - HALF + 100, z: p.z + 1400 } : PANS[b], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
  return Array.from({ length: 31 }, (_, i) => { const t = i / 30, o = bend * Math.sin(Math.PI * t) + 210 * Math.sin(t * l / 560 + k * 2) * Math.sin(Math.PI * t); return { x: lerp(p.x, q.x, t) + (dz / l) * o, z: lerp(p.z, q.z, t) - (dx / l) * o }; });
});
/** How far every place is from the nearest channel, worked out once; `FAR` where that is farther. */
const CELL = 60, SIDE = Math.ceil((2 * REACH) / CELL) + 2, FAR = 700, ways = (() => {
  const a = new Float32Array(SIDE * SIDE).fill(FAR), at = (v: number) => clamp(Math.floor((v + REACH) / CELL), 0, SIDE - 1);
  for (const line of CHANNELS) for (let n = 1; n < line.length; n++) { const p = line[n - 1], q = line[n], u = q.x - p.x, v = q.z - p.z, l = u * u + v * v;
    for (let j = at(Math.min(p.z, q.z) - FAR); j <= at(Math.max(p.z, q.z) + FAR); j++) for (let i = at(Math.min(p.x, q.x) - FAR); i <= at(Math.max(p.x, q.x) + FAR); i++) { const x = i * CELL - REACH - p.x, z = j * CELL - REACH - p.z, t = clamp((x * u + z * v) / l), d = Math.hypot(x - u * t, z - v * t), k = j * SIDE + i; if (d < a[k]) a[k] = d; } }
  return a;
})();
export function channel(x: number, z: number): number {
  const u = (x + REACH) / CELL, v = (z + REACH) / CELL, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > SIDE - 2 || j > SIDE - 2) return FAR;
  const a = u - i, b = v - j, k = j * SIDE + i; return lerp(lerp(ways[k], ways[k + 1], a), lerp(ways[k + SIDE], ways[k + SIDE + 1], a), b);
}
/** The pan that a place lies in or is nearest to, and how far out from its middle it is: 1 at the rim. */
export function nearest(x: number, z: number): { n: number; out: number } { let n = 0, best = 1e9; for (let i = 0; i < PANS.length; i++) { const p = PANS[i], d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < best) { best = d; n = i; } } return { n, out: (best + PANS[n].r) / PANS[n].r }; }

export type Bed = (x: number, z: number) => number;
export const plain: Bed = (x, z) => {
  const X = x + 90000, Z = z + 90000, d = Math.hypot(x, z), small = (fbm(X / 90, Z / 90, 2, 31) - 0.5) * 5;
  let h = 58 + 250 * smooth(0.32, 0.85, fbm(X / 7200, Z / 7200, 2, 21)) + 42 * (fbm(X / 900, Z / 900, 2, 5) - 0.5), off = Math.abs(x - river(z)) - HALF;
  const c = channel(x, z); if (c < 420) h = lerp(h, Math.max(DRY + 4, h * 0.45), smooth(420, 60, c));
  for (const p of PANS) { const q = Math.hypot(x - p.x, z - p.z) / p.r; if (q < 1.9) h = lerp(lerp(p.low, 34, Math.min(1.3, q * q)), h, smooth(1, 1.9, q)); }
  if (off < 1400) h = lerp(lerp(-95, 52, smooth(-420, 130, off)), h, smooth(200, 1400, off));
  // Far out the floor of the valley rises to low hills, which nobody here ever reaches.
  return h + small + 5200 * smooth(27000, 42000, d) * (0.25 + 0.75 * fbm(X / 6500, Z / 6500, 3, 41));
};

/** Shrubs that stand close enough to hide a small animal, all of them along channels: where, how wide, how tall. */
export interface Stand extends Spot { r: number; tall: number }
export const STANDS: Stand[] = (() => {
  const r = rng(2301), all: Stand[] = []; for (const line of CHANNELS) for (let n = 1; n < line.length - 1; n++) for (const s of [1, -1]) { if (r() < 0.42) continue; const p = line[n], q = line[n + 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, o = s * (110 + 150 * r()), x = p.x + ((q.z - p.z) / l) * o, z = p.z - ((q.x - p.x) / l) * o, size = 90 + 90 * r(), at = nearest(x, z); if (at.out < 1.02 || ashore(x, z) < 120 || all.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + size)) continue; all.push({ x, z, r: size, tall: 75 + 65 * r() }); } return all;
})();
/** What hides somebody whose back is `tall` above the ground. */
export const cover = (x: number, z: number, tall: number): Stand | null => STANDS.find((c) => c.tall > tall * 1.1 && Math.abs(c.x - x) < c.r && Math.hypot(c.x - x, c.z - z) < c.r) ?? null;
/** Keeps somebody on this side of the river and on the plain. */
export function bounded(o: Spot): void { const d = Math.hypot(o.x, o.z); if (d > REACH - 400) { o.x *= (REACH - 400) / d; o.z *= (REACH - 400) / d; } o.x = Math.min(o.x, river(o.z) - HALF + 190); }
/** Which way the wind blows now, in radians. It swings slowly, so that no side stays the right one. */
export const windward = (t: number): number => 2.2 + 0.9 * Math.sin(t / 53) + 0.35 * Math.sin(t / 21 + 2);
/** How well somebody at `a` smells what is at `b`: 1 straight down the wind and close by, and only very close by from any other side. */
export function smells(a: Spot, b: Spot, wind: number, far: number): number { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > far) return 0; if (d < 1) return 1; const c = (dx * Math.sin(wind) + dz * Math.cos(wind)) / d; return Math.max(smooth(0.3, 0.85, c) * (1 - 0.75 * d / far), smooth(far * 0.2, far * 0.05, d)); }
