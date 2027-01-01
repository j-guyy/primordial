import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { locked, mode } from './mode.ts';

/**
 * The open sea over Cleveland as rules, with nothing drawn: bright water on top, black water without oxygen below, logs that drift with a garden hanging from them, schools of small fish, and hunters of many sizes.
 * ONE UNIT IS TEN CENTIMETRES here, because the largest animals are four metres long. Times are seconds, heights are measured from halfway down the clear water.
 * Known: the black shale with the chemical traces of bacteria that need both light and poison water (so the dead water reached up to where there was still light), the animals, and logs in the shale.
 * How deep the sea was, how high the dead water stood, and every speed below are our guess.
 */
export const SEA = 900, SURFACE = 130, LID = -70, BED = -185, FULL = 34;
/** Nobody is seen who comes from this far below, in the dusk over the dead water: the steepness of the look down at which a fish loses a dark back against the dark. */
const STEEP = 0.62;
export type P = { x: number; y: number; z: number };
export const DUNK_STAGES: Stage[] = [{ name: 'Young', length: 4, food: 7 }, { name: 'Half grown', length: 14, food: 6 }, { name: 'Nearly grown', length: 26, food: 5 }, { name: 'Grown', length: FULL, food: 8 }, { name: 'Fed for weeks', length: FULL, food: 0 }], /** The size at which it takes on the giant. */ GREAT = 3;
/** How a length is written. */
export const metres = (l: number): string => (l < 9.95 ? `${Math.round(l * 10)} cm` : `${(l / 10).toFixed(1)} m`);

/** Soft black mud, almost flat: low swells, and here and there a shallow scour. */
export function bed(x: number, z: number): number { const X = x + 20000, Z = z + 20000; return BED + (fbm(X / 260, Z / 260, 2, 5) - 0.5) * 26 + (fbm(X / 47, Z / 47, 2, 15) - 0.5) * 5 + (fbm(X / 9, Z / 9, 2, 25) - 0.5) * 0.9; }
export const gap = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Anybody that swims. */
export interface Swim extends P { yaw: number; pitch: number; turn: number; speed: number; vy: number; phase: number; length: number }
export const swim = (length = 1): Swim => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, turn: 0, speed: 0, vy: 0, phase: 0, length });
/** Swims on towards a direction and a height. Nobody turns or stops at once, and the bigger it is the slower it does both. */
export function steer(b: Swim, dt: number, way: number, high: number, v: number, rate: number, quick = 3.5): void {
  const off = wrapAngle(way - b.yaw); b.turn = damp(b.turn, clamp(off * 2.6, -rate, rate), quick, dt); b.yaw = wrapAngle(b.yaw + b.turn * dt); b.speed = damp(b.speed, v * Math.max(0.5, Math.cos(off)), quick * 0.7, dt);
  const climb = 4 + b.speed * 0.75; b.vy = damp(b.vy, clamp((high - b.y) * 1.5, -climb, climb), quick * 0.8, dt); const c = Math.sqrt(Math.max(0.25, 1 - (b.vy / Math.max(b.speed, climb)) ** 2 * 0.75)); b.x += Math.sin(b.yaw) * b.speed * c * dt; b.z += Math.cos(b.yaw) * b.speed * c * dt; b.y += b.vy * dt;
  b.pitch = damp(b.pitch, clamp(Math.atan2(b.vy, Math.max(b.speed * c, 3)), -0.95, 0.95), 5, dt); b.phase += dt * (1.3 + (2.6 * b.speed) / (b.length + 3));
}
export const mouthOf = (b: Swim): P => { const c = Math.cos(b.pitch), L = b.length * 0.45; return { x: b.x + Math.sin(b.yaw) * L * c, y: b.y + Math.sin(b.pitch) * L, z: b.z + Math.cos(b.yaw) * L * c }; };

/** Whoever others have to look out for. */
export interface Feared extends P { length: number; speed: number; /** Goes after this one and nobody else, so the rest hardly mind it. */ after?: unknown }
/** Whether an animal notices another that comes near. It sees dark shapes against the light, but not a dark back against the black below, until that is very close or rushes up. */
export function notices(by: P, who: Feared, wary: number): boolean {
  const dx = who.x - by.x, dy = by.y - who.y, dz = who.z - by.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); if (d > wary) return false; if (dy > 7 && dy > flat * STEEP) return d < 5 + who.length * 0.55 + who.speed * 0.11; return true;
}

