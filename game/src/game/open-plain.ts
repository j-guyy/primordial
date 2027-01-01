import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { ashore, bounded, BRIM, channel, cover, FLOW, nearest, PANS, plain, REACH, river, HALF, smells, windward, type Bed, type Spot } from './ischigualasto.ts';
import { locked, mode } from './mode.ts';

/**
 * A whole plain that lives by itself. Rain falls on one part of it at a time. Where it fell a pan fills, shoots come up, insects gather and the herds follow, and the hunters follow them. Then the pan
 * dries, and everybody has to go on. Nobody here waits for the player. Lengths are cm and times are seconds. No graphics here, so that whole lives can be played in tests.
 */
export const DAY = 240, /** When in a day a new life begins: early in the morning. */ DAWN = 0.08;
export const near = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export type Id = 'hyperodapedon' | 'younghyperodapedon' | 'exaeretodon' | 'ischigualastia' | 'saurosuchus' | 'herrerasaurus';
/** What the others know of the player. */
export interface Me extends Spot { y: number; yaw: number; L: number; speed: number; /** Belly to the ground, 0 to 1. */ low: number; /** Behind shrubs. */ hidden: boolean; /** Nobody hunts it just now. */ safe: boolean; /** Inside a herd of giants. */ guarded: boolean }

