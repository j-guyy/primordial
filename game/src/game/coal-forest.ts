import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land at Joggins, in cm: a wet forest of scale trees with black pools, a dry scrub to the south and a river channel to the east. The cliffs show these
 * one above the other, so they did not all stand side by side on one day. Joining them is ours. No graphics here.
 */
export const WOOD = 980, /** How deep the scoop under a fallen trunk is. */ SCOOP = 8.5, /** Half of its width along the trunk. */ GAP = 15;
export interface Tree { x: number; z: number; r: number; tall: number; kind: 'sigillaria' | 'lepidodendron'; form: number }
/** A hollow standing trunk with a doorway that fire burnt into its foot. `gap` is half the width of the doorway, and `way` where it looks. */
export interface Den { x: number; z: number; r: number; inner: number; way: number; gap: number; high: number; /** A hunter lies inside. */ taken: boolean; tall: number }
export interface Log { x: number; z: number; yaw: number; long: number; r: number; /** Where the scoop under it is, from its middle. */ hole: number }
export interface Clump { x: number; z: number; r: number }
export interface Flat { x: number; z: number }

/** The edge of the channel. */
export const shore = (z: number): number => 660 + 62 * Math.sin(z / 330) + 24 * Math.sin(z / 140 + 1);
/** 0 in the wet forest, 1 in the dry scrub. */
export const dryness = (x: number, z: number): number => smooth(330, 640, z + 70 * Math.sin(x / 210));
/** How sandy the ground is: bare bars along the channel. */
export const sandy = (x: number, z: number): number => smooth(150, 60, shore(z) - x + 34 * (fbm((x + 9000) / 90, (z + 9000) / 90, 2, 5) - 0.5));

const den = (x: number, z: number, r: number, way: number, taken = false, tall = 190): Den => ({ x, z, r, inner: r * 0.8, way, gap: taken ? 11.5 : 4.3, high: taken ? 15 : 8.5, taken, tall });
/** Six have a doorway that only a small animal fits through. Three have a wide one, and somebody lives there. */
export const DENS: Den[] = [den(150, -130, 38, -0.9, false, 230), den(-235, 95, 44, 1.9, false, 300), den(-120, -420, 40, 0.5, false, 170), den(390, 205, 36, -1.7, false, 210), den(-560, -250, 46, 1.2, false, 340), den(60, 560, 34, 3.0, false, 150), den(330, -360, 52, -1.2, true, 260), den(-400, 330, 54, 1.5, true, 220), den(-420, -640, 48, 0.3, true, 300)];
export const LOGS: Log[] = [{ x: 70, z: 125, yaw: 1.15, long: 330, r: 17, hole: -30 }, { x: -125, z: -150, yaw: 0.35, long: 380, r: 20, hole: 40 }, { x: 330, z: -70, yaw: 2.5, long: 300, r: 15, hole: 20 }, { x: -420, z: 20, yaw: 2.0, long: 420, r: 21, hole: -70 }, { x: 120, z: -540, yaw: 1.5, long: 360, r: 18, hole: 10 }, { x: -230, z: 480, yaw: 0.9, long: 280, r: 14, hole: 30 }, { x: 290, z: 430, yaw: 0.1, long: 260, r: 14, hole: -20 }, { x: -640, z: 260, yaw: 2.7, long: 340, r: 18, hole: 0 }, { x: -330, z: -480, yaw: 2.2, long: 300, r: 17, hole: 30 }];
/** Where a place is beside a log: along it, and to its side. */
export const beside = (l: Log, x: number, z: number): { along: number; side: number } => { const s = Math.sin(l.yaw), c = Math.cos(l.yaw), dx = x - l.x, dz = z - l.z; return { along: dx * s + dz * c, side: dx * c - dz * s }; };
export const holeOf = (l: Log): Flat => ({ x: l.x + Math.sin(l.yaw) * l.hole, z: l.z + Math.cos(l.yaw) * l.hole });

