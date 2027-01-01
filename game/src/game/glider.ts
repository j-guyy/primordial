import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { around, COVE, inland, LAND, NURSERY, rift, shore, stem, thick, TOP, TREES, within, type Tree } from './rift.ts';

/**
 * The life of Coelurosauravus, the glider of Madagascar: climb with the wings folded, leap, trade height for distance, and swing upright just before the next stem.
 * Lengths are cm and times are seconds. Its speeds are ours: no fossil says how fast it was. No graphics here, so that whole lives can be played in tests.
 */
/** From nose to the tip of the tail. The wings of a grown one span 35 cm; its tail is broken off in every fossil, so the whole length is a guess. */
export const COELUROSAURAVUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 13, food: 8 }, { name: 'Half grown', length: 26, food: 8 }, { name: 'Grown', length: 42, food: 0 }];
/** How it flies at each size: its usual speed through the air, how far it gets for each unit of height, and how fast it climbs. */
export const WINGS = [{ speed: 185, ratio: 1.55, climb: 62 }, { speed: 330, ratio: 2.6, climb: 120 }, { speed: 430, ratio: 3.1, climb: 175 }];
/** How often a grown one has to cross the cove. */ export const CROSSINGS = 3;
const PULL = 520;
/** The last night: seconds that a tree still stands once somebody clings to it, how far over it throws them off, and the gusts: how long one is heard coming, how long it blows, and how hard. */ export const GALE = { stands: 4, throws: 0.95, every: 6.5, warn: 1.5, blows: 2.8, push: 210 };
/** The storm that brings the forest down. */
export interface Storm { /** The old tree with deep roots that will stand. */ goal: Tree; start: number; held: number; part: 'still' | 'warn' | 'gust'; timer: number; /** Which way the gust blows, and whether it helps towards the goal. */ way: number; helps: boolean; wind: number; down: Tree[]; next: number; low: number; /** 1 while it rages, and down to 0 once the night is over. */ rage: number }

export interface Steer { /** -1 left to 1 right, and 1 for forwards, as on the stick. */ side: number; ahead: number; /** The way the lens looks. */ look: number; /** Held: in the air it swings upright. */ leap: boolean; /** Just pressed. */ jump: boolean; run: boolean; bite: boolean }
export type Say = 'leap' | 'landed' | 'perfect' | 'bumped' | 'caught' | 'grounded' | 'splash' | 'ashore' | 'stall' | 'ate' | 'missed' | 'bolted' | 'grown' | 'rival' | 'charge' | 'shoved' | 'left' | 'seen' | 'aims' | 'lost' | 'bitten' | 'dead' | 'stirs' | 'drowned' | 'crossed' | 'done' | 'climbed' | 'storm' | 'creaks' | 'falls' | 'thrown' | 'tailwind' | 'headwind' | 'hurled' | 'struck' | 'branch' | 'safe';
/** One that sits on a stem, or flies in rounds through a glade. */
export interface Bug { kind: 'sits' | 'flies'; tree: Tree | null; h: number; a: number; x: number; y: number; z: number; yaw: number; L: number; gone: number; seed: number; cx: number; cy: number; cz: number; wide: number; fast: number; flit: number }
/** Another grown glider, which has trees of its own. */
export interface Rival { tree: Tree; h: number; a: number; up: 1 | -1; mood: 'rest' | 'climb' | 'air' | 'warns' | 'charges'; timer: number; /** Seconds until it minds the player again. */ off: number; from: { x: number; y: number; z: number }; to: Tree | null; part: number; time: number; x: number; y: number; z: number; yaw: number; speed: number; L: number; seed: number; frill: number }
/** The hunter on the ground. */
export interface Prowler { x: number; z: number; yaw: number; speed: number; turn: number; L: number; mood: 'roam' | 'sniff' | 'chase' | 'aim' | 'snap' | 'search'; timer: number; off: number; goal: { x: number; z: number }; jaw: number; nod: number; look: number; ran: number }
/** Something large in the lake, of which only the back shows. */
export interface Lurker { x: number; z: number; yaw: number; speed: number; L: number; on: boolean; near: number }

export class Glider {
  readonly life: Life; readonly rand: () => number; /** How many flew off in a row: each time the next one lets you come a little closer, so that nobody hunts in vain for minutes. */ private fled = 0; /** What it has been after for how long, and what it lets go for a while because it got nowhere. */ private after: Bug | null = null; private since = 0; private shun: Bug | null = null; private shy = 0; calm = false; clock = 0; news: Say[] = [];
  readonly me = { x: 0, y: 0, z: 0, yaw: 0, /** Path up above 0. */ pitch: 0, bank: 0, speed: 0, /** How far the wings are open. */ open: 0, flare: 0, L: 13, still: 0 };
  state: 'cling' | 'air' | 'fall' | 'ground' | 'swim' = 'cling'; tree: Tree | null = null; h = 0; a = 0; /** Which way its head points on the stem: 0 up, and round to either side. */ facing = 0; private side = 1; private left: Tree | null = null; aloft = 0; private swing = 0; private held = 0; fell = 0; /** Seconds that it can't do anything. */ dazed = 0; stamina = 1; private wet = 0;
  /** Where the trees are, for whoever steers it: a player's eyes know that. */ readonly lie = { stem, thick, around, TREES, TOP };
  bugs: Bug[] = []; rivals: Rival[] = []; prowler!: Prowler; lurker!: Lurker; crossed = 0; storm: Storm | null = null; /** From which side of the cove it has started. */ private bank: -1 | 1 = -1; snap = 0; landings = 0; /** How high above the ground it was when it leapt. */ best = 0;
  constructor(life: Life, seed = Math.floor(Math.random() * 1e9)) { this.life = life; this.rand = rng(seed); this.begin(); }
  get stage(): number { return this.life.stage; } get wing() { return WINGS[this.stage]; }

