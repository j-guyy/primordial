import { clamp, damp, lerp } from '../core/noise.ts';
import { bed, exposure, leanAt, REEFS_EDGE, type Colony, type Ground, type Swell, WAY } from './dudley.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * Phragmoceras as rules, with nothing drawn. It hangs in the water with its arms towards the sea floor, and the swell carries it forth and back for nothing. Whoever wants to get somewhere rides one push and holds on through the next.
 * Known: young ones had an open mouth, and only late in life did it narrow to slits (Manda 2008). A computer model floats it with its arms down, rocking like a nautilus (Peterman and others 2019). That it used the swell, held on with its arms, and every number here are our guess.
 * Lengths are cm, times seconds.
 */
export const PHRAGMOCERAS_STAGES: Stage[] = [{ name: 'Small', length: 2.8, food: 8 }, { name: 'Growing', length: 5.6, food: 5 }, { name: 'Nearly grown', length: 9, food: 6 }, { name: 'Full grown', length: 12.5, food: 0 }];
/** The size from which its mouth is narrow enough to shut itself in. */ export const NARROW = 2;
/** How fast the water carries it at the height of a push. */ export const carry = (length: number): number => 9 + length * 0.9;
/** How fast it gets along on its own, and how fast a puff of its funnel throws it. */ export const scull = (length: number): number => 4.2 * Math.sqrt(length), puffed = (length: number): number => 12.5 * Math.sqrt(length);
/** What a puff costs, how fast it breathes in again, how long it can stay shut, and how much longer a push carries whoever caught it with a puff. */ export const PUFF = 0.34, BREATHE = 0.27, SEALED = 8, SURF = 1.25;

