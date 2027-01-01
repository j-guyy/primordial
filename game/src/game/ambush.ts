import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import { bed, type Den } from './tide.ts';

/**
 * The life of an Onychodus as rules, with nothing drawn: jaws that need a moment to open, fish that swim past a hole and learn to avoid it, a fight for the best hole, and a meal that is nearly too big.
 * One fossil died with an armoured fish about half its length inside its head, facing the same way as its eater. That it lay in wait in holes, and that it choked, are ideas of one scientist. The rest is our guess.
 */
type P3 = { x: number; y: number; z: number };
export const ONY_FULL = 60;
export const ONY_STAGES: Stage[] = [{ name: 'Young', length: 16, food: 6 }, { name: 'Half grown', length: 32, food: 9 }, { name: 'Nearly grown', length: 46, food: 10 }, { name: 'Grown', length: 60, food: 9 }, { name: 'One last great meal', length: 60, food: 1 }, { name: 'Fed', length: 60, food: 0 }];
export const DENNED = 2, GULPER = 3, GREAT = 4;

/** Jaws that open slowly and shut at once. The tusks at the tip of the lower jaw only stand up when the mouth is wide open. */
export class Gape {
  open = 0; /** How long they have stood wide open. */ held = 0; static readonly takes = 0.85;
  get set(): boolean { return this.open > 0.92; }
  /** Returns how far they were open at the moment the player lets go, or null. */
  update(dt: number, down: boolean): number | null { if (down) { this.open = clamp(this.open + dt / Gape.takes); this.held = this.set ? this.held + dt : 0; return null; } const was = this.open; this.open = 0; this.held = 0; return was > 0.08 ? was : null; }
}

/** What swims past at each size: how long it is, how many meals are in it, and how it swims. */
export interface Fare { id: string; long: [number, number]; worth: number; many: number; pace: number; way: 'shoal' | 'dart' | 'cruise' }
export const FARE: Fare[][] = [
  [{ id: 'moythomasia', long: [4.2, 5.6], worth: 1, many: 12, pace: 11, way: 'shoal' }],
  [{ id: 'moythomasia', long: [8.5, 11], worth: 1, many: 9, pace: 16, way: 'shoal' }, { id: 'montecaris', long: [12, 16], worth: 2, many: 4, pace: 15, way: 'dart' }],
  [{ id: 'montecaris', long: [13, 18], worth: 1, many: 4, pace: 18, way: 'dart' }, { id: 'gogonasus', long: [18, 22], worth: 2, many: 5, pace: 19, way: 'cruise' }],
  [{ id: 'compagopiscis', long: [22, 25], worth: 3, many: 3, pace: 21, way: 'cruise' }, { id: 'incisoscutum', long: [23, 26], worth: 3, many: 4, pace: 18, way: 'cruise' }],
  [{ id: 'incisoscutum', long: [31, 31], worth: 1, many: 2, pace: 15, way: 'cruise' }], [],
];
export interface Passer extends P3 { fare: Fare; length: number; yaw: number; speed: number; to: number; way: number; side: number; high: number; seed: number; left: number; /** Seconds it stops to pick at the rock, and seconds it is afraid. */ stop: number; fear: number; phase: number; state: 'here' | 'gone' | 'held' }
export interface Waiter extends P3 { length: number; /** The hole it sits in, or -1. */ hole: number; jaw: number; held: number }
/** How long fish keep away from a hole out of which somebody has struck. */
export const STIR = 24, /** How long open jaws go unseen. */ SHY = 2.6;
/**
 * The fish that swim along the wall from hole to hole. They do not mind a snout in a hole. They flee from a big fish out in the open, and from jaws that stand open for too long, and they give a wide berth to a hole somebody has just struck from.
 */