const away = (x: number, z: number, gap: number, list: { x: number; z: number; r: number }[]) => list.every((o) => Math.hypot(o.x - x, o.z - z) > gap + o.r), offLogs = (x: number, z: number, gap: number) => LOGS.every((l) => { const b = beside(l, x, z); return Math.abs(b.side) > l.r + gap || Math.abs(b.along) > l.long / 2 + gap; });
/** The living trees. They stand farther apart than in a wood of today, and never in rows. How wide their trunks were here is not known to us. */
export const TREES: Tree[] = (() => {
  const r = rng(318), out: Tree[] = []; for (let i = 0; i < 2600 && out.length < 50; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (WOOD + 260), x = Math.sin(a) * d, z = Math.cos(a) * d, kind = r() < 0.16 ? 'lepidodendron' : 'sigillaria', w = (r() < 0.25 ? 17 : 25) + r() * 20; if (Math.hypot(x, z) < 90 || shore(z) - x < 95 || (dryness(x, z) > 0.45 && r() < 0.86)) continue; if (away(x, z, 62 + 90 * r(), out) && away(x, z, 62, DENS) && offLogs(x, z, w + 26)) out.push({ x, z, r: w, tall: 1700 + r() * 1100, kind, form: Math.floor(r() * 3) }); } return out;
})();
/** Clumps of seed ferns and ferns that a small animal can vanish in. */
export const FERNS: Clump[] = (() => { const r = rng(77), out: Clump[] = []; for (let i = 0; i < 4000 && out.length < 42; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * WOOD, x = Math.sin(a) * d, z = Math.cos(a) * d, w = 20 + r() * 15; if (shore(z) - x < 130 || Math.hypot(x, z) < 45 || !away(x, z, 24, TREES) || !away(x, z, 30, DENS) || !away(x, z, 75, out) || !offLogs(x, z, 12) || height(x, z) < 1.5) continue; out.push({ x, z, r: w }); } return out; })();
/** Broken stems that stick up a few centimetres, where winged insects like to sit. */
export const PERCHES: (Flat & { high: number })[] = (() => { const r = rng(91), out: (Flat & { high: number; r: number })[] = []; for (let i = 0; i < 6000 && out.length < 40; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (WOOD - 60), x = Math.sin(a) * d, z = Math.cos(a) * d; if (shore(z) - x < 40 || !away(x, z, 34, TREES) || !away(x, z, 44, DENS) || !away(x, z, 70, out) || !offLogs(x, z, 20) || height(x, z) < 1) continue; out.push({ x, z, high: 3.5 + r() * 3.5, r: 0 }); } return out; })();

/** The ground, with water standing at 0. */
export function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, dry = dryness(x, z), out = x - shore(z); let h = 7 + (fbm(X / 150, Z / 150, 2, 3) - 0.5) * 12 + (fbm(X / 24, Z / 24, 2, 13) - 0.5) * 3.4 + (fbm(X / 7, Z / 7, 2, 23) - 0.5) * 1 + 20 * dry;
  // Black pools between the trees.
  const pool = smooth(0.43, 0.33, fbm(X / 190, Z / 190, 2, 41)) * (1 - dry) * smooth(70, 150, Math.hypot(x, z)) * smooth(-120, -230, out); h = lerp(h, -9, pool);
  h = lerp(h, 4.5 + 1.2 * Math.sin((x + 0.4 * z) / 11) * 0.35, 0.8 * sandy(x, z)); if (out > -60) h -= 74 * smooth(-45, 190, out) * smooth(760, 560, out); if (out > 620) h += 12 * smooth(620, 900, out);
  // Shallow forked roots lift the ground round every trunk, and a fallen one lies on firm ground.
  for (const t of TREES) near(t, t.r * 2.6, 9, 4); for (const d of DENS) near(d, d.r * 2.1, 11, 1.5);
  for (const l of LOGS) { const dx = x - l.x, dz = z - l.z; if (Math.hypot(dx, dz) > l.long / 2 + 70) continue; const b = beside(l, x, z), k = smooth(l.r + 44, l.r + 8, Math.abs(b.side)) * smooth(l.long / 2 + 40, l.long / 2, Math.abs(b.along)); if (k <= 0) continue; h = lerp(h, 13 + (fbm(X / 30, Z / 30, 2, 9) - 0.5) * 1.5, k); h -= SCOOP * smooth(GAP + 9, GAP - 4, Math.abs(b.along - l.hole)) * smooth(l.r + 24, l.r * 0.75, Math.abs(b.side)); }
  return h;
  function near(o: { x: number; z: number; r: number }, reach: number, least: number, up: number): void { const d = Math.hypot(x - o.x, z - o.z); if (d < reach) { const k = smooth(reach, o.r, d); h = lerp(h, Math.max(h, least) + (up > 2 ? up * smooth(o.r * 2, o.r * 0.9, d) : 0), k); } }
}

/** How the roots of a trunk or a hollow stump are turned. Those of a stump leave its doorway free. */
export const rootTurn = (o: { x: number; z: number }): number => ('way' in o ? (o as Den).way + 0.72 : (Math.abs(o.x * 3.7 + o.z * 1.9) % 6.283)); export const /** How flat the roots lie. */ FLAT = 0.62, rootBase = (o: { x: number; z: number; r: number }): number => height(o.x + o.r * 1.5, o.z) - 1.5;
const BASE = new Map<object, number>();
/** What feet stand on: the ground, or a root that runs over it. Roots are low enough to climb. The same bends as the drawn ones, see `world/joggins.ts`. */
export function footing(x: number, z: number, h = height(x, z)): number {
  let top = h; for (const list of [TREES, DENS] as { x: number; z: number; r: number }[][]) for (const o of list) {
    const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > o.r * 3.5 || Math.abs(dz) > o.r * 3.5) continue; const d = Math.hypot(dx, dz) / o.r; if (d < 0.8 || d > 3.5) continue; let base = BASE.get(o); if (base === undefined) BASE.set(o, (base = rootBase(o)));
    const a = Math.atan2(dx, dz) - rootTurn(o), rise = (w: number, y: number, R: number) => { const u = d * Math.sin(w), up = Math.cos(w) > 0 && Math.abs(u) < R ? y + Math.sqrt(R * R - u * u) : -9; if (up > -1) top = Math.max(top, base! + up * o.r * FLAT); };
    for (let i = 0; i < 4; i++) { const b = a - i * (Math.PI / 2) - 0.3 * Math.sin(i * 5); if (Math.cos(b) < 0.5) continue; if (d < 2.05) { const t = (d - 0.8) / 1.2; rise(b - 0.05 * smooth(1.4, 2, d), d < 1.4 ? lerp(0.3, 0.13, (d - 0.8) / 0.6) : lerp(0.13, 0, (d - 1.4) / 0.6), 0.3 * (1 - 0.45 * t)); } if (d > 1.9) { const t = Math.min(1, (d - 1.9) / 1.5), w = d < 2.6 ? 0.13 * (d - 1.9) / 0.7 : 0.13 + 0.07 * Math.min(1, (d - 2.6) / 0.8), y = d < 2.6 ? lerp(0.02, -0.01, (d - 1.9) / 0.7) : lerp(-0.01, -0.16, Math.min(1, (d - 2.6) / 0.8)); for (const q of [-1, 1]) rise(b - 0.05 - q * w, y, 0.17 * (1 - 0.55 * t)); } }
  } return top;
}

