import { Follow, swing } from '../core/motion.ts';
import { clamp, wrapAngle } from '../core/noise.ts';

/**
 * How a small animal that thinks for itself steers. Its mind says where it wants to go; this finds the way round whatever stands there, early and
 * without changing its mind about which side to pass, and swings the body round with limited force. No graphics here.
 */
export class Helm {
  /** How fast it is turning now, in radians per second. */ turn = 0;
  /** On which side it is passing something, 1 for the right, and how long it has been clear of everything. */ private side = 0; private free = 0;
  private gait = new Follow(); private lift = new Follow(); /** What stands in the way: the middle and half the width of each, as angles. */ private at: number[] = []; private half: number[] = [];

  /** Put down somewhere else, or let go of: it starts from rest. */
  rest(): void { this.turn = this.side = this.free = 0; this.gait.set(0); this.lift.set(0); this.at.length = this.half.length = 0; }

  /** Something to keep clear of, by its place seen from the animal, and how near its middle may come. It counts more and more from `view` on, so that nothing ever turns up all at once. */
  shy(ox: number, oz: number, r: number, view: number): void {
    const d = Math.hypot(ox, oz); if (d - r >= view) return; const near = clamp((view - d + r) / (view * 0.6));
    this.at.push(Math.atan2(ox, oz)); this.half.push((d > r ? Math.asin(r / d) : Math.PI / 2 + (1 - d / r) * 0.6) * near * near * (3 - 2 * near));
  }
  /** The heading closest to `goal` that is clear of everything named since the last call. It keeps to the side it has chosen until the other one is far better. */
  way(goal: number, yaw: number, dt: number): number {
    const { at, half } = this; if (!at.length) { if ((this.free += dt) > 0.8) this.side = 0; return goal; }
    const round = (to: number): number => { let by = 0; for (let k = 0, more = true; more && k < 12 && Math.abs(by) < Math.PI; k++) { more = false; for (let i = 0; i < at.length; i++) { const off = wrapAngle(goal + by - at[i]); if (Math.abs(off) < half[i] - 1e-6) { by += to * half[i] - off; more = true; } } } return by; };
    const right = round(1), left = round(-1); at.length = half.length = 0; if (!right || !left) { if ((this.free += dt) > 0.8) this.side = 0; return goal; }
    this.free = 0; const cost = (by: number) => Math.abs(by) + 0.4 * Math.abs(wrapAngle(goal + by - yaw)), better = cost(left) - cost(right);
    if (!this.side || better * this.side < -0.9) this.side = better > 0 ? 1 : -1; return goal + (this.side > 0 ? right : left);
  }
  /** Turns towards a heading, no faster than `most`. Returns the new one. */
  to(yaw: number, heading: number, most: number, force: number, dt: number): number { this.turn = swing(this.turn, wrapAngle(heading - yaw), most, force, dt); return yaw + this.turn * dt; }
  /** Touching something turns it along, as firmly as it could turn itself. */
  touch(twist: number, most: number, force: number, dt: number): void { const want = clamp(twist / dt, -most, most); if (want * (want - this.turn) > 0) this.turn += clamp(want - this.turn, -force * dt, force * dt); }
  /** Gathers speed and loses it. `speed` is what it has now, which a touch may have changed. */
  pace(speed: number, want: number, quick: number, dt: number): number { this.gait.at = speed; return this.gait.to(want, quick, dt); }
  /** The same for going up and down: returns the speed. */
  climb(want: number, quick: number, dt: number): number { return this.lift.to(want, quick, dt); }
}
/** How fast a calm animal turns: one that is hardly moving comes round slowly, since nobody spins on the spot. */
export const bearing = (speed: number, length: number, most: number): number => Math.min(most, 0.25 + (1.8 * Math.abs(speed)) / length);