export interface P3 { x: number; y: number; z: number }
export interface Wish { x: number; z: number; /** -1 to 1. */ up: number; puff: boolean; /** E: down, and hold on, and for a narrow mouth shut as well. */ hold: boolean }
export type Step = 'puff' | 'ride' | 'spent' | 'gripped' | null;
/** One Phragmoceras in the swell: the one that is played. */
export class Rider {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; length = 2.8; breath = 1; /** Arms on the ground. */ grip = false; /** 0 open to 1 drawn in and shut. */ shut = 0; /** Whether it can shut. */ narrow = false; /** It caught this push. */ surf = 0; /** Seconds since the last puff. */ since = 9; /** Which way the surf goes along the swell. */ private way = 0; private ready = true; private walk: Ground;
  /** What the water itself does to it now, for those that look at how it moves against the water. */ drift = { x: 0, z: 0 };
  constructor(walk: Ground) { this.walk = walk; }
  /** How high above the ground it hangs by itself. */ get hover(): number { return this.length * 0.62 + 0.7; }
  get floor(): number { return this.walk.height(this.x, this.z); }
  get height(): number { return this.y - this.floor; }
  place(x: number, z: number, length: number): void { this.length = length; this.x = x; this.z = z; this.vx = this.vy = this.vz = this.surf = this.shut = 0; this.breath = 1; this.grip = false; this.since = 9; this.walk.push(this, length * 0.3); this.y = this.floor + this.hover * 1.4; }
  /** How fast it goes against the water around it. */ get own(): number { return Math.hypot(this.vx, this.vz); }
  update(dt: number, w: Wish, s: Swell, loose = 1): Step {
    const L = this.length, flow = s.flow * s.power, run = Math.sign(s.flow), mag = Math.min(1, Math.hypot(w.x, w.z)); let out: Step = null; this.since += dt; const sealed = this.narrow && w.hold && (this.breath > 0.02 && this.ready || this.shut > 0.5 && this.breath > 0); this.shut = clamp(this.shut + (sealed ? dt / 0.28 : -dt / 0.35)); const open = 1 - this.shut;
    if (this.shut > 0.5) this.breath = Math.max(0, this.breath - dt / SEALED); else this.breath = Math.min(1, this.breath + dt * BREATHE); if (this.breath <= 0) this.ready = false; else if (this.breath > 0.3) this.ready = true;
    const was = this.grip; this.grip = w.hold && this.height < L * 0.42 + 0.9 && !(w.puff && mag > 0.2); if (this.grip && !was) { out = 'gripped'; this.surf = 0; }
    // A puff. Given with the water, just as a push begins or while it gathers, it catches the push.
    if (w.puff && open > 0.7) { if (this.breath < PUFF) out = 'spent'; else { this.breath -= PUFF; this.since = 0; const d = mag > 0.2 ? { x: w.x / mag, z: w.z / mag } : { x: 0, z: 0 }, with_ = d.x * WAY.x + d.z * WAY.z, next = s.calm > 0 ? Math.sign(-leanAt(s.t)) : run, early = s.calm > 0 ? s.calm < 0.5 * mode.warn : Math.abs(leanAt(s.t) + next) < 0.9; this.vx += d.x * puffed(L); this.vz += d.z * puffed(L); if (mag <= 0.2) this.vy += puffed(L) * 0.7; if (early && with_ * next > 0.55) { this.surf = 1; this.way = next; out = 'ride'; } else out = 'puff'; } }
    if (this.surf && s.calm > 0 && Math.sign(leanAt(s.t)) === this.way) this.surf = 0;
    const near = lerp(0.72, 1, clamp(this.height / (L * 1.5))), c = flow * carry(L) * exposure(this.x, this.z, s.flow || 1) * near * (this.grip ? (this.shut > 0.5 ? 0.25 : 0.03) : 1) * loose * (this.surf && run === this.way ? 1 + SURF : 1); this.drift.x = WAY.x * c; this.drift.z = WAY.z * c;
    const pace = scull(L) * open * (this.grip ? 0.25 : 1), k = Math.hypot(this.vx, this.vz) > pace * 1.15 ? 1.9 : 4; this.vx = damp(this.vx, w.x * pace, k, dt); this.vz = damp(this.vz, w.z * pace, k, dt); const sink = w.hold ? -1 : w.up; this.vy = damp(this.vy, sink * scull(L) * 1.25 + (this.shut > 0.5 && !w.hold ? -4 : 0), 5, dt);
    this.x += (this.vx + this.drift.x) * dt; this.z += (this.vz + this.drift.z) * dt; this.y += this.vy * dt; const d = Math.hypot(this.x, this.z), most = REEFS_EDGE - 8; if (d > most) { this.x *= most / d; this.z *= most / d; }
    this.bump(); const f = this.floor, low = this.grip ? L * 0.3 : this.hover * (w.hold ? 0.5 : 0.8); if (this.y < f + low) { this.y = damp(this.y, f + low, 12, dt); this.vy = Math.max(0, this.vy); } this.y = Math.min(this.y, f + 46); return out;
  }
  /** Round stands of stems, not through them. Over their tops the way is free. */
  private bump(): void { for (const c of this.walk.near(this.x, this.z)) { if (this.y - this.length * 0.25 > bed(c.x, c.z) + c.h) continue; const dx = this.x - c.x, dz = this.z - c.z, q = Math.hypot(dx, dz) || 1e-3, R = c.r * 0.86 + this.length * 0.2; if (q < R && this.walk.stands.includes(c)) { this.x = c.x + (dx / q) * R; this.z = c.z + (dz / q) * R; } } }
  /** Where its mouth is when it looks this way. */
  mouth(yaw: number, out = 0.48): P3 { const L = this.length; return { x: this.x + Math.sin(yaw) * L * out, y: this.y - L * 0.16, z: this.z + Math.cos(yaw) * L * out }; }
}

