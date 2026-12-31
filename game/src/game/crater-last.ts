import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { inside, lip, Raptor, TOP, type Build, type Loner, type Pile, type Target, type Water } from './crater.ts';
import { mode } from './mode.ts';

/** The two last chapters of the crater as rules, with nothing drawn. Both are about the line between bright and black water, seen from either side. All of it is our guess. */

/** The largest Pentecopterus, about 1.7 m long. */
export const GIANT: Build = { length: 168, cruise: 34, stalk: 62, spring: 250, sight: 900, reach: 1e9, wind: 1.1, tries: 99, room: 150, air: 1e9, lies: true };
/** How deep under the haze it has to be led, and how long it can go without oxygen there. */
export const DEEP = 62, WIND = 17;
export type DuelEvent = 'comes' | 'rears' | 'springs' | 'bite' | 'miss' | 'under' | 'hears' | 'turns' | 'breathes' | 'bored' | 'sinks' | 'done' | null;

/** Lead the giant into the dark, lose it there, and cut off its way up. */
export class Duel {
  phase: 'lure' | 'lose' | 'race' | 'sink' | 'over' = 'lure'; readonly hunter: Raptor; /** What is left of its breath. */ wind = 1; /** How well it knows where the player is, 0 to 1. */ heard = 0; private idle = 0; private below = 0; private quiet = 0; private hot = 0; private timer = 0; private shy = 0; private rand: () => number; time = 0;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.hunter = new Raptor(GIANT, rand, GIANT.length); }
  begin(x: number, y: number, z: number, yaw: number): void { const h = this.hunter; h.place(x, y, z, yaw); h.mood = 'stalk'; this.phase = 'lure'; this.wind = 1; this.heard = 1; this.idle = this.below = this.quiet = this.hot = 0; this.shy = 2.5; }
  get progress(): number { return this.phase === 'lure' ? 0 : this.phase === 'lose' ? 0.2 + 0.4 * (1 - this.wind) : this.phase === 'race' ? 0.65 : 1; }
  get round(): number { return this.phase === 'lure' ? 1 : this.phase === 'lose' ? 2 : 3; }
  /** `effort` is how hard the player swims, 0 to 1. */
  update(dt: number, t: Target, w: Water, effort: number): DuelEvent {
    const h = this.hunter, L = h.length, d = Math.hypot(t.x - h.x, t.y - h.y, t.z - h.z); this.time += dt; if (this.phase === 'over') return null;
    if (this.phase === 'sink') { h.speed = damp(h.speed, 0, 1, dt); h.vy = damp(h.vy, -26, 1.2, dt); h.y += h.vy * dt; h.pitch = damp(h.pitch, 0.25, 1, dt); h.reach = damp(h.reach, 0, 2, dt); const f = w.floor(h.x, h.z) + L * 0.06; if (h.y < f) h.y = f; this.timer += dt; if (this.timer > 4) { this.phase = 'over'; return 'done'; } return null; }
    if (this.phase === 'lure') {
      // It goes for the player and never tires of it, but one that stays far off bores it. It leaves a moment to breathe.
      this.shy = Math.max(0, this.shy - dt); this.idle = d > 330 ? this.idle + dt : 0; if (this.idle > 6) { this.idle = 0; this.shy = 4; return 'bored'; }
      if (this.shy > 0) { this.swim(dt, { x: h.x + Math.sin(h.yaw) * 50, y: Math.max(h.y, w.lid - 20), z: h.z + Math.cos(h.yaw) * 50 }, 20, w); return null; }
      const e = h.update(dt, { ...t, cover: 0, dark: false }, w), deep = h.y < w.lid - DEEP * 0.6; this.below = deep ? this.below + dt : 0; if (this.below > 0.8 && h.mood !== 'spring' && h.mood !== 'rear') { this.phase = 'lose'; this.heard = 1; Object.assign(h.last, { x: t.x, y: t.y, z: t.z }); this.quiet = 0; this.hot = 0; h.mood = 'grope'; return 'under'; }
      if (e === 'bite' || e === 'miss') this.shy = e === 'bite' ? 4.5 : 2.4; if (this.phase === 'lure' && !deep) this.wind = Math.min(1, this.wind + dt / 60); return e === 'quit' ? null : e;
    }
    if (this.phase === 'lose') {
      this.wind = Math.max(0, this.wind - (dt * mode.air) / (WIND * lerp(1.35, 0.8, this.heard))); const loud = effort > 0.42 && d < 330; let e: DuelEvent = null;
      if (this.hot > 0 || h.mood === 'spring') { const s = h.update(dt, { ...t, x: h.last.x, y: h.last.y, z: h.last.z, cover: 0, dark: false }, w), hit = h.mood === 'spring' && Math.hypot(t.x - h.mouth.x, t.y - h.mouth.y, t.z - h.mouth.z) < L * 0.09 + t.length * 0.24; this.hot -= dt; if (hit || s === 'bite' || s === 'miss' || s === 'quit') { this.hot = 0; h.mood = 'grope'; h.timer = 9; this.heard = 0.2; this.wind = Math.max(0, this.wind - 0.16); this.quiet = 0; return hit ? 'bite' : 'miss'; } return s === 'rears' || s === 'springs' ? s : null; }
      this.heard = clamp(this.heard + dt * (loud ? 0.75 * effort * lerp(1.3, 0.5, clamp(d / 330)) : -0.5)); if (loud) { Object.assign(h.last, { x: t.x, y: t.y, z: t.z }); if (this.quiet > 1.2) e = 'hears'; this.quiet = 0; } else this.quiet += dt;
      if (this.heard > 0.85 && d < L * 1.35 && this.quiet < 0.3) { this.hot = 4; h.mood = 'rear'; h.timer = GIANT.wind * mode.warn; return 'rears'; }
      const a = this.time * 0.55, r = L * lerp(0.75, 0.2, this.heard); this.swim(dt, { x: h.last.x + Math.sin(a) * r, y: Math.min(h.last.y, w.lid - DEEP), z: h.last.z + Math.cos(a) * r }, lerp(26, 60, this.heard), w); h.reach = damp(h.reach, 0.35 + 0.35 * Math.sin(this.time * 2.2), 5, dt); if (h.reach > 0.5 && this.rand() < dt * 0.3) h.reach = 0.9;
      // Nobody there: it goes up again while it still can.
      if (this.quiet > 9 || d > 420) { this.phase = 'lure'; this.shy = 5; this.wind = Math.max(this.wind, 0.7); this.below = 0; return 'bored'; }
      if (this.wind < 0.3) { this.phase = 'race'; this.timer = 0; this.hot = 0; h.mood = 'home'; return 'turns'; } return e;
    }
    // The race: it wants to go up, slowly now, and one more lunge would be its last.
    if (this.hot > 0) { const s = h.update(dt, { ...t, cover: 0, dark: false }, w); this.hot -= dt; if (s === 'bite' || s === 'miss' || s === 'quit' || this.hot <= 0) { this.phase = 'sink'; this.timer = 0; return s === 'bite' ? 'bite' : 'sinks'; } return s === 'rears' || s === 'springs' ? s : null; }
    this.swim(dt, { x: h.x + Math.sin(h.yaw) * 60, y: w.lid + 60, z: h.z + Math.cos(h.yaw) * 60 }, 24, w, 9.5); this.wind = Math.max(0.08, this.wind - dt / 60); this.timer += dt; if (this.timer > 1.2 && d < L * 1.15 && d > L * 0.62 && t.y > h.y - 18) { this.hot = 4; h.mood = 'rear'; h.timer = GIANT.wind * 0.8 * mode.warn; return 'rears'; }
    if (h.y > w.lid + 22) { this.phase = 'lure'; this.shy = 6; this.wind = 0.7; this.below = 0; return 'breathes'; } return null;
  }
  private swim(dt: number, to: { x: number; y: number; z: number }, pace: number, w: Water, rise = 40): void { const h = this.hunter, L = h.length; h.turn = damp(h.turn, clamp(wrapAngle(Math.atan2(to.x - h.x, to.z - h.z) - h.yaw) * 1.8, -1.1, 1.1), 4, dt); h.yaw += h.turn * dt; h.speed = damp(h.speed, pace, 2, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.vy = damp(h.vy, clamp((to.y - h.y) * 1.2, -45, rise), 3, dt); h.y += h.vy * dt; const f = w.floor(h.x, h.z) + L * 0.08; if (h.y < f) { h.y = damp(h.y, f, 12, dt); h.vy = Math.max(0, h.vy); } h.pitch = damp(h.pitch, clamp(Math.atan2(h.vy, Math.max(h.speed, 30)), -0.6, 0.6), 4, dt); h.reach = damp(h.reach, 0, 5, dt); h.phase += dt * 1.6; }
}

