import { clamp, fbm, lerp, noise2, rng, smooth, wrapAngle } from '../core/noise.ts';

/**
 * The sea floor of Nilpena as the rules see it, in cm: where the mat of microbes is thick, thin or missing, and what stands on it. Nobody here has a mouth to bite with. Dickinsonia lies
 * down on the mat, takes it in through its whole underside, and leaves a pale print of itself that stays empty. No graphics here.
 */
export interface Flat { x: number; z: number }
/** Where somebody lies: which way its head points, how long it is, and how far it is bent, in radians from tail to head. */
export interface Lie extends Flat { yaw: number; length: number; bend: number }
export interface Print extends Lie { /** Laid by the player. */ mine: boolean; /** How much it took from the mat, 0 to 1. */ deep: number; t: number; /** Its place in an unbroken row, from 1. */ row: number; /** Raked by a Kimberella: half the angle of the fan. It opens from `x`, `z`, and is half of `length` deep. */ fan?: number }
export interface Pad extends Flat { r: number; seed: number }
/** A frond on a round foot. */ export interface Frond extends Flat { tall: number; foot: number; seed: number }
/** How far the animals that live on the floor can go. */ export const HOME = 700;
/** The way the storm carries the grown one in its last chapter: along x, through the middle of the home ground. */
export const LANE = { from: -2760, to: 2660, half: 235, row: 300 };
/** The last clean mat, at the end of that way. */ export const LAST: Pad = { x: 2400, z: 20, r: 170, seed: 77 };
const TAU = Math.PI * 2;
/** How long a body is for its width. The long, slim Dickinsonia tenuis gets slimmer as it grows. */
export const slim = (length: number): number => 1.6 + 0.33 * Math.log2(Math.max(4, length) / 8);
/** Half the width of a body at a place along it, from -1 at the tail to 1 at the head, as a share of its greatest. */
export const girth = (s: number): number => Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.5)) * (1 - 0.07 * s);
/** A point of a lying body: `s` from the tail (-1) to the head (1), `v` from its left rim (-1) to its right (1). */
export function spot(q: Lie, s: number, v: number): Flat { const a = s * q.length * 0.5, w = (q.length / slim(q.length)) * 0.5 * girth(s) * v + q.bend * q.length * (s * s / 8 - 1 / 24), S = Math.sin(q.yaw), C = Math.cos(q.yaw); return { x: q.x + S * a + C * w, z: q.z + C * a - S * w }; }
/** Whether a point lies under a body. `more` makes the body so much larger. */
export function under(q: Lie & { fan?: number }, x: number, z: number, more = 1): boolean { const dx = x - q.x, dz = z - q.z; if (q.fan !== undefined) { const d = Math.hypot(dx, dz), R = q.length / 2; return d < R * more && d > R * 0.2 && Math.abs(wrapAngle(Math.atan2(dx, dz) - q.yaw)) < q.fan * more; } const S = Math.sin(q.yaw), C = Math.cos(q.yaw), s = (dx * S + dz * C) / (q.length * 0.5 * more); if (Math.abs(s) >= 1) return false; return Math.abs(dx * C - dz * S - q.bend * q.length * (s * s / 8 - 1 / 24)) < (q.length / slim(q.length)) * 0.5 * more * girth(s); }

