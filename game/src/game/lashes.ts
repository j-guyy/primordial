import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The life of Carimersa as rules, with nothing drawn. One unit is a millimetre. It is a hunter in the dark whose own strokes give it away: it takes a stroke,
 * glides on without a light, feels its way with three-part feelers and strikes at what they touch. The one fossil is about 30 mm long. Its smaller sizes, how it
 * hunted and every number that is not that length are our guess.
 */
export const CARIMERSA_STAGES: Stage[] = [{ name: 'Young', length: 8, food: 24 }, { name: 'Half grown', length: 17, food: 8 }, { name: 'Large', length: 26, food: 12 }, { name: 'Fully grown', length: 30, food: 0 }];
interface At { x: number; y: number; z: number }
type Over = (x: number, z: number) => number;

/** Between two strokes it glides on, and looking round bends the glide. It takes long to lose its way through the water. */
export class Coast {
  /** Seconds since the last stroke. */ time = 0; speed = 0; private yaw = 0; private look = 0;
  /** Returns where to steer while it glides, or null while it strokes. `look` is where the player looks. */
  update(dt: number, stroking: boolean, yaw: number, look: number, speed: number): { x: number; z: number; speed: number } | null {
    if (stroking) { this.time = 0; this.speed = speed; this.yaw = yaw; this.look = look; return null; }
    this.time += dt; this.speed *= Math.exp(-dt * 0.42); const way = this.yaw + wrapAngle(look - this.look); return { x: Math.sin(way), z: Math.cos(way), speed: this.speed };
  }
}

