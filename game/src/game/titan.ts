import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { gap, LID, SEA, steer, SURFACE, swim, type Feared, type P, type Swim } from './shale-sea.ts';

/**
 * Titanichthys, the giant that strains its food out of the water, as rules. It cruises with its mouth open just over the dead water. Bitten, it flees and beats with its tail; brought down, it sinks, and whoever
 * wants to eat has to be quick, or strong enough to hold it up. One unit is ten centimetres. That Dunkleosteus ate it is our guess: no meal was ever found inside one.
 */
export const WHOLE = 15, BITES = 3, ARMOUR = 0.34;
export type GiantMood = 'cruise' | 'flee' | 'tired' | 'sweep' | 'sink';
export type GiantNews = 'sweeps' | 'slap' | 'falls' | 'dark' | 'lost';
export class Giant implements Swim {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; turn = 0; speed = 0; vy = 0; phase = 0; length: number; mood: GiantMood = 'cruise'; left = 0; hits = 0; meat = WHOLE; roll = 0; jaw = 0.7; /** Which way the tail is drawn back, and how far. */ bend = 0; goal: P = { x: 0, y: -28, z: 0 }; /** How strongly somebody holds it up, in units a second. */ lift = 0; /** How it is being pulled about. */ pull = { x: 0, z: 0 }; private near = 0; private side = 1; private rest = 0; private rand: () => number; private deep = false; private hit = false;
  constructor(length = 40, rand: () => number = Math.random) { this.length = length; this.rand = rand; }
  get dead(): boolean { return this.mood === 'sink'; }
  place(x: number, y: number, z: number, yaw: number): void { Object.assign(this, { ...swim(this.length), x, y, z, yaw, speed: 12, mood: 'cruise', left: 0, hits: 0, meat: WHOLE, roll: 0, jaw: 0.7, bend: 0, lift: 0, near: 0, rest: 0, deep: false }); this.pull = { x: 0, z: 0 }; }
  /** A point on its back line: 0 at the snout, 1 at the tail. */
  along(t: number): P { const c = Math.cos(this.pitch), d = (0.47 - 0.94 * t) * this.length; return { x: this.x + Math.sin(this.yaw) * d * c, y: this.y + Math.sin(this.pitch) * d, z: this.z + Math.cos(this.yaw) * d * c }; }
  /** Half as thick as it is there. */
  thick(t: number): number { return this.length * (t < 0.3 ? lerp(0.055, 0.1, smooth(0, 0.2, t)) : lerp(0.1, 0.018, smooth(0.3, 0.95, t))); }
  /** The nearest part of it: how far from its skin, and where on it, 0 to 1. */
  touch(p: P): { d: number; t: number } { let d = 1e9, at = 0; for (let i = 0; i <= 14; i++) { const t = i / 14, k = gap(this.along(t), p) - this.thick(t); if (k < d) { d = k; at = t; } } return { d, t: at }; }
  /** Jaws shut on it at speed. Its armour turns them away. */
  bitten(p: P, hard: boolean, reach = 4.5): 'armour' | 'weak' | 'flesh' | 'down' | null { const k = this.touch(p); if (k.d > reach || this.dead) return null; if (k.t < ARMOUR) { this.scare(p, 2.2); return 'armour'; } if (!hard) { this.scare(p, 2.6); return 'weak'; } this.hits++; if (this.hits >= BITES) { this.mood = 'sink'; this.left = 0; this.speed *= 0.4; return 'down'; } this.scare(p, 4.2); return 'flesh'; }
  scare(from: P, s: number): void { this.mood = 'flee'; this.left = s; this.near = 0; this.side = wrapAngle(Math.atan2(from.x - this.x, from.z - this.z) - this.yaw) > 0 ? -1 : 1; }
  /** Takes a piece out of it. */
  piece(): boolean { if (!this.dead || this.meat <= 0) return false; this.meat--; return true; }
  update(dt: number, me: (P & { length: number }) | null, lid = LID): GiantNews | null {
    this.left -= dt; this.rest = Math.max(0, this.rest - dt);
    if (this.dead) {
      // Without its strokes the heavy armour pulls it under, head first at the start.
      const sink = -4.6 * smooth(0, 3, -this.left) * lerp(1, 0.7, 1 - this.meat / WHOLE); this.vy = damp(this.vy, clamp(sink + this.lift, -7, 5), 1.6, dt); this.y = Math.min(SURFACE - 14, this.y + this.vy * dt); this.speed = damp(this.speed, 0, 0.5, dt); this.x += (Math.sin(this.yaw) * this.speed + this.pull.x) * dt; this.z += (Math.cos(this.yaw) * this.speed + this.pull.z) * dt; this.pull.x *= Math.exp(-2 * dt); this.pull.z *= Math.exp(-2 * dt); this.pitch = damp(this.pitch, -0.3 + 0.1 * Math.sin(this.left * 0.5), 0.5, dt); this.roll = damp(this.roll, 1.9, 0.28, dt); this.jaw = damp(this.jaw, 0.35, 1, dt); this.bend = damp(this.bend, 0.1, 1, dt); this.turn = damp(this.turn, 0, 1, dt); this.phase += dt * 0.15; this.lift = 0;
      if (this.meat <= 0) return 'lost'; if (!this.deep && this.y < lid) { this.deep = true; return 'dark'; } if (this.y > lid + 6) this.deep = false; return null;
    }
    const tail = this.along(0.9), close = me ? gap(me, tail) : 1e9; let news: GiantNews | null = null;
    if (this.mood === 'sweep') {
      // The tail is drawn to one side, and then lashes across.
      steer(this, dt, this.yaw, this.y, 10, 0.4); if (this.left > 0) this.bend = damp(this.bend, 0.62 * this.side, 4, dt); else { this.bend = damp(this.bend, -0.7 * this.side, 13, dt); if (!this.hit && close < 15 + (me?.length ?? 0) * 0.16) { this.hit = true; news = 'slap'; } } if (this.left < -0.4) { this.mood = 'cruise'; this.rest = 4.5; } return news;
    }
    this.bend = damp(this.bend, 0, 3, dt); const flee = this.mood === 'flee', tired = this.mood === 'tired';
    if (flee) { steer(this, dt, this.yaw + 0.5 * this.side, clamp(this.y + 10 * Math.sin(this.phase * 0.4), lid + 26, 60), 66, 0.55, 2.4); this.jaw = damp(this.jaw, 0.05, 4, dt); if (this.left < 0) { this.mood = 'tired'; this.left = 7; } return null; }
    // After each flight it is spent for a while, and with every bite a little slower.
    if (!tired && Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 40) this.aim(); steer(this, dt, Math.atan2(this.goal.x - this.x, this.goal.z - this.z), clamp(this.goal.y, lid + 20, 60), tired ? 15 : 17 - this.hits * 2, 0.32, 1.6); this.jaw = damp(this.jaw, tired ? 0.3 : 0.62 + 0.14 * Math.sin(this.phase * 0.35), 1.4, dt); if (tired && this.left < 0) this.mood = 'cruise';
    this.near = me && close < 24 ? this.near + dt : Math.max(0, this.near - dt); if (this.hits > 0 && this.near > 0.9 && this.rest <= 0) { this.mood = 'sweep'; this.left = 0.75; this.near = 0; this.hit = false; this.side = wrapAngle(Math.atan2(me!.x - this.x, me!.z - this.z) - this.yaw) > 0 ? -1 : 1; return 'sweeps'; } return news;
  }
  aim(me: P = this, wide = 260): void { const a = this.rand() * 6.283, d = wide * (0.5 + 0.5 * this.rand()); let x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; const k = Math.hypot(x, z) / (SEA * 0.82); if (k > 1) { x /= k; z /= k; } this.goal = { x, y: lerp(-36, 4, this.rand()), z }; }
  get feared(): Feared { return { x: this.x, y: this.y, z: this.z, length: this.length * 0.35, speed: this.speed * 0.3 }; }
}

/** A carcass is torn by throwing the whole body from side to side, as crocodiles and large sharks do. Holding one key does nothing. */
export class Grip {
  on = false; /** How far the piece has come loose, 0 to 1. */ loose = 0; side = 0; private held = 0; swallow = 0;
  /** Lets go. */ free(): void { this.on = false; this.loose = this.side = this.held = 0; }
  /** `lean` is how far the keys push to one side, -1 to 1. Returns true when a piece comes off. */
  update(dt: number, lean: number): boolean { this.swallow = Math.max(0, this.swallow - dt); if (!this.on || this.swallow > 0) return false; this.held += dt; const s = lean > 0.4 ? 1 : lean < -0.4 ? -1 : 0; if (s && s !== this.side) { if (this.held > 0.2 || !this.side) { this.loose += this.side ? 0.25 * clamp(this.held / 0.34, 0.5, 1) : 0.08; this.side = s; this.held = 0; } } this.loose = Math.max(0, this.loose - dt * (this.held > 0.9 ? 0.25 : 0.02)); if (this.loose < 1) return false; this.loose = 0; this.swallow = 0.9; return true; }
}
