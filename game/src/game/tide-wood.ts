import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land at Garnett, in cm: a dry wood of conifers, a bank with fallen trunks, a mudflat with strips of firm sand, and a channel. That this was a tidal flat is the
 * usual reading, not a settled one, and the strips, the creeks and every distance here are ours. No graphics here. Ground is measured from a fixed level; the tide moves past it.
 */
export const LAND = 1500, /** Water at its lowest and highest. */ EBB = -13, FULL = 21, /** How deep the scoop under a fallen trunk is, and half its width. */ SCOOP = 9, GAP = 19;
export interface Flat { x: number; z: number }
export interface Conifer extends Flat { r: number; tall: number; form: number }
export interface Fallen extends Flat { yaw: number; long: number; r: number; /** Where the scoop under it is, from its middle. */ hole: number }
const seg = (a: number, b: number, c: number, d: number): number => Math.hypot(a - c, b - d);

/** Where the wood ends and the bank goes down. The flat lies on the side of greater x. */
export const brow = (z: number): number => -330 + 80 * Math.sin(z / 410) + 28 * Math.sin(z / 150 + 1);
/** How far out from the wood a place lies: below 0 in it, 0 to 110 on the bank, then the flat, and from 1180 on the channel. */
export const out = (x: number, z: number): number => x - brow(z);
export const BANK = 110, CHANNEL = 1180;

/** Strips of firm sand that run from the bank out over the flat, and two that join them. */
const ROADS = [-1180, -760, -330, 90, 540, 960, 1350].map((z, i) => ({ z, sway: 62 + 10 * (i % 3), turn: i * 1.9, end: [820, 1120, 900, 1150, 760, 1120, 900][i] })), JOINS = [{ u: 430, turn: 0.4 }, { u: 800, turn: 2.2 }];
/**
 * Humps of firm sand on the strips, which turn into islands while the water comes up, and one large one that only the highest tide of the year nearly covers. All of them are ours: no rock there shows one.
 * `u` is how far out from the wood a place lies.
 */
export interface Hump extends Flat { /** How far it reaches, and how high its top lies. */ r: number; top: number; u: number }
const roadZ = (r: (typeof ROADS)[number], u: number): number => r.z + r.sway * Math.sin(u / 190 + r.turn) * smooth(0, 180, u), joinU = (j: (typeof JOINS)[number], z: number): number => j.u + 55 * Math.sin(z / 170 + j.turn);
export const HUMPS: Hump[] = ([[0, 360, 20], [0, 690, 17.5], [1, 960, 16], [2, 872, 16.5], [3, 330, 20.5], [3, 640, 18], [3, 960, 15.5], [4, 330, 20], [4, 650, 18], [5, 330, 20.5], [5, 650, 18], [5, 970, 15.5]] as const).map(([i, u, top]) => { const z = roadZ(ROADS[i], u); return { x: brow(z) + u, z, u, top, r: 84 }; });
export const ISLE = { x: brow(-545) + 600, z: -545, wide: 270, deep: 250, top: 34 };
/** 0 in the middle of the island, 1 at its foot. Its edge is not round. */
export const isleAt = (x: number, z: number): number => { const a = (x - ISLE.x) / ISLE.deep, b = (z - ISLE.z) / ISLE.wide, q = Math.hypot(a, b); return q > 1.3 ? q : q * (1 + 0.07 * Math.sin(Math.atan2(b, a) * 3 + 1) + 0.04 * Math.sin(Math.atan2(b, a) * 5)); };
/** How much of a place is raised sand, and how high that is. */
const raised = (x: number, z: number): { k: number; top: number } => { const q = isleAt(x, z); if (q < 1) return { k: smooth(1, 0.27, q), top: ISLE.top }; for (const h of HUMPS) { const d = seg(x, z, h.x, h.z); if (d < h.r) return { k: smooth(h.r, h.r * 0.42, d), top: h.top }; } return { k: 0, top: 0 }; };
/** How far it is to the middle of the nearest strip. */
export function road(x: number, z: number): number {
  const u = out(x, z); let d = Math.max(0, u - 30); for (const r of ROADS) d = Math.min(d, u > r.end ? Math.hypot(u - r.end, z - roadZ(r, r.end)) : Math.abs(z - roadZ(r, u)) * 0.92); for (const j of JOINS) d = Math.min(d, Math.hypot(u - joinU(j, z), Math.max(0, Math.abs(z) - 1230)) * 0.94); return Math.max(0, d + (fbm((x + 9000) / 70, (z + 9000) / 70, 2, 71) - 0.5) * 34);
}
/** Creeks that the tide runs in and out by. They fill first. */
export const CREEKS = [-970, -120, 330, 1160].map((z, i) => ({ z, turn: i * 2.3, from: [250, 190, 470, 240][i] }));
const creekAt = (x: number, z: number): { d: number; k: number } => { const u = out(x, z); let best = { d: 1e6, k: 0 }; for (const c of CREEKS) { if (u < c.from - 60) continue; const k = clamp((u - c.from) / (CHANNEL - c.from)), d = Math.abs(z - c.z - 52 * Math.sin(u / 130 + c.turn) * (1 - 0.5 * k) - 20 * Math.sin(u / 47)) - lerp(2, 44, k ** 1.3) + Math.max(0, c.from - u); if (d < best.d) best = { d, k }; } return best; };
/**
 * The bed of the channel, which only the lowest tide of the year lays bare: three troughs that keep some water, bars of sand between them, and a wide bar on the far side. Ripples of firm sand
 * cross the troughs here and there. Their tops lie at different heights, so the rising water shuts them one after another. All of this is ours: no channel was mapped here.
 */
