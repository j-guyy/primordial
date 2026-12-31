/**
 * A coral thicket to race through: rooms on a crooked grid, with walls of coral heads between them and gaps of three widths.
 * That corals grew here is known from the rock. How thickly, and that they made rooms and tunnels, is our guess.
 */
import { rng } from '../../src/core/noise.ts';

export interface Head { x: number; z: number; r: number; tall: number; tint: number }
/** An opening between room `a` and room `b`, or the open mud when `b` is -1. `nx, nz` points from `a` to `b`. */
export interface Gap { x: number; z: number; nx: number; nz: number; w: number; a: number; b: number }
export interface Room { x: number; z: number; quad: [number, number][] }

/** Free width of a gap in cm. The first lets only a small fish through, the last any size but the giant. */
export const NARROW = 4.4, MEDIUM = 7.4, WIDE = 13;
const STEP = 34, SPAN = 4, EDGE = 125, BUCKET = 14;

export class Maze {
  heads: Head[] = []; gaps: Gap[] = []; rooms: Room[] = []; home = 0;
  private buckets = new Map<number, Head[]>();

  constructor(seed: number) {
    const rand = rng(seed), at = new Map<string, number>(), key = (i: number, j: number) => `${i},${j}`;
    const post = new Map<string, [number, number]>();
    const corner = (i: number, j: number): [number, number] => {
      const k = key(i, j); let p = post.get(k);
      if (!p) { p = [(i - 0.5) * STEP + (rand() - 0.5) * 7, (j - 0.5) * STEP + (rand() - 0.5) * 7]; post.set(k, p); }
      return p;
    };
    for (let i = -SPAN; i <= SPAN; i++) for (let j = -SPAN; j <= SPAN; j++) if (Math.hypot(i, j) * STEP <= EDGE) {
      if (!i && !j) this.home = this.rooms.length;
      at.set(key(i, j), this.rooms.length);
      this.rooms.push({ x: i * STEP, z: j * STEP, quad: [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)] });
    }
    // Every wall, inside and around the outside.
    interface Wall { a: number; b: number; p: [number, number]; q: [number, number]; w: number }
    const walls: Wall[] = [];
    for (const [k, a] of at) {
      const [i, j] = k.split(',').map(Number), side = (di: number, dj: number, p: [number, number], q: [number, number]) => {
        const b = at.get(key(i + di, j + dj)) ?? -1; if (b === -1 || di + dj > 0) walls.push({ a, b, p, q, w: 0 });
      };
      side(1, 0, corner(i + 1, j), corner(i + 1, j + 1)); side(-1, 0, corner(i, j), corner(i, j + 1));
      side(0, 1, corner(i, j + 1), corner(i + 1, j + 1)); side(0, -1, corner(i, j), corner(i + 1, j));
    }
    // One way to every room first, so that no room is ever cut off from a small fish.
    const inner = walls.filter((w) => w.b >= 0), outer = walls.filter((w) => w.b < 0), root = this.rooms.map((_, i) => i);
    const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
    const mixed = inner.map((w) => [rand(), w] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]), tree = new Set<Wall>();
    for (const w of mixed) if (find(w.a) !== find(w.b)) { root[find(w.a)] = find(w.b); tree.add(w); }
    // The way home that every size fits: from five sides to the middle.
    const parent = new Map<number, Wall>(), queue = [this.home], seen = new Set(queue);
    for (const r of queue) for (const w of tree) if (w.a === r || w.b === r) { const o = w.a === r ? w.b : w.a; if (!seen.has(o)) { seen.add(o); parent.set(o, w); queue.push(o); } }
    const middle = (w: Wall) => Math.atan2(w.p[0] + w.q[0], w.p[1] + w.q[1]), turn = rand() * 6.28;
    for (let n = 0; n < 5; n++) {
      const want = turn + (n / 5) * Math.PI * 2, off = (w: Wall) => Math.abs(Math.atan2(Math.sin(middle(w) - want), Math.cos(middle(w) - want)));
      const door = outer.filter((w) => !w.w).sort((p, q) => off(p) - off(q))[0]; door.w = WIDE;
      for (let r = door.a; r !== this.home;) { const w = parent.get(r)!; w.w = WIDE; r = w.a === r ? w.b : w.a; }
    }
    for (const w of tree) w.w ||= rand() < 0.6 ? MEDIUM : NARROW;
    for (const w of inner) if (!w.w) { const c = rand(); w.w = c < 0.4 ? NARROW : c < 0.54 ? MEDIUM : c < 0.6 ? WIDE : 0; }
    for (const w of outer) if (!w.w) { const c = rand(); w.w = c < 0.34 ? NARROW : c < 0.58 ? MEDIUM : 0; }

    const tint = (x: number, z: number) => (Math.floor(((Math.atan2(x, z) / Math.PI + 1) / 2) * 5) + 5) % 5;
    const add = (x: number, z: number, r: number) => this.heads.push({ x, z, r, tall: r * (1.7 + rand() * 1.5), tint: tint(x, z) });
    const used = new Set<string>();
    for (const w of walls) for (const p of [w.p, w.q]) { const k = p.join(); if (!used.has(k)) { used.add(k); add(p[0], p[1], 4.6); } }
    for (const w of walls) {
      const dx = w.q[0] - w.p[0], dz = w.q[1] - w.p[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      const row = (from: number, to: number) => { // heads whose centres fill this stretch, close enough to shut it
        if (to < from) from = to; const n = Math.max(1, Math.ceil((to - from) / 5));
        for (let i = 0; i <= n; i++) { const t = from + ((to - from) * i) / n, end = i === 0 || i === n; add(w.p[0] + ux * t, w.p[1] + uz * t, end ? 3.6 : 3.4 + rand() * 0.9); if (to - from < 0.5) break; }
      };
      if (!w.w) { row(4.5, l - 4.5); continue; }
      const c = l / 2 + (rand() - 0.5) * 3;
      row(4.5, c - w.w / 2 - 3.6); const far = c + w.w / 2 + 3.6; row(far, Math.max(far, l - 4.5));
      const x = w.p[0] + ux * c, z = w.p[1] + uz * c, from = this.rooms[w.a]; let nx = uz, nz = -ux;
      if ((x - from.x) * nx + (z - from.z) * nz < 0) { nx = -nx; nz = -nz; }
      this.gaps.push({ x, z, nx, nz, w: w.w, a: w.a, b: w.b });
    }
    for (const h of this.heads) for (let i = Math.floor((h.x - h.r) / BUCKET); i <= Math.floor((h.x + h.r) / BUCKET); i++) for (let j = Math.floor((h.z - h.r) / BUCKET); j <= Math.floor((h.z + h.r) / BUCKET); j++) {
      const k = i * 1000 + j; if (!this.buckets.has(k)) this.buckets.set(k, []); this.buckets.get(k)!.push(h);
    }
  }

  /** The room this spot is in, or -1 out on the mud. */
  room(x: number, z: number): number {
    for (let i = 0; i < this.rooms.length; i++) {
      const r = this.rooms[i]; if (Math.abs(r.x - x) > STEP || Math.abs(r.z - z) > STEP) continue;
      let sign = 0, ok = true;
      for (let k = 0; k < 4 && ok; k++) { const p = r.quad[k], q = r.quad[(k + 1) % 4], c = (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]); if (c) { if (sign && Math.sign(c) !== sign) ok = false; sign = Math.sign(c); } }
      if (ok) return i;
    }
    return -1;
  }
  near(x: number, z: number, reach: number, each: (h: Head) => void): void {
    const met = new Set<Head>();
    for (let i = Math.floor((x - reach) / BUCKET); i <= Math.floor((x + reach) / BUCKET); i++) for (let j = Math.floor((z - reach) / BUCKET); j <= Math.floor((z + reach) / BUCKET); j++)
      for (const h of this.buckets.get(i * 1000 + j) ?? []) if (!met.has(h)) { met.add(h); each(h); }
  }
  /** Moves a round body out of the coral, so that it slides along and never bounces. Returns the way it was pushed. */
  slide(p: { x: number; z: number }, r: number): { x: number; z: number; hit: boolean } {
    const x0 = p.x, z0 = p.z; let hit = false;
    for (let n = 0; n < 4; n++) {
      let again = false;
      this.near(p.x, p.z, r + 1, (h) => { const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 0.001, over = r + h.r - d; if (over > 0.001) { p.x += (dx / d) * over; p.z += (dz / d) * over; hit = again = true; } });
      if (!again) break;
    }
    return { x: p.x - x0, z: p.z - z0, hit };
  }
  /** Free water between this spot and the closest coral head. */
  clearance(x: number, z: number, reach = 14): number { let best = reach; this.near(x, z, reach, (h) => { best = Math.min(best, Math.hypot(x - h.x, z - h.z) - h.r); }); return best; }
  /** Whether something this thick can pass in a straight line. */
  open(ax: number, az: number, bx: number, bz: number, thick: number): boolean {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 2));
    for (let i = 0; i <= n; i++) if (this.clearance(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, thick + 0.1) < thick) return false;
    return true;
  }
  /** Which rooms a fish this wide can leave for the open mud. */
  exits(wide: number): boolean[] {
    const ok = this.rooms.map(() => false); let more = true;
    while (more) { more = false; for (const g of this.gaps) if (g.w >= wide && (g.b < 0 || ok[g.a] !== ok[g.b])) { if (g.b < 0) { if (!ok[g.a]) { ok[g.a] = true; more = true; } } else { ok[g.a] = ok[g.b] = true; more = true; } } }
    return ok;
  }
}
