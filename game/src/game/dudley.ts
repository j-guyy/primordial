import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import type { Build } from './bay.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The reef at Dudley as rules, with nothing drawn: a shallow sea of patch reefs over lime sand, and a swell that pushes everything one way, rests, and draws it back. Lengths are cm, times seconds.
 * That reefs, sand and sea lilies stood here is known, and so are the widths of the reefs in the rock. How high they stood alive, and every number of the swell, is our guess.
 */
export const REEFS_EDGE = 340;
/** Across the arms. The full size and the half-grown ones are measured; how many arms a young one had is a guess, drawn from one small fossil and from living sunflower stars. */
export const LEPIDASTER_STAGES: Stage[] = [{ name: 'Small', length: 2.6, food: 7 }, { name: 'Growing', length: 4.8, food: 5 }, { name: 'Nearly grown', length: 7, food: 8 }, { name: 'Full grown', length: 10.8, food: 0 }];
export const ARMS = [9, 11, 13, 13, 13];

// ---------------------------------------------------------------- the swell
export const PUSH = 2.1, REST = 1.5, PERIOD = (PUSH + REST) * 2, /** Which way it runs. */ WAY = { x: Math.cos(0.35), z: Math.sin(0.35) };
const turned = (u: number): number => 1 - Math.cos(Math.PI * clamp(u)), phaseOf = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;
/** Where the water has carried loose things by now, from -1 to 1. */
export const leanAt = (t: number): number => { const c = phaseOf(t); return -1 + turned(c / PUSH) - turned((c - PUSH - REST) / PUSH); };
/** How fast the water runs now, from -1 to 1. */
export const flowAt = (t: number): number => { const c = phaseOf(t); return c < PUSH ? Math.sin((Math.PI * c) / PUSH) : c > PUSH + REST && c < PERIOD - REST ? -Math.sin((Math.PI * (c - PUSH - REST)) / PUSH) : 0; };
/** Suspended grains lift ahead of a push. Time is measured from the nearest
 * reversal, so the same crest travels through zero even on a replay or a skipped frame.
 * This is a visual warning. Lily contact, food and actual drift still use the local swell. */
export function swellFront(t: number) {
  const half = PUSH + REST, turn = Math.round(t / half), seconds = t - turn * half;
  const direction = turn % 2 === 0 ? 1 : -1;
  return { direction, seconds, rumble: smooth(-0.95, -0.1, seconds) * smooth(0.42, 0, seconds) };
}

/** Signed distance along the current in units of the visible half-width. */
export function liftAt(seconds: number, upstream: number): number {
  return smooth(0.34, 0, Math.abs(seconds + 0.82 * upstream));
}

export class Swell {
  t = PUSH; /** How strong it is: 1 as usual. */ power = 1;
  get flow(): number { return flowAt(this.t); } get lean(): number { return leanAt(this.t); } get still(): boolean { return Math.abs(this.flow) < 0.3; }
  /** Seconds until the water moves again, or 0 while it does. */ get calm(): number { const c = phaseOf(this.t), half = PUSH + REST, k = c % half; return k > PUSH ? half - k : 0; }
  /** Returns true at the moment a new push begins. */
  update(dt: number): boolean { const was = this.calm > 0; this.t += dt; return was && this.calm <= 0; }
}