export class Traffic {
  readonly list: Passer[] = []; readonly stir: number[]; readonly holes: Den[]; /** The hole that fish come back to soonest. */ best = -1; /** More after every miss, so that a run of bad luck ends: fish take longer to notice open jaws. */ calm = 1; private rand: () => number; private call = 1;
  constructor(holes: Den[], rand: () => number = Math.random) { this.holes = holes; this.rand = rand; this.stir = holes.map(() => 0); }
  /** Where a fish passes in front of a hole. */
  front(h: number, off: number): P3 { const d = this.holes[h], x = d.x + Math.sin(d.yaw) * off, z = d.z + Math.cos(d.yaw) * off; return { x, y: Math.max(d.y + 4 + off * 0.06, bed(x, z) + 5), z }; }
  private next(p: P3, way: number, level: number): number { let best = -1, d = 1e9; this.holes.forEach((h, i) => { const k = (h.x - p.x) * way; if (k < 18 || level > h.y - 10) return; const e = k + Math.abs(h.y - p.y) * 0.6; if (e < d) { d = e; best = i; } }); return best; }
  private put(o: Passer, me: P3, level: number, far: number, close = false): void {
    for (let k = 0; k < 12; k++) { const side = this.rand() < 0.5 ? -1 : 1, x = me.x + side * far * (close ? 0.25 + this.rand() * 0.6 : 0.75 + this.rand() * 0.25), to = this.next({ x, y: me.y, z: me.z }, -side, level); if (to < 0) continue; const f = this.front(to, 50), L = o.length; Object.assign(o, { x, z: f.z, y: Math.max(f.y, bed(x, f.z) + L * 0.4 + 3), to, way: -side, yaw: -side * Math.PI / 2, state: 'here', speed: o.fare.pace, fear: 0, stop: 0 }); return; } o.state = 'gone'; o.left = 2;
  }
  gather(fare: Fare[], me: P3, level: number, far: number): void { this.list.length = 0; this.stir.fill(0); for (const f of fare) for (let i = 0; i < f.many; i++) { const o: Passer = { fare: f, x: 0, y: -9999, z: 0, length: lerp(...f.long, this.rand()), yaw: 0, speed: 0, to: 0, way: 1, side: this.rand() * 2 - 1, high: this.rand() * 2 - 1, seed: this.rand() * 9, left: 0, stop: 0, fear: 0, phase: this.rand() * 9, state: 'gone' }; this.put(o, me, level, far, true); this.list.push(o); } }
  /** Someone has struck from this hole, or been seen there. */
  rouse(h: number): void { if (h >= 0) this.stir[h] = h === this.best ? STIR * 0.3 : STIR; }
  /** After a miss the fish come back sooner than after a catch. */
  settle(share: number): void { this.stir.forEach((s, i) => { if (s > STIR * share) this.stir[i] = STIR * share; }); }
  quiet(h: number): boolean { return this.stir[h] <= 0; }
  update(dt: number, t: number, me: Waiter, level: number, far: number): 'shy' | null {
    let told: 'shy' | null = null; const L = me.length, hid = me.hole >= 0; for (let i = 0; i < this.stir.length; i++) this.stir[i] = Math.max(0, this.stir[i] - dt);
    // Nobody has to wait long in a good place: before long somebody turns that way.
    if (hid && this.quiet(me.hole) && (this.call -= dt) <= 0) { this.call = 1.8 + this.rand() * 1.8; if (!this.list.some((o) => o.state === 'here' && o.to === me.hole && o.fear <= 0 && Math.hypot(o.x - me.x, o.z - me.z) > L)) { let best: Passer | null = null, d = far; for (const o of this.list) if (o.state === 'here' && o.fear <= 0) { const k = Math.hypot(o.x - me.x, o.z - me.z); if (k > L * 1.6 && k < d) { d = k; best = o; } } if (best) { best.to = me.hole; best.way = Math.sign(this.holes[me.hole].x - best.x) || 1; best.stop = 0; } } }
    for (const o of this.list) {
      if (o.state === 'held') continue; if (o.state === 'gone') { if ((o.left -= dt) <= 0) this.put(o, me, level, far); continue; }
      const dx = o.x - me.x, dy = o.y - me.y, dz = o.z - me.z, d = Math.hypot(dx, dy, dz); if (Math.abs(dx) > far * 1.15 || level > o.y + 40) { o.state = 'gone'; o.left = 1 + this.rand() * 2; continue; }
      o.fear = Math.max(0, o.fear - dt); if (o.fear <= 0) { if (!hid && d < L * 1.5 + 16) o.fear = 1.8; else if (hid && me.jaw > 0.3 && me.held > SHY * mode.warn * this.calm && d < L * 2.4 + 20) { o.fear = 2.2; told = 'shy'; } }
      const shoal = o.fare.way === 'shoal', off = this.stir[o.to] > 0 ? L * 2.4 + 20 : L * 0.72 + 4, f = this.front(o.to, off + o.side * (shoal ? 5 + L * 0.1 : L * 0.1)), ex = f.x + (shoal ? o.seed * 3 - 13 : 0) - o.x, ey = f.y + o.high * 3 - o.y, ez = f.z - o.z, e = Math.hypot(ex, ez); let want = Math.atan2(ex, ez), pace = o.fare.pace * (1 + 0.15 * Math.sin(t + o.seed)), climb = clamp(ey * 1.1, -pace, pace);
      if (o.fear > 0) { want = Math.atan2(dx, dz); pace = 52 + L * 0.6; climb = 8; o.stop = 0; }
      else if (o.stop > 0) { o.stop -= dt; pace = 2.5; climb = clamp(ey, -5, 5); want = o.yaw + 0.8 * Math.sin(t * 0.8 + o.seed) * dt; }
      else if (o.fare.way === 'dart') pace *= Math.sin(t * 2.1 + o.seed * 3) > 0.1 ? 1.9 : 0.25;
      if (o.fear <= 0 && o.stop <= 0 && e < 7) { const to = this.next(o, o.way, level); if (this.stir[o.to] <= 0 && this.rand() < 0.75) o.stop = 0.7 + this.rand() * 1.5; if (to < 0) { o.way = -o.way; const b = this.next(o, o.way, level); if (b < 0) { o.state = 'gone'; o.left = 4; continue; } o.to = b; } else o.to = to; }
      if (level > this.holes[o.to].y - 10) { const to = this.next(o, o.way, level); if (to >= 0) o.to = to; else o.way = -o.way; }
      o.yaw += clamp(wrapAngle(want - o.yaw) * 5, -4.5, 4.5) * dt; o.speed = damp(o.speed, pace, o.fear > 0 ? 7 : 3, dt); o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; o.y = Math.max(bed(o.x, o.z) + o.length * 0.22 + 2, level + 5, o.y + climb * dt); o.phase += dt * (2 + o.speed * 0.28);
    } return told;
  }
  /** Whoever swims closest to straight ahead of a mouth, within its reach. */
  ahead(m: P3, yaw: number, reach: number, wide = 0.75): Passer | null { let best: Passer | null = null, s = 1e9; for (const o of this.list) { if (o.state !== 'here') continue; const dx = o.x - m.x, dy = o.y - m.y, dz = o.z - m.z, d = Math.hypot(dx, dy, dz), a = Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)); if (d > reach + o.length * 0.3 || (a > wide && d > o.length * 0.6)) continue; const k = d + a * reach * 0.6; if (k < s) { s = k; best = o; } } return best; }
  near(m: P3, reach: number): Passer | null { let best: Passer | null = null, d = 1e9; for (const o of this.list) { if (o.state !== 'here') continue; const k = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) - o.length * 0.3; if (k < reach && k < d) { d = k; best = o; } } return best; }
  take(o: Passer): void { o.state = 'gone'; o.left = 5 + this.rand() * 4; o.y = -9999; }
  free(o: Passer): void { o.state = 'here'; o.fear = 3; }
}

