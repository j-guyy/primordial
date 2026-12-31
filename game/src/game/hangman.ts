import { clamp, damp } from '../core/noise.ts';
import { mode } from './mode.ts';

/** What a hanging Treptoceras knows about its prey. `walk` is how fast that prey walks, in cm/s, so that the chase is fair at any size. */
export interface Below { x: number; z: number; length: number; walk: number; hidden: boolean; rolled: boolean; wanted: boolean; /** Between hunts it still comes by, to be looked at: how close, in its own lengths. */ visit?: number }
export type HangMood = 'drift' | 'notice' | 'drop' | 'grope' | 'rise' | 'eat';

/**
 * How Treptoceras hunts, without graphics. Models of straight shells in water hung head down, moved well up and down and badly
 * sideways, and could drop on prey from above. So it drifts slowly, warns with its shadow, drops, and jets away again.
 */
export class Hangman {
  x = 0; z = 0; /** Height of the arm tips above the sea floor, in cm. */ h = 20; vx = 0; vz = 0; vh = 0; length = 16; mood: HangMood = 'drift'; timer = 0; edge = 1450;
  /** Seconds before it takes an interest again. */
  sated = 0; private way = 0; private lock = { x: 0, z: 0 }; private rand: () => number; /** Set once each time it lets go of a rolled-up animal, or drops and misses. */ foiled = 0; missed = 0; private felt = false;
  constructor(rand: () => number = Math.random) { this.rand = rand; }

  begin(x: number, z: number, length: number): void { Object.assign(this, { x, z, length, h: length * 0.95, vx: 0, vz: 0, vh: 0, mood: 'drift', timer: 0, sated: 6 }); this.way = this.rand() * 6.28; }
  get reach(): number { return this.length * 0.15; }
  leave(eating = false): void { this.mood = eating ? 'eat' : 'rise'; this.timer = eating ? 6 : 2.6; this.sated = 18 * mode.peace; this.way = this.rand() * 6.28; this.vh = this.length * 1.2; }

  /** `need` is the height it has to keep at a place to stay above whatever stands there. Returns true while its arms close on the prey. */
  update(dt: number, p: Below, need: (x: number, z: number) => number): boolean {
    const L = this.length, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), over = need(p.x, p.z), after = p.wanted && !p.hidden && over <= 0; this.timer -= dt; this.sated = Math.max(0, this.sated - dt); let grab = false;
    // It hangs low where it can be seen from afar, and rises as it comes over its prey.
    let goal = L * (d < L * 1.6 ? 0.85 : 0.35), speed = p.walk * 0.22, gx = Math.sin(this.way), gz = Math.cos(this.way), quick = 0.9;
    if (this.mood === 'drift') {
      if (after && this.sated <= 0 && d < L * 9) { gx = dx / (d || 1); gz = dz / (d || 1); speed = p.walk * 0.62; if (d < L * 0.3 + p.length * 0.5) { this.mood = 'notice'; this.timer = 1.7 * mode.warn; } }
      else if (p.visit && d > L * p.visit && d < L * 14) { gx = dx / d; gz = dz / d; speed = p.walk * 0.6; }
      else if (Math.hypot(this.x, this.z) > this.edge) this.way = Math.atan2(-this.x, -this.z); else this.way += (this.rand() - 0.5) * dt;
    } else if (this.mood === 'notice') {
      gx = dx / (d || 1); gz = dz / (d || 1); speed = Math.min(d * 1.2, p.walk * 0.5); goal = L * 0.6; quick = 1.6;
      if (!after || d > L * 0.75 + p.length) { this.mood = 'drift'; this.sated = 7; } else if (this.timer <= 0) { this.mood = 'drop'; this.timer = 1.6; this.lock = { x: p.x, z: p.z }; this.vh = 0; }
    } else if (this.mood === 'drop') {
      const lx = this.lock.x - this.x, lz = this.lock.z - this.z, l = Math.hypot(lx, lz) || 1; gx = lx / l; gz = lz / l; speed = Math.min(l * 3, p.walk * 0.8);
      this.vh -= L * 3.4 * dt; this.h += this.vh * dt; if (this.h <= 0 || this.timer <= 0) { this.h = Math.max(0, this.h); this.vh = 0; const on = p.wanted && !p.hidden && Math.hypot(p.x - this.x, p.z - this.z) < this.reach + p.length * 0.42; this.mood = 'grope'; this.felt = on; this.timer = on ? 3.4 : 1.1; }
    } else if (this.mood === 'grope') {
      const on = d < this.reach + p.length * 0.42 && p.wanted && !p.hidden; if (this.felt && !on) { this.felt = false; this.timer = Math.min(this.timer, 0.8); }
      speed = 0; goal = this.felt ? p.length * 0.12 : 0; quick = 5; if (on && !p.rolled) grab = true; else if (this.timer <= 0) { if (this.felt) this.foiled++; else this.missed++; this.leave(); }
    } else if (this.mood === 'rise') { goal = L * 2.1; speed = p.walk * 0.7; quick = 2.4; if (this.timer <= 0) this.mood = 'drift'; }
    else { goal = L * 1.1; speed = p.walk * 0.2; quick = 0.8; if (this.timer <= 0) this.mood = 'drift'; }
    this.vx = damp(this.vx, gx * speed, 1.8, dt); this.vz = damp(this.vz, gz * speed, 1.8, dt); this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.mood !== 'drop') { const floor = need(this.x, this.z), to = this.mood === 'grope' ? goal : Math.max(goal, floor); this.vh = damp(this.vh, clamp((to - this.h) * quick, -L * 0.5, L * 1.7), 4, dt); this.h = Math.max(0, this.h + this.vh * dt); }
    return grab;
  }
}