/** The den whose hollow this place is in. */
export const denAt = (x: number, z: number): Den | null => DENS.find((d) => Math.hypot(x - d.x, z - d.z) < d.r * 0.92) ?? null;
/** The fallen trunk that this place is under. */
export const logOver = (x: number, z: number): Log | null => LOGS.find((l) => { const b = beside(l, x, z); return Math.abs(b.side) < l.r * 0.8 && Math.abs(b.along - l.hole) < GAP; }) ?? null;
/** Just outside a doorway. */
export const porch = (d: Den, off = 12): Flat => ({ x: d.x + Math.sin(d.way) * (d.r + off), z: d.z + Math.cos(d.way) * (d.r + off) });

/** Whether a place lies on the way to a doorway, within `wide` to either side. */
export const onPath = (d: Den, x: number, z: number, wide: number): boolean => { const dx = x - d.x, dz = z - d.z, s = Math.sin(d.way), c = Math.cos(d.way), ahead = dx * s + dz * c; return ahead > 0 && ahead < d.r + 62 && Math.abs(dx * c - dz * s) < wide + Math.max(0, ahead - d.r) * 0.25; };

/**
 * Keeps a round body of half width `w` out of everything solid. A doorway leads it in if it fits, and so does the scoop under a log. `small` is whether it is
 * flat enough for that one. True if it touched something.
 */
export function keepOut(p: Flat, w: number, small: boolean): boolean {
  let hit = false; for (const t of TREES) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1, R = t.r * 1.06 + w; if (d < R) { p.x = t.x + (dx / d) * R; p.z = t.z + (dz / d) * R; hit = true; } }
  for (const o of DENS) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, out = o.r + w, ins = o.inner - w; if (d >= out || d <= ins) continue; const s = Math.sin(o.way), c = Math.cos(o.way), ahead = dx * s + dz * c, side = dx * c - dz * s, room = o.gap - w;
    if (room > 0 && ahead > 0 && Math.abs(side) < o.gap + w * 1.5) { const k = clamp(side, -room, room); if (k !== side) { p.x += c * (k - side); p.z -= s * (k - side); hit = true; } continue; }
    const to = d > (o.r + o.inner) / 2 ? out : ins; p.x = o.x + (dx / d) * to; p.z = o.z + (dz / d) * to; hit = true;
  }
  for (const l of LOGS) { const b = beside(l, p.x, p.z), R = l.r * 0.96 + w; if (Math.abs(b.side) >= R || Math.abs(b.along) >= l.long / 2 + w) continue; const s = Math.sin(l.yaw), c = Math.cos(l.yaw); if (small && Math.abs(b.along - l.hole) < GAP + w) { const k = clamp(b.along - l.hole, w - GAP, GAP - w) + l.hole; p.x += s * (k - b.along); p.z += c * (k - b.along); if (k !== b.along) hit = true; continue; }
    hit = true; if (l.long / 2 + w - Math.abs(b.along) < R - Math.abs(b.side)) { const k = (l.long / 2 + w) * Math.sign(b.along) - b.along; p.x += s * k; p.z += c * k; } else { const k = R * (Math.sign(b.side) || 1) - b.side; p.x += c * k; p.z -= s * k; } }
  return hit;
}
/** Whether something solid stands here, for the lens. */
export function solidAt(x: number, y: number, z: number, room: number): boolean {
  for (const t of TREES) if (Math.hypot(x - t.x, z - t.z) < t.r + room) return true; for (const d of DENS) { const q = Math.hypot(x - d.x, z - d.z); if (q < d.r + room && q > d.inner - room && y < height(d.x, d.z) + d.tall) return true; }
  for (const l of LOGS) { const b = beside(l, x, z); if (Math.abs(b.along) < l.long / 2 && Math.hypot(b.side, y - 13 - l.r * 0.75) < l.r + room) return true; } return false;
}
