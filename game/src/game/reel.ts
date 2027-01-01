import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import { bed, LOW, SURFACE } from './rafts.ts';

/**
 * Typhloesus as rules, with nothing drawn: currents that carry specks of food, conodont animals that dart and pause, a toothed organ that is shot out and reeled in, a fish that
 * rushes, and the one pass of a great swarm. Lengths are cm, times seconds. Known: the soft body up to about 9 cm, the toothed organ and the conodonts in its gut.
 * How it fed, whom it hid from, how its young lived and the swarm itself are our guess, and so is every number here but the grown length.
 */
export const TYPH_FULL = 9, /** The size of the last chapter. */ PASS = 3, NEED = 10;
export const TYPHLOESUS_STAGES: Stage[] = [{ name: 'Drifter', length: 1.5, food: 18 }, { name: 'Young', length: 4, food: 8 }, { name: 'Half grown', length: 6.5, food: 8 }, { name: 'Full grown', length: TYPH_FULL, food: NEED }, { name: 'Full to the brim', length: TYPH_FULL, food: 0 }];
export interface P { x: number; y: number; z: number }
const gap = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), TAU = Math.PI * 2;
/** The middle of the part of the bay where it lives: over the slope and the basin, in open water. */ export const MID = { x: 0, z: -140 };
/** As low and as high as anything here goes. */ const between = (x: number, z: number, y: number): number => clamp(y, bed(x, z) + 20, SURFACE - 34);

// ---- Currents, and the specks in them -------------------------------------------------------------------------------------------------------------

