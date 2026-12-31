import { swing } from '../core/motion.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { basin, beside, inland, POOLS, screened, type Fellow, type Herd, type Husk, type Lagoon, type Spot } from './lagoon.ts';
import type { Stage } from './life.ts';

/**
 * A life as Acutiramus as rules, with nothing drawn: how its claws strike, and how what it hunts tries to stay alive. Lengths are cm, times seconds. The
 * grown length is known from Passage Gulf. How it hunted, how small it was at first, and every other number is our guess.
 */
export const ACUTIRAMUS_STAGES: Stage[] = [{ name: 'Young', length: 24, food: 5 }, { name: 'Half grown', length: 48, food: 4 }, { name: 'Nearly grown', length: 85, food: 5 }, { name: 'Full grown', length: 120, food: 4 }, { name: 'In your last skin', length: 125, food: 0 }];
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The claws: they open, shoot forward along one line, and then need a moment before they can do it again. */
export class Strike {
  phase: 'folded' | 'open' | 'lunge' | 'spent' = 'folded'; t = 0; private hit = false;
  /** Seconds of opening, of shooting forward, and of folding them again after a miss. */ static readonly OPEN = 0.24; static readonly LUNGE = 0.3; static readonly SPENT = 1.15;
  press(): boolean { if (this.phase !== 'folded') return false; this.phase = 'open'; this.t = 0; this.hit = false; return true; }
  stop(): void { this.phase = 'folded'; this.t = 0; }
  /** They have closed on something. */
  close(): void { this.hit = true; this.phase = 'spent'; this.t = Strike.SPENT * 0.55; }
  get busy(): boolean { return this.phase === 'open' || this.phase === 'lunge'; }
  /** How fast it shoots forward, in lengths a second. */ get speed(): number { return this.phase === 'lunge' ? 4.1 * (1 - 0.45 * (this.t / Strike.LUNGE)) : 0; }
  update(dt: number): 'lunges' | 'miss' | null {
    this.t += dt; if (this.phase === 'open' && this.t >= Strike.OPEN) { this.phase = 'lunge'; this.t = 0; return 'lunges'; }
    if (this.phase === 'lunge' && this.t >= Strike.LUNGE) { this.phase = 'spent'; this.t = 0; return this.hit ? null : 'miss'; }
    if (this.phase === 'spent' && this.t >= Strike.SPENT) this.stop(); return null;
  }
  /** Where they close. */
  static claws(p: Spot & { yaw: number }, length: number): Spot { const l = length * 0.52; return { x: p.x + Math.sin(p.yaw) * l, z: p.z + Math.cos(p.yaw) * l }; }
}

