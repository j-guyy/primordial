import { clamp } from '../core/noise.ts';

/** The space an animal takes up, in cm at full size: along its body from tail to nose, to each side, and up and down. */
export interface Bulk { front: number; back: number; wide: number; tall: number }
/** Round lumps, four numbers each: x, y, z and radius. */
export type Lumps = ArrayLike<number>;
interface Sponge { x: number; z: number; reach: number; lumps: Lumps }
export interface Point { x: number; y: number; z: number }
/** What a touch did: how far it pushed the animal back along its own body, and which way its nose was turned. */
export interface Touch { hit: boolean; back: number; twist: number }

const CELL = 24, cell = (i: number, k: number): number => (i + 32768) * 65536 + k + 32768;

/** The true shape of the sponges, branch by branch, so that a long animal is stopped by whatever part of it meets them. */
export class Solids {
  private cells = new Map<number, Sponge[]>(); private widest = 0;

  add(x: number, z: number, lumps: Lumps): void {
    let reach = 0; for (let i = 0; i < lumps.length; i += 4) reach = Math.max(reach, Math.hypot(lumps[i] - x, lumps[i + 2] - z) + lumps[i + 3]);
    const k = cell(Math.floor(x / CELL), Math.floor(z / CELL)), here = this.cells.get(k); if (here) here.push({ x, z, reach, lumps }); else this.cells.set(k, [{ x, z, reach, lumps }]); this.widest = Math.max(this.widest, reach);
  }
  /** Everything solid that could reach a circle on the sea floor. */
  near(p: { x: number; y?: number; z: number }, r: number): Lumps[] {
    const out: Lumps[] = [];
    const R = r + this.widest, a = Math.floor((p.x - R) / CELL), b = Math.floor((p.x + R) / CELL), c = Math.floor((p.z - R) / CELL), d = Math.floor((p.z + R) / CELL);
    for (let i = a; i <= b; i++) for (let k = c; k <= d; k++) { const here = this.cells.get(cell(i, k)); if (here) for (const s of here) { const x = s.x - p.x, z = s.z - p.z, R = s.reach + r; if (R > 0 && x * x + z * z < R * R) out.push(s.lumps); } }
    return out;
  }

  /**
   * Holds the whole length of a walking animal clear of everything solid, nose to tail. It is moved and turned as a stiff body would be:
   * a touch near the nose mostly turns it, a touch at the middle mostly moves it. `low` and `high` are the heights it fills.
   * `stiff` stops it from being turned, and it walks over whatever is in `under`. `fits` is false if there is no room for it where it ended up.
   */
  brace(p: { x: number; z: number }, yaw: number, half: number, wide: number, low: number, high: number, extra: Lumps[] = [], stiff = false, under?: ReadonlySet<Lumps>): { hit: boolean; yaw: number; fits: boolean } {
    let all = this.near(p, half + wide); for (const e of extra) all.push(e); if (under?.size) all = all.filter((l) => !under.has(l)); const spin = stiff ? 0 : 3 / (half * half); let hit = false, moved = false;
    for (let pass = 0; pass < 8; pass++) {
      moved = false;
      for (const lumps of all) for (let i = 0; i < lumps.length; i += 4) {
        const up = Math.max(0, lumps[i + 1] - high, low - lumps[i + 1]), R = lumps[i + 3]; if (up >= R) continue;
        const dx = p.x - lumps[i], dz = p.z - lumps[i + 2], r = up > 0 ? Math.sqrt(R * R - up * up) : R; if (dx * dx + dz * dz > (half + r) * (half + r)) continue;
        const s = Math.sin(yaw), c = Math.cos(yaw), lz = -(dx * s + dz * c), lx = -(dx * c - dz * s), tip = half - wide * 0.55, at = clamp(lz, -tip, tip), w = wide * Math.sqrt(1 - 0.7 * (at / half) ** 2);
        let nx = -lx, nz = at - lz, d = Math.hypot(nx, nz); const deep = w + r - d; if (deep <= 0.002) continue;
        if (d < 1e-3) { nx = 1; nz = 0; d = 1; } nx /= d; nz /= d;
        const lever = at * nx, push = deep / (1 + lever * lever * spin); p.x += (nx * c + nz * s) * push; p.z += (-nx * s + nz * c) * push; yaw += lever * spin * push; hit = moved = true;
      }
      if (!moved) break;
    }
    return { hit, yaw, fits: !moved };
  }

  /** How deep a body sits inside a sponge at worst, in cm; 0 when it is clear. */
  depth(p: Point, yaw: number, pitch: number, size: number, b: Bulk): number {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), H = b.tall * size, front = b.front * size - H, tail = -b.back * size + H; let worst = 0;
    for (const l of this.near(p, Math.max(b.front, b.back) * size + b.wide * size)) for (let i = 0; i < l.length; i += 4) {
      const dx = l[i] - p.x, dy = l[i + 1] - p.y, dz = l[i + 2] - p.z, flat = dx * sy + dz * cy, lx = dx * cy - dz * sy, lz = flat * cp + dy * sp, ly = dy * cp - flat * sp, at = clamp(lz, tail, front), w = Math.max(0, b.wide * size * Math.sqrt(Math.max(0, 1 - ((at - (front + tail) / 2) / ((front - tail) / 2 + 1e-6)) ** 2)) - H);
      worst = Math.max(worst, l[i + 3] + H - Math.hypot(lz - at, lx - clamp(lx, -w, w), ly));
    }
    return worst;
  }

  /** Moves a body out of anything it overlaps. `extra` holds things that are not sponges, such as walking animals. */
  push(p: Point, yaw: number, pitch: number, size: number, b: Bulk, extra: Lumps[] = []): Touch {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), touch: Touch = { hit: false, back: 0, twist: 0 }, half = Math.max(b.front, b.back) * size;
    const W = b.wide * size, H = b.tall * size, front = b.front * size - H, tail = -b.back * size + H, all = this.near(p, half + W); for (const e of extra) all.push(e);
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