/** One current: a loop through the bay that rises and falls, and crosses the others. */
interface Loop { R: number; A: number; n: number; p: number; H: number; B: number; m: number; q: number; way: 1 | -1 }
export const WIDE = 10, FLOW = 13;
export class Streams {
  readonly list: Loop[] = [[150, 24, 3, 0, 24, 8, 2, 0], [158, 22, 2, 2, 20, 9, 3, 1.4], [146, 26, 4, 4, 30, 8, 2, 3], [162, 20, 3, 3.1, 14, 8, 3, 4.4]].map(([R, A, n, p, H, B, m, q], i) => ({ R, A, n, p, H, B, m, q, way: i % 2 ? -1 : 1 }));
  /** The middle of a current at an angle round the bay. */
  at(k: number, a: number, into: P = { x: 0, y: 0, z: 0 }): P { const s = this.list[k], r = s.R + s.A * Math.sin(s.n * a + s.p); into.x = MID.x + Math.sin(a) * r; into.z = MID.z + Math.cos(a) * r; into.y = between(into.x, into.z, s.H + s.B * Math.sin(s.m * a + s.q)); return into; }
  /** Which way it runs there, one cm long, and how much angle that cm is. */
  run(k: number, a: number): P & { da: number } { const w = this.list[k].way, p = this.at(k, a - 0.01 * w), q = this.at(k, a + 0.01 * w), d = gap(p, q); return { x: (q.x - p.x) / d, y: (q.y - p.y) / d, z: (q.z - p.z) / d, da: (0.02 * w) / d }; }
  /** The angle at which a current comes closest to a place, and how far off that is. */
  near(k: number, p: P): { a: number; d: number } { let a = Math.atan2(p.x - MID.x, p.z - MID.z), d = 1e9; for (const step of [0.06, 0.02, 0.006]) { let b = a; for (let i = -4; i <= 4; i++) { const e = gap(this.at(k, a + i * step), p); if (e < d) { d = e; b = a + i * step; } } a = b; } return { a, d }; }
  /** What the currents do to somebody at this place. */
  push(p: P): P & { k: number; a: number; share: number } { const o = { x: 0, y: 0, z: 0, k: -1, a: 0, share: 0 }; for (let k = 0; k < this.list.length; k++) { const n = this.near(k, p), s = smooth(WIDE * 1.25, WIDE * 0.7, n.d); if (s <= o.share) continue; const r = this.run(k, n.a); Object.assign(o, { x: r.x * FLOW * s, y: r.y * FLOW * s, z: r.z * FLOW * s, k, a: n.a, share: s }); } return o; }
}
/** A speck of food. They come in strings that wind from side to side, so whoever steers along gets one after the other. */
export interface Speck extends P { string: number; i: number; gone: boolean; seed: number }
interface Row { k: number; a: number; lean: number; swing: number; turn: number }
export const PER = 8;
export class Specks {
  readonly list: Speck[] = []; private rows: Row[] = []; private S: Streams; private rand: () => number; private clock = 0;
  constructor(S: Streams, rows = 6, rand: () => number = Math.random) { this.S = S; this.rand = rand; for (let r = 0; r < rows; r++) { this.rows.push({ k: 0, a: 0, lean: 0, swing: 0, turn: 0 }); for (let i = 0; i < PER; i++) this.list.push({ x: 0, y: -999, z: 0, string: r, i, gone: false, seed: rand() * 9 }); } }
  gather(k: number, a: number): void { this.rows.forEach((_, r) => this.put(r, r < 3 ? k : (k + r) % this.S.list.length, a, 26 + (r < 3 ? r : r - 3) * 58)); this.place(); }
  private put(r: number, k: number, a: number, ahead: number): void { const w = this.rows[r], da = this.S.run(k, a).da; Object.assign(w, { k, a: a + da * ahead, lean: this.rand() * TAU, swing: lerp(3, 5.5, this.rand()), turn: (this.rand() < 0.5 ? 1 : -1) * lerp(0.55, 0.85, this.rand()) }); for (const s of this.list) if (s.string === r) s.gone = false; }
  private place(): void { const c = { x: 0, y: 0, z: 0 }; for (const s of this.list) { if (s.gone) { s.y = -999; continue; } const w = this.rows[s.string], da = this.S.run(w.k, w.a).da, a = w.a + da * s.i * 5.2; this.S.at(w.k, a, c); const r = this.S.run(w.k, a), f = Math.hypot(r.x, r.z) || 1, t = w.lean + w.turn * s.i, u = Math.sin(t) * w.swing, v = Math.cos(t) * w.swing * 0.6 + 0.4 * Math.sin(this.clock * 1.4 + s.seed); s.x = c.x + (r.z / f) * u; s.z = c.z - (r.x / f) * u; s.y = c.y + v; } }
  /** `me` is whoever feeds here. A string that is behind, or eaten up, comes again further ahead. */
  update(dt: number, me: P & { k: number; a: number }): void {
    this.clock += dt; this.rows.forEach((w, r) => { const da = this.S.run(w.k, w.a).da; w.a += da * FLOW * 0.38 * dt; const own = this.list.filter((s) => s.string === r), here = this.S.near(w.k, me), past = wrapAngle(here.a - (w.a + da * PER * 5.2)) / da; if (own.every((s) => s.gone) || (past > 20 && past < 400) || (past < -230 && past > -400)) this.put(r, this.rand() < 0.62 && me.k >= 0 ? me.k : Math.floor(this.rand() * this.S.list.length), this.rand() < 0.62 && me.k >= 0 ? me.a : here.a, 70 + this.rand() * 60); }); this.place();
  }
  eat(m: P, r: number): Speck | null { for (const s of this.list) if (!s.gone && gap(s, m) < r) { s.gone = true; return s; } return null; }
  /** The next one worth steering for: close, and not behind. */
  next(p: P, way: P): Speck | null { let best: Speck | null = null, n = 1e9; for (const s of this.list) { if (s.gone) continue; const d = gap(s, p), on = ((s.x - p.x) * way.x + (s.y - p.y) * way.y + (s.z - p.z) * way.z) / Math.max(d, 1e-3), k = d * (on > 0.3 ? 1 : 3.5); if (k < n) { n = k; best = s; } } return best; }
}
/** A small fish that holds its place in a current, head into it, and snaps at what drifts past: for a drifter the one thing to steer clear of. */
export interface Sitter extends P { k: number; a: number; yaw: number; length: number; state: 'hold' | 'aim' | 'snap' | 'sated'; left: number; from: P; to: P; off: number; phase: number }
export class Sitters {
  readonly list: Sitter[] = []; private S: Streams; private rand: () => number;
  constructor(S: Streams, count = 4, rand: () => number = Math.random) { this.S = S; this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 0, y: -999, z: 0, k: i % S.list.length, a: 0, yaw: 0, length: 8, state: 'hold', left: 0, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, off: 0, phase: rand() * 9 }); }
  gather(k: number, a: number): void { this.list.forEach((f, i) => this.put(f, (k + i) % this.S.list.length, a, 150 + i * 30)); }
  private put(f: Sitter, k: number, a: number, ahead: number): void { f.k = k; f.a = a + this.S.run(k, a).da * ahead; f.off = this.rand() * TAU; f.state = 'hold'; f.left = 0; }
  private home(f: Sitter): P { const c = this.S.at(f.k, f.a), r = this.S.run(f.k, f.a); f.yaw = Math.atan2(-r.x, -r.z); return { x: c.x + Math.sin(f.off) * 4 * r.z, y: c.y + Math.cos(f.off) * 3, z: c.z - Math.sin(f.off) * 4 * r.x }; }
  /** Returns what happens to the one who drifts past. */
  update(dt: number, me: P & { length: number; k: number; a: number }, open: boolean): { what: 'aim' | 'bite' | 'miss'; who: Sitter } | null {
    let word: { what: 'aim' | 'bite' | 'miss'; who: Sitter } | null = null; for (const f of this.list) {
      const h = this.home(f), d = gap(h, me); f.phase += dt * (f.state === 'snap' ? 26 : 9);
      if (f.state === 'hold') { f.x = h.x; f.y = h.y + 0.6 * Math.sin(f.phase * 0.2); f.z = h.z; const here = this.S.near(f.k, me), past = wrapAngle(here.a - f.a) / this.S.run(f.k, f.a).da; if ((past > 45 && past < 420) || (past < -260 && past > -420)) this.put(f, me.k >= 0 && this.rand() < 0.6 ? me.k : f.k, me.k >= 0 ? me.a : here.a, 110 + this.rand() * 80); if (open && d < 17) { f.state = 'aim'; f.left = 0.85 * mode.warn; word = { what: 'aim', who: f }; } }
      else if (f.state === 'aim') { f.yaw = Math.atan2(me.x - f.x, me.z - f.z); if ((f.left -= dt) <= 0) { f.state = 'snap'; f.left = 0.45; f.from = { x: f.x, y: f.y, z: f.z }; const k = clamp(13 / Math.max(d, 1), 0, 1.25); f.to = { x: f.x + (me.x - f.x) * k, y: f.y + (me.y - f.y) * k, z: f.z + (me.z - f.z) * k }; } }
      else if (f.state === 'snap') { f.left -= dt; const t = smooth(0, 1, 1 - f.left / 0.45); f.x = lerp(f.from.x, f.to.x, t); f.y = lerp(f.from.y, f.to.y, t); f.z = lerp(f.from.z, f.to.z, t); f.yaw = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z); const m = { x: f.x + Math.sin(f.yaw) * 4, y: f.y, z: f.z + Math.cos(f.yaw) * 4 }; if (open && gap(m, me) < 1.9 + me.length * 0.2) { word = { what: 'bite', who: f }; f.state = 'sated'; f.left = 9; } else if (f.left <= 0) { word = { what: 'miss', who: f }; f.state = 'sated'; f.left = 7; } }
      else { f.left -= dt; f.x = damp(f.x, h.x, 1.6, dt); f.y = damp(f.y, h.y, 1.6, dt); f.z = damp(f.z, h.z, 1.6, dt); if (f.left <= 0) f.state = 'hold'; }
    } return word;
  }
}

