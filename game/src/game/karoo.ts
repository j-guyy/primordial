import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { girth, type Tree } from './rift.ts';

/**
 * The lie of the land at Nooitgedacht in South Africa, in cm: a river that has shrunk to a few winding threads of water, with a strip of trees along it, and on both sides a bare red plain.
 * Dry gullies run from the plain down to the river. The river runs along z. No graphics here.
 */
export const REACH = 4600, WIDE = 3300;
/** How high the water stands: a full river, the last low water, and the wide, shallow river that came after. */
export const FULL = 26, LOW = -34, AFTER = -6;
/** The middle of the river at this place along it, and half its width. */
export const middle = (z: number): number => 430 * Math.sin(z / 1480 + 0.6) + 120 * Math.sin(z / 560 + 1), half = (z: number): number => 360 + 60 * Math.sin(z / 690 + 0.4) + 26 * Math.sin(z / 210);
/** How far from the edge of the river, above 0 on land. */
export const inland = (x: number, z: number): number => Math.abs(x - middle(z)) - half(z);

/** A dry gully: where it starts on the plain, where it meets the river, and how it winds. */
export interface Gully { side: 1 | -1; z: number; far: number; to: number; bend: number; wide: number; deep: number }
export const GULLIES: Gully[] = [{ side: 1, z: -2500, far: 1900, to: -2050, bend: 150, wide: 105, deep: 98 }, { side: 1, z: 420, far: 2200, to: 40, bend: -190, wide: 120, deep: 108 }, { side: 1, z: 2900, far: 1800, to: 2450, bend: 160, wide: 100, deep: 96 }, { side: -1, z: -1500, far: 2100, to: -1150, bend: -170, wide: 112, deep: 102 }, { side: -1, z: 1300, far: 2000, to: 1050, bend: 180, wide: 108, deep: 100 }, { side: -1, z: 3500, far: 1500, to: 3350, bend: 100, wide: 95, deep: 90 }];
/** The middle line of a gully, from the river at 0 to its head at 1. */
export const along = (g: Gully, t: number): { x: number; z: number } => { const z = lerp(g.to, g.z, t) + g.bend * Math.sin(Math.PI * t) + 46 * Math.sin(t * 11 + g.z) * Math.sin(Math.PI * t); return { x: middle(z) + g.side * (half(z) - 60 + (g.far + 60) * t), z }; };
const LINES = GULLIES.map((g) => Array.from({ length: 41 }, (_, i) => ({ ...along(g, i / 40), t: i / 40 })));
function cut(x: number, z: number): number {
  let most = 0; GULLIES.forEach((g, n) => { const L = LINES[n]; if (g.side * (x - middle(z)) < 0) return; let best = 1e9, at = 0; for (let i = 0; i < 40; i++) { const a = L[i], b = L[i + 1], u = b.x - a.x, v = b.z - a.z; if (Math.abs(a.x - x) > 260 && Math.abs(b.x - x) > 260) continue; const t = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v)), d = Math.hypot(x - a.x - u * t, z - a.z - v * t); if (d < best) { best = d; at = (i + t) / 40; } } const w = g.wide * lerp(1.15, 0.7, at); if (best < w) most = Math.max(most, g.deep * smooth(1, 0.72, at) * smooth(w, w * 0.5, best)); }); return most;
}
const STEP = 24, COLS = Math.ceil((2 * 4200) / STEP) + 2, ROWS = Math.ceil((2 * 4700) / STEP) + 2, CUTS = (() => { const a = new Float32Array(COLS * ROWS); for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) a[j * COLS + i] = cut(i * STEP - 4200, j * STEP - 4700); return a; })();
/** How deep in a gully a place lies, in cm below the plain: 0 outside. */
export function sunken(x: number, z: number): number { const u = (x + 4200) / STEP, v = (z + 4700) / STEP, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > COLS - 2 || j > ROWS - 2) return 0; const a = u - i, b = v - j, k = j * COLS + i; return lerp(lerp(CUTS[k], CUTS[k + 1], a), lerp(CUTS[k + COLS], CUTS[k + COLS + 1], a), b); }
export const PLAINLY = 74;
/** The deepest hollow in the bed: here the last water stands when everything else is dry. */ export const LAST = { x: 93, z: 2910 };
export type Bed = (x: number, z: number) => number;
export const karoo: Bed = (x, z) => {
  const X = x + 9000, Z = z + 9000, off = inland(x, z), bank = smooth(-90, 60, off + (fbm(X / 230, Z / 230, 2, 5) - 0.5) * 90), m = x - middle(z);
  // The bed: bars of sand, and two threads of deeper water that wind between them.
  const thread = (k: number, w: number) => Math.exp(-(((m - k * half(z) * Math.sin(z / 330 + k * 3)) / w) ** 2)), bar = -24 + 9 * Math.sin(z / 260 + m / 130) + (fbm(X / 170, Z / 170, 2, 9) - 0.5) * 22 - 44 * thread(0.52, 90) - 30 * thread(-0.4, 62);
  const plain = PLAINLY + 16 * Math.exp(-(((off - 130) / 120) ** 2)) + (fbm(X / 620, Z / 620, 3, 21) - 0.5) * 54 * smooth(150, 700, off) + 60 * smooth(1200, 3400, off) * (fbm(X / 1500, Z / 1500, 2, 33) - 0.25);
  let h = lerp(bar, plain, bank); if (off > -70 && off < 2500) h = lerp(h, Math.max(h - sunken(x, z), -20), smooth(-70, 30, off));
  const u = x - LAST.x, v = z - LAST.z; if (u * u + v * v < 90000) h -= 20 * Math.exp(-(u * u + v * v) / 17000);
  return h + (fbm(X / 58, Z / 58, 2, 31) - 0.5) * 4 + 900 * smooth(6500, 15000, Math.hypot(x * 1.25, z)) * (0.3 + 0.7 * fbm(X / 2600, Z / 2600, 3, 41));
};