// ---------------------------------------------------------------- the ground
export interface Reef { x: number; z: number; r: number; h: number }
export const REEFS: Reef[] = [{ x: 0, z: -92, r: 128, h: 74 }, { x: -205, z: 62, r: 104, h: 58 }, { x: 188, z: 74, r: 110, h: 64 }, { x: 22, z: 226, r: 88, h: 46 }, { x: -130, z: -262, r: 84, h: 52 }, { x: 208, z: -190, r: 96, h: 56 }];
export const START = { x: 6, z: 52 };
/** How far up a reef a place is: 0 on the sand, 1 on its top. */
export function rise(x: number, z: number): number {
  let best = 0; for (const o of REEFS) { const dx = x - o.x, dz = z - o.z, far = o.r * 1.3; if (Math.abs(dx) > far || Math.abs(dz) > far) continue; const d = Math.hypot(dx, dz) / (o.r * (0.84 + 0.34 * fbm((x + 900) / 52, (z + 900) / 52, 2, 5))); best = Math.max(best, smooth(1, 0.34, d)); } return best;
}
const highest = (x: number, z: number): number => { let a = 0, b = 0; for (const o of REEFS) { const w = Math.max(1e-4, 1 - Math.hypot(x - o.x, z - o.z) / (o.r * 1.4)) ** 2; a += w * o.h; b += w; } return a / b; };
/** Lime sand in low dunes and ripples, which lie across the swell, and the reefs: lumpy hills that rise in steps, as they grew in layers. */
export function bed(x: number, z: number): number {
  const X = x + 3000, Z = z + 3000, s = rise(x, z), sand = (fbm(X / 130, Z / 130, 2, 3) - 0.5) * 12, along = (X * WAY.x + Z * WAY.z) / 7.4 + 2.2 * fbm(X / 44, Z / 44, 2, 31), ripple = Math.sin(along * 6.283) * 0.42 * (0.35 + fbm(X / 60, Z / 60, 1, 37));
  if (s <= 0) return sand + ripple; const y = s * highest(x, z), step = 11, up = (Math.floor(y / step) + smooth(0.22, 0.86, (y / step) % 1)) * step;
  return sand + ripple * (1 - smooth(0, 0.1, s)) + lerp(y, up, 0.62) + smooth(0, 0.16, s) * ((fbm(X / 21, Z / 21, 2, 11) - 0.5) * 13 + (fbm(X / 6, Z / 6, 2, 17) - 0.5) * 3.2);
}
/** Share of the ground that is reef rock. */
export const rocky = (x: number, z: number): number => smooth(0.015, 0.1, rise(x, z));
/** How much of the swell reaches a place: less behind a reef. `side` is which way the water runs. */
export function exposure(x: number, z: number, side: number): number { const s = side < 0 ? -1 : 1, y = bed(x, z); let lee = 0; for (const d of [26, 56, 95]) lee = Math.max(lee, (bed(x - WAY.x * d * s, z - WAY.z * d * s) - y) / (d * 0.55 + 12)); return 1 - 0.8 * smooth(0.15, 0.75, lee); }

// ---------------------------------------------------------------- what grows
/** Round ones are climbed over. Stands of stems and walls stop a starfish, and give it a place to press itself into. */
export type Form = 'honeycomb' | 'sun' | 'dome' | 'crust' | 'columns' | 'twigs' | 'chain' | 'horn' | 'lace';
export const ROUND = new Set<Form>(['honeycomb', 'sun', 'dome', 'crust']);
export interface Colony { x: number; z: number; r: number; h: number; form: Form; yaw: number; tone: number }
export interface Lily { x: number; z: number; h: number; /** Half the width of its stem, and of its open crown. */ stem: number; crown: number; /** How far it gives way, as a share of its height, and how late. */ give: number; lag: number; tone: number; grove: number; /** Whether a snail sits on it. */ snail: boolean; /** Seconds until another one does. */ wait: number }
export interface Layout { colonies: Colony[]; lilies: Lily[]; groves: { x: number; z: number; r: number }[]; shells: { x: number; z: number }[] }
const SIZES: Record<Form, { r: [number, number]; h: [number, number] }> = { honeycomb: { r: [5, 15], h: [0.6, 0.85] }, sun: { r: [4, 10], h: [0.5, 0.7] }, dome: { r: [7, 19], h: [0.55, 0.8] }, crust: { r: [7, 16], h: [0.35, 0.5] }, columns: { r: [4, 8.5], h: [1.1, 1.7] }, twigs: { r: [3.2, 7], h: [0.9, 1.5] }, chain: { r: [5, 10], h: [0.7, 1] }, horn: { r: [2, 4.2], h: [1.3, 1.9] }, lace: { r: [3, 6.5], h: [0.9, 1.3] } };
const ON_REEF: Form[] = ['honeycomb', 'dome', 'columns', 'chain', 'crust', 'sun', 'twigs', 'honeycomb', 'lace', 'dome', 'horn', 'chain', 'honeycomb', 'columns', 'twigs', 'lace'], ON_SAND: Form[] = ['horn', 'honeycomb', 'chain', 'horn', 'twigs', 'sun'];
/** How far two neighbouring crowns can be crossed by a starfish this long. */
export const spans = (length: number): number => length * 0.62 + 4;