// ---- The toothed organ ----------------------------------------------------------------------------------------------------------------------------

/** How far it shoots out. */ export const range = (length: number): number => 2.6 + 1.25 * length;
/** A shot takes a moment to reach its end, and a catch has to be reeled in; after a miss the organ hangs out limp and has to be pulled back first. */
export class Shot {
  state: 'ready' | 'out' | 'reel' | 'limp' = 'ready'; t = 0; /** How far it is out, in cm. */ out = 0; way: P = { x: 0, y: 0, z: 1 }; far = 0; held: Darter | null = null; /** How much longer than usual a catch takes to reel in. */ slow = 1;
  get busy(): boolean { return this.state !== 'ready'; }
  fire(way: P, far: number): boolean { if (this.busy) return false; this.state = 'out'; this.t = 0; this.way = { ...way }; this.far = far; return true; }
  drop(): void { if (this.held) this.held.held = false; this.held = null; this.state = 'ready'; this.out = 0; }
  tip(m: P): P { return { x: m.x + this.way.x * this.out, y: m.y + this.way.y * this.out, z: m.z + this.way.z * this.out }; }
  /** `take` says whom the tip meets. Returns 'hit', 'miss' or 'fed' at the moment it happens. */
  update(dt: number, mouth: P, facing: P, take: (tip: P) => Darter | null): 'hit' | 'miss' | 'fed' | null {
    this.t += dt; if (this.state === 'out') { const was = this.out; this.out = this.far * smooth(0, 1, Math.min(1, this.t / 0.17)); for (let i = 1; i <= 3; i++) { const d = lerp(was, this.out, i / 3), got = take({ x: mouth.x + this.way.x * d, y: mouth.y + this.way.y * d, z: mouth.z + this.way.z * d }); if (got) { got.held = true; this.held = got; this.out = d; this.far = d; this.state = 'reel'; this.t = 0; return 'hit'; } } if (this.t >= 0.17) { this.state = 'limp'; this.t = 0; return 'miss'; } return null; }
    if (this.state === 'limp') { const k = 1 - Math.exp(-1.5 * dt); this.way.y -= 0.9 * dt; this.turn(facing, k); this.out = this.far * (1 - smooth(0.35, LIMP, this.t)); if (this.t >= LIMP) this.drop(); return null; }
    if (this.state === 'reel') { this.turn(facing, 1 - Math.exp(-3 * dt)); this.out = this.far * (1 - smooth(0.1, REELS * this.slow, this.t)); const c = this.held!, q = this.tip(mouth), s = Math.sin(this.t * 19) * 0.35 * (1 - this.t / (REELS * this.slow)); c.x = q.x + this.way.z * s; c.y = q.y; c.z = q.z - this.way.x * s; c.yaw = Math.atan2(this.way.x, this.way.z) + 1.3 + s; c.phase += dt * 22; if (this.t >= REELS * this.slow) { c.held = false; c.gone = 9; c.y = -999; this.held = null; this.state = 'ready'; this.out = 0; return 'fed'; } } return null;
  }
  private turn(f: P, k: number): void { const w = this.way; w.x += (f.x - w.x) * k; w.y += (f.y - w.y) * k; w.z += (f.z - w.z) * k; const l = Math.hypot(w.x, w.y, w.z) || 1; w.x /= l; w.y /= l; w.z /= l; }
}
export const LIMP = 1.5, /** Reeling in takes longer the fuller it is. */ REELS = 1.05;

