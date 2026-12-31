import { clamp, damp, fbm, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The mudflat beside the lagoon as rules, with nothing drawn: where its pools and its creek lie, how a small scorpion dries out, how the seed shrimps
 * graze, and how the last walk goes. Lengths are cm, times seconds. Mudcracks in the rock show that places like this fell dry. Where the pools lay, and
 * that Proscorpius walked between them, is made up.
 */
export interface Spot { x: number; z: number }
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
export interface Puddle extends Spot { r: number; /** How far its bottom lies below the flat. */ deep: number }
export const PUDDLES: Puddle[] = [{ x: -92, z: 716, r: 27, deep: 4.6 }, { x: 24, z: 712, r: 25, deep: 4.3 }, { x: 74, z: 752, r: 23, deep: 4.0 }, { x: -108, z: 782, r: 23, deep: 3.9 }, { x: 30, z: 806, r: 25, deep: 4.4 }, { x: 134, z: 732, r: 26, deep: 5.0 }, { x: 166, z: 800, r: 25, deep: 4.2 }];
/** The last pool to hold water, with green stalks all round it. */
export const LAST: Puddle = { x: 246, z: 798, r: 32, deep: 7.5 };
/** The middle of the creek at this height of the map, and how much creek there still is. */
export const creek = (z: number): number => -34 + 22 * Math.sin((z - 640) / 31), creekly = (z: number): number => smooth(842, 800, z);
/** How high the flat lies above the usual water. */
export function flat(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000; let h = 1.7 + (fbm(X / 60, Z / 60, 2, 41) - 0.5) * 1.5 + (fbm(X / 9, Z / 9, 2, 43) - 0.5) * 0.5 + (fbm(X / 2.2, Z / 2.2, 2, 47) - 0.5) * 0.1;
  for (const p of [...PUDDLES, LAST]) { const d = Math.hypot(x - p.x, z - p.z) * (1 + 0.16 * Math.sin(Math.atan2(x - p.x, z - p.z) * 3 + p.x)); if (d < p.r * 1.3) h += -p.deep * smooth(p.r, p.r * 0.35, d) + 0.35 * smooth(p.r * 1.3, p.r * 1.05, d) * smooth(p.r * 0.85, p.r * 1.05, d); }
  const c = creekly(z); if (c > 0) h -= 8.2 * c * smooth(19, 4, Math.abs(x - creek(z))); return h;
}

export const PROSCORPIUS_STAGES: Stage[] = [{ name: 'Tiny', length: 1.3, food: 5 }, { name: 'Half grown', length: 2.2, food: 6 }, { name: 'Nearly grown', length: 3.2, food: 3 }, { name: 'Full grown', length: 4, food: 1 }, { name: 'In your last skin', length: 4.1, food: 0 }];

/** How wet the animal is. In the air it dries, in the sun faster, and when it has been quite dry for too long it is over. */
export class Moist {
  wet = 1; /** Seconds that it has been quite dry. */ parched = 0; /** How long it can go on quite dry. */ static readonly LASTS = 5; /** How long a wet skin lasts in full sun. */ static readonly SUN = 17; static readonly SHADE = 60;
  begin(): void { this.wet = 1; this.parched = 0; }
  /** `sun` is 0 at night and 1 at noon. `damp` is how much moisture it gets here: 1 in the water, less from damp mud. True at the moment when it has been dry for too long. */
  update(dt: number, sun: number, damp_: number, hard = 1): boolean {
    if (damp_ > 0) this.wet = Math.min(1, this.wet + (dt * damp_) / 1.1); else this.wet = Math.max(0, this.wet - (dt * mode.air * hard) / (Moist.SHADE + (Moist.SUN - Moist.SHADE) * clamp(sun)));
    const was = this.parched; this.parched = this.wet > 0.02 ? 0 : this.parched + dt; return was < Moist.LASTS && this.parched >= Moist.LASTS;
  }
}

/** A seed shrimp: two valves like a bean. It grazes in the water, shuts itself in as soon as it is touched, and gapes when it lies in the dry for a while. */
export interface Pod extends Spot { yaw: number; length: number; /** How far its valves stand open, 0 to 1. */ open: number; gone: number; held: boolean; /** Seconds that it has lain in the dry. */ dry: number; /** How high it is lifted. */ up: number; pool: number; goal: number; t: number; speed: number }
/** How deep the water is at a place, from the rules of the bed. */
export type Depth = (x: number, z: number) => number;
export class Pods {
  readonly list: Pod[] = []; private rand: () => number; /** Seconds in the dry until one gapes. */ gapes = 2.6;
  constructor(rand: () => number = rng(77)) { this.rand = rand; }
  /** So many in each of these pools; pool -1 is the creek. */
  fill(pools: number[], each: number, long: [number, number]): void { this.list.length = 0; for (const pool of pools) for (let i = 0; i < each; i++) { const o: Pod = { x: 0, z: 0, yaw: this.rand() * 6.283, length: long[0] + this.rand() * (long[1] - long[0]), open: 1, gone: 0, held: false, dry: 0, up: 0, pool, goal: 0, t: this.rand() * 3, speed: 0 }; this.put(o); this.list.push(o); } }
  private put(o: Pod): void { if (o.pool < 0) { o.z = 655 + this.rand() * 140; o.x = creek(o.z) + (this.rand() - 0.5) * 9; } else { const p = PUDDLES[o.pool], a = this.rand() * 6.283, d = p.r * 0.62 * Math.sqrt(this.rand()); o.x = p.x + Math.sin(a) * d; o.z = p.z + Math.cos(a) * d; } o.goal = o.yaw; }
  /** `me` frightens those it runs at. */
  update(dt: number, depth: Depth, me: Spot & { length: number; speed: number }): void {
    for (const o of this.list) {
      if (o.gone > 0) { if ((o.gone -= dt) <= 0) { this.put(o); if (depth(o.x, o.z) < 0.5) o.gone = 6; else { o.gone = 0; o.open = 1; } } continue; }
      const wet = depth(o.x, o.z) > 0.12 && o.up < 0.3, close = far(o, me) < me.length * 1.1 && me.speed > 1; o.dry = wet ? 0 : o.dry + dt; o.open = damp(o.open, o.held ? smooth(this.gapes - 0.5, this.gapes, o.dry) : wet && !close ? 1 : 0, o.held ? 7 : 10, dt); if (o.held) continue; o.up = Math.max(0, o.up - 9 * dt);
      o.t -= dt; if (o.t < 0) { o.t = 1.5 + this.rand() * 3; o.goal = o.yaw + (this.rand() - 0.5) * 2.4; const p = o.pool < 0 ? { x: creek(o.z), z: o.z, r: 7 } : PUDDLES[o.pool]; if (far(o, p) > p.r * 0.5) o.goal = Math.atan2(p.x - o.x, p.z - o.z) + (this.rand() - 0.5) * 0.8; }
      o.yaw += clamp(wrapAngle(o.goal - o.yaw), -2 * dt, 2 * dt); o.speed = damp(o.speed, wet && o.open > 0.5 ? o.length * 1.6 : 0, 4, dt); o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt;
    }
  }
  /** The nearest one that claws here could close on. */ near(p: Spot, reach: number): Pod | null { let best: Pod | null = null, d = reach; for (const o of this.list) if (o.gone <= 0 && !o.held && far(o, p) < d) { d = far(o, p); best = o; } return best; }
}

/** A young sea scorpion that hunts in the creek and the pools. It has to stay where its back is under water. */
export class Lurk {
  x = 0; z = 0; yaw = 0; readonly length: number; speed = 0; mood: 'roam' | 'hunt' | 'rear' | 'lunge' | 'wait' = 'roam'; t = 0; /** Seconds for which it leaves the player alone. */ off = 9; /** How often the player has got away onto the mud in this hunt. */ private lost = 0; private goal: Spot = { x: 0, z: 0 }; readonly pool: number; private rand: () => number; turn = 0; private struck = false;
  constructor(pool: number, length: number, rand: () => number = Math.random) { this.pool = pool; this.length = length; this.rand = rand; const p = this.spot(); this.x = p.x; this.z = p.z; this.aim(); }
  /** What it needs to swim in. */ static readonly NEEDS = 1.3;
  private spot(): Spot { if (this.pool < 0) { const z = 650 + this.rand() * 140; return { x: creek(z), z }; } const p = PUDDLES[this.pool] ?? LAST, a = this.rand() * 6.283, d = p.r * 0.5 * this.rand(); return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; }
  private aim(): void { this.goal = this.spot(); }
  /** `me.depth` is how deep the player stands. Out of the water it is safe. */
  update(dt: number, depth: Depth, me: Spot & { length: number; depth: number; open: boolean }): 'seen' | 'rears' | 'lunges' | 'bite' | 'miss' | 'foiled' | 'left' | null {
    this.t += dt; this.off -= dt; const d = far(this, me), wet = me.depth > 0.3, to = (m: Lurk['mood']) => { this.mood = m; this.t = 0; }; let news: ReturnType<Lurk['update']> = null, want = 0, at: Spot = this.goal;
    switch (this.mood) {
      case 'roam': want = 6; if (far(this, this.goal) < 5 || this.t > 9) { this.aim(); this.t = 0; } if (me.open && wet && this.off <= 0 && d < 44 * mode.sight && this.reaches(depth, me)) { to('hunt'); news = 'seen'; } break;
      case 'hunt': want = 14.5; at = me; if (!me.open) { to('roam'); break; } if (!wet || !this.reaches(depth, me)) { to('wait'); news = 'foiled'; break; } if (d < this.length * 0.95) { to('rear'); news = 'rears'; } break;
      case 'rear': want = -2; at = me; if (this.t > 0.6 * mode.warn) { to('lunge'); this.struck = false; news = 'lunges'; } break;
      case 'lunge': want = 34; if (!this.struck && me.open && me.depth > 0.05 && d < this.length * 0.34 + me.length * 0.4) { this.struck = true; this.off = 14 * mode.peace; to('roam'); return 'bite'; } if (this.t > 0.42) { if (!wet) { to('wait'); news = 'foiled'; } else { to('hunt'); this.speed = 2; news = 'miss'; } } break;
      case 'wait': want = d > this.length * 0.8 ? 9 : 0; at = me; if (this.lost < 1 && me.open && wet && this.t > 0.8 && this.reaches(depth, me)) { this.lost++; to('hunt'); break; } if (this.t > (this.lost ? 0.9 : 2.6)) { this.lost = 0; this.off = 22 * mode.peace; to('roam'); this.aim(); return 'left'; } break;
    }
    const need = this.mood === 'lunge' ? 0 : wrapAngle(Math.atan2(at.x - this.x, at.z - this.z) - this.yaw); this.turn = damp(this.turn, clamp(need * 3.4, -3, 3), 9, dt); this.yaw += this.turn * dt; this.speed = damp(this.speed, want * (Math.abs(need) > 1.2 ? 0.35 : 1), this.mood === 'lunge' ? 16 : 5, dt);
    // It turns along the shore where the water gets too thin for it.
    for (const by of [0, 0.7, -0.7, 1.4, -1.4]) { const a = this.yaw + by, x = this.x + Math.sin(a) * this.speed * dt, z = this.z + Math.cos(a) * this.speed * dt, front = depth(x + Math.sin(this.yaw) * this.length * 0.25, z + Math.cos(this.yaw) * this.length * 0.25); if (front > Lurk.NEEDS || front > depth(this.x + Math.sin(this.yaw) * this.length * 0.25, this.z + Math.cos(this.yaw) * this.length * 0.25)) { this.x = x; this.z = z; break; } } return news;
  }
  /** Whether water leads all the way to the player. */ private reaches(depth: Depth, me: Spot): boolean { for (let k = 1; k < 8; k++) if (depth(this.x + ((me.x - this.x) * k) / 8, this.z + ((me.z - this.z) * k) / 8) < 0.5) return false; return true; }
}

/** A shrimp that has been left behind in a pool, longer than the scorpion. It can only be had by stinging it again and again, and it lashes out with its tail. */
export interface Beached extends Spot { yaw: number; length: number; flop: number; gone: number; /** How many stings it has taken. */ stung: number; t: number; mood: 'lies' | 'trembles' | 'lashes' | 'still'; pool: number }
export const STINGS = 3;
export class Shoal {
  readonly list: Beached[] = []; private rand: () => number; constructor(rand: () => number = rng(9)) { this.rand = rand; }
  fill(pools: number[]): void { this.list.length = 0; for (const pool of pools) { const p = PUDDLES[pool], a = this.rand() * 6.283; this.list.push({ x: p.x + Math.sin(a) * p.r * 0.2, z: p.z + Math.cos(a) * p.r * 0.2, yaw: this.rand() * 6.283, length: 6 + this.rand() * 1.2, flop: 0, gone: 0, stung: 0, t: this.rand() * 2, mood: 'lies', pool }); } }
  /** Lies, trembles as a warning, then lashes about and jumps. Each sting makes the rests longer. */
  update(dt: number, me: Spot & { length: number }): { what: 'trembles' | 'lash' | 'hit'; who: Beached } | null {
    let news: ReturnType<Shoal['update']> = null; for (const o of this.list) {
      if (o.gone > 0 || o.mood === 'still') { o.flop = damp(o.flop, 0, 5, dt); continue; } o.t += dt; const near = far(o, me) < o.length * 0.62 + me.length * 0.5;
      if (o.mood === 'lies') { o.flop = damp(o.flop, 0.04, 6, dt); if (o.t > (near ? 1.7 : 3.4) + o.stung * 0.8) { o.mood = 'trembles'; o.t = 0; if (near) news = { what: 'trembles', who: o }; } }
      else if (o.mood === 'trembles') { o.flop = 0.16 + 0.12 * Math.sin(o.t * 42); if (o.t > (0.75 + o.stung * 0.1) * mode.warn) { o.mood = 'lashes'; o.t = 0; news = near ? { what: 'hit', who: o } : { what: 'lash', who: o }; } }
      else { o.flop = Math.abs(Math.sin(o.t * 13)); const p = PUDDLES[o.pool]; const a = Math.atan2(p.x - o.x, p.z - o.z); o.yaw += (3.4 - o.stung) * dt * (o.pool % 2 ? 1 : -1); o.x += Math.sin(a + Math.sin(o.t * 5)) * 7 * dt; o.z += Math.cos(a + Math.sin(o.t * 5)) * 7 * dt; if (o.t > 0.9 - o.stung * 0.15) { o.mood = 'lies'; o.t = 0; } }
    } return news;
  }
  near(p: Spot, reach: number): Beached | null { let best: Beached | null = null, d = reach; for (const o of this.list) { if (o.gone > 0) continue; const s = Math.sin(o.yaw), c = Math.cos(o.yaw), along = clamp((p.x - o.x) * s + (p.z - o.z) * c, -o.length * 0.4, o.length * 0.4), k = Math.hypot(p.x - o.x - s * along, p.z - o.z - c * along); if (k < d) { d = k; best = o; } } return best; }
  /** It takes one more sting. True when it lies still for good. */ sting(o: Beached): boolean { o.stung++; if (o.stung >= STINGS) { o.mood = 'still'; return true; } o.mood = 'lashes'; o.t = 0.35; return false; }
}

/** A plate of mud that has curled up as it dried. Under it the mud is still damp, for a while. */
export interface Curl extends Spot { yaw: number; r: number; /** What is left of the damp, 0 to 1. */ damp: number }
/** The last walk: at dawn, over the whole flat, to the one pool that is left. */
export const TREK = { from: { x: -140, z: 756 }, to: LAST };
export const CURLS: readonly [number, number][] = [[-72, 746], [-2, 772], [6, 726], [48, 784], [70, 722], [104, 772], [112, 812], [146, 762], [186, 744], [196, 806], [-86, 796]];
export class Trek {
  t = 0; readonly curls: Curl[]; readonly kin: { x: number; z: number; yaw: number; length: number; next: number; rest: number; path: Spot[]; speed: number; home: boolean }[] = []; /** How long the sun takes to climb. */ static readonly RISES = 45; /** Walking in the open dries it this many times faster than resting on the mud. */ static readonly HARD = 4.2;
  constructor(rand: () => number = rng(31)) { this.curls = CURLS.map(([x, z]) => ({ x, z, yaw: rand() * 6.283, r: 5.2 + rand() * 1.2, damp: 1 })); for (let i = 0; i < 6; i++) { const north = i % 2, path = (north ? [0, 1, 3, 5, 9] : [0, 2, 4, 7, 8]).map((k) => this.curls[k]).map((c) => ({ x: c.x + (rand() - 0.5) * 7, z: c.z + (rand() - 0.5) * 7 })), a = rand() * 6.283; path.push({ x: LAST.x + Math.sin(a) * 13, z: LAST.z + Math.cos(a) * 13 }); this.kin.push({ x: TREK.from.x + 10 + rand() * 16, z: TREK.from.z - 14 + rand() * 28, yaw: 1.6, length: 3 + rand() * 0.9, next: 0, rest: i * 1.3, path, speed: 0, home: false }); } }
  /** How hot the sun is by now. */ get sun(): number { return 0.12 + 0.88 * smooth(0, Trek.RISES, this.t); }
  update(dt: number): void { this.t += dt; for (const k of this.kin) { if (k.home) { k.speed = damp(k.speed, 0, 5, dt); continue; } if ((k.rest -= dt) > 0) { k.speed = damp(k.speed, 0, 6, dt); continue; } const g = k.path[k.next], want = Math.atan2(g.x - k.x, g.z - k.z); k.yaw += clamp(wrapAngle(want - k.yaw), -3 * dt, 3 * dt); k.speed = damp(k.speed, 12.5, 4, dt); k.x += Math.sin(k.yaw) * k.speed * dt; k.z += Math.cos(k.yaw) * k.speed * dt; if (far(k, g) < 3) { k.next++; k.rest = 1.6 + (k.next % 3); if (k.next >= k.path.length) k.home = true; } } }
  /** The plate that a place lies under. */ under(p: Spot): Curl | null { return this.curls.find((c) => far(c, p) < c.r * 0.85) ?? null; }
}
