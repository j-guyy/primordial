import type * as THREE from 'three/webgpu';
import { Pikaias } from '../creature/pikaia.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import type { Terrain } from './terrain.ts';
import { HOME } from './bounds.ts';
import type { Obstacle } from './flora.ts';
import type { Bulk, Solids } from './solid.ts';

export interface Fish { x: number; y: number; z: number; yaw: number; pitch: number; speed: number; length: number; phase: number; group: number; alive: boolean; dart: number; tired: number; veer: number; wait: number; panic: number; flee: number }
export interface Danger { x: number; y: number; z: number; speed: number; reach: number }

/** Is this point down among the stems of a sponge, where a big hunter cannot follow? */
export function sheltered(rocks: Obstacle[], x: number, y: number, z: number, room = 3.2): boolean {
  for (const o of rocks) if (Math.abs(o.x - x) < 6 && Math.abs(o.z - z) < 6 && y < o.top && Math.hypot(o.x - x, o.z - z) < o.r + room) return true; return false;
}

/** An angle for x = cos, z = sin: any at all, or within a wide fan around `way`. */
export const towards = (way: number) => (Number.isNaN(way) ? Math.random() * 6.28 : way + (Math.random() - 0.5) * 2.6);

/** Whatever draws the animals. `act` is 1 during a sudden escape. */
export interface Art { mesh: THREE.Object3D; set(i: number, p: { x: number; y: number; z: number }, length: number, yaw: number, pitch: number, phase: number, effort: number, act?: number): void }
/** How a kind of animal swims in company. Speeds are cm/s; the beat is how fast its limbs or tail go; `bulk` is its shape for a length of 1. */
export interface Style { cruise: number; flee: number; dart: number; low: number; band: number; spread: number; full: number; beat: number; bulk: Bulk }
const PIKAIA_STYLE: Style = { cruise: 2.6, flee: 9, dart: 19, low: 3, band: 5, spread: 8, full: 5.5, beat: 1.9, bulk: { front: 0.5, back: 0.5, wide: 0.06, tall: 0.075 } };

/** Loose groups of Pikaia that feed near the bottom, dart away from danger, and make for the sponges. */
export class Shoal {
  readonly list: Fish[] = []; readonly art: Art; readonly style: Style; private stones: Obstacle[] = []; private look = 0; private centres: { x: number; z: number; goalX: number; goalZ: number }[] = [];
  /** `first` leaves room at the front of the draw call, which the player uses when playing as Pikaia. */
  private terrain: Terrain; private rocks: Obstacle[]; private solids: Solids; private first: number; range: number;
  constructor(terrain: Terrain, rocks: Obstacle[], solids: Solids, count: number, groups: number, first = 0, range = HOME, art?: Art, style: Style = PIKAIA_STYLE) {
    this.terrain = terrain; this.rocks = rocks; this.solids = solids; this.first = first; this.range = range;
    this.art = art ?? new Pikaias(count + first); this.style = style;
    for (let g = 0; g < groups; g++) this.centres.push({ x: 0, z: 0, goalX: 0, goalZ: 0 });
    for (let i = 0; i < count; i++) this.list.push({ x: 0, y: 0, z: 0, yaw: Math.random() * 6.28, pitch: 0, speed: 2, length: 4, phase: Math.random() * 6, group: i % groups, alive: true, dart: 0, tired: 0, veer: 0, wait: 0, panic: 0, flee: 0 });
  }

