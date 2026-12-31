import { swing } from '../core/motion.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/** Seconds that all hunters leave the player in peace, after a bite and after an escape. A wound takes 45 seconds to heal: with a pause that long a second bite would never count, and with a short one there is no time to hide. */
export const PEACE = { /** In China, where hunters see less far and take longer to find anybody. */ delta: 17, /** In Sweden. */ tiny: 25, escape: 20 };

export type Mood = 'roam' | 'notice' | 'dart' | 'rest';
/** What sort of hunter it is. Lengths and distances in units, speeds in units per second. */
export interface Hunting { length: number; /** How far it sees prey that moves. */ sight: number; pace: number; leap: number; /** How close the prey has to be to its mouth. */ grasp: number; /** Seconds it stares before it darts. */ stare: number; high: [number, number]; /** Darts before it gives up. */ tries: number; /** How well it aims ahead of prey that swims straight on, 0 to 1. */ lead?: number; /** It gathers itself just before it darts: it draws back a little and folds its limbs, throws them out as it goes, and glides on without beating afterwards. */ coils?: boolean }
export interface Quarry { x: number; y: number; z: number; vx: number; vz: number; length: number; speed: number; hidden: boolean; wanted: boolean; /** Somebody other than the player. */ other?: boolean }

/** It faces its prey to within this angle before it stares, and to within this one before it darts. */
const CONE = 0.85, LINED = 0.16;
/** Seconds before a dart in which one that `coils` gathers itself. */
const COIL = 0.42;
/** How a hunter's body goes along with what it does: `rate` is its beat at its usual pace in radians per second, and `open` how far it opens its limbs while it stares, 0 to 1. */
export interface Manner { rate: number; open: number; /** It holds something. */ holds?: boolean }

/** A hunter that wanders, curves round until its prey is ahead, stares while it glides closer, and then shoots at one spot. It cannot turn once it is off, and coasts out of its rush. It never stops and never turns on the spot. No graphics here. */
export class Stalker {
  mood: Mood = 'roam'; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; speed = 0; /** How fast it swings round, in radians per second. */ turn = 0; timer = 0; left = 0; /** How near it is to striking, 0 to 1. */ level = 0; tries = 0; escaped = 0; active = true; private goal = 0; private high = 30; private aim = { x: 0, y: 0, z: 1 }; /** Seconds before it hunts again. */ leave = 0; /** How much faster than usual it cruises; it wears off. */ rush = 0; readonly how: Hunting; private rand: () => number;
  /** For how long it has been curving round to somebody it means to hunt. */ drawn = 0; private rise = 0; /** What its body shows: the phase of its beat, how hard it beats, and how far its limbs are out. */ phase = 0; effort = 0.7; act = 0; private beat = 0; /** Which side of its prey it circles on, and how far it has gathered itself, 0 to 1. */ private side = 0; private coil = 0;
  constructor(how: Hunting, rand: () => number = Math.random) { this.how = how; this.rand = rand; }

  begin(x: number, z: number, away: number, floor: (x: number, z: number) => number): void { const a = this.rand() * 6.283; this.x = x + Math.cos(a) * away; this.z = z + Math.sin(a) * away; this.high = lerp(...this.how.high, this.rand()); this.y = floor(this.x, this.z) + this.high; this.yaw = this.goal = a + 2; this.mood = 'roam'; this.timer = 0; this.level = 0; this.leave = 5; this.tries = 0; this.speed = this.how.pace; this.rush = this.turn = this.rise = this.pitch = this.drawn = 0; }
  /** Leaves the player in peace for at least this long, longer or shorter by the difficulty. */
  spare(seconds: number): void { this.leave = Math.max(this.leave, seconds * mode.peace); }
  get ready(): boolean { return this.mood === 'roam' && this.leave <= 0; }
  /** Turns it another way while it roams, and to another height above the ground if one is given. */
  lead(goal: number, seconds: number, high = this.high): void { if (this.mood !== 'roam') return; this.goal = goal; this.timer = seconds; this.high = high; }
  /** Breaks off whatever it is doing. */
  stop(): void { if (this.mood !== 'roam') this.give(); }
  private give(): void { this.mood = 'roam'; this.side = 0; this.level = 0; this.tries = 0; this.leave = 12 + this.rand() * 8; this.timer = 0; this.drawn = 0; this.speed *= Math.cos(this.pitch); this.escaped++; }