// ---------------------------------------------------------------- small: seed shrimps, which the water lifts
/** A seed shrimp. While the water rests it lies in the sand. The swell stirs it up, and then it hangs in the water and goes wherever the water goes. */
export interface Seed { x: number; y: number; z: number; /** How far it has been lifted, 0 to 1. */ up: number; bed: number; gone: number; seed: number }
export const SEEDS = 9, PATCHES = 5;
export class Seeds {
  readonly list: Seed[]; readonly beds: { x: number; z: number; left: number; wait: number }[]; private walk: Ground; private ok: (x: number, z: number) => boolean; private rand: () => number;
  constructor(walk: Ground, ok: (x: number, z: number) => boolean = () => true, rand: () => number = Math.random) { this.walk = walk; this.ok = ok; this.rand = rand; this.beds = Array.from({ length: PATCHES }, () => ({ x: 0, z: 0, left: 0, wait: 0 })); this.list = Array.from({ length: PATCHES * SEEDS }, (_, i) => ({ x: 0, y: 0, z: 0, up: 0, bed: Math.floor(i / SEEDS), gone: 1, seed: rand() * 9 })); }
  private put(i: number, me: { x: number; z: number }, near: number, far: number): void { const b = this.beds[i]; for (let k = 0; k < 60; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; if (Math.hypot(x, z) > REEFS_EDGE - 50 || !this.ok(x, z) || exposure(x, z, 1) < 0.6 || exposure(x, z, -1) < 0.6 || this.beds.some((o, n) => n !== i && o.left > 0 && Math.hypot(o.x - x, o.z - z) < 26)) continue; Object.assign(b, { x, z, left: SEEDS, wait: 0 }); for (const s of this.list) if (s.bed === i) { const q = this.rand() * 6.283, r = 7.5 * Math.sqrt(this.rand()); Object.assign(s, { x: x + Math.cos(q) * r, z: z + Math.sin(q) * r, up: 0, gone: 0 }); s.y = this.walk.height(s.x, s.z); } return; } b.left = 0; b.wait = 1.5; }
  gather(me: { x: number; z: number }): void { for (const b of this.beds) b.left = 0; for (const s of this.list) s.gone = 1; this.beds.forEach((_, i) => this.put(i, me, i ? 30 : 11, i ? 90 : 15)); }
  /** `speed` is how fast the water carries somebody as small as they are. */
  update(dt: number, w: Swell, me: { x: number; z: number }, speed: number): void {
    const runs = Math.abs(w.flow) > 0.16; for (const [i, b] of this.beds.entries()) { b.left = 0; for (const s of this.list) if (s.bed === i && s.gone <= 0) b.left++; if (b.left < 3 ? (b.wait += dt) > 3 : Math.hypot(b.x - me.x, b.z - me.z) > 130) { const far = this.list.every((s) => s.bed !== i || s.gone > 0 || Math.hypot(s.x - me.x, s.z - me.z) > 18); if (far) this.put(i, me, 34, 80); } }
    for (const s of this.list) { if (s.gone > 0) continue; s.up = clamp(s.up + (runs ? dt / 0.45 : -dt / 0.75)); const c = w.flow * w.power * speed * exposure(s.x, s.z, w.flow || 1) * lerp(0.2, 0.97, s.up), q = w.t * 1.3 + s.seed * 3; s.x += (WAY.x * c + Math.sin(q) * 0.5 * s.up) * dt; s.z += (WAY.z * c + Math.cos(q * 1.2) * 0.5 * s.up) * dt; const g = this.walk.height(s.x, s.z); s.y = g + 0.05 + s.up * (1.5 + 0.9 * Math.sin(s.seed * 5) + 0.25 * Math.sin(q * 1.7)); }
  }
  /** F. `own` is how fast the snatcher goes against the water. Whoever drifts along has them hanging still before the mouth. */
  snatch(m: P3, reach: number, own: number): 'got' | 'dug' | 'fast' | null { let best: Seed | null = null, d = reach; for (const s of this.list) { if (s.gone > 0) continue; const k = Math.hypot(s.x - m.x, (s.y - m.y) * 0.5, s.z - m.z); if (k < d) { d = k; best = s; } } if (!best) return null; if (best.up < 0.4) return 'dug'; if (own > FLEET) { best.x += (this.rand() - 0.5) * 5; best.z += (this.rand() - 0.5) * 5; return 'fast'; } best.gone = 1; return 'got'; }
  closest(p: { x: number; z: number }): { x: number; z: number } | null { let best: { x: number; z: number } | null = null, d = 1e9; for (const s of this.list) { if (s.gone > 0) continue; const k = Math.hypot(s.x - p.x, s.z - p.z); if (k < d) { d = k; best = s; } } return best; }
}
/** Faster than this through the water, and the shrimps are whirled out of the way. */ export const FLEET = 11;

