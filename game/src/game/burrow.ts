import { clamp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { lumps } from './leeukloof.ts';

/** A point along a tunnel: how far it is from the door by way of the tunnel, how deep its floor lies under the ground, and half its width. */
export interface Node { x: number; z: number; run: number; deep: number; r: number; /** The one before it. */ from: number }
export interface Place { /** The node behind, and how far on to the next one. */ i: number; t: number; x: number; z: number; run: number; deep: number; r: number; off: number; yaw: number }
export type Dug = 'earth' | 'stone' | 'close' | /** There is no earth there, only tunnel. */ 'open';
/** How deep the floor lies after so much tunnel. Real ones went down at a slant and then ran level, about half a metre down. */
export const slope = (run: number, deepest: number): number => deepest * (1 - Math.exp(-Math.max(0, run) / (deepest * 1.25)) ** 1.35);

/** A burrow: one door, a tunnel that slants down, and whatever its owner digs from there. No graphics here. */
export class Burrow {
  readonly nodes: Node[] = []; /** Which node is the chamber where its owner sleeps. */ nest = 1; /** Where the earth that was thrown out at the door lies: 0 to 1. */ heap = 0; readonly yaw: number; deepest: number; /** Counts up whenever its shape changes. */ rev = 0;
  constructor(x: number, z: number, yaw: number, r: number, deepest = 46) { this.yaw = yaw; this.deepest = deepest; this.nodes.push({ x, z, run: 0, deep: 0, r, from: -1 }, { x: x + Math.sin(yaw) * 4, z: z + Math.cos(yaw) * 4, run: 4, deep: slope(4, deepest), r, from: 0 }); }
  get door(): Node { return this.nodes[0]; }
  /** The newest end. */ get tip(): Node { return this.nodes[this.nodes.length - 1]; }
  get length(): number { let m = 0; for (const n of this.nodes) m = Math.max(m, n.run); return m; }
  /** The inside of the burrow that is closest to a place: where the walls are farthest off. */
  at(x: number, z: number): Place {
    let best: Place | null = null, room = -1e9; const N = this.nodes; for (let i = 1; i < N.length; i++) { const b = N[i], a = N[b.from], u = b.x - a.x, v = b.z - a.z, l = u * u + v * v || 1e-6, t = clamp(((x - a.x) * u + (z - a.z) * v) / l), px = a.x + u * t, pz = a.z + v * t, r = lerp(a.r, b.r, t), off = Math.hypot(x - px, z - pz); if (r - off > room) { room = r - off; best = { i, t, x: px, z: pz, run: lerp(a.run, b.run, t), deep: lerp(a.deep, b.deep, t), r, off, yaw: Math.atan2(u, v) }; } } return best!;
  }
  /** Keeps somebody of this half width inside, and says where that is. */
  keep(o: { x: number; z: number }, half: number): Place { const p = this.at(o.x, o.z), room = Math.max(0.2, p.r - half); if (p.off > room) { const k = room / p.off; o.x = p.x + (o.x - p.x) * k; o.z = p.z + (o.z - p.z) * k; } return p; }
  /** The place so far along the way from the door to `node`. */
  along(run: number, node = this.nodes.length - 1): { x: number; z: number; deep: number; yaw: number } { const N = this.nodes; let i = node; while (N[i].from > 0 && N[N[i].from].run > run) i = N[i].from; const b = N[i], a = N[Math.max(0, b.from)], t = clamp((run - a.run) / (b.run - a.run || 1)); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), deep: lerp(a.deep, b.deep, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }
  /** Digs on from the place `p`, this many centimeters in the direction `way`. `rise` brings the tunnel up again. */
  dig(p: Place, way: number, by: number, r: number, rise = 0): Dug {
    const N = this.nodes, end = N[p.i], leaf = !N.some((n) => n.from === p.i), open = leaf && Math.hypot(end.x - p.x, end.z - p.z) < Math.max(r, end.r) * 1.2, prior = N[end.from], from = open ? end : { x: p.x, z: p.z, run: p.run, deep: p.deep, r: p.r, from: p.i } as Node, chamber = open && end.r > r * 1.25; if (!open || chamber) by += Math.max(0, from.r - r * 0.35); /* A new side tunnel starts at the wall. */
    let x = from.x + Math.sin(way) * by, z = from.z + Math.cos(way) * by; if (!open && this.room(x + Math.sin(way) * r * 0.6, z + Math.cos(way) * r * 0.6) > 0) { const q = this.at(x + Math.sin(way) * r * 0.6, z + Math.cos(way) * r * 0.6), e = N[q.i]; return q.i !== p.i && !N.some((n) => n.from === q.i) ? this.dig({ ...q, x: e.x, z: e.z, t: 1 }, way, 0.3, r, rise) : 'open'; }
    /* The lumps of lime lie deep, so that a way up goes over them. */ if (!rise) for (const s of lumps(x, z, 24)) { const d = Math.hypot(s.x - x, s.z - z), room = s.r + r * 0.72; if (d >= room || from.run < 14) continue; if (Math.abs(wrapAngle(Math.atan2(s.x - from.x, s.z - from.z) - way)) < 0.62) return 'stone'; x = s.x + ((x - s.x) / d) * room; z = s.z + ((z - s.z) / d) * room; /* It slips past the side of the lump. */ }
    const ahead = { x: x + Math.sin(way) * r, z: z + Math.cos(way) * r }; for (let i = 1; i < N.length; i++) { const n = N[i]; if (Math.abs(n.run - from.run) < r * 4.5) continue; if (Math.hypot(n.x - ahead.x, n.z - ahead.z) < n.r + r * 0.7) return 'close'; }
    const run = from.run + by, deep = rise ? Math.max(0, from.deep - rise * by) : Math.max(Math.min(from.deep + by, slope(run, this.deepest)), Math.min(from.deep, this.deepest)); this.rev++;
    if (open && !chamber && end.run - prior.run < 4.5 && Math.abs(wrapAngle(Math.atan2(end.x - prior.x, end.z - prior.z) - way)) < 0.5) { end.x = x; end.z = z; end.run = run; end.deep = deep; end.r = Math.max(end.r === N[0].r ? r : end.r, r); return 'earth'; }
    let root = p.i; if (!open && p.t < 0.97) { N.push({ x: p.x, z: p.z, run: p.run, deep: p.deep, r: Math.max(p.r, r * 1.3), from: end.from }); root = N.length - 1; end.from = root; } N.push({ x, z, run, deep, r, from: root }); return 'earth';
  }
  /** Widens the end into a chamber. */
  widen(by: number, most: number): void { const t = this.tip; t.r = Math.min(most, t.r + by); this.rev++; }
  /** How far the walls are here, above 0 inside. */ room(x: number, z: number): number { const p = this.at(x, z); return p.r - p.off; }
}
/** A burrow that somebody dug long ago, which bends once and ends in a chamber. */
export function old(x: number, z: number, yaw: number, r: number, long: number, bend: number, chamber: number, deepest = 46): Burrow {
  const b = new Burrow(x, z, yaw, r, deepest); let way = yaw; for (let s = 4; s < long; s += 5) { way = yaw + bend * smooth(0.15, 0.85, s / long); const p = b.tip; b.nodes.push({ x: p.x + Math.sin(way) * 5, z: p.z + Math.cos(way) * 5, run: p.run + 5, deep: slope(p.run + 5, deepest), r, from: b.nodes.length - 1 }); } b.tip.r = chamber; b.nest = b.nodes.length - 1; b.heap = 0.35; b.rev++; return b;
}