/** One radiolarian of a cloud. They are drawn far larger than they were. */
export interface Mote extends At { vx: number; vy: number; vz: number; ox: number; oy: number; oz: number; cloud: number; here: boolean; seed: number }
export interface Cloud extends At { left: number }
const EACH = 9;
/** Clouds of radiolarians that drift through the dark. Every stroke pushes them aside, so only a glide catches them. */
export class Clouds {
  readonly motes: Mote[] = []; readonly list: Cloud[] = []; private rand: () => number; private over: Over; private edge: number;
  constructor(over: Over, edge: number, count = 9, rand: () => number = rng(77)) { this.over = over; this.edge = edge; this.rand = rand; for (let i = 0; i < count; i++) { this.list.push({ x: 0, y: -999, z: 0, left: 0 }); for (let k = 0; k < EACH; k++) this.motes.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, ox: 0, oy: 0, oz: 0, cloud: i, here: false, seed: rand() * 100 }); } }
  gather(me: At): void { this.list.forEach((_, i) => this.put(i, me, 22 + i * 13, 30 + i * 13)); }
  private put(i: number, me: At, near: number, far: number): void {
    const c = this.list[i], r = this.rand; for (let k = 0; k < 20; k++) { const a = r() * 6.283, d = near + r() * (far - near); c.x = me.x + Math.sin(a) * d; c.z = me.z + Math.cos(a) * d; if (Math.hypot(c.x, c.z) < this.edge * 0.9 && this.list.every((o) => o === c || o.left < 1 || Math.hypot(o.x - c.x, o.z - c.z) > 24)) break; }
    c.y = this.over(c.x, c.z) + 7 + r() * 11; c.left = EACH; let k = 0; for (const m of this.motes) if (m.cloud === i) { const a = k * 2.4, u = 1 - (2 * k++ + 1) / EACH, q = Math.sqrt(1 - u * u) * 5.5; m.ox = Math.cos(a) * q; m.oy = u * 3.4; m.oz = Math.sin(a) * q; Object.assign(m, { x: c.x + m.ox, y: c.y + m.oy, z: c.z + m.oz, vx: 0, vy: 0, vz: 0, here: true }); }
  }
  /** `stroke` is how hard it swims just now, 0 to 1. Returns those that were caught. */
  update(dt: number, me: At & { yaw: number; length: number; speed: number }, stroke: number): Mote[] {
    const got: Mote[] = [], L = me.length, s = Math.sin(me.yaw), c = Math.cos(me.yaw), wide = L * 0.75 + 5;
    this.list.forEach((q, i) => { q.x += 1.1 * dt; q.y = damp(q.y, Math.max(q.y, this.over(q.x, q.z) + 6), 1, dt); if (q.left < 1 || Math.hypot(q.x - me.x, q.z - me.z) > 170) this.put(i, me, 75, 120); });
    for (const m of this.motes) {
      if (!m.here) continue; const o = this.list[m.cloud], x = m.x - me.x, y = m.y - me.y, z = m.z - me.z, on = x * s + z * c, d = Math.hypot(x, y, z);
      if (stroke > 0.25 && d < wide + 3 && on > -L * 0.5) { // aside, and a little ahead
        const ax = x - s * on, az = z - c * on, a = Math.max(0.4, Math.hypot(ax, y, az)), v = (me.speed * 1.5 + 14) * stroke * clamp((wide + 3 - d) / 4); m.vx = damp(m.vx, (ax / a) * v + s * v * 0.8, 14, dt); m.vy = damp(m.vy, (y / a) * v, 14, dt); m.vz = damp(m.vz, (az / a) * v + c * v * 0.8, 14, dt);
      } else if (stroke < 0.15 && Math.hypot(x - s * L * 0.15, y, z - c * L * 0.15) < L * 0.45 + 1.6) { m.here = false; o.left--; got.push(m); continue; }
      const k = 0.5; m.vx = damp(m.vx, (o.x + m.ox - m.x) * k, 1.6, dt); m.vy = damp(m.vy, (o.y + m.oy - m.y) * k, 1.6, dt); m.vz = damp(m.vz, (o.z + m.oz - m.z) * k, 1.6, dt); m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    } return got;
  }
  nearest(p: At): Cloud | null { let best: Cloud | null = null, d = 1e9; for (const c of this.list) { if (c.left < 1) continue; const k = Math.hypot(c.x - p.x, (c.y - p.y) * 1.5, c.z - p.z); if (k < d) { d = k; best = c; } } return best; }
  /** The one of a cloud that is easiest to glide to. */
  first(c: Cloud, me: At & { yaw: number }): Mote | null { const i = this.list.indexOf(c); let best: Mote | null = null, d = 1e9; for (const m of this.motes) if (m.here && m.cloud === i) { const k = Math.hypot(m.x - me.x, m.y - me.y, m.z - me.z) * (1.6 - 0.6 * Math.cos(Math.atan2(m.x - me.x, m.z - me.z) - me.yaw)); if (k < d) { d = k; best = m; } } return best; }
}

