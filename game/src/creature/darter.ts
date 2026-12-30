import * as THREE from 'three/webgpu';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import type { Ground, Limit } from './walker.ts';
import type { Bulk, Solids } from '../world/solid.ts';

/**
 * How an animal of a millimetre moves. Water is thick at that size, so it stops almost at once when it stops beating its limbs.
 * Speeds are units per second at full size and shrink with the square root of length.
 */
export interface Oars { cruise: number; dart: number; turn: number; climb: number; keel: number; ceiling: number;
  /** How quickly it comes to rest: near 8 it stops dead. */ stop: number; /** Strokes per second at full size, and how jerky they make it. */ beat: number; jerk: number;
  /** Share of its strength that one dart costs, and the seconds to win all of it back. */ cost: number; rest: number; bulk: Bulk }
export interface Pull { x: number; z: number; up: number; dart: boolean;
  /** 0 to 1: how much the fluff or a closed shell holds it back. */ held?: number; /** Sinks at this speed. */ sink?: number; /** How far below the surface of the mud it may go. */ bury?: number; /** The current it is in. */ flow?: { x: number; z: number } }

export class Darter {
  readonly position = new THREE.Vector3(); readonly velocity = new THREE.Vector3();
  yaw = 0; pitch = 0; turn = 0; stamina = 1; size = 1; speed = 0; phase = 0; /** What is left of a dart, in units per second. */ burst = 0; blocked = 0;
  private stroke = 0; private ready = true; readonly oars: Oars; private ground: Ground; private solids: Solids;
  constructor(oars: Oars, ground: Ground, solids: Solids) { this.oars = oars; this.ground = ground; this.solids = solids; }

  get altitude(): number { return this.position.y - this.ground.height(this.position.x, this.position.z); }
  get darting(): boolean { return this.burst > this.oars.dart * Math.sqrt(this.size) * 0.25; }
  place(x: number, z: number, yaw: number, height: number): void { this.position.set(x, this.ground.height(x, z) + height, z); this.yaw = yaw; this.pitch = this.turn = this.speed = this.burst = 0; this.velocity.set(0, 0, 0); this.stamina = 1; }
  /** Shoots forwards at once, if it has the strength. */
  shoot(share = 1): boolean { const o = this.oars; if (this.stamina < o.cost) return false; this.stamina -= o.cost; this.burst = o.dart * Math.sqrt(this.size) * share; return true; }

  update(dt: number, want: Pull, limit: Limit): void {
    const o = this.oars, quick = Math.sqrt(this.size), free = 1 - (want.held ?? 0), amount = Math.min(1, Math.hypot(want.x, want.z)), p = this.position;
    this.stamina = clamp(this.stamina + dt / o.rest); if (!want.dart) this.ready = true; else if (this.ready && free > 0.2 && this.shoot(free)) this.ready = false;
    let goal = 0; this.stroke += dt * o.beat / quick * (0.35 + 0.65 * amount);
    if (amount > 0.05) { const d = wrapAngle(Math.atan2(want.x, want.z) - this.yaw), rate = o.turn / Math.sqrt(Math.max(0.3, this.size)) * (this.darting ? 0.5 : 1); this.turn = damp(this.turn, clamp(d * 6, -rate, rate), 12, dt); goal = amount * o.cruise * quick * free * Math.max(0.2, Math.cos(d)) * (1 + o.jerk * Math.sin(this.stroke * 6.283)); }
    else this.turn = damp(this.turn, 0, 12, dt);
    this.yaw += this.turn * dt; this.speed = damp(this.speed, goal, o.stop, dt); this.burst *= Math.exp(-4.6 * dt); if (this.burst < 1) this.burst = 0;
    const go = this.speed + this.burst, lift = want.up * o.climb * quick * free - (want.sink ?? 0), tilt = this.darting ? Math.sin(this.pitch) : 0; this.velocity.set(Math.sin(this.yaw) * go, damp(this.velocity.y, lift, o.stop, dt), Math.cos(this.yaw) * go);
    p.x += (this.velocity.x + (want.flow?.x ?? 0)) * dt; p.z += (this.velocity.z + (want.flow?.z ?? 0)) * dt; p.y += (this.velocity.y + tilt * this.burst) * dt; limit(p, 0);
    const touch = this.solids.push(p, this.yaw, this.pitch, this.size, o.bulk); this.blocked = touch.hit ? 0.3 : Math.max(0, this.blocked - dt); if (touch.hit) this.burst *= Math.exp(-9 * dt);
    const floor = this.ground.height(p.x, p.z) + o.keel * this.size - (want.bury ?? 0), top = floor + o.ceiling; if (p.y < floor) { p.y = damp(p.y, floor, 20, dt); this.velocity.y = Math.max(0, this.velocity.y); } if (p.y > top) p.y = damp(p.y, top, 4, dt);
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.velocity.y, Math.max(go, o.cruise * quick * 0.8)), -0.9, 0.9), 9, dt); this.phase += dt * 6.283 * o.beat / quick * (0.3 + 0.7 * amount) * (this.darting ? 1.6 : 1);
  }
}