  /** All trees stand again. */ mend(): void { for (const t of this.storm?.down ?? []) t.fall = undefined; this.storm = null; }
  begin(): void {
    this.mend(); const { life, rand: r } = this; if (!life.adult || life.legacy) this.crossed = 0; const late = life.adult && this.crossed >= CROSSINGS; life.restart(); this.me.L = life.length; this.news.length = 0; this.dazed = this.fell = this.aloft = this.wet = 0; this.stamina = 1; this.prowler = { x: -400, z: -1300, yaw: 1, speed: 0, turn: 0, L: 112, mood: 'roam', timer: 4, off: 10, goal: { x: 300, z: -700 }, jaw: 0, nod: 0, look: 0, ran: 0 }; this.lurker = { x: 0, z: 2000, yaw: 0, speed: 0, L: 165, on: false, near: 0 };
    const near = (x: number, z: number, ok: (t: Tree) => boolean) => TREES.filter(ok).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
    const t = life.stage === 0 ? near(NURSERY.x, NURSERY.z, (q) => q.kind === 'young' && q.tall > 330) : life.stage === 1 ? near(-300, -700, (q) => q.kind !== 'young') : near(COVE.x + (late ? 1500 : -1500), -500, (q) => q.kind !== 'young' && q.tall > 1600); this.grab(t, t.tall * (life.stage ? 0.42 : 0.5), 0); this.news.length = 0; this.me.open = 0; this.bank = life.adult && late ? 1 : -1;
    this.bugs = []; if (life.stage === 0) for (let i = 0; i < 14; i++) this.perch(i); else for (let i = 0; i < 16; i++) this.swarm(i);
    const homes = life.stage === 0 ? [[-900, -300], [-2300, -900], [-600, -1500]] : life.stage === 1 ? [[300, -900], [-700, -1700], [900, -300], [1500, -1500]] : [[COVE.x - 2300, -900], [COVE.x + 2300, -900], [COVE.x, -3300]]; this.rivals = homes.map(([x, z], i) => { const q = near(x, z, (k) => k.kind !== 'young' && k !== t && Math.hypot(k.x - t.x, k.z - t.z) > 450); return { tree: q, h: q.tall * 0.5, a: r() * 6.283, up: 1, mood: 'rest', timer: 2 + 6 * r(), off: 6, from: { x: 0, y: 0, z: 0 }, to: null, part: 0, time: 1, x: q.x, y: q.foot, z: q.z, yaw: 0, speed: 0, L: 42, seed: i * 0.31 + 0.1, frill: 0 }; }); for (const q of this.rivals) this.sit(q); if (late) this.blow();
  }
  /** The storm begins. It has to get back over the cove, and through the breaking woods to an old tree above the thicket where it hatched. */
  private blow(): void { const m = this.me, x = NURSERY.x + 100, z = NURSERY.z - 1500, goal = TREES.filter((t) => t.kind === 'conifer' && t.tall > 1300).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; this.storm = { goal, start: Math.hypot(goal.x - m.x, goal.z - m.z), held: -3, part: 'still', timer: 4, way: 0, helps: true, wind: 0, down: [], next: 5, low: 0, rage: 0 }; this.prowler.off = 1e9; this.prowler.mood = 'roam'; this.prowler.x = -3000; this.news.push('storm'); }
  /** The way from the player to the old tree, and how far it is. */ get home(): { way: number; far: number } { const g = this.storm!.goal, m = this.me; return { way: Math.atan2(g.x - m.x, g.z - m.z), far: Math.hypot(g.x - m.x, g.z - m.z) }; }
  private next: { from: Tree | null; to: Tree | null } = { from: null, to: null };
  /** The best stem to leap to on the way there: one leap away, still standing, with nothing in between. */
  private step(): Tree { const S = this.storm!, here = this.tree ?? S.goal, K = this.next; if (this.state !== 'cling') return K.to && !K.to.fall ? K.to : S.goal; if (K.from === here && K.to && !K.to.fall) return K.to; if (here.x > COVE.x) { K.from = here; return (K.to = this.over(-1)); } let best = S.goal, d = Infinity; for (const t of around(here.x, here.z, 800)) { const hop = Math.hypot(t.x - here.x, t.z - here.z); if (t === here || t.fall || t.kind === 'young' || hop < 240) continue; const k = Math.hypot(S.goal.x - t.x, S.goal.z - t.z) + hop * 0.25; if (k >= d) continue; let open = true; for (const o of around((t.x + here.x) / 2, (t.z + here.z) / 2, hop / 2)) { if (o === t || o === here || o.fall) continue; const u = ((o.x - here.x) * (t.x - here.x) + (o.z - here.z) * (t.z - here.z)) / hop ** 2; if (u > 0.05 && u < 0.95 && Math.abs((o.x - here.x) * (t.z - here.z) - (o.z - here.z) * (t.x - here.x)) / hop < 45) open = false; } if (open) { d = k; best = t; } } K.from = here; K.to = best; return best; }
  /** Wind, and trees that come down one after another: first the one it clings to. */
  private gale(dt: number, playing: boolean): void {
    const S = this.storm!, m = this.me, { life, rand: r } = this, home = this.home; S.rage = damp(S.rage, life.legacy ? 0 : 1, life.legacy ? 0.35 : 1.2, dt); if (life.legacy) { S.part = 'still'; S.timer = 9; } if (!playing || !life.alive) return;
    S.timer -= dt; if (S.timer <= 0) { if (S.part === 'still') { S.part = 'warn'; S.timer = GALE.warn * mode.warn; S.helps = r() < 0.62; S.way = home.way + (r() - 0.5) * 0.7 + (S.helps ? 0 : Math.PI); this.news.push(S.helps ? 'tailwind' : 'headwind'); } else if (S.part === 'warn') { S.part = 'gust'; S.timer = GALE.blows; } else { S.part = 'still'; S.timer = GALE.every * (0.6 + 0.5 * r()); } } S.wind = damp(S.wind, S.part === 'gust' ? 1 : S.part === 'warn' ? 0.25 : 0.08, 4, dt);
    if (this.state === 'air' && S.wind > 0.3) { const w = GALE.push * S.wind * dt; m.x += Math.sin(S.way) * w; m.z += Math.cos(S.way) * w; m.y += (S.helps ? 0.5 : -0.35) * w; }
    for (const t of S.down) if (t.fall! < 1.46) { t.fall = Math.min(1.46, t.fall! + dt * (0.05 + 0.95 * t.fall!)); if (t.fall >= 1.46) this.news.push('hurled'); }
    const t = this.tree; if (this.state === 'cling' && t) { if (t === S.goal) { if (!life.legacy) { life.legacy = 1; this.news.push('safe'); } } else if (!t.fall) { const was = S.held; S.held += dt; const stands = GALE.stands * mode.warn; if (was < stands * 0.45 && S.held >= stands * 0.45) this.news.push('creaks'); if (S.held > stands) { t.fall = 0.03; t.way = home.way + Math.PI + (r() - 0.5) * 1.6; S.down.push(t); this.news.push('falls'); } } else if (t.fall > GALE.throws) { this.state = 'fall'; this.fell = 0; m.speed = 120; this.left = t; this.news.push('thrown'); } } else S.held = 0;
    // On the ground, broken branches come down on it.
    if (this.state === 'ground') { S.low += dt; if (S.low > 7 * mode.warn) { S.low = 2; const b = life.bite(); if (b !== 'safe') this.news.push(b === 'dead' ? 'struck' : 'branch'); } } else S.low = Math.max(0, S.low - dt);
    if (!life.legacy && (S.next -= dt) <= 0) { S.next = 2.6 + 2.4 * r(); const all = [...around(m.x, m.z, 1900)].filter((o) => o !== t && o !== S.goal && o !== this.next.to && !o.fall && o.kind !== 'young' && Math.hypot(o.x - m.x, o.z - m.z) > 420 && Math.hypot(o.x - S.goal.x, o.z - S.goal.z) > home.far + 150), o = all[Math.floor(r() * all.length)]; if (o) { o.fall = 0.05; o.way = Math.atan2(o.x - m.x, o.z - m.z) + (r() - 0.5) * 2; S.down.push(o); } }
  }
  /** An insect on a stem where the player is not. */
  private perch(i: number): void { const r = this.rand, all = [...around(NURSERY.x, NURSERY.z, NURSERY.r + 60)].filter((t) => t.kind === 'young' && t !== this.tree && !this.bugs.some((b) => b.tree === t && b.gone <= 0)), t = all[Math.floor(r() * all.length)], b: Bug = { kind: 'sits', tree: t, h: t.tall * lerp(0.2, 0.66, r()), a: r() * 6.283, x: 0, y: 0, z: 0, yaw: r() * 6.283, L: 3 + 1.4 * r(), gone: 0, seed: r(), cx: 0, cy: 0, cz: 0, wide: 0, fast: 0, flit: 0 }; this.bugs[i] = b; this.settle(b); }
  private settle(b: Bug): void { const t = b.tree!, c = stem(t, b.h), q = thick(t, b.h) + 0.15; b.x = c.x + Math.sin(b.a) * q; b.y = c.y; b.z = c.z + Math.cos(b.a) * q; }
  /** One that flies in rounds between the trees: placed where the player can reach it by gliding, and never in plain sight close by. */
  private swarm(i: number, far = false): void {
    const r = this.rand, m = this.me; let x = 0, z = 0; for (let k = 0; k < 40; k++) { const a = r() * 6.283, d = (far ? 1100 : 500) + 1500 * r(); x = clamp(m.x + Math.sin(a) * d, LAND.west, LAND.east); z = m.z + Math.cos(a) * d; if (inland(x, z) > -160 && inland(x, z) < LAND.deep - 200 && ![...around(x, z, 120)].length) break; }
    const g = Math.max(0, rift(x, z)); this.bugs[i] = { kind: 'flies', tree: null, h: 0, a: 0, x, y: g + 400, z, yaw: 0, L: 7 + 4 * r(), gone: 0, seed: r(), cx: x, cy: g + 260 + 480 * r(), cz: z, wide: 70 + 90 * r(), fast: 0.5 + 0.5 * r(), flit: r() * 9 };
  }

