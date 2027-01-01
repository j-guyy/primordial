import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import { FEEDS, flow, RIVER, riverMid, riverWay, SUNKEN } from './cairo-map.ts';
import { floor } from './drowned-wood.ts';
import type { Morsel, Told, Wish } from './groenlandaspis.ts';
import type { Life } from './life.ts';
import { lenient } from './mode.ts';
import { Lurker, type Swimmer } from './shallows.ts';

/**
 * The second size: 15 cm, in the river. Its sloping shield works like a wing. Head on, the current presses it to the bottom, where it can hold its place and food
 * drifts into its mouth. Turned aside, the water gets under the shield, lifts it and carries it on to the next place. That the shield worked so is our guess.
 */
/** Up to this angle between its nose and the current it is pressed down. */ export const HEAD_ON = 0.85;
/** What a place still holds, and when the next bit comes. */ export interface Table { left: number; next: number }
const FILL = 6;
/** One of its own kind, resting head on beside a log. */
export interface Kin { x: number; y: number; z: number; yaw: number; length: number; seed: number }
export class River {
  tables: Table[] = []; bits: Morsel[] = []; readonly hunters: Lurker[]; readonly kin: Kin[]; /** 0 drifting, 1 pressed to the bottom. */ held = 0; down = false; /** The place it is at, or -1. */ at = -1; private r: () => number; private warned = 0; private late = 0; private clock = 0;
  constructor(seed: number) { this.r = rng(seed); this.hunters = [-1250, -350, 560, 1350].map((c, i) => { const h = new Lurker(floor, 62, (t) => { const z = c + (t - 0.5) * 620; return { x: riverMid(z) + 70 * Math.sin(t * 11 + i), z }; }); h.sight = 6; h.warn = 1; return h; }); this.kin = FEEDS.flatMap((f, i) => (i % 2 ? [] : [0, 1].map((n) => { const x = f.x - f.side * (22 + n * 19), z = f.z + 16 + n * 24; return { x, y: floor(x, z) + 2.2, z, yaw: riverWay(z) + Math.PI, length: 12 + ((i + n * 3) % 5), seed: i * 1.7 + n }; }))); this.fill(); }
  private fill(): void { this.tables = FEEDS.map(() => ({ left: FILL, next: 0 })); this.bits = []; }
  begin(me: Swimmer, L: number): void { this.fill(); const z = RIVER.from + 70, x = riverMid(z); me.put(x, z, riverWay(z), L); me.y = floor(x, z) + 55; this.hunters.forEach((h) => { h.place(0.5); }); this.held = 0; this.down = false; }
  /** The next place downstream that still holds food, or the one it is at. */
  food(me: Swimmer): { x: number; y: number; z: number; label: string } | null { if (this.at >= 0 && this.tables[this.at].left > 0) { const b = this.bits.filter((q) => !q.gone && q.z < me.z + 20).sort((a, c) => c.z - a.z)[0]; if (b && Math.abs(b.z - me.z) < 90) return { x: b.x, y: b.y, z: b.z, label: 'Food' }; } for (let i = 0; i < FEEDS.length; i++) { const f = FEEDS[i]; if (this.tables[i].left > 0 && f.z > me.z - 30) return { x: f.x, y: floor(f.x, f.z), z: f.z, label: 'Food behind a log' }; } const b = this.bits.find((q) => !q.gone && q.z > RIVER.to - 420); return b ? { x: b.x, y: b.y, z: b.z, label: 'Food' } : null; }
  get after(): boolean { return this.hunters.some((h) => h.after); }
  get nearest(): (me: Swimmer) => Lurker { return (me) => this.hunters.reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) < Math.hypot(b.x - me.x, b.z - me.z) ? a : b)); }
  update(dt: number, w: Wish, on: boolean, fair: boolean, me: Swimmer, life: Life, news: Told[]): void {
    this.clock += dt; this.warned -= dt; const L = me.L, way = riverWay(me.z), g = floor(me.x, me.z), off = Math.abs(wrapAngle(me.yaw - way - Math.PI)), tip = on && w.rise, press = off < HEAD_ON && !tip, high = me.y - g, v = flow(me.z, high), still = press && high < L * 0.5; this.held = damp(this.held, still ? 1 : 0, 9, dt); if (still && !this.down) { this.down = true; news.push('down'); } if (!press && high > L && this.down) { this.down = false; news.push('carried'); }
    const k = v * (1 - 0.97 * this.held); me.update(dt, { x: on ? w.x : 0, z: on ? w.z : 0, push: false, snap: false, dash: on && w.dash, rise: false, sink: false }, 0, still ? 0.75 : 1, { x: Math.sin(way) * k, z: Math.cos(way) * k });
    const G = floor(me.x, me.z), live = flow(me.z, 30) / 73; me.y = clamp(me.y + clamp((press ? G + L * 0.14 : G + 46 + 12 * Math.sin(this.clock * 0.9)) - me.y, -46 * dt, (16 + 26 * live) * dt * (press ? 1 : live + 0.15)), G + L * 0.1, -3); me.climb = damp(me.climb, press && high > 4 ? -1.2 : !press && high < 38 ? 0.9 : 0, 5, dt);
    const c = riverMid(me.z), out = me.x - c; if (Math.abs(out) > RIVER.half - 55) me.x -= Math.sign(out) * (Math.abs(out) - RIVER.half + 55) * Math.min(1, 4 * dt); me.z = clamp(me.z, RIVER.from + 15, RIVER.to - 20);
    // Nobody passes through a log.
    for (const o of SUNKEN) { const s = Math.sin(o.yaw), C = Math.cos(o.yaw), dx = me.x - o.x, dz = me.z - o.z, a = clamp(dx * s + dz * C, -o.long / 2, o.long / 2), x = o.x + s * a, z = o.z + C * a, d = Math.hypot(me.x - x, me.z - z) || 1, room = o.r + L * 0.22; if (d < room && me.y - floor(x, z) < o.r * 1.6) { me.x = x + ((me.x - x) / d) * room; me.z = z + ((me.z - z) / d) * room; } }
    this.at = FEEDS.findIndex((f) => Math.hypot(f.x - me.x, (f.z - me.z) * 0.8) < 62); const t = this.tables[this.at];
    // While it lies there, bits come down the current towards it, now a little to one side and now to the other.
    if (t && t.left > 0 && this.held > 0.5 && (t.next -= dt) <= 0) { t.next = 0.85 + 0.3 * this.r(); t.left--; const f = FEEDS[this.at], z = me.z - 95, x = clamp(me.x, f.x - 36, f.x + 36) - (riverMid(me.z) - riverMid(z)) + (this.r() - 0.5) * 46; this.bit(x, z); }
    if (me.z > RIVER.to - 480 && (this.late -= dt) <= 0 && this.bits.length < 7) { this.late = 2.2; const z = RIVER.to - 60 - this.r() * 250; this.bit(riverMid(z) + (this.r() - 0.5) * 240, z); }
    for (const q of this.bits) { q.age += dt; const h = floor(q.x, q.z), s = flow(q.z, 22) * 0.95, a = riverWay(q.z); q.x += (Math.sin(a) * s + 3 * Math.sin(q.seed + q.age * 1.7)) * dt; q.z += (Math.cos(a) * s + 1.5 * Math.cos(q.seed + q.age)) * dt; q.y = damp(q.y, h + 3.4 + 1.5 * Math.sin(q.seed + q.age * 2), 2, dt); q.yaw += dt; if (q.age > 30 || q.z > RIVER.to - 10) q.gone = true; const S = Math.sin(me.yaw), C = Math.cos(me.yaw), e = clamp((q.x - me.x) * S + (q.z - me.z) * C, 0, L * 0.46); if (on && !q.gone && Math.hypot(q.x - me.x - S * e, (q.y - me.y) * 0.5, q.z - me.z - C * e) < 6.6 * lenient()) { q.gone = true; life.eat(); news.push('ate'); } } this.bits = this.bits.filter((q) => !q.gone);
    const safe = still; for (const h of this.hunters) {
      if (Math.abs(h.z - me.z) > 900 && !h.after) { h.update(dt, 0, { x: 0, y: 0, z: 0, L, speed: 0, seen: false, hidden: true, safe: true }, null); continue; } const lead = h.mood === 'aim' ? me.speed * 0.34 : 0, told = h.update(dt, 0, { x: me.x + Math.sin(me.yaw) * lead, y: me.y, z: me.z + Math.cos(me.yaw) * lead, L, speed: me.speed, seen: fair, hidden: safe, safe }, null); if (h.after) { const s = flow(h.z, h.y - floor(h.x, h.z)) * 0.9, a = riverWay(h.z); h.x += Math.sin(a) * s * dt; h.z += Math.cos(a) * s * dt; } if (told === 'bite') { const b = life.bite(); if (b !== 'safe') news.push(b); } else if (told === 'miss') news.push('missed'); else if (told) news.push(told as Told);
      const d = Math.hypot(h.x - me.x, h.z - me.z); if (fair && h.mood === 'cruise' && h.off < 1 && h.z > me.z && d < 330 && this.warned <= 0) { this.warned = 20; news.push('near'); } if (h.mood !== 'rush' && d < 14 && Math.abs(h.y - me.y) < 10) { me.x += ((me.x - h.x) / (d || 1)) * (14 - d); me.z += ((me.z - h.z) / (d || 1)) * (14 - d); }
    }
    for (const q of this.kin) { const dx = me.x - q.x, dz = me.z - q.z, d = Math.hypot(dx, dz) || 1, room = (L + q.length) * 0.3; if (d < room && Math.abs(me.y - q.y) < 7) { me.x += (dx / d) * (room - d); me.z += (dz / d) * (room - d); } }
  }
  private bit(x: number, z: number): void { this.bits.push({ kind: 'shrimp', x, y: floor(x, z) + 7, z, vx: 0, vy: 0, vz: 0, yaw: this.r() * 6, length: 1.1, age: 0, gone: false, seed: this.r() * 6.28, heap: -1 }); }
}