/** Somebody it can catch. `fear` is above 0 while it is alarmed. */
export interface Catch extends At { length: number; fear: number }
export type Struck<T> = { kind: 'touched' | 'nothing' | 'caught' | 'dodged' | 'short'; t: T | null };
/** Feel, then strike: the first press sweeps the feelers, and what they touch sparks. A second press at once strikes at it. Whoever is alarmed jumps aside. */
export class Lashes<T extends Catch> {
  /** What was touched last, and how long it still holds still. */ found: T | null = null; left = 0; /** Seconds since the last sweep. */ swept = 9; /** Seconds left of a strike. */ strike = 0; private aim: T | null = null;
  static readonly HOLD = 1.5; static readonly STRIKE = 0.42;
  static reach(length: number): number { return length * 2.1 + 6; }
  /** How far the head of a strike carries it, a second. */ static pace(length: number): number { return (length * 2.1 + 10) / Lashes.STRIKE; }
  get pulling(): T | null { return this.strike > 0 ? this.aim : null; }
  /** Whether something is within the sweep. */
  private near(me: At & { yaw: number; length: number }, t: T): number { const x = t.x - me.x, y = t.y - me.y, z = t.z - me.z, d = Math.hypot(x, y, z); return d < Lashes.reach(me.length) + t.length * 0.5 && Math.abs(y) < me.length * 1.1 + 9 && (d < me.length * 0.8 || Math.abs(wrapAngle(Math.atan2(x, z) - me.yaw)) < 1.15) ? d : 1e9; }
  press(me: At & { yaw: number; length: number }, prey: Iterable<T>): Struck<T> | null {
    if (this.strike > 0) return null; if (this.found && this.left > 0) { this.aim = this.found; this.strike = Lashes.STRIKE; this.found = null; return null; }
    if (this.swept < 0.45) return null; this.swept = 0; let best: T | null = null, d = 1e8; for (const t of prey) { const k = this.near(me, t); if (k < d) { d = k; best = t; } } this.found = best; this.left = best ? Lashes.HOLD * mode.warn : 0; return { kind: best ? 'touched' : 'nothing', t: best };
  }
  update(dt: number, me: At & { length: number }, there: (t: T) => boolean): Struck<T> | null {
    this.swept += dt; if (this.found && (!there(this.found) || (this.left -= dt) <= 0)) { this.found = null; this.left = 0; }
    if (this.strike <= 0) return null; const t = this.aim!; this.strike -= dt; if (!there(t)) { this.strike = 0; return { kind: 'short', t: null }; }
    const d = Math.hypot(t.x - me.x, (t.y - me.y) * 0.7, t.z - me.z); if (d < me.length * 0.45 + t.length * 0.5 + 1.5) { this.strike = 0; return { kind: t.fear > 0 ? 'dodged' : 'caught', t }; }
    return this.strike <= 0 ? { kind: t.fear > 0 ? 'dodged' : 'short', t } : null;
  }
  stop(): void { this.strike = this.left = 0; this.found = this.aim = null; }
}

/** A shell between its toothed limbs. It can be carried off, and every crack flashes. */
export class Cracking<T> {
  held: T | null = null; left = 0; whole = 1; private wait = 0;
  take(t: T, cracks: number): void { this.held = t; this.left = this.whole = cracks; this.wait = 0.35; }
  /** Bites down once. */ press(): 'crack' | 'open' | null { if (!this.held || this.wait > 0) return null; this.wait = 0.5; return --this.left <= 0 ? 'open' : 'crack'; }
  update(dt: number): void { this.wait = Math.max(0, this.wait - dt); }
  drop(): T | null { const t = this.held; this.held = null; return t; }
}

