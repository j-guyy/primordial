import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/** Seconds that all hunters leave the player in peace, after a bite and after an escape. A wound takes 45 seconds to heal: with a pause that long a second bite would never count, and with a short one there is no time to hide. */
export const PEACE = { /** In China, where hunters see less far and take longer to find anybody. */ delta: 17, /** In Sweden. */ tiny: 25, escape: 20 };

export type Mood = 'roam' | 'notice' | 'dart' | 'rest';
/** What sort of hunter it is. Lengths and distances in units, speeds in units per second. */
export interface Hunting { length: number; /** How far it sees prey that moves. */ sight: number; pace: number; leap: number; /** How close the prey has to be to its mouth. */ grasp: number; /** Seconds it stares before it darts. */ stare: number; high: [number, number]; /** Darts before it gives up. */ tries: number; /** How well it aims ahead of prey that swims straight on, 0 to 1. */ lead?: number }
export interface Quarry { x: number; y: number; z: number; vx: number; vz: number; length: number; speed: number; hidden: boolean; wanted: boolean; /** Somebody other than the player. */ other?: boolean }

/** A hunter a millimetre or so long: it wanders, stops dead to stare, and then shoots at one spot. It cannot turn once it is off. No graphics here. */
export class Stalker {
  mood: Mood = 'roam'; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; speed = 0; timer = 0; left = 0; /** How near it is to striking, 0 to 1. */ level = 0; tries = 0; escaped = 0; active = true; private goal = 0; private high = 30; private aim = { x: 0, y: 0, z: 1 }; /** Seconds before it hunts again. */ leave = 0; /** How much faster than usual it cruises; it wears off. */ rush = 0; readonly how: Hunting; private rand: () => number;
  constructor(how: Hunting, rand: () => number = Math.random) { this.how = how; this.rand = rand; }

  begin(x: number, z: number, away: number, floor: (x: number, z: number) => number): void { const a = this.rand() * 6.283; this.x = x + Math.cos(a) * away; this.z = z + Math.sin(a) * away; this.high = lerp(...this.how.high, this.rand()); this.y = floor(this.x, this.z) + this.high; this.yaw = this.goal = a + 2; this.mood = 'roam'; this.timer = 0; this.level = 0; this.leave = 5; this.tries = 0; this.speed = this.rush = 0; }
  /** Leaves the player in peace for at least this long, longer or shorter by the difficulty. */
  spare(seconds: number): void { this.leave = Math.max(this.leave, seconds * mode.peace); }
  get ready(): boolean { return this.mood === 'roam' && this.leave <= 0; }
  /** Turns it another way while it roams, and to another height above the ground if one is given. */
  lead(goal: number, seconds: number, high = this.high): void { if (this.mood !== 'roam') return; this.goal = goal; this.timer = seconds; this.high = high; }
  /** Breaks off whatever it is doing. */
  stop(): void { if (this.mood !== 'roam') this.give(); }
  private give(): void { this.mood = 'roam'; this.level = 0; this.tries = 0; this.leave = 12 + this.rand() * 8; this.timer = 0; this.escaped++; }

  /** Returns true at the moment it has its prey. `roam` is how far from the prey it keeps wandering. */
  update(dt: number, prey: Quarry, floor: (x: number, z: number) => number, roam: number): boolean {
    const h = this.how, dx = prey.x - this.x, dy = prey.y - this.y, dz = prey.z - this.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); this.timer -= dt; this.leave = Math.max(0, this.leave - dt); let got = false; const stare = h.stare * (prey.other ? 1 : mode.warn);
    const easy = prey.wanted && !prey.hidden, sees = easy && d < h.sight * (prey.other ? 1 : mode.sight) * lerp(0.6, 1, clamp(prey.speed / 14));
    if (this.mood === 'roam') {
      if (this.timer <= 0) { this.timer = 1 + this.rand() * 2; this.goal = flat > roam ? Math.atan2(dx, dz) + (this.rand() - 0.5) * 0.9 : this.goal + (this.rand() - 0.5) * 2; if (this.rand() < 0.4) this.high = lerp(...h.high, this.rand()); if (this.leave > 0 && flat < h.sight * 1.2) this.goal = Math.atan2(-dx, -dz); }
      this.yaw += clamp(wrapAngle(this.goal - this.yaw), -2 * dt, 2 * dt); this.speed = damp(this.speed, h.pace * (1 + this.rush), 3, dt); this.rush = damp(this.rush, 0, 0.6, dt); this.level = Math.max(0, this.level - dt * 2);
      if (sees && this.leave <= 0) { this.mood = 'notice'; this.timer = stare; }
    } else if (this.mood === 'notice') {
      this.speed = damp(this.speed, h.pace * 0.25, 9, dt); this.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - this.yaw), -7 * dt, 7 * dt); this.pitch = damp(this.pitch, clamp(Math.atan2(dy, flat), -0.9, 0.9), 7, dt); this.level = clamp(1 - this.timer / stare, 0.15, 1);
      if (!easy) { if (this.timer < stare * 0.75 || !prey.wanted) this.give(); } else if (d > h.sight * 1.5) this.give();
      else if (this.timer <= 0) {
        // It aims a little ahead of where the prey is now, and is then committed.
        const T = d / h.leap * (h.lead ?? 0.35), ax = dx + prey.vx * T, az = dz + prey.vz * T, l = Math.hypot(ax, dy, az) || 1; this.aim = { x: ax / l, y: dy / l, z: az / l }; this.yaw = Math.atan2(ax, az); this.left = Math.min(d * 1.35, h.sight * 1.25); this.mood = 'dart'; this.tries++;
      }
    } else if (this.mood === 'dart') {
      const go = Math.min(this.left, h.leap * dt * clamp(this.left / (h.sight * 0.25), 0.35, 1)); this.x += this.aim.x * go; this.y += this.aim.y * go; this.z += this.aim.z * go; this.left -= go; this.speed = 0; this.level = 1;
      const mx = this.x + this.aim.x * h.length * 0.4 - prey.x, my = this.y + this.aim.y * h.length * 0.4 - prey.y, mz = this.z + this.aim.z * h.length * 0.4 - prey.z; if (prey.wanted && Math.hypot(mx, my, mz) < h.grasp + prey.length * 0.3) { got = true; this.give(); }
      else if (this.left <= 0.5) { this.mood = 'rest'; this.timer = 1.7; }
    } else { this.speed = damp(this.speed, h.pace * 0.2, 8, dt); this.level = damp(this.level, 0.2, 4, dt); if (this.timer <= 0) { if (this.tries >= h.tries || !sees) this.give(); else { this.mood = 'notice'; this.timer = stare * 0.8; } } }
    if (this.mood !== 'dart') { this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; const g = floor(this.x, this.z), want = this.mood === 'roam' ? g + this.high : this.y; this.y = damp(this.y, want, 1.2, dt); if (this.mood === 'roam') this.pitch = damp(this.pitch, 0, 3, dt); }
    this.y = Math.max(this.y, floor(this.x, this.z) + h.length * 0.1); return got;
  }
}