// ---- Logs ------------------------------------------------------------------------------------------------------------------------------------------
/** A tree trunk afloat, with sea lilies and shells hanging from it. `long` and `r` are its length and how thick it is. */
export interface Log extends P { yaw: number; spin: number; long: number; r: number; hangs: number; form: number; seed: number }
export class Logs {
  readonly list: Log[] = []; private clock = 0; private rand: () => number;
  constructor(count = 7, rand: () => number = Math.random) { this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 1e5, y: SURFACE - 3, z: 1e5, yaw: 0, spin: 0, long: 70, r: 3.6, hangs: 18, form: i % 3, seed: rand() * 9 }); }
  private settle(l: Log, me: { x: number; z: number }, near: number, far: number): void { for (let k = 0; k < 40; k++) { const a = this.rand() * 6.283, d = lerp(near, far, Math.sqrt(this.rand())); l.x = me.x + Math.cos(a) * d; l.z = me.z + Math.sin(a) * d; if (Math.hypot(l.x, l.z) < SEA * 1.02 && this.list.every((o) => o === l || Math.hypot(o.x - l.x, o.z - l.z) > 130 - k)) break; } l.long = lerp(62, 104, this.rand()); l.r = l.long * lerp(0.042, 0.052, this.rand()); l.hangs = lerp(17, 25, this.rand()); l.yaw = this.rand() * 6.283; l.spin = (this.rand() - 0.5) * 0.02; l.y = SURFACE - l.r * 0.55; }
  gather(me: { x: number; z: number }, far: number): void { for (const l of this.list) l.x = l.z = 1e5; this.list.forEach((l, i) => (i ? this.settle(l, me, 130, far) : this.settle(l, me, 48, 62))); }
  /** How far inside the hanging garden of a log a point is, or 0. */
  shade(p: P): { cover: number; log: Log | null } { let cover = 0, log: Log | null = null; for (const l of this.list) { const dx = p.x - l.x, dz = p.z - l.z, s = Math.sin(l.yaw), c = Math.cos(l.yaw), along = Math.abs(dx * s + dz * c), off = Math.abs(dx * c - dz * s), k = Math.min(l.long * 0.5 + 2 - along, l.r + 9 - off, p.y - (SURFACE - l.hangs - 15)); if (k > cover) { cover = k; log = l; } } return { cover, log }; }
  nearest(p: P): Log { return this.list.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)); }
  update(dt: number, me: { x: number; z: number }, far: number): void { this.clock += dt; for (const l of this.list) { const w = this.clock * 0.05 + l.seed; l.x += (1.8 + Math.sin(w)) * dt; l.z += Math.cos(w * 0.8) * 1.4 * dt; l.yaw += l.spin * dt; l.y = SURFACE - l.r * 0.55 + Math.sin(this.clock * 0.55 + l.seed * 3) * 0.7; if (Math.hypot(l.x - me.x, l.z - me.z) > far * 1.25) this.settle(l, me, far * 1.02, far * 1.18); } }
}

