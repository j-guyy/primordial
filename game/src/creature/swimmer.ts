import * as THREE from 'three/webgpu';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { Follow, swing } from '../core/motion.ts';
import type { Ground, Limit } from './walker.ts';
import type { Bulk, Lumps, Solids } from '../world/solid.ts';

/** How a swimming animal moves. Speeds are cm/s at full size and shrink with the square root of length. */
export interface Fins { cruise: number; dash: number; turn: number; climb: number; keel: number; ceiling: number; dashTime: number; rest: number; bulk: Bulk }
/** `up` runs from -1 (dive) to 1 (rise). */
export interface Steer { x: number; z: number; up: number; dash: boolean; /** The share of its fastest turn that it uses. Only for those that the game steers. */ bank?: number }

export class Swimmer {
  readonly position = new THREE.Vector3(); readonly velocity = new THREE.Vector3();
  yaw = 0; pitch = 0; turn = 0; stamina = 1; size = 1; pace = 1; speed = 0; dashing = false; phase = 0;

  /** The game steers it, so nobody waits for it to answer a key: it swings into its turns and out of them, and gathers speed and loses it as something heavy does. */ heavy = false; private pull = new Follow();
  /** Set while something solid is in the way. */
  blocked = 0;
  readonly fins: Fins; protected ground: Ground; protected solids: Solids;
  constructor(fins: Fins, ground: Ground, solids: Solids) { this.fins = fins; this.ground = ground; this.solids = solids; }
  /** The lowest height at which no part of the body, from nose to tail and out to the sides, touches the mud. */
  protected floor(): number {
    const { bulk: b, keel } = this.fins, p = this.position, s = Math.sin(this.yaw), c = Math.cos(this.yaw), rise = Math.sin(this.pitch); let h = -1e9;
    for (const [side, along] of [[0, b.front], [0, b.front * 0.5], [0, 0], [0, -b.back * 0.5], [0, -b.back], [b.wide * 0.8, 0], [-b.wide * 0.8, 0]]) { const l = along * this.size, w = side * this.size; h = Math.max(h, this.ground.height(p.x + s * l + c * w, p.z + c * l - s * w) - rise * l * 0.8 + (along === 0 && side === 0 ? keel : Math.min(keel, b.tall)) * this.size); }
    return h;
  }

  place(x: number, z: number, yaw: number, height: number): void { this.position.set(x, this.ground.height(x, z) + height, z); this.yaw = yaw; this.pitch = this.turn = this.speed = 0; this.velocity.set(0, 0, 0); this.pull.set(0); this.stamina = 1; }
  get altitude(): number { return this.position.y - this.ground.height(this.position.x, this.position.z); }

  update(dt: number, want: Steer, limit: Limit, others: Lumps[] = []): void {
    const F = this.fins, quick = Math.sqrt(this.size) * this.pace, amount = Math.min(1, Math.hypot(want.x, want.z));
    this.dashing = want.dash && amount > 0.05 && this.stamina > (this.dashing ? 0 : 0.25);
    this.stamina = clamp(this.stamina + (this.dashing ? -dt / F.dashTime : dt / F.rest));
    let goal = 0;
    if (this.heavy) {
      const diff = amount > 0.05 ? wrapAngle(Math.atan2(want.x, want.z) - this.yaw) : 0, rate = F.turn / Math.sqrt(Math.max(0.3, this.size)) * (want.bank ?? 1), P = this.pull;
      this.turn = swing(this.turn, diff, rate, rate * 2.4, dt); this.yaw += this.turn * dt; if (amount > 0.05) goal = amount * (this.dashing ? F.dash : F.cruise) * quick * Math.max(0.65, Math.cos(diff));
      P.at = this.speed; this.speed = Math.max(0, P.to(goal, this.dashing ? 8 : 4, dt));
    } else {
      if (amount > 0.05) {
        const diff = wrapAngle(Math.atan2(want.x, want.z) - this.yaw), rate = F.turn / Math.sqrt(Math.max(0.3, this.size)) * (this.dashing ? 0.75 : 1);
        this.turn = damp(this.turn, clamp(diff * 3.5, -rate, rate), 6, dt); goal = amount * (this.dashing ? F.dash : F.cruise) * quick * Math.max(0.25, Math.cos(diff));
      } else this.turn = damp(this.turn, 0, 5, dt);
      this.yaw += this.turn * dt; this.speed = damp(this.speed, goal, this.dashing ? 5 : 2, dt);
    }
    let lift = want.up * F.climb * quick * (this.dashing ? 1.8 : 1); if (this.heavy) lift = Math.max(lift, (this.floor() - this.position.y) * 2.5); // levels out before it meets the bed
    this.velocity.set(Math.sin(this.yaw) * this.speed, damp(this.velocity.y, lift, this.heavy ? 3 : 4, dt), Math.cos(this.yaw) * this.speed);
    this.position.addScaledVector(this.velocity, dt); limit(this.position, 0);
    const touch = this.solids.push(this.position, this.yaw, this.pitch, this.size, F.bulk, others); this.blocked = touch.hit ? 0.3 : Math.max(0, this.blocked - dt);
    if (touch.hit) { this.yaw += clamp(touch.twist, -1.2 * dt, 1.2 * dt); this.speed = Math.max(0, this.speed - Math.min(this.speed * dt * 9, touch.back / Math.max(dt, 1e-3) * 0.6)); }
    // Follow the bed: never through it, and never out of the layer of water that belongs to this animal.
    const p = this.position, ahead = this.speed * 0.25, floor = Math.max(this.floor(), this.ground.height(p.x + Math.sin(this.yaw) * ahead, p.z + Math.cos(this.yaw) * ahead) + F.keel * this.size), top = floor + F.ceiling;
    if (p.y < floor) { p.y = damp(p.y, floor, 18, dt); this.velocity.y = Math.max(0, this.velocity.y); } if (p.y > top) p.y = damp(p.y, top, 4, dt);
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.velocity.y, Math.max(this.speed, F.cruise * quick * 0.5)), -0.8, 0.8), 5, dt);
    this.phase += dt * (1.4 + (this.speed / (F.cruise * Math.sqrt(this.size))) * 5) / Math.sqrt(Math.max(0.25, this.size)) * 0.9;
  }
}
