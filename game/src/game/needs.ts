import { clamp, noise2 } from '../core/noise.ts';

/** What an animal is busy with. */
export type Doing = 'roam' | 'seek' | 'feed' | 'hunt' | 'eat' | 'rest';
export interface Spot { x: number; z: number }

/**
 * How a kind of animal lives. Which food it takes follows what is known about it, or about its shape; all the numbers are our guess.
 * Times are in seconds, distances in units of the place.
 */
export interface Diet {
  /** From full to starving. */ lasts: number;
  /** From full to empty if it did nothing but feed where the food is as good as it gets. */ fills: number;
  /** How far it looks for a better place to feed. 0 for one that does not feed on what lies or drifts about. */ range: number;
  /** The animals it catches, how far off it sees them, and for how long it stays after one. */ hunts?: string[]; sight?: number; chase?: number;
  /** How long it stays awake, and how long it then rests. */ wakes: number; rests: number;
}
export const EAT = 1.6;

/** Anything that an animal can feed on without catching it. */
export interface Food { cell: number; at(x: number, z: number): number; eat(x: number, z: number, bite: number): number; best(p: Spot, range: number, rand: () => number): Spot }

/**
 * Food that lies on the mud or drifts just over it, in patches. Whatever feeds in a square uses it up, and it takes a while to come back.
 * The patches are the same for everybody in a place, so animals gather where it is good and leave when it is gone.
 */
export class Pasture implements Food {
  /** What is left of somebody's meal. The smell of it draws the small ones in. */ readonly scraps: { x: number; z: number; left: number; r: number }[] = [];
  private eaten = new Map<number, { gone: number; at: number }>(); private now = 0; private sweep = 0; readonly cell: number; private wide: number; private back: number;
  /** `cell` is the size of a square, `wide` how far apart the good patches are, `back` how many seconds an empty square takes to fill again. */
  constructor(cell: number, wide: number, back = 80) { this.cell = cell; this.wide = wide; this.back = back; }
  private key(x: number, z: number): number { return Math.round(x / this.cell + 32768) * 65536 + Math.round(z / this.cell + 32768); }
  private missing(k: number): number { const e = this.eaten.get(k); return e ? Math.max(0, e.gone - (this.now - e.at) / this.back) : 0; }
  update(dt: number): void { this.now += dt; for (const s of this.scraps) s.left -= dt / 50; if (this.scraps[0]?.left <= 0) this.scraps.shift(); if ((this.sweep -= dt) > 0) return; this.sweep = 20; for (const k of this.eaten.keys()) if (this.missing(k) <= 0) this.eaten.delete(k); }
  /** How much food there is at a place when nobody has touched it, 0 to 1. */
  lush(x: number, z: number): number { const v = noise2((x + 9000) / this.wide, (z + 9000) / this.wide, 41); return clamp((v - 0.3) * 2.3); }
  private scrap(x: number, z: number): Pasture['scraps'][number] | undefined { return this.scraps.find((s) => s.left > 0 && Math.hypot(s.x - x, s.z - z) < s.r + this.cell); }
  /** Leaves scraps of a meal behind, spread over `r`. */
  drop(x: number, z: number, r = this.cell): void { this.scraps.push({ x, z, left: 1, r }); if (this.scraps.length > 10) this.scraps.shift(); }
  /** How much there is now. */
  at(x: number, z: number): number { return this.scrap(x, z) ? 1 : Math.max(0, this.lush(x, z) - this.missing(this.key(x, z))); }
  /** Feeds at a place. `bite` is what the mouth could take; returns what it got. */
  eat(x: number, z: number, bite: number): number { const s = this.scrap(x, z); if (s) { s.left -= bite * 0.5; return bite; } const k = this.key(x, z), gone = this.missing(k), got = Math.min(bite, Math.max(0, this.lush(x, z) - gone)); if (got > 0) this.eaten.set(k, { gone: gone + got, at: this.now }); return got; }
  /** A storm or a flood lays down new food everywhere. */
  renew(): void { this.eaten.clear(); }
  /** The best place to feed among a few within reach: scraps if there are any, or else a rich patch. Nearer ones win if they are nearly as good. */
  best(p: Spot, range: number, rand: () => number): Spot { for (const s of this.scraps) if (s.left > 0.15 && Math.hypot(s.x - p.x, s.z - p.z) < range) { const a = rand() * 6.283; return { x: s.x + Math.cos(a) * s.r * 0.7, z: s.z + Math.sin(a) * s.r * 0.7 }; } let to: Spot = { x: p.x, z: p.z }, most = -1; for (let i = 0; i < 8; i++) { const a = rand() * 6.283, r = range * (0.15 + 0.85 * rand()), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, v = this.at(x, z) - (r / range) * 0.3; if (v > most) { most = v; to = { x, z }; } } return to; }
}