/** One that walks by itself. */
export class Walker {
  x: number; y = 0; z: number; yaw: number; speed = 0; turn = 0; jaw = 0; nod = 0; look = 0; crouch = 0; shake = 0; down = 0; /** 1 when dead. */ harm = 0; /** Meals left on it once it is dead, and when it lay down. */ meat = 0; dead = 0; /** Away from the plain. */ gone = false; mood: 'graze' | 'walk' | 'flee' | 'face' | 'snap' | 'drink' = 'graze'; timer = 0; /** How long it can still run. */ wind = 1; off: Spot; jink = 0; readonly id: Id; L: number; readonly seed: number; bed: Bed = plain;
  constructor(id: Id, L: number, at: Spot, seed: number) { this.id = id; this.L = L; this.x = at.x; this.z = at.z; this.seed = seed; this.yaw = seed * 9; this.off = { x: 0, z: 0 }; this.timer = seed * 5; }
  get young(): boolean { return this.id === 'younghyperodapedon'; } get alive(): boolean { return this.harm < 1 && !this.gone; }
  /** Turns towards `want` and goes `fast`, in cm a second, without walking into deep water. */
  go(dt: number, want: number, fast: number, rate: number, depth: (x: number, z: number) => number): void {
    const L = this.L, ahead = L * 0.55, deep = (a: number) => depth(this.x + Math.sin(a) * ahead, this.z + Math.cos(a) * ahead) > L * 0.11; if (fast > 1 && deep(want)) for (let i = 1; i < 7; i++) { if (!deep(want + i * 0.45)) { want += i * 0.45; break; } if (!deep(want - i * 0.45)) { want -= i * 0.45; break; } }
    const need = wrapAngle(want - this.yaw); this.turn = damp(this.turn, clamp(need * 2.8, -rate, rate), 7, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, fast * (Math.abs(need) > 1.2 ? 0.35 : 1), 3.5, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; bounded(this); this.y = this.bed(this.x, this.z);
  }
  ease(dt: number): void { this.jaw = Math.max(0, this.jaw - dt * 2.6); this.shake = Math.max(0, this.shake - dt * 1.4); this.look = damp(this.look, 0, 2, dt); this.nod = damp(this.nod, 0, 2, dt); this.crouch = damp(this.crouch, 0, 2, dt); }
}
/** Animals that stay together, and where they are going. */
export interface Group { kind: 'hyperodapedon' | 'exaeretodon' | 'ischigualastia'; all: Walker[]; /** The pan they live at now. */ pan: number; /** Where they want to be. */ goal: Spot; x: number; z: number; mood: 'graze' | 'trek' | 'flee'; thirst: number; timer: number; /** How much they have noticed of the player, 0 to 1. */ wary: number; from: Spot }
export type Told = { who: Hunter; what: 'seen' | 'aims' | 'bite' | 'miss' | 'lost' | 'smells' };
/** A hunter of its own. Everybody in reach is prey, the player as well, and a dead animal is better than a live one. */
export class Hunter {
  mood: 'roam' | 'chase' | 'aim' | 'snap' | 'search' | 'carrion' | 'feed' | 'flee' = 'roam'; timer = 2; /** How long it leaves the player alone. */ off = 12; readonly body: Walker; readonly top: number; readonly lasts: number; way: Spot; aim: Spot = { x: 0, z: 0 }; ran = 0; /** Whom it is after: null for the player. */ prey: Walker | null = null; hunger = 30; private last: Spot = { x: 0, z: 0 }; private hid = 0; private tried = 0; food: Walker | null = null; beat = 0; private pace = 0;
  constructor(body: Walker, top: number, lasts: number, hunger: number) { this.body = body; this.top = top; this.lasts = lasts; this.way = { x: body.x, z: body.z }; this.hunger = hunger; }
  get hunting(): boolean { return this.mood === 'chase' || this.mood === 'aim' || this.mood === 'snap' || this.mood === 'search'; } /** After the player. */ get onMe(): boolean { return this.hunting && !this.prey; }
  /** How far off it makes out the player just now. Small ones are hard to see, and at night it has to come close, but nothing stops a smell. */
  reach(me: Me, P: Plain): number { const eye = clamp(700 + me.L * 6.5, 0, 2700) * (me.speed > me.L ? 1.15 : 0.8) * (1 - 0.55 * me.low) * (1 - 0.6 * P.night), nose = 3000 * smells(this.body, me, P.wind, 3000) * (1 - 0.8 * P.wetness(me)); return Math.max(eye, nose) * mode.sight; }
  senses(me: Me, P: Plain): boolean { const d = near(this.body, me), a = Math.abs(wrapAngle(Math.atan2(me.x - this.body.x, me.z - this.body.z) - this.body.yaw)); return !me.hidden && !me.safe && !me.guarded && d < this.reach(me, P) * (a < 1.5 ? 1 : 0.5); }
  start(prey: Walker | null, me: Me): void { this.prey = prey; this.mood = 'chase'; this.ran = this.hid = this.tried = 0; const q = prey ?? me; this.last = { x: q.x, z: q.z }; }
  update(dt: number, P: Plain, me: Me, runs: number): void {
    const b = this.body, L = b.L, say = (what: Told['what']) => { if (!this.prey) P.told.push({ who: this, what }); }, dist = near(b, me), depth = P.depth; this.timer -= dt; this.off = Math.max(0, this.off - dt); this.hunger = Math.max(0, this.hunger - dt); b.ease(dt); this.pace += (b.speed * dt) / (L * 0.2); this.beat = 0; if (this.pace >= 1) { this.pace -= 1; this.beat = 1; }
    const q: Spot & { L: number; speed: number } = this.prey ?? me, lost = this.prey ? !this.prey.alive : me.hidden || me.safe || me.guarded, d = near(b, q), to = Math.atan2(q.x - b.x, q.z - b.z), off = Math.abs(wrapAngle(to - b.yaw));
    if (this.mood === 'roam') {
      if (near(b, this.way) < L) { if (this.timer < 0) { this.way = P.haunt(this); this.timer = 7; } b.go(dt, b.yaw + 0.4 * Math.sin(this.timer), 0, 1, depth); b.look = 0.7 * Math.sin(this.timer * 0.9); b.nod = -0.3; } else { b.go(dt, Math.atan2(this.way.x - b.x, this.way.z - b.z), L * 0.62, 1.2, depth); this.timer = Math.min(this.timer, 6); b.look = 0.3 * Math.sin(P.clock * 1.1); }
      const food = P.smelled(this); if (this.off <= 0 && this.senses(me, P)) { this.start(null, me); say('seen'); } else if (food) { this.food = food; this.mood = 'carrion'; this.timer = 60; P.told.push({ who: this, what: 'smells' }); } else if (this.hunger <= 0) { const w = P.weakest(b); if (w) this.start(w, me); else this.hunger = 6; }
    } else if (this.mood === 'chase') {
      this.ran += dt; if (lost) this.hid += dt; else { this.hid = Math.max(0, this.hid - 2 * dt); this.last = { x: q.x, z: q.z }; } const aim = this.last, tired = smooth(this.lasts * 0.7, this.lasts * 1.15, this.ran), fast = (this.prey ? this.top : Math.min(this.top, runs * 1.06)) * smooth(0, 0.6, this.ran) * lerp(1, 0.5, tired); b.go(dt, Math.atan2(aim.x - b.x, aim.z - b.z), fast, 2, depth); b.nod = -0.15;
      if (this.hid > 0.5 || this.ran > this.lasts * 1.3 || d > 4200 || depth(q.x, q.z) > L * 0.13) { this.mood = 'search'; this.timer = 2.4; } else if (this.prey ? d < L * 0.42 + q.L * 0.3 : d < L * 0.5 + q.L * 0.35 && off < 0.5) { this.mood = 'aim'; this.timer = this.prey ? 0.3 : this.whole; this.aim = { x: q.x, z: q.z }; say('aims'); }
    } else if (this.mood === 'aim') {
      if (this.timer > locked(0.24, this.whole)) { const y = this.prey ? this.prey.yaw : me.yaw, k = q.speed * 0.42; this.aim = { x: q.x + Math.sin(y) * k, z: q.z + Math.cos(y) * k }; } b.go(dt, Math.atan2(this.aim.x - b.x, this.aim.z - b.z), Math.min(this.top, runs) * 0.55, 3, depth); b.jaw = 1; b.nod = 0.3; if (this.timer <= 0) { this.mood = 'snap'; this.timer = 0.24; }
    } else if (this.mood === 'snap') {
      b.nod = -0.7; b.jaw = this.timer > 0.1 ? 1 : 0; b.go(dt, Math.atan2(this.aim.x - b.x, this.aim.z - b.z), Math.min(this.top, runs) * 1.3, 4, depth); const mx = b.x + Math.sin(b.yaw) * L * 0.44, mz = b.z + Math.cos(b.yaw) * L * 0.44;
      if (this.timer < 0.14 && Math.hypot(q.x - mx, q.z - mz) < L * 0.1 + q.L * 0.3) { if (this.prey) { P.fell(this.prey); this.food = this.prey; this.prey = null; this.mood = 'feed'; this.timer = 26; this.hunger = 110; return; } if (!me.safe) { say('bite'); this.mood = 'search'; this.timer = 2; this.off = 15 * mode.peace; return; } }
      if (this.timer <= -0.05) { say('miss'); this.tried++; b.speed *= 0.2; this.ran += 1.5; this.mood = lost || this.tried > 2 || this.ran > this.lasts ? 'search' : 'chase'; this.timer = 2; }
    } else if (this.mood === 'search') {
      b.go(dt, b.yaw + 0.5 * Math.sin(this.timer * 2), L * 0.05, 1.5, depth); b.look = Math.sin(this.timer * 2.6); b.nod = -0.4; if (this.timer <= 0) { say('lost'); this.prey = null; this.mood = 'roam'; this.timer = 3; this.off = Math.max(this.off, 12 * mode.peace); this.hunger = Math.max(this.hunger, 35); }
    } else if (this.mood === 'carrion' || this.mood === 'feed') {
      const f = this.food; if (!f || f.gone || f.meat <= 0) { this.food = null; this.mood = 'roam'; this.timer = 1; this.hunger = Math.max(this.hunger, 60); return; } const a = near(b, f), rival = P.hunters.find((h) => h !== this && h.food === f && h.mood === 'feed' && h.body.L > L);
      // Whoever stands at the meat is in the way.
      if (!me.safe && this.off <= 0 && dist < L * 0.5 + 430 && near(me, f) < 420 && !me.guarded) { this.start(null, me); this.lasts > 6 && (this.ran = this.lasts * 0.45); say('seen'); return; }
      if (rival) { this.food = null; this.mood = 'roam'; this.hunger = 40; return; } if (a > L * 0.5 + f.L * 0.2) { this.mood = 'carrion'; b.go(dt, Math.atan2(f.x - b.x, f.z - b.z), L * (L > 400 && b.id === 'saurosuchus' ? 1.05 : 1.5), 1.6, depth); b.look = 0.15 * Math.sin(P.clock * 2); } else { if (this.mood === 'carrion') { this.mood = 'feed'; this.timer = 24; } b.go(dt, Math.atan2(f.x - b.x, f.z - b.z), 0, 1.5, depth); b.nod = -0.95; b.jaw = 0.5 + 0.5 * Math.sin(P.clock * 6); f.meat -= dt * 0.22; if (this.timer <= 0) { this.food = null; this.mood = 'roam'; this.hunger = 90; this.off = Math.max(this.off, 20); } }
    } else { b.go(dt, Math.atan2(b.x - me.x, b.z - me.z), this.top * 0.9, 2.4, depth); if (this.timer <= 0) { this.mood = 'roam'; this.off = 45; this.way = P.haunt(this); } }
  }
  get whole(): number { return 0.7 * mode.warn; }
}
export interface Bug extends Spot { y: number; yaw: number; long: number; /** How many leaps it has left, and where it is in one. */ leaps: number; air: number; fx: number; fz: number; tx: number; tz: number; up: number; gone: boolean; seed: number }
export interface Storm extends Spot { mood: 'none' | 'comes' | 'rains' | 'goes'; left: number; /** 0 to 1. */ force: number; pan: number; fx: number; fz: number; /** Seconds since lightning last struck. */ flash: number }
/** How far from its middle it rains. */ export const RAIN = 2600;

const HERDS: [Group['kind'], number, number, number][] = [['hyperodapedon', 6, 2, 0], ['hyperodapedon', 5, 2, 1], ['hyperodapedon', 6, 1, 2], ['hyperodapedon', 5, 2, 4], ['hyperodapedon', 5, 1, 5], ['hyperodapedon', 5, 2, 7], ['exaeretodon', 3, 0, 3], ['exaeretodon', 3, 0, 1], ['exaeretodon', 3, 0, 8], ['ischigualastia', 4, 0, 0], ['ischigualastia', 3, 0, 4], ['ischigualastia', 3, 0, 6]];
const PACE: Record<Group['kind'], [walk: number, run: number, sees: number]> = { hyperodapedon: [1.1, 3.4, 1250], exaeretodon: [0.85, 2.9, 1400], ischigualastia: [0.5, 1.2, 0] };
export class Plain {
  clock = DAY * DAWN; wind = 0; readonly rand: () => number; /** How full each pan is, 0 to 1, and how much has come up around it. */ readonly full: number[] = [0.62, 0.35, 0.1, 0.05, 0.75, 0.08, 0.55, 0.06, 0.5]; readonly green: number[]; readonly groups: Group[]; readonly walkers: Walker[] = []; readonly hunters: Hunter[]; readonly dead: Walker[] = []; readonly bugs: Bug[] = []; readonly storm: Storm = { x: 1e6, z: 1e6, mood: 'none', left: 26, force: 0, pan: 0, fx: 0, fz: 0, flash: 99 }; readonly told: Told[] = []; /** Nobody hunts the player. */ calm = false; /** Herds that have just run from the player, and why. */ alarm: 'seen' | 'smelled' | null = null; private back: Walker[] = [];
  constructor(seed = 230) {
    const r = (this.rand = rng(seed)); this.green = this.full.map((f) => (f > 0.3 ? 1 : 0.15)); let n = 0;
    this.groups = HERDS.map(([kind, grown, young, pan]) => { const p = PANS[pan], a = r() * 6.28, at = { x: p.x + Math.sin(a) * p.r * 1.35, z: p.z + Math.cos(a) * p.r * 1.35 }, g: Group = { kind, all: [], pan, goal: at, ...at, mood: 'graze', thirst: r() * 0.5, timer: 5 + r() * 20, wary: 0, from: at }; for (let i = 0; i < grown + young; i++) { const k = i >= grown, w = new Walker(k ? 'younghyperodapedon' : kind, k ? 68 + r() * 16 : { hyperodapedon: 120 + r() * 22, exaeretodon: 165 + r() * 35, ischigualastia: 265 + r() * 50 }[kind], at, (n++ * 0.381 + 0.1) % 1); const s = { hyperodapedon: 420, exaeretodon: 520, ischigualastia: 620 }[kind], b = r() * 6.28, q = s * Math.sqrt(r()); w.off = { x: Math.sin(b) * q, z: Math.cos(b) * q }; w.x += w.off.x; w.z += w.off.z; w.y = plain(w.x, w.z); g.all.push(w); this.walkers.push(w); } return g; });
    const S = (L: number, pan: number, seed: number) => new Walker('saurosuchus', L, { x: PANS[pan].x + 2300, z: PANS[pan].z + 1800 }, seed); this.hunters = [new Hunter(S(560, 4, 0.2), 640, 9, 20), new Hunter(S(500, 1, 0.6), 610, 9, 70), new Hunter(new Walker('herrerasaurus', 430, { x: -8000, z: 5200 }, 0.4), 940, 5.5, 45)]; for (let i = 0; i < 9; i++) this.bugs.push({ x: 0, y: 0, z: 0, yaw: 0, long: 6, leaps: 0, air: -1, fx: 0, fz: 0, tx: 0, tz: 0, up: 0, gone: true, seed: i * 0.37 });
  }
  /** Where in the day it is, 0 at sunrise; how dark it is, how low the sun, and how hot. */
  get hour(): number { return (this.clock / DAY) % 1; } get night(): number { const t = this.hour; return smooth(0.7, 0.78, t) * smooth(1, 0.94, t); } get dusk(): number { const t = this.hour; return Math.max(smooth(0.58, 0.69, t) * smooth(0.8, 0.73, t), smooth(0.93, 0.98, t), smooth(0.07, 0.01, t)); } get heat(): number { return smooth(0.16, 0.32, this.hour) * smooth(0.6, 0.46, this.hour); } get day(): number { return Math.floor(this.clock / DAY) + 1; }
  /** How high the water of a pan stands. */ stands(n: number): number { return lerp(PANS[n].low + 3, BRIM, this.full[n]); } holds(n: number): boolean { return this.full[n] > 0.12; }
  level(x: number, z: number): number { if (ashore(x, z) < 250) return FLOW; const { n, out } = nearest(x, z); return out < 1.05 && this.holds(n) ? this.stands(n) : -1e6; }
  depth = (x: number, z: number): number => this.level(x, z) - plain(x, z);
  /** How hard it rains here, 0 to 1. */ wetness(p: Spot): number { const s = this.storm; return s.force * smooth(RAIN, RAIN * 0.7, near(p, s)) * (s.mood === 'rains' ? 1 : s.mood === 'goes' ? 0.6 : 0.3); }
  /** How much lives here for the smallest mouths, 0 to 1. */
  lush(x: number, z: number): number { const { n, out } = nearest(x, z); return Math.max(this.green[n] * smooth(2.3, 1.1, out), 0.45 * smooth(330, 120, channel(x, z)), 0.9 * smooth(700, 200, ashore(x, z))); }
  /** The closest place to drink. */
  water(p: Spot): Spot & { n: number } { let best = { x: river(p.z) - HALF + 130, z: p.z, n: -1 }, d = near(p, best); PANS.forEach((q, n) => { if (!this.holds(n)) return; const l = near(p, q) || 1, edge = q.r * Math.sqrt((this.stands(n) - q.low) / (34 - q.low)) * 0.97, e = l - edge; if (e < d) { d = e; best = { x: q.x + ((p.x - q.x) / l) * edge, z: q.z + ((p.z - q.z) / l) * edge, n }; } }); return best; }
  /** Where a hunter waits next: mostly where others have to come and drink. */
  haunt(h: Hunter): Spot { const wet = PANS.map((_, n) => n).filter((n) => this.holds(n) && near(h.body, PANS[n]) > 3000), i = Math.floor(this.rand() * (wet.length + 1)), a = this.rand() * 6.28; if (i >= wet.length) { const z = clamp(h.body.z + (this.rand() - 0.5) * 9000, -14000, 14000); return { x: river(z) - HALF - 700, z }; } const p = PANS[wet[i]]; return { x: p.x + Math.sin(a) * p.r * 1.5, z: p.z + Math.cos(a) * p.r * 1.5 }; }
  /** A dead animal that it can smell from there. */
  smelled(h: Hunter): Walker | null { const far = h.body.id === 'saurosuchus' ? 11000 : 7000; return this.dead.find((w) => !w.gone && w.meat > 0.4 && h.hunger < 85 && this.clock - w.dead > 5 && (near(w, h.body) < 2500 || smells(h.body, w, this.wind, far) > 0.16)) ?? null; }
  weakest(b: Walker): Walker | null { let best: Walker | null = null, s = 4200; for (const w of this.walkers) if (w.alive && w.id !== 'ischigualastia') { const d = near(b, w) * (w.young ? 0.75 : 1); if (d < s) { s = d; best = w; } } return best; }
  fell(w: Walker): void { w.harm = 1; w.meat = w.young ? 3 : w.id === 'exaeretodon' ? 9 : 6; w.dead = this.clock; w.speed = 0; w.mood = 'graze'; this.dead.push(w); }
  /** Puts the player's pan and the time of day back to where a life can begin, but leaves the rest of the plain as it is. */
  fresh(at: number): void { this.full[at] = Math.max(this.full[at], 0.62); this.green[at] = 1; for (const h of this.hunters) { h.off = Math.max(h.off, 14); if (near(h.body, PANS[at]) < 5000) { const p = PANS[(at + 4) % 9]; h.body.x = p.x; h.body.z = p.z + p.r * 1.5; h.way = this.haunt(h); } h.mood = 'roam'; h.prey = h.food = null; } for (const b of this.bugs) b.gone = true; }

