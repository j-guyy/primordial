import { clamp } from '../core/noise.ts';
import { mode } from './mode.ts';

/** Seconds it crouches before it springs, how long the leap takes, and how high its arm tips get, in its own lengths. All of it is a guess: a sea scorpion that swam could also push off. */
export const CROUCH = 0.65, LEAP = 0.95, TOP = 1.4;

/**
 * How a sea scorpion gets at something that hangs just out of reach: it stops right below, crouches, and springs at that one spot.
 * It cannot turn in the air, so whoever jets aside while it crouches is safe. No graphics here; lengths in cm.
 */
export class Spring {
  state: 'none' | 'crouch' | 'up' = 'none'; /** How far off the ground it is. */ lift = 0; timer = 0; missed = 0; private top = 0; private to = { x: 0, z: 0 }; private hit = false; private rest = 0;
  get busy(): boolean { return this.state !== 'none'; }
  stop(): void { this.state = 'none'; this.lift = 0; this.rest = 1.5; }

  /** `h` is the height of the prey's arm tips. Moves `body` while it is in the air. Returns true at the moment it has its prey. */
  update(dt: number, after: boolean, body: { x: number; z: number }, prey: { x: number; z: number; h: number; length: number }, length: number): boolean {
    const dx = prey.x - body.x, dz = prey.z - body.z, d = Math.hypot(dx, dz); this.timer -= dt; this.rest -= dt;
    if (this.state === 'none') { if (after && this.rest <= 0 && d < length * 0.75 && prey.h > length * 0.32 && prey.h < length * TOP) { this.state = 'crouch'; this.timer = CROUCH * mode.warn; } return false; }
    if (this.state === 'crouch') {
      if (!after) this.stop(); else if (this.timer <= 0) { this.state = 'up'; this.timer = LEAP; this.hit = false; this.top = clamp(prey.h - length * 0.3, length * 0.12, length * (TOP - 0.3)); const go = Math.max(0, Math.min(d - length * 0.3, length * 0.5)) / (d || 1); this.to = { x: dx * go, z: dz * go }; } return false;
    }
    const t = 1 - this.timer / LEAP; this.lift = this.top * Math.max(0, 4 * t * (1 - t)); if (t < 0.5) { body.x += this.to.x * dt / (LEAP / 2); body.z += this.to.z * dt / (LEAP / 2); }
    const got = !this.hit && t > 0.2 && t < 0.8 && d < length * 0.42 + prey.length * 0.08 && prey.h < this.lift + length * 0.42 && prey.h > this.lift - prey.length * 0.8; if (got) this.hit = true;
    if (this.timer <= 0) { this.stop(); if (!this.hit) this.missed++; } return got;
  }
}