const r0 = rng(560), ring = (least: number, most: number, r = r0): Flat => { const a = r() * TAU, d = Math.sqrt(lerp(least * least, most * most, r())); return { x: Math.sin(a) * d, z: Math.cos(a) * d }; }, apart = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);
/** Large stretches of thick mat, out where nothing breaks the surges, and small ones among the thickets. */
export const BIG: Pad[] = [], SMALL: Pad[] = [];
for (let i = 0; BIG.length < 10 && i < 900; i++) { const p = { ...ring(200, HOME - 90), r: 56 + r0() * 30, seed: i }; if (BIG.every((q) => apart(p, q) > p.r + q.r + 70)) BIG.push(p); }
SMALL.push({ x: 20, z: 30, r: 15, seed: 3 });
for (let i = 0; SMALL.length < 62 && i < 4000; i++) { const p = { ...ring(10, HOME - 50), r: 10 + r0() * 7, seed: i + 50 }; if (SMALL.every((q) => apart(p, q) > p.r + q.r + 24) && BIG.every((q) => apart(p, q) > p.r + q.r + 12)) SMALL.push(p); }
export const PADS: Pad[] = [...BIG, ...SMALL, LAST];
/** Dense stands of Funisia. Water hardly moves inside one, and a small animal fits between the tubes. */
export const THICKETS: Pad[] = [{ x: -4, z: 52, r: 17, seed: 1 }];
SMALL.slice(1).forEach((p, i) => { if (i % 5 > 2) return; for (let k = 0; k < 20; k++) { const a = r0() * TAU, r = 12 + r0() * 9, q = { x: p.x + Math.sin(a) * (p.r + r + 2), z: p.z + Math.cos(a) * (p.r + r + 2), r, seed: i }; if (Math.hypot(q.x, q.z) < HOME - 30 && PADS.every((o) => apart(o, q) > o.r + r - 2) && THICKETS.every((o) => apart(o, q) > o.r + r + 14)) { THICKETS.push(q); break; } } });
/** Where the fronds leave a way through, row by row, along the last journey. */
export const ROWS: { x: number; gap: number }[] = [];
export const FRONDS: Frond[] = [];
const frond = (x: number, z: number, tall: number): boolean => { const q = { x, z, tall, foot: 1.6 + tall * 0.075, seed: FRONDS.length }; if (PADS.some((o) => apart(o, q) < o.r + q.foot + (o === LAST ? 30 : 1)) || THICKETS.some((o) => apart(o, q) < o.r + q.foot + 4) || Math.hypot(x - 20, z - 30) < 34) return false; FRONDS.push(q); return true; };
{ let gap = 0; for (let x = LANE.from + 560; x < 1900; x += LANE.row) { gap = clamp(gap + (r0() < 0.5 ? -1 : 1) * (70 + r0() * 75), -150, 150); ROWS.push({ x, gap }); for (let z = -LANE.half - 10; z <= LANE.half + 10; z += 46) { const Z = z + (r0() - 0.5) * 16; if (Math.abs(Z - gap) < 62) continue; frond(x + (r0() - 0.5) * 70, Z, 58 + r0() * 62); } } }
for (let i = 0, n = 0; n < 46 && i < 2000; i++) { const p = ring(40, HOME + 60); if (Math.abs(p.z) < LANE.half + 30 || FRONDS.some((q) => apart(p, q) < 34)) continue; if (frond(p.x, p.z, 26 + r0() * 74)) n++; }
/** Coronacollina: a cone with four long, stiff spines that lie on the floor. */
export const SPINES: Pad[] = []; for (let i = 0; SPINES.length < 44 && i < 3000; i++) { const lane = i % 2, p = lane ? { x: lerp(LANE.from + 400, 1950, r0()), z: (r0() - 0.5) * 2 * LANE.half } : ring(60, HOME); const q = { ...p, r: 9 + r0() * 9, seed: i }; if (PADS.every((o) => apart(o, q) > o.r + q.r + 2) && THICKETS.every((o) => apart(o, q) > o.r + q.r) && FRONDS.every((o) => apart(o, q) > o.foot + q.r) && SPINES.every((o) => apart(o, q) > 50)) SPINES.push(q); }
/** Sheets of sand that rain out of the storm, each over one side of the way. */
export const FALLS: { x: number; long: number; side: 1 | -1 }[] = ROWS.slice(1, -1).filter((_, i) => i % 2 === 0).map((w, i) => ({ x: w.x + LANE.row * 0.5, long: 96, side: ((ROWS[i * 2 + 2].gap > ROWS[i * 2 + 1].gap ? -1 : 1) as 1 | -1) }));