// ---- Schools of small fish ------------------------------------------------------------------------------------------------------------------------
export interface Fish extends Swim { gone: number; held: boolean; off: P; seed: number; school: School; /** It was near the jaws when they shut, and darts off by itself. */ flash: number; way: number }
export interface School extends Swim { fear: number; /** Packed into a ball, 0 to 1. */ pack: number; /** How much room that ball takes, for a very large one. */ swell: number; /** Held in place by the life being played: it neither flees nor wanders. */ held: boolean; wait: number; goal: P; list: Fish[]; /** Seconds since it was last frightened. */ calm: number; seed: number }
/** How far apart they keep, and how fast a frightened school is. */
const ROOM = 15, RUN = 54;
export class Schools {
  readonly list: School[]; private rand: () => number; private clock = 0; /** After some misses in a row they notice less and flee less far. */ eager = false;
  constructor(count = 3, each = 40, rand: () => number = Math.random) {
    this.rand = rand; this.list = Array.from({ length: count }, () => ({ ...swim(8), fear: 0, pack: 0, swell: 1, held: false, wait: 0, calm: 9, seed: rand() * 9, goal: { x: 0, y: 0, z: 0 }, list: [] as Fish[] })); for (const s of this.list) for (let i = 0; i < each; i++) { const a = rand() * 6.283, u = rand() * 2 - 1, r = Math.cbrt(rand()), q = Math.sqrt(1 - u * u); s.list.push({ ...swim(lerp(1.15, 1.75, rand())), gone: 0, held: false, off: { x: Math.cos(a) * q * r, y: u * r * 0.55, z: Math.sin(a) * q * r * 1.25 }, seed: rand() * 9, school: s, flash: 0, way: 0 }); }
  }
  *all(): Generator<Fish> { for (const s of this.list) yield* s.list; }
  private aim(s: School, me: P, near: number, far: number): void { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()); let x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; const k = Math.hypot(x, z) / (SEA * 0.85); if (k > 1) { x /= k; z /= k; } s.goal = { x, y: lerp(6, 82, this.rand()), z }; s.wait = 9 + this.rand() * 8; }
  private put(f: Fish): void { const s = f.school; Object.assign(f, { x: s.x + f.off.x * ROOM, y: s.y + f.off.y * ROOM, z: s.z + f.off.z * ROOM, yaw: s.yaw, pitch: 0, speed: 14, gone: 0, held: false, flash: 0 }); }
  /** The first school swims close by, above the player's height, so that a life starts under a meal. */
  gather(me: P, far: number): void { this.list.forEach((s, i) => { const a = this.rand() * 6.283, d = i ? lerp(150, far * 0.8, this.rand()) : 66; s.x = me.x + Math.cos(a) * d; s.z = me.z + Math.sin(a) * d; s.y = i ? lerp(10, 80, this.rand()) : Math.min(84, me.y + 26); s.fear = 0; s.calm = 9; this.aim(s, me, 20, 110); if (!i) s.goal.y = s.y; for (const f of s.list) this.put(f); }); }
  scare(s: School, from: P): void { if (s.fear < 0.8) s.yaw = s.yaw + clamp(wrapAngle(Math.atan2(s.x - from.x, s.z - from.z) - s.yaw), -1.5, 1.5); s.fear = this.eager ? 1.2 : 2; s.calm = 0; }
  /** Those near a mouth that shut beside them shoot off to all sides. */
  burst(at: P, r: number): void { for (const f of this.all()) if (f.gone <= 0 && gap(f, at) < r) { f.flash = 0.55 + this.rand() * 0.5; f.way = Math.atan2(f.x - at.x, f.z - at.z) + (this.rand() - 0.5) * 1.4; } }
  take(f: Fish): void { f.held = false; f.gone = 24 + this.rand() * 14; }
  nearest(p: P, reach: number): Fish | null { let best: Fish | null = null, d = reach; for (const f of this.all()) { if (f.gone > 0 || f.held) continue; const k = gap(f, p); if (k < d) { d = k; best = f; } } return best; }
  update(dt: number, me: P, fears: readonly Feared[], far: number, lid = LID): void {
    this.clock += dt;
    for (const s of this.list) {
      if (!s.held) for (const w of fears) { const wary = (26 + w.length * 1.5 + w.speed * 0.22) * (this.eager ? 0.72 : 1); if (notices(s, w, wary)) this.scare(s, w); } const was = s.fear; s.fear = Math.max(0, s.fear - dt); s.calm += dt; if (was > 0 && s.fear <= 0) this.aim(s, me, 30, 150);
      const dx = s.goal.x - s.x, dz = s.goal.z - s.z; if ((s.wait -= dt) < 0 || Math.hypot(dx, dz) < 14) this.aim(s, me, 20, 150); if (Math.hypot(s.x - me.x, s.z - me.z) > far * 1.1) { const a = this.rand() * 6.283; s.x = me.x + Math.cos(a) * far; s.z = me.z + Math.sin(a) * far; this.aim(s, me, 20, 100); for (const f of s.list) if (!f.held) this.put(f); }
      const run = s.fear > 0; if (s.held) { s.fear = 0; s.speed = 6; } else steer(s, dt, run ? s.yaw : Math.atan2(dx, dz), clamp(run ? s.y + 10 : s.goal.y, lid + 24, SURFACE - 22), run ? RUN * (this.eager ? 0.72 : 1) * smooth(0, 0.7, s.fear) + 16 : 15, 0.55, 3); if (Math.hypot(s.x, s.z) > SEA) s.yaw = Math.atan2(-s.x, -s.z);
      const sn = Math.sin(s.yaw), c = Math.cos(s.yaw), wide = ROOM * lerp(run ? 0.82 : 1, 0.44 * s.swell, s.pack);
      for (const f of s.list) {
        if (f.held) continue; if (f.gone > 0) { if ((f.gone -= dt) <= 0) { if (Math.hypot(s.x - me.x, s.z - me.z) < 170) f.gone = 2; else this.put(f); } continue; }
        // Each keeps its place in the school, and the school breathes and turns like one body.
        const w = this.clock * 0.8 + f.seed, spin = s.pack * this.clock * (1.5 / s.swell) * (s.seed > 4.5 ? 1 : -1), cs = Math.cos(spin), ss = Math.sin(spin), core = 1 - 0.3 * s.pack * (1 - Math.hypot(f.off.x, f.off.y, f.off.z)), ox = (f.off.x * cs - f.off.z * ss) * core, oz = (f.off.x * ss + f.off.z * cs) * core, gx = s.x + (ox * c + oz * sn) * wide + 1.3 * Math.sin(w), gy = s.y + f.off.y * wide * (1 + s.pack * 0.7) + 1.1 * Math.sin(w * 0.8 + 2), gz = s.z + (oz * c - ox * sn) * wide, ax = gx - f.x, az = gz - f.z, d = Math.hypot(ax, az);
        if (f.flash > 0) { f.flash -= dt; steer(f, dt, f.way, f.y + 6 * Math.sin(f.seed * 7), 46, 9, 9); } else { const lead = d < 2.5 ? s.yaw + s.pack * 1.57 : Math.atan2(ax + sn * s.speed * 0.45, az + c * s.speed * 0.45), off = Math.cos(wrapAngle(Math.atan2(ax, az) - s.yaw)); steer(f, dt, lead, gy, clamp(s.speed + s.pack * 12 + (d > 1 ? d * 1.5 * Math.max(-0.5, off) : 0), 5, 74), 5, 8); } f.y = clamp(f.y, lid + 5, SURFACE - 4);
      }
    }
  }
}