export interface Ford { z: number; /** How high its top lies. */ sill: number }
export interface Trough { /** Its two edges, measured out from the wood. */ from: number; to: number; bottom: number; fords: Ford[] }
export const LOWEST = -63, BAR = -17.5, BED = { side: 1350, end: 2920 };
export const TROUGHS: Trough[] = [{ from: 1230, to: 1490, bottom: -76, fords: [1, 3, 5].map((i, k) => ({ z: roadZ(ROADS[i], 1150), sill: [-27, -34, -30][k] })) }, { from: 1700, to: 2030, bottom: -84, fords: [{ z: -180, sill: -38 }, { z: 420, sill: -40 }] }, { from: 2230, to: 2560, bottom: -88, fords: [{ z: -1000, sill: -43 }, { z: 1060, sill: -45 }] }];
export const fordZ = (f: Ford, u: number): number => f.z + 15 * Math.sin(u / 90 + f.z);
/** Where the swarms of the last chapter rise, on each of the three bars in turn. */
export const FEASTS: (Flat & { bar: number })[] = [[1595, -330, 1], [1595, 330, 1], [2130, -560, 2], [2130, 760, 2], [2730, -420, 3], [2780, -60, 3], [2700, 420, 3]].map(([u, z, bar]) => ({ x: u + brow(z), z, bar }));
const fordAt = (t: Trough, u: number, z: number): { k: number; sill: number } => { let best = { k: 0, sill: t.bottom }; for (const f of t.fords) { const k = smooth(118, 52, Math.abs(z - fordZ(f, u))); if (k > best.k) best = { k, sill: f.sill }; } return best; };
/** The edges of a trough wander, but never beyond its two lines. 0 on its rim, 1 in its middle. */
const inTrough = (t: Trough, u: number, z: number, edge: number): number => { const a = t.from + 26 + 24 * Math.sin(z / 118 + t.from) + 12 * Math.sin(z / 43), b = t.to - 30 - 26 * Math.sin(z / 151 + t.to) - 12 * Math.sin(z / 51 + 2); return smooth(a, a + edge, u) * smooth(b, b - edge, u); };
function bedAt(u: number, z: number): number { let h = (u < 1350 ? lerp(-3, -10, smooth(CHANNEL, 1230, u)) : BAR) + 1.1 * Math.sin(u / 37 + Math.sin(z / 90) * 2) * smooth(1180, 1300, u); for (const t of TROUGHS) { if (u < t.from || u > t.to) continue; const k = inTrough(t, u, z, (t.to - t.from) * 0.34), f = fordAt(t, u, z); h = lerp(h, lerp(t.bottom, f.sill, f.k), k); } return h; }
function bedSoft(u: number, z: number): number { let s = 0.1 + 0.08 * Math.sin(u / 61 + z / 83); for (const t of TROUGHS) if (u > t.from && u < t.to) s = lerp(s, 0.62 * (1 - fordAt(t, u, z).k), inTrough(t, u, z, 45)); if (u > 1500) for (const f of FEASTS) s = Math.max(s, 0.33 * smooth(84, 46, seg(f.x, f.z, u + brow(z), z))); return s; }
/** How far the sun has baked the flat, when no tide has reached it for weeks: 0 to 1. */ export const baked = { k: 0 };
/** How soft the ground is: 0 for firm, 1 for mud that holds nobody. */
export const soft = (x: number, z: number): number => (baked.k > 0 ? moist(x, z) * (1 - baked.k) : moist(x, z));
export function moist(x: number, z: number): number {
  const u = out(x, z); if (u < BANK - 30) return 0; if (u > CHANNEL - 10) return bedSoft(u, z); const hump = raised(x, z).k; if (hump > 0.12) return 0; const n = fbm((x + 9000) / 120, (z + 9000) / 120, 2, 51), d = road(x, z), creek = smooth(26, -4, creekAt(x, z).d); const s = clamp(Math.max(smooth(17, 120, d) * (0.5 + 0.9 * (n - 0.2)), creek * 0.9 * smooth(14, 40, d)) * smooth(BANK - 20, BANK + 60, u) * (1 - hump / 0.12), 0, 1); return u > CHANNEL - 70 ? lerp(s, bedSoft(u, z), smooth(CHANNEL - 70, CHANNEL - 10, u)) : s;
}
/** The ground. The tide stands between `EBB` and `FULL`. */
export function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, u = out(x, z), fine = (fbm(X / 21, Z / 21, 2, 13) - 0.5) * 2.6; let h: number;
  if (u < BANK) { const wood = 45 + (fbm(X / 170, Z / 170, 2, 3) - 0.5) * 20 + fine; h = lerp(wood, 13 + fine * 0.5, smooth(-70, BANK, u)); } else h = 13 + fine * 0.5;
  if (u > BANK - 60) {
    const k = smooth(BANK - 60, BANK + 60, u), d = road(x, z), flat = lerp(10.5, 1.5, smooth(BANK, CHANNEL, u)) + (fbm(X / 90, Z / 90, 2, 33) - 0.5) * 3.4 + (fbm(X / 9, Z / 9, 2, 23) - 0.5) * 0.9 + 3.2 * smooth(70, 12, d), c = creekAt(x, z), bed = lerp(flat - 3, -24, c.k ** 0.7); h = lerp(h, c.d < 24 ? lerp(flat, Math.min(flat, bed), smooth(24, -lerp(4, 30, c.k), c.d) * smooth(8, 34, d)) : flat, k);
  }
  if (u > BANK) { const q = raised(x, z); if (q.k > 0) h = lerp(h, q.top + fine * 0.45 + (q.top > 30 ? (fbm(X / 60, Z / 60, 2, 41) - 0.5) * 5 : 0), q.k); }
  if (u > CHANNEL - 90) h = lerp(h, bedAt(u, z) + fine * 0.5 + (fbm(X / 90, Z / 90, 2, 33) - 0.5) * 3, smooth(CHANNEL - 90, CHANNEL + 40, u)); if (u > 2990) h = lerp(h, 60, smooth(2990, 3500, u));
  for (const t of TREES) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r * 4) h += t.r * 0.28 * smooth(t.r * 4, t.r, d); }
  for (const l of LOGS) { const dx = x - l.x, dz = z - l.z; if (Math.abs(dx) + Math.abs(dz) > l.long + 120) continue; const b = beside(l, x, z), k = smooth(l.r + 50, l.r + 8, Math.abs(b.side)) * smooth(l.long / 2 + 45, l.long / 2, Math.abs(b.along)); if (k <= 0) continue; h = lerp(h, l.y, k * 0.94); h -= SCOOP * smooth(GAP + 10, GAP - 5, Math.abs(b.along - l.hole)) * smooth(l.r + 30, l.r * 0.7, Math.abs(b.side)); }
  return h;
}
/** Where a place is beside a fallen trunk: along it, and to its side. */
export const beside = (l: Fallen, x: number, z: number): { along: number; side: number } => { const s = Math.sin(l.yaw), c = Math.cos(l.yaw), dx = x - l.x, dz = z - l.z; return { along: dx * s + dz * c, side: dx * c - dz * s }; };
export const holeOf = (l: Fallen): Flat => ({ x: l.x + Math.sin(l.yaw) * l.hole, z: l.z + Math.cos(l.yaw) * l.hole });