/** A strike: one straight thrust out of the hole. */
export class Strike {
  left = 0; yaw = 0; pitch = 0; wide = 0; static readonly lasts = 0.3; get on(): boolean { return this.left > 0; }
  begin(yaw: number, pitch: number, wide: number): void { this.left = Strike.lasts; this.yaw = yaw; this.pitch = pitch; this.wide = wide; }
  /** How far it has gone this step, as a share of its reach. */
  update(dt: number): number { if (this.left <= 0) return 0; const e = (l: number) => 1 - (l / Strike.lasts) ** 2, was = e(this.left); this.left = Math.max(0, this.left - dt); return e(this.left) - was; }
}

export type Bout = 'shut' | 'warn' | 'open' | 'snap' | 'gone';
/**
 * Another Onychodus sits in the best hole. It opens its jaws and snaps, again and again. Whoever strikes while its mouth is shut hurts it, and whoever comes at open jaws is bitten. After three blows it leaves.
 */
export class Duel {
  state: Bout = 'shut'; left = 1.6; blows = 3; jaw = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get over(): boolean { return this.state === 'gone'; }
  /** `close` is whether the player is within its reach. */
  update(dt: number, here: boolean, close: boolean): 'warn' | 'bitten' | 'snapped' | null {
    if (this.over) return null; const want = this.state === 'open' ? 1 : this.state === 'warn' ? 0.4 : this.state === 'snap' ? 0.1 : 0.05; this.jaw = damp(this.jaw, want, this.state === 'snap' ? 25 : 8, dt); if (!here) { this.state = 'shut'; this.left = 1.4; return null; }
    if ((this.left -= dt) > 0) return null;
    switch (this.state) { case 'shut': this.state = 'warn'; this.left = 0.55 * mode.warn; return 'warn'; case 'warn': this.state = 'open'; this.left = 1 + this.rand() * 0.9; return null; case 'open': this.state = 'snap'; this.left = 0.35; return close ? 'bitten' : 'snapped'; default: this.state = 'shut'; this.left = 1.5 + this.rand() * 0.8; return null; }
  }
  strike(): 'hit' | 'won' | 'bitten' { if (this.state === 'open' || this.state === 'warn') { this.state = 'snap'; this.left = 0.5; return 'bitten'; } if (--this.blows <= 0) { this.state = 'gone'; return 'won'; } this.state = 'shut'; this.left = 1.1; return 'hit'; }
}

