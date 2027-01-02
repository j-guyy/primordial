import { clamp, damp } from '../core/noise.ts';

/** Visual response only. The swimmer owns position, heading and the tail beat clock. */
export class FishMotion {
  effort = 0;
  bend = 0;
  roll = 0;
  private recent = NaN;
  private readonly small: boolean;

  constructor(profile: 'shark' | 'shoal') { this.small = profile === 'shoal'; }

  reset(): void {
    this.recent = NaN;
    this.bend = this.roll = this.effort = 0;
  }

  /** Speed is a fraction of top speed. A moving average distinguishes pushing
   * from coasting at the same speed, without dividing by the frame interval. */
  update(dt: number, speed: number, turn: number): void {
    const small = this.small, v = clamp(speed), fresh = Number.isNaN(this.recent);
    if (fresh) this.recent = v;
    const push = clamp((v - this.recent) * 2.8, -1, 1);
    this.recent = damp(this.recent, v, small ? 7 : 4, dt);
    const drive = clamp(v + 0.35 * push);
    const effort = small ? 0.24 + drive * 1.1 : 0.16 + Math.sqrt(drive) * 0.96;
    this.effort = fresh ? effort : damp(this.effort, effort, small ? 20 : 12, dt);

    // Bank follows the bend and fades as the animal slows to a pivot.
    const limit = small ? 0.12 : 0.4;
    const bend = clamp(turn * (small ? 0.05 : 0.24), -limit, limit);
    this.bend = damp(this.bend, bend, small ? 22 : 14, dt);
    this.roll = damp(this.roll, -this.bend * clamp(v * 3) * (small ? 1.5 : 1), small ? 13 : 7, dt);
  }
}