/** Trunks that fell. Those at the edge of the wood lie above the highest water. `y` is the ground they lie on. */
const fell = (u: number, z: number, yaw: number, long: number, r: number, hole: number): Fallen & { y: number } => { const x = brow(z) + u; return { x, z, yaw, long, r, hole, y: lerp(45, 13, smooth(-70, BANK, u)) + (u < -60 ? 2 : 3) }; };
export const LOGS: (Fallen & { y: number })[] = [fell(-52, -40, 0.25, 330, 13, 30), fell(-30, -560, -0.2, 300, 12, -40), fell(-44, 420, 0.1, 360, 14, 10), fell(-40, 900, -0.3, 310, 12, 30), fell(-50, -1010, 0.3, 320, 13, -20), fell(-310, 160, 1.2, 340, 13, 20), fell(-330, -330, 0.5, 380, 15, -60), fell(-520, 560, 2.2, 330, 12, 40), fell(-640, -60, 2.7, 360, 14, 0), fell(-560, -720, 1.5, 320, 13, 20), fell(-250, 740, 1.8, 300, 12, -30), fell(-860, 320, 0.7, 350, 14, 40), fell(-820, -420, 1.0, 330, 13, 10)];
const offLogs = (x: number, z: number, gap: number): boolean => LOGS.every((l) => { const b = beside(l, x, z); return Math.abs(b.side) > l.r + gap || Math.abs(b.along) > l.long / 2 + gap; });
/** The living conifers, small as the first of their kind are thought to have been. Seven metres at most is our guess: no source gives a height. */
export const TREES: Conifer[] = (() => {
  const r = rng(304), list: Conifer[] = []; for (let i = 0; i < 9000 && list.length < 84; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (LAND + 120), x = Math.sin(a) * d, z = Math.cos(a) * d, u = out(x, z), w = 5.5 + r() * 6.5; if (u > -95 || (u > -190 && r() < 0.5) || !offLogs(x, z, w + 34) || list.some((t) => seg(t.x, t.z, x, z) < 92 + 70 * r())) continue; list.push({ x, z, r: w, tall: 210 + w * 42 + r() * 90, form: Math.floor(r() * 3) }); } return list;
})();
/** Trunks that a tide has left on the island. Nobody fits under them, but they stand between somebody and a pair of eyes. The first lie lowest. */
export const STRANDED: (Fallen & { y: number })[] = ([[0.8, 2.5, 0.2, 130], [0.75, 0.35, 1.9, 120], [0.62, 4.15, 0.9, 130], [0.5, 1.45, 1.2, 130], [0.4, 3.2, 0.1, 120], [0.3, 5.5, 2.3, 130]] as const).map(([q, a, yaw, long]) => { const x = ISLE.x + Math.cos(a) * ISLE.deep * q, z = ISLE.z + Math.sin(a) * ISLE.wide * q; return { x, z, yaw, long, r: 12, hole: 1e5, y: height(x, z) - 2 }; });
/** Every trunk that lies on the ground. */ export const LYING = [...LOGS, ...STRANDED];
/** Soft places right beside a firm strip, where the large winged insects come down to drink. */
export const DRINKS: (Flat & { /** The nearest firm ground. */ from: Flat })[] = (() => {
  const r = rng(62), list: (Flat & { from: Flat })[] = []; for (let i = 0; i < 20000 && list.length < 34; i++) { const x = (r() - 0.5) * 2 * LAND, z = (r() - 0.5) * 2 * LAND, u = out(x, z), s = soft(x, z); if (Math.hypot(x, z) > LAND - 120 || u < BANK + 70 || u > CHANNEL - 120 || s < 0.42 || s > 0.62 || height(x, z) < -6 || list.some((q) => seg(q.x, q.z, x, z) < 110)) continue; let from: Flat | null = null; for (let k = 0; k < 16 && !from; k++) for (const R of [22, 30]) { const q = { x: x + Math.sin(k / 2.546) * R, z: z + Math.cos(k / 2.546) * R }; if (soft(q.x, q.z) < 0.24) { from = q; break; } } if (from) list.push({ x, z, from }); } return list;
})();
/** Places over wet mud where small winged insects dance. */
export const DANCES: Flat[] = (() => { const r = rng(38), list: Flat[] = []; for (let i = 0; i < 9000 && list.length < 26; i++) { const x = (r() - 0.5) * 2 * LAND, z = (r() - 0.5) * 2 * LAND, u = out(x, z), s = soft(x, z); if (Math.hypot(x, z) > LAND - 150 || u < BANK + 50 || u > CHANNEL - 160 || s < 0.4 || s > 0.64 || creekAt(x, z).d < 30 || list.some((q) => seg(q.x, q.z, x, z) < 170)) continue; list.push({ x, z }); } return list; })();

