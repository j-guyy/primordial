import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';
import type { Thicket } from './bay.ts';
import type { Builder } from './tide.ts';
import { bed } from './reef-edge.ts';

/**
 * What a pup lives on and what waits for it, as rules, with nothing drawn. One unit is a centimetre. Conodonts lived in this sea in great numbers. That they swam through the sponges one behind the other, that
 * pups ate them, and that a coelacanth waited at the foot of the stems are all our guess.
 */
type P2 = { x: number; z: number }; type P3 = P2 & { y: number };
/** One small, soft conodont animal in a ribbon of them. */
export interface Flick extends P3 { state: 'swim' | 'gone'; size: number; yaw: number; pitch: number; line: number; slot: number; seed: number }
/** A ribbon: its first animal finds the way, and all the others swim where it swam. */
interface Line extends P3 { yaw: number; pitch: number; grove: number; stay: number; fright: number; goal: P3; trail: P3[]; empty: number }
export const LINES = 3, EACH = 9, GAPS = 15, PACE = 25, BOLT = 62, TICK = 2.5;

/** Ribbons of conodonts that wind between the tall sponges, and cross from one grove to the next. */
export class Ribbons {
  readonly list: Flick[] = []; readonly lines: Line[] = []; private rand: () => number; private groves: readonly Thicket[]; private stems: Builder[][];
  constructor(groves: readonly Thicket[], colonies: readonly Builder[], rand: () => number = Math.random) { this.rand = rand; this.groves = groves; this.stems = groves.map((_, n) => colonies.filter((c) => c.thicket === n)); for (let n = 0; n < LINES; n++) { this.lines.push({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, grove: 0, stay: 0, fright: 0, goal: { x: 0, y: 0, z: 0 }, trail: [], empty: 0 }); for (let s = 0; s < EACH; s++) this.list.push({ x: 0, y: -9999, z: 0, state: 'gone', size: 9 + rand() * 3, yaw: 0, pitch: 0, line: n, slot: s, seed: rand() * 9 }); } }
  /** A free place between the stems of a grove. */
  private way(g: number): P3 { const G = this.groves[g]; let x = G.x, z = G.z; for (let i = 0; i < 20; i++) { const a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * G.r * 0.95; x = G.x + Math.cos(a) * d; z = G.z + Math.sin(a) * d; if (this.stems[g].every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 12)) break; } return { x, y: bed(x, z) + lerp(26, 74, this.rand()), z }; }
  private start(n: number, g: number): void {
    const L = this.lines[n], a = this.way(g); Object.assign(L, a, { grove: g, goal: this.way(g), stay: 16 + this.rand() * 12, fright: 0, empty: 0 }); L.yaw = Math.atan2(L.goal.x - a.x, L.goal.z - a.z); L.trail = []; for (let i = Math.ceil((EACH * GAPS) / TICK) + 2; i >= 0; i--) { const x = a.x - Math.sin(L.yaw) * i * TICK, z = a.z - Math.cos(L.yaw) * i * TICK; L.trail.push({ x, y: Math.max(bed(x, z) + 14, a.y), z }); }
    for (const f of this.list) if (f.line === n) f.state = 'swim'; this.string(n, 0);
  }
  private near(p: P2, from: number, to: number): number { const l = this.groves.map((g, i) => [Math.hypot(g.x - p.x, g.z - p.z), i]).filter(([d]) => d > from && d < to).sort((a, b) => a[0] - b[0]); return l.length ? l[Math.floor(this.rand() * Math.min(3, l.length))][1] : Math.floor(this.rand() * this.groves.length); }
  /** One in the nearest grove, and the others a little farther off. */
  gather(me: P2): void { const order = this.groves.map((g, i) => [Math.hypot(g.x - me.x, g.z - me.z), i]).sort((a, b) => a[0] - b[0]); for (let n = 0; n < LINES; n++) this.start(n, order[n % order.length][1]); }
  private string(n: number, t: number): void {
    const L = this.lines[n], T = L.trail; for (const f of this.list) { if (f.line !== n || f.state === 'gone') continue; const back = ((f.slot + 0.6) * GAPS) / TICK, i = clamp(T.length - 1 - back, 0, T.length - 1.001), a = Math.floor(i), k = i - a, p = T[a], q = T[a + 1] ?? p, w = Math.sin(t * 1.7 + f.seed * 3) * 2.2; f.yaw = Math.atan2(q.x - p.x, q.z - p.z); f.pitch = Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z) || 1); f.x = lerp(p.x, q.x, k) + Math.cos(f.yaw) * w; f.z = lerp(p.z, q.z, k) - Math.sin(f.yaw) * w; f.y = lerp(p.y, q.y, k) + Math.sin(t * 1.3 + f.seed) * 1.6; }
  }
  /** How many of this ribbon are left. */ left(n: number): number { return this.list.reduce((s, f) => s + (f.line === n && f.state !== 'gone' ? 1 : 0), 0); }
  /** One is eaten, and the rest of its ribbon bolts. */
  take(f: Flick): void { f.state = 'gone'; this.scare(f.line); }
  private scare(n: number): void { const L = this.lines[n]; if (L.fright <= 0) L.goal = this.way(L.grove); L.fright = 1.1 * mode.warn; }
  update(dt: number, t: number, me: P3 | null, seen: (p: P3) => boolean = () => false): void {
    this.lines.forEach((L, n) => {
      if (this.left(n) < 1) { L.empty += dt; if (me && L.empty > 2.5) { const g = this.near(me, 150, 700), G = this.groves[g]; if (L.empty > 9 || !seen({ x: G.x, y: bed(G.x, G.z) + 50, z: G.z })) this.start(n, g); } return; }
      L.fright = Math.max(0, L.fright - dt); L.stay -= dt; const G = this.groves[L.grove]; if (L.stay < 0) { L.stay = 24 + this.rand() * 14; L.grove = this.near(G, 60, 520); L.goal = this.way(L.grove); }
      // Whoever comes at them from in front is seen, and the ribbon bends away.
      if (me && Math.hypot(me.x - L.x, me.y - L.y, me.z - L.z) < 62 && Math.abs(wrapAngle(Math.atan2(me.x - L.x, me.z - L.z) - L.yaw)) < 1.1) this.scare(n);
      let ax = L.goal.x - L.x, az = L.goal.z - L.z; const d = Math.hypot(ax, az) || 1; if (d < 18) { L.goal = this.way(L.grove); } ax /= d; az /= d; for (const c of this.stems[L.grove]) { const ex = L.x - c.x, ez = L.z - c.z, e = Math.hypot(ex, ez) || 1, near = c.r + 26 - e; if (near > 0) { const k = (near / 26) * 1.9, side = Math.sign(ex * az - ez * ax) || 1; ax += (ex / e) * k * 0.7 + (ez / e) * -side * k * 0.5; az += (ez / e) * k * 0.7 + (ex / e) * side * k * 0.5; } }
      const turn = L.fright > 0 ? 4.2 : 2.4; L.yaw += clamp(wrapAngle(Math.atan2(ax, az) - L.yaw) * 4, -turn, turn) * dt; const v = (L.fright > 0 ? BOLT : PACE) * dt; L.x += Math.sin(L.yaw) * v; L.z += Math.cos(L.yaw) * v; L.y = damp(L.y, Math.max(bed(L.x, L.z) + 20, L.goal.y + 9 * Math.sin(t * 0.5 + n)), 0.8, dt);
      const T = L.trail; for (;;) { const e = T[T.length - 1], g = Math.hypot(L.x - e.x, L.y - e.y, L.z - e.z); if (g < TICK) break; const k = TICK / g; T.push({ x: lerp(e.x, L.x, k), y: lerp(e.y, L.y, k), z: lerp(e.z, L.z, k) }); T.shift(); } this.string(n, t);
    });
  }
}

