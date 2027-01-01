import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import { BRANCHES, branchMid, POND, pondMid, pondShape, underBranch, type P2 } from './cairo-map.ts';
import { floor } from './drowned-wood.ts';
import type { Morsel, Told, Wish } from './groenlandaspis.ts';
import type { Life } from './life.ts';
import { lenient } from './mode.ts';
import { Lurker, type Swimmer } from './shallows.ts';

/**
 * The first size: a fish of 5 cm in the rain-filled pool of an old river bend. Fallen branches are its roof and its larder. It pushes one up from below, and the
 * clam shrimps under it dart out on the far side; but while it lifts, and while it gives chase, a lobe-finned fish can see it. No graphics here.
 */
/** Seconds of pushing that lift a branch. */ export const LIFT = 0.6;
const FILL = 4, AGAIN = 40;
/** Where it begins: beside a branch, with open water at its back. */
const START = ((): P2 & { yaw: number } => { let best = { x: POND.x, z: POND.z, yaw: 0 }, far = -1; for (const b of BRANCHES) for (const e of [-1, 1]) { const q = branchMid(b), a = b.yaw + e * 1.57, at = (d: number): P2 => ({ x: q.x + Math.sin(a) * d, z: q.z + Math.cos(a) * d }); if (pondShape(at(52).x, at(52).z) > -0.35) continue; const d = Math.min(...[32, 42, 52].flatMap((k) => BRANCHES.flatMap((o) => [0, 0.25, 0.5, 0.75, 1].map((u) => Math.hypot(branchMid(o, u).x - at(k).x, branchMid(o, u).z - at(k).z))))); if (d > far) { far = d; best = { ...at(36), yaw: a + Math.PI }; } } return best; })();
export interface Roof { /** How far it is up, 0 to 1. */ up: number; left: number; rest: number; /** Still held up after the shrimps are out. */ hold: number }
export class Pool {
  roofs: Roof[] = BRANCHES.map(() => ({ up: 0, left: FILL, rest: 0, hold: 0 })); shrimps: Morsel[] = []; readonly hunter: Lurker; /** The branch over it, or -1. */ under = -1; hidden = false; private r: () => number; private swarm = { x: POND.x, z: POND.z, t: 0, rest: 0 }; private clock = 0; private warned = 0;
  constructor(seed: number) { this.r = rng(seed); this.hunter = new Lurker(floor, 42, (t) => { const u = (t - 0.5) * 430; return { x: pondMid(u) + 26 * Math.sin(t * 15), z: POND.z + u }; }); this.hunter.sight = 5.4; this.hunter.warn = 0.95; }
  begin(me: Swimmer, L: number): void { this.roofs = BRANCHES.map(() => ({ up: 0, left: FILL, rest: 0, hold: 0 })); this.shrimps = []; this.swarm.rest = 0; const s = START; me.put(s.x, s.z, s.yaw, L); this.hunter.place(1); this.hunter.off = 14; this.gather(); }
  /** A swarm over open mud, where there is no roof. */
  private gather(): void { const u = (this.r() - 0.5) * 320; let best: P2 = { x: pondMid(u), z: POND.z + u }, far = 0; for (let i = 0; i < 14; i++) { const v = (this.r() - 0.5) * 400, p = { x: pondMid(v) + (this.r() - 0.5) * 120, z: POND.z + v }, d = Math.min(...BRANCHES.map((b) => Math.hypot(branchMid(b).x - p.x, branchMid(b).z - p.z))); if (d > far && pondShape(p.x, p.z) < -0.45) { far = d; best = p; } } Object.assign(this.swarm, best); for (let i = 0; i < 6; i++) this.add(best.x + (this.r() - 0.5) * 26, best.z + (this.r() - 0.5) * 26, 0, 0, -2); }
  private add(x: number, z: number, way: number, v: number, heap: number): void { this.shrimps.push({ kind: 'shrimp', x, y: floor(x, z) + 2 + 3 * this.r(), z, vx: Math.sin(way) * v, vy: v * 0.25, vz: Math.cos(way) * v, yaw: way, length: 0.9, age: heap === -2 ? 1 : 0, gone: false, seed: this.r() * 6.28, heap }); }
  /** What to make for: a loose shrimp, the swarm, or a full branch. */
  food(me: Swimmer): { x: number; y: number; z: number; label: string } | null {
    let b: { x: number; y: number; z: number; label: string } | null = null, d = 1e9; for (const q of this.shrimps) { const k = Math.hypot(q.x - me.x, q.z - me.z); if (!q.gone && k < d && k < 75) { d = k; b = { x: q.x, y: q.y, z: q.z, label: 'Food' }; } } if (b) return b; BRANCHES.forEach((o, i) => { const q = branchMid(o), k = Math.hypot(q.x - me.x, q.z - me.z); if (this.roofs[i].left > 0 && k < d) { d = k; b = { x: q.x, y: floor(q.x, q.z) + 3, z: q.z, label: 'Branch' }; } }); return b;
  }
  get shelter(): (me: P2) => P2 { return (me) => { let best = branchMid(BRANCHES[0]), d = 1e9; BRANCHES.forEach((b, i) => { const q = branchMid(b), k = Math.hypot(q.x - me.x, q.z - me.z); if (this.roofs[i].up < 0.3 && k < d) { d = k; best = q; } }); return best; }; }
  update(dt: number, w: Wish, on: boolean, fair: boolean, me: Swimmer, life: Life, news: Told[]): void {
    this.clock += dt; this.warned -= dt; const L = me.L, was = { x: me.x, z: me.z }; const over = BRANCHES.flatMap((b, i) => (underBranch(b, me.x, me.z) ? [i] : [])); this.under = over.find((i) => this.roofs[i].left > 0) ?? over[0] ?? -1; const push = on && w.rise && this.under >= 0, roof = this.roofs[this.under];
    me.update(dt, { x: on ? w.x : 0, z: on ? w.z : 0, push: false, snap: false, dash: on && w.dash && !push, rise: on && w.rise && this.under < 0, sink: false }, 0, push ? 0.25 : 1); if (!w.rise || this.under >= 0) me.y = damp(me.y, floor(me.x, me.z) + L * (push ? 0.55 : 0.28), 3.5, dt); if (this.under >= 0 && me.y > floor(me.x, me.z) + 5.5) me.y = damp(me.y, floor(me.x, me.z) + 3, 12, dt); if (pondShape(me.x, me.z) > -0.06) { me.x = was.x; me.z = was.z; const a = Math.atan2(pondMid(me.z - POND.z) - me.x, POND.z - me.z); me.x += Math.sin(a) * L * dt; me.z += Math.cos(a) * L * dt; }
    this.roofs.forEach((o, i) => { const at = i === this.under && push; if (o.left > 0) { o.up = clamp(o.up + (at ? dt / LIFT : -dt * 2)); if (o.up >= 1) { const b = BRANCHES[i], c = branchMid(b), side = Math.atan2(c.x - me.x, c.z - me.z), out = Math.hypot(c.x - me.x, c.z - me.z) > 4 ? side : me.yaw; for (let n = 0; n < o.left; n++) { const a = out + (n / (o.left - 1) - 0.5) * 1.7; this.add(c.x + Math.sin(a) * 9, c.z + Math.cos(a) * 9, a, 78 + 22 * this.r(), i); } o.left = 0; o.rest = AGAIN; o.hold = 0.8; news.push('lifted'); this.hunter.off = Math.min(this.hunter.off, 1.5); } } else { o.hold -= dt; o.up = clamp(o.up + (at || o.hold > 0 ? dt * 2 : -dt * 1.4)); if ((o.rest -= dt) <= 0 && i !== this.under) { o.left = FILL; } } });
    if (!this.shrimps.some((q) => q.heap === -2)) { if (this.swarm.rest <= 0) this.swarm.rest = 45; if ((this.swarm.rest -= dt) <= 0) this.gather(); }
    for (const q of this.shrimps) {
      // It darts off once, tires, and makes for the nearest roof after a while.
      q.age += dt; const slow = Math.exp(-2.4 * dt); if (q.heap >= 0 && q.age > 6) { const t = this.shelter(q), a = Math.atan2(t.x - q.x, t.z - q.z); q.vx = damp(q.vx, Math.sin(a) * 5, 3, dt); q.vz = damp(q.vz, Math.cos(a) * 5, 3, dt); if (Math.hypot(t.x - q.x, t.z - q.z) < 8 || q.age > 24) q.gone = true; } else { q.vx *= slow; q.vz *= slow; } if (q.heap === -2) { const a = q.seed + this.clock * 0.7, tx = this.swarm.x + Math.sin(a) * 11, tz = this.swarm.z + Math.cos(a * 0.8) * 11; q.vx = damp(q.vx, (tx - q.x) * 1.2, 2, dt); q.vz = damp(q.vz, (tz - q.z) * 1.2, 2, dt); }
      const g = floor(q.x, q.z); q.vy = damp(q.vy, (g + 3 + 1.8 * Math.sin(q.seed + q.age * 2) - q.y) * 2, 3, dt); q.x += q.vx * dt; q.y = clamp(q.y + q.vy * dt, g + 0.6, -0.5); q.z += q.vz * dt; if (pondShape(q.x, q.z) > -0.1) { q.x += (pondMid(q.z - POND.z) - q.x) * dt; q.vx *= 0.8; } q.yaw += wrapAngle(Math.atan2(q.vx, q.vz) - q.yaw) * Math.min(1, dt * 6);
      const S = Math.sin(me.yaw), C = Math.cos(me.yaw), k = clamp((q.x - me.x) * S + (q.z - me.z) * C, 0, L * 0.46); if (on && !q.gone && (q.heap === -2 || q.age > 0.35) && Math.hypot(q.x - me.x - S * k, (q.y - me.y) * 0.5, q.z - me.z - C * k) < 3 * lenient()) { q.gone = true; life.eat(); news.push('ate'); }
    } this.shrimps = this.shrimps.filter((q) => !q.gone);
    this.hidden = this.under >= 0 && roof!.up < 0.3; const lead = this.hunter.mood === 'aim' ? me.speed * 0.34 : 0, told = this.hunter.update(dt, 0, { x: me.x + Math.sin(me.yaw) * lead, y: me.y, z: me.z + Math.cos(me.yaw) * lead, L, speed: me.speed, seen: fair, hidden: this.hidden, safe: this.hidden }, null); if (told === 'bite') { const b = life.bite(); if (b !== 'safe') news.push(b); } else if (told === 'miss') { news.push('missed'); this.hunter.off = Math.min(this.hunter.off, 4); } else if (told === 'seen' || told === 'aims' || told === 'left') news.push(told);
    const h = this.hunter, d = Math.hypot(h.x - me.x, h.z - me.z); if (fair && h.mood === 'cruise' && h.off < 2 && d < 190 && this.warned <= 0) { this.warned = 25; news.push('near'); } if (h.mood !== 'rush' && d < 9 && Math.abs(h.y - me.y) < 6) { me.x += ((me.x - h.x) / (d || 1)) * (9 - d); me.z += ((me.z - h.z) / (d || 1)) * (9 - d); }
  }
}
