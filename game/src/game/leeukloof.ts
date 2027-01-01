import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { girth, type Tree } from './rift.ts';

/**
 * The lie of the land at Leeukloof in South Africa, in cm: the low bank beside a large, winding river, which falls away on its other side to a flat with a shrinking lake. Everybody digs
 * in the bank, above the line that the floods reach. The river runs along z, on the side of low x. No graphics here.
 */
export const REACH = 2300;
/** How high the water stands in the lake and the river, and the line that the floods of most years reach. */
export const LOW = -14, FLOOD = 52;
/** The edge of the river at this place along it. */ export const shore = (z: number): number => -1380 + 170 * Math.sin(z / 900 + 0.5) + 60 * Math.sin(z / 330);
/** What is left of the lake. */ export const LAKE = { x: 1500, z: 380, r: 560 };
/** A shallow hollow under a tree, as deep as a soup plate. */ export const HOLLOW = { x: -440, z: 270, r: 25, deep: 6.5 };
export type Bed = (x: number, z: number) => number;
/** Low rises on the bank. The good places to dig are on them. */
const RISES = [[-560, -240, 30, 300], [-250, 420, 27, 260], [-820, 700, 30, 320], [-120, -820, 30, 300], [-760, -1050, 28, 330], [140, 1150, 30, 300], [330, 60, 22, 250]] as const;
export const ground: Bed = (x, z) => {
  const X = x + 7000, Z = z + 7000, off = x - shore(z), bank = 74 * smooth(-60, 330, off) * lerp(1, 0.2, smooth(500, 2300, off)), cut = -130 * smooth(30, -260, off);
  let h = bank + cut - 24 * smooth(1900, 3300, off) + (fbm(X / 420, Z / 420, 3, 3) - 0.5) * 30 * smooth(-40, 200, off) + (fbm(X / 74, Z / 74, 2, 9) - 0.5) * 6 + (fbm(X / 21, Z / 21, 2, 17) - 0.5) * 2.1;
  for (const [a, b, high, wide] of RISES) { const d = (x - a) ** 2 + (z - b) ** 2; if (d < wide * wide * 5) h += high * Math.exp(-d / (wide * wide * 0.8)); }
  const l = Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.8) / LAKE.r; h -= 46 * smooth(1.25, 0.35, l); const o = Math.hypot(x - HOLLOW.x, z - HOLLOW.z) / HOLLOW.r; if (o < 1.5) h += -HOLLOW.deep * smooth(1, 0.35, o) + 1.3 * smooth(0.8, 1.05, o) * smooth(1.5, 1.1, o);
  return h + 420 * smooth(4200, 9000, Math.hypot(x * 0.9 - 300, z)) * (0.35 + 0.65 * fbm(X / 1900, Z / 1900, 3, 41));
};
/** Trees on the bank, most of them Glossopteris. Their shade keeps the ground soft. */
export const TREES: Tree[] = (() => {
  const r = rng(4301), all: Tree[] = []; for (let i = 0; i < 2600 && all.length < 92; i++) { const wide = i % 4 === 3, z = (r() - 0.5) * (wide ? 7400 : 4700), x = shore(z) + 120 + r() ** 1.3 * (wide ? 2900 : 1900), h = ground(x, z); if (h < 16 || all.some((t) => Math.hypot(t.x - x, t.z - z) < 210)) continue; const young = r() < 0.34; all.push({ i: all.length, x, z, foot: h - 5, tall: young ? 190 + r() * 200 : 720 + r() * 560, ax: (r() - 0.5) * 0.12, az: (r() - 0.5) * 0.12, yaw: r() * 6.28, kind: young ? 'young' : 'glossopteris' }); } return all;
})();
const trunk = (t: Tree): number => t.tall * girth(0.03);
/** How much shade lies on a place at noon: 0 to 1. */
export const shade = (x: number, z: number): number => { let s = 0; for (const t of TREES) if (t.kind !== 'young') s = Math.max(s, smooth(t.tall * 0.3, t.tall * 0.19, Math.hypot(t.x - x, t.z - z))); return s; };
/** Stands of horsetail that are high enough to hide a hunter. */
export interface Stand { x: number; z: number; r: number; tall: number }
export const STANDS: Stand[] = (() => { const r = rng(4302), all: Stand[] = []; for (let i = 0; i < 1400 && all.length < 34; i++) { const z = (r() - 0.5) * 4300, x = r() < 0.5 ? shore(z) + 70 + 180 * r() : LAKE.x - 1100 + 900 * r(), h = ground(x, z), s = 46 + 50 * r(); if (h < LOW + 3 || h > 74 || all.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + s + 110) || TREES.some((t) => Math.hypot(t.x - x, t.z - z) < s + 50)) continue; all.push({ x, z, r: s, tall: 90 + 80 * r() }); } return all; })();
/** Pushes somebody of this half width out of any stem. */
export function solid(o: { x: number; z: number }, half: number): void { for (const t of TREES) { const u = o.x - t.x, v = o.z - t.z; if (Math.abs(u) > 90 || Math.abs(v) > 90) continue; const d = Math.hypot(u, v), room = half + trunk(t); if (d < room && d > 0.1) { o.x = t.x + (u / d) * room; o.z = t.z + (v / d) * room; } } }
export const bounded = (o: { x: number; z: number }): void => { const d = Math.hypot(o.x, o.z); if (d > REACH) { o.x *= REACH / d; o.z *= REACH / d; } const s = shore(o.z) - 40; if (o.x < s) o.x = s; };
/** What kind of ground this is to dig in. */
export type Site = 'good' | 'low' | 'hot' | 'root';
export const site = (x: number, z: number, bed: Bed = ground): Site => (bed(x, z) < FLOOD ? 'low' : TREES.some((t) => Math.hypot(t.x - x, t.z - z) < trunk(t) + 26) ? 'root' : shade(x, z) < 0.3 ? 'hot' : 'good');

/** A hard lump of lime in the ground. */ export interface Lump { x: number; z: number; r: number }
const CELL = 34;
/** The lumps near a place. They lie at the depth of the tunnels, and nobody sees them from above. */
export function lumps(x: number, z: number, far: number): Lump[] {
  const out: Lump[] = []; for (let i = Math.floor((x - far) / CELL) - 1; i <= Math.floor((x + far) / CELL) + 1; i++) for (let j = Math.floor((z - far) / CELL) - 1; j <= Math.floor((z + far) / CELL) + 1; j++) { const r = rng(((i + 900) * 7919) ^ ((j + 900) * 104729)); r(); if (r() > 0.36) continue; const o = { x: (i + 0.2 + 0.6 * r()) * CELL, z: (j + 0.2 + 0.6 * r()) * CELL, r: 3.6 + 5.2 * r() ** 1.5 }; if (Math.hypot(o.x - x, o.z - z) < far + o.r) out.push(o); } return out;
}
export { clamp };