/** How long all gulps take together for an ordinary fish and for the great one. */
export const GULPS = 4, GREAT_GULPS = 13;
/**
 * Swallowing something whole. Gulping shuts off the water to the gills, so breath runs out; it comes back between gulps. While the fish kicks, a gulp loses ground and costs twice the breath. Its struggle can be smelled.
 */
export class Swallow {
  done = 0; breath = 1; mood: 'limp' | 'kick' = 'limp'; left = 1.5; /** 0 to 1: how far the smell has spread. */ scent = 0; /** A shiver just before it kicks. */ shiver = 0; readonly need: number; readonly great: boolean; private rand: () => number;
  constructor(great: boolean, rand: () => number = Math.random) { this.great = great; this.need = great ? GREAT_GULPS : GULPS; this.rand = rand; }
  update(dt: number, gulp: boolean): 'kick' | 'limp' | 'choke' | 'down' | 'smelled' | null {
    this.left -= dt; const kick = this.mood === 'kick', was = this.scent; this.shiver = !kick && this.left < 0.45 * mode.warn ? 1 : 0;
    if (gulp) { this.done = clamp(this.done + (kick ? -dt * 0.16 : dt / this.need)); this.breath -= dt / (kick ? 1.5 : 3); } else this.breath += dt / 1.9; this.breath = Math.min(1, this.breath); this.scent = Math.min(1, this.scent + dt * (this.great ? 1 / 30 : 1 / 60) * (kick && gulp ? 3 : 1));
    if (this.done >= 1) return 'down'; if (this.breath <= 0) return 'choke'; if (was < 1 && this.scent >= 1) return 'smelled';
    if (this.left <= 0) { if (kick) { this.mood = 'limp'; this.left = (this.great ? 1.7 : 1.5) + this.rand() * 1.1 + this.done * 0.8; return 'limp'; } this.mood = 'kick'; this.left = 0.8 + this.rand() * 0.7; return 'kick'; } return null;
  }
}
