import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { ARM_END, armAt, armZ, brink, Flood, FULL, HOLLOWS, ICHTHYOSTEGA_STAGES, LOW, plain, type Bed, type Hands } from './flood.ts';
import { Life, type Stage } from './life.ts';
import { lenient, mode } from './mode.ts';
import { Lurker, School, Swimmer, WEED, type Mate } from './shallows.ts';

/**
 * The rules of a life as Acanthostega, which never leaves the water. The hatchling holds on to stems and picks shrimps out of the current. The young one feeds with
 * its school and must breathe when the others do. The half-grown one climbs a river in flood from root to root. The last one lays a ring of mud around the place
 * where its school comes up for air. Lengths are cm, times are seconds. No graphics here.
 */
export const ACANTHOSTEGA_STAGES: Stage[] = [{ name: 'Hatchling', length: 8, food: 9 }, { name: 'Young', length: 25, food: 12 }, { name: 'Half grown', length: 45, food: 6 }, { name: 'Nearly grown', length: 55, food: 0 }];

/** What the player asks for: `hold` while the key for hands and tail is held. */
export interface Asks { x: number; z: number; hold: boolean; snap: boolean; rise: boolean; dash: boolean }
export const REST: Asks = { x: 0, z: 0, hold: false, snap: false, rise: false, dash: false };
export type Word = 'gripped' | 'slipped' | 'caught' | 'nothing' | 'grown' | 'spotted' | 'opens' | 'lost' | 'dodged' | 'hurt' | 'bitten' | 'moved' | 'thin' | 'gasp' | 'breath' | 'choked' | 'rises' | 'sinks' | 'surge' | 'lull' | 'swept' | 'log' | 'struck' | 'crushed' | 'reached' | 'call' | 'up' | 'safe' | 'taken' | 'ringed' | 'alone' | 'cut' | 'won';

/** A stem that a small hand can hold: where it stands and how tall it is. */
export interface Stem { x: number; z: number; tall: number; patch: number }
export const STEMS: Stem[] = WEED.flatMap((w, p) => [0, 1, 2].map((i) => { const a = i * 2.1 + p, d = w.r * (0.25 + 0.2 * i); return { x: w.x + Math.sin(a) * d, z: w.z + Math.cos(a) * d, tall: 30 + ((p * 5 + i * 7) % 8), patch: p }; }));
/** A shrimp in the current. */
export interface Drifter { x: number; y: number; z: number; yaw: number; length: number; gone: number; seed: number; /** Its place in the cloud. */ dx: number; dy: number; dz: number; fear: number }
/** A mass of roots and drowned wood in the river, to hold on to. */
export interface Roots { x: number; z: number; /** A fish that shelters behind it. */ fish: { x: number; y: number; z: number; yaw: number; length: number; gone: boolean; side: number; beat: number } }
export const ROOTS: Omit<Roots, 'fish'>[] = [560, 395, 225, 50, -130, -315].map((z, i) => ({ x: brink(z) + 128 + (i % 2 ? 42 : -4), z }));
export const ROOT_WIDE = 26;
/** A log that comes down with a surge. */
export interface Log { x: number; y: number; z: number; yaw: number; length: number; live: boolean; told: boolean; hit: boolean; roll: number }
/** Mud that hangs in the water. */
export interface Veil { x: number; z: number; age: number; r: number }
/** Seconds that mud hangs in the water, and how far the ring lies from the place where the school comes up. */ export const HANG = 15, RING = 62, SPOKES = 8, NEED = 6;
/** How many breaths the school must get in the last pool. */ export const BREATHS = 5;
/** Seconds of air in one breath. */ export const AIR = 34;
const POOL = HOLLOWS[3], LEVELS = [3, 0.5, -2, -4.5, -7];