// ---- Those that swim alone ------------------------------------------------------------------------------------------------------------------------
/** How one kind lives. `blind`: how many radians either side of its tail it can't see. */
export interface Habit { id: string; count: number; length: [number, number]; high: [number, number]; pace: number; dart: number; tired: number; wary: number; blind: number; turn: number; armour?: boolean; /** Rushes into schools to snatch a fish. */ raids?: boolean }
export const KINDS: Habit[] = [
  { id: 'cladoselache', count: 6, length: [5.5, 8.5], high: [0, 88], pace: 19, dart: 92, tired: 21, wary: 24, blind: 0.72, turn: 1.9 },
  { id: 'gymnotrachelus', count: 5, length: [6, 7.6], high: [-46, 36], pace: 15, dart: 42, tired: 14, wary: 7, blind: 0.5, turn: 1.3, armour: true },
  { id: 'shalestethacanthus', count: 2, length: [13, 15], high: [0, 70], pace: 20, dart: 88, tired: 40, wary: 50, blind: 0.5, turn: 1.3 },
  { id: 'tegeolepis', count: 3, length: [6.5, 9.5], high: [0, 80], pace: 18, dart: 94, tired: 24, wary: 17, blind: 0.5, turn: 1.7, raids: true },
];
export type Mood = 'cruise' | 'dart' | 'tired' | 'limp' | 'stunned';
export interface Loner extends Swim { id: string; how: Habit; slot: number; mood: Mood; left: number; gone: number; held: boolean; goal: P; seed: number; /** Steered by the life being played. */ led: boolean; /** How often it has been bitten. */ hurt: number; way: number; /** The school it is after, and how long until it goes for the next one. */ raid: School | null; rest: number }
export class Loners {
  readonly list: Loner[] = []; private rand: () => number; private clock = 0;
  constructor(kinds: readonly Habit[] = KINDS, share = 1, rand: () => number = Math.random) { this.rand = rand; for (const how of kinds) for (let i = 0; i < Math.max(1, Math.round(how.count * share)); i++) this.list.push({ ...swim(lerp(...how.length, rand())), id: how.id, how, slot: i, mood: 'cruise', left: 0, gone: 0, held: false, goal: { x: 0, y: 0, z: 0 }, seed: rand() * 9, led: false, hurt: 0, way: 0, raid: null, rest: 4 + i * 6 }); }
  private aim(t: Loner, me: P, wide: number): void { const a = this.rand() * 6.283, d = wide * Math.sqrt(this.rand()); let x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; const k = Math.hypot(x, z) / (SEA * 0.92); if (k > 1) { x /= k; z /= k; } t.goal = { x, y: lerp(...t.how.high, this.rand()), z }; }
  private put(t: Loner, me: P, near: number, far: number): void { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()); Object.assign(t, { x: me.x + Math.cos(a) * d, z: me.z + Math.sin(a) * d, y: lerp(...t.how.high, this.rand()), yaw: this.rand() * 6.283, speed: t.how.pace, turn: 0, vy: 0, pitch: 0, mood: 'cruise', hurt: 0, gone: 0, held: false }); this.aim(t, me, 170); }
  gather(me: P, near: number, far: number): void { this.list.forEach((t) => this.put(t, me, t.slot < 2 ? near * 0.8 : near, t.slot < 2 ? near * 1.5 : far)); }
  /** Whether it sees somebody: not from straight behind, and not from the dark below. */
  sees(t: Loner, w: Feared, wary = t.how.wary): boolean { const behind = Math.abs(wrapAngle(Math.atan2(w.x - t.x, w.z - t.z) - t.yaw - Math.PI)); return behind < t.how.blind ? gap(t, w) < t.length * 0.9 + w.length * 0.3 : notices(t, w, wary + w.length * 0.7 + w.speed * 0.25); }
  startle(t: Loner, from: P): void { if (t.mood === 'limp' || t.mood === 'stunned' || t.held) return; t.mood = 'dart'; t.left = 1.5 + this.rand() * 0.5; t.way = Math.atan2(t.x - from.x, t.z - from.z) + (this.rand() - 0.5) * 0.9; }
  /** Bitten in the tail: it can only go round in circles. */
  cripple(t: Loner): void { t.hurt++; t.mood = 'limp'; t.left = 24; }
  take(t: Loner): void { t.held = false; t.raid = null; t.gone = 20 + this.rand() * 14; }
  /** Those that live on schools: one picks a school, rushes into it, and comes away with a fish. Schools that the player is at are left alone. Returns where a fish was snatched. */
  raid(dt: number, schools: Schools, me: P, busy = 75): P | null {
    let at: P | null = null; for (const t of this.list) {
      if (!t.how.raids || t.gone > 0 || t.held || t.led) continue; if (t.mood !== 'cruise') { t.raid = null; continue; } const ok = (s: School) => !s.held && s.pack < 0.1 && gap(s, me) > busy, S = t.raid;
      if (!S) { if ((t.rest -= dt) < 0) { t.rest = 3; t.raid = schools.list.filter((s) => ok(s) && s.calm > 5 && gap(s, t) < 220).sort((a, b) => gap(a, t) - gap(b, t))[0] ?? null; } continue; }
      if (!ok(S) || gap(S, t) > 260) { t.raid = null; t.rest = 5; continue; } t.goal = { x: S.x + Math.sin(S.yaw) * 9, y: S.y, z: S.z + Math.cos(S.yaw) * 9 }; const q = mouthOf(t), f = schools.nearest(q, 3.4); if (f) { schools.take(f); schools.burst(q, 8); schools.scare(S, t); at = { x: q.x, y: q.y, z: q.z }; }
      if (f || gap(S, t) < 7) { t.raid = null; t.rest = 16 + this.rand() * 12; t.mood = 'tired'; t.left = 4; t.way = t.yaw + 0.4; }
    } return at;
  }
  nearest(p: P, reach: number, ok: (t: Loner) => boolean): Loner | null { let best: Loner | null = null, d = reach; for (const t of this.list) { if (t.gone > 0 || t.held || !ok(t)) continue; const k = gap(t, p); if (k < d) { d = k; best = t; } } return best; }
  update(dt: number, me: P, fears: readonly Feared[], far: number, lid = LID): void {
    this.clock += dt; for (const t of this.list) {
      if (t.held || t.led) continue; if (t.gone > 0) { if ((t.gone -= dt) <= 0) this.put(t, me, far * 0.92, far * 1.1); continue; } if (Math.hypot(t.x - me.x, t.z - me.z) > far * 1.2) { this.put(t, me, far * 0.95, far * 1.1); continue; }
      const H = t.how, k = Math.sqrt(t.length / ((H.length[0] + H.length[1]) / 2)); t.left -= dt; if (t.mood === 'cruise' || (t.mood === 'dart' && t.left < 0.5)) for (const w of fears) if (w !== (t as unknown) && w.length > t.length * 1.25 && this.sees(t, w)) { this.startle(t, w); break; }
      if (t.mood === 'cruise') { if (Math.hypot(t.goal.x - t.x, t.goal.z - t.z) < 16) this.aim(t, me, 190); const rush = t.raid && gap(t, t.raid) < 46; steer(t, dt, Math.atan2(t.goal.x - t.x, t.goal.z - t.z) + (rush ? 0 : 0.22 * Math.sin(this.clock * 0.5 + t.seed)), t.goal.y, H.pace * k * (rush ? 4 : t.raid ? 1.4 : 1), H.turn * (rush ? 1.3 : 0.45), rush ? 5 : 3); }
      else if (t.mood === 'dart') { steer(t, dt, t.way + 0.7 * Math.sin(this.clock * 3.4 + t.seed), t.y + 12 * Math.sin(t.seed * 5), H.dart * k, H.turn * 1.7, 7); if (t.left < 0) { t.mood = 'tired'; t.left = 6; } }
      else if (t.mood === 'tired') { steer(t, dt, t.way, t.y, H.tired * k, H.turn * 0.7, 3); if (t.left < 0) { t.mood = 'cruise'; this.aim(t, me, 190); } }
      else if (t.mood === 'limp') { steer(t, dt, t.yaw + 0.9, t.y + (t.hurt > 1 ? -5 : 3), 9, 1.2, 3); if (t.left < 0) { t.mood = 'tired'; t.left = 2; t.hurt = 0; } }
      else { steer(t, dt, t.yaw, t.y - 6, 1, 0.2, 2); if (t.left < 0) { t.mood = 'dart'; t.left = 1.6; t.way = t.yaw; } }
      t.y = clamp(t.y, lid + 7, SURFACE - 9); if (Math.hypot(t.x, t.z) > SEA * 0.98) this.aim(t, { x: 0, y: 0, z: 0 }, SEA * 0.5);
    }
  }
}