export function layOut(seed = 428): Layout {
  const rand = rng(seed), colonies: Colony[] = [], lilies: Lily[] = [], groves: Layout['groves'] = [], shells: Layout['shells'] = [];
  const clear = (x: number, z: number, r: number, gap: number) => Math.hypot(x, z) < REEFS_EDGE - 8 && Math.hypot(x - START.x, z - START.z) > r + 9 && colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + gap) && groves.every((g) => Math.hypot(g.x - x, g.z - z) > g.r + r * 0.6);
  const lily = (x: number, z: number, h: number, grove: number) => lilies.push({ x, z, h, stem: lerp(0.28, 0.5, clamp(h / 50)) * lerp(0.9, 1.15, rand()), crown: h * lerp(0.1, 0.13, rand()) + 0.6, give: 0, lag: 0, tone: rand(), grove, snail: false, wait: 0 });
  // Groves where one can go from crown to crown. In each, tall ones that give way far stand beside stiff ones, so that the swell brings them together and apart.
  for (const [x, z] of [[46, 42], [-52, 34], [-92, 128], [96, 148], [10, 130], [120, -24], [-122, -96], [88, -214], [-40, -196], [262, -52], [-262, -60], [-60, 268]]) {
    // Two rows along the swell, stiff and supple in turn: a push brings one neighbour close, and the way back the other.
    const n = groves.length, r = 27, at = Array.from({ length: 8 }, (_, i) => { const row = i >> 2, u = (i % 4) * 12.8 + row * 6.4 - 22.4, v = row * 7 - 3.5; return [u * WAY.x - v * WAY.z, u * WAY.z + v * WAY.x]; }); groves.push({ x, z, r });
    at.forEach(([u, v], i) => { const px = x + u + (rand() - 0.5) * 0.7, pz = z + v + (rand() - 0.5) * 0.7, h = Math.max(20, lerp(28, 32, rand()) + (i % 2) * 4 + bed(x, z) - bed(px, pz)); /* the crowns stand about level, whatever the ground does */ lily(px, pz, h, n); const l = lilies[lilies.length - 1]; l.give = i % 2 ? lerp(0.25, 0.3, rand()) : lerp(0.07, 0.11, rand()); l.lag = i % 2 ? 0.25 + rand() * 0.2 : 0.05; l.snail = i !== 3; });
  }
  for (const o of REEFS) for (let k = 0, i = 0; k < 2600 && i < o.r * 0.95; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * o.r * 1.02, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, form = ON_REEF[i % ON_REEF.length], S = SIZES[form], r = lerp(...S.r, rand() ** 1.5); if (rise(x, z) < 0.03 || !clear(x, z, r, ROUND.has(form) ? 0.6 : 1.6)) continue; colonies.push({ x, z, r, h: r * lerp(...S.h, rand()), form, yaw: rand() * 6.283, tone: rand() }); i++; }
  for (let k = 0, i = 0; k < 4000 && i < 64; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * REEFS_EDGE, x = Math.cos(a) * d, z = Math.sin(a) * d, form = ON_SAND[i % ON_SAND.length], S = SIZES[form], r = lerp(...S.r, rand() ** 2); if (rise(x, z) > 0 || !clear(x, z, r, 8)) continue; colonies.push({ x, z, r, h: r * lerp(...S.h, rand()), form, yaw: rand() * 6.283, tone: rand() }); i++; }
  // Beds of lamp shells lie on the sand and on the lower steps of the reefs.
  for (let k = 0; k < 4000 && shells.length < 30; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * REEFS_EDGE * 0.92, x = k < 200 && shells.length < 3 ? START.x + Math.cos(a) * 46 : Math.cos(a) * d, z = k < 200 && shells.length < 3 ? START.z + Math.sin(a) * 46 : Math.sin(a) * d; if (rise(x, z) > 0.45 || !clear(x, z, 6, 1.5) || shells.some((s) => Math.hypot(s.x - x, s.z - z) < 36)) continue; shells.push({ x, z }); }
  // Meadows of sea lilies of all heights, thickest beside the reefs.
  for (let k = 0, i = 0; k < 16000 && i < 620; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * (REEFS_EDGE + 90), x = Math.cos(a) * d, z = Math.sin(a) * d, s = rise(x, z), thick = fbm((x + 500) / 58, (z + 500) / 58, 2, 51); if (thick < 0.5 || s > 0.5 || Math.hypot(x - START.x, z - START.z) < 16 || colonies.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1) || groves.some((g) => Math.hypot(g.x - x, g.z - z) < g.r) || shells.some((g) => Math.hypot(g.x - x, g.z - z) < 7) || lilies.some((l) => Math.abs(l.x - x) < 4 && Math.hypot(l.x - x, l.z - z) < 4)) continue; lily(x, z, lerp(9, 46, rand() ** 1.7), -1); const l = lilies[lilies.length - 1]; l.give = lerp(0.14, 0.27, rand()); l.lag = rand() * 0.4 + l.h * 0.006; i++; }
  // One way up from the east stays open, for whoever flees from the ash to the last reef: here stems made a pocket with no way out.
  const from = REEFS[2], to = REEFS[0], long = Math.hypot(to.x - from.x, to.z - from.z), ux = (to.x - from.x) / long, uz = (to.z - from.z) / long, inWay = (c: Colony) => { const on = (c.x - from.x) * ux + (c.z - from.z) * uz; return !ROUND.has(c.form) && on > from.r && on < long - 24 && Math.abs((c.x - from.x) * uz - (c.z - from.z) * ux) < c.r + 7; };
  return { colonies: colonies.filter((c) => !inWay(c)), lilies, groves, shells };
}
/** How far a sea lily is bent over at a height, at this moment. */
export function sway(l: Lily, y: number, s: Swell): { x: number; y: number; z: number } { const k = clamp(y / l.h), off = leanAt(s.t - l.lag) * l.give * l.h * Math.min(1.5, s.power) * k * k; return { x: l.x + WAY.x * off, y: y - (0.62 * off * off) / l.h, z: l.z + WAY.z * off }; }
/** How far it is from the crown of one to that of another just now. Arms bridge a step up or down more easily than open water. */
export function gap(a: Lily, b: Lily, s: Swell): number { const p = sway(a, a.h + a.crown * 0.7, s), q = sway(b, b.h + b.crown * 0.7, s); return Math.hypot(p.x - q.x, (p.y + bed(a.x, a.z) - q.y - bed(b.x, b.z)) * 0.5, p.z - q.z); }
/** The crowns that swing within this reach of one at some time in the swell, each with the share of the time for which they do. */
export function links(a: Lily, all: Lily[], reach: number): { lily: Lily; share: number }[] { const s = new Swell(), out: { lily: Lily; share: number }[] = []; for (const b of all) { if (b === a || b.grove !== a.grove) continue; let n = 0; for (let i = 0; i < 48; i++) { s.t = (i / 48) * PERIOD; if (gap(a, b, s) < reach) n++; } if (n > 2) out.push({ lily: b, share: n / 48 }); } return out; }