  /** Takes hold of a stem. */
  private grab(t: Tree, h: number, from: number): void { this.state = 'cling'; this.tree = t; this.h = clamp(h, this.me.L * 0.5, t.tall * TOP); this.a = from; this.facing = 0; this.me.speed = 0; this.me.flare = 0; this.fell = 0; this.hold(); }
  /** Puts the body where it hangs on. */
  private hold(): void { const t = this.tree!, m = this.me, c = stem(t, this.h), q = thick(t, this.h); m.x = c.x + Math.sin(this.a) * q; m.y = c.y; m.z = c.z + Math.cos(this.a) * q; }
  /** Where its mouth is. */
  get mouth(): { x: number; y: number; z: number } {
    const m = this.me, k = m.L * 0.46; if (this.state !== 'cling') return { x: m.x + Math.sin(m.yaw) * Math.cos(m.pitch) * k, y: m.y + Math.sin(m.pitch) * k, z: m.z + Math.cos(m.yaw) * Math.cos(m.pitch) * k };
    const s = Math.sin(this.facing) * k, a = this.a + s / Math.max(2, thick(this.tree!, this.h)) * 0.7, h = this.h + Math.cos(this.facing) * k, c = stem(this.tree!, h), q = thick(this.tree!, h); return { x: c.x + Math.sin(a) * q, y: c.y, z: c.z + Math.cos(a) * q };
  }
  /** The tree it would reach if it kept on like this, and how high on it. In `way`, or else the way it flies. */
  ahead(way: number, from = this.me, room = 0.3): { tree: Tree; h: number; far: number; off: number } | null {
    const reach = this.wing.ratio * (from.y - rift(from.x, from.z)) * 1.15 + 60; let best: { tree: Tree; h: number; far: number; off: number } | null = null, d = Infinity; for (const t of around(from.x, from.z, Math.min(reach, 3600))) { if (t === this.tree || (this.state === 'air' && t === this.left && this.aloft < 0.7) || t.fall) continue; const dx = t.x - from.x, dz = t.z - from.z, far = Math.hypot(dx, dz), off = wrapAngle(Math.atan2(dx, dz) - way), miss = Math.abs(Math.sin(off)) * far, h = from.y - far / this.wing.ratio - t.foot; if (Math.cos(off) < 0.5 || Math.abs(off) > room && miss > thick(t, Math.max(h, 0)) + this.me.L * 0.3 || h < this.me.L) continue; const k = far * (1 + 2.4 * Math.abs(off)); if (k < d) { d = k; best = { tree: t, h, far, off }; } } return best;
  }