/** An animal that can be hunted. */
export interface Quarry { id: string; x: number; y: number; z: number; length: number; /** Caught: whoever caught it says where it is. */ held?: boolean }
/** What a mind can find out about the sea around it. */
export interface World<T extends Quarry> { pasture: Food; /** The closest animal of these kinds that it could catch, if there is one. */ quarry?: (kinds: string[], p: { x: number; y: number; z: number }, reach: number) => T | null; /** Whether that one is still there to be caught. */ there?: (t: T) => boolean }

/**
 * What one animal needs, and what it does about it: it gets hungry, looks for a place to feed or for something to catch, eats until it is full, and
 * rests when it is tired. It says what to do and where, and the body does the rest. No graphics here, so that a whole day can be run in a test.
 */
export class Need<T extends Quarry = Quarry> {
  /** 1 when it has just eaten its fill, 0 when it starves; and the same for sleep. */ full: number; fresh: number;
  doing: Doing = 'roam'; timer: number; goal: Spot | null = null; prey: T | null = null; /** What it has in its mouth, and how much of it is left. */ meal: T | null = null;
  /** Meals caught and hunts lost, and how much it has fed, for tests and for the curious. */ caught = 0; missed = 0; fed = 0; private wait = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.full = 0.25 + rand() * 0.65; this.fresh = 0.3 + rand() * 0.7; this.timer = rand() * 4; }

  /** Another animal takes its place, somewhere else. Returns what it had caught. */
  reset(): T | null { const had = this.meal; this.full = 0.25 + this.rand() * 0.65; this.fresh = 0.3 + this.rand() * 0.7; this.to('roam', this.rand() * 4); this.meal = null; return had; }
  private to(d: Doing, seconds: number): void { this.doing = d; this.timer = seconds; if (d !== 'seek') this.goal = null; if (d !== 'hunt') this.prey = null; }
  /** Something frightens it: it drops everything and has to start again. Returns what it lets go of. */
  startle(): T | null { const had = this.meal; this.meal = null; this.to('roam', 1.5 + this.rand() * 2); return had; }
  /** A hungry animal lets danger come closer before it flees: a share of the usual distance. */
  get nerve(): number { return 0.62 + 0.38 * clamp(this.full * 1.6); }
  get still(): boolean { return this.doing === 'feed' || this.doing === 'rest' || this.doing === 'eat'; }
  /** How much of the catch is still to be seen. */
  get left(): number { return clamp(this.timer / EAT, 0.05, 1); }

  /** Its mouth is at its prey. */
  seize(): void { const t = this.prey; if (!t) return; t.held = true; this.to('eat', EAT); this.meal = t; this.caught++; }
  /** The prey got away. */
  lose(): void { this.missed++; this.wait = 5 + this.rand() * 6; this.to('roam', 1 + this.rand() * 2); }

  /** Returns a catch at the moment it has been eaten up. */
  update(dt: number, p: { x: number; y: number; z: number }, d: Diet, w: World<T>): T | null {
    this.full = Math.max(0, this.full - dt / d.lasts); this.fresh = this.doing === 'rest' ? Math.min(1, this.fresh + dt / d.rests) : Math.max(0, this.fresh - dt / d.wakes); this.timer -= dt; this.wait -= dt;
    if (this.doing === 'eat') { if (this.timer > 0) return null; const t = this.meal; this.meal = null; this.full = Math.min(1, this.full + 0.55); this.to('roam', 1 + this.rand() * 2); return t; }
    if (this.doing === 'hunt') { if (!this.prey || this.prey.held || !(w.there?.(this.prey) ?? true) || this.timer <= 0) this.lose(); else this.goal = this.prey; return null; }
    if (this.doing === 'feed') {
      const got = w.pasture.eat(p.x, p.z, dt / d.fills); this.full = Math.min(1, this.full + got); this.fed += got;
      if (this.full >= 1) this.to('roam', 4 + this.rand() * 8); else if (this.timer <= 0) { if (w.pasture.at(p.x, p.z) < 0.12 || this.rand() < 0.35) this.decide(p, d, w); else this.timer = 2 + this.rand() * 3; } return null;
    }
    if (this.doing === 'seek') { const g = this.goal!; if (Math.hypot(g.x - p.x, g.z - p.z) < Math.max(w.pasture.cell, d.range * 0.05) || this.timer <= 0) this.to('feed', 3 + this.rand() * 5); return null; }
    if (this.timer <= 0) this.decide(p, d, w); return null;
  }
  private decide(p: { x: number; y: number; z: number }, d: Diet, w: World<T>): void {
    const hungry = this.full < 0.72;
    if (this.fresh < 0.12 && this.full > 0.25 && this.doing !== 'rest') { this.to('rest', d.rests * (0.6 + this.rand() * 0.4)); return; }
    if (hungry && d.hunts && w.quarry && this.wait <= 0) { const t = w.quarry(d.hunts, p, (d.sight ?? 10) * (1.3 - 0.5 * this.full)); if (t) { this.to('hunt', d.chase ?? 6); this.prey = t; this.goal = t; return; } }
    if (hungry && d.range > 0) { this.to('seek', 14); this.goal = w.pasture.best(p, d.range * (1.4 - 0.6 * this.full), this.rand); return; }
    this.to('roam', 2 + this.rand() * 5);
  }
}