// ---------------------------------------------------------------- growing: young trilobites, which notice whatever goes against the water
/** A young trilobite. It is used to everything around it rocking with the swell. What moves while the water rests, or against it, is a stranger. */
export interface Bug { x: number; z: number; yaw: number; size: number; /** How alarmed it is, 0 to 1. */ wary: number; /** Seconds for which it stays rolled up. */ ball: number; gone: number; seed: number; herd: number; way: number }
export const SIGHT = 24, HERDS = 3, HERD = 4;
/** How much somebody stands out from what the water does, from 0: nobody looks up, to 1 and more: an alarm within a second. Holding on is no movement at all. */
export function stands(r: Rider, w: Swell): number { const L = r.length; if (r.grip) return 0; const own = Math.max(0, r.own - scull(L) * (w.calm > 0 ? 0.28 : 0.85)) / (scull(L) * 0.5); return clamp(own * 0.75 + (r.since < 0.4 && w.calm > 0.5 ? 1 : 0), 0, 1.6); }
export class Bugs {
  readonly list: Bug[]; private ok: (x: number, z: number) => boolean; private rand: () => number;
  constructor(ok: (x: number, z: number) => boolean = () => true, rand: () => number = Math.random) { this.ok = ok; this.rand = rand; this.list = Array.from({ length: HERDS * HERD }, (_, i) => ({ x: 0, z: 0, yaw: 0, size: 2, wary: 0, ball: 0, gone: 1, seed: rand() * 9, herd: Math.floor(i / HERD), way: 0 })); }
  private put(h: number, me: { x: number; z: number }, near: number, far: number): void { for (let k = 0; k < 60; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; if (Math.hypot(x, z) > REEFS_EDGE - 50 || !this.ok(x, z) || this.list.some((o) => o.herd !== h && o.gone <= 0 && Math.hypot(o.x - x, o.z - z) < 30)) continue; for (const b of this.list) if (b.herd === h) { const q = this.rand() * 6.283, r = 4 + 6 * this.rand(); Object.assign(b, { x: x + Math.cos(q) * r, z: z + Math.sin(q) * r, yaw: q, way: q, size: lerp(1.8, 2.5, this.rand()), wary: 0, ball: 0, gone: 0 }); } return; } }
  gather(me: { x: number; z: number }): void { for (const b of this.list) b.gone = 1; for (let h = 0; h < HERDS; h++) this.put(h, me, h ? 50 : 36, h ? 120 : 46); }
  /** Returns true at the moment that one rolls up because of the player. */
  update(dt: number, r: Rider | null, w: Swell): boolean {
    let fright = false; for (let h = 0; h < HERDS && r; h++) { const mine = this.list.filter((b) => b.herd === h && b.gone <= 0); if (!mine.length || mine.every((b) => Math.hypot(b.x - r.x, b.z - r.z) > 170)) this.put(h, r, 55, 110); }
    const loud = r ? stands(r, w) : 0; for (const b of this.list) { if (b.gone > 0) continue; b.ball = Math.max(0, b.ball - dt); const d = r ? Math.hypot(b.x - r.x, b.z - r.z) : 1e9;
      if (d < SIGHT && loud > 0.05 && b.ball <= 0) { b.wary += dt * loud * lerp(1.7, 0.7, d / SIGHT); if (b.wary >= 1) { fright = true; for (const o of this.list) if (o.herd === b.herd && o.gone <= 0) { o.wary = 0; o.ball = 5 + this.rand() * 2; } } } else b.wary = Math.max(0, b.wary - dt * 0.45);
      if (b.ball <= 0 && b.wary < 0.25) { b.way += Math.sin(w.t * 0.5 + b.seed) * 0.5 * dt; const go = 0.9 * clamp(Math.sin(w.t * 0.8 + b.seed * 2) * 2), x = b.x + Math.sin(b.yaw) * go * dt, z = b.z + Math.cos(b.yaw) * go * dt; if (this.ok(x, z)) { b.x = x; b.z = z; } else b.way += 2.2 * dt; b.yaw += clamp(Math.atan2(Math.sin(b.way - b.yaw), Math.cos(b.way - b.yaw)), -1.5 * dt, 1.5 * dt); } } return fright;
  }
  closest(p: { x: number; z: number }, reach = 1e9, ok: (b: Bug) => boolean = () => true): Bug | null { let best: Bug | null = null, d = reach; for (const b of this.list) { const k = Math.hypot(b.x - p.x, b.z - p.z); if (b.gone <= 0 && k < d && ok(b)) { d = k; best = b; } } return best; }
  /** F: the arms close on the one below. A ball gives them no hold. */
  seize(m: P3, reach: number): 'got' | 'ball' | null { const b = this.closest(m, reach); if (!b) return null; if (b.ball > 0) { b.ball = Math.max(b.ball, 3); return 'ball'; } b.gone = 1; for (const o of this.list) if (o.herd === b.herd && o.gone <= 0 && Math.hypot(o.x - b.x, o.z - b.z) < 16) o.ball = 3.5; return 'got'; }
}