/** What those it hunts can notice of it. */
export interface Stalker extends Spot { length: number; /** How fast it goes, as a share of how fast it could without rowing hard. */ stir: number; /** Whether it is rowing hard, which everybody feels. */ loud: boolean }
/** One of a group of Ceratiocaris at the mud. */
export interface Grazer extends Spot { yaw: number; length: number; group: number; speed: number; turn: number; ox: number; oz: number; /** How far its head is down in the mud. */ nod: number; gone: number; held: boolean; up?: number; seed: number }
export interface Group extends Spot { mood: 'feed' | 'wary' | 'look' | 'flee'; t: number; long: number; gx: number; gz: number }
/** Groups that feed with their heads down and look up now and then, all together. Whoever creeps while they feed and holds still while they look gets close. */
export class Grazers {
  readonly list: Grazer[] = []; readonly groups: Group[] = []; private L: Lagoon; private rand: () => number;
  /** How far they see something that moves, and feel something that rows. */ static readonly SIGHT = 125; static readonly FEEL = 105; /** Seconds between lifting their heads and seeing anything. */ static readonly LIFT = 0.55;
  constructor(L: Lagoon, count = 4, each = 3, rand: () => number = Math.random) { this.L = L; this.rand = rand; for (let g = 0; g < count; g++) { this.groups.push({ x: 0, z: 0, mood: 'feed', t: 0, long: 2, gx: 0, gz: 0 }); for (let i = 0; i < each; i++) this.list.push({ x: 0, z: 0, yaw: rand() * 6.283, length: lerp(6.5, 9, rand()), group: g, speed: 0, turn: 0, ox: Math.cos(i * 2.1 + g) * 8, oz: Math.sin(i * 2.1 + g) * 8, nod: 1, gone: 0, held: false, seed: rand() * 9 }); } }
  private open(p: Spot): boolean { return inland(p.x, p.z) < -230 && basin(p.x, p.z) < 0.5 && Math.hypot(p.x, p.z) < 760 && beside(this.L, p)[0] > 16 && POOLS.every((o) => far(o, p) > o.r); }
  /** A clear place this far from somebody. */
  private spot(me: Spot, near: number, wide: number): Spot { let p = { x: me.x, z: me.z + near }; for (let k = 0; k < 40; k++) { const a = this.rand() * 6.283, r = lerp(near, wide, this.rand()); p = { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r }; if (this.open(p) && this.groups.every((g) => Math.hypot(g.gx - p.x, g.gz - p.z) > 75)) return p; } return p; }
  gather(me: Spot, yaw: number): void { this.groups.forEach((g, i) => { g.gx = g.gz = 1e6; const a = yaw - (i ? 0 : 0.24), p = i ? this.spot(me, 150, 330) : { x: me.x + Math.sin(a) * 135, z: me.z + Math.cos(a) * 135 }; Object.assign(g, { x: p.x, z: p.z, gx: p.x, gz: p.z, mood: 'feed', t: 0, long: 2.4 + i * 0.4 }); }); for (const o of this.list) { const g = this.groups[o.group]; Object.assign(o, { x: g.x + o.ox, z: g.z + o.oz, speed: 0, turn: 0, gone: 0, held: false, nod: 1 }); } }
  startle(g: Group, from: Spot): void { if (g.mood === 'flee') return; g.mood = 'flee'; g.t = 0; let best = -1e9; for (let k = 0; k < 10; k++) { const a = Math.atan2(g.x - from.x, g.z - from.z) + (this.rand() - 0.5) * 1.9, r = 120 + this.rand() * 60, p = { x: g.x + Math.sin(a) * r, z: g.z + Math.cos(a) * r }, s = (this.open(p) ? 500 : 0) + far(p, from); if (s > best) { best = s; g.gx = p.x; g.gz = p.z; } } }
  update(dt: number, me: Stalker, hidden: boolean): { what: 'wary' | 'spotted' | 'startled'; group: Group } | null {
    let news: { what: 'wary' | 'spotted' | 'startled'; group: Group } | null = null;
    for (const g of this.groups) {
      g.t += dt; const d = far(g, me); if (me.loud && d < Grazers.FEEL && g.mood !== 'flee') { this.startle(g, me); news = { what: 'startled', group: g }; continue; }
      if (g.mood === 'feed' && g.t > g.long) { g.mood = 'wary'; g.t = 0; if (d < 170) news ??= { what: 'wary', group: g }; }
      else if (g.mood === 'wary' && g.t > Grazers.LIFT) { g.mood = 'look'; g.t = 0; g.long = 0.9 + this.rand() * 0.7; }
      else if (g.mood === 'look') { if (!hidden && d < Grazers.SIGHT && me.stir > 0.34 && !screened(this.L, g, me, me.length * 0.2)) { this.startle(g, me); news = { what: 'spotted', group: g }; } else if (g.t > g.long) { g.mood = 'feed'; g.t = 0; g.long = 2 + this.rand() * 1.6; } }
      else if (g.mood === 'flee') { if (Math.hypot(g.gx - g.x, g.gz - g.z) < 8 || g.t > 5) { g.mood = 'feed'; g.t = 0; g.long = 2.6; } }
      if (d > 430) { const p = this.spot(me, 330, 400), q = this.spot(me, 130, 240); Object.assign(g, { x: p.x, z: p.z, gx: q.x, gz: q.z, mood: 'flee', t: 0 }); for (const o of this.list) if (this.groups[o.group] === g) Object.assign(o, { x: p.x + o.ox, z: p.z + o.oz, gone: 0, held: false }); }
      const x = g.gx - g.x, z = g.gz - g.z, l = Math.hypot(x, z), v = g.mood === 'flee' ? Math.min(74, l * 2) : 0; if (l > 0.1) { g.x += (x / l) * v * dt; g.z += (z / l) * v * dt; }
    }
    for (const o of this.list) {
      if (o.held) continue; const g = this.groups[o.group]; if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0) { if (far(g, me) < 150) o.gone = 1; else Object.assign(o, { x: g.x + o.ox, z: g.z + o.oz }); } continue; }
      const drift = g.mood === 'feed' ? 3 : 0, tx = g.x + o.ox + drift * Math.sin(g.t * 0.7 + o.seed), tz = g.z + o.oz + drift * Math.cos(g.t * 0.6 + o.seed), x = tx - o.x, z = tz - o.z, d = Math.hypot(x, z), on = d > 3 ? Math.atan2(x, z) : o.yaw, watch = g.mood === 'look' || g.mood === 'wary' ? Math.atan2(me.x - o.x, me.z - o.z) : on;
      // Heads up, they turn round towards whatever may be there.
      const want = g.mood === 'flee' ? on : g.mood === 'feed' ? on : watch; o.turn = swing(o.turn, wrapAngle(want - o.yaw), g.mood === 'flee' ? 7 : 2.2, g.mood === 'flee' ? 50 : 9, dt); o.yaw += o.turn * dt; o.speed = damp(o.speed, g.mood === 'flee' ? Math.min(96, 30 + d * 3) * Math.max(0.2, Math.cos(on - o.yaw)) : g.mood === 'feed' && d > 3 ? 4 : 0, g.mood === 'flee' ? 7 : 4, dt); o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; o.nod = damp(o.nod, g.mood === 'feed' ? 1 : 0, 7, dt);
    } return news;
  }
  near(p: Spot, reach: number): Grazer | null { let best: Grazer | null = null, d = reach; for (const o of this.list) { const k = far(o, p); if (o.gone <= 0 && !o.held && k < d) { d = k; best = o; } } return best; }
}