  /** Seconds it takes for its own length at its usual pace: 0.6 for a small, lively hunter and 4 or more for a big, calm one. */
  get slow(): number { return this.how.length / this.how.pace; }
  /** The fastest it swings round: in wide curves while it wanders, and tighter when it means it. */
  private get wide(): number { return clamp(2.2 / this.slow, 0.45, 2); }
  private get tight(): number { return clamp(4.6 / this.slow, 1.25, 4); }
  /** Seconds it takes to push off into a dart. */
  private get spring(): number { return clamp(0.08 + 0.025 * this.slow, 0.1, 0.18) * (this.how.coils ? 1.6 : 1); }
  private head(goal: number, most: number, dt: number, force = most * 3.4): number { const off = wrapAngle(goal - this.yaw); this.turn = swing(this.turn, off, most, force, dt); this.yaw += this.turn * dt; return Math.abs(off); }
  /** It aims a little ahead of where the prey is now. */
  private mark(prey: Quarry): number { const h = this.how, dx = prey.x - this.x, dy = prey.y - this.y, dz = prey.z - this.z, d = Math.hypot(dx, dy, dz), T = d / h.leap * (h.lead ?? 0.35), ax = dx + prey.vx * T, az = dz + prey.vz * T, l = Math.hypot(ax, dy, az) || 1; this.aim = { x: ax / l, y: dy / l, z: az / l }; this.left = Math.min(d * 1.35, h.sight * 1.25); return Math.atan2(ax, az); }

