import { clamp, damp } from '../core/noise.ts';
import { squirt, strokes, Sway } from './hangman.ts';
import { mode } from './mode.ts';

/** What the giant nautiloid knows about a smaller one. `h` is the height of its arm tips, and `drift` how fast it goes sideways. `hidden` is one that keeps low beside something. */
export interface Small { x: number; z: number; h: number; length: number; drift: number; wanted: boolean; hidden?: boolean; vx?: number; vz?: number }
/** `spread` is the moment it opens its arms over one spot, and `grab` when it comes down on that spot. */
export type GiantMood = 'pass' | 'notice' | 'reach' | 'spread' | 'grab' | 'leave';
/** Seconds that its arms are spread before they close, and that the grab takes. */
export const SPREAD_TIME = 0.8, GRAB_TIME = 0.35;

/**
 * How the giant hunts, without graphics. It hangs high in open water, so being high up gives you away first. The longer it goes hungry, the lower
 * it looks, in the end down to the mud. Then it comes down over you, spreads its arms, and closes them on that one spot. Hiding beside something ends the
 * hunt, and so does getting out from under its arms often enough. That it hunted smaller nautiloids at all is our guess.
 */
export class Giant {
  x = 0; z = 0; h = 200; vx = 0; vz = 0; vh = 0; length = 100; mood: GiantMood = 'pass'; timer = 0; sated = 0; /** Seconds since it last felt full. */ hunger = 0; /** Times it went for the player and came away with nothing. */ escaped = 0; edge = 1450;
  /** Where its arms will close, and how many times it has missed in this hunt. */ lock = { x: 0, z: 0, h: 0 }; tries = 0; /** How it hangs and leans, for whoever draws it. */ readonly sway = new Sway(); private beat = 0; private back = false; private way = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }

  /** How high its arms hang while it only passes by, over a small one of this length, and below which height one that has just come by does not see it. */
  static cruise(small: number): number { return small * 1.7 + 21; }
  static safe(small: number): number { return small * 0.9 + 7; }
  /** How wide its arms close, from the middle. */
  get grasp(): number { return 3 + this.length * 0.1; }
  /** Whether it is after somebody. */
  get hunting(): boolean { return this.mood !== 'pass' && this.mood !== 'leave'; }
  begin(x: number, z: number, length: number, small: number): void { Object.assign(this, { x, z, length, h: Giant.cruise(small), vx: 0, vz: 0, vh: 0, mood: 'pass', timer: 0, sated: 12, hunger: 0, tries: 0 }); this.way = this.rand() * 6.28; this.back = false; this.beat = this.rand(); this.sway.begin(this.way); }
  leave(seconds = 20): void { this.mood = 'leave'; this.timer = 6; this.sated = seconds * mode.peace; this.hunger = this.tries = 0; }

  /** Returns true at the moment its arms close on the small one. */
  update(dt: number, p: Small): boolean {
    const L = this.length, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), high = Math.max(Giant.cruise(p.length), p.h + p.length * 1.9), there = p.wanted && !p.hidden, sees = there && p.h > Giant.safe(p.length) * (1 - clamp((this.hunger - 8) / 14)) - 0.01; this.timer -= dt; this.sated = Math.max(0, this.sated - dt); if (this.sated <= 0 && this.mood === 'pass' && p.wanted) this.hunger += dt;
    let gx = Math.sin(this.way), gz = Math.cos(this.way), v = p.drift * 0.45, goal = high, quick = 3, got = false, even = false; this.beat += strokes(L) * dt; const to = () => { gx = dx / (d || 1); gz = dz / (d || 1); this.way = Math.atan2(gx, gz); /* and on past it, instead of turning back at once */ }, lost = () => { this.escaped++; this.leave(); };
    if (this.mood === 'pass') {
      even = true; const back = this.back; this.back = d > p.length * 2 + 22 || (back && d > p.length * 1.7 + 18); if (back && !this.back) this.way += this.rand() < 0.5 ? -1.4 : 1.4; /* it comes round in an arc, not straight over the small one */
      if (sees && this.sated <= 0 && d < p.length * 1.5 + 26) { this.mood = 'notice'; this.timer = 1.8 * mode.warn; this.tries = 0; }
      else if ((sees || this.hunger > 6) && this.sated <= 0) { to(); v = Math.min(d, p.drift * 1.05); } else if (this.back) { to(); v = p.drift * 0.95 + 1; } else if (Math.hypot(this.x, this.z) > this.edge) this.way = Math.atan2(-this.x, -this.z); else this.way += (this.rand() - 0.5) * dt;
    } else if (this.mood === 'notice') { to(); v = Math.min(d * 1.5, p.drift); if (!there) lost(); else if (this.timer <= 0) { this.mood = 'reach'; this.timer = 11; } }
    else if (this.mood === 'reach') {
      // It comes down from above, faster than the small one can drift, so only a jet leaves it behind.
      to(); v = Math.min(d * 3, p.drift * 1.45); goal = p.h + p.length * (d < L * 0.12 + p.length ? 0.45 : 1.3) + 2; quick = 4;
      if (!there || this.timer <= 0 || d > p.length * 3 + 90) lost(); else if (d < this.grasp * 0.55 && this.h < p.h + p.length * 0.9 + 5) { this.mood = 'spread'; this.timer = SPREAD_TIME * mode.warn; const T = this.timer * 0.35; this.lock = { x: p.x + (p.vx ?? 0) * T, z: p.z + (p.vz ?? 0) * T, h: p.h }; }
    } else if (this.mood === 'spread' || this.mood === 'grab') {
      const lx = this.lock.x - this.x, lz = this.lock.z - this.z, l = Math.hypot(lx, lz) || 1; gx = lx / l; gz = lz / l; v = l * 4; goal = this.mood === 'grab' ? Math.max(0, this.lock.h - 1) : this.h; quick = 9;
      if (!p.wanted) lost(); else if (this.timer <= 0) {
        if (this.mood === 'spread') { this.mood = 'grab'; this.timer = GRAB_TIME; }
        else { got = Math.hypot(p.x - this.lock.x, p.z - this.lock.z) < this.grasp && p.h < this.lock.h + p.length * 0.7 + 3; if (!got && ++this.tries >= 2) lost(); else { this.mood = 'reach'; this.timer = 6; } }
      }
    } else { even = true; gx = -dx / (d || 1); gz = -dz / (d || 1); v = p.drift * 0.9; goal = high * 1.25; if (this.timer <= 0) { this.mood = 'pass'; this.way = Math.atan2(gx, gz) + (this.rand() - 0.5) * 2; } }
    if (even) v *= squirt(this.beat); const grip = this.mood === 'spread' || this.mood === 'grab' ? 6 : 1.8; this.vx = damp(this.vx, gx * v, grip, dt); this.vz = damp(this.vz, gz * v, grip, dt); this.x += this.vx * dt; this.z += this.vz * dt;
    this.vh = damp(this.vh, this.mood === 'grab' ? (goal - this.h) * 9 : clamp((goal - this.h) * 1.8, -p.drift * 3.6, p.drift * 3), this.mood === 'grab' ? 20 : quick, dt); this.h = Math.max(0, this.h + this.vh * dt); this.sway.update(dt, this.vx, this.vz, L, this.mood === 'spread' ? 1.1 : this.mood === 'grab' ? -0.4 : this.mood === 'reach' ? 0.6 : 0.05, 0.9); return got;
  }
}