// ---------------------------------------------------------------- nearly grown: fine food in the lee of the corals
/** Fine food that the swell washes off a coral. It gathers on the side that lies in the lee, and crosses over with the next push. */
export interface Cloud { x: number; y: number; z: number; /** The coral. */ coral: Colony; /** How much is left, 0 to 1. */ food: number; wait: number }
export const CLOUDS = 7, CLOUDED = 6.5, /** Food a second, and how much one cloud holds. */ SIP = 0.66, HELPING = 2.8;
export class Broth {
  readonly list: Cloud[]; /** How much sand hangs in the water, 0 to 1. */ grit = 0; /** How full of sand its slit is, and seconds for which nothing goes through it. */ clog = 0; stuck = 0; private colonies: Colony[]; private rand: () => number;
  constructor(colonies: Colony[], rand: () => number = Math.random) { this.rand = rand; this.colonies = colonies.filter((c) => c.h > 3.5 && c.h < 15 && c.r > 4.5 && Math.hypot(c.x, c.z) < REEFS_EDGE - 50); this.list = Array.from({ length: CLOUDS }, () => ({ x: 0, y: 0, z: 0, coral: this.colonies[0], food: 0, wait: 0 })); }
  private put(c: Cloud, me: { x: number; z: number }, near: number, far: number): void { const free = this.colonies.filter((q) => { const d = Math.hypot(q.x - me.x, q.z - me.z); return d > near && d < far && this.list.every((o) => o === c || o.food <= 0 || Math.hypot(o.coral.x - q.x, o.coral.z - q.z) > 30); }); if (!free.length) { c.food = 0; c.wait = 2; return; } c.coral = free[Math.floor(this.rand() * free.length)]; c.food = HELPING; c.wait = 0; }
  gather(me: { x: number; z: number }): void { this.clog = this.stuck = this.grit = 0; for (const c of this.list) c.food = 0; this.list.forEach((c, i) => this.put(c, me, 18, 60 + i * 22)); }
  update(dt: number, w: Swell, me: { x: number; z: number }): void { const f = Math.abs(w.flow) * w.power; this.grit = damp(this.grit, clamp(f * 1.5), f > this.grit ? 5 : 3.2, dt); for (const c of this.list) { if (c.food <= 0) { if ((c.wait -= dt) <= 0) this.put(c, me, 22, 85); } else if (Math.hypot(c.coral.x - me.x, c.coral.z - me.z) > 200) this.put(c, me, 60, 150); const k = leanAt(w.t - 0.12), o = c.coral, off = (o.r + 4.5) * k; c.x = o.x + WAY.x * off; c.z = o.z + WAY.z * off; c.y = Math.max(bed(c.x, c.z) + 5.5, bed(o.x, o.z) + (o.h + 5) * (1 - 0.55 * k * k)); } }
  closest(p: { x: number; z: number }): Cloud | null { let best: Cloud | null = null, d = 1e9; for (const c of this.list) { const k = Math.hypot(c.x - p.x, c.z - p.z); if (c.food > 0 && k < d) { d = k; best = c; } } return best; }
  /** The cloud that this mouth is in. */ at(m: P3): Cloud | null { return this.list.find((c) => c.food > 0 && Math.hypot(c.x - m.x, (c.y - m.y) * 0.6, c.z - m.z) < CLOUDED) ?? null; }
  /** While F is held it pumps water through the slit. Returns how much food came with it, or `clogged` at the moment that sand blocks it. */
  sip(dt: number, m: P3, holding: boolean): number | 'clogged' { if (this.stuck > 0) { if (!holding) this.stuck = Math.max(0, this.stuck - dt); return 0; } if (!holding) { this.clog = Math.max(0, this.clog - dt * 0.4); return 0; } this.clog += dt * this.grit * 1.15; if (this.clog >= 1) { this.clog = 0; this.stuck = 1.5; return 'clogged'; } const c = this.at(m); if (!c) return 0; const n = Math.min(c.food, SIP * dt * (1 - 0.75 * this.grit)); c.food -= n; if (c.food < 1e-4) { c.food = 0; c.wait = 6; } return n; }
}