/** The fallen trunk that this place is under. */
export const logOver = (x: number, z: number): (Fallen & { y: number }) | null => LOGS.find((l) => { const b = beside(l, x, z); return Math.abs(b.side) < l.r * 1.1 && Math.abs(b.along - l.hole) < GAP; }) ?? null;
/** Keeps a round body of half width `w` out of trunks. `small` is whether it is flat enough to go under a fallen one. True if it touched something. */
export function keepOut(p: Flat, w: number, small: boolean): boolean {
  let hit = false; for (const t of TREES) { const dx = p.x - t.x, dz = p.z - t.z, R = t.r * 1.1 + w; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = Math.hypot(dx, dz) || 1; if (d < R) { p.x = t.x + (dx / d) * R; p.z = t.z + (dz / d) * R; hit = true; } }
  for (const l of LYING) { const b = beside(l, p.x, p.z), R = l.r * 0.96 + w; if (Math.abs(b.side) >= R || Math.abs(b.along) >= l.long / 2 + w) continue; const s = Math.sin(l.yaw), c = Math.cos(l.yaw); if (small && Math.abs(b.along - l.hole) < GAP + w) { const k = clamp(b.along - l.hole, w - GAP, GAP - w) + l.hole; p.x += s * (k - b.along); p.z += c * (k - b.along); if (Math.abs(k - b.along) > 1e-6) hit = true; continue; }
    hit = true; if (l.long / 2 + w - Math.abs(b.along) < R - Math.abs(b.side)) { const k = (l.long / 2 + w) * Math.sign(b.along) - b.along; p.x += s * k; p.z += c * k; } else { const k = R * (Math.sign(b.side) || 1) - b.side; p.x += c * k; p.z -= s * k; } }
  return hit;
}
/** Whether a fallen trunk lies across the straight way from `p` to `q`, other than at its gap. */
export function barred(p: Flat, q: Flat, w: number): boolean { const d = Math.hypot(q.x - p.x, q.z - p.z); return LYING.some((l) => { if (Math.hypot(l.x - p.x, l.z - p.z) > d + l.long) return false; const a = beside(l, p.x, p.z), b = beside(l, q.x, q.z); if (a.side * b.side >= 0) return false; const k = a.side / (a.side - b.side), at = a.along + (b.along - a.along) * k; return Math.abs(at) < l.long / 2 + w && Math.abs(at - l.hole) > GAP - w; }); }
/** Where to walk for `q` from `p`: straight there, or first round the nearer end of a fallen trunk that lies across the way. */
export function rounding(p: Flat, q: Flat, w: number): Flat {
  let to = q, d = Infinity; for (const l of LYING) { const a = beside(l, p.x, p.z), b = beside(l, q.x, q.z); if (a.side * b.side >= 0 || Math.abs(a.side) > 160 || Math.abs(a.along) > l.long / 2 + w + 2) continue; const k = a.side / (a.side - b.side), at = a.along + (b.along - a.along) * k; if (Math.abs(at) > l.long / 2 + w || Math.abs(a.side) > d) continue; d = Math.abs(a.side); const e = (l.long / 2 + w + 16) * (Math.sign(at + a.along * 0.5) || 1), s = Math.sign(a.side) * (l.r + w + 4) * 0.8; to = { x: l.x + Math.sin(l.yaw) * e + Math.cos(l.yaw) * s, z: l.z + Math.cos(l.yaw) * e - Math.sin(l.yaw) * s }; } return to;
}
/** Whether something solid stands here, for the lens. */
export function solidAt(x: number, y: number, z: number, room: number): boolean { for (const t of TREES) if (Math.abs(x - t.x) < t.r + room && Math.hypot(x - t.x, z - t.z) < t.r + room) return true; for (const l of LYING) { const b = beside(l, x, z); if (Math.abs(b.along) < l.long / 2 && Math.hypot(b.side, y - l.y - l.r * 0.8) < l.r + room) return true; } return false; }