/** The next crown on the shortest way to one with a snail on it. */
export function onward(from: Lily, all: Lily[], reach: number): Lily | null { const seen = new Map<Lily, Lily | null>([[from, null]]), line = [from]; for (let i = 0; i < line.length; i++) { const a = line[i]; if (a !== from && a.snail) { let b = a; while (seen.get(b) !== from) b = seen.get(b)!; return b; } for (const { lily } of links(a, all, reach).sort((x, y) => y.share - x.share)) if (!seen.has(lily)) { seen.set(lily, a); line.push(lily); } } return null; }


/** The reef with everything round on it, for whoever walks there. */
export class Ground {
  private cells = new Map<number, Colony[]>(); readonly stands: Colony[]; private base: (x: number, z: number) => number;
  constructor(colonies: Colony[], base: (x: number, z: number) => number = bed) { this.base = base; this.stands = colonies.filter((c) => !ROUND.has(c.form)); for (const c of colonies) for (let i = Math.floor((c.x - c.r - 9) / 24); i <= (c.x + c.r + 9) / 24; i++) for (let k = Math.floor((c.z - c.r - 9) / 24); k <= (c.z + c.r + 9) / 24; k++) { const q = (i + 99) * 400 + k + 99, l = this.cells.get(q); if (l) l.push(c); else this.cells.set(q, [c]); } }
  near(x: number, z: number): Colony[] { return this.cells.get((Math.floor(x / 24) + 99) * 400 + Math.floor(z / 24) + 99) ?? NONE; }
  /** How high the surface is that a starfish walks on. */
  height(x: number, z: number): number { let y = this.base(x, z); for (const c of this.near(x, z)) { if (!ROUND.has(c.form)) continue; const q = ((c.x - x) ** 2 + (c.z - z) ** 2) / (c.r * c.r * 0.92); if (q < 1) y = Math.max(y, bed(c.x, c.z) - 0.4 + c.h * 0.97 * Math.sqrt(1 - q)); } return y; }
  /** Out of a stand of stems, without a bounce. */
  push(p: { x: number; z: number }, half: number): boolean { let hit = false; for (const c of this.near(p.x, p.z)) { if (ROUND.has(c.form)) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3, R = c.r * 0.86 + half; if (d < R) { p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R; hit = true; } } return hit; }
  /** The stand that one this long could press itself against here. */
  nook(x: number, z: number, length: number): Colony | null { let best: Colony | null = null, d = length * 0.55 + 2.2; for (const c of this.near(x, z)) { if (ROUND.has(c.form)) continue; const k = Math.hypot(x - c.x, z - c.z) - c.r * 0.86; if (k < d) { d = k; best = c; } } return best; }
}
const NONE: Colony[] = [];

