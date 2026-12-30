import { clamp, damp } from '../core/noise.ts';

/** What the giant nautiloid knows about a smaller one. `h` is the height of its arm tips, and `drift` how fast it goes sideways. */
export interface Small { x: number; z: number; h: number; length: number; drift: number; wanted: boolean }
export type GiantMood = 'pass' | 'notice' | 'reach' | 'leave';

/**
 * How the giant hunts, without graphics. It hangs high in open water, so being high up is what gives you away, and going down is what
 * saves you. The longer it goes hungry, the lower it looks, until only the mud itself is out of its sight. That it hunted smaller nautiloids at all is our guess.
 */
export class Giant {
  x = 0; z = 0; h = 200; vx = 0; vz = 0; vh = 0; length = 100; mood: GiantMood = 'pass'; timer = 0; sated = 0; /** Seconds since it last felt full. */ hunger = 0; /** Times it went for the player and came away with nothing. */ escaped = 0; edge = 1450; private way = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }

  /** How high its arms hang while it only passes by, over a small one of this length, and below which height it lets go of one. */
  static cruise(small: number): number { return small * 1.7 + 21; }
  static safe(small: number): number { return small * 0.9 + 7; }
  /** How low it looks when it is as hungry as it gets. One that lies on the bottom or feeds there is still below that. */
  static deepest(small: number): number { return small * 0.26 + 2.6; }
  begin(x: number, z: number, length: number, small: number): void { Object.assign(this, { x, z, length, h: Giant.cruise(small), vx: 0, vz: 0, vh: 0, mood: 'pass', timer: 0, sated: 14, hunger: 0 }); this.way = this.rand() * 6.28; }
  leave(seconds = 26): void { this.mood = 'leave'; this.timer = 7; this.sated = seconds; this.hunger = 0; }

  /** Returns true while its arms close on the small one. */
  update(dt: number, p: Small): boolean {
    const L = this.length, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), high = Math.max(Giant.cruise(p.length), p.h + p.length * 1.9), safe = Giant.safe(p.length), after = p.wanted && p.h > safe - (safe - Giant.deepest(p.length)) * clamp((this.hunger - 12) / 25); this.timer -= dt; this.sated = Math.max(0, this.sated - dt); if (this.sated <= 0 && this.mood === 'pass' && p.wanted) this.hunger += dt;
    let gx = Math.sin(this.way), gz = Math.cos(this.way), v = p.drift * 0.45, goal = high, grab = false; const to = () => { gx = dx / (d || 1); gz = dz / (d || 1); };
    if (this.mood === 'pass') {
      if (after && this.sated <= 0 && d < p.length * 1.5 + 22) { this.mood = 'notice'; this.timer = 2.4; }
      else if ((after || this.hunger > 12) && this.sated <= 0) { to(); v = Math.min(d, p.drift * 0.9); } else if (d > p.length * 2 + 22) { to(); v = p.drift * 0.95 + 1; } else if (Math.hypot(this.x, this.z) > this.edge) this.way = Math.atan2(-this.x, -this.z); else this.way += (this.rand() - 0.5) * dt;
    } else if (this.mood === 'notice') { to(); v = Math.min(d, p.drift * 0.7); goal = high; if (!after) { this.mood = 'pass'; this.sated = 10; this.hunger = 0; this.escaped++; } else if (this.timer <= 0) { this.mood = 'reach'; this.timer = 13; } }
    else if (this.mood === 'reach') {
      // It comes down on the small one from above, a little faster than that can drift, but slower than it can sink.
      to(); v = Math.min(d * 2, p.drift * 1.15); goal = d < L * 0.12 + p.length ? p.h + p.length * 0.7 : p.h + p.length * 1.5;
      if (!after || this.timer <= 0) { this.escaped++; this.leave(); } else if (d < L * 0.1 + p.length * 0.08 && this.h < p.h + p.length * 1.15) grab = true;
    } else { gx = -dx / (d || 1); gz = -dz / (d || 1); v = p.drift * 0.7; goal = high * 1.25; if (this.timer <= 0) { this.mood = 'pass'; this.way = this.rand() * 6.28; } }
    this.vx = damp(this.vx, gx * v, 1.4, dt); this.vz = damp(this.vz, gz * v, 1.4, dt); this.x += this.vx * dt; this.z += this.vz * dt;
    this.vh = damp(this.vh, clamp((goal - this.h) * 1.4, -p.drift * 1.7, p.drift * 3), 3, dt); this.h = Math.max(0, this.h + this.vh * dt); return grab;
  }
}