export class Acanthostega {
  readonly life: Life; readonly world: Flood; readonly me: Swimmer; readonly news: Word[] = []; calm = false; readonly bed: Bed; clock = 0; private rand: () => number; hidden = false; private aims = 0;
  // The hatchling.
  grip: Stem | null = null; /** Where it hangs on: how high up the stem and on which side. */ high = 8; round = 0; shrimps: Drifter[] = []; /** The patch that the shrimps drift past now. */ patch = 5; private cloud = { x: 0, y: 0, z: 0, side: 0, had: 0 }; private clouds = 0; flow = 15; private tired = 0;
  // The young one.
  air = 1; private under = 0; gasping = false; /** Others at the surface close by. */ company = 0;
  // The half-grown one.
  roots: Roots[] = []; at = 0; hold: Roots | null = null; strength = 1; /** 0 in a lull and 1 at the height of a surge. */ surge = 0; phase: 'lull' | 'warn' | 'surge' = 'lull'; timer = 5; readonly log: Log = { x: 0, y: 0, z: 0, yaw: 0, length: 210, live: false, told: false, hit: false, roll: 0 }; private surges = 0; mates: Mate[] = [];
  // The last pool.
  veils: Veil[] = []; school: School | null = null; readonly great: Lurker; place = { x: 0, z: 0 }; breaths = 0; stage: 'rest' | 'call' | 'up' = 'rest'; left = 0; spokes: boolean[] = []; private stirred = 0; stirring = false; private struck = false; private ringed = false;

  constructor(life: Life, bed: Bed = plain, seed = 365) {
    this.life = life; this.bed = bed; this.world = new Flood(new Life(null, ICHTHYOSTEGA_STAGES), bed, seed); this.me = new Swimmer(bed); this.rand = rng(seed); this.great = new Lurker(bed, 118, (t) => { const a = t * 6.283; return { x: POOL.x + Math.sin(a) * POOL.r * 0.42, z: POOL.z + Math.cos(a) * POOL.r * 0.42 }; });
  }
  get level(): number { return this.world.level; }
  private get S(): number { return this.life.stage; }

  private begun = -1; /** Free again after the last pool: the river is high, and it can go where it likes. */ free = false;
  begin(): void {
    this.begun = this.S;
    const { life, me, world: W } = this, S = this.S; life.restart(); W.welcome(S === 2 || (S === 3 && this.free) ? FULL : S === 3 ? LEVELS[Math.min(4, this.breaths)] : LOW); this.news.length = 0; this.aims = 0; this.grip = null; this.hold = null; this.strength = this.air = 1; this.gasping = false; this.under = 0; this.veils = []; this.shrimps = []; this.mates = []; this.log.live = false; this.hidden = false; this.stirring = false; const k = W.arm.lurker; k.path = this.usual; k.sight = 5; k.place(1); k.off = (S === 3 && this.free ? 3 : 14) * mode.peace;
    if (S === 0) { this.patch = 5; const s = STEMS[this.patch * 3]; me.put(s.x + 14, s.z + 6, -1.4, 8, LOW); me.pace = 2.1; this.clouds = 0; this.stream(75); W.arm.bits.length = 0; }
    if (S === 1) { const A = W.arm.school; me.put(A.x + 40, A.z, -1.5, 25, LOW); me.pace = 1.35; A.next = 15; A.up = false; k.path = (t) => { const a = t * 6.283; return { x: A.x + Math.sin(a) * 190, z: armZ(clamp(A.x, ARM_END, 470)) + Math.cos(a) * 95 }; }; k.sight = 6; k.off = 8; W.arm.fry.wary = [1.2, 0.35]; }
    if (S === 2) { this.at = clamp(Math.floor(life.food), 0, ROOTS.length - 1); const from = this.at ? ROOTS[this.at - 1] : { x: brink(720) + 90, z: 715 }; me.put(from.x - 44, from.z + 30, Math.PI, 45, FULL); me.pace = 1.5; this.phase = 'lull'; this.timer = 5; this.surge = 0; this.surges = 0; this.roots = ROOTS.map((r, i) => ({ ...r, fish: { x: r.x, y: 0, z: r.z, yaw: Math.PI, length: 15, gone: i < this.at, side: i % 2 ? 1 : -1, beat: i } })); this.mates = Array.from({ length: 4 }, (_, i) => ({ x: from.x - 20 + i * 24, y: 0, z: from.z + 60 + i * 26, yaw: Math.PI, turn: 0, speed: 0, length: 38 + i * 3, seed: i * 1.7, air: 1, rise: 0, climb: 0 })); W.goal = FULL; }
    if (S === 3 && this.free) { me.put(brink(470) + 90, 470, Math.PI, 55, FULL); me.pace = 1.45; W.goal = FULL; this.stage = 'rest'; this.school = null; } else if (S === 3) { me.put(POOL.x + 40, POOL.z + 60, -2, 55, W.level); me.pace = 1.25; W.den = 5; W.kin.put(HOLLOWS[5].x, HOLLOWS[5].z, 0, 88); W.prey = W.prey.filter((p) => p.pool !== 3); this.pool(); }
  }
  private readonly usual = (t: number): { x: number; z: number } => { const x = lerp(ARM_END + 70, brink(1000) + 40, t); return { x, z: armZ(x) }; };
  private pool(): void { const s = this.school = new School(this.bed, 6, 48, () => this.spot(), 31); s.next = s.every = 1e9; s.stay = 5; s.still = true; this.great.place(0.6); this.great.off = 9; this.great.sight = 2.8; this.great.length = 118; this.stage = 'rest'; this.left = 5; this.spokes = Array(SPOKES).fill(false); this.pick(); s.x = this.place.x; s.z = this.place.z; }
  private spot(): { x: number; z: number } { for (let i = 0; i < 40; i++) { const a = this.rand() * 6.283, d = (0.18 + 0.32 * this.rand()) * POOL.r, x = POOL.x + Math.sin(a) * d, z = POOL.z + Math.cos(a) * d; if (this.level - this.bed(x, z) > 20) return { x, z }; } return { x: POOL.x, z: POOL.z }; }
  /** Where the school will come up next: some way from the last place. */
  private pick(): void { let best = this.spot(), far = 0; for (let i = 0; i < 6; i++) { const p = this.spot(), d = Math.hypot(p.x - this.place.x, p.z - this.place.z); if (d > far) { far = d; best = p; } } this.place = best; }