// ---------------------------------------------------------------- what it eats
/** A small snail that grazes the film on sand and stone. In the lull it stretches out and creeps, and in the swell it draws its shell down tight. */
export interface Snail { x: number; z: number; yaw: number; size: number; /** 0 stretched out, 1 clamped down. */ shut: number; /** Seconds of fright left. */ wary: number; gone: number; seed: number }
export class Snails {
  private moving = true;
  readonly list: Snail[]; private rand: () => number; private ok: (x: number, z: number) => boolean;
  constructor(count: number, ok: (x: number, z: number) => boolean = () => true, rand: () => number = Math.random) { this.rand = rand; this.ok = ok; this.list = Array.from({ length: count }, () => ({ x: 0, z: 0, yaw: 0, size: 1, shut: 1, wary: 0, gone: 0, seed: rand() * 9 })); }
  put(s: Snail, me: { x: number; z: number }, near: number, far: number): void { for (let k = 0; k < 40; k++) { const a = this.rand() * 6.283, d = lerp(near, far, Math.sqrt(this.rand())), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; if (Math.hypot(x, z) > REEFS_EDGE - 12 || !this.ok(x, z) || this.list.some((o) => o !== s && o.gone <= 0 && Math.hypot(o.x - x, o.z - z) < 4.5)) continue; Object.assign(s, { x, z, yaw: a, size: lerp(0.75, 1.15, this.rand()), shut: 1, wary: 0, gone: 0 }); return; } s.gone = 2; }
  gather(me: { x: number; z: number }, far: number): void { for (const s of this.list) s.gone = 9; this.list.forEach((s, i) => this.put(s, me, i < 3 ? 5 : 9, i < 3 ? 12 : far)); }
  /** `rush` is how fast the player comes, in its own lengths a second. */
  update(dt: number, w: Swell, me: { x: number; z: number; length: number; rush: number }, far: number): void {
    const moves = this.moving = Math.abs(w.flow) > 0.22; for (const s of this.list) {
      if (s.gone > 0) { if ((s.gone -= dt) <= 0) this.put(s, me, far * 0.6, far); continue; } const d = Math.hypot(s.x - me.x, s.z - me.z); if (d > far * 1.25) { this.put(s, me, far * 0.8, far * 1.1); continue; }
      s.wary = Math.max(0, s.wary - dt); if (me.rush > 3.4 && d < me.length * 0.5 + 3.5) s.wary = Math.max(s.wary, 2.6); const want = moves || s.wary > 0 ? 1 : 0; s.shut += clamp(want - s.shut, -2.6 * dt, 6 * dt);
      if (s.shut < 0.3 && d > me.length * 0.4) { s.yaw += Math.sin(w.t * 0.7 + s.seed) * 0.5 * dt; const x = s.x + Math.sin(s.yaw) * 0.55 * dt, z = s.z + Math.cos(s.yaw) * 0.55 * dt; if (this.ok(x, z)) { s.x = x; s.z = z; } else s.yaw += 2 * dt; }
    }
  }
  closest(p: { x: number; z: number }, reach: number): Snail | null { let best: Snail | null = null, d = reach; for (const s of this.list) { const k = Math.hypot(s.x - p.x, s.z - p.z); if (s.gone <= 0 && k < d) { d = k; best = s; } } return best; }
  /** F: closes the arms on the snail under the body. One that is clamped down cannot be lifted, and stays down for the next lull as well. */
  grab(p: { x: number; z: number }, reach: number): { snail: Snail; got: boolean } | null { const s = this.closest(p, reach); if (!s) return null; if (s.shut > 0.55 && (this.moving || s.wary > 0)) { /* one that is just about to let go counts as loose */ s.wary = Math.max(s.wary, 3.2); return { snail: s, got: false }; } s.gone = 12 + this.rand() * 8; return { snail: s, got: true }; }
}