  update(dt: number, me: Me, runs: number): void {
    this.clock += dt; this.wind = windward(this.clock); this.told.length = 0; this.alarm = null; this.rain(dt, me); PANS.forEach((_, n) => { this.full[n] = Math.max(0, this.full[n] - (dt / (DAY * 1.15)) * (1.25 - 0.9 * this.night)); this.green[n] = clamp(this.green[n] + (this.holds(n) ? dt / 30 : -dt / 130), 0.08, 1); });
    for (const g of this.groups) this.lead(g, dt, me); const blind = this.calm ? { ...me, safe: true } : me; for (const h of this.hunters) h.update(dt, this, blind, runs); this.part(); this.crawl(dt, me);
    for (let i = this.dead.length - 1; i >= 0; i--) { const w = this.dead[i]; w.down = 1; if ((w.meat <= 0 && near(w, me) > 2600) || this.clock - w.dead > 170) { w.gone = true; this.dead.splice(i, 1); this.back.push(w); } }
    // Another one comes in from the edge of the plain for each that is gone, out of the player's sight.
    if (this.back.length) { const w = this.back[0], g = this.groups.find((q) => q.all.includes(w))!; if (Math.hypot(g.x - me.x, g.z - me.z) > 8000) { this.back.shift(); Object.assign(w, { harm: 0, down: 0, gone: false, meat: 0, mood: 'walk', wind: 1, x: g.x + w.off.x, z: g.z + w.off.z }); w.y = plain(w.x, w.z); } }
  }
  private rain(dt: number, me: Me): void {
    const s = this.storm; s.left -= dt; s.flash += dt; if (s.mood !== 'none' && s.force > 0.5 && this.rand() < dt * 0.16) s.flash = 0;
    if (s.mood === 'none') { if (s.left > 0) return; const dry = PANS.map((p, n) => ({ n, v: this.full[n] + 0.4 * this.rand() + (near(p, me) < 3500 ? 0.35 : 0) + 0.25 * smooth(9000, 26000, near(p, me)) })).sort((a, b) => a.v - b.v)[0]; s.pan = dry.n; const p = PANS[dry.n]; s.fx = p.x - Math.sin(this.wind) * 15000; s.fz = p.z - Math.cos(this.wind) * 15000; s.mood = 'comes'; s.left = 20; s.x = s.fx; s.z = s.fz; return; }
    const p = PANS[s.pan]; if (s.mood === 'comes') { const t = 1 - Math.max(0, s.left) / 20; s.force = smooth(0, 0.5, t); s.x = lerp(s.fx, p.x, t); s.z = lerp(s.fz, p.z, t); if (s.left <= 0) { s.mood = 'rains'; s.left = 26; } } else if (s.mood === 'rains') { s.force = 1; s.x = p.x + 300 * Math.sin(this.clock * 0.3); s.z = p.z + 300 * Math.cos(this.clock * 0.23); this.full[s.pan] = Math.min(1, this.full[s.pan] + dt / 20); if (s.left <= 0) { s.mood = 'goes'; s.left = 16; } } else { s.force = smooth(0, 12, s.left); s.x += Math.sin(this.wind) * 420 * dt; s.z += Math.cos(this.wind) * 420 * dt; if (s.left <= 0) { s.mood = 'none'; s.force = 0; s.left = 34 + 26 * this.rand(); s.x = s.z = 1e6; } }
  }
  /** What a herd does: it grazes round a pan until that is bare or dry, and then follows the rain. */
  private lead(g: Group, dt: number, me: Me): void {
    const alive = g.all.filter((w) => w.alive), [walk, run, sees] = PACE[g.kind]; if (!alive.length) return; g.timer -= dt; g.thirst = Math.min(1, g.thirst + (dt / 130) * (0.6 + this.heat)); g.x = alive.reduce((n, w) => n + w.x, 0) / alive.length; g.z = alive.reduce((n, w) => n + w.z, 0) / alive.length;
    const far = near(g, me), close = alive.reduce((n, w) => Math.min(n, near(w, me)), 1e9); let scare: Spot | null = null;
    if (sees && me.L > 120 && far < 4500) { const eye = sees * (me.L < 250 ? 0.82 : 1) * (1 - 0.5 * me.low) * (1 - 0.45 * this.night) * (me.hidden ? 0.2 : 1) * (me.speed > me.L * 2.2 ? 1.35 : me.speed < me.L * 0.3 ? 0.6 : 1), nose = smells(g, me, this.wind, 2600); const got = smooth(eye, eye * 0.35, close) * 1.5 + nose * 0.9 * (1 - 0.8 * this.wetness(me)); g.wary = clamp(g.wary + dt * (got > 0.06 ? got : -0.16)); if (close < 260) g.wary = 1; if (g.wary >= 1 && g.mood !== 'flee') { scare = me; this.alarm = nose > 0.4 && close > eye * 0.6 ? 'smelled' : 'seen'; } } else g.wary = Math.max(0, g.wary - dt * 0.1);
    for (const h of this.hunters) if (sees && near(h.body, g) < (h.hunting ? 1900 : 900) && h.mood !== 'feed') scare = h.body;
    if (scare && (g.mood !== 'flee' || g.timer < 1)) { if (g.mood !== 'flee') for (const w of alive) { w.wind = w.young ? 0.85 : 1; w.jink = 0.5 + this.rand(); } g.mood = 'flee'; g.timer = 5.5; g.from = { x: scare.x, z: scare.z }; }
    if (g.mood === 'flee') { if (close < 900 && me.L > 120) g.from = { x: me.x, z: me.z }; if (g.timer <= 0) { g.mood = 'graze'; g.wary = 0.25; const p = nearest(g.x, g.z); g.goal = { x: g.x, z: g.z }; g.timer = 7; if (this.holds(p.n)) g.pan = p.n; } }
    else if (g.mood === 'trek') { if (near(g, g.goal) < 500) { g.mood = 'graze'; g.timer = 16 + 12 * this.rand(); } }
    else if (g.timer <= 0) {
      const here = PANS[g.pan]; if (g.thirst > 0.6 && this.holds(g.pan)) { const w = this.water(g); if (near(w, g) < 500) { g.thirst = 0; g.timer = 9; } else { g.goal = { x: w.x, z: w.z }; g.mood = 'trek'; } }
      else if (!this.holds(g.pan) || this.green[g.pan] < 0.35 || this.rand() < 0.12) { let best = g.pan, v = -9; PANS.forEach((p, n) => { const rain = this.storm.pan === n && this.storm.mood !== 'none' ? 0.9 : 0, s = (this.holds(n) ? 0.6 + this.full[n] : 0) + 0.5 * this.green[n] + rain - near(g, p) / 15000 + 0.4 * this.rand(); if (s > v) { v = s; best = n; } }); g.pan = best; const p = PANS[best], a = Math.atan2(g.x - p.x, g.z - p.z) + (this.rand() - 0.5) * 1.5; g.goal = { x: p.x + Math.sin(a) * p.r * 1.15, z: p.z + Math.cos(a) * p.r * 1.15 }; g.mood = 'trek'; }
      else { const a = Math.atan2(g.x - here.x, g.z - here.z) + (this.rand() - 0.5) * 1.6, q = here.r * (1.15 + 0.5 * this.rand()); g.goal = { x: here.x + Math.sin(a) * q, z: here.z + Math.cos(a) * q }; g.mood = 'trek'; } }
    for (const w of alive) this.one(w, g, dt, me, walk, run);
  }
  private one(w: Walker, g: Group, dt: number, me: Me, walk: number, run: number): void {
    w.ease(dt); w.timer -= dt; const d = near(w, me), to = Math.atan2(me.x - w.x, me.z - w.z), off = Math.abs(wrapAngle(to - w.yaw)), D = this.depth;
    if (g.mood === 'flee') {
      w.wind = Math.max(0, w.wind - dt / (w.young ? 2.7 : 4.5)); // a grown one that is caught up with turns round and uses its beak
      if (!w.young && w.id !== 'ischigualastia' && me.L > 120 && !me.safe && d < w.L * 0.75 + me.L * 0.5 && (w.mood === 'face' || w.wind < 0.75)) return this.stand(w, dt, d, to, off, me);
      w.mood = 'flee'; w.jink -= dt; let away = Math.atan2(w.x - g.from.x, w.z - g.from.z) + (w.seed - 0.5) * 0.9; if (w.young && d < me.L * 1.5 && w.jink < 0) { w.jink = 1.1; w.off.x = this.rand() < 0.5 ? 1 : -1; } if (w.young && w.jink > 0.5) away += w.off.x * 1.25; const fast = w.L * run * (w.young ? 1.4 : 1) * lerp(0.36, 1, smooth(0, 0.35, w.wind)); w.go(dt, away, fast, w.young ? 5 : 2.4, D); return; }
    if (w.mood === 'face' || w.mood === 'snap') { if (d < w.L + me.L && !me.safe) return this.stand(w, dt, d, to, off, me); w.mood = 'graze'; } if (w.mood === 'flee') { w.mood = 'graze'; w.off = { x: Math.sin(w.seed * 60) * 380, z: Math.cos(w.seed * 60) * 380 }; }
    const at = { x: g.goal.x + w.off.x, z: g.goal.z + w.off.z }, gap = near(w, at);
    if (g.mood === 'trek' || gap > 900) { if (gap > w.L * 0.8) { w.mood = 'walk'; w.go(dt, Math.atan2(at.x - w.x, at.z - w.z) + 0.15 * Math.sin(this.clock * 0.6 + w.seed * 20), w.L * walk * (0.9 + 0.2 * w.seed) * (gap > 1500 ? 1.15 : 1), 1.3, D); w.nod = -0.1; return; } }
    // Head down for a while, then a few steps on.
    w.mood = 'graze'; if (w.timer < -3) w.timer = 4 + 5 * this.rand(); const wet = D(w.x + Math.sin(w.yaw) * w.L * 0.5, w.z + Math.cos(w.yaw) * w.L * 0.5) > 0; if (g.wary > 0.35 && me.L > 120) { w.nod = 0.35; w.look = clamp(wrapAngle(to - w.yaw), -1, 1) * 0.8; w.go(dt, w.yaw, 0, 1, D); } else if (w.timer > 0) { w.nod = -0.85 + 0.1 * Math.sin(this.clock * 3 + w.seed * 9); w.jaw = wet ? 0.08 : 0.13 + 0.13 * Math.sin(this.clock * 7 + w.seed * 30); w.go(dt, w.yaw, 0, 1, D); } else w.go(dt, gap > 260 ? Math.atan2(at.x - w.x, at.z - w.z) : w.yaw + Math.sin(w.seed * 40 + this.clock * 0.3), w.L * walk * 0.4, 1, D);
  }
  /** A grown plant eater that has turned round: it keeps its face to the player, and bites when that comes too close. */
  private stand(w: Walker, dt: number, d: number, to: number, off: number, me: Me): void {
    if (w.mood !== 'face' && w.mood !== 'snap') { w.mood = 'face'; w.timer = 0.9; } w.nod = 0.1; w.go(dt, to, 0, w.id === 'exaeretodon' ? 1.7 : 1.35, this.depth);
    if (w.mood === 'face') { w.jaw = 0.4; if (w.timer <= 0 && off < 0.6 && d < w.L * 0.5 + me.L * 0.42) { w.mood = 'snap'; w.timer = 0.5; } } else { w.jaw = 1; w.nod = 0.3; if (w.timer <= 0) { w.jaw = 0; w.nod = -0.4; if (off < 0.55 && d < w.L * 0.55 + me.L * 0.45) this.beaked = w; w.mood = 'face'; w.timer = 1.3 * mode.warn; } }
  }
  /** The one whose bite has just met the player. */ beaked: Walker | null = null;
  /** Nobody walks through anybody. */
  private part(): void { const big = [...this.walkers, ...this.hunters.map((h) => h.body)].filter((w) => !w.gone); big.sort((a, b) => a.x - b.x); for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const a = big[i], b = big[j]; if (b.x - a.x > 260) break; if (a.harm >= 1 || b.harm >= 1) continue; const d = near(a, b), room = (a.L + b.L) * 0.2; if (d < room && d > 0.1) { const k = (room - d) / 2 / d, x = (a.x - b.x) * k, z = (a.z - b.z) * k; a.x += x; a.z += z; b.x -= x; b.z -= z; } } }
  /** The first meal of a hatchling sits in the green close by. Returns the way to it. */
  serve(me: Me): number {
    let yaw = me.yaw; for (let n = 0, i = 0; n < 2 && i < 60; i++) { const a = me.yaw + (i % 2 ? 1 : -1) * i * 0.1 + n * 0.25, d = 210 + n * 110, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (this.depth(x, z) > 0 || (i < 40 && this.lush(x, z) < 0.3)) continue; Object.assign(this.bugs[n], { x, z, y: plain(x, z), yaw: a, long: 7, leaps: 1, air: -1, up: 0, gone: false }); if (!n++) yaw = a; }
    return yaw;
  }
  /** Insects, which only matter to the smallest: they live where something green is. */
  private crawl(dt: number, me: Me): void {
    if (me.L > 130) { for (const b of this.bugs) b.gone = true; return; } const r = this.rand;
    for (const b of this.bugs) {
      if (b.gone || near(b, me) > 1700) { b.gone = true; const a = r() * 6.28, d = me.safe && this.clock < DAY * DAWN + 2 ? 260 + 700 * r() : 850 + 600 * r(), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (r() > this.lush(x, z) * 0.035 || this.depth(x, z) > 0) continue; Object.assign(b, { x, z, y: plain(x, z), yaw: r() * 6.28, long: 5 + 3 * r(), leaps: 1 + Math.floor(r() * 2), air: -1, up: 0, gone: false }); continue; }
      if (b.air >= 0) { b.air += dt / 0.55; const t = Math.min(1, b.air); b.x = lerp(b.fx, b.tx, t); b.z = lerp(b.fz, b.tz, t); b.up = 4 * t * (1 - t); b.y = plain(b.x, b.z); if (t >= 1) { b.air = -1; b.up = 0; } continue; }
      if (b.leaps > 0 && near(b, me) < 60 + me.speed * 0.45 * (1 - 0.75 * me.low)) { b.leaps--; const a = Math.atan2(b.x - me.x, b.z - me.z) + (r() - 0.5) * 1.6, d = 130 + 90 * r(); b.fx = b.x; b.fz = b.z; b.tx = b.x + Math.sin(a) * d; b.tz = b.z + Math.cos(a) * d; if (this.depth(b.tx, b.tz) > 0) { b.tx = b.fx; b.tz = b.fz; } b.yaw = a; b.air = 0; } else b.yaw += 0.4 * dt * Math.sin(this.clock * 2 + b.seed * 9);
    }
  }
  /** Shrubs that hide somebody whose back is this high. */ readonly cover = cover; readonly reach = REACH;
}
