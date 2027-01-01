import { clamp, damp, rng } from '../core/noise.ts';
import { BLIND, onWay, ROUTE, SILLS, WAY, wayAt, type P2 } from './cairo-map.ts';
import { between, floor, keepOut } from './drowned-wood.ts';
import type { Told, Wish } from './groenlandaspis.ts';
import type { Life } from './life.ts';
import { Lurker, type Swimmer } from './shallows.ts';

/**
 * The last chapter: the water runs off, and the wood falls dry pool by pool. Floating leaves show where it leaves. One low sill after another closes the pool behind
 * it, and the gullies to the side are dead ends. On the last stretch the shark wants to get out the same way. No graphics here.
 */
const HIGH = -40, NEED = 5.2, ARRIVE = WAY - 60;
/** The highest ground on the way over a sill, roots and all. */
const TOPS = SILLS.map((q) => { let y = -1e9; for (let s = q.s - 45; s <= q.s + 45; s += 5) { const p = onWay(s); y = Math.max(y, floor(p.x, p.z)); } return y; });
/** When each sill falls dry, in seconds from the start. */ export const CLOSES = [18, 30, 43, 58, 71];
export interface Leaf { x: number; z: number; s: number; side: number; yaw: number; size: number; /** One that lies still in a dead end. */ still: boolean }
export class WayOut {
  level = HIGH; t = 0; /** Farthest point of the way that it has come to. */ best = 0; /** Slower after each time it was shut in. */ pace = 1; tries = 0; done = false; readonly shark: Lurker; readonly leaves: Leaf[]; /** Seconds off the way, without getting on. */ lost = 0; private r: () => number; hidden = false; private from = 0;
  constructor(seed: number) { const r = (this.r = rng(seed)); this.shark = new Lurker(floor, 90, (t) => onWay(WAY * (0.6 + 0.36 * t))); this.shark.sight = 5; this.shark.warn = 0.95; this.leaves = Array.from({ length: 84 }, (_, i) => { const still = i % 4 === 3; if (!still) return { x: 0, z: 0, s: r() * WAY, side: (r() - 0.5) * 30, yaw: r() * 6.28, size: 3.5 + 4 * r(), still }; const b = BLIND[i % BLIND.length].to, p = b[(i >> 2) % b.length]; return { x: p.x + (r() - 0.5) * 44, z: p.z + (r() - 0.5) * 44, s: 0, side: 0, yaw: r() * 6.28, size: 4 + 4 * r(), still }; }); }
  /** How high the water stands at a moment. It falls so that the sills close one by one. */
  private at(t: number): number { let t0 = 0, y0 = HIGH; for (let i = 0; i < CLOSES.length; i++) { const y = TOPS[i] + NEED; if (t < CLOSES[i]) return y0 + (y - y0) * ((t - t0) / (CLOSES[i] - t0)); t0 = CLOSES[i]; y0 = y; } return Math.max(-97, y0 - (t - t0) * 0.35); }
  get sill(): number { return SILLS.findIndex((q) => q.s > this.best - 12); }
  /** Seconds until the next sill falls dry, or -1. */
  get left(): number { const i = this.sill; return i < 0 ? -1 : (CLOSES[i] - this.t) / this.pace; }
  begin(me: Swimmer, L: number): void { const s = this.from; this.best = s; this.lost = 0; const p = onWay(s), q = onWay(s + 40); const i = SILLS.findIndex((o) => o.s > s), before = i > 0 ? CLOSES[i - 1] : i < 0 ? CLOSES[CLOSES.length - 1] : 0; this.t = Math.max(0, before - (s > 0 ? 1 : 0)); this.level = this.at(this.t); me.put(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z), L, this.level); this.shark.place(s > WAY * 0.7 ? 1 : 0.6); this.shark.off = 6; }
  get goal(): P2 { const q = onWay(Math.min(WAY, this.best + 70)); return q; }
  update(dt: number, w: Wish, on: boolean, fair: boolean, me: Swimmer, life: Life, news: Told[]): void {
    if (on && !this.done) this.t += dt * this.pace; this.level = damp(this.level, this.at(this.t), 2, dt); const L = me.L, here = wayAt(me.x, me.z), a = onWay(here.s), b = onWay(here.s + 20), d = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = here.d < 60 ? 7 * clamp(1 - here.d / 60) : 0, shallow = this.level - floor(me.x, me.z);
    me.update(dt, { x: on ? w.x : 0, z: on ? w.z : 0, push: false, snap: false, dash: on && w.dash, rise: on && w.rise, sink: false }, this.level, shallow < L * 0.34 ? 0.62 : 1, { x: ((b.x - a.x) / d) * k, z: ((b.z - a.z) / d) * k }, 0.13); if (!w.rise) me.y = damp(me.y, floor(me.x, me.z) + L * 0.15, 1.9, dt); for (const f of [0.34, 0, -0.3]) { const q = { x: me.x + Math.sin(me.yaw) * L * f, z: me.z + Math.cos(me.yaw) * L * f }, c = { ...q }; if (keepOut(q, L * (f < 0 ? 0.06 : 0.13))) { me.x += q.x - c.x; me.z += q.z - c.z; } }
    const s = wayAt(me.x, me.z); if (s.d < 55 && s.s > this.best + 2) { const was = this.sill; this.best = s.s; this.lost = Math.max(0, this.lost - dt * 3); if (this.sill !== was) { this.from = SILLS[was].s + 34; news.push('over'); } } else this.lost += dt;
    if (!this.done && this.best >= ARRIVE) { this.done = true; news.push('out'); } else if (on && !this.done && this.sill >= 0 && this.t > CLOSES[this.sill] + 1.2) { news.push('shut'); this.tries++; this.pace = Math.max(0.45, this.pace * 0.84); }
    for (const q of this.leaves) { if (q.still) { q.yaw += dt * 0.05 * Math.sin(q.size * 9); continue; } q.s += dt * (17 + 2.5 * q.size); if (q.s > WAY) { q.s = this.r() * 40; } const p = onWay(q.s), n = onWay(q.s + 14), e = Math.hypot(n.x - p.x, n.z - p.z) || 1; const x = p.x - ((n.z - p.z) / e) * q.side, z = p.z + ((n.x - p.x) / e) * q.side; q.x = q.x ? damp(q.x, x, 3, dt) : x; q.z = q.z ? damp(q.z, z, 3, dt) : z; q.yaw += dt * 0.5 * Math.sin(q.size * 9); }
    const h = this.shark; this.hidden = shallow < 15 || !!between(h, me); const told = h.update(dt, this.level, { x: me.x, y: me.y, z: me.z, L, speed: me.speed, seen: fair && !this.done, hidden: this.hidden, safe: shallow < 12 }, null); keepOut(h, 9); if (told === 'bite') { const o = life.bite(); if (o !== 'safe') news.push(o); } else if (told === 'miss') news.push('missed'); else if (told) news.push(told as Told); const q = Math.hypot(h.x - me.x, h.z - me.z); if (h.mood !== 'rush' && q < 20) { me.x += ((me.x - h.x) / (q || 1)) * (20 - q); me.z += ((me.z - h.z) / (q || 1)) * (20 - q); }
  }
  /** For pictures and tests: from a place on the way. */ skip(s: number, me: Swimmer, L: number): void { this.from = s; this.begin(me, L); }
  /** Starts again in the pool where it was shut in. */
  again(me: Swimmer, L: number): void { this.begin(me, L); }
  /** Where the corners are, for a test. */ static readonly corners = ROUTE;
}