export type JetMood = 'roam' | 'come' | 'aim' | 'jet' | 'spent' | 'eat' | 'leave';
export type JetNews = 'heard' | 'aim' | 'hit' | 'miss' | 'crash' | 'lost' | 'blocked' | 'caught';
/** What it can find: the player, or somebody else. */
export interface Target extends At { length: number }
export const SHELL = 104;
/** A straight-shelled cephalopod, dark from end to end. It comes for flashes and for the noise of cracking shells, takes aim from afar, and shoots forward in one straight line. Whoever steps aside is safe, and coral stops it. */
export class Jetter {
  x = 0; y = -999; z = 0; yaw = 0; pitch = 0; speed = 0; phase = 0; /** How wide its arms are open. */ open = 0; /** How much its eyes shine. */ eyes = 0; mood: JetMood = 'roam'; timer = 6; mine = false; /** How much it has heard, 0 to 1. */ heard = 0; off = 0; full = 0; private to = { x: 0, y: 0, z: 0 }; private tries = 0; private spin = 0; private prey: Target | null = null; private rand: () => number; /** Seconds since the player gave itself away. */ private quiet = 9;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  static readonly AIM = 1.35; static readonly LOCK = 0.5; static readonly PACE = 215; static readonly FAR = 0.8;
  get after(): boolean { return this.mine && (this.mood === 'come' || this.mood === 'aim' || this.mood === 'jet'); }
  get level(): number { return !this.mine ? this.heard * 0.28 : this.mood === 'jet' ? 1 : this.mood === 'aim' ? 0.9 : this.mood === 'come' ? 0.6 : 0; }
  /** The point of its arms. */ get tip(): At { const c = Math.cos(this.pitch), L = SHELL * 0.52; return { x: this.x + Math.sin(this.yaw) * c * L, y: this.y + Math.sin(this.pitch) * L, z: this.z + Math.cos(this.yaw) * c * L }; }
  place(x: number, y: number, z: number, yaw = this.rand() * 6.283): void { Object.assign(this, { x, y, z, yaw, pitch: 0, speed: 0, spin: 0, eyes: 0, open: 0, mood: 'roam', timer: 5 + this.rand() * 5, mine: false, heard: 0 }); this.goal(x, y, z); }
  private goal(x: number, y: number, z: number): void { this.to = { x, y, z }; }
  /** Something shone or cracked. `much` is 0 to 1. */
  hear(much: number): void { this.quiet = 0; if (this.off <= 0) this.heard = clamp(this.heard + much * mode.sight); }
  /** Makes it strike along one line, as in the last chapter. */
  strike(from: At, at: At): void { this.place(from.x, from.y, from.z, Math.atan2(at.x - from.x, at.z - from.z)); this.mine = true; this.tries = 9; this.mood = 'aim'; this.timer = Jetter.AIM * mode.warn * 1.6; this.goal(at.x, at.y, at.z); this.off = 0; }
  private leave(me: At, over: Over, off: number): void { const w = Math.atan2(this.x - me.x, this.z - me.z) + (this.rand() - 0.5), x = me.x + Math.sin(w) * 190, z = me.z + Math.cos(w) * 190; this.goal(x, over(x, z) + 30, z); this.mood = 'leave'; this.timer = 9; if (this.mine) { this.heard = 0; this.off = off * mode.peace; } this.mine = false; this.tries = 0; }
  /** `stop` says how far a straight line runs before it meets coral, and `safe` whether the player is wedged where no long shell fits. */
  update(dt: number, me: Target & { open: boolean; safe: boolean; lit: number }, over: Over, stop: (x: number, y: number, z: number, yaw: number, far: number) => number, other: (p: At, reach: number) => Target | null): JetNews | null {
    this.timer -= dt; this.off = Math.max(0, this.off - dt); this.full = Math.max(0, this.full - dt); this.quiet += dt; let told: JetNews | null = null, pace = 0, turn = 0.8, eyes = 0.12, open = 0; if (me.open && me.lit > 0.35) this.hear(me.lit * 0.085 * dt); else this.heard = Math.max(0, this.heard - dt * 0.025);
    if (this.mine && !me.open && this.mood !== 'jet') this.leave(me, over, 12); const D = (p: At) => Math.hypot(p.x - this.x, p.z - this.z), way = (p: At) => wrapAngle(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw);
    // The noise of a shell is worth more to it than whatever else it was after.
    if (!this.mine && me.open && this.heard >= 0.8 && this.off <= 0 && (this.mood === 'roam' || this.mood === 'come' || this.mood === 'leave' || this.mood === 'spent')) { this.mood = 'come'; this.mine = true; this.prey = null; this.timer = 16; this.tries = 0; told = 'heard'; }
    switch (this.mood) {
      case 'roam': pace = 17;
        if (D(this.to) < 25 || this.timer < 0) { this.timer = 14; const p = this.full <= 0 && this.heard < 0.4 && this.rand() < 0.75 ? other(this, 150) : null; if (p) { this.prey = p; this.mood = 'come'; this.timer = 10; } else { const a = this.rand() * 6.283, d = 105 + this.rand() * 70, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; this.goal(x, over(x, z) + 22 + this.rand() * 20, z); } } break;
      case 'come': {
        const p = this.mine ? me : this.prey!; pace = this.mine && D(p) > 105 ? 62 : 34; turn = 1.1; eyes = 0.55; if (!this.mine || this.quiet < 2.2) this.goal(p.x, p.y, p.z); const d = D(this.to); pace *= clamp((d - 84) / 20, -0.2, 1); if (this.mine && me.safe && d < 140) { told = 'blocked'; this.leave(me, over, 16); break; }
        if (d < 132 && Math.abs(way(this.to)) < 0.3) { if (this.mine && this.quiet > 3.4 && D(me) > 14) { told = 'lost'; this.leave(me, over, 14); break; } this.mood = 'aim'; this.timer = Jetter.AIM * mode.warn; if (this.mine) told = 'aim'; } else if (this.timer < 0) this.leave(me, over, 6); break;
      }
      case 'aim': { // it follows with its arms, until it holds one line
        turn = 2.6; eyes = 1; open = clamp(1 - this.timer / Jetter.AIM); pace = this.timer < Jetter.LOCK ? -9 : 0; const p = this.mine ? me : this.prey!; if (this.timer > Jetter.LOCK && this.tries < 9 && (!this.mine || this.quiet < 2.6 || D(me) < 40)) this.goal(p.x, p.y, p.z); if (this.timer <= 0) { this.mood = 'jet'; this.timer = Jetter.FAR; this.speed = Jetter.PACE; } break; }
      case 'jet': {
        pace = Jetter.PACE; turn = 0; eyes = 1; open = 1; const t = this.tip, near = (p: Target) => { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = p.x - t.x, z = p.z - t.z, on = clamp(x * s + z * c, -30, 6); return Math.hypot(x - s * on, (p.y - t.y) * 0.8, z - c * on) < 6 + p.length * 0.3; };
        if (this.mine && me.open && !me.safe && near(me)) { told = 'hit'; this.leave(me, over, 14); break; } if (!this.mine && this.prey && near(this.prey)) { told = 'caught'; this.mood = 'eat'; this.timer = 5; this.full = 25; break; }
        const free = stop(t.x, t.y, t.z, this.yaw, this.speed * dt + 5); if (free < this.speed * dt + 4) { told = this.mine ? 'crash' : null; this.speed = -26; this.mood = 'spent'; this.timer = 2.6; this.tries = 9; break; } if (this.timer <= 0) { told = this.mine ? 'miss' : null; this.mood = 'spent'; this.timer = 1.5; this.tries++; } break; }
      case 'spent': eyes = 0.3; if (this.timer <= 0) { if (this.mine && this.tries < 2 && this.quiet < 2.5) { this.mood = 'come'; this.timer = 9; } else this.leave(me, over, this.mine ? 15 : 0); } break;
      case 'eat': eyes = 0.4; open = 0.5 + 0.5 * Math.sin(this.phase * 2); if (this.timer <= 0) this.leave(me, over, 0); break;
      case 'leave': pace = 42; turn = 0.9; if (this.timer <= 0 || D(this.to) < 26) { this.mood = 'roam'; this.timer = 5; this.goal(this.x, this.y, this.z); } break;
    }
    const jet = this.mood === 'jet', off = way(this.to); if (!jet) { this.spin = damp(this.spin, D(this.to) < 6 ? 0 : clamp(off * 2.4, -turn, turn), 5, dt); this.yaw += this.spin * dt; if (pace > 0) pace *= Math.max(0.2, Math.cos(off)); }
    this.speed = damp(this.speed, pace, jet ? 9 : this.mood === 'spent' ? 3.4 : 1.8, dt); const c = Math.cos(this.pitch); this.x += Math.sin(this.yaw) * c * this.speed * dt; this.z += Math.cos(this.yaw) * c * this.speed * dt;
    if (jet) this.y += Math.sin(this.pitch) * this.speed * dt; else { const low = Math.max(over(this.x, this.z), over(this.tip.x, this.tip.z)) + 9; if (this.mood === 'aim') { this.pitch = damp(this.pitch, clamp(Math.atan2(this.to.y - this.y, Math.max(20, D(this.to))), -0.5, 0.35), 5, dt); if (this.y < low) this.y = damp(this.y, low, 2, dt); } else { this.pitch = damp(this.pitch, 0, 2, dt); this.y = damp(this.y, Math.max(low, this.to.y + (this.mood === 'come' ? 12 : 0)), 0.9, dt); } }
    this.eyes = damp(this.eyes, eyes, 5, dt); this.open = damp(this.open, open, 7, dt); this.phase += dt * (1 + Math.abs(this.speed) * 0.05); return told;
  }
}