/** A lamp shell gapes to strain the water. It feels every step on the sand while the water rests, and none while the swell shakes everything. */
export interface Lamp { x: number; z: number; yaw: number; size: number; /** 1 open, 0 shut. */ open: number; /** Seconds that it stays shut. */ shut: number; gone: number; seed: number; bed: number }
export class Lamps {
  readonly list: Lamp[] = [];
  constructor(beds: { x: number; z: number }[], ok: (x: number, z: number) => boolean = () => true, rand: () => number = rng(77)) { beds.forEach((b, n) => { for (let i = 0; i < 7; i++) for (let k = 0; k < 9; k++) { const a = i * 2.4 + rand(), d = 1.9 * Math.sqrt(i + 0.3) * lerp(1, 1.3, rand()), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (!ok(x, z)) continue; this.list.push({ x, z, yaw: rand() * 6.283, size: lerp(1.7, 2.7, rand()), open: 1, shut: 0, gone: 0, seed: rand() * 9, bed: n }); break; } }); }
  /** Returns whether one close by has just felt the player. */
  update(dt: number, w: Swell, me: { x: number; z: number; length: number; speed: number } | null, held: Lamp | null = null): boolean {
    let felt = false; const shaken = Math.abs(w.flow) > 0.2; for (const s of this.list) {
      if (s.gone > 0) { s.gone -= dt; s.open = 0; continue; } s.shut = Math.max(0, s.shut - dt);
      if (me && s !== held && !shaken && me.speed > me.length * 0.28 && Math.hypot(s.x - me.x, s.z - me.z) < me.length * 0.75 + 5) { if (s.shut <= 0 && s.open > 0.5) felt = true; s.shut = Math.max(s.shut, REST + PUSH * 0.6); }
      const want = s.shut > 0 ? 0 : 1; if (s !== held) s.open += clamp(want - s.open, -9 * dt, 1.5 * dt);
    } return felt;
  }
  closest(p: { x: number; z: number }, reach: number, ok: (s: Lamp) => boolean = () => true): Lamp | null { let best: Lamp | null = null, d = reach; for (const s of this.list) { const k = Math.hypot(s.x - p.x, s.z - p.z); if (s.gone <= 0 && k < d && ok(s)) { d = k; best = s; } } return best; }
}
/** Arms wedged in a gaping shell. Pull while the swell rocks it, and rest while the water rests: whoever pulls against a shell that lies still only tires. That many-armed starfish of this age pried shells open is our guess. */
export class Pry {
  readonly shell: Lamp; pull = 0.06; tired = 0; constructor(shell: Lamp) { this.shell = shell; }
  update(dt: number, holding: boolean, flow: number): 'open' | 'slips' | null {
    const f = Math.abs(flow); if (holding && f > 0.25) { this.pull += dt * 0.56 * f; this.tired = Math.max(0, this.tired - dt * 0.2); } else if (holding) { this.pull = Math.max(0, this.pull - dt * 0.3); this.tired += dt * 0.95 * lerp(1, mode.hunger, 0.5); } else { this.pull = Math.max(0, this.pull - dt * 0.03); this.tired = Math.max(0, this.tired - dt * 0.8); }
    this.shell.open = lerp(0.22, 1, clamp(this.pull)) + 0.05 * f * Math.sin(this.pull * 60); if (this.pull >= 1) return 'open'; if (this.tired >= 1) { this.shell.shut = 7; return 'slips'; } return null;
  }
}

