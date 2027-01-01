import { clamp, lerp, rng } from '../core/noise.ts';
import { around, inland, LAND, rift, shore, thick } from './rift.ts';

/** The fallen trunks by the lake and in it: where they lie, and what they are to whoever meets one. Logs of conifers are common in these rocks. No graphics here. */
export interface Trunk { x: number; y: number; z: number; /** Its length. */ size: number; yaw: number; /** How far its far end points up, in radians. */ pitch: number; seed: 1 | 2 }
/** The line along the middle of a trunk of length 1 and half its width there, as `log` in world/greenland.ts draws them. */
const bow = (t: number, seed: number) => 0.03 * Math.sin(t * 3.4 + seed + 20), lift = (t: number) => 0.018 + 0.014 * t, width = (t: number) => 0.044 * (1 - 0.45 * t) * (1 + 0.5 * Math.exp(-t * 13));
/** It lies along the slope under it, half sunk. */
const laid = (x: number, z: number, size: number, yaw: number, seed: 1 | 2): Trunk => { const s = (Math.sin(yaw) * size) / 2, c = (Math.cos(yaw) * size) / 2, a = rift(x - s * 0.8, z - c * 0.8), b = rift(x + s * 0.8, z + c * 0.8); return { x, z, size, yaw, seed, pitch: Math.atan2(b - a, size * 0.8), y: Math.min((a + b) / 2, rift(x, z)) - size * 0.012 }; };
/** The old log on the beach: its refuge on the last morning. */ export const LOG = (() => { const x = 1450; return { x, z: shore(x) - 62, yaw: 1.35, long: 210, r: 46 }; })();
export const BEDS = [-3300, -1900, -350, 900, 2250, 5700].map((x, i) => { let o = 60; while (rift(x, shore(x) + o) > -70 - (i % 2) * 25) o += 10; return { x, z: shore(x) + o, r: 130 }; });
export const TRUNKS: Trunk[] = (() => {
  const r = rng(733), all: Trunk[] = [], free = (x: number, z: number, size: number) => !BEDS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + size * 0.6) && Math.hypot(LOG.x - x, LOG.z - z) > 500 + size / 2 && !(x > -1100 && x < 100 && inland(x, z) > -900 && inland(x, z) < 400) && /* the strip along the water, where Thadeosaurus runs, stays open */ !(x > -2900 && x < 3500 && inland(x, z) > -160 - size * 0.4 && inland(x, z) < 170 + size * 0.4);
  const put = (n: number, size: () => number, at: (x: number) => number) => { for (let i = 0, k = 0; k < n && i < n * 20; i++) { const x = lerp(LAND.west, LAND.east, r()), L = size(), z = at(x), yaw = r() * Math.PI * 2; const s = Math.sin(yaw) * L, c = Math.cos(yaw) * L; if (!free(x, z, L) || [-0.5, -0.38, -0.25, -0.12, 0, 0.12, 0.25, 0.38, 0.5].some((q) => [...around(x + s * q, z + c * q, 90)].some((t) => Math.hypot(t.x - x - s * q, t.z - z - c * q) < thick(t, 20) + L * 0.05 + 14)) || all.some((o) => Math.hypot(o.x - x, o.z - z) < (o.size + L) * 0.4)) continue; all.push(laid(x, z, L, yaw, (k % 2 + 1) as 1 | 2)); k++; } };
  put(12, () => 240 + 620 * r() ** 1.5, (x) => shore(x) + 30 - 50 * r()); put(34, () => 240 + 620 * r() ** 1.5, (x) => shore(x) - 60 - 2900 * r() ** 1.3); put(64, () => 260 + 700 * r() ** 1.4, (x) => shore(x) + 140 + 2600 * r() ** 1.4); return all;
})();
/** Boulders on the lake floor: half as wide as `size` says and a quarter more, and a little flatter. None lies on a bed of pebbles. */
export const BOULDERS: { x: number; y: number; z: number; size: number; yaw: number }[] = (() => { const r = rng(739), all: { x: number; y: number; z: number; size: number; yaw: number }[] = []; for (let i = 0; i < 900 && all.length < 240; i++) { const x = lerp(LAND.west, LAND.east, r()), z = shore(x) + 90 + 3200 * r() ** 1.5, size = 10 + 70 * r() ** 2.4; if (BEDS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 20 + size * 2)) continue; all.push({ x, z, y: rift(x, z) - size * 0.3, size, yaw: r() * Math.PI * 2 }); } /* none where the runner's ending is filmed */ return all.filter((b) => b.x < 480 || b.x > 940 || b.z > shore(b.x) + 700); })();
const inStone = (b: { x: number; y: number; z: number; size: number }, x: number, y: number, z: number, room: number) => Math.hypot((x - b.x) / (b.size * 1.15 + room), (y - b.y) / (b.size * 0.72 + room), (z - b.z) / (b.size * 1.15 + room));
const CELL = 600, grid = new Map<string, Trunk[]>(); for (const t of TRUNKS) for (let i = Math.floor((t.x - t.size / 2 - 80) / CELL); i <= Math.floor((t.x + t.size / 2 + 80) / CELL); i++) for (let j = Math.floor((t.z - t.size / 2 - 80) / CELL); j <= Math.floor((t.z + t.size / 2 + 80) / CELL); j++) { const k = `${i},${j}`; grid.set(k, [...(grid.get(k) ?? []), t]); }
const close = (x: number, z: number): Trunk[] => grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
/** The nearest place on the line through a trunk, and how thick it is there. */
function line(t: Trunk, x: number, z: number): { x: number; y: number; z: number; w: number; along: number } {
  const s = Math.sin(t.yaw), c = Math.cos(t.yaw), cp = Math.cos(t.pitch), dx = x - t.x, dz = z - t.z, along = (dx * s + dz * c) / (t.size * cp) + 0.5, u = clamp(along), b = bow(u, t.seed) * t.size, d = (u - 0.5) * t.size;
  return { x: t.x + s * d * cp + c * b, z: t.z + c * d * cp - s * b, y: t.y + lift(u) * t.size + Math.sin(t.pitch) * d, w: width(u) * t.size, along };
}
/** Whether a place is inside a trunk or a boulder, with so much room round it. */
export const inTrunk = (x: number, y: number, z: number, room = 0): boolean => close(x, z).some((t) => { const p = line(t, x, z); return p.along > -0.04 && p.along < 1.04 && Math.hypot(x - p.x, y - p.y, z - p.z) < p.w + room; }) || BOULDERS.some((b) => Math.abs(b.x - x) < 160 && inStone(b, x, y, z, room) < 1);
/** Keeps a swimmer out of the trunks and boulders without a bounce. */
export function roundTrunks(o: { x: number; y: number; z: number }, room: number): void { for (const b of BOULDERS) { if (Math.abs(b.x - o.x) > 160) continue; const k = inStone(b, o.x, o.y, o.z, room); if (k < 1 && k > 0.01) { o.x = b.x + (o.x - b.x) / k; o.y = b.y + (o.y - b.y) / k; o.z = b.z + (o.z - b.z) / k; } } for (const t of close(o.x, o.z)) { const p = line(t, o.x, o.z); if (p.along < -0.04 || p.along > 1.04) continue; const dx = o.x - p.x, dy = o.y - p.y, dz = o.z - p.z, d = Math.hypot(dx, dy, dz), R = p.w + room; if (d >= R) continue; if (d < 0.01) { o.y = p.y + R; continue; } o.x = p.x + (dx / d) * R; o.y = p.y + (dy / d) * R; o.z = p.z + (dz / d) * R; } }
/** The ground for whoever walks, with the trunks that lie on it: they are climbed over. */
export function footing(x: number, z: number): number {
  let h = rift(x, z); for (const t of close(x, z)) { const p = line(t, x, z); if (p.along < -0.02 || p.along > 1.02) continue; const q = Math.hypot(x - p.x, z - p.z) / p.w; if (q < 1.5) h = Math.max(h, q < 0.9 ? p.y + p.w * Math.sqrt(1 - q * q) : lerp(p.y + p.w * 0.436, h, (q - 0.9) / 0.6)); } return h;
}