// ---- Conodont animals -----------------------------------------------------------------------------------------------------------------------------

/** One conodont animal. It darts, then pauses for a moment, and that is when it can be hit. */
export interface Darter extends P { length: number; yaw: number; pitch: number; phase: number; speed: number; state: 'pause' | 'dart'; left: number; held: boolean; gone: number; seed: number; off: P; /** Seconds for which it is dazed or lost, outside the swarm. */ stray: number }
const made = (rand: () => number): Darter => ({ x: 0, y: -999, z: 0, length: 2, yaw: rand() * TAU, pitch: 0, phase: rand() * 9, speed: 0, state: 'pause', left: rand() * 2, held: false, gone: 0, seed: rand(), off: { x: rand() * 2 - 1, y: rand() * 2 - 1, z: rand() * 2 - 1 }, stray: 0 });
/** The one a mouth would hit if it shot now: in reach, and roughly straight ahead. */
export function inSight(list: readonly Darter[], m: P, yaw: number, far: number, wide = 0.62): Darter | null { let best: Darter | null = null, n = 1e9; for (const c of list) { if (c.held || c.gone > 0) continue; const d = gap(c, m), off = Math.abs(wrapAngle(Math.atan2(c.x - m.x, c.z - m.z) - yaw)); if (d > far + c.length * 0.3 || Math.abs(c.y - m.y) > d * 0.75 + 0.6 || (off > wide && Math.hypot(c.x - m.x, c.z - m.z) > 1.2)) continue; const k = d + off * 6 + (c.state === 'dart' ? 3 : 0); if (k < n) { n = k; best = c; } } return best; }
/** Single ones, here and there in open water. */
export class Loners {
  readonly list: Darter[]; private rand: () => number;
  constructor(count = 9, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => made(rand)); }
  gather(me: P, size: number): void { this.list.forEach((c, i) => { c.length = size * lerp(0.9, 1.15, c.seed); c.held = false; c.gone = 0; this.put(c, me, 16 + i * 5, 26 + i * 6); }); }
  private put(c: Darter, me: P, near: number, far: number): void { const a = this.rand() * TAU, d = lerp(near, far, this.rand()); c.x = me.x + Math.sin(a) * d; c.z = me.z + Math.cos(a) * d; c.y = between(c.x, c.z, me.y + (this.rand() - 0.5) * 12); c.state = 'pause'; c.left = 0.5 + this.rand(); }
  update(dt: number, me: P & { length: number; /** How much it stirs the water: its speed in cm/s. */ stir: number }): void {
    for (const c of this.list) { if (c.held) continue; if (c.gone > 0) { if ((c.gone -= dt) <= 0) this.put(c, me, 50, 75); continue; } const d = gap(c, me); if (d > 95) { this.put(c, me, 45, 75); continue; } dart(c, dt, me, d, this.rand, d < 2.2 + me.length * 0.45 + me.stir * 0.13); c.y = between(c.x, c.z, c.y); }
  }
}
/** Darts off when it is scared, or just because. The pause after a dart is long enough to come up and shoot. */
function dart(c: Darter, dt: number, me: P, d: number, rand: () => number, scared: boolean): void {
  c.left -= dt; if (c.state === 'pause') { c.speed = damp(c.speed, 1.2, 5, dt); if (c.left <= 0 || (scared && c.left < 1.5)) { c.state = 'dart'; c.left = lerp(0.35, 0.6, rand()); c.yaw += scared ? clamp(wrapAngle(Math.atan2(c.x - me.x, c.z - me.z) + (rand() - 0.5) * 1.5 - c.yaw), -2.4, 2.4) : (rand() - 0.5) * 2.4; c.pitch = (rand() - 0.5) * 0.5; } } else { c.speed = damp(c.speed, scared ? 34 : 24, 14, dt); if (c.left <= 0) { c.state = 'pause'; c.left = lerp(1.9, 3.2, rand()) * (d < 20 ? 1 : 0.8); } }
  const f = Math.cos(c.pitch) * c.speed * dt; c.x += Math.sin(c.yaw) * f; c.z += Math.cos(c.yaw) * f; c.y += Math.sin(c.pitch) * c.speed * dt; c.phase += dt * (3 + c.speed * 0.8);
}
/** A ball of many. In the thick of it nobody can be picked out; whoever was knocked loose by a fish can. */
export class Swarm {
  readonly list: Darter[]; readonly at: P = { x: 0, y: 20, z: -140 }; private way = 0; private clock = 0; private rand: () => number; readonly wide = 9;
  constructor(count = 64, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => made(rand)); }
  gather(me: P, size: number): void { const a = this.rand() * TAU; Object.assign(this.at, { x: me.x + Math.sin(a) * 42, z: me.z + Math.cos(a) * 42 }); this.at.y = between(this.at.x, this.at.z, me.y); this.list.forEach((c) => { c.length = size * lerp(0.9, 1.15, c.seed); c.held = false; c.gone = 0; c.stray = 0; const h = this.home(c); c.x = h.x; c.y = h.y; c.z = h.z; }); for (let i = 0; i < 2; i++) this.loose(this.list[i], this.at, 2.5); }
  private home(c: Darter): P { const a = this.clock * (0.5 + 0.5 * c.seed) + c.seed * 40, l = Math.hypot(c.off.x, c.off.y, c.off.z) || 1, r = this.wide * (0.35 + 0.65 * c.seed) / l, x = c.off.x * r, z = c.off.z * r, s = Math.sin(a), k = Math.cos(a); return { x: this.at.x + x * k + z * s, y: this.at.y + c.off.y * r * 0.7 + Math.sin(a * 1.7) * 1.2, z: this.at.z - x * s + z * k }; }
  private loose(c: Darter, from: P, seconds: number): void { c.stray = seconds; c.state = 'dart'; c.left = 0.55; c.yaw = Math.atan2(c.x - from.x, c.z - from.z) + (this.rand() - 0.5) * 1.1; c.pitch = (this.rand() - 0.5) * 0.7; }
  /** A fish tore through here. */
  burst(from: P): void { let n = 0; for (const c of this.list) if (c.gone <= 0 && !c.held && gap(c, from) < 9 && n < 12 && c.stray <= 0) { this.loose(c, from, lerp(5, 9, this.rand())); n++; } }
  get strays(): Darter[] { return this.list.filter((c) => c.stray > 0 && c.gone <= 0 && !c.held); }
  update(dt: number, me: P & { length: number; stir: number }): void {
    this.clock += dt; const A = this.at, d = gap(A, me); if (d > 150) { this.gather(me, this.list[0].length / lerp(0.9, 1.15, this.list[0].seed)); return; }
    this.way += Math.sin(this.clock * 0.13) * 0.25 * dt; const out = Math.hypot(A.x - MID.x, A.z - MID.z); if (out > 170) this.way += clamp(wrapAngle(Math.atan2(MID.x - A.x, MID.z - A.z) - this.way), -0.6, 0.6) * dt; A.x += Math.sin(this.way) * 3.4 * dt; A.z += Math.cos(this.way) * 3.4 * dt; A.y = damp(A.y, between(A.x, A.z, 20 + 7 * Math.sin(this.clock * 0.16)), 0.6, dt);
    for (const c of this.list) { if (c.held) continue; if (c.gone > 0) { if ((c.gone -= dt) <= 0) { const h = this.home(c); c.x = h.x; c.y = h.y; c.z = h.z; } continue; }
      if (c.stray > 0) { c.stray -= dt; const e = gap(c, me); dart(c, dt, me, e, this.rand, e < 1.6 + me.length * 0.35 + me.stir * 0.08); c.y = between(c.x, c.z, c.y); continue; }
      const h = this.home(c), away = gap(h, me) < 4 + me.length * 0.8 ? 1 : 0, l = gap(h, me) || 1; if (away) { h.x += ((h.x - me.x) / l) * 7; h.y += ((h.y - me.y) / l) * 5; h.z += ((h.z - me.z) / l) * 7; } const dx = h.x - c.x, dy = h.y - c.y, dz = h.z - c.z, far = Math.hypot(dx, dy, dz), v = Math.min(far * 2.4, 30) * dt / Math.max(far, 1e-3); c.x += dx * v; c.y += dy * v; c.z += dz * v; c.speed = far * 2.4; if (far > 0.3) c.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - c.yaw), -6 * dt, 6 * dt); c.pitch = damp(c.pitch, clamp(Math.atan2(dy, Math.hypot(dx, dz) + 1), -0.5, 0.5), 4, dt); c.phase += dt * (4 + Math.min(20, far * 3)); c.state = 'dart';
    }
  }
}