/** How high the sea floor lies: low swells, and the ripples of old storms where the sand is bare. */
export function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, swell = (fbm(X / 260, Z / 260, 2, 2) - 0.5) * 22, lumps = (fbm(X / 42, Z / 42, 2, 12) - 0.5) * 3.2, m = matAt(x, z), bare = smooth(0.3, 0.08, m); let y = swell + lumps + (noise2(X / 7, Z / 7, 31) - 0.5) * 0.5 * (1 - bare);
  if (bare > 0) y += Math.sin((z * 0.92 + x * 0.3) * 0.72 + noise2(X / 34, Z / 34, 4) * 7) * 0.55 * bare; return y + smooth(900, 2600, Math.abs(z)) * 60 * fbm(X / 420, Z / 420, 2, 44);
}
/** Lists of round things, sorted into squares, so that only those close by are looked at. */
const CELL = 90, sorted = <T extends Flat & { r: number }>(list: T[], more: number): Map<number, T[]> => { const m = new Map<number, T[]>(); for (const o of list) for (let i = Math.floor((o.x - o.r - more) / CELL); i <= Math.floor((o.x + o.r + more) / CELL); i++) for (let k = Math.floor((o.z - o.r - more) / CELL); k <= Math.floor((o.z + o.r + more) / CELL); k++) { const c = i * 4096 + k, l = m.get(c); if (l) l.push(o); else m.set(c, [o]); } return m; }, NONE: never[] = [];
const near = <T>(m: Map<number, T[]>, x: number, z: number): T[] => m.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? NONE;
const PAD = sorted(PADS, 12), THICK = sorted(THICKETS, 45), FOOT = sorted(FRONDS.map((f) => ({ ...f, r: f.foot })), 45);
export const thicketsBy = (x: number, z: number): Pad[] => near(THICK, x, z), feetBy = (x: number, z: number): (Frond & { r: number })[] => near(FOOT, x, z);
/** How thick the mat is here before anybody has fed: 0 on bare sand, about 0.4 where it is thin, 1 on the best of it. */
export function matAt(x: number, z: number): number {
  const X = x + 7000, Z = z + 7000, rough = (fbm(X / 9, Z / 9, 2, 8) - 0.5) * 7 + (noise2(X / 26, Z / 26, 5) - 0.5) * 9; let best = 0; for (const p of near(PAD, x, z)) best = Math.max(best, smooth(2.5, -3, Math.hypot(p.x - x, p.z - z) - p.r + rough * Math.min(1, p.r / 30 + 0.25)));
  const bare = smooth(0.56, 0.47, fbm(X / 120, Z / 120, 2, 21)); return Math.max(best, 0.42 * (1 - bare));
}

/** Everybody's prints, and how much of the mat is left under a body. */
export class Mat {
  readonly prints: Print[] = []; /** Counts up with every change, for whoever draws them. */ changed = 0; private cells = new Map<number, Print[]>(); /** More than this many are never kept: the oldest of the others fill in again first. */ readonly most = 420;
  private each(p: Print, f: (c: number) => void): void { const h = p.length * 0.55; for (let i = Math.floor((p.x - h) / CELL); i <= Math.floor((p.x + h) / CELL); i++) for (let k = Math.floor((p.z - h) / CELL); k <= Math.floor((p.z + h) / CELL); k++) f(i * 4096 + k); }
  lay(p: Print): void { if (this.prints.length >= this.most) this.drop(Math.max(0, this.prints.findIndex((q) => !q.mine))); this.prints.push(p); this.each(p, (c) => { const l = this.cells.get(c); if (l) l.push(p); else this.cells.set(c, [p]); }); this.changed++; }
  private drop(i: number): void { const [p] = this.prints.splice(i, 1); this.each(p, (c) => { const l = this.cells.get(c)!; l.splice(l.indexOf(p), 1); }); this.changed++; }
  used(x: number, z: number): boolean { for (const p of near(this.cells, x, z)) if (under(p, x, z)) return true; return false; }
  /** What lying down here would give: the share of the ground under it that nobody has fed on, and how much food that is, 0 to 1. */
  taste(q: Lie): { fresh: number; food: number } { let n = 0, fresh = 0, food = 0; for (const s of [-0.88, -0.55, -0.18, 0.18, 0.55, 0.88]) for (const v of [-0.8, 0, 0.8]) { const p = spot(q, s, v), m = matAt(p.x, p.z); n++; if (this.used(p.x, p.z)) continue; if (m > 0.2) fresh++; food += m; } return { fresh: fresh / n, food: food / n }; }
}

/** What the eye sees of the mat: as thick as `matAt` says, and a lush ring round every dense thicket, where storms do not reach it. */
export function coverAt(x: number, z: number): number { let m = matAt(x, z); for (const t of near(THICK, x, z)) { const d = Math.hypot(t.x - x, t.z - z) + (noise2(x / 3.1 + 80, z / 3.1 + 80, 6) - 0.5) * 4; m = Math.max(m, 0.95 * smooth(t.r + 6, t.r + 2, d) * smooth(t.r - 15, t.r - 10, d)); } return m; }