  update(dt: number, s: Steer, playing: boolean): void {
    const { me: m, life } = this; this.clock += dt; life.update(dt); m.L = life.length; this.snap = Math.max(0, this.snap - dt * 3); this.dazed = Math.max(0, this.dazed - dt); this.stamina = Math.min(1, this.stamina + dt * 0.14); m.still = m.speed > m.L * 0.3 ? 0 : m.still + dt; if (this.calm) life.grace = Math.max(life.grace, 0.5);
    const alive = life.alive && playing, go: Steer = alive && this.dazed <= 0 ? s : { side: 0, ahead: 0, look: s.look, leap: false, jump: false, run: false, bite: false };
    if (life.alive) { if (this.state === 'cling') this.climb(dt, go, playing); else if (this.state === 'air') { for (let i = 0; i < 2 && this.state === 'air'; i++) this.fly(dt / 2, go); } else if (this.state === 'fall') this.tumble(dt, go); else this.crawl(dt, go); } else this.drop(dt); within(m);
    m.open = damp(m.open, this.state === 'air' ? 1 : this.state === 'fall' ? 0.45 : 0, this.state === 'air' ? 11 : 6, dt); if (this.state !== 'air') { m.bank = damp(m.bank, 0, 8, dt); m.flare = damp(m.flare, 0, 8, dt); }
    this.feed(dt, go); this.others(dt, playing); if (this.storm) this.gale(dt, playing); else this.hunter(dt, playing); this.water(dt, playing);
    if (life.ready && this.state === 'cling') { life.grow(); this.news.push('grown'); this.turnOver(); }
  }
  /** What changes with a new size: other food, in another part of the woods. */
  private turnOver(): void { this.bugs = []; if (this.stage) for (let i = 0; i < 16; i++) this.swarm(i, true); }
  private climb(dt: number, s: Steer, playing: boolean): void {
    const m = this.me, t = this.tree!, run = s.run && this.stamina > 0.05 && s.ahead !== 0, v = this.wing.climb * (run ? 1.6 : 1) * (s.ahead < 0 ? 0.8 : 1); if (run) this.stamina -= dt * 0.34; const was = this.h; this.h = clamp(this.h + s.ahead * v * dt, m.L * 0.45, t.tall * TOP); m.speed = damp(m.speed, Math.abs(this.h - was) / Math.max(dt, 1e-4), 14, dt);
    // It keeps to the edge of the stem as the player sees it, with the view past it open, and slips round as the player looks about.
    for (const q of [1, -1]) if (Math.abs(wrapAngle(s.look + q * 2.45 - this.a)) < Math.abs(wrapAngle(s.look + this.side * 2.45 - this.a)) - 0.5) this.side = q; const need = wrapAngle(s.look + this.side * 2.45 - this.a), round = clamp(need * 5, -3.2, 3.2) * (playing ? 1 : 0); this.a = wrapAngle(this.a + round * dt);
    const slip = round * thick(t, this.h), want = Math.abs(slip) > m.L * 0.35 || s.ahead < -0.1 ? Math.atan2(slip * 0.8, s.ahead * v || m.L * 0.9) : 0; this.facing += wrapAngle(want - this.facing) * (1 - Math.exp(-7 * dt)); m.yaw = this.a + Math.PI; m.pitch = 0; this.hold();
    if (this.h >= t.tall * TOP - 1 && s.ahead > 0 && was < this.h) this.news.push('climbed'); if (s.jump && this.dazed <= 0) this.leap(s);
  }
  private leap(s: Steer): void {
    const m = this.me, aim = this.ahead(s.look, m, 0.34), way = aim ? s.look + clamp(aim.off, -0.34, 0.34) : s.look, W = this.wing; this.left = this.tree; this.state = 'air'; this.aloft = 0; this.best = m.y - rift(m.x, m.z); const q = thick(this.tree!, this.h), c = stem(this.tree!, this.h), out = this.side * 1.45 + way; m.x = c.x + Math.sin(out) * (q + m.L * 0.14); m.z = c.z + Math.cos(out) * (q + m.L * 0.14); m.y += m.L * 0.1; this.tree = null; m.yaw = way; m.speed = W.speed * 0.86; m.pitch = 0.16; m.bank = 0; this.swing = this.held = 0; this.news.push('leap');
  }
  private fly(dt: number, s: Steer): void {
    const m = this.me, W = this.wing, rest = Math.atan(1 / W.ratio), slow = clamp(m.speed / W.speed, 0.3, 2); this.aloft += dt; if (s.leap && this.aloft > 0.28) { this.held += dt; this.swing = 0.45; } else { this.held = 0; this.swing = Math.max(0, this.swing - dt); } const flare = this.held > 0; m.flare = damp(m.flare, flare ? 1 : 0, 10, dt);
    m.bank = damp(m.bank, s.side, 5, dt); m.yaw = wrapAngle(m.yaw - m.bank * 1.75 * clamp(1 / slow, 0.7, 1.35) * (flare ? 0.5 : 1) * dt);
    let want = -rest + (s.ahead > 0 ? -0.62 * s.ahead : -0.62 * s.ahead) + 0.05 * Math.abs(m.bank) * -1; if (flare) want = 0.95; const weak = smooth(0.62, 0.34, m.speed / W.speed); want = lerp(want, -1.05, weak); if (weak > 0.8 && this.aloft > 0.5 && m.pitch > -0.3 && !this.ahead(m.yaw, m, 0.4)) this.say('stall'); m.pitch = damp(m.pitch, want, flare ? 6 : 3.4, dt);
    const drag = (PULL * Math.sin(rest)) / W.speed ** 2; m.speed = Math.max(W.speed * 0.16, m.speed + (-PULL * Math.sin(m.pitch) - drag * (flare ? 3.4 : s.ahead > 0.3 ? 0.62 : 1) * m.speed ** 2) * dt); const f = Math.cos(m.pitch) * m.speed * dt; m.x += Math.sin(m.yaw) * f; m.z += Math.cos(m.yaw) * f; m.y += Math.sin(m.pitch) * m.speed * dt;
    for (const t of around(m.x, m.z, 90)) { const h = m.y - t.foot; if (h > t.tall * 0.93 || h < 0 || (t === this.left && this.aloft < 0.7) || t.fall! > 0.3) continue; const c = stem(t, h), q = thick(t, h), dx = m.x - c.x, dz = m.z - c.z; if (Math.hypot(dx, dz) > q + m.L * 0.2) continue; this.meet(t, h, Math.atan2(dx, dz)); return; }
    const g = rift(m.x, m.z); if (Math.max(g, 0) >= m.y - m.L * 0.06) this.touch(g);
  }
  /** Against a stem: the feet go first if it has swung upright in time, or if it is slow. */
  private meet(t: Tree, h: number, from: number): void {
    const m = this.me, good = this.held > 0.07 && this.held < 1.1 || this.held <= 0 && this.swing > 0.12, slow = m.speed < this.wing.speed * 0.72; if (good || slow) { const neat = this.held > 0.1 && this.held < 0.62; this.landings++; this.grab(t, h, from); this.news.push(neat ? 'perfect' : 'landed'); if (neat) this.stamina = 1; this.cross(t); return; }
    this.state = 'fall'; this.left = t; this.tree = t; this.a = from; this.fell = 0; m.speed = 0; m.x += Math.sin(from) * m.L * 0.2; m.z += Math.cos(from) * m.L * 0.2; this.news.push('bumped');
  }
  /** Knocked off: it drops along the stem, and can take hold again. */
  private tumble(dt: number, s: Steer): void {
    const m = this.me, t = this.tree!; this.fell += dt; m.speed = Math.min(520, m.speed + PULL * 0.8 * dt); m.y -= m.speed * dt; m.pitch = -0.5; const up = m.y - t.foot, c = t.fall ? { x: m.x, z: m.z } : stem(t, up), out = t.fall ? 0 : thick(t, up) + m.L * 0.3; m.x = damp(m.x, c.x + Math.sin(this.a) * out, 5, dt); m.z = damp(m.z, c.z + Math.cos(this.a) * out, 5, dt); const h = m.y - t.foot;
    if (s.jump && !t.fall && this.fell > 0.22 && h > m.L * 0.5) { this.grab(t, h, this.a); this.news.push('caught'); this.cross(t); return; } const g = rift(m.x, m.z); if (m.y <= Math.max(g, 0) + m.L * 0.06) this.touch(g);
  }
  private touch(g: number): void { const m = this.me, hard = m.speed * Math.sin(-Math.min(0, m.pitch)) > 260; m.y = Math.max(g, 0); m.pitch = 0; m.speed = 0; this.tree = null; this.wet = 0; if (g < -m.L * 0.1) { this.state = 'swim'; this.news.push('splash'); } else { this.state = 'ground'; this.dazed = hard ? 0.5 : 0.15; this.news.push('grounded'); } }
  /** On the ground and in the water it is slow. */
  private crawl(dt: number, s: Steer): void {
    const m = this.me, swim = this.state === 'swim', k = Math.hypot(s.side, s.ahead), way = s.look - Math.atan2(s.side, s.ahead), run = s.run && this.stamina > 0.05, v = swim ? m.L * (run ? 3 : 2.1) + 24 : m.L * (run ? 5 : 3.4) + 22; if (run && k > 0.1) this.stamina -= dt * 0.25; if (k > 0.1) m.yaw = wrapAngle(m.yaw + clamp(wrapAngle(way - m.yaw) * 6, -5, 5) * dt); m.speed = damp(m.speed, k > 0.1 ? v * Math.min(1, k) * (0.15 + 0.85 * Math.max(0, Math.cos(wrapAngle(way - m.yaw)))) : 0, 9, dt); m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; m.pitch = 0;
    const g = rift(m.x, m.z); if (swim) { this.wet += dt; m.y = -m.L * 0.02; if (g > -m.L * 0.06) { this.state = 'ground'; this.news.push('ashore'); } } else { m.y = g; if (g < -m.L * 0.14) this.state = 'swim'; }
    for (const t of around(m.x, m.z, 70)) { if (t.fall) continue; const dx = m.x - t.x, dz = m.z - t.z, d = Math.hypot(dx, dz), q = thick(t, 2) + m.L * 0.22; const on = Math.cos(Math.atan2(-dx, -dz) - m.yaw); if (d > q + (k > 0.1 && on > -0.3 ? m.L * 0.45 : 0)) continue; if (k > 0.1 && on > (d > q ? -0.3 : 0.3)) { this.grab(t, m.L * 0.5, Math.atan2(dx, dz)); this.news.push('landed'); this.cross(t, false); return; } m.x = t.x + (dx / (d || 1)) * q; m.z = t.z + (dz / (d || 1)) * q; }
  }
  /** What is left of it comes down. */ private drop(dt: number): void { const m = this.me, g = Math.max(rift(m.x, m.z), 0); m.y = Math.max(g, m.y - 200 * dt); m.speed = 0; }