/** The crowd at dusk: one after another turns pale and sheds. Quiet, it lets something big glide in. Rowing nearby makes it nervous, and then all of them bolt. */
export class Moulters {
  /** How nervous the crowd is, 0 to 1. */ nerves = 0; private next = 1; private rand: () => number; /** Seconds between two that shed, and how long one stays soft. */ every = 4.2; /** Which of them sheds next: those near this place, if there is one. */ near: Spot | null = null;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  begin(): void { this.nerves = 0; this.next = 0.4; }
  /** Whether claws can hold one. */ static soft(f: Fellow): boolean { return !f.gone && f.soft > 0.12; }
  update(dt: number, herd: Herd, me: Stalker): 'bolted' | null {
    let close = 1e9; for (const f of herd.list) if (!f.gone) close = Math.min(close, far(f, me)); const near = clamp(1 - (close - me.length * 0.5) / 95); this.nerves = clamp(this.nerves + dt * (me.loud ? 1.25 * near : -0.13));
    if ((this.next -= dt) < 0) { this.next = this.every * (0.8 + this.rand() * 0.4); const list = herd.list.filter((f) => !f.gone && f.soft <= 0 && f.shed <= 0 && f.mood !== 'flee' && far(f, me) > me.length * 0.8 + 25), at = this.near; if (at) list.sort((a, b) => far(a, at) - far(b, at)); const f = list[Math.floor(this.rand() * Math.min(list.length, at ? 5 : 99))]; if (f) { f.shed = 2.8; f.mood = 'still'; f.gx = f.x; f.gz = f.z; } }
    if (this.nerves >= 1) { this.nerves = 0.25; herd.scatter(me, 260, 2.4); return 'bolted'; } return null;
  }
}

