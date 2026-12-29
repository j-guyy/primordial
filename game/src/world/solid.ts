import { clamp } from '../core/noise.ts';

/** The space an animal takes up, in cm at full size: along its body from tail to nose, to each side, and up and down. */
export interface Bulk { front: number; back: number; wide: number; tall: number }
/** Round lumps, four numbers each: x, y, z and radius. */
export type Lumps = ArrayLike<number>;
interface Sponge { x: number; z: number; reach: number; lumps: Lumps }
export interface Point { x: number; y: number; z: number }
/** What a touch did: how far it pushed the animal back along its own body, and which way its nose was turned. */
export interface Touch { hit: boolean; back: number; twist: number }

const CELL = 24;

/** The true shape of the sponges, branch by branch, so that a long animal is stopped by whatever part of it meets them. */
export class Solids {
  private cells = new Map<string, Sponge[]>(); private widest = 0;

  add(x: number, z: number, lumps: Lumps): void {
    let reach = 0; for (let i = 0; i < lumps.length; i += 4) reach = Math.max(reach, Math.hypot(lumps[i] - x, lumps[i + 2] - z) + lumps[i + 3]);
    const k = `${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`; this.cells.set(k, [...(this.cells.get(k) ?? []), { x, z, reach, lumps }]); this.widest = Math.max(this.widest, reach);
  }
  private *near(p: Point, r: number): Generator<Lumps> {
    const R = r + this.widest, a = Math.floor((p.x - R) / CELL), b = Math.floor((p.x + R) / CELL), c = Math.floor((p.z - R) / CELL), d = Math.floor((p.z + R) / CELL);
    for (let i = a; i <= b; i++) for (let k = c; k <= d; k++) for (const s of this.cells.get(`${i} ${k}`) ?? []) if (Math.hypot(s.x - p.x, s.z - p.z) < s.reach + r) yield s.lumps;
  }

  /** Moves a body out of anything it overlaps. `extra` holds things that are not sponges, such as walking animals. */
  push(p: Point, yaw: number, pitch: number, size: number, b: Bulk, extra: Lumps[] = []): Touch {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), touch: Touch = { hit: false, back: 0, twist: 0 }, half = Math.max(b.front, b.back) * size;
    const W = b.wide * size, H = b.tall * size, front = b.front * size - H, tail = -b.back * size + H, all = [...this.near(p, half + W), ...extra];
    for (let pass = 0; pass < 2; pass++) for (const lumps of all) for (let i = 0; i < lumps.length; i += 4) {
      const dx = lumps[i] - p.x, dy = lumps[i + 1] - p.y, dz = lumps[i + 2] - p.z, r = lumps[i + 3]; if (Math.abs(dx) > half + r || Math.abs(dz) > half + r || Math.abs(dy) > half + r) continue;
      // Into the animal's own frame: to its right, above it, ahead of it.
      const lx = dx * cy - dz * sy, flat = dx * sy + dz * cy, lz = flat * cp + dy * sp, ly = dy * cp - flat * sp;
      const at = clamp(lz, tail, front), w = Math.max(H, W * Math.sqrt(Math.max(0, 1 - ((at - (front + tail) / 2) / ((front - tail) / 2 + 1e-6)) ** 2 * 0.8))), over = lz - at;
      const m = Math.hypot(lx / (w + r), ly / (H + r), over / (H + r)); if (m >= 1) continue;
      const k = 1 / Math.max(m, 0.05) - 1; let mx = -lx * k, my = -ly * k, mz = -over * k; if (m < 0.05) { mx = 0; my = H + r; mz = 0; }
      // Never throw it further than the overlap itself, and give a little lift, so that it slides over instead of sticking.
      const l = Math.hypot(mx, my, mz), most = Math.min(l, w + r); if (l > 1e-6) { mx *= most / l; my *= most / l; mz *= most / l; } my += most * 0.25;
      const f = mz * cp - my * sp; p.x += mx * cy + f * sy; p.y += my * cp + mz * sp; p.z += -mx * sy + f * cy;
      touch.hit = true; touch.back += Math.max(0, -mz); touch.twist += clamp((mx * at) / (half * half), -0.05, 0.05) + (Math.abs(over) > 0.01 && at > 0 ? (lx > 0 ? -0.01 : 0.01) : 0);
    }
    return touch;
  }
}
