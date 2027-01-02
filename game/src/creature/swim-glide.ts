import { Vector3 } from 'three/webgpu';
import { clamp, lerp } from '../core/noise.ts';
import type { Leg } from './redbed-beasts.ts';

/** A separate stroke clock keeps a long step from turning into a sudden tail beat. */
export class SwimGait {
  phase = 0;
  private amplitude = 0;
  private pace = 0;

  update(dt: number, pace: number, weight: number, supple: number): void {
    this.pace = clamp(pace);
    if (weight > 0) this.phase += dt * lerp(0.45, 2.3, clamp(pace / 1.1));
    this.amplitude = weight * clamp(0.25 + pace) * supple;
  }

  wave(lag: number, amount: number): number {
    return amount * this.amplitude * Math.sin(this.phase * Math.PI * 2 - 0.8 - lag);
  }

  /** Fold the limbs aft at speed. Opposite limbs recover out of phase. */
  paddle(out: Vector3, limb: Leg, q: number, arm: boolean, reach: number, time: number): number {
    const root = limb.root, back = lerp(0.35, 0.95, clamp(this.pace * 1.4));
    const stroke = this.phase * Math.PI + (arm ? 0.9 : 0);
    const kick = q * Math.sin(stroke) * this.pace;
    const recovery = q * Math.cos(stroke) * this.pace;
    const idle = 0.008 * Math.sin(time * 1.3 + (q > 0 ? 0 : 2) + (arm ? 0 : 1));
    out.set(q * (root[0] + reach * (lerp(0.9, 0.42, back) - 0.05 * recovery)),
      root[1] - reach * (0.32 - 0.08 * recovery) + idle, root[2] - reach * back * 0.85 + 0.012 * kick);
    return 0.9 - 0.24 * recovery;
  }
}

/** The glider's wing rig handles bank and flare. Hold its limbs spread without paddling. */
export function spread(out: Vector3, limb: Leg, q: number, arm: boolean, reach: number): Vector3 {
  const root = limb.root;
  return out.set(q * (root[0] + reach * 0.84), root[1] + 0.01, root[2] + reach * (arm ? 0.44 : -0.52));
}