// ---- Hunters --------------------------------------------------------------------------------------------------------------------------------------
export interface Build { length: number; cruise: number; stalk: number; charge: number; turn: number; sight: number; windup: number; rushes: number; reach: number }
export const CTENACANTHUS: Build = { length: 25, cruise: 25, stalk: 45, charge: 116, turn: 0.95, sight: 170, windup: 0.8, rushes: 3, reach: 3 };
export const OLD_DUNK: Build = { length: 33, cruise: 24, stalk: 42, charge: 132, turn: 0.8, sight: 190, windup: 0.95, rushes: 2, reach: 4 };
export const GORGONICHTHYS: Build = { length: 30, cruise: 25, stalk: 46, charge: 124, turn: 0.9, sight: 200, windup: 0.9, rushes: 3, reach: 4 };
export interface Target extends P { length: number; /** How deep in shelter. */ cover: number; /** Down in the dead water. */ dark: boolean }
export type Act = 'cruise' | 'stalk' | 'windup' | 'charge' | 'glide' | 'feed' | 'flee';
export type Event = 'rears' | 'bite' | 'miss' | 'quit';
/** One large hunter of the open water. It follows from below, rears back for a moment, and rushes straight at where its prey is then. Whoever moves aside is missed. */
export class Hunter implements Swim {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; turn = 0; speed = 0; vy = 0; phase = 0; length: number; act: Act = 'cruise'; goal: P = { x: 0, y: 20, z: 0 }; jaw = 0; left = 0; tries = 0; lost = 0; /** How long it has been after this one. It gives up in the end. */ spent = 0; readonly how: Build; private aim = { way: 0, y: 0 };
  constructor(how: Build, length = how.length) { this.how = how; this.length = length; }
  place(x: number, y: number, z: number, yaw: number): void { Object.assign(this, { x, y, z, yaw, pitch: 0, turn: 0, vy: 0, speed: this.how.cruise, act: 'cruise', tries: 0, lost: 0, spent: 0, jaw: 0 }); }
  get mouth(): P { return mouthOf(this); }
  calm(): void { if (this.act !== 'feed' && this.act !== 'flee') this.act = 'cruise'; this.tries = this.lost = this.spent = 0; }
  feed(s: number): void { this.act = 'feed'; this.left = s; } flee(from: P, s = 3): void { this.act = 'flee'; this.left = s; this.aim.way = Math.atan2(this.x - from.x, this.z - from.z); }
  /** How close it is to biting, 0 to 1. */
  level(t: P): number { return this.act === 'charge' ? 1 : this.act === 'windup' ? 0.85 : this.act === 'stalk' ? lerp(0.62, 0.3, clamp(gap(this, t) / this.how.sight)) : this.act === 'glide' ? 0.4 : 0; }
  update(dt: number, t: Target | null, lid = LID, top = SURFACE - 16): Event | null {
    const H = this.how, L = this.length; this.left -= dt; let event: Event | null = null; const jaw = (v: number, k = 6) => { this.jaw = damp(this.jaw, v, k, dt); }, go = (way: number, y: number, v: number, rate = H.turn, quick = 2.6) => steer(this, dt, way, clamp(y, lid + L * 0.3 + 3, top), v, rate, quick);
    if (this.act === 'feed') { go(this.yaw + 0.25, this.y, 12); jaw(0.25 + 0.25 * Math.sin(this.phase * 4)); if (this.left < 0) this.act = 'cruise'; return null; }
    if (this.act === 'flee') { go(this.aim.way, this.y, H.charge * 0.6, H.turn * 1.5, 4); jaw(0.03); if (this.left < 0) this.act = 'cruise'; return null; }
    if (!t) { if (this.act !== 'cruise') this.calm(); go(Math.atan2(this.goal.x - this.x, this.goal.z - this.z), this.goal.y, H.cruise, H.turn * 0.5, 2); jaw(0.03 + 0.03 * Math.sin(this.phase * 0.5), 3); return null; }
    const dx = t.x - this.x, dy = t.y - this.y, dz = t.z - this.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), way = Math.atan2(dx, dz), off = Math.abs(wrapAngle(way - this.yaw)), gone = t.cover > 0 || t.dark;
    if (this.act === 'charge') {
      // Once it has started it can hardly change its course.
      const near = d < L * 0.8; if (!gone && !near) this.aim.way = wrapAngle(this.aim.way + clamp(wrapAngle(way - this.aim.way), -0.55 * dt, 0.55 * dt)); this.aim.y += clamp(t.y - this.aim.y, -14 * dt, 14 * dt); go(this.aim.way, this.aim.y + (this.aim.y - this.y) * 0.8, H.charge, H.turn * 2, 6); jaw(0.95, 9);
      if (!gone && gap(this.mouth, t) < H.reach + t.length * 0.3) { this.act = 'glide'; this.left = 1.6; this.jaw = 0.1; return 'bite'; } if (this.left < 0) { this.act = 'glide'; this.left = 1.7; this.tries++; return this.tries >= H.rushes ? 'quit' : 'miss'; } return null;
    }
    this.lost = gone ? this.lost + dt : Math.max(0, this.lost - dt * 2); this.spent += dt; if (this.lost > 2.4 || (this.spent > 26 && this.act !== 'windup') || d > H.sight * 1.7) { this.calm(); return 'quit'; }
    if (this.act === 'glide') { go(this.yaw + 0.3, this.y + 4, H.stalk * 0.8, H.turn * 0.6); jaw(0.05); if (this.left < 0) this.act = 'stalk'; return null; }
    if (this.act === 'windup') { go(this.aim.way, this.aim.y, 9, H.turn * 2.4, 4); if (this.left > locked(0.2, H.windup)) this.aim = { way, y: t.y }; jaw(0.55, 5); if (gone) { this.act = 'stalk'; return null; } if (this.left < 0) { this.act = 'charge'; this.left = (d + L * 0.8) / H.charge + 0.35; } return null; }
    this.act = 'stalk'; const close = L * 0.9 + 16; if (gone) { const a = way + (flat < 46 ? 1.7 : 0.9); go(a, t.y - 16, H.cruise * 1.1); jaw(0.05); return null; } go(way, t.y - clamp(flat * 0.3 - 8, 0, 34), H.stalk * (flat < close ? 0.6 : 1)); jaw(0.08, 3);
    if (d < close + 8 && off < 0.5) { this.act = 'windup'; this.aim = { way, y: t.y }; this.left = H.windup * mode.warn; event = 'rears'; } return event;
  }
}