export type TowEvent = 'bends' | 'pulls' | 'slips' | 'lost' | 'third' | 'spent' | 'back' | 'done' | null;
/** Spring at the largest conodont of the crater, hold on while it dives into the dark, and bring it back up into the light. */
export class Tow {
  phase: 'roam' | 'held' | 'spent' | 'flee' | 'over' = 'roam'; readonly prey: Loner; /** Its strength, and the player's hold. */ strength = 1; grip = 1; /** The way it pulls, in radians, and whether it is only bending that way yet. */ way = 0; bends = false; ledge: { x: number; y: number; z: number } | null = null; private timer = 0; private side = 1; private rand: () => number; private slip = false; private goal = { x: 0, y: 0, z: 0 }; vy = 0;
  constructor(rand: () => number = Math.random, length = 60) { this.rand = rand; this.prey = { id: 'iowagnathus', slot: 0, x: 0, y: -999, z: 0, yaw: 0, pitch: 0, bank: 0, speed: 0, vy: 0, phase: 0, length, mood: 'cruise', timer: 0, gone: 0, held: false, goal: this.goal, act: 0 }; }
  begin(x: number, y: number, z: number): void { Object.assign(this.prey, { x, y, z, yaw: this.rand() * 6, speed: 30, vy: 0, bank: 0 }); Object.assign(this.goal, { x, y, z }); this.phase = 'roam'; this.strength = 1; this.grip = 1; }
  get progress(): number { return this.phase === 'spent' ? 0.85 : this.phase === 'over' ? 1 : (1 - this.strength) * 0.8; }
  /** Caught by a spring. */
  seize(): void { this.phase = 'held'; this.grip = 1; this.slip = false; this.timer = 1; this.bends = true; this.pick(); this.vy = -10; }
  private pick(): void { this.side = this.rand() < 0.72 ? -this.side : this.side; }
  letGo(): TowEvent { this.phase = 'flee'; this.timer = 7; return 'lost'; }
  /** `steer` is where the player pushes, x and z of at most length 1, and `up` whether it paddles upwards. `p` is where the player is; in a hold both move together, by `vx`, `vy`, `vz`. */
  update(dt: number, p: { x: number; y: number; z: number }, steer: { x: number; z: number; up: number }, w: Water, piles: Pile[]): TowEvent {
    const f = this.prey, L = f.length; f.phase += dt * (this.phase === 'held' ? 9 * (0.5 + this.strength) : 3 + f.speed * 0.06); f.act = damp(f.act, this.phase === 'held' ? 0.5 + 0.5 * Math.sin(f.phase * 0.7) : 0, 8, dt); if (this.phase === 'over') return null;
    if (this.phase === 'held') {
      this.timer -= dt; let e: TowEvent = null; if (this.timer <= 0) { if (this.bends) { this.bends = false; this.timer = lerp(1.5, 2.3, this.rand()); e = 'pulls'; } else { this.bends = true; this.pick(); this.timer = 0.75 * mode.warn; e = 'bends'; } }
      const bow = f.yaw + this.side * 1.25; this.way = bow; f.bank = damp(f.bank, this.side * (this.bends ? 0.9 : 1.6), 5, dt); f.yaw += (this.bends ? 0.1 : 0.62) * this.side * dt; const against = -(steer.x * Math.sin(bow) + steer.z * Math.cos(bow)), was = Math.ceil(this.strength * 3);
      if (this.bends) this.grip = clamp(this.grip + dt * 0.35); else if (against > 0.45) { this.strength = Math.max(0, this.strength - dt / 17); this.grip = clamp(this.grip + dt * 0.12); } else this.grip = clamp(this.grip - dt * (against < -0.3 ? 0.62 : 0.4));
      const pull = this.bends ? 0.35 : against > 0.45 ? 0.45 : 1; this.vy = damp(this.vy, -34 * pull * (0.35 + 0.65 * this.strength) + (steer.up > 0 ? 25 : steer.up < 0 ? -16 : 0), 2.4, dt); f.speed = damp(f.speed, 26 * pull, 3, dt); f.pitch = damp(f.pitch, clamp(this.vy / 40, -0.7, 0.5), 3, dt);
      if (this.grip <= 0) return this.letGo(); if (this.strength <= 0) { this.phase = 'spent'; const at = piles.filter((o) => o.top > w.lid + 45 && inside(o.x, o.z) > -170 && Math.hypot(o.x - p.x, o.z - p.z) > 130).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; this.ledge = at ? { x: at.perch.x, y: at.perch.y + at.perch.h, z: at.perch.z } : { x: lip(p.z) - 20, y: w.floor(lip(p.z) - 20, p.z), z: p.z }; return 'spent'; }
      if (Math.ceil(this.strength * 3) < was) return 'third'; if (this.grip < 0.35 && !this.slip) { this.slip = true; return 'slips'; } if (this.grip > 0.5) this.slip = false; return e;
    }
    if (this.phase === 'spent') { f.act = 0.2; f.bank = damp(f.bank, 0, 3, dt); f.speed = 0; const l = this.ledge!; if (Math.hypot(l.x - p.x, l.z - p.z) < 26 + L * 0.4 && Math.abs(p.y - l.y) < 34) { this.phase = 'over'; return 'done'; } return null; }
    // On its own it cruises over the slope, slower for whoever lies still, and gets back some of its strength after a fight.
    let pace = 27; const d = Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z); let e: TowEvent = null; if (this.phase === 'flee') { this.timer -= dt; pace = 95; if (this.timer > 6.8) { const a = Math.atan2(f.x - p.x, f.z - p.z); Object.assign(this.goal, { x: f.x + Math.sin(a) * 160, y: w.lid - 40, z: f.z + Math.cos(a) * 160 }); } if (this.timer < 4) { pace = 20; this.strength = Math.min(1, this.strength + dt * 0.05); } if (this.timer <= 0) { this.phase = 'roam'; e = 'back'; } }
    else { if (Math.hypot(this.goal.x - f.x, this.goal.z - f.z) < 40 || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) > 260) { const a = this.rand() * 6.283, r = lerp(30, 130, this.rand()), z = p.z + Math.cos(a) * r, x = clamp(p.x + Math.sin(a) * r, lip(z) - 60, lip(z) + 330); Object.assign(this.goal, { x, z, y: Math.min(TOP - 20, Math.max(w.floor(x, z) + 30, w.lid + 40, p.y + lerp(-20, 45, this.rand()))) }); } if (d < 60) pace = 38; }
    const gx = this.goal.x - f.x, gy = this.goal.y - f.y, gz = this.goal.z - f.z, off = clamp(wrapAngle(Math.atan2(gx, gz) - f.yaw) * 2, -1.8, 1.8); f.bank = damp(f.bank, off, 4, dt); f.yaw += f.bank * dt; f.speed = damp(f.speed, pace, 2, dt); f.vy = damp(f.vy, clamp(gy, -pace * 0.7, pace * 0.7), 3, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; f.y = Math.max(f.y + f.vy * dt, w.floor(f.x, f.z) + L * 0.14); f.pitch = damp(f.pitch, clamp(Math.atan2(f.vy, f.speed + 6), -0.7, 0.7), 4, dt); return e;
  }
  /** Keeps it in the claws of the player. */
  carry(m: { x: number; y: number; z: number }, dt: number, spread: number): void { const f = this.prey, k = 14, w = this.phase === 'held' && !this.bends ? Math.sin(f.phase * 1.2) * spread * 0.05 : 0; f.x = damp(f.x, m.x + w, k, dt); f.y = damp(f.y, m.y, k, dt); f.z = damp(f.z, m.z - w, k, dt); }
}