// ---------------------------------------------------------------- arms
/** The arms are its life. One that is held can be dropped, and grows again from a stump, as in living starfish. No fossil shows that Lepidaster did so. */
export const FEWEST = 5;
export class Arms {
  /** How much of each is there: 1 whole, 0 a stump. */ readonly share: number[] = Array.from({ length: 13 }, () => 1); count = 9;
  get whole(): number { let n = 0; for (let i = 0; i < this.count; i++) if (this.share[i] > 0.35) n++; return n; }
  get fit(): number { return this.whole / this.count; } get dead(): boolean { return this.whole < FEWEST; }
  reset(count: number): void { this.count = count; this.share.fill(1); }
  /** New arms bud between the old ones as it grows. */
  grow(count: number): void { for (let i = this.count; i < count; i++) this.share[i] = 0.05; this.count = count; }
  /** Loses the arms nearest to a direction, in radians round the body. */
  lose(n: number, toward: number): number[] { const off = (i: number) => Math.abs(Math.atan2(Math.sin(this.angle(i) - toward), Math.cos(this.angle(i) - toward))), out = [...Array(this.count).keys()].filter((i) => this.share[i] > 0.35).sort((a, b) => off(a) - off(b)).slice(0, n); for (const i of out) this.share[i] = 0; return out; }
  /** Where an arm points. New ones come in beside the last. */
  angle(i: number): number { return (i / this.count) * 6.2832; }
  update(dt: number): void { for (let i = 0; i < this.count; i++) this.share[i] = Math.min(1, this.share[i] + (dt / (100 * mode.heal)) * (0.3 + this.share[i])); }
  feed(): void { let worst = -1; for (let i = 0; i < this.count; i++) if (this.share[i] < 1 && (worst < 0 || this.share[i] > this.share[worst])) worst = i; if (worst >= 0) this.share[worst] = Math.min(1, this.share[worst] + 0.5); }
}

/** Dawsonoceras, a straight ringed shell that hangs in the water with its arms in front. No measured size of a whole one from here was found, so its length is our estimate, and how it hunted our guess. */
export const DAWSONOCERAS: Build = { length: 22, cruise: 11, stalk: 15, charge: 50, sight: 92, reach: 3, wind: 1.15, tries: 2, high: [14, 30], lurks: [4, 7] };
/** Seconds to drop an arm once it is held, and how many more go if it is not dropped. */
export const HELD = 1.7, TORN = 3;
/** How fast it crawls, in cm a second. Living sunflower stars cover about 1.5 cm in a second; ours is hurried for the game. */
export const crawl = (length: number): number => 4.6 * Math.sqrt(length);