/** Air held down in the dead water. `left` runs from 1 to 0. */
export class Breath { left = 1; /** Seconds that it lasts. */ lasts = 9; update(dt: number, inside: boolean): boolean { this.left = clamp(this.left + dt * (inside ? -1 / this.lasts : 0.5)); return inside && this.left <= 0; } }
/** Whether the seed of a sea is fixed: for tests. */
export const dice = (seed: number): (() => number) => rng(seed);

// ---- Swarms over the dead water -------------------------------------------------------------------------------------------------------------------
export interface Mite extends Swim { gone: number; off: P; seed: number; swarm: Swarm }
export interface Swarm extends P { way: number; fear: number; seed: number; list: Mite[] }
/** Concavicaris in swarms just over the dead water, where few hunters stay for long. */
export class Swarms {
  readonly list: Swarm[]; private rand: () => number; private clock = 0;
  constructor(count = 4, each = 30, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0, way: rand() * 6.283, fear: 0, seed: rand() * 9, list: [] as Mite[] })); for (const s of this.list) for (let i = 0; i < each; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()); s.list.push({ ...swim(lerp(0.5, 0.85, rand())), gone: 0, off: { x: Math.cos(a) * r * 17, y: (rand() - 0.5) * 9, z: Math.sin(a) * r * 17 }, seed: rand() * 9, swarm: s }); } }
  private put(s: Swarm, me: P, near: number, far: number): void { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()); s.x = me.x + Math.cos(a) * d; s.z = me.z + Math.sin(a) * d; s.y = LID + 13 + this.rand() * 9; s.fear = 0; for (const m of s.list) Object.assign(m, { x: s.x + m.off.x, y: s.y + m.off.y, z: s.z + m.off.z, yaw: this.rand() * 6.283, gone: 0 }); }
  gather(me: P, far: number): void { this.list.forEach((s, i) => this.put(s, me, 50 + i * 50, 90 + (far * 0.7 * i) / this.list.length)); }
  /** When something comes at them, a swarm drops into the dead water for a moment. */
  nearest(p: P, reach: number): Mite | null { let best: Mite | null = null, d = reach; for (const m of this.all()) { const k = m.gone > 0 ? 1e9 : gap(m, p); if (k < d) { d = k; best = m; } } return best; }
  take(m: Mite): void { m.gone = 16 + this.rand() * 12; }
  *all(): Generator<Mite> { for (const s of this.list) yield* s.list; }
  update(dt: number, me: P, fears: readonly Feared[], far: number, lid = LID): void {
    this.clock += dt; for (const s of this.list) { if (Math.hypot(s.x - me.x, s.z - me.z) > far) this.put(s, me, far * 0.8, far * 0.97); s.way += 0.15 * Math.sin(this.clock * 0.2 + s.seed) * dt; s.x += Math.sin(s.way) * 2.4 * dt; s.z += Math.cos(s.way) * 2.4 * dt; s.y = damp(s.y, lid + 15 + 4 * Math.sin(this.clock * 0.13 + s.seed), 0.5, dt); s.fear = Math.max(0, s.fear - dt); for (const w of fears) if (w.speed > 12 && gap(s, w) < 24 + w.length * 0.5) s.fear = Math.max(s.fear, 1.4);
      for (const m of s.list) { if (m.gone > 0) { if ((m.gone -= dt) <= 0) Object.assign(m, { x: s.x + m.off.x * 1.6, y: lid - 4, z: s.z + m.off.z * 1.6 }); else continue; } const a = this.clock * 0.35 + m.seed * 0.3, c = Math.cos(a), n = Math.sin(a), k = s.fear > 0 ? 1.7 : 1, gx = s.x + (m.off.x * c - m.off.z * n) * k, gz = s.z + (m.off.x * n + m.off.z * c) * k, gy = s.y - 27 * Math.min(1, s.fear) + m.off.y * k + 1.5 * Math.sin(this.clock * 1.3 + m.seed * 4), d = Math.hypot(gx - m.x, gz - m.z); steer(m, dt, d > 1 ? Math.atan2(gx - m.x, gz - m.z) : m.yaw, gy, clamp(d * (s.fear > 0 ? 3 : 1.6), 3, s.fear > 0 ? 24 : 12), 5, 7); } }
  }
}

