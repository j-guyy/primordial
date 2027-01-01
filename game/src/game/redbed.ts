import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land at the last pool, in cm: a river channel in the red beds of Texas that dries out over one season. It runs along z, and its bed is uneven, so
 * that the same sinking water first joins everything, then leaves separate pools, and at last only one. No graphics here.
 */
export const REACH = 3200;
/** How high the water stands in each month: all channels joined, pools cut off from each other, one pool left, and the flood that ends it. */
export const JOINED = 58, PARTED = 2, LAST = -78, FLOODED = 78;
export interface Pool { id: 'north' | 'last' | 'south' | 'side'; x: number; z: number; r: number; long: number; low: number }
export const POOLS: Pool[] = [{ id: 'last', x: 60, z: 120, r: 640, long: 1.25, low: -176 }, { id: 'north', x: -60, z: -1560, r: 430, long: 1.35, low: -68 }, { id: 'south', x: 40, z: 1800, r: 460, long: 1.3, low: -72 }, { id: 'side', x: -1500, z: 420, r: 250, long: 1.1, low: 12 }];
/** The middle of the channel at this place along it, and half its width. */
export const middle = (z: number): number => 210 * Math.sin(z / 760 + 0.4) + 70 * Math.sin(z / 290), half = (z: number): number => 900 + 130 * Math.sin(z / 610 + 1.3) + 60 * Math.sin(z / 230);
/** How far a place is from the middle of a pool: 0 there, 1 at its rim. */
export const within = (p: Pool, x: number, z: number): number => { const a = Math.atan2(x - p.x, z - p.z); return Math.hypot(x - p.x, (z - p.z) / p.long) / p.r * (1 + 0.1 * Math.sin(a * 3 + p.z) + 0.05 * Math.sin(a * 5 + p.x)); };
/** The plain on both sides, where the plants stand. */ export const PLAINLY = 96;
export type Bed = (x: number, z: number) => number;
export const redbed: Bed = (x, z) => {
  const X = x + 9000, Z = z + 9000, off = Math.abs(x - middle(z)), w = half(z), bank = smooth(w - 250, w + 30, off + (fbm(X / 260, Z / 260, 2, 5) - 0.5) * 150);
  // The bed of the channel: bars of silt between the pools, with low gullies through them.
  const bar = 17 + 9 * Math.sin(z / 330) + (fbm(X / 190, Z / 190, 2, 9) - 0.5) * 24 - 9 * Math.exp(-(((x - middle(z) - 180 * Math.sin(z / 410)) / 90) ** 2)); let h = lerp(bar, PLAINLY + 20 * smooth(w, w + 1700, off) + (fbm(X / 420, Z / 420, 2, 21) - 0.5) * 20, bank) + 7 * Math.exp(-(((off - w - 60) / 70) ** 2));
  for (const p of POOLS) { const d = within(p, x, z); if (d < 1.25) h = lerp(h, Math.min(h, p.low), (1 - smooth(0.22, 1.12, d)) ** 0.85); }
  // A stream from the side pool: shallow water where the young river sharks grow up.
  { const e = middle(z) - w + 260, t = clamp((x + 1500) / (e + 1500)), d = Math.abs(z - 420 - 70 * Math.sin(x / 210) * Math.sin(Math.PI * t)); if (x > -1560 && x < e + 40 && d < 190) h = lerp(h, Math.min(h, 22), 1 - smooth(60, 185, d)); }
  return h + (fbm(X / 64, Z / 64, 2, 31) - 0.5) * 4.5 + 420 * smooth(4200, 7600, Math.hypot(x * 1.1, z)) * (0.35 + 0.65 * fbm(X / 900, Z / 900, 2, 41));
};

/** A clump of plants high enough to hide under: where, how wide, and how tall it stands. */
export interface Clump { x: number; z: number; r: number; tall: number }
/** Where the smallest ones grow up: a thicket on the west bank, a few steps from the water. */
export const THICKET = { x: -1330, z: -760, r: 520 };
const dry = (x: number, z: number) => !(x < 0 && Math.abs(z - 420) < 330 && x > -1700) && Math.abs(x - middle(z)) > half(z) + 30 && within(POOLS[3], x, z) > 1.15;
export const CLUMPS: Clump[] = (() => {
  const r = rng(283), all: Clump[] = [], put = (x: number, z: number, size: number, gap: number, tall: number) => { if (dry(x, z) && all.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + size + gap)) all.push({ x, z, r: size, tall }); };
  for (let i = 0; i < 420 && all.length < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * THICKET.r; put(THICKET.x + Math.sin(a) * d, THICKET.z + Math.cos(a) * d, 26 + r() * 22, 34, 44 + r() * 26); } // low fronds for the small
  for (let i = 0; i < 900 && all.length < 92; i++) { const z = (r() - 0.5) * 5600, side = r() < 0.5 ? -1 : 1, x = middle(z) + side * (half(z) + 120 + r() ** 1.5 * 1500); if (Math.hypot(x - THICKET.x, z - THICKET.z) > THICKET.r + 160) put(x, z, 85 + r() * 70, 120, 120 + r() * 90); } // and larger stands along both banks
  return all;
})();
/** The clump that a place lies under. `L` is the length of whoever wants to hide there: a large animal needs a large one. */
export const cover = (x: number, z: number, L: number): Clump | null => CLUMPS.find((c) => c.tall > L * 0.34 && Math.hypot(c.x - x, c.z - z) < c.r - Math.min(12, L * 0.1)) ?? null;
/** The nearest place where the water is this deep, looking outwards from somewhere: along the shore, if it has to be just so. */
export function shallows(bed: Bed, level: number, at: { x: number; z: number }, deep: number, give = 6): { x: number; z: number } | null {
  for (let d = 0; d < 1500; d += 30) for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d, D = level - bed(x, z); if (Math.abs(D - deep) < give) return { x, z }; if (!d) break; } return null;
}
export const bounded = (o: { x: number; z: number }, far = REACH): void => { o.z = clamp(o.z, -far + 250, far - 250); const m = middle(o.z); o.x = clamp(o.x, m - 2500, m + 2500); };