  update(dt: number, q: Asks, playing = true): void {
    const { life, me } = this; this.clock += dt; me.L = life.length; if (playing) life.update(dt); const on = playing && life.alive, h = on ? q : REST; this.tired = Math.max(0, this.tired - dt); const snap = h.snap && this.tired <= 0; if (on && snap) this.aims = 0.24;
    if (this.S !== this.begun) this.begin(); /* a saved life, put straight into another size */
    if (this.S === 0) this.cling(dt, h, snap, on); else if (this.S === 1) this.breathe(dt, h, snap, on); else if (this.S === 2) this.climb(dt, h, snap, on); else if (this.free) this.wander(dt, h, snap, on); else this.shield(dt, h, snap, on);
    if (on && this.S < 3 && life.grow()) { this.news.push('grown'); this.begin(); }
  }
  private bitten(b: 'safe' | 'hurt' | 'dead', yaw: number): void { if (b === 'safe') return; this.news.push(b === 'dead' ? 'bitten' : 'hurt'); this.me.rush = this.me.L * 5; this.me.yaw = yaw + 1.5; this.grip = null; }
  private tell(t: ReturnType<Lurker['update']>, yaw: number): void { if (!t) return; if (t === 'bite') this.bitten(this.life.bite(), yaw); else this.news.push(t === 'seen' ? 'spotted' : t === 'aims' ? 'opens' : t === 'miss' ? 'dodged' : 'lost'); }
  private meal(): void { this.life.eat(); this.news.push('caught'); }

