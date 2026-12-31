import { clamp, damp } from '../core/noise.ts';
import type { Lumps } from '../world/solid.ts';

/** What the player asks for. `up` runs from -1 (sink) to 1 (rise). */
export interface Wish { x: number; z: number; up: number; jet: boolean; drop: boolean }
export interface Depths {
  height(x: number, z: number): number; /** Solid things that could reach a circle on the sea floor. */ near(x: number, z: number, r: number): Iterable<Lumps>;
  /** Carries it back into the level. */ limit(p: { x: number; z: number }): void;
}
export type Dive = 'hang' | 'drop' | 'hold';

/** Half the width of the shell at its mouth, and how far the open arms reach to each side, for a shell of length 1. */
export const GIRTH = 0.06, SPREAD = 0.15;
/** How fast it drifts sideways, in cm/s, and how high the jet throws it, for a shell this long. Models of long straight shells
 *  moved badly sideways and well up and down; one of 57 cm reached about 120 cm/s upwards. How fast it drifts is chosen for play, and faster than is likely. */
export const drift = (length: number) => 12.5 * Math.pow(length / 46, 0.36);
export const thrust = (length: number) => 120 * Math.sqrt(length / 57);

/**
 * How a hanging nautiloid moves, without graphics: head down, heavy to push sideways, quick to sink and to shoot up.
 * x and z are where it hangs, and y is the height of its arm tips. The shell reaches up from there.
 */
export class Diver {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; length = 5; yaw = 0; /** How far the shell leans, and towards where. */ tilt = 0; lean = 0;
  mode: Dive = 'hang'; /** 0 to 1: water for the jet. */ breath = 1; /** 0 to 1: how much a flooded chamber weighs it down. */ heavy = 0; pace = 1;
  /** Seconds since the last jet, how fast it hit the bottom this frame, and the highest it may go above the mud. */
  jetted = 9; landed = 0; private world: Depths;
  constructor(world: Depths) { this.world = world; }

  get radius(): number { return this.length * GIRTH; }
  get reach(): number { return this.length * SPREAD + 0.7; }
  get floor(): number { return this.world.height(this.x, this.z); }
  get height(): number { return this.y - this.floor; }
  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get ceiling(): number { return this.length * 2.6 + 30; }

  place(x: number, z: number, yaw: number, height: number): void { Object.assign(this, { x, z, yaw, y: this.world.height(x, z) + height, vx: 0, vy: 0, vz: 0, tilt: 0, lean: yaw, mode: 'hang', breath: 1, jetted: 9, landed: 0 }); }
  let(): void { this.mode = 'hang'; }

  /** `aim` is something close below that a drop is drawn towards a little, because depth is hard to judge on a flat screen. */
  update(dt: number, want: Wish, aim: { x: number; z: number } | null = null): void {
    const L = this.length, V = drift(L) * this.pace, amount = Math.min(1, Math.hypot(want.x, want.z)); this.jetted += dt; this.landed = 0; this.breath = clamp(this.breath + dt / 5);
    if (want.jet && this.breath >= 0.5 && this.jetted > 0.45) {
      // One hard squirt. Leaning into it carries it off at an angle.
      this.breath -= 0.5; this.jetted = 0; this.mode = 'hang'; const v = thrust(L) * this.pace * (1 - 0.35 * this.heavy); this.vy = Math.max(this.vy, 0) * 0.3 + v * (1 - 0.25 * amount); this.vx += want.x * v * 0.7; this.vz += want.z * v * 0.7;
    } else if (want.drop && this.mode === 'hang' && this.height > 0.05 * L) { this.mode = 'drop'; this.vy = Math.min(this.vy, 0); }
    else if (this.mode !== 'hang' && want.up > 0) this.mode = 'hang';

    const jet = this.jetted < 0.8, side = this.mode === 'hold' ? 0 : this.mode === 'drop' ? 0.45 : 1, slow = jet ? 1.6 : 1.5;
    let gx = want.x * V * side, gz = want.z * V * side;
    if (this.mode === 'drop' && aim) { const dx = aim.x - this.x, dz = aim.z - this.z, l = Math.hypot(dx, dz) || 1, pull = Math.min(l * 5, V * 1.5); gx += (dx / l) * pull; gz += (dz / l) * pull; }
    const grip = this.mode === 'hold' ? 12 : this.mode === 'drop' ? 5 : slow; this.vx = damp(this.vx, gx, grip, dt); this.vz = damp(this.vz, gz, grip, dt);
    if (this.mode === 'drop') this.vy = Math.max(this.vy - (L * 3.4 + 80) * dt, -(L * 1.9 + 24));
    else { const rise = V * 2.1; let goal = want.up * rise * (want.up > 0 ? 1 - 0.55 * this.heavy : 1.15) - this.heavy * V * 0.45; if (this.mode === 'hold') goal = -V; this.vy = damp(this.vy, goal, jet ? 1.6 : 3.2, dt); }
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; this.world.limit(this); this.clear();

    const ground = this.floor, top = ground + this.ceiling;
    if (this.y <= ground) { this.landed = Math.max(0, -this.vy); this.y = ground; this.vy = Math.max(0, this.vy); if (this.mode === 'drop') this.mode = 'hold'; }
    if (this.y > top) { this.y = damp(this.y, top, 3, dt); this.vy = Math.min(this.vy, 0); }
    // The heavy head stays below; the shell trails behind whenever it moves sideways.
    const v = this.speed, way = Math.atan2(this.vx, this.vz); this.tilt = damp(this.tilt, clamp((v / (V + 1e-3)) * 0.2, 0, 0.5) + 0.08 * this.heavy, 3, dt);
    if (v > V * 0.08) { const d = Math.atan2(Math.sin(way - this.yaw), Math.cos(way - this.yaw)); this.yaw += clamp(d * 2.2, -1.6, 1.6) * dt; }
  }

  /** Keeps the whole upright shell out of everything solid. It comes to rest against a thing, or on top of it, and is never thrown back. */
  private clear(): void {
    const R = this.radius, tall = this.length * 1.24;
    for (const lumps of this.world.near(this.x, this.z, R + 1)) for (let i = 0; i < lumps.length; i += 4) {
      const r = lumps[i + 3] + R, at = clamp(lumps[i + 1], this.y + R, this.y + tall), dx = this.x - lumps[i], dy = at - lumps[i + 1], dz = this.z - lumps[i + 2], d = Math.hypot(dx, dy, dz); if (d >= r) continue;
      const k = (r - d) / Math.max(d, 1e-3), nx = dx / Math.max(d, 1e-3), ny = dy / Math.max(d, 1e-3), nz = dz / Math.max(d, 1e-3); this.x += dx * k; this.y += dy * k; this.z += dz * k; if (d < 1e-3) this.y += r;
      const into = this.vx * nx + this.vy * ny + this.vz * nz; if (into < 0) { this.vx -= into * nx; this.vy -= into * ny; this.vz -= into * nz; }
      if (this.mode === 'drop' && ny > 0.5) this.mode = 'hang';
    }
  }
}