/** A young, soft Eurypterus that creeps from one empty skin to another when it thinks that nobody is there. */
export interface Youngster extends Spot { /** In somebody's claws. */ held?: boolean; up?: number; soft?: number; yaw: number; length: number; at: Husk; to: Husk | null; hops: number; /** Out in the open now. */ out: boolean; wait: number; gone: boolean; speed: number }
/** The night: something is under some of the skins, and only what moves can be made out. Hold still, and they come out and change places. Then remember where they went. */
export class Hideout {
  readonly list: Youngster[] = []; round = 0; /** Seconds that it has been still. */ still = 0; private rand: () => number; private skins: Husk[] = []; /** Whether they have finished changing places since they were last disturbed. */ settled = false; last: Husk[] = [];
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  /** How many hide, and how often each changes places, by how many have been caught. */ static plan(caught: number): { count: number; hops: number; pace: number } { return { count: [1, 1, 2, 2, 3][Math.min(4, caught)], hops: [1, 2, 1, 2, 2][Math.min(4, caught)], pace: [30, 36, 34, 40, 42][Math.min(4, caught)] }; }
  stop(): void { this.list.length = 0; this.skins = []; }
  /** Those that hide are somewhere around here. */
  begin(husks: Husk[], me: Spot, caught: number): void { const near = husks.filter((h) => far(h, me) > 40 && inland(h.x, h.z) < -210).sort((a, b) => far(a, me) - far(b, me)).slice(0, 9); this.skins = near; const plan = Hideout.plan(caught); this.round = caught; this.settled = false; this.still = 0; this.list.length = 0; const free = [...near].sort(() => this.rand() - 0.5); for (let i = 0; i < plan.count && free.length > 3; i++) { const h = free.pop()!; this.list.push({ x: h.x, z: h.z, yaw: this.rand() * 6.283, length: 6.5 + this.rand() * 2, at: h, to: null, hops: plan.hops, out: false, wait: 0.3 + i * 0.5, gone: false, speed: 0 }); } }
  /** Everybody it could look under. */ get field(): readonly Husk[] { return this.skins; }
  /** Where the middle of them is. */ get middle(): Spot { const n = Math.max(1, this.skins.length); return { x: this.skins.reduce((s, h) => s + h.x, 0) / n, z: this.skins.reduce((s, h) => s + h.z, 0) / n }; }
  update(dt: number, me: Stalker): 'stirs' | 'settled' | null {
    const quiet = me.stir < 0.13 && !me.loud; this.still = quiet ? this.still + dt : 0; let news: 'stirs' | 'settled' | null = null; const pace = Hideout.plan(this.round).pace;
    for (const y of this.list) {
      if (y.gone) continue; if (!y.out) { y.x = y.at.x; y.z = y.at.z; if (y.hops > 0 && this.still > 0.7 && far(y, me) < 330 && (y.wait -= dt) < 0) { const taken = new Set(this.list.flatMap((o) => (o.gone ? [] : [o.at, o.to]))), open = this.skins.filter((h) => !taken.has(h) && far(h, y) > 26 && far(h, me) > me.length * 0.45).sort((a, b) => far(a, y) - far(b, y)).slice(0, 4); y.to = open[Math.floor(this.rand() * open.length)] ?? null; if (y.to) { y.out = true; y.yaw = Math.atan2(y.to.x - y.x, y.to.z - y.z); news = 'stirs'; } y.hops--; } continue; }
      // Caught in the open by a movement, it does not stop but runs the faster.
      const to = y.to!, d = far(to, y), want = Math.atan2(to.x - y.x, to.z - y.z) + 0.5 * Math.sin(d * 0.11) * clamp(d / 30); y.yaw += wrapAngle(want - y.yaw) * Math.min(1, 9 * dt); y.speed = damp(y.speed, pace * (quiet ? 1 : 1.7), 8, dt); y.x += Math.sin(y.yaw) * y.speed * dt; y.z += Math.cos(y.yaw) * y.speed * dt; if (d < 3.5) { y.out = false; y.at = to; y.to = null; y.speed = 0; y.wait = 0.35 + this.rand() * 0.5; }
    }
    const left = this.list.filter((y) => !y.gone), done = left.length > 0 && left.every((y) => !y.out && y.hops <= 0); if (done && !this.settled) { this.settled = true; return 'settled'; } return news;
  }
  /** It looks under this skin. Whoever is there is caught; if nobody is, all the others change places. */
  lift(h: Husk): Youngster | null { const y = this.list.find((o) => !o.gone && !o.out && o.at === h); if (y) { y.gone = true; return y; } this.settled = false; for (const o of this.list) if (!o.gone) { o.hops = Math.max(o.hops, 1); o.wait = 0.2 + this.rand() * 0.4; } return null; }
  /** Whoever runs right into its claws. */ snap(p: Spot, reach: number): Youngster | null { const y = this.list.find((o) => !o.gone && o.out && far(o, p) < reach); if (y) y.gone = true; return y ?? null; }
  /** They come out once more, for somebody who has lost track. */ again(): void { for (const o of this.list) if (!o.gone) { o.hops = 1; o.wait = this.rand() * 0.6; } this.settled = false; }
  get left(): number { return this.list.filter((y) => !y.gone).length; }
}

/** The last night: the water runs off the shelf, and something this big must not be up there when it is gone. */
export class Ebb {
  phase: 'high' | 'falling' | 'low' | 'rising' = 'high'; t = 0; /** How far it has sunk, 0 to 1. */ low = 0; /** Seconds that it has been lying on the mud. */ stuck = 0;
  static readonly LONG = 76; /** How far it sinks, in cm. */ static readonly DEPTH = 80; /** How long it can lie on the mud before it is over. */ static readonly LASTS = 9;
  begin(): void { this.phase = 'high'; this.t = this.low = this.stuck = 0; }
  update(dt: number, up: boolean, out: boolean): 'falls' | 'low' | 'rises' | 'high' | null {
    this.t += dt; if (this.phase === 'high') { this.low = 0; if (up) { this.phase = 'falling'; this.t = 0; return 'falls'; } return null; }
    if (this.phase === 'falling') { this.low = clamp(this.t / Ebb.LONG) ** 0.85; if (this.low >= 1) { this.phase = 'low'; this.t = 0; return 'low'; } if (out && this.low > 0.62) { this.phase = 'rising'; this.t = 0; return 'rises'; } return null; }
    if (this.phase === 'low') { if (out && this.t > 1) { this.phase = 'rising'; this.t = 0; return 'rises'; } return null; }
    this.low = Math.max(0, this.low - dt / 9); if (this.low <= 0) { this.phase = 'high'; this.t = 0; return 'high'; } return null;
  }
  /** How much water it needs to swim. */ static need(length: number): number { return length * 0.21; }
  /** Lies on the mud, or swims again. True at the moment when it has lain there for too long. */
  ground(dt: number, depth: number, length: number): boolean { const was = this.stuck; this.stuck = depth < Ebb.need(length) ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); return was < Ebb.LASTS && this.stuck >= Ebb.LASTS; }
}
