import { clamp, damp, wrapAngle } from '../core/noise.ts';
import type { Coil } from '../game/reef-edge.ts';
import type { Lurker } from '../game/reef-pup.ts';

/** Keep a continuous arm cycle as the shell changes speed, even late in a level. */
export class AmmonoidMotion {
  phase = 0;
  pitch = 0;
  effort = 0.45;
  tuck = 0;
  private seed = NaN;

  update(dt: number, time: number, c: Pick<Coil, 'state' | 'seed' | 'vx' | 'vz'>): void {
    if (c.state === 'gone') { this.seed = NaN; return; }
    if (this.seed !== c.seed) {
      this.seed = c.seed;
      this.phase = c.seed;
      this.pitch = this.tuck = 0;
      this.effort = 0.45;
    }
    const resting = c.state === 'lying', jet = c.state === 'jet';
    const startled = c.state === 'start' || c.state === 'spun';
    const speed = jet ? Math.hypot(c.vx, c.vz) : 0;
    if (!resting) this.phase += dt * (1.6 + Math.min(7.4, speed * 0.04));
    const bob = resting ? 0 : 0.05 * Math.sin(time * 0.9 + c.seed);
    this.pitch = damp(this.pitch, jet ? -0.25 * clamp(speed / 140) : bob, jet ? 16 : 6, dt);
    this.tuck = damp(this.tuck, startled ? 0.6 : 0, 12, dt);
    this.effort = damp(this.effort, resting ? 0 : jet ? 0.05 : startled ? 0.15 : 0.45, 10, dt);
  }
}

/** Limit the tilt so the jaws stay close to the game's bite point. */
export function strikePitch(q: Pick<Lurker, 'mood' | 'vx' | 'vy' | 'vz'>): number {
  return q.mood === 'leap' ? clamp(Math.atan2(q.vy, Math.hypot(q.vx, q.vz)), -0.12, 0.12) : 0;
}

export class AmbushMotion {
  effort = 0.3;
  bend = 0;
  roll = 0;
  private yaw = NaN;

  update(dt: number, q: Pick<Lurker, 'mood' | 'yaw' | 'home' | 'x' | 'z'>): void {
    const rate = Number.isFinite(this.yaw) && dt > 0 ? wrapAngle(q.yaw - this.yaw) / dt : 0;
    this.yaw = q.yaw;
    const returning = q.mood === 'back' && Math.hypot(q.home.x - q.x, q.home.z - q.z) > 1;
    const power = q.mood === 'leap' ? 1.1 : returning ? 0.65 : q.mood === 'warn' ? 0.18 : 0.3;
    this.effort = damp(this.effort, power, q.mood === 'leap' ? 26 : 8, dt);
    this.bend = damp(this.bend, clamp(rate * 0.09, -0.18, 0.18), 12, dt);
    this.roll = damp(this.roll, returning ? -this.bend : 0, 7, dt);
  }
}