/** Plants high enough to hide behind: where, how wide, and how tall they stand. Green ones stand by the river, dry ones on the plain. */
export interface Stand { x: number; z: number; r: number; tall: number; kind: 'horsetail' | 'scrub' | 'dry' }
/** A large trunk that lies on the east bank. One was found in the rock here. */ export const TRUNK = { x: middle(-420) + half(-420) + 330, z: -420, yaw: 0.9, L: 820, r: 42 };
/** An open place among the trees, where a small one begins its life. */ export const GLADE = { x: middle(-700) - half(-700) - 410, z: -900, r: 300 };
const clear = (x: number, z: number, r: number) => Math.hypot(x - GLADE.x, z - GLADE.z) > r + GLADE.r && sunken(x, z) < 12 && Math.hypot(x - TRUNK.x, z - TRUNK.z) > r + 420;
export const STANDS: Stand[] = (() => {
  const r = rng(2521), all: Stand[] = [], put = (x: number, z: number, size: number, gap: number, tall: number, kind: Stand['kind']) => { if (clear(x, z, size) && all.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + size + gap)) all.push({ x, z, r: size, tall, kind }); };
  for (let i = 0; i < 900 && all.length < 46; i++) { const z = (r() - 0.5) * 8600, s = r() < 0.5 ? -1 : 1; put(middle(z) + s * (half(z) + 10 + r() * 90), z, 70 + r() * 60, 130, 170 + r() * 110, 'horsetail'); }
  for (let i = 0; i < 900 && all.length < 86; i++) { const z = (r() - 0.5) * 8600, s = r() < 0.5 ? -1 : 1; put(middle(z) + s * (half(z) + 260 + r() * 640), z, 75 + r() * 65, 120, 110 + r() * 70, 'scrub'); }
  for (let i = 0; i < 900 && all.length < 112; i++) { const z = (r() - 0.5) * 8600, s = r() < 0.5 ? -1 : 1; put(middle(z) + s * (half(z) + 1000 + r() * 1900), z, 80 + r() * 50, 330, 105 + r() * 50, 'dry'); } return all;
})();
/** The trees of the river strip, most of them Glossopteris. They climb no one, but nobody walks through them. */
export const TREES: Tree[] = (() => {
  const r = rng(2522), all: Tree[] = []; for (let i = 0; i < 3000 && all.length < 190; i++) { const wide = i % 5 === 4, z = (r() - 0.5) * (wide ? 15000 : 9600), s = r() < 0.5 ? -1 : 1, off = 70 + r() ** 1.5 * (wide ? 900 : 760), x = middle(z) + s * (half(z) + off); if (!clear(x, z, 0) || STANDS.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 40) || all.some((t) => Math.hypot(t.x - x, t.z - z) < 150)) continue; const young = r() < 0.3; all.push({ i: all.length, x, z, foot: karoo(x, z) - 6, tall: young ? 260 + r() * 260 : 760 + r() * 640, ax: (r() - 0.5) * 0.12, az: (r() - 0.5) * 0.12, yaw: r() * 6.28, kind: young ? 'young' : i % 23 === 7 ? 'conifer' : 'glossopteris' }); } return all;
})();
const CELL = 400, grid = new Map<string, Tree[]>(); for (const t of TREES) { const k = `${Math.floor(t.x / CELL)} ${Math.floor(t.z / CELL)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(t); }
/** Pushes somebody of this half width out of any stem and off the fallen trunk. */
export function solid(o: { x: number; z: number }, half_: number): void {
  for (let i = Math.floor((o.x - 120) / CELL); i <= Math.floor((o.x + 120) / CELL); i++) for (let j = Math.floor((o.z - 120) / CELL); j <= Math.floor((o.z + 120) / CELL); j++) for (const t of grid.get(`${i} ${j}`) ?? []) { if ((t.fall ?? 0) > 0.6) continue; const d = Math.hypot(o.x - t.x, o.z - t.z), room = half_ + t.tall * girth(0.03); if (d < room && d > 0.1) { o.x = t.x + ((o.x - t.x) / d) * room; o.z = t.z + ((o.z - t.z) / d) * room; } }
  const s = Math.sin(TRUNK.yaw), c = Math.cos(TRUNK.yaw), a = clamp((o.x - TRUNK.x) * s + (o.z - TRUNK.z) * c, -TRUNK.L / 2, TRUNK.L / 2), x = TRUNK.x + s * a, z = TRUNK.z + c * a, d = Math.hypot(o.x - x, o.z - z), room = half_ + TRUNK.r; if (d < room && d > 0.1) { o.x = x + ((o.x - x) / d) * room; o.z = z + ((o.z - z) / d) * room; }
}
/** The plants that hide somebody here. `tall` is how high it carries its back: lying down, a large one fits behind a low stand. */
export const cover = (x: number, z: number, tall: number): Stand | null => STANDS.find((c) => c.tall > tall * 1.15 && Math.hypot(c.x - x, c.z - z) < c.r) ?? null;
/** Out of sight, behind plants or down in a gully. */
export const hides = (x: number, z: number, tall: number): boolean => sunken(x, z) > tall * 0.8 || !!cover(x, z, tall);
export const bounded = (o: { x: number; z: number }): void => { o.z = clamp(o.z, -REACH + 250, REACH - 250); const m = middle(o.z); o.x = clamp(o.x, m - WIDE, m + WIDE); };
/** Which way the wind blows at this moment, in radians: it swings slowly, so that no side stays the right one. */
export const windward = (t: number): number => 0.7 + 0.9 * Math.sin(t / 41) + 0.35 * Math.sin(t / 17 + 2);
/** How well somebody at `a` smells somebody at `b`: 1 straight down the wind and close by, 0 when the wind blows the other way. */
export function smells(a: { x: number; z: number }, b: { x: number; z: number }, wind: number, far = 1100): number { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > far || d < 1) return d < 1 ? 1 : 0; const c = (dx * Math.sin(wind) + dz * Math.cos(wind)) / d; return smooth(0.35, 0.85, c) * (1 - 0.7 * smooth(0, far, d)) + 0.6 * smooth(160, 40, d); }