/** What a hunting animal needs from the sea it lives in. */
export interface Web<T extends Quarry = Quarry> extends World<T> { /** The prey has seen it coming. */ frighten(t: T, from: Spot): void; /** Draws what is being eaten. */ hold(t: T, at: { x: number; y: number; z: number }, share: number, yaw: number): void; take(t: T): void }
interface Body { x: number; y: number; z: number; yaw: number; pitch?: number; length: number }
/** One moment of a hunt or a meal, for a body that swims or crawls by itself. Returns the way to the prey while it is after one. */
export function pursue<T extends Quarry>(dt: number, n: Need<T>, me: Body, web: Web<T>, rand: () => number = Math.random): { x: number; y: number; z: number; d: number } | null {
  if (n.doing === 'eat') { const t = n.meal; if (!t || !t.held) { n.meal = null; return null; } const r = me.length * 0.5 + t.length * 0.2 * n.left; web.hold(t, { x: me.x + Math.sin(me.yaw) * r, y: me.y + Math.sin(me.pitch ?? 0) * r, z: me.z + Math.cos(me.yaw) * r }, n.left, me.yaw + 1.3); return null; }
  const t = n.doing === 'hunt' ? n.prey : null; if (!t || t.held) return null; const x = t.x - me.x, y = t.y - me.y, z = t.z - me.z, d = Math.hypot(x, y, z);
  if (d < me.length * 0.5 + t.length * 0.45) { n.seize(); return null; }
  if (d < me.length * 2 + t.length * 1.5 && rand() < dt * 2.2) web.frighten(t, me); return { x, y, z, d };
}