  /** Whether an insect can be had just now: near its mouth on a stem, or in front of it in the air. */
  reach(b: Bug): number { const p = this.mouth; return Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z); }
  get span(): number { return this.me.L * (this.state === 'air' ? 2.3 : 0.95) + 3; }
  private feed(dt: number, s: Steer): void {
    const { life, me: m, rand: r } = this; this.shy -= dt; const now = this.target(); if (now === this.after) { this.since += dt; if (this.since > 16 && now) { this.shun = now; this.shy = 24; this.since = 0; } } else { this.after = now; if (now !== this.shun) this.since = 0; } if (s.bite) this.snap = 1; let got: Bug | null = null, d = Infinity;
    this.bugs.forEach((b, i) => { if (b.gone > 0) { b.gone -= dt; if (b.gone <= 0) { if (b.kind === 'sits') this.perch(i); else this.swarm(i, true); } return; }
      if (b.kind === 'flies') { b.flit += dt * b.fast; const t = b.flit, x = b.cx + Math.sin(t * 1.3 + b.seed * 9) * b.wide, z = b.cz + Math.sin(t * 0.9 + b.seed * 4) * b.wide, y = b.cy + 34 * Math.sin(t * 2.1 + b.seed * 7) + 9 * Math.sin(t * 7); if (Math.hypot(x - b.x, z - b.z) > 0.02) b.yaw = Math.atan2(x - b.x, z - b.z); b.x = x; b.y = y; b.z = z; if (Math.hypot(b.cx - m.x, b.cz - m.z) > 3200) this.swarm(i, true); }
      else if (b.flit > 0) { b.flit -= dt; b.y += 90 * dt; b.x += Math.sin(b.yaw) * 120 * dt; b.z += Math.cos(b.yaw) * 120 * dt; if (b.flit <= 0) b.gone = 3; return; }
      else { const q = Math.sin(this.clock * 0.7 + b.seed * 40); if (q > 0.6) { b.h = clamp(b.h + 2.2 * dt * Math.cos(b.yaw), b.tree!.tall * 0.15, b.tree!.tall * 0.7); b.a += (1.6 * dt * Math.sin(b.yaw)) / thick(b.tree!, b.h); this.settle(b); } if (this.tree === b.tree && this.reach(b) < m.L * 1.5 * (1 - 0.15 * Math.min(this.fled, 5)) && m.speed > this.wing.climb * 1.25) { b.flit = 1.4; this.fled++; this.say('bolted'); return; } }
      const k = this.reach(b); if (k < d) { d = k; got = b; } });
    if (!life.alive || !got) return; const b = got as Bug, near = this.state === 'air' && d < m.L * 0.75 + b.L * 0.5; if ((s.bite && d < this.span || near) && (this.state === 'cling' || this.state === 'air')) { b.gone = b.kind === 'sits' ? 4 : 2; this.snap = 1; this.fled = 0; life.eat(); this.news.push('ate'); } else if (s.bite) this.news.push('missed'); void r;
  }
  /** What to eat next: the nearest insect, and in the air one that lies ahead. It stays with one for a while, or the arrow would swing to and fro between two trees for ever. */
  target(): Bug | null { const m = this.me; let best: Bug | null = null, d = Infinity; for (const b of this.bugs) { if (b.gone > 0 || b.flit > 0 && b.kind === 'sits') continue; const k = Math.hypot(b.x - m.x, b.z - m.z), off = Math.abs(wrapAngle(Math.atan2(b.x - m.x, b.z - m.z) - m.yaw)), w = k + Math.max(0, b.y - m.y) * 1.5 + (this.state === 'air' ? off * 500 : 0) + (b === this.shun && this.shy > 0 ? 1600 : b === this.after ? -450 : 0); if (w < d) { d = w; best = b; } } return best; }

  private sit(q: Rival): void { const c = stem(q.tree, q.h), w = thick(q.tree, q.h); q.x = c.x + Math.sin(q.a) * w; q.y = c.y; q.z = c.z + Math.cos(q.a) * w; q.yaw = q.a + Math.PI; }
  /** The other grown ones live their own lives, and each drives the player off its own tree. */
  private others(dt: number, playing: boolean): void {
    const m = this.me, { life, rand: r } = this; for (const q of this.rivals) {
      q.timer -= dt; q.off = Math.max(0, q.off - dt); q.frill = damp(q.frill, q.mood === 'warns' || q.mood === 'charges' ? 1 : 0, 9, dt); const here = this.state === 'cling' && this.tree === q.tree && life.alive && playing && !this.calm && !this.storm, gap = this.h - q.h;
      if (q.mood === 'air') { const t = q.to!, e = stem(t, q.h), w = thick(t, q.h), a = Math.atan2(q.from.x - e.x, q.from.z - e.z), ex = e.x + Math.sin(a) * w, ez = e.z + Math.cos(a) * w; q.part = Math.min(1, q.part + dt / q.time); const u = q.part, x = lerp(q.from.x, ex, u), z = lerp(q.from.z, ez, u), dip = -0.16 * (q.from.y - e.y + 60) * Math.sin(Math.PI * u) * (u > 0.5 ? 1.25 : 1); q.x = x; q.z = z; q.y = lerp(q.from.y, e.y, u) + dip; q.yaw = Math.atan2(ex - q.from.x, ez - q.from.z); q.speed = 430; if (u >= 1) { q.tree = t; q.to = null; q.a = a; q.mood = 'climb'; q.up = 1; q.timer = 2 + 3 * r(); this.sit(q); } continue; }
      if (here && q.off <= 0 && q.mood !== 'warns' && q.mood !== 'charges' && Math.abs(gap) < q.tree.tall * 0.6) { q.mood = 'warns'; q.timer = 2.1 * mode.warn; this.news.push('rival'); }
      if (q.mood === 'warns') { q.speed = damp(q.speed, 0, 8, dt); q.a += wrapAngle(this.a - q.a) * (1 - Math.exp(-2 * dt)); q.up = gap > 0 ? 1 : -1; if (!here) { q.mood = 'rest'; q.timer = 2; q.off = 4; this.news.push('left'); } else if (q.timer <= 0) { q.mood = 'charges'; q.timer = 5; this.news.push('charge'); } }
      else if (q.mood === 'charges') { if (!here || q.timer <= 0) { q.mood = 'rest'; q.timer = 2; q.off = 5; this.news.push('left'); } else { q.up = gap > 0 ? 1 : -1; q.speed = damp(q.speed, 260, 5, dt); q.h += q.up * Math.min(q.speed * dt, Math.abs(gap)); q.a += wrapAngle(this.a - q.a) * (1 - Math.exp(-5 * dt)); if (Math.abs(gap) < (q.L + m.L) * 0.42) { q.mood = 'rest'; q.timer = 3; q.off = 9 * mode.peace; this.state = 'fall'; this.fell = 0; m.speed = 60; this.news.push('shoved'); } } }
      else if (q.mood === 'climb') { q.speed = damp(q.speed, 90, 5, dt); q.h = clamp(q.h + q.up * q.speed * dt, q.tree.tall * 0.2, q.tree.tall * 0.78); q.a += dt * 0.25 * Math.sin(this.clock * 0.4 + q.seed * 9); if (q.timer <= 0 || q.h >= q.tree.tall * 0.77) { q.mood = 'rest'; q.timer = 3 + 7 * r(); } }
      else { q.speed = damp(q.speed, 0, 9, dt); if (q.timer <= 0) { if (q.h < q.tree.tall * 0.6) { q.mood = 'climb'; q.up = 1; q.timer = 9; } else { const all = [...around(q.x, q.z, 1300)].filter((t) => t !== q.tree && t !== this.tree && !t.fall && t.kind !== 'young' && !this.rivals.some((o) => o.tree === t || o.to === t) && Math.hypot(t.x - q.x, t.z - q.z) > 300), t = all[Math.floor(r() * all.length)], far = t ? Math.hypot(t.x - q.x, t.z - q.z) : 0, h = t ? q.y - far / 3 - t.foot : 0; if (t && h > t.tall * 0.12) { q.from = { x: q.x, y: q.y, z: q.z }; q.to = t; q.h = Math.min(h, t.tall * 0.7); q.part = 0; q.time = far / 430; q.mood = 'air'; continue; } q.timer = 4; } } }
      this.sit(q);
    }
  }
  /** Who can be reached by the hunter: nobody on a stem higher than its mouth. */
  get low(): boolean { const m = this.me; return this.life.alive && !this.calm && (this.state === 'ground' || (this.state === 'cling' || this.state === 'fall') && m.y - rift(m.x, m.z) < 62); }
  private hunter(dt: number, playing: boolean): void {
    const p = this.prowler, m = this.me, L = p.L, d = Math.hypot(m.x - p.x, m.z - p.z), to = Math.atan2(m.x - p.x, m.z - p.z), off = Math.abs(wrapAngle(to - p.yaw)), low = this.low && playing && this.life.grace <= 0; p.timer -= dt; p.off = Math.max(0, p.off - dt); p.jaw = damp(p.jaw, 0, 6, dt); let want = p.yaw, v = 0, nod = 0, look = 0;
    if (p.mood === 'roam' || p.mood === 'sniff') {
      // It follows its nose from tree to tree, and keeps to the part of the woods where the player is, but out of its way.
      if (p.mood === 'sniff') { nod = -0.8 + 0.2 * Math.sin(this.clock * 5); look = 0.4 * Math.sin(this.clock * 1.7); if (p.timer <= 0) { p.mood = 'roam'; const a = this.rand() * 6.283, far = d > 2600 ? 700 : 500 + 900 * this.rand(), x = d > 2600 ? m.x : p.x, z = d > 2600 ? m.z : p.z; for (let i = 0; i < 12; i++) { const q = { x: clamp(x + Math.sin(a + i) * far, LAND.west, LAND.east), z: z + Math.cos(a + i) * far }; if (inland(q.x, q.z) > 130 && inland(q.x, q.z) < 2600) { p.goal = q; break; } } p.timer = 22; } }
      else { want = Math.atan2(p.goal.x - p.x, p.goal.z - p.z); v = L * 0.55; look = 0.3 * Math.sin(this.clock * 0.9); if (Math.hypot(p.goal.x - p.x, p.goal.z - p.z) < 90 || p.timer <= 0) { p.mood = 'sniff'; p.timer = 3 + 3 * this.rand(); } }
      if (low && p.off <= 0 && d < 850 * mode.sight && (off < 1.3 || d < 260)) { p.mood = 'chase'; p.ran = 0; this.news.push('seen'); }
    } else if (p.mood === 'chase') { p.ran += dt; want = to; v = 260 * smooth(0, 0.8, p.ran); if (!low || p.ran > 14) { p.mood = 'search'; p.timer = 3.5; this.news.push('lost'); } else if (d < L * 0.5 + m.L * 0.5 && off < 0.6) { p.mood = 'aim'; p.timer = 0.55 * mode.warn; this.news.push('aims'); } }
    else if (p.mood === 'aim') { want = to; v = 60; p.jaw = 1; nod = 0.2; if (p.timer <= 0) { p.mood = 'snap'; p.timer = 0.22; } }
    else if (p.mood === 'snap') { v = 330; p.jaw = 0.8; nod = -0.6; if (p.timer <= 0) { const x = p.x + Math.sin(p.yaw) * L * 0.44, z = p.z + Math.cos(p.yaw) * L * 0.44; if (this.low && Math.hypot(m.x - x, m.z - z) < L * 0.13 + m.L * 0.35) { const b = this.life.bite(); if (b !== 'safe') { this.news.push(b === 'dead' ? 'dead' : 'bitten'); p.off = 12 * mode.peace; p.mood = 'search'; p.timer = 3; } else p.mood = 'chase'; } else p.mood = 'chase'; } }
    else { look = Math.sin(this.clock * 2.2); nod = 0.5; if (p.timer <= 0) { p.mood = 'sniff'; p.timer = 2; p.off = Math.max(p.off, 9 * mode.peace); } }
    const need = wrapAngle(want - p.yaw); p.turn = damp(p.turn, clamp(need * 2.6, -2, 2), 6, dt); p.yaw = wrapAngle(p.yaw + p.turn * dt); p.speed = damp(p.speed, v * (Math.abs(need) > 1.3 ? 0.35 : 1), 4, dt); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; p.nod = damp(p.nod, nod, 5, dt); p.look = damp(p.look, look, 5, dt);
    for (const t of around(p.x, p.z, 110)) { const dx = p.x - t.x, dz = p.z - t.z, e = Math.hypot(dx, dz) || 1, q = thick(t, 20) + L * 0.17; if (e < q) { p.x = t.x + (dx / e) * q; p.z = t.z + (dz / e) * q; p.yaw = wrapAngle(p.yaw + (Math.sin(Math.atan2(dx, dz) - p.yaw) > 0 ? 1 : -1) * dt * 2); } } const s = shore(p.x) - 60; if (p.z > s) { p.z = s; if (p.mood === 'roam') p.timer = 0; }
  }
  /** Whoever stays in the lake is noticed. */
  private water(dt: number, playing: boolean): void {
    const q = this.lurker, m = this.me, swim = this.state === 'swim' && this.life.alive && playing && !this.calm; if (!q.on) { if (swim && this.wet > 2.5 * mode.warn && rift(m.x, m.z) < -60) { const a = Math.atan2(0, 1) + (this.rand() - 0.5) * 1.6; q.x = m.x + Math.sin(a) * 760; q.z = m.z + Math.cos(a) * 760; q.yaw = a + Math.PI; q.on = true; q.near = 0; q.speed = 60; this.news.push('stirs'); } return; }
    const d = Math.hypot(m.x - q.x, m.z - q.z), to = Math.atan2(m.x - q.x, m.z - q.z), shallow = rift(q.x + Math.sin(q.yaw) * 90, q.z + Math.cos(q.yaw) * 90) > -26, hunts = swim && !shallow; q.near = damp(q.near, hunts ? 1 : 0, 1.5, dt); q.yaw = wrapAngle(q.yaw + clamp(wrapAngle((hunts ? to : to + Math.PI) - q.yaw) * 2, -1.5, 1.5) * dt); q.speed = damp(q.speed, hunts ? 125 : shallow ? 25 : 70, 2, dt); q.x += Math.sin(q.yaw) * q.speed * dt; q.z += Math.cos(q.yaw) * q.speed * dt;
    if (hunts && d < q.L * 0.45 && this.life.grace <= 0) { this.life.die(); this.news.push('drowned'); } if (!swim && d > 1500) q.on = false;
  }
  /** A grown one goes back and forth over the cove. */
  private cross(t: Tree, flew = true): void { if (!this.life.adult) return; const side = t.x < COVE.x ? -1 : 1; if (side === this.bank) return; this.bank = side; if (flew && this.crossed < CROSSINGS) { this.crossed++; if (this.crossed < CROSSINGS) this.news.push('crossed'); else { this.news.push('done'); this.blow(); } } }
  /** The stem to make for on the other side. */
  get far(): Tree | null { if (this.storm) return this.life.legacy ? null : this.step(); if (!this.life.adult || this.crossed >= CROSSINGS) return null; return this.over(-this.bank as 1 | -1); }
  /** A good stem on that side of the cove. */ private over(side: 1 | -1): Tree { const x = COVE.x + side * 1400; return TREES.filter((t) => t.kind !== 'young' && !t.fall && Math.sign(t.x - COVE.x) === side).sort((p, q) => Math.hypot(p.x - x, p.z + 450) - Math.hypot(q.x - x, q.z + 450))[0]; }
  private told = -9; private say(n: Say): void { if (this.clock - this.told > 1.5) { this.told = this.clock; this.news.push(n); } }
}