/** A tuft of threads with small swimmers in hiding. */
export interface Tuft { x: number; y: number; z: number; size: number; left: number; rest: number }
/** One that was raked out, and darts for the next tuft. */
export interface Stir { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; left: number; phase: number; length: number }
/** Raking: hold to sweep the threads, close the limbs on what comes out. Threads clog the rake, so every sweep is short. */
export class Rake {
  readonly loose: Stir[] = []; clog = 0; /** Too full of threads to go on. */ stuck = false; private sweep = 0; private rand: () => number; readonly tufts: Tuft[];
  constructor(tufts: Tuft[], rand: () => number = Math.random) { this.tufts = tufts; this.rand = rand; }
  near(p: { x: number; z: number }, reach: number): Tuft | null { let best: Tuft | null = null, d = reach; for (const t of this.tufts) { const k = Math.hypot(t.x - p.x, t.z - p.z) - t.size * 0.35; if (k < d && t.left > 0) { d = k; best = t; } } return best; }
  /** Returns how many have just come out. */
  update(dt: number, p: { x: number; y: number; z: number }, hold: boolean, reach: number): number {
    let out = 0; for (const t of this.tufts) if (t.rest > 0 && (t.rest -= dt) <= 0) t.left = 3; const on = hold && !this.stuck, t = on ? this.near(p, reach) : null; if (on && t) { this.clog = clamp(this.clog + dt / 1.7); this.sweep += dt; if (this.sweep > 0.42) { this.sweep = 0; out = Math.min(t.left, this.rand() < 0.4 ? 2 : 1); t.left -= out; if (t.left <= 0) t.rest = 38; for (let i = 0; i < out; i++) { const a = this.rand() * 6.283, v = 11 + this.rand() * 8; this.loose.push({ x: t.x, y: t.y + 3, z: t.z, yaw: a, vx: Math.sin(a) * v, vy: 9 + this.rand() * 6, vz: Math.cos(a) * v, left: 5, phase: 0, length: 1.8 + this.rand() * 0.8 }); } } if (this.clog >= 1) this.stuck = true; } else { this.sweep = 0; if (!hold || this.stuck) this.clog = Math.max(0, this.clog - dt / (this.stuck ? 1.1 : 0.9)); if (this.clog <= 0) this.stuck = false; }
    for (let i = this.loose.length - 1; i >= 0; i--) { const s = this.loose[i]; s.left -= dt; s.phase += dt * 9; const slow = s.left < 3.4 ? 0.35 : 1; s.vx = damp(s.vx, s.vx * slow, 1.6, dt); s.vz = damp(s.vz, s.vz * slow, 1.6, dt); s.vy = damp(s.vy, s.left < 1.6 ? -9 : 0, 1.8, dt); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.left <= 0) this.loose.splice(i, 1); } return out;
  }
  grab(p: { x: number; y: number; z: number }, reach: number): number { let n = 0; for (let i = this.loose.length - 1; i >= 0; i--) { const s = this.loose[i]; if (Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) < reach) { this.loose.splice(i, 1); n++; } } return n; }
}