// ---------------------------------------------------------------- the last chapter
/** How close two mouths have to be, and how slowly one has to go past the other. Any closer, and the shells knock together. */
export const TOUCH = 5.2, KNOCK = 1.1, GENTLE = 12, EMBRACE = 3.4, MEETINGS = 3, /** One push in three is a great one in the last meeting. */ GREAT = [0.9, 1.05, 2];
export type MeetWord = 'near' | 'joined' | 'knock' | 'leaves' | 'rival' | 'shoved' | 'lost' | 'great' | 'torn' | 'kept' | 'done';
/**
 * Two shells with almost closed mouths can only meet mouth to mouth. Nautilus does so today, and stays joined for hours. The other one holds on to a coral with a few arms and sways there. Whoever wants to join has to sway along with it, neither pressing nor falling behind.
 * In the second meeting a rival drifts in, and in the third the swell grows. How Phragmoceras mated is not known at all: this whole chapter is our guess.
 */
export class Meeting {
  readonly mate = { x: 0, y: 0, z: 0, yaw: 0, shut: 0, rock: 0 }; readonly rival = { x: 0, y: 0, z: 0, yaw: 0, on: false, away: 0, shut: 0, held: 0 }; home = { x: 0, y: 0, z: 0 }; round = 0; hold = 0; phase: 'meet' | 'moves' | 'done' = 'meet'; readonly news: MeetWord[] = []; private walk: Ground; private rand: () => number; private press = 0; private near = false; private pushes = 0; private hit = false; private great = false; private spots: { x: number; z: number }[]; private from = { x: 0, y: 0, z: 0 }; private go = 0; private startled = 0;
  constructor(walk: Ground, colonies: Colony[], me: { x: number; z: number }, rand: () => number = Math.random) { this.walk = walk; this.rand = rand; this.spots = colonies.filter((c) => c.h > 4 && c.h < 14 && c.r > 5 && Math.hypot(c.x, c.z) < REEFS_EDGE - 70 && this.roomy(c)).map((c) => ({ x: c.x, z: c.z })); const s = this.pick(me, 50, 110); this.settle(s); }
  get great_(): boolean { return this.great; }
  private pick(me: { x: number; z: number }, near: number, far: number): { x: number; z: number } { const l = this.spots.filter((s) => { const d = Math.hypot(s.x - me.x, s.z - me.z); return d > near && d < far; }); return l[Math.floor(this.rand() * l.length)] ?? this.spots.reduce((a, b) => (Math.abs(Math.hypot(a.x - me.x, a.z - me.z) - near) < Math.abs(Math.hypot(b.x - me.x, b.z - me.z) - near) ? a : b)); }
  /** There is room on every side to hang level with whoever holds on there, also on a slope. */ private roomy(c: Colony): boolean { const y = bed(c.x, c.z) + c.h + 11; for (let i = 0; i < 12; i++) for (const d of [15, 22]) { const a = (i / 12) * 6.283; if (this.walk.height(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d) > y - 8) return false; } return true; }
  private settle(s: { x: number; z: number }): void { this.home = { x: s.x, y: this.top(s.x, s.z) + 11, z: s.z }; Object.assign(this.mate, this.home); this.from = { ...this.home }; }
  private top(x: number, z: number): number { let y = this.walk.height(x, z); for (const c of this.walk.near(x, z)) if (Math.hypot(c.x - x, c.z - z) < c.r) y = Math.max(y, bed(c.x, c.z) + c.h); return y; }
  get progress(): number { return this.phase === 'done' ? 1 : (this.round + this.hold) / MEETINGS; }
  /** Where the mouth of the other one is, a little before its shell. */ mouth(out = 0.48, L = 12): P3 { const m = this.mate; return { x: m.x + Math.sin(m.yaw) * L * out, y: m.y - L * 0.16, z: m.z + Math.cos(m.yaw) * L * out }; }
  /** A great swell is on its way, or running. */ get looms(): boolean { return this.great; }
  /** Somewhere else, further on along the reef. */
  private on(me: { x: number; z: number }): void { const s = this.pick(this.home, 45, 95); this.from = { x: this.mate.x, y: this.mate.y, z: this.mate.z }; this.home = { x: s.x, y: this.top(s.x, s.z) + 11, z: s.z }; this.phase = 'moves'; this.go = 0; this.hold = 0; this.rival.on = false; void me; }
  update(dt: number, r: Rider, yaw: number, w: Swell): void {
    const M = this.mate, still = w.calm > 0; if (this.phase === 'done') { w.power = damp(w.power, 1, 1, dt); }
    // How strong the next push is gets settled while the water rests.
    if (still && !this.hit) { this.hit = true; this.pushes++; this.great = this.round === 2 && this.phase === 'meet' && GREAT[this.pushes % 3] > 1.5; if (this.great) this.news.push('great'); } else if (!still && this.hit && Math.abs(w.flow) < 0.5 && Math.abs(leanAt(w.t)) > 0.5) this.hit = false; if (still && this.phase !== 'done') w.power = damp(w.power, this.round === 2 && this.phase === 'meet' ? GREAT[this.pushes % 3] : 1, 4, dt);
    const sway = leanAt(w.t - 0.22) * 7.5 * Math.min(1.5, w.power) * exposure(this.home.x, this.home.z, w.flow || 1), px = M.x, pz = M.z; if (this.phase === 'moves') { this.go = Math.min(1, this.go + dt / 6.5); const e = this.go * this.go * (3 - 2 * this.go), lift = Math.sin(this.go * Math.PI) * 9; M.x = lerp(this.from.x, this.home.x + WAY.x * sway, e); M.z = lerp(this.from.z, this.home.z + WAY.z * sway, e); M.y = Math.max(lerp(this.from.y, this.home.y, e) + lift, this.top(M.x, M.z) + 8); if (this.go >= 1) { this.phase = 'meet'; this.near = false; if (this.round === 1) this.call(r); } } else { M.x = this.home.x + WAY.x * sway; M.z = this.home.z + WAY.z * sway; M.y = this.home.y + 0.8 * Math.sin(w.t * 0.9); } M.rock = damp(M.rock, w.flow * w.power * 0.24, 5, dt);
    const dx = r.x - M.x, dz = r.z - M.z, far = Math.hypot(dx, dz), want = far < 55 && this.phase !== 'moves' ? Math.atan2(dx, dz) : this.phase === 'moves' ? Math.atan2(this.home.x - M.x, this.home.z - M.z) : M.yaw; M.yaw += clamp(Math.atan2(Math.sin(want - M.yaw), Math.cos(want - M.yaw)), -1.5 * dt, 1.5 * dt); this.startled = Math.max(0, this.startled - dt); M.shut = clamp(M.shut + (this.startled > 0 || (this.great && (still || w.power > 1.4)) ? dt / 0.3 : -dt / 0.5)); if (this.phase !== 'meet') return;
    const a = r.mouth(yaw), b = this.mouth(), gap = Math.hypot(a.x - b.x, (a.y - b.y) * 0.6, a.z - b.z), speed = Math.hypot(r.vx + r.drift.x - (M.x - px) / dt, r.vz + r.drift.z - (M.z - pz) / dt), facing = Math.cos(yaw - M.yaw - Math.PI) > 0.5; if (!this.near && far < 34) { this.near = true; this.news.push('near'); }
    if (far < 12.5 * 0.95 + 0.4) { const k = (12.5 * 0.95 + 0.4) / Math.max(far, 0.1); r.x = M.x + dx * k; r.z = M.z + dz * k; if (speed > 24 && this.startled <= 0) { this.startled = 2.6; this.hold = Math.max(0, this.hold - 0.5); this.news.push('knock'); } this.press += dt; } else this.press = Math.max(0, this.press - dt * 2); if (this.press > 0.9) { this.press = 0; this.startled = Math.max(this.startled, 1.8); this.news.push('knock'); }
    const good = gap < TOUCH && gap > KNOCK && speed < GENTLE && facing && this.startled <= 0 && r.shut < 0.5 && M.shut < 0.5; if (good) { const was = this.hold; this.hold += dt / EMBRACE; if (was <= 0.02) this.news.push('joined'); } else if (!(this.great && r.shut > 0.5 && gap < 30)) this.hold = Math.max(0, this.hold - dt / (EMBRACE * 3.2));
    // Once their arms have met they keep hold of each other, softly: it takes more than a slip to part them.
    if (this.hold > 0.04 && far < 30 && this.startled <= 0 && r.shut < 0.5) { const e = far - 15.2, k = clamp(e * 2.6, -14, 14) * dt; r.x -= (dx / Math.max(far, 0.1)) * k; r.z -= (dz / Math.max(far, 0.1)) * k; }
    if (this.great && !still && Math.abs(w.flow) * w.power > 1.5) { this.great = false; if (r.shut > 0.5 || r.grip) this.news.push('kept'); else { this.hold = 0; const s = Math.sign(w.flow); r.vx += WAY.x * s * 46; r.vz += WAY.z * s * 46; this.news.push('torn'); } }
    this.compete(dt, r, w, still); if (this.hold >= 1) { this.round++; if (this.round >= MEETINGS) { this.phase = 'done'; this.great = false; this.rival.on = false; this.news.push('done'); } else { this.on(r); this.news.push('leaves'); } }
  }
  private call(r: Rider): void { const R = this.rival, a = Math.atan2(this.home.z - r.z, this.home.x - r.x) + 0.5; Object.assign(R, { on: true, away: 2.5, held: 0, shut: 0, x: this.home.x + Math.cos(a) * 48, z: this.home.z + Math.sin(a) * 48, yaw: 0 }); R.y = this.top(R.x, R.z) + 10; }
  /** The rival makes for the free mouth. A puff into its side throws it back. */
  private compete(dt: number, r: Rider, w: Swell, still: boolean): void {
    const R = this.rival, M = this.mate; if (!R.on) return; R.away = Math.max(0, R.away - dt); R.shut = clamp(R.shut + (R.away > 3.5 ? dt / 0.25 : -dt / 0.5)); const a = Math.atan2(R.x - M.x, R.z - M.z), want = R.away > 0 ? 46 : 13.5, tx = M.x + Math.sin(a) * want, tz = M.z + Math.cos(a) * want, d = Math.hypot(tx - R.x, tz - R.z) || 1, pace = Math.min(7.5, d * 1.5) * (1 - R.shut), c = w.flow * w.power * 9; R.x += ((tx - R.x) / d * pace + WAY.x * c) * dt; R.z += ((tz - R.z) / d * pace + WAY.z * c) * dt; R.y = damp(R.y, Math.max(M.y, this.top(R.x, R.z) + 6), 1.5, dt); R.yaw += clamp(Math.atan2(Math.sin(a + Math.PI - R.yaw), Math.cos(a + Math.PI - R.yaw)), -1.8 * dt, 1.8 * dt); void still;
    const dx = R.x - r.x, dz = R.z - r.z, k = Math.hypot(dx, dz) || 0.1; if (k < 11.5) { const hard = r.since < 0.8 && r.own > 15 && (dx * r.vx + dz * r.vz) / k > 8, out = hard ? 15 : 0; R.x = r.x + (dx / k) * (11.6 + out * dt); R.z = r.z + (dz / k) * (11.6 + out * dt); if (hard && R.away <= 3) { R.away = 6.5; R.held = 0; R.x += (dx / k) * 3; R.z += (dz / k) * 3; r.vx *= 0.3; r.vz *= 0.3; this.news.push('shoved'); } } if (R.away > 3.2) { const q = Math.hypot(R.x - M.x, R.z - M.z) || 1, v = 11 * (R.away - 3.2); R.x += ((R.x - M.x) / q) * v * dt; R.z += ((R.z - M.z) / q) * v * dt; }
    const close = R.away <= 0 && Math.hypot(R.x - M.x, R.z - M.z) < 17; if (close && this.hold <= 0.02) { const was = R.held; R.held += dt / (8 * mode.peace); if (was < 0.02) this.news.push('rival'); if (R.held >= 1) { this.news.push('lost'); this.on(r); this.round = 1; } } else R.held = Math.max(0, R.held - dt / 6);
  }
}