  // ---- The hatchling: hands for holding on.
  /** Sends a cloud of shrimps down the current, past the patch where the food is. */
  private stream(ahead = 125): void { const w = WEED[this.patch], c = this.cloud; c.side = (this.rand() - 0.5) * 1.1; c.x = w.x + ahead; c.z = w.z + c.side * w.r * 0.7; c.y = 9 + this.rand() * 15; c.had = 0; this.shrimps = Array.from({ length: 16 }, () => { const a = this.rand() * 6.283, d = Math.sqrt(this.rand()); return { x: 0, y: 0, z: 0, yaw: 0, length: 1 + this.rand() * 0.6, gone: 0, seed: this.rand() * 6.283, dx: (this.rand() - 0.5) * 46, dy: (this.rand() - 0.5) * 9, dz: Math.sin(a) * d * 14, fear: 0 }; }); }
  /** The tip of its snout. */
  get mouth(): { x: number; y: number; z: number } { return this.me.mouth; }
  /** The shrimp that a snap would take now. */
  within(): Drifter | null { const m = this.mouth, L = this.me.L; let best: Drifter | null = null, d = L * 0.42; for (const s of this.shrimps) { if (s.gone > 0) continue; const k = Math.hypot(s.x - m.x, (s.y - m.y) * 0.8, s.z - m.z); if (k < d) { d = k; best = s; } } return best; }
  private cling(dt: number, h: Asks, snap: boolean, on: boolean): void {
    const { me, world: W, life } = this, L = me.L, c = this.cloud, g = this.bed(me.x, me.z);
    // The cloud goes by; after two, the current shifts to another patch.
    c.x -= this.flow * 0.92 * dt; for (const s of this.shrimps) { if (s.gone > 0) continue; const t = this.clock * 1.6 + s.seed; s.fear = Math.max(0, s.fear - dt); s.x = c.x + s.dx + Math.sin(t * 0.7) * 2; s.z = c.z + s.dz + Math.sin(t) * 1.6; s.y = this.bed(s.x, s.z) + clamp(c.y + s.dy + Math.cos(t * 0.8) * 1.5, 2, 40); s.yaw = -Math.PI / 2 + Math.sin(t) * 0.7; }
    const w = WEED[this.patch]; if (c.x < w.x - w.r - 45) { this.clouds++; if (this.clouds >= 2 && this.life.food > 1) { this.clouds = 0; this.patch = this.patch === 5 ? 6 : this.patch === 6 ? 4 : 5; this.stream(150); this.news.push('moved'); } else this.stream(); }
    if (h.hold && !this.grip) { let best: Stem | null = null, d = L * 1.5; for (const s of STEMS) { const k = Math.hypot(s.x - me.x, s.z - me.z); if (k < d) { d = k; best = s; } } if (best) { this.grip = best; this.high = clamp(me.y - g, 3, best.tall - 2); this.round = Math.atan2(me.x - best.x, me.z - best.z); this.news.push('gripped'); } }
    if (!h.hold) this.grip = null; const s = this.grip;
    if (s) { // Up and down the stem with its hands, and round it; the body trails in the current with the snout into it.
      const way = Math.atan2(h.x, h.z), hard = Math.min(1, Math.hypot(h.x, h.z)); if (hard > 0.1) this.round = wrapAngle(this.round + clamp(wrapAngle(way - this.round) * 4, -2.6, 2.6) * dt * hard); this.high = clamp(this.high + (h.rise ? 1 : h.dash ? -1 : 0) * L * 1.5 * dt, 2.5, s.tall - 2);
      const lean = clamp(wrapAngle(this.round - Math.PI / 2), -1.25, 1.25), yaw = Math.PI / 2 + lean, r = L * 0.075, x = s.x + Math.cos(me.yaw) * r - Math.sin(me.yaw) * L * 0.4, z = s.z - Math.sin(me.yaw) * r - Math.cos(me.yaw) * L * 0.4; /* hands at the stem, and the body trails behind them */ me.x = damp(me.x, x, 7, dt); me.z = damp(me.z, z, 7, dt); const y = this.bed(s.x, s.z) + this.high, was = me.y; me.y = damp(me.y, y, 7, dt); me.climb = damp(me.climb, (me.y - was) / dt / L, 6, dt); me.turn = clamp(wrapAngle(yaw - me.yaw) * 5, -3, 3); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, hard * L * 0.4, 5, dt); me.depth = this.level - this.bed(me.x, me.z); me.snap = Math.max(0, me.snap - dt); if (snap) me.snap = 0.6; me.stamina = Math.min(1, me.stamina + dt / 2.5);
    } else { me.update(dt, { x: h.x, z: h.z, push: false, snap, dash: h.dash, rise: h.rise, sink: false }, this.level, 1, { x: -this.flow * 0.75, z: 0 }); if (!h.rise && on) me.y = damp(me.y, Math.max(me.low, this.bed(me.x, me.z) + 9), 0.8, dt); me.z = clamp(me.z, armZ(clamp(me.x, -470, 470)) - 190, armZ(clamp(me.x, -470, 470)) + 190); me.x = clamp(me.x, ARM_END, brink(me.z) + 40); }
    if (this.aims > 0) { const f = this.within(); if (f) { f.gone = 1; this.aims = 0; c.had++; this.meal(); } else if ((this.aims -= dt) <= 0) { this.news.push('nothing'); this.tired = 0.85; } }
    this.hidden = !!s; this.tell(W.host(dt, me, { seen: on && life.grace <= 0 && !this.calm, hidden: this.hidden, safe: false, soft: !!s }), W.arm.lurker.yaw);
  }

  // ---- The young one: breath and company.
  private breathe(dt: number, h: Asks, snap: boolean, on: boolean): void {
    const { me, world: W, life } = this, A = W.arm.school, F = W.arm.fry, L = me.L; const near = Math.hypot(me.x - A.x, me.z - A.z); me.update(dt, { x: h.x, z: h.z, push: false, snap, dash: h.dash, rise: h.rise, sink: h.hold }, this.level, this.gasping ? 0.6 : 1); if (!h.rise && !h.hold && on) me.y = damp(me.y, this.bed(me.x, me.z) + 14, 1.1, dt); me.z = clamp(me.z, armZ(clamp(me.x, -470, 470)) - 190, armZ(clamp(me.x, -470, 470)) + 190); me.x = clamp(me.x, ARM_END, brink(me.z) + 260);
    // The school stirs up fish as it goes: those near it flee from the others, and not from you.
    F.wary = near < 120 ? [0.95, 0.3] : [2.2, 0.6]; if (near < 260) { const s = F.shoals[Math.floor(this.clock / 9) % F.shoals.length]; if (Math.hypot(s.x - A.x, s.z - A.z) > 150 && s.scared <= 0) s.goal = { x: A.x + 40 * Math.sin(this.clock), z: A.z + 40 * Math.cos(this.clock) }; }
    if (this.aims > 0) { if (F.take(this.mouth, L * 0.26)) { this.aims = 0; this.tired = 1.9; /* it has to swallow */ this.meal(); } else if ((this.aims -= dt) <= 0) { this.news.push('nothing'); this.tired = 0.5; } }
    const top = this.level - me.y < L * 0.16, was = this.air; this.company = A.above(me, 110, this.level); if (on && !this.calm) this.air = top ? Math.min(1, this.air + dt / 1.5) : Math.max(0, this.air - (dt * mode.air) / AIR); if (top && was < 0.97 && this.air >= 0.97) this.news.push('breath'); if (was >= 0.3 && this.air < 0.3) this.news.push('thin'); this.gasping = this.air <= 0; if (this.gasping && on) { if (this.under === 0) this.news.push('gasp'); if ((this.under += dt) > 7) { life.die(); this.news.push('choked'); } } else this.under = 0;
    // At the surface in a crowd nobody is singled out; alone there, or far from the others, it is.
    const alone = (top && this.company < 2) || near > 170; this.hidden = !alone; const wasUp = A.up; this.tell(W.host(dt, me, { seen: on && life.grace <= 0 && !this.calm, hidden: !alone, safe: false, soft: true }), W.arm.lurker.yaw); if (A.up !== wasUp) this.news.push(A.up ? 'rises' : 'sinks');
  }

  // ---- The half-grown one: up the river in flood.
  /** The next mass of roots, and the fish behind it. */
  get next(): Roots | null { return this.roots[this.at] ?? null; }
  private climb(dt: number, h: Asks, snap: boolean, on: boolean): void {
    const { me, world: W, life, log: T } = this, L = me.L; W.goal = FULL; W.host(dt, me); this.timer -= dt;
    if (this.phase === 'lull' && this.timer <= 0) { this.phase = 'warn'; this.timer = 1.9 * lenient(); this.surges++; this.news.push('surge'); if (this.surges % 2 === 0 && on) { const r = this.hold ?? this.roots[Math.max(0, this.at - 1)]; Object.assign(T, { live: true, told: false, hit: false, x: r.x + (this.rand() < 0.5 ? -1 : 1) * 40, z: me.z - 640, yaw: (this.rand() - 0.5) * 0.4, roll: 0 }); } }
    else if (this.phase === 'warn' && this.timer <= 0) { this.phase = 'surge'; this.timer = 3.4; } else if (this.phase === 'surge' && this.timer <= 0) { this.phase = 'lull'; this.timer = 4.1 * lenient(); this.news.push('lull'); }
    this.surge = damp(this.surge, this.phase === 'surge' ? 1 : 0, this.phase === 'surge' ? 4 : 2.2, dt); const flow = lerp(16, 215, this.surge);
    const near = this.roots.find((r) => Math.hypot(r.x - me.x, r.z - me.z) < ROOT_WIDE + L * 0.75) ?? null; if (h.hold && near && this.strength > (this.hold ? 0 : 0.22)) { if (!this.hold) { this.hold = near; this.round = Math.atan2(me.x - near.x, me.z - near.z); this.news.push('gripped'); } } else { if (this.hold && h.hold) this.news.push('slipped'); this.hold = null; }
    this.strength = clamp(this.strength + dt * (this.hold ? (this.surge > 0.4 ? -1 / 5.6 : -1 / 9) : 1 / 5));
    if (this.hold) { const o = this.hold, way = Math.atan2(h.x, h.z), hard = Math.min(1, Math.hypot(h.x, h.z)); if (hard > 0.1) this.round = wrapAngle(this.round + clamp(wrapAngle(way - this.round) * 4, -2.4, 2.4) * dt * hard); const r = ROOT_WIDE + L * 0.2; me.x = damp(me.x, o.x + Math.sin(this.round) * r, 7, dt); me.z = damp(me.z, o.z + Math.cos(this.round) * r, 7, dt); me.y = damp(me.y, this.bed(o.x, o.z) + 20, 4, dt); const yaw = Math.PI + 0.5 * Math.sin(this.round); me.turn = clamp(wrapAngle(yaw - me.yaw) * 4, -3, 3); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, L * (0.3 + 0.9 * this.surge), 4, dt); me.snap = Math.max(0, me.snap - dt); if (snap) me.snap = 0.6; me.stamina = Math.min(1, me.stamina + dt / 3); me.climb = 0; }
    else { me.update(dt, { x: h.x, z: h.z, push: false, snap, dash: h.dash, rise: h.rise, sink: h.hold }, this.level, 1, { x: 0, z: flow }); for (const r of this.roots) { const dx = me.x - r.x, dz = me.z - r.z, d = Math.hypot(dx, dz) || 1, R = ROOT_WIDE + L * 0.2; if (d < R) { me.x += (dx / d) * (R - d); me.z += (dz / d) * (R - d); } } }
    me.x = clamp(me.x, brink(me.z) + 34, brink(me.z) + 290); me.z = clamp(me.z, -460, 760);
    // Swept past the roots it had reached, it has to start from the ones below; meals are kept.
    if (on && this.surge > 0.6 && !this.hold && this.clock - this.sweptAt > 6) { this.sweptAt = this.clock; this.news.push('swept'); }
    for (const [i, r] of this.roots.entries()) { const f = r.fish; if (f.gone) continue; f.beat += dt; const d = Math.hypot(f.x - me.x, f.z - me.z); if (d < 34 && me.dashing) f.side = r.x > me.x ? 1 : -1; const X = r.x + f.side * 16 + 4 * Math.sin(f.beat * 0.8), Z = r.z + 30 + 4 * Math.sin(f.beat * 0.6); f.yaw = Math.PI + 0.25 * Math.sin(f.beat); f.x = damp(f.x, X, 2.5, dt); f.z = damp(f.z, Z, 2.5, dt); f.y = this.bed(f.x, f.z) + 15; if (i === this.at && this.aims > 0) { const m = this.mouth; if (Math.hypot(m.x - f.x, m.z - f.z) < L * 0.42) { f.gone = true; this.aims = 0; this.at++; this.meal(); this.news.push('reached'); } } }
    if (this.aims > 0 && (this.aims -= dt) <= 0) { this.news.push('nothing'); this.tired = 0.6; }
    if (T.live) { T.z += (T.told ? 95 + 150 * this.surge : 260) * dt; T.roll += dt * 1.4; T.y = damp(T.y, this.level - 14, 4, dt); const gap = me.z - T.z; if (!T.told && gap < 520) { T.told = true; this.news.push('log'); } if (on && !T.hit && Math.abs(gap) < T.length * 0.5 && Math.abs(T.x - me.x) < 22 + L * 0.12) { T.hit = true; const b = life.bite(); if (b !== 'safe') { this.news.push(b === 'dead' ? 'crushed' : 'struck'); this.hold = null; me.x += Math.sign(me.x - T.x || 1) * 30; } } if (gap < -500) T.live = false; }
    // The others go up behind it, from root to root.
    this.mates.forEach((m, i) => { const o = this.roots[Math.max(0, this.at - 1)] ?? { x: me.x, z: me.z + 80 }, a = 0.4 + i * 0.75 - 1.2, R = ROOT_WIDE + 22 + (i % 2) * 14, x = o.x + Math.sin(a) * R, z = o.z + 14 + Math.cos(a) * R, dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), go = Math.min(m.length * 2.6, d * 1.4) * (this.surge > 0.4 && d > 20 ? 0.25 : 1), want = d > 14 ? Math.atan2(dx, dz) : Math.PI; m.turn = clamp(wrapAngle(want - m.yaw) * 3, -2.6, 2.6); m.yaw = wrapAngle(m.yaw + m.turn * dt); if (d > 1) { m.x += (dx / d) * go * dt; m.z += (dz / d) * go * dt; } m.speed = damp(m.speed, d > 14 ? go : m.length * (0.3 + 0.8 * this.surge), 4, dt); m.y = damp(m.y || this.bed(m.x, m.z), this.bed(m.x, m.z) + 14 + 3 * Math.sin(this.clock + i), 3, dt); });
    for (const [i, m] of this.mates.entries()) for (const o of [me, ...this.mates.slice(i + 1)]) { const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz) || 1, room = (m.length + L) * 0.24 - d; if (room > 0) { const k = Math.min(1, dt * 4) * room / d; m.x += dx * k; m.z += dz * k; } } // Bodies keep apart.
  }
  private sweptAt = -9;

  // ---- The last pool: a ring of mud.
  /** Whether mud hides this place. */
  veiled(x: number, z: number): boolean { return this.veils.some((v) => v.age > 0.5 && Math.hypot(v.x - x, v.z - z) < v.r); }
  get covered(): number { return this.spokes.filter(Boolean).length; }
  private shield(dt: number, h: Asks, snap: boolean, on: boolean): void {
    const { me, world: W, life, great: G } = this, L = me.L, S = this.school!; W.goal = LEVELS[Math.min(4, this.breaths)]; W.host(dt, me);
    this.stirring = on && h.hold && Math.hypot(h.x, h.z) > 0.2 && me.speed > L * 0.45 && me.stamina > 0.02; me.update(dt, { x: h.x, z: h.z, push: false, snap, dash: h.dash && !h.hold, rise: h.rise, sink: h.hold }, this.level, h.hold ? 0.92 : 1, { x: 0, z: 0 }, 0.12); if (this.stirring) me.stamina = Math.max(0, me.stamina - dt * (1 / 3.6 + 1 / 9)); const dx = me.x - POOL.x, dz = me.z - POOL.z, d = Math.hypot(dx, dz), far = POOL.r * 0.86; if (d > far) { me.x = POOL.x + (dx / d) * far; me.z = POOL.z + (dz / d) * far; }
    this.silt(dt); this.veils = this.veils.filter((v) => !(G.mood === 'rush' && Math.hypot(v.x - G.x, v.z - G.z) < 26));
    this.spokes = Array.from({ length: SPOKES }, (_, i) => { const a = (i / SPOKES) * 6.283, x = this.place.x + Math.sin(a) * RING, z = this.place.z + Math.cos(a) * RING; return this.veils.some((v) => Math.hypot(v.x - x, v.z - z) < 38) || this.level - this.bed(x, z) < 8; }); const safe = this.covered >= NEED; if (safe && !this.ringed && this.stage === 'call') { this.ringed = true; this.news.push('ringed'); }
    if (on && !this.calm) this.left -= dt; else if (on) this.left -= dt; const S_ = this.stage; S.x = damp(S.x, this.place.x, S_ === 'rest' ? 0.2 : 0.7, dt); S.z = damp(S.z, this.place.z, S_ === 'rest' ? 0.2 : 0.7, dt);
    if (this.left <= 0) {
      if (S_ === 'rest') { this.stage = 'call'; this.left = (13.5 - this.breaths * 0.7) * lenient(); this.ringed = this.struck = false; this.news.push('call'); }
      else if (S_ === 'call') { this.stage = 'up'; this.left = S.stay = 5; S.up = false; S.next = 0; this.news.push('up'); }
      else { this.stage = 'rest'; this.left = 3.4; if (this.struck) this.news.push('cut'); else { this.breaths++; this.news.push('safe'); if (this.breaths >= BREATHS) { this.news.push('won'); this.left = 1e9; } } this.pick(); }
    }
    if (this.stage !== 'up' && !S.up) S.next = 1e9; S.update(dt, this.level, me, G); if (this.stage === 'up' && !S.up && this.left < 4.5) S.next = 1e9;
    // The great hunter goes for whoever it can see: the school, if there is a gap in the mud, or you.
    const gap = (this.stage === 'up' || (this.stage === 'call' && this.left < 2.2)) && !safe && this.breaths < BREATHS && !this.calm, prey = gap ? S.mates.reduce((a, b) => (Math.hypot(a.x - G.x, a.z - G.z) < Math.hypot(b.x - G.x, b.z - G.z) ? a : b)) : null; this.hidden = this.veiled(me.x, me.z) && !this.stirring; if (gap && !this.hunting) { this.hunting = true; Object.assign(G, { off: 0, mood: 'stalk', timer: 9, lost: 0 }); } if (!gap) this.hunting = false; G.length = damp(G.length, 118, 1, dt); G.warn = prey ? 0.7 : 1.4;
    const mark = prey ? { x: prey.x, y: prey.y, z: prey.z, L: 48, speed: 0, seen: true, hidden: false, safe: false } : { x: me.x, y: me.y, z: me.z, L, speed: me.speed, seen: on && life.grace <= 0 && !this.calm && this.breaths < BREATHS, hidden: this.hidden, safe: false }, told = G.update(dt, this.level, mark, null); { const gx = G.x - POOL.x, gz = G.z - POOL.z, k = Math.hypot(gx, gz), m = POOL.r * 0.62; if (k > m) { G.x = POOL.x + (gx / k) * m; G.z = POOL.z + (gz / k) * m; } }
    if (prey) { if (told === 'aims') this.struck = true; /* they dive before they have had enough air */ if (told === 'bite') { this.struck = true; S.mates.splice(S.mates.indexOf(prey), 1); this.news.push('taken'); S.up = false; S.next = 1e9; this.left = 0; if (S.mates.length < 3) { life.die(); this.news.push('alone'); } } } else this.tell(told, G.yaw);
    if (this.aims > 0 && (this.aims -= dt) <= 0) this.tired = 0.5;
  }
  private hunting = false;

  // ---- After the last pool: in the river again.
  private wander(dt: number, h: Asks, snap: boolean, on: boolean): void {
    const { me, world: W, life } = this, L = me.L; W.goal = FULL; this.stirring = on && h.hold && Math.hypot(h.x, h.z) > 0.2 && me.speed > L * 0.45 && me.stamina > 0.02; me.update(dt, { x: h.x, z: h.z, push: false, snap, dash: h.dash && !h.hold, rise: h.rise, sink: h.hold }, this.level, h.hold ? 0.92 : 1); if (this.stirring) me.stamina = Math.max(0, me.stamina - dt * (1 / 3.6 + 1 / 9)); me.z = clamp(me.z, -700, 1180); me.x = clamp(me.x, me.z > 800 ? ARM_END : -420, brink(me.z) + 300);
    if (!h.rise && !h.hold && on) me.y = damp(me.y, this.bed(me.x, me.z) + 16, 0.9, dt); for (const r of ROOTS) { const dx = me.x - r.x, dz = me.z - r.z, d = Math.hypot(dx, dz) || 1, R = ROOT_WIDE + L * 0.2; if (d < R) { me.x += (dx / d) * (R - d); me.z += (dz / d) * (R - d); } }
    this.silt(dt); this.hidden = this.veiled(me.x, me.z) && !this.stirring; const inArm = me.z > 700 && armAt(me.x, me.z) < 1.3; this.tell(W.host(dt, me, { seen: on && inArm && life.grace <= 0 && !this.calm, hidden: this.hidden, safe: false, soft: false }), W.arm.lurker.yaw); this.aims = 0;
  }
  /** Its tail sweeps the soft bed up behind it. The mud spreads, thins and settles. */
  private silt(dt: number): void {
    const { me } = this, L = me.L; if (this.stirring && (this.stirred -= dt) <= 0) { this.stirred = 0.3; this.veils.push({ x: me.x - Math.sin(me.yaw) * L * 0.4, z: me.z - Math.cos(me.yaw) * L * 0.4, age: 0, r: 16 }); } for (const v of this.veils) { v.age += dt; v.r = 16 + 18 * clamp(v.age / 2.2); } const hang = HANG * lenient(); this.veils = this.veils.filter((v) => v.age < hang);
  }
}
export type { Hands };