  /** Returns true at the moment it has its prey. `roam` is how far from the prey it keeps wandering. */
  update(dt: number, prey: Quarry, floor: (x: number, z: number) => number, roam: number): boolean {
    const h = this.how, slow = this.slow, dx = prey.x - this.x, dy = prey.y - this.y, dz = prey.z - this.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), to = Math.atan2(dx, dz), off = Math.abs(wrapAngle(to - this.yaw)), gather = clamp(5 / slow, 1.6, 4), room = Math.max(h.length * 0.8, h.sight * 0.35), thrust = h.leap / this.spring * dt, early = this.spring * (h.coils ? 0.275 : 0.15); this.timer -= dt; this.leave = Math.max(0, this.leave - dt); let got = false; const shot = this.mood === 'dart', stare = h.stare * (prey.other ? 1 : mode.warn);
    const easy = prey.wanted && !prey.hidden, sees = easy && d < h.sight * (prey.other ? 1 : mode.sight) * lerp(0.6, 1, clamp(prey.speed / 14)) + (this.mood === 'roam' ? h.length * 0.15 : 0); // it closes in a little while it comes round
    if (this.mood === 'roam') {
      // What it decides holds for a while, and for longer the calmer it is.
      if (this.timer <= 0) { this.timer = (1 + this.rand() * 2) * clamp(slow * 0.6, 1, 2.2) * (h.coils ? 1.4 : 1); this.goal = flat > roam ? to + (this.rand() - 0.5) * 0.9 : this.goal + (this.rand() - 0.5) * 2; if (this.rand() < 0.4) this.high = lerp(...h.high, this.rand()); if (this.leave > 0 && flat < h.sight * 1.2) this.goal = to + Math.PI; }
      const after = this.leave <= 0 && (this.drawn > 0 ? easy && d < h.sight * (prey.other ? 1 : mode.sight) * 1.15 : sees); this.drawn = after ? this.drawn + dt : 0;
      // Prey beside or behind it: it comes round in a curve, and first swims on a little if there is no room for one.
      if (after) this.goal = off > 1.2 && flat < room && this.drawn < 2.2 ? this.yaw : to;
      this.head(this.goal, after ? this.tight : this.wide, dt); this.speed = damp(this.speed, h.pace * (1 + this.rush + (after ? 0.5 * clamp(off - 0.6) : 0)), gather, dt); this.rush = damp(this.rush, 0, 0.6, dt); this.level = Math.max(0, this.level - dt * 2);
      if (after && (off < CONE || this.drawn > 4)) { this.mood = 'notice'; this.timer = stare; this.drawn = 0; }
    } else if (this.mood === 'notice') {
      const line = this.mark(prey), wrong = Math.abs(wrapAngle(line - this.yaw)), arc = clamp((this.timer - 0.9) * 0.9, 0, clamp(slow * 0.25, 0, 0.8)), ready = easy && wrong < LINED;
      if (!h.coils || !this.side) this.side = wrapAngle(line - this.yaw) > 0 ? -1 : 1;
      this.head(line + this.side * arc, this.tight, dt); // a big one circles while it looks, and only then turns to face its prey
      const coils = !!h.coils && ready && this.timer < COIL; this.coil = damp(this.coil, coils ? 1 : 0, coils ? 9 : 4, dt);
      if (coils && this.timer > early) this.speed = damp(this.speed, -0.22 * h.length, 8, dt); else if (!ready || this.timer > early) this.speed = damp(this.speed, h.pace * clamp(0.18 + 0.07 * slow, 0.25, 0.42) * clamp(flat / h.length, 0.55, 1), gather, dt); else this.speed = Math.min(h.leap, this.speed + thrust); // it pushes off a moment early, so that the strike lands when it would without a run-up
      this.pitch = damp(this.pitch, clamp(Math.atan2(dy, flat), -0.9, 0.9), 4, dt); this.level = clamp(1 - this.timer / stare, 0.15, 1);
      if (!easy) { if (this.timer < stare * 0.75 || !prey.wanted) this.give(); } else if (d > h.sight * 1.5 || this.timer < -2.5) this.give();
      else if (this.timer <= 0 && ready) { this.mood = 'dart'; this.tries++; this.side = 0; } // now it is committed
    } else if (this.mood === 'dart') {
      const want = h.leap * clamp(this.left / (h.sight * (h.coils ? 0.32 : 0.25)), 0.35, 1); this.speed += clamp(want - this.speed, -thrust, thrust); this.head(Math.atan2(this.aim.x, this.aim.z), 6, dt, 70); this.pitch = damp(this.pitch, Math.asin(clamp(this.aim.y, -0.95, 0.95)), 14, dt);
      const go = this.speed * dt; this.x += this.aim.x * go; this.y += this.aim.y * go; this.z += this.aim.z * go; this.left -= go; this.level = 1;
      const mx = this.x + this.aim.x * h.length * 0.4 - prey.x, my = this.y + this.aim.y * h.length * 0.4 - prey.y, mz = this.z + this.aim.z * h.length * 0.4 - prey.z; if (prey.wanted && Math.hypot(mx, my, mz) < h.grasp + prey.length * 0.3) { got = true; this.give(); }
      else if (this.left <= 0.5) { this.mood = 'rest'; this.timer = 1.7; }
    } else {
      // It glides on, and comes round for another try if it has one left.
      const again = this.tries < h.tries && sees; this.head(this.timer < 1.3 && again && (flat > room || off < 1.2 || this.timer < 0.4) ? to : this.yaw, this.tight, dt); this.speed = damp(this.speed, h.pace * 0.9, gather, dt); this.pitch = damp(this.pitch, 0, 2, dt); this.level = damp(this.level, 0.2, 4, dt);
      if (this.timer <= 0) { if (!again) this.give(); else if (off < CONE || this.timer < -2) { this.mood = 'notice'; this.timer = stare * 0.8; } }
    }
    if (shot) this.rise = Math.sin(this.pitch) * this.speed;
    else if (this.mood === 'roam') {
      const g = floor(this.x, this.z), most = Math.max(this.speed, h.pace) * 0.5; this.rise = damp(this.rise, clamp((g + this.high - this.y) * 1.2, -most, most), 3, dt); this.y += this.rise * dt; this.pitch = damp(this.pitch, clamp(Math.atan2(this.rise, Math.max(this.speed, h.pace * 0.7)), -0.6, 0.6), 3, dt);
    } else { this.rise = Math.sin(this.pitch) * this.speed; this.y += this.rise * dt; }
    if (!shot) { const c = this.mood === 'roam' ? 1 : Math.cos(this.pitch); this.x += Math.sin(this.yaw) * this.speed * c * dt; this.z += Math.cos(this.yaw) * this.speed * c * dt; }
    const least = floor(this.x, this.z) + h.length * 0.1; if (h.coils && this.y < least && this.mood !== 'roam') { this.aim.y = Math.max(this.aim.y, damp(this.aim.y, 0, 14, dt)); this.pitch = Math.max(this.pitch, damp(this.pitch, 0, 14, dt)); } // it flattens out over the mud instead of sliding along it nose down
    this.y = Math.max(this.y, least); return got;
  }

  /** How its body goes along with all that. Its beat gathers and fades with its speed, and its limbs open while it stares, fly out in the dart, and close again after it. */
  show(dt: number, m: Manner): void {
    if (this.how.coils) return this.stroke(dt, m);
    const v = this.speed / this.how.pace, dart = this.mood === 'dart'; this.beat = damp(this.beat, m.rate * (0.35 + 0.65 * Math.min(v, 2.8)), 8, dt); this.phase += dt * this.beat;
    this.effort = damp(this.effort, dart ? 1.4 : 0.42 + 0.28 * Math.min(v, 2.5), dart ? 11 : 3, dt); this.act = damp(this.act, m.holds || dart ? 1 : this.mood === 'notice' ? m.open * clamp(this.level * 1.6) : 0, dart || m.holds ? 15 : 4, dt);
  }
  /** The same for one that gathers itself: it nearly stops beating as it draws back, beats hardest as it pushes off, and only trails its limbs while it glides out. */
  private stroke(dt: number, m: Manner): void {
    const pace = this.how.pace, dart = this.mood === 'dart', v = Math.max(0, this.speed) / pace, glides = !dart && v > 1.6; if (this.mood !== 'notice') this.coil = damp(this.coil, 0, 16, dt);
    const push = dart ? clamp(this.left / (this.how.sight * 0.6), 0.45, 1) : 0, still = 1 - 0.75 * this.coil;
    this.beat = damp(this.beat, m.rate * (dart ? 1 + 1.6 * push : (0.35 + 0.65 * Math.min(v, 1.4)) * still * (glides ? 0.6 : 1)), dart ? 16 : 7, dt); this.phase += dt * this.beat;
    this.effort = damp(this.effort, dart ? 0.5 + 0.9 * push : (glides ? 0.3 : 0.42 + 0.28 * Math.min(v, 1.6)) * still, dart ? 22 : 5, dt);
    this.act = damp(this.act, m.holds || dart ? 1 : this.mood === 'notice' ? m.open * clamp(this.level * 1.6) * (1 - this.coil) : 0, dart ? 22 : m.holds ? 15 : this.coil > 0.1 ? 10 : 3.5, dt);
  }
  /** Its body curves into a turn, as far as it is `supple`, 0 to 1, and leans over to the inside. */
  bend(supple: number): number { return clamp(this.turn * this.slow * 0.15, -0.28, 0.28) * supple; }
  get lean(): number { return clamp(-this.turn * this.slow * 0.2, -0.45, 0.45); }
}