/** How a sea scorpion gets about in the crater: it walks up and over the rocks, springs from their edges, and swims a little. */
export class Climber {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; turn = 0; speed = 0; vy = 0; size = 1; grounded = true; stamina = 1; /** In the air after a spring. */ flight = 0; /** Drawn back to spring, 0 to 1. */ crouch = 0; blocked = 0; /** Climbing straight up a face. */ steep = 0; readonly ride: number; full: number; private ground: (x: number, z: number) => number;
  constructor(full: number, ride: number, ground: (x: number, z: number) => number) { this.full = full; this.ride = ride; this.ground = ground; }
  get length(): number { return this.full * this.size; }
  place(x: number, z: number, yaw: number): void { Object.assign(this, { x, z, yaw, y: this.ground(x, z) + this.ride * this.length, pitch: 0, turn: 0, speed: 0, vy: 0, grounded: true, flight: 0, crouch: 0, stamina: 1, steep: 0 }); }
  /** How far it stands above what lies in front of it, and so how much farther a spring carries. */
  get ledge(): number { const L = this.length, h = this.ground(this.x, this.z); let low = h; for (const a of [-0.5, 0, 0.5]) for (const r of [0.7, 1.3]) low = Math.min(low, this.ground(this.x + Math.sin(this.yaw + a) * L * r, this.z + Math.cos(this.yaw + a) * L * r)); return clamp((h - low) / (L * 0.9)); }
  /** Springs that way: `dive` is the angle up or down. */
  spring(way: number, dive: number, pace: number): void { this.yaw = way; this.speed = pace * Math.cos(dive); this.vy = pace * Math.sin(dive); this.flight = 0.55; this.grounded = false; this.crouch = 0; }
  update(dt: number, want: { x: number; z: number; up: number; dash: boolean }, limit: (p: { x: number; z: number }) => void, crouched = false): void {
    const L = this.length, q = Math.sqrt(this.size), amount = Math.min(1, Math.hypot(want.x, want.z)), foot = (d: number) => this.ground(this.x + Math.sin(this.yaw) * d, this.z + Math.cos(this.yaw) * d) + this.ride * L; this.flight = Math.max(0, this.flight - dt); this.crouch = clamp(this.crouch + (crouched && this.grounded ? dt / 0.45 : -dt / 0.2));
    const swims = want.up > 0 && this.stamina > (this.grounded ? 0.25 : 0), dash = want.dash && amount > 0.05 && this.stamina > 0.05; this.stamina = clamp(this.stamina + (swims ? -dt / 4.2 : dash ? -dt / 5 : this.grounded ? dt / 2.6 : dt / 9)); let goal = 0;
    if (this.flight <= 0) { const walk = this.grounded && !swims; if (amount > 0.05) { const diff = wrapAngle(Math.atan2(want.x, want.z) - this.yaw), rate = 2.6 / Math.sqrt(Math.max(0.35, this.size)); this.turn = damp(this.turn, clamp(diff * 3.4, -rate, rate), 6, dt); goal = amount * (walk ? 74 : 92) * (dash ? 1.65 : 1) * q * Math.max(0.2, Math.cos(diff)) * (crouched && walk ? 0.12 : 1); } else this.turn = damp(this.turn, 0, 6, dt); this.yaw += this.turn * dt; }
    const here = foot(0), nose = foot(L * 0.54), rise = Math.max(nose, foot(L * 0.24)) - this.y; let lean = 0;
    if (this.grounded && !swims && this.flight <= 0) {
      // A face in front of it: up, with the body along the rock, and over the edge. The middle follows the head before it is there, so that the head never goes into the rock.
      const face = rise > L * 0.26; this.steep = damp(this.steep, face && goal > 1 ? 1 : 0, 9, dt); goal *= face ? 0.05 : lerp(1, 0.35, clamp(rise / (L * 0.26))); this.speed = damp(this.speed, goal, face ? 16 : 7, dt); const up = 62 * q, to = Math.max(here, here + Math.max(0, nose - here - L * 0.05) * 0.42, nose - L * 0.24, foot(L * 0.24) - L * 0.12);
      if (face && amount > 0.05) { this.y += Math.min(up * dt, rise); this.vy = up; } else if (to > this.y) { this.y = Math.min(to, this.y + Math.max(up * 1.6, (to - this.y) * 9) * dt); this.vy = 0; } else if (this.y - to > L * 0.22 + 2 && this.steep < 0.3) { this.grounded = false; this.vy = 0; } else { this.y = damp(this.y, to, 10, dt); this.vy = 0; }
      lean = this.steep > 0.4 ? 1.15 * this.steep : clamp(Math.atan2(nose - foot(-L * 0.3), L * 0.74), -0.7, 0.8);
    } else {
      this.steep = damp(this.steep, 0, 8, dt); this.speed = damp(this.speed, goal, this.flight > 0 ? 0.5 : 2.2, dt); this.vy = damp(this.vy, swims ? 52 * q : this.flight > 0 ? this.vy - 30 * dt : (want.up < 0 ? -70 : -34) * q, this.flight > 0 ? 6 : 3.4, dt); this.y += this.vy * dt; const f = Math.max(here, foot(L * 0.2) - L * 0.12); if (this.y <= f && !swims) { this.y = Math.max(this.y, f - 60 * dt); this.grounded = true; this.flight = 0; } else if (this.y < f) this.y = damp(this.y, f, 14, dt); else this.grounded = false; if (this.y > TOP) this.y = damp(this.y, TOP, 5, dt); lean = clamp(Math.atan2(this.vy, Math.max(this.speed, 32 * q)), -0.6, 0.7);
    }
    this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; limit(this); this.pitch = damp(this.pitch, lean, 7, dt);
  }
}
