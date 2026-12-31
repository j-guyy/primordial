import { clamp, wrapAngle } from '../core/noise.ts';

/** How Megalograptus takes its food: the spiny front limbs shoot out, the body slides after them, and they close. No graphics, so it can be tested. */
export interface Claw { x: number; z: number; yaw: number; length: number; altitude: number }
export interface Morsel { x: number; z: number; length: number }

/** From the press to the moment the limbs close, how long they then stay folded, and the rest before the next try, in seconds. */
export const LASH = 0.28, FOLD = 0.2, COOL = 0.9;

/** Where something lies as seen by the animal: how far ahead, how far to the side, and how far to turn to face it. */
export function bearing(c: Claw, x: number, z: number): { along: number; side: number; turn: number; far: number } {
  const dx = x - c.x, dz = z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return { along: dx * s + dz * k, side: Math.abs(dx * k - dz * s), turn: wrapAngle(Math.atan2(dx, dz) - c.yaw), far: Math.hypot(dx, dz) };
}
/** Would the limbs close on this if they shut now? They reach about half a body length beyond the head, and not high or low. */
export function inClaws(c: Claw, m: Morsel): boolean {
  const { along, side } = bearing(c, m.x, m.z), r = m.length * 0.4; return c.altitude < c.length * 0.22 + 2 && along > c.length * 0.12 && along < c.length * 1.02 + r && side < c.length * 0.13 + r + 0.6;
}
/** Could a lunge from here, with the turn and the slide it brings, end on this? */
export function inLunge(c: Claw, m: Morsel): boolean { const b = bearing(c, m.x, m.z); return c.altitude < c.length * 0.22 + 2 && b.far < c.length * 1.16 + m.length * 0.4 && b.far > c.length * 0.12 && Math.abs(b.turn) < 0.75; }

/** What a catch is worth: 1 or more makes it grow, anything less only holds off hunger. Small fry stops being a meal as it gets bigger. */
export function worth(kind: 'worm' | 'bug' | 'trilobite' | 'soft' | 'kin' | 'shell' | 'eel' | 'star' | 'feast', length: number, me: number): number {
  if (kind === 'soft' || kind === 'kin' || kind === 'shell' || kind === 'feast') return 2; if (kind === 'eel' || kind === 'star') return length > me * (kind === 'eel' ? 0.11 : 0.14) ? 1 : 0.6; if (kind === 'trilobite') return length > me * 0.2 ? 1 : 0.6; const k = (length * (kind === 'worm' ? 0.38 : 1)) / (me * 0.085); return k >= 1 ? 1 : k * 0.8;
}

/** The timing of one lunge. */
export class Claws {
  /** Seconds since the limbs shot out, or a negative number when they are at rest. */ time = -1; cool = 0; private slide = 0; private turn = 0; private done = false;
  get busy(): boolean { return this.time >= 0; }
  /** Stretched out: 0 to 1. */
  get reach(): number { return this.time >= 0 && this.time < LASH + 0.04 ? 1 : 0; }
  reset(): void { this.time = -1; this.cool = 0; this.done = false; }
  /** Starts a lunge at something, or straight ahead. `wear` is how bent the spines are. Returns false while it is still busy. */
  strike(c: Claw, at: Morsel | null, wear = 0): boolean {
    if (this.busy || this.cool > 0) return false; const b = at ? bearing(c, at.x, at.z) : null; this.time = 0; this.done = false; this.cool = LASH + FOLD + COOL * (1 + wear);
    this.turn = b ? clamp(b.turn, -0.7, 0.7) / LASH : 0; this.slide = clamp(b ? b.far - c.length * 0.62 : c.length * 0.2, 0, c.length * 0.45) / LASH; return true;
  }
  /** One moment. While it lasts, `speed` and `turn` are what the body does; `shut` is true once, when the limbs close. */
  update(dt: number): { speed: number; turn: number; shut: boolean } {
    this.cool = Math.max(0, this.cool - dt); if (this.time < 0) return { speed: 0, turn: 0, shut: false }; const going = this.time < LASH; this.time += dt; const shut = !this.done && this.time >= LASH; if (shut) this.done = true; if (this.time > LASH + FOLD) this.time = -1;
    return { speed: going ? this.slide : 0, turn: going ? this.turn : 0, shut };
  }
}