// ---- Conodont animals -----------------------------------------------------------------------------------------------------------------------------
/** Small, eel-like swimmers in loose groups. They wind through the open water, and sink away from anything that comes near. */
export class Eels {
  readonly list: Array<Swim & { seed: number; high: number }> = []; private rand: () => number; private clock = 0; private hubs: Array<P & { way: number }> = [];
  constructor(groups = 3, each = 7, rand: () => number = Math.random) { this.rand = rand; for (let g = 0; g < groups; g++) { this.hubs.push({ x: 1e5, y: 0, z: 0, way: rand() * 6.283 }); for (let i = 0; i < each; i++) this.list.push({ ...swim(lerp(0.4, 0.62, rand())), seed: rand() * 9, high: 0 }); } }
  private put(g: number, me: P, d: number): void { const h = this.hubs[g], a = this.rand() * 6.283, each = this.list.length / this.hubs.length; h.x = me.x + Math.cos(a) * d; h.z = me.z + Math.sin(a) * d; h.y = clamp(me.y + (this.rand() - 0.5) * 30, LID + 14, SURFACE - 24); for (let i = g * each; i < (g + 1) * each; i++) { const e = this.list[i], b = this.rand() * 6.283, r = 9 * Math.sqrt(this.rand()); Object.assign(e, { x: h.x + Math.cos(b) * r, z: h.z + Math.sin(b) * r, y: h.y + (this.rand() - 0.5) * 7, yaw: this.rand() * 6.283, speed: 3 }); e.high = e.y - h.y; } }
  gather(me: P): void { this.hubs.forEach((_, g) => this.put(g, me, 18 + g * 16)); }
  /** `far`: where they are too small to be made out, so that they can be set down there. */
  update(dt: number, me: P, size: number, speed: number, far = 62): void {
    this.clock += dt; const each = this.list.length / this.hubs.length; this.hubs.forEach((h, g) => { if (gap(h, me) > far * 1.25) this.put(g, me, far * (0.85 + 0.3 * this.rand())); h.way += 0.3 * Math.sin(this.clock * 0.23 + g * 2) * dt; h.x += Math.sin(h.way) * 1.6 * dt; h.z += Math.cos(h.way) * 1.6 * dt;
      for (let i = g * each; i < (g + 1) * each; i++) { const e = this.list[i], d = gap(e, me), shy = d < 2.5 + size * 0.6 + speed * 0.12, home = Math.hypot(h.x - e.x, h.z - e.z); steer(e, dt, shy ? Math.atan2(e.x - me.x, e.z - me.z) : home > 9 ? Math.atan2(h.x - e.x, h.z - e.z) : e.yaw + 0.8 * Math.sin(this.clock * 0.6 + e.seed * 3), h.y + e.high - (shy ? 5 : 0), shy ? 17 : 3.4, shy ? 5 : 1.4, shy ? 7 : 3); } });
  }
}