  /** Puts one group somewhere between two distances from a point: anywhere around it, or roughly in the direction `way`. */
  settle(g: number, x: number, z: number, near: number, far: number, length: number, way = NaN): void {
    const c = this.centres[g]; for (let k = 0; k < 20; k++) { const a = towards(way), r = near + Math.random() * (far - near); c.x = x + Math.cos(a) * r; c.z = z + Math.sin(a) * r; if (Math.hypot(c.x, c.z) < this.range) break; }
    const d = Math.hypot(c.x, c.z); if (d > this.range) { c.x *= this.range / d; c.z *= this.range / d; } c.goalX = c.x; c.goalZ = c.z;
    for (const f of this.list) if (f.group === g) Object.assign(f, { alive: true, wait: 0, dart: 0, tired: 0, panic: 0, length: length * (0.8 + Math.random() * 0.4), x: c.x + (Math.random() - 0.5) * 2 * this.style.spread, z: c.z + (Math.random() - 0.5) * 2 * this.style.spread, y: this.terrain.height(c.x, c.z) + this.style.low + Math.random() * this.style.band }), this.free(f);
  }

  /** Moves one that was put down inside a sponge out of it. */
  private free(f: Fish): void { for (let i = 0; i < 24; i++) { if (!this.solids.push(f, f.yaw, f.pitch, f.length, this.style.bulk).hit) break; if (i > 6) f.y += 0.4; } }