/** A Falcatus that takes an interest: it comes, lines up, and rushes. Whoever hangs still with a folded fin is lost to it, and a dash aside makes it miss. */
export class Rusher implements P {
  x = 0; y = -999; z = 0; yaw = 0; pitch = 0; speed = 0; phase = 0; turn = 0; readonly length = 25; state: 'away' | 'come' | 'aim' | 'rush' | 'leave' = 'away'; left = 14; line: P = { x: 0, y: 0, z: 1 }; private lost = 0; private side = 1; private rand: () => number; private bit = false;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  rest(seconds: number): void { this.state = 'away'; this.left = seconds; this.y = -999; }
  get here(): boolean { return this.state !== 'away'; }
  /** `at` is whom it is after, and `hidden` whether that one hangs still and folded. `pause` is how long it stays away. Returns what it does, at the moment it does it. */
  update(dt: number, at: P, size: number, hidden: boolean, pause: number): 'come' | 'aim' | 'rush' | 'hit' | 'past' | 'lost' | null {
    if (this.state === 'away') { if ((this.left -= dt) > 0) return null; const a = this.rand() * TAU; this.side = this.rand() < 0.5 ? 1 : -1; this.x = at.x + Math.sin(a) * 130; this.z = at.z + Math.cos(a) * 130; this.y = between(this.x, this.z, at.y + 8); this.yaw = a + Math.PI; this.speed = 30; this.state = 'come'; this.left = 9; this.lost = 0; return 'come'; }
    const dx = at.x - this.x, dy = at.y - this.y, dz = at.z - this.z, d = Math.hypot(dx, dy, dz), to = Math.atan2(dx, dz); let word: ReturnType<Rusher['update']> = null; let want = to, v = 34; this.left -= dt; this.lost = hidden ? this.lost + dt : Math.max(0, this.lost - dt * 2);
    if (this.state === 'come') { want = to + this.side * smooth(80, 52, d) * 1.5; v = d > 90 ? 62 : 36; this.y = damp(this.y, between(this.x, this.z, at.y + 4), 1.2, dt); if (this.lost > 1.5 && d < 110) { word = 'lost'; this.leave(); } else if ((this.left <= 4.5 && d < 70) || this.left <= 0) { this.state = 'aim'; this.left = 1.25 * mode.warn; word = 'aim'; } }
    else if (this.state === 'aim') { v = 5; this.y = damp(this.y, at.y, 2.4, dt); if (this.lost > 1.1) { word = 'lost'; this.leave(); } else if (this.left <= 0) { const l = d || 1; this.line = { x: dx / l, y: dy / l, z: dz / l }; this.state = 'rush'; this.left = (d + 45) / 150; this.bit = false; word = 'rush'; } }
    else if (this.state === 'rush') { want = Math.atan2(this.line.x, this.line.z); v = 150; this.yaw = want; this.speed = Math.max(this.speed, 110); const m = { x: this.x + this.line.x * 11, y: this.y + this.line.y * 11, z: this.z + this.line.z * 11 }; if (!this.bit && gap(m, at) < 3.2 + size * 0.28) { this.bit = true; word = 'hit'; } else if (this.left <= 0) { word = this.bit ? null : 'past'; this.leave(); } }
    else { want = to + Math.PI; v = 60; if (this.left <= 0 || d > 170) { this.rest(pause * lerp(0.8, 1.2, this.rand())); return null; } }
    const off = wrapAngle(want - this.yaw); this.turn = damp(this.turn, clamp(off * 3.4, -3.4, 3.4), 7, dt); if (this.state !== 'rush') this.yaw += this.turn * dt; this.speed = damp(this.speed, v, this.state === 'rush' ? 9 : 2.6, dt); if (this.state === 'rush') { this.x += this.line.x * this.speed * dt; this.y += this.line.y * this.speed * dt; this.z += this.line.z * this.speed * dt; this.y = Math.max(bed(this.x, this.z) + 4, this.y); } else { this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = Math.max(bed(this.x, this.z) + 6, this.y); }
    this.pitch = damp(this.pitch, this.state === 'rush' || this.state === 'aim' ? Math.asin(clamp(dy / Math.max(d, 1), -0.7, 0.7)) : 0, 4, dt); this.phase += dt * (3 + this.speed * 0.13); return word;
  }
  private leave(): void { this.state = 'leave'; this.left = 5; }
}