// ---- The coelacanth in its hole --------------------------------------------------------------------------------------------------------------------

export const LURKERS = 6, NOTICE = 74, WARN = 0.75, LEAP = 92;
/** A coelacanth at the foot of a stem. It hardly moves until something small comes near, opens its mouth, and shoots out once. */
export interface Lurker extends P3 { home: P3; yaw: number; look: number; length: number; mood: 'wait' | 'warn' | 'leap' | 'back'; left: number; vx: number; vy: number; vz: number; jaw: number; grove: number; phase: number }
export type Leap = 'warn' | 'bite' | 'miss';
export class Lurkers {
  readonly list: Lurker[] = [];
  constructor(groves: readonly Thicket[], colonies: readonly Builder[], skip = 0) {
    for (let n = skip; n < groves.length && this.list.length < LURKERS; n++) { const G = groves[n], c = colonies.filter((o) => o.thicket === n).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) * 0.5 - a.r * 4 - Math.hypot(b.x - G.x, b.z - G.z) * 0.5 + b.r * 4)[0]; if (!c) continue;
      let best = 0, room = -1; for (let i = 0; i < 16; i++) { const a = i * 0.3927, x = c.x + Math.sin(a) * (c.r + 26), z = c.z + Math.cos(a) * (c.r + 26), free = Math.min(...colonies.filter((o) => o.thicket === n && o !== c).map((o) => Math.hypot(o.x - x, o.z - z) - o.r), 60); if (free > room) { room = free; best = a; } }
      const x = c.x + Math.sin(best) * (c.r + 13), z = c.z + Math.cos(best) * (c.r + 13), home = { x, y: bed(x, z) + 9, z }; this.list.push({ ...home, home, yaw: best, look: best, length: 36 + (n % 3) * 3, mood: 'wait', left: 0, vx: 0, vy: 0, vz: 0, jaw: 0, grove: n, phase: n }); }
  }
  reset(): void { for (const q of this.list) Object.assign(q, q.home, { mood: 'wait', left: 0, yaw: q.look }); }
  /** `me` is a pup that it could swallow, or null. */
  update(dt: number, me: P3 | null, tell: (what: Leap, who: Lurker) => void): void {
    for (const q of this.list) {
      q.left -= dt; q.phase += dt * (q.mood === 'leap' ? 9 : q.mood === 'back' ? 3 : 1.1); const m = { x: q.x + Math.sin(q.yaw) * q.length * 0.42, y: q.y, z: q.z + Math.cos(q.yaw) * q.length * 0.42 }, d = me ? Math.hypot(me.x - m.x, me.y - m.y, me.z - m.z) : 1e9, to = me ? Math.atan2(me.x - q.x, me.z - q.z) : q.look; q.jaw = damp(q.jaw, q.mood === 'warn' || q.mood === 'leap' ? 1 : 0.08, 7, dt);
      if (q.mood === 'wait') { q.yaw += clamp(wrapAngle((d < NOTICE * 1.6 ? to : q.look) - q.yaw) * 2, -1.1, 1.1) * dt; if (me && q.left <= 0 && d < NOTICE * mode.sight ** 0.5 && Math.abs(wrapAngle(to - q.yaw)) < 0.5) { q.mood = 'warn'; q.left = WARN * mode.warn; tell('warn', q); } }
      else if (q.mood === 'warn') { q.yaw += clamp(wrapAngle(to - q.yaw) * 3, -1, 1) * dt; if (!me || d > NOTICE * 1.7) { q.mood = 'wait'; q.left = 1; } else if (q.left <= 0) { const e = Math.hypot(me.x - m.x, me.y - m.y, me.z - m.z) || 1, v = 215; q.vx = ((me.x - m.x) / e) * v; q.vy = ((me.y - m.y) / e) * v; q.vz = ((me.z - m.z) / e) * v; q.mood = 'leap'; q.left = LEAP / v; } }
      else if (q.mood === 'leap') { q.x += q.vx * dt; q.y = Math.max(bed(q.x, q.z) + 6, q.y + q.vy * dt); q.z += q.vz * dt; if (me && d < 9 + q.length * 0.08) { q.mood = 'back'; q.left = 7; tell('bite', q); } else if (q.left <= 0) { q.mood = 'back'; q.left = 7; tell('miss', q); } }
      else { const H = q.home, e = Math.hypot(H.x - q.x, H.y - q.y, H.z - q.z), v = Math.min(e, 24 * dt); if (e > 1) { q.x += ((H.x - q.x) / e) * v; q.y += ((H.y - q.y) / e) * v; q.z += ((H.z - q.z) / e) * v; q.yaw += clamp(wrapAngle(Math.atan2(H.x - q.x, H.z - q.z) - q.yaw) * 3, -2, 2) * dt; } else { q.yaw += clamp(wrapAngle(q.look - q.yaw) * 2, -1.3, 1.3) * dt; if (q.left <= 0 && Math.abs(wrapAngle(q.look - q.yaw)) < 0.3) { q.mood = 'wait'; q.left = 0; } } }
    }
  }
}