  update(dt: number, dangers: Danger[], centre: { x: number; z: number }, length: number, near: number, far: number, way = NaN): void {
    const { style } = this; if ((this.look -= dt) < 0) { this.look = 0.7; this.stones = this.rocks.filter((o) => Math.hypot(o.x - centre.x, o.z - centre.z) < far * 1.5 + 45); }
    this.centres.forEach((c, g) => {
      const mine = this.list.filter((f) => f.group === g), away = Math.hypot(c.x - centre.x, c.z - centre.z);
      if (away > far * 1.5 || !mine.some((f) => f.alive)) this.settle(g, centre.x, centre.z, near, far, length, way);
      if (Math.hypot(c.goalX - c.x, c.goalZ - c.z) < 2) { const a = Math.random() * 6.28, r = 12 + Math.random() * 25; c.goalX = c.x + Math.cos(a) * r; c.goalZ = c.z + Math.sin(a) * r; const d = Math.hypot(c.goalX, c.goalZ); if (d > this.range) { c.goalX *= this.range / d; c.goalZ *= this.range / d; } }
      const d = Math.hypot(c.goalX - c.x, c.goalZ - c.z) || 1; c.x += ((c.goalX - c.x) / d) * dt * 1.6; c.z += ((c.goalZ - c.z) / d) * dt * 1.6;
    });
    // One startled animal sets off its whole group, and each breaks away in its own direction.
    for (const f of this.list) for (const d of dangers) {
      if (!f.alive || f.panic > 0.8 || Math.hypot(f.x - d.x, f.y - d.y, f.z - d.z) > d.reach * (d.speed > 14 ? 1.35 : 0.8)) continue;
      for (const o of this.list) if (o.alive && o.group === f.group && o.panic <= 0.8 && Math.hypot(o.x - f.x, o.z - f.z) < 26) { o.panic = 2.4 + Math.random() * 1.6; o.flee = Math.atan2(o.x - d.x, o.z - d.z) + (Math.random() - 0.5) * 2.7; if (o.tired <= 0) { o.dart = 0.25 + Math.random() * 0.3; o.tired = 1.8; o.veer = wrapAngle(o.flee - o.yaw) * 1.3; } }
      const c = this.centres[f.group], l = Math.hypot(c.x - d.x, c.z - d.z) || 1; c.goalX = c.x + ((c.x - d.x) / l) * 45; c.goalZ = c.z + ((c.z - d.z) / l) * 45; const e = Math.hypot(c.goalX, c.goalZ); if (e > this.range) { c.goalX *= this.range / e; c.goalZ *= this.range / e; }
    }
    this.list.forEach((f, i) => {
      if (!f.alive) { this.art.set(i + this.first, f, 0, 0, 0, 0, 0); return; }
      const c = this.centres[f.group], floor = this.terrain.height(f.x, f.z), n = i * 2.4 + f.phase * 0.02;
      let gx = c.x + Math.cos(n) * style.spread - f.x, gz = c.z + Math.sin(n * 1.3) * style.spread - f.z, want = style.cruise, up = clamp((floor + style.low + ((i * 0.618) % 1) * style.band - f.y) * 0.5, -1.5, 1.5); f.dart -= dt; f.tired = Math.max(0, f.tired - dt); f.panic -= dt;
      if (f.panic > 0) { gx = Math.sin(f.flee); gz = Math.cos(f.flee); want = style.flee; up = ((i % 3) - 0.6) * 2.4; }
      for (const d of dangers) {
        const dx = f.x - d.x, dy = f.y - d.y, dz = f.z - d.z, l = Math.hypot(dx, dy, dz), alarm = d.reach * (d.speed > 14 ? 1.35 : 0.8);
        if (l > alarm) continue;
        // Swim off, to the far side of a sponge if one is near; at the last moment, break sharply to one side.
        gx = dx / (l || 1); gz = dz / (l || 1); let best = 18; const flat = Math.hypot(dx, dz) || 1, gone = { x: dx / flat, z: dz / flat }; for (const o of this.stones) { const ox = o.x - f.x, oz = o.z - f.z, k = Math.hypot(ox, oz); if (k < best && ox * dx + oz * dz > -0.3 * k * l) { best = k; const out = o.r + 0.5 + f.length * 0.2; gx = ox + gone.x * out; gz = oz + gone.z * out; } }
        if (best === 18 && f.panic > 0) { gx = Math.sin(f.flee); gz = Math.cos(f.flee); }
        want = style.flee; up = best < 8 ? clamp((floor + Math.min(1.4, style.low) - f.y), -4, 4) : up;
        if (l < d.reach * 0.62 && f.tired <= 0) { f.dart = 0.4; f.tired = 1.7; f.veer = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.6); f.yaw += f.veer * 0.5; }
      }
      // Look where it is going, and curve round any sponge in the way.
      const view = 2.5 + f.length + f.speed * 0.35, sx = Math.sin(f.yaw), cz = Math.cos(f.yaw); let turnBy = 0;
      for (const o of this.stones) { const ox = o.x - f.x, oz = o.z - f.z; if (Math.abs(ox) > view + 3 || Math.abs(oz) > view + 3 || f.y > o.top) continue; const on = ox * sx + oz * cz, off = ox * cz - oz * sx, r = o.r + 1 + f.length * 0.15; if (on > 0 && on < view + r && Math.abs(off) < r) turnBy += (off > 0 ? -1 : 1) * (1 - Math.abs(off) / r * 0.6) * (1 - on / (view + r)) * 4.5; }
      const darting = f.dart > 0, diff = wrapAngle(Math.atan2(gx, gz) - f.yaw); f.yaw += (clamp(turnBy, -4, 4) + (darting ? f.veer * 2 : clamp(diff * 2.5, -2.4, 2.4) * (Math.abs(turnBy) > 0.8 ? 0.35 : 1))) * dt;
      const quick = Math.sqrt(f.length / style.full); f.speed = damp(f.speed, darting ? style.dart : want * quick, darting ? 14 : 3, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; f.y += up * dt; f.pitch = damp(f.pitch, clamp(up / 5, -0.5, 0.5), 3, dt);
      const touch = this.solids.push(f, f.yaw, f.pitch, f.length, style.bulk); if (touch.hit) { f.yaw += clamp(touch.twist * 2, -3 * dt, 3 * dt); f.speed *= Math.exp(-3 * dt); }
      f.y = Math.max(f.y, this.terrain.height(f.x, f.z) + Math.min(0.5, style.low * 0.5)); f.phase += dt * (3 + f.speed * style.beat) / quick;
      this.art.set(i + this.first, f, f.length, f.yaw, f.pitch, f.phase, lerp(0.5, 1.2, clamp(f.speed / 8)), darting ? Math.sin(clamp(f.dart / 0.4) * Math.PI) : 0);
    });
  }
  hide(): void { this.list.forEach((f, i) => this.art.set(i + this.first, f, 0, 0, 0, 0, 0)); }
  take(f: Fish): void { f.alive = false; }
}