// ---- The one pass ---------------------------------------------------------------------------------------------------------------------------------

/** How long the swarm is, in cm, how fast it swims at first, and how much of the mouthpart's strength a miss costs. */
export const LONG = 420, SPEED = 17, TIRE = 0.3;
/** The great swarm: thousands stream past once between the surface and the bad water that rises below. Now and then all of them swerve together, and then every shot goes wide. */
export class Pass {
  readonly list: Darter[]; private a = 0; private S = { R: 150, A: 12, n: 2 }; private clock = 0; /** The height of the bad water. */ top = LOW; /** 0 to 1 while they swerve. */ swerve = 0; /** Seconds until they do, once the first of them twitch. */ due = -1; private next = 5; private turned = 1; private rand: () => number; /** How strong the mouthpart is, 0 to 1. */ strong = 1; run = 0; over = false; fed = 0; /** How many swarms got away. After each, the next one is a little slower. */ tries = 0; /** Seconds since it began. */ time = 0; /** It swims faster and faster, until nobody of this size keeps up. */ get pace(): number { return (SPEED - 1.2 * Math.min(4, this.tries)) + 0.14 * Math.max(0, this.time - 12); }
  constructor(count = 300, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => made(rand)); }
  /** The middle of their way, at a distance along it from where it begins. */
  at(s: number): P { const a = this.a + s / this.S.R, r = this.S.R + this.S.A * Math.sin(this.S.n * a), x = MID.x + Math.sin(a) * r, z = MID.z + Math.cos(a) * r, low = Math.max(this.top + 15, bed(x, z) + 26); return { x, y: clamp(lerp(24, 52, smooth(-30, 30, this.top)) + 6 * Math.sin(s / 46), low, SURFACE - 21), z }; }
  yaw(s: number): number { const a = this.at(s - 2), b = this.at(s + 2); return Math.atan2(b.x - a.x, b.z - a.z); }
  /** It begins behind somebody who waits here, and comes up. */
  begin(me: P, fed: number, size = 3.3): void { this.a = Math.atan2(me.x - MID.x, me.z - MID.z); this.run = -34; this.time = 0; this.fed = fed; this.over = false; this.strong = 1; this.swerve = 0; this.due = -1; this.next = 5; this.top = LOW + 22; this.list.forEach((c, i) => { c.length = size * lerp(0.85, 1.15, c.seed); c.held = false; c.gone = 0; c.off.z = -((i + c.seed) / this.list.length) * LONG; this.place(c, 1); }); }
  private place(c: Darter, k: number): void { const s = this.run + c.off.z, m = this.at(s), yaw = this.yaw(s), w = 6.5 + 2.5 * Math.sin(s / 31), q = this.clock * (0.7 + 0.5 * c.seed) + c.seed * 50, u = (c.off.x * 0.9 + 0.25 * Math.sin(q)) * w + this.turned * 8 * this.swerve * (0.5 + c.seed), v = (c.off.y * 0.75 + 0.2 * Math.cos(q * 1.3)) * w + 4 * this.swerve * Math.sin(c.seed * 30); const x = m.x + Math.cos(yaw) * u, y = Math.min(m.y + v, SURFACE - 12), z = m.z - Math.sin(yaw) * u; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.z += (z - c.z) * k; c.yaw = yaw + 0.25 * Math.sin(q) + this.turned * 0.9 * Math.sin(Math.PI * this.swerve) * (k < 1 ? 1 : 0); }
  /** Where the last of them are, seen from somebody: above 0 there are more to come. */
  behind(me: P): number { const s = wrapAngle(Math.atan2(me.x - MID.x, me.z - MID.z) - this.a) * this.S.R, all = TAU * this.S.R; let best = 1e9, v = 0; for (const t of [s - all, s, s + all, s + 2 * all]) { const k = Math.abs(t - (this.run - LONG / 2)); if (k < best) { best = k; v = t - (this.run - LONG); } } return v; }
  update(dt: number, me: P): 'swerve' | 'passed' | null {
    if (this.over) { this.clock += dt; this.run += this.pace * 1.4 * dt; for (const c of this.list) { if (c.held || c.gone > 0) continue; this.place(c, 1 - Math.exp(-6 * dt)); c.phase += dt * 12; } return null; }
    this.clock += dt; this.time += dt; this.run += this.pace * dt; let word: 'swerve' | 'passed' | null = null; this.top = lerp(LOW + 22, 34, smooth(0, 1, clamp(this.time / 75))) + 2 * Math.sin(this.clock * 0.8); this.strong = clamp(this.strong + dt * 0.035);
    if (this.due >= 0) { if ((this.due -= dt) < 0) { this.swerve = 1e-3; this.turned = this.rand() < 0.5 ? -1 : 1; word = null; } } else if (this.swerve > 0) { this.swerve += dt / 1.6; if (this.swerve >= 1) { this.swerve = 0; this.next = 2.8 + this.rand() * 1.8; } } else if ((this.next -= dt) <= 0) { this.due = 0.55 * mode.warn; word = 'swerve'; }
    for (const c of this.list) { if (c.held) continue; if (c.gone > 0) continue; this.place(c, 1 - Math.exp(-(this.swerve > 0 ? 9 : 5) * dt)); c.phase += dt * (9 + 12 * (this.swerve > 0 ? 1 : 0)); c.state = this.swerve > 0 ? 'dart' : 'pause'; c.speed = this.pace; }
    if (this.behind(me) < -26) { this.over = true; return 'passed'; } return word;
  }
  /** Shots go wide while they swerve. */ get wild(): boolean { return this.swerve > 0.04 && this.swerve < 0.8; }
  missed(): void { this.strong = clamp(this.strong - TIRE); }
  /** A catch, which tires it a little too. */ caught(): void { this.fed++; this.strong = clamp(this.strong - 0.07); }
}