/** One tide, in seconds. A real one takes about twelve hours. */
export const TIDE_TIME = 112;
/** How long a tide lasts, and the shares of it at which low water ends, high water begins and the water leaves again. */
export interface Rhythm { time: number; low: number; risen: number; top: number; /** How much of the rise is done after a share of its time. */ curve?: (k: number) => number }
export const USUAL: Rhythm = { time: TIDE_TIME, low: 0.47, risen: 0.63, top: 0.84 }; /** A moment in the middle of high water. */ export const HIGH = 0.68;
export type TideWord = 'low' | 'rising' | 'high' | 'falling'; const ease = (k: number): number => smooth(0, 1, k), share = (t: number): number => ((t % 1) + 1) % 1;
/** How high the water stands at a share of the tide, and what it is doing. Share 0 is the start of low water. */
export const tideAt = (t: number, R = USUAL): { level: number; word: TideWord } => { const q = share(t); return q < R.low ? { level: EBB, word: 'low' } : q < R.risen ? { level: lerp(EBB, FULL, (R.curve ?? ease)((q - R.low) / (R.risen - R.low))), word: 'rising' } : q < R.top ? { level: FULL, word: 'high' } : { level: lerp(FULL, EBB, smooth(R.top, 1, q)), word: 'falling' }; };
/** Seconds until the water starts to rise, or 0 while it is no longer low. */
export const untilRise = (t: number, R = USUAL): number => { const q = share(t); return q >= R.top ? (1 - q + R.low) * R.time : q < R.low ? (R.low - q) * R.time : 0; };
/** Seconds until the flat falls dry again. */
export const untilEbb = (t: number, R = USUAL): number => { const q = share(t); return q < R.low ? 0 : Math.max(0, 0.93 - q) * R.time; };
/** Open places in the wood, where a hunter drags its food. Nothing tall grows there. */
export const GLADES: Flat[] = (() => { const r = rng(77), all: Flat[] = []; for (let i = 0; i < 6000 && all.length < 16; i++) { const z = (r() - 0.5) * 2 * (LAND - 160), x = brow(z) - 90 - r() * 520; if (Math.hypot(x, z) > LAND - 120 || all.some((g) => seg(g.x, g.z, x, z) < 210) || TREES.some((t) => seg(t.x, t.z, x, z) < t.r + 62) || LOGS.some((l) => { const b = beside(l, x, z); return Math.abs(b.side) < 80 && Math.abs(b.along) < l.long / 2 + 60; })) continue; if (LOGS.some((l) => seg(l.x, l.z, x, z) < 330)) all.push({ x, z }); } return all; })();
