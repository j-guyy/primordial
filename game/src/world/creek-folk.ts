import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { BANK, brow, CREEKS, height, LAND, LOGS, out, soft, TREES } from '../game/tide-wood.ts';

/** One small amphibian by the edge of the wood, in cm. It sits, takes a few steps, and makes off when somebody large comes near. Nobody hunts it here, and it gives nobody anything: it is there to be met. */
export interface Shorer { x: number; z: number; yaw: number; speed: number; length: number; homeX: number; homeZ: number; goX: number; goZ: number; rest: number; jaw: number; fear: number }
export interface Body { x: number; z: number; length: number }
/** Firm, open and not out on the flat. */
const fine = (x: number, z: number): boolean => { const u = out(x, z); return u > -70 && u < BANK - 12 && soft(x, z) < 0.3 && Math.hypot(x, z) < LAND - 130 && TREES.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + 14) && LOGS.every((l) => { const s = Math.sin(l.yaw), c = Math.cos(l.yaw), a = (x - l.x) * s + (z - l.z) * c, b = (x - l.x) * c - (z - l.z) * s; return Math.abs(a) > l.long / 2 + 16 || Math.abs(b) > l.r + 16; }); };
/** Where they live: near the heads of the creeks. */
export const HOMES: { x: number; z: number }[] = (() => { const r = rng(717), all: { x: number; z: number }[] = []; for (const c of CREEKS) for (let n = 0, i = 0; n < 2 && i < 400; i++) { const z = c.z + (r() - 0.5) * 240, x = brow(z) + lerp(-30, BANK - 30, r()); if (!fine(x, z) || all.some((h) => Math.hypot(h.x - x, h.z - z) < 90)) continue; all.push({ x, z }); n++; } return all; })();
export class CreekFolk {
  readonly all: Shorer[]; private r = rng(4141);
  constructor() { this.all = HOMES.map((h, i) => ({ x: h.x, z: h.z, yaw: i * 2.1, speed: 0, length: 17 + 5 * this.r(), homeX: h.x, homeZ: h.z, goX: h.x, goZ: h.z, rest: 2 + 6 * this.r(), jaw: 0, fear: 0 })); }
  update(dt: number, others: readonly Body[]): void {
    for (const a of this.all) {
      let near: Body | null = null, gap = 1e6; for (const o of others) { const d = Math.hypot(o.x - a.x, o.z - a.z) - o.length * 0.35; if (d < gap) { gap = d; near = o; } }
      a.fear = damp(a.fear, near && gap < 45 + near.length * 0.5 ? 1 : 0, gap < 60 ? 9 : 0.9, dt); a.rest -= dt; a.jaw = Math.max(0, a.jaw - dt * 1.6); let want = 0, aim = a.yaw;
      if (a.fear > 0.35 && near) { // away from it, or along the edge where the way is shut
        const away = Math.atan2(a.x - near.x, a.z - near.z); let best = -9; for (let i = -4; i <= 4; i++) { const b = away + i * 0.45, ok = fine(a.x + Math.sin(b) * 34, a.z + Math.cos(b) * 34) ? 0 : -3, s = ok - Math.abs(i) * 0.22 - 0.25 * Math.abs(wrapAngle(b - a.yaw)); if (s > best) { best = s; aim = b; } } want = best > -2.5 ? a.length * 4.4 : 0; a.rest = 3; a.goX = a.x; a.goZ = a.z;
      } else if (Math.hypot(a.goX - a.x, a.goZ - a.z) > 5) { aim = Math.atan2(a.goX - a.x, a.goZ - a.z); want = a.length * 0.85; if (!fine(a.x + Math.sin(aim) * 14, a.z + Math.cos(aim) * 14)) { a.goX = a.x; a.goZ = a.z; } }
      else if (a.rest < 0) { a.rest = 4 + 8 * this.r(); if (this.r() < 0.35) a.jaw = 1; else for (let i = 0; i < 12; i++) { const b = this.r() * 6.28, d = 20 + 60 * this.r(), x = a.homeX + Math.sin(b) * d, z = a.homeZ + Math.cos(b) * d; if (fine(x, z)) { a.goX = x; a.goZ = z; break; } } }
      const turn = wrapAngle(aim - a.yaw); a.yaw += clamp(turn, -1, 1) * Math.min(1, dt * (a.fear > 0.35 ? 7 : 2.4)); a.speed = damp(a.speed, want * clamp(1.4 - Math.abs(turn)), 5, dt); a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt;
      // It never ends up inside somebody: who is faster than it pushes it aside.
      for (const o of others) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) || 1, room = o.length * 0.3 + a.length * 0.4; if (d < room) { const k = Math.min(room - d, 260 * dt) / d; a.x += dx * k; a.z += dz * k; } }
    }
  }
  y(a: Shorer): number { return height(a.x, a.z); }
}
