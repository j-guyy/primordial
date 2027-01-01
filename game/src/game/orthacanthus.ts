import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { Basin, near, Roamer, type Me, type Shark, type Spot } from './basin.ts';
import { STILL, type Runner, type Wish } from './dimetrodon.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import type { Mite, PoolGame } from './pool-game.ts';
import { JOINED, LAST, middle, PARTED, POOLS, redbed, type Bed } from './redbed.ts';

/**
 * The life of Orthacanthus, the river shark. A pup hunts young fish in a stream, between water deep enough for its own elders and water so shallow that something on the
 * bank can reach it. Half grown, it must be in the right pool when the river falls apart. Nearly grown, it has the last pool, but hardly any air in it. Grown, it rides
 * the flood past everybody who stands in it. No graphics here.
 */
export const ORTHACANTHUS_STAGES: Stage[] = [{ name: 'Pup', length: 36, food: 10 }, { name: 'Half grown', length: 82, food: 7 }, { name: 'Nearly grown', length: 138, food: 5 }, { name: 'Grown', length: 182, food: 0 }];
export type Tell = 'caught' | 'missed' | 'elder' | 'elderaims' | 'lost' | 'dead' | 'hurt' | 'bank' | 'bankaims' | 'bankmiss' | 'snatched' | 'grown' | 'sinking' | 'closing' | 'parted' | 'stranded' | 'free' | 'dried' | 'shut' | 'shark' | 'sharkaims' | 'sharkbite' | 'sharkdead' | 'horns' | 'turning' | 'breathless' | 'fresh' | 'gasping' | 'stifled' | 'rain' | 'flood' | 'gate' | 'watched' | 'grabbed' | 'grabdead' | 'past' | 'log' | 'logdead' | 'done';
/** The stream from the side pool: where it begins and ends, and where a pup lives. */ export const STREAM = { from: -1480, to: -690, z: 430 };
/** Those that stand in the flood: how far along the river, how far from its middle, and the length of their reach. */
export interface Gate { body: Roamer; /** Of two, which side it keeps to. */ side: number; reach: number; /** It looks at the water, or swallows what it has. */ watch: boolean; timer: number; snap: number; done: boolean }
/** Where the ride ends, at the mouth of the channel. */ export const SEA = 2900; export const START = -2900;
/** How fast the flood runs, in cm a second. */ export const RUSH = 76;

export class Orthacanthus implements PoolGame {
  readonly basin: Basin; readonly life: Life; readonly bed: Bed; readonly news: Tell[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 36, speed: 0, turn: 0, stamina: 1, depth: 0, snap: 0, dart: 0, /** 1 while it lies on the mud. */ dry: 0 };
  readonly dens = []; readonly bugs = []; readonly drops = []; runners: Runner[] = []; fry: Mite[] = []; drift: Roamer[] = []; logs: { x: number; z: number; yaw: number; L: number; lane: number }[] = []; calm = false; elder: Shark | null = null; gates: Gate[] = []; air = 1; flow = 0; /** Seconds it has lain on the mud. */ lain = 0; private bank = 0; private strike: { way: number; timer: number; x: number; z: number } | null = null; private rand: () => number; private wait = 0; private told = new Set<Tell>(); private hit = 0; private tell_ = 0; /** How often it has run into horns, and how long it has circled, since its last meal. Whoever is circled for long gets slower. */ horned = 0; private round = 0; /** Where a new try on the flood begins: the start, or half way once that is passed. */ private from = START; /** Tries on the flood that failed. Those that fish there grow careless after a few. */ private tries = -1;
  constructor(life: Life, bed: Bed = redbed, seed = 1) { this.life = life; this.bed = bed; this.basin = new Basin(bed, 477 + seed); this.rand = rng(511 + seed); }
  get stage(): number { return this.life.stage; }
  get others(): Roamer[] { return this.stage === 3 ? this.gates.map((g) => g.body) : this.drift; }
  /** How near it is to being snapped up from the bank. */ get risk(): number { return this.bank; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.47, z: m.z + Math.cos(m.yaw) * m.L * 0.47 }; }
  private once(w: Tell): void { if (!this.told.has(w)) { this.told.add(w); this.news.push(w); } }
  /** The pool somebody is in, or the one that is nearest. */ pool(at: Spot = this.me): number { return [0, 1, 2].sort((a, b) => near(POOLS[a], at) / POOLS[a].r - near(POOLS[b], at) / POOLS[b].r)[0]; }

  begin(): void {
    const { life, me, basin: B } = this; life.restart(); this.news.length = 0; this.told.clear(); const S = life.stage; if (S === 3) life.grace = Math.min(life.grace, 4); const at = S === 0 ? { x: -1180, z: 430, yaw: 1.6 } : S === 1 ? { x: POOLS[1].x, z: POOLS[1].z + 60, yaw: 0 } : S === 2 ? { x: POOLS[0].x - 100, z: POOLS[0].z, yaw: 1 } : { x: middle(this.from), z: this.from, yaw: 0 };
    B.season(S === 1 ? 0 : S); B.rate = 1.6; if (S === 1) { B.goal = PARTED; B.rate = 0.62; } if (S === 3) { B.level = B.goal = JOINED - 4; } Object.assign(me, { ...at, L: life.now.length, speed: 0, turn: 0, stamina: 1, snap: 0, dart: 0, dry: 0 }); this.air = 1; this.flow = S === 3 ? 0.05 : 0; this.lain = this.bank = 0; this.strike = null; this.wait = 5; this.hit = this.round = this.horned = 0; this.stock(); if (S === 3) for (const g of this.gates) { g.done = g.body.z < this.from; g.reach *= lerp(1, 0.4, smooth(2, 13, this.tries + 1)); } else this.from = START; this.tries = S === 3 ? this.tries + 1 : -1; this.depth();
  }
  private depth(): void { const { me } = this; me.depth = this.basin.depth(me.x, me.z); me.y = this.bed(me.x, me.z) + Math.max(me.L * 0.06, Math.min(me.depth * 0.5, me.depth - me.L * 0.09)); }
  private stock(): void {
    const S = this.stage, r = this.rand; this.fry = []; this.drift = []; this.logs = []; this.runners = []; this.elder = null; this.gates = [];
    if (S === 0) { for (let i = 0; i < 18; i++) this.fry.push(this.spawn({ L: 4.5 + 2 * r() } as Mite, Math.floor(i / 6))); this.elder = { x: -760, y: 0, z: 440, yaw: -1.5, L: 168, speed: 40, turn: 0, jaw: 0, mood: 'cruise', timer: 0, off: 6 * mode.peace, pool: 0, lane: -1, aim: { x: 0, z: 0 }, prey: null, bit: false, gone: 0 }; this.runners = [{ shark: this.elder, pass: 1, told: false }]; const e = this.basin.eryops[3]; e.x = -1010; e.z = 250; e.yaw = 0.2; e.home = { x: e.x, z: e.z }; }
    if (S === 1) for (let i = 0; i < 9; i++) this.drift.push(this.settle(new Roamer('trimerorhachis', 24 + 8 * r(), { x: 0, z: 0 }, i * 0.31), [1, 1, 1, 0, 0, 0, 2, 2, 2][i]));
    if (S === 2) for (let i = 0; i < 4; i++) this.drift.push(this.settle(new Roamer('diplocaulus', 92 + 12 * r(), { x: 0, z: 0 }, i * 0.31), 0));
    if (S === 3 && !this.life.legacy) this.stand();
  }
  private spawn(f: Mite, group = Math.floor(this.rand() * 3)): Mite { const x = lerp(STREAM.from + 90, STREAM.to - 60, (group + 0.5) / 3) + (this.rand() - 0.5) * 90; return Object.assign(f, { x, z: 430 + (this.rand() - 0.5) * 60, high: 12, yaw: this.rand() * 6.28, phase: group * 2.1 + this.rand() * 0.6, gone: 0, rate: 1 }); }
  private settle(q: Roamer, pool: number): Roamer { const p = POOLS[pool]; for (let i = 0; i < 50; i++) { const a = this.rand() * 6.28, d = p.r * (0.2 + 0.5 * this.rand()), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d * p.long; if (this.bed(x, z) < (pool ? p.low * 0.35 : LAST - 62) && near({ x, z }, this.me) > 260) { q.x = x; q.z = z; break; } q.x = p.x; q.z = p.z; } q.home = { x: p.x, z: p.z }; q.goal = { x: q.x, z: q.z }; q.gone = 0; q.mood = 'rest'; q.timer = 1 + 3 * this.rand(); q.afloat = true; q.y = this.bed(q.x, q.z) + q.L * 0.08; return q; }
  /** Five that fish in the flood, where the river runs over its bars. */
  private stand(): void {
    // One alone can be passed on the other side. Where two stand, nobody gets by until both have their heads down.
    const at: [z: number, side: number][] = [[-2250, 0], [-1480, -1], [-1480, 1], [-640, 0], [690, 0], [1450, -1], [1450, 1], [2280, -1], [2280, 1]];
    this.gates = at.map(([z, side], i) => { const b = new Roamer('dimetrodon', 270 + (i * 17) % 40, { x: middle(z), z }, i * 0.23); let low = 1e9, x = b.x; if (side) x = middle(z) + side * 165; else { for (let o = -420; o <= 420; o += 20) { const h = this.bed(middle(z) + o, z); if (h < low) { low = h; x = middle(z) + o; } } x = clamp(x + (i % 2 ? 85 : -85), middle(z) - 420, middle(z) + 420); } b.x = x; b.yaw = Math.PI + (side ? side * 0.25 : i % 2 ? 0.3 : -0.3); b.y = this.bed(b.x, b.z); return { body: b, side, reach: 185, watch: true, timer: 2 + (side ? 0 : i * 0.7), snap: 0, done: false }; });
    this.logs = [0, 1, 2].map((i) => ({ x: 0, z: START - 500 - i * 900, yaw: 1.2, L: 300, lane: (i - 1) * 190 })); }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, basin: B } = this, S = this.stage; B.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing; me.snap = Math.max(0, me.snap - dt); this.swim(dt, alive ? h : STILL, alive); const seen: Me = { ...me, hidden: false, safe: !alive || life.grace > 0 || me.dry > 0.5 };
    B.update(dt, seen, { sharks: S === 1 && !this.calm }); if (!alive) { this.depth(); return; }
    for (const t of B.told) if (t.who === 'orthacanthus' && S === 1) { if (t.what === 'seen') this.news.push('shark'); if (t.what === 'aims') this.news.push('sharkaims'); if (t.what === 'lost') this.news.push('lost'); if (t.what === 'bite') { const b = life.bite(); if (b !== 'safe') this.news.push(b === 'dead' ? 'sharkdead' : 'sharkbite'); } }
    if (S === 0) this.stream(dt, h); else if (S === 1) this.parting(dt, h); else if (S === 2) this.last(dt, h); else this.ride(dt, h);
    if (!life.adult && life.grow()) { this.begin(); this.news.push('grown'); if (life.stage === 1) this.news.push('sinking'); if (life.stage === 3) this.news.push('rain'); } this.depth();
  }
  private swim(dt: number, h: Wish, on: boolean): void {
    const { me } = this, L = me.L, S = this.stage, D = this.basin.depth(me.x, me.z), hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw), dry = D < L * 0.085; me.dry = damp(me.dry, dry ? 1 : 0, 6, dt); me.dart = Math.max(0, me.dart - dt);
    const run = h.run && hard > 0.1 && me.stamina > 0.04 && (S !== 2 || this.air > 0.06); me.stamina = clamp(me.stamina + dt * (run ? -1 / (S === 0 ? 2.4 : 3.2) : 1 / 4.2)); const quick = lerp(1.7, 0.95, smooth(36, 180, L)), drag = dry ? 0.16 : 1, full = L * quick * (run ? 2.05 : 1) * drag, rate = lerp(4.4, 2.1, smooth(36, 180, L)) * (dry ? 0.4 : 1) * (me.dart > 0 ? 0.35 : 1);
    me.turn = damp(me.turn, hard > 0.1 ? clamp(need * 4.5, -rate, rate) : 0, 9, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, full * hard * (Math.abs(need) > 1.5 ? 0.4 : 1), dry ? 9 : 4.5, dt); const v = me.speed + (me.dart > 0 ? L * 3.3 : 0);
    let vx = Math.sin(me.yaw) * v, vz = Math.cos(me.yaw) * v; if (S === 3 && this.flow > 0) { const c = RUSH * this.flow * smooth(4, 30, D) * (h.hold && me.stamina > 0.03 ? 0.16 : 1); if (h.hold && on) me.stamina = clamp(me.stamina - dt * (1 / 4.2 - 1 / 30)); vz = vz * (run ? 0.55 : 0.34) + c; }
    const x = me.x + vx * dt, z = me.z + vz * dt, d = this.basin.level - this.bed(x, z), low = S === 1 && !dry ? L * 0.03 : S === 1 ? -14 : L * (S === 3 ? 0.1 : 0.12); if (d > low || d > D) { me.x = x; me.z = z; } else if (this.basin.level - this.bed(x, me.z) > low) me.x = x; else if (this.basin.level - this.bed(me.x, z) > low) me.z = z; else me.speed *= 0.6;
    me.z = clamp(me.z, S === 3 ? START - 120 : -2700, S === 3 ? SEA + 400 : 2700); if (S === 0) { me.x = clamp(me.x, STREAM.from, STREAM.to + 60); me.z = clamp(me.z, 220, 660); } for (const o of this.basin.eryops) { const e = near(me, o), room = o.L * 0.15 + L * 0.12; if (e < room && e > 1) { me.x += ((me.x - o.x) / e) * (room - e); me.z += ((me.z - o.z) / e) * (room - e); } }
  }
  private lunge(h: Wish): boolean { const { me } = this; if (!h.bite || me.snap > 0) return false; me.snap = 0.7; me.dart = 0.26; this.hit = 1; return true; }

  /** A pup: fish flee along the stream and are caught where it ends, or against its banks. */
  private stream(dt: number, h: Wish): void {
    const { me, life } = this, L = me.L, m = this.mouth, B = this.basin; this.lunge(h);
    const mid = [0, 1, 2].map((g) => { const l = this.fry.filter((f) => f.gone <= 0 && Math.floor(f.phase / 2.1) % 3 === g); return l.length ? { x: l.reduce((s, f) => s + f.x, 0) / l.length, z: l.reduce((s, f) => s + f.z, 0) / l.length } : null; });
    for (const f of this.fry) {
      if (f.gone > 0) { if ((f.gone -= dt) <= 0) this.spawn(f); continue; } const d = near(f, me), c = mid[Math.floor(f.phase / 2.1) % 3] ?? f, D = B.depth(f.x, f.z), fear = smooth(L * 2.6 * lerp(1, mode.sight, 0.5), L * 0.8, d) * (me.speed > L * 0.6 || me.dart > 0 ? 1 : 0.55), t = B.clock * 1.3 + f.L * 9; let x = 0.5 * Math.sin(t) + (c.x - f.x) * 0.018, z = 0.5 * Math.cos(t * 0.8) + (c.z - f.z) * 0.018; x += ((f.x - me.x) / (d || 1)) * fear * 4; z += ((f.z - me.z) / (d || 1)) * fear * 4;
      for (let a = 0; a < 6.2; a += 1.05) { const s = Math.sin(a), k = Math.cos(a), w = smooth(20, 8, B.depth(f.x + s * 22, f.z + k * 22)); x -= s * w * 2.6; z -= k * w * 2.6; } const want = Math.atan2(x, z), fast = 14 + fear * 120 * smooth(5, 16, D) * lerp(0.42, 1, f.rate); f.rate = damp(f.rate, fear > 0.3 ? 0 : 1, fear > 0.3 ? 0.7 : 0.3, dt); // it tires while it is chased
      f.yaw = wrapAngle(f.yaw + clamp(wrapAngle(want - f.yaw) * 7, -7, 7) * dt); const nx = f.x + Math.sin(f.yaw) * fast * dt, nz = f.z + Math.cos(f.yaw) * fast * dt; if (B.depth(nx, nz) > 7 && nx > STREAM.from + 15 && nx < STREAM.to + 40) { f.x = nx; f.z = nz; } f.high = clamp(D * 0.45, 3, 18);
      if (this.hit > 0 && near(f, m) < L * 0.2 + f.L * 0.5) { this.hit = 0; f.gone = 6 + 6 * this.rand(); life.eat(); this.news.push('caught'); }
    } if (this.hit > 0 && me.dart <= 0) { this.hit = 0; this.news.push('missed'); } this.cannibal(dt); this.shore(dt);
  }
  /** One of its own elders comes up the stream, as far as the water carries it. */
  private cannibal(dt: number): void {
    const s = this.elder!, { me, life } = this, L = s.L, d = near(s, me), B = this.basin; s.timer -= dt; s.off = Math.max(0, s.off - dt); s.jaw = Math.max(0, s.jaw - dt * 2.4); const open = me.depth > 19 && life.grace <= 0 && !this.calm; let want = s.yaw, fast = L * 0.34, rate = 1.5;
    if (s.mood === 'cruise') { const x = s.lane < 0 ? STREAM.from + 130 : STREAM.to + 260; if (Math.abs(s.x - x) < 80) s.lane = -s.lane; want = Math.atan2(x - s.x, 430 - s.z); if (open && s.off <= 0 && d < 330 * mode.sight) { s.mood = 'hunt'; s.timer = 8; this.news.push('elder'); } }
    else if (s.mood === 'hunt') { want = Math.atan2(me.x - s.x, me.z - s.z); fast = L * 0.62; rate = 2.2; if (!open || s.timer <= 0) { s.lain = (s.lain ?? 0) + dt; if (s.lain > 0.8 || s.timer <= 0) { s.mood = 'cruise'; s.off = 7 * mode.peace; s.lane = me.x > s.x ? -1 : 1; this.news.push('lost'); } } else { s.lain = 0; if (d < L * 1.1 && Math.abs(wrapAngle(want - s.yaw)) < 0.4) { s.mood = 'aim'; s.timer = 0.65 * mode.warn; this.news.push('elderaims'); } } }
    else if (s.mood === 'aim') { if (s.timer > 0.25) s.aim = { x: me.x, z: me.z }; want = Math.atan2(s.aim.x - s.x, s.aim.z - s.z); fast = L * 0.1; rate = 3.5; s.jaw = Math.max(0.5, s.jaw); if (s.timer <= 0) { s.mood = 'rush'; s.timer = 0.6; s.bit = false; s.yaw = want; } }
    else { fast = L * 2.3; rate = 0.5; s.jaw = 1; const m = { x: s.x + Math.sin(s.yaw) * L * 0.47, z: s.z + Math.cos(s.yaw) * L * 0.47 }; if (!s.bit && open && near(m, me) < L * 0.06 + me.L * 0.32) { s.bit = true; life.die(); this.news.push('dead'); } if (s.timer <= 0) { s.mood = 'cruise'; s.off = 7 * mode.peace; } }
    const D = (a: number) => B.depth(s.x + Math.sin(a) * L * 0.5, s.z + Math.cos(a) * L * 0.5), need = s.mood === 'rush' ? 19 : 25; if (D(want) < need) for (let i = 1; i < 8; i++) { const q = i * 0.35; if (D(want + q) > need) { want += q; break; } if (D(want - q) > need) { want -= q; break; } } if (D(s.yaw) < need) fast = Math.min(fast, L * (s.mood === 'rush' ? 0.3 : 0.12));
    s.turn = damp(s.turn, clamp(wrapAngle(want - s.yaw) * 2.6, -rate, rate), 6, dt); s.yaw = wrapAngle(s.yaw + s.turn * dt); s.speed = damp(s.speed, fast, s.mood === 'rush' ? 12 : 3, dt); s.x += Math.sin(s.yaw) * s.speed * dt; s.z = damp(s.z + Math.cos(s.yaw) * s.speed * dt, 430, 0.35, dt); const g = this.bed(s.x, s.z), deep = B.level - g; s.y = g + Math.max(L * 0.07, Math.min(deep * 0.45, deep - L * 0.06));
  }
  /** Who stays at the very edge is seen from the bank. */
  private shore(dt: number): void {
    const { me, life } = this, e = this.basin.eryops[3]; e.mood = 'led'; e.ease(dt); this.bank = clamp(this.bank + dt * (me.depth < 15 && life.grace <= 0 && !this.calm ? 1 / (2.6 * mode.warn) : -0.6)); if (this.bank > 0.35) this.once('bank'); e.crouch = 1; if (this.bank <= 0) this.told.delete('bank');
    if (this.strike) { const k = this.strike; k.timer -= dt; e.yaw += wrapAngle(Math.atan2(k.x - e.x, k.z - e.z) - e.yaw) * Math.min(1, dt * 7); e.jaw = k.timer > 0 ? 1 : 0; if (k.timer <= 0) { this.strike = null; this.bank = 0; if (near(k, me) < me.L * 0.62 && me.depth < 22) { life.die(); this.news.push('snatched'); } else this.news.push('bankmiss'); } return; }
    // It keeps level with whoever swims along the edge, on that one's side.
    const side = me.z < 430 ? -1 : 1; let z = 430; for (let i = 0; i < 30 && this.basin.depth(me.x, z) > -4; i++) z += side * 12; const to = { x: me.x, z: z + side * 34 }, d = near(e, to); if (d > 30) { const a = Math.atan2(to.x - e.x, to.z - e.z); e.yaw += wrapAngle(a - e.yaw) * Math.min(1, dt * 2.5); e.speed = damp(e.speed, Math.min(75, d), 3, dt); e.x += Math.sin(e.yaw) * e.speed * dt; e.z += Math.cos(e.yaw) * e.speed * dt; } else { e.speed = damp(e.speed, 0, 6, dt); e.yaw += wrapAngle(Math.atan2(me.x - e.x, me.z - e.z) - e.yaw) * Math.min(1, dt * 3); } e.y = this.bed(e.x, e.z);
    if (this.bank >= 1 && near(e, me) < e.L * 0.75 + me.L) { this.strike = { way: 0, timer: 0.55 * mode.warn, x: me.x, z: me.z }; this.news.push('bankaims'); }
  }

  /** Small amphibians of a pool: they rest, swim a little, and make off when a shark comes near. */
  private flee(q: Roamer, dt: number, fast: number, sees: number): void {
    const { me } = this, B = this.basin; q.ease(dt); q.timer -= dt; const d = near(q, me), afraid = d < sees && (me.speed > me.L * 0.5 || me.dart > 0 || d < sees * 0.5); if (afraid) { q.go(dt, this.bed, B.level, Math.atan2(q.x - me.x, q.z - me.z) + 0.5 * Math.sin(B.clock + q.seed * 9), fast, 4); q.timer = 1; } else if (q.timer > 0) q.go(dt, this.bed, B.level, Math.atan2(q.goal.x - q.x, q.goal.z - q.z), near(q, q.goal) < 30 ? 0 : q.L * 0.5, 1.6); else { const a = this.rand() * 6.28; q.goal = { x: q.home.x + Math.sin(a) * 210 * this.rand(), z: q.home.z + Math.cos(a) * 260 * this.rand() }; q.timer = 3 + 5 * this.rand(); }
  }
  /** Half grown: every pool has something, none has enough, and the ways between them close. */
  private parting(dt: number, h: Wish): void {
    const { me, life, basin: B } = this, L = me.L, m = this.mouth; this.lunge(h); const gap = B.level - PARTED; if (gap < 30) this.once('closing'); if (gap < 7) this.once('parted'); for (const q of this.drift) { if (q.gone > 0) continue; this.flee(q, dt, 118, L * 2.1); if (this.hit > 0 && near(q, m) < L * 0.2 + q.L * 0.35) { this.hit = 0; q.gone = 1e9; life.eat(); this.news.push('caught'); } } if (this.hit > 0 && me.dart <= 0) { this.hit = 0; this.news.push('missed'); }
    if (me.dry > 0.6) { this.lain += dt; this.once('stranded'); if (this.lain > 14 * mode.warn) { life.die(); this.news.push('dried'); } } else if (this.lain > 0) { this.lain = Math.max(0, this.lain - dt * 2); if (!this.lain && this.told.delete('stranded')) this.news.push('free'); }
    if (gap < 2 && !this.calm) { const p = this.pool(); if (!this.drift.some((q) => q.gone <= 0 && this.pool(q) === p)) { if (p) { this.wait += dt; if (this.wait > 12) { life.die(); this.news.push('shut'); } } else this.drift.push(this.settle(new Roamer('trimerorhachis', 30, { x: 0, z: 0 }, this.rand()), 0)); } }
  }
  /** How many are left to eat in a pool. */ left(p: number): number { return this.drift.filter((q) => q.gone <= 0 && this.pool(q) === p).length; }
  /** Nearly grown: the water is warm and stale. Every rush costs air that only comes back in the deep, cool middle. */
  private last(dt: number, h: Wish): void {
    const { me, life } = this, L = me.L, m = this.mouth, deep = smooth(70, 128, me.depth); const back = lerp(-0.012, 0.15, deep) * (me.speed > L * 1.3 ? -0.3 : 1); this.air = clamp(this.air + dt * back - (h.run && me.speed > L ? dt * 0.1 : 0)); if (this.lunge(h)) this.air -= 0.2; if (this.air < 0.3) this.once('breathless'); if (this.air > 0.6 && this.told.delete('breathless')) this.news.push('fresh');
    if (this.air <= 0) { this.air = 0; this.lain += dt; this.once('gasping'); if (this.lain > 7 * mode.warn) { life.die(); this.news.push('stifled'); } } else { this.lain = Math.max(0, this.lain - dt); this.told.delete('gasping'); }
    for (const q of this.drift) {
      if (q.gone > 0) { if ((q.gone -= dt) <= 0) this.settle(q, 0); continue; } const d = near(q, me), to = Math.atan2(me.x - q.x, me.z - q.z), off = Math.abs(wrapAngle(to - q.yaw)); if (d < L * 2.1 && q.mood !== 'bolt') { q.ease(dt); this.round += dt; const rate = 1.05 * lerp(0.9, 1 / mode.warn, 0.5) * lerp(1, 0.4, Math.max(smooth(2, 7, this.horned), smooth(14, 50, this.round))); q.yaw = wrapAngle(q.yaw + clamp(wrapAngle(to - q.yaw) * 3, -rate, rate) * dt); q.turn = 0; q.speed = damp(q.speed, 4, 4, dt); q.goal = { x: q.x, z: q.z }; this.once('turning'); } else if (q.mood === 'bolt') { q.timer -= dt; q.go(dt, this.bed, this.basin.level, Math.atan2(q.home.x - q.x, q.home.z - q.z) + 1, 95, 3); if (q.timer <= 0) q.mood = 'rest'; } else this.flee(q, dt, 60, 0); q.y = this.bed(q.x, q.z) + q.L * 0.07; q.afloat = true; { const room = q.L * 0.22 + L * 0.16; if (d < room && d > 1 && me.dart <= 0) { me.x += ((me.x - q.x) / d) * (room - d); me.z += ((me.z - q.z) / d) * (room - d); } }
      if (this.hit > 0 && near(q, m) < L * 0.15 + q.L * 0.34) { this.hit = 0; if (off < 1.15) { this.horned++; this.news.push('horns'); if (this.horned % 4 === 0) { q.mood = 'bolt'; q.timer = 3.5; } this.air -= 0.15; me.speed *= -0.3; me.dart = 0; me.snap = 1.5; } else { q.gone = 9; this.round = this.horned = 0; life.eat(); this.news.push('caught'); } }
    } if (this.hit > 0 && me.dart <= 0) { this.hit = 0; this.news.push('missed'); }
    for (const a of this.basin.adults) { const b = a.body; if (me.depth < 60 && near(b, me) < b.L * 0.75) this.once('bank'); } // others fish along the shore
  }

  /** The gate ahead. */ get ahead(): Gate | null { return this.gates.find((g) => !g.done) ?? null; }
  /** Grown: with the flood to the sea, past dead trees and everybody who fishes in it. */
  private ride(dt: number, h: Wish): void {
    const { me, life, basin: B } = this, L = me.L; for (const g of this.gates) { const b = g.body; b.ease(dt); b.crouch = 0.35; b.y = this.bed(b.x, b.z); } if (life.legacy) { this.flow = Math.max(0, this.flow - dt * 0.2); return; } this.flow = Math.min(1, this.flow + dt * 0.16); if (this.flow > 0.4) this.once('flood'); B.goal = JOINED - 4;
    for (const g of this.gates) {
      const b = g.body, dz = b.z - me.z, d = near(b, me); g.timer -= dt; if (!g.done && dz < -230) { g.done = true; this.news.push('past'); if (b.z > -700 && b.z < 0) this.from = b.z + 240; } if (!g.done && dz < 900 && dz > 0 && g === this.ahead) { if (this.tell_ !== g.body.z) { this.tell_ = g.body.z; this.news.push('gate'); } }
      if (g.snap > 0) { g.snap -= dt; b.jaw = 1; b.nod = -0.4; const at = this.strike!; if (at) { b.yaw += wrapAngle(Math.atan2(at.x - b.x, at.z - b.z) - b.yaw) * Math.min(1, dt * 6); if (g.snap <= 0) { b.nod = -1.3; if (near(at, me) < L * 0.5 && me.dart <= 0) { const r = life.bite(); if (r !== 'safe') this.news.push(r === 'dead' ? 'grabdead' : 'grabbed'); me.z += 70; } g.watch = false; g.timer = 3.6; this.strike = null; } } else g.snap = 0; continue; }
      // While it watches, it wades along the bar to stay in front of whoever comes.
      { const c = middle(b.z), to = clamp(me.x + g.side * 150, c - 620 + (g.side > 0 ? 300 : 0), c + 620 - (g.side < 0 ? 300 : 0)), off = to - b.x, go = g.watch && !g.done && dz > 60 && dz < 1000 && Math.abs(off) > 25 && this.basin.depth(b.x + Math.sign(off) * 60, b.z) < 95; b.speed = damp(b.speed, go ? 62 * mode.sight * (1 - smooth(3, 9, this.tries)) : 0, 4, dt); b.x += Math.sign(off) * b.speed * dt; b.back = false; const face = b.speed > 8 && go ? Math.sign(off) * 1.9 : Math.PI + clamp((b.x - me.x) / 300, -0.6, 0.6); b.yaw += wrapAngle(face - b.yaw) * Math.min(1, dt * 2.2); }
      if (g.timer <= 0) { g.watch = !g.watch; g.timer = g.watch ? lerp(2.8, 1.7, smooth(2, 7, this.tries)) : Math.max(3.7, 3.9 * lerp(1, mode.warn, 0.7)); } b.nod = damp(b.nod, g.watch ? -0.35 : 0.7, 8, dt); b.jaw = g.watch ? 0.15 : 0.25 + 0.25 * Math.sin(B.clock * 9); if (g.watch) b.look = clamp(wrapAngle(Math.atan2(me.x - b.x, me.z - b.z) - b.yaw), -1, 1) * smooth(900, 300, d);
      if (g.watch && d < g.reach + L * 0.3 && dz > -90 && !this.strike && life.grace <= 0 && !this.calm) { g.snap = 0.42 * mode.warn; this.strike = { way: 0, timer: 0, x: me.x + Math.sin(me.yaw) * 20, z: me.z + 55 }; this.once('watched'); }
    }
    for (const o of this.logs) { o.z += RUSH * 1.5 * this.flow * dt; o.x = damp(o.x || middle(o.z) + o.lane, middle(o.z) + o.lane, 0.8, dt); o.yaw = 1.2 + 0.4 * Math.sin(o.z * 0.004 + o.lane); if (o.z > me.z + 1500) { o.z = me.z - 1500 - 500 * this.rand(); o.lane = (this.rand() - 0.5) * 460; o.x = middle(o.z) + o.lane; } const c = Math.cos(o.yaw), s = Math.sin(o.yaw), a = clamp((me.x - o.x) * s + (me.z - o.z) * c, -o.L / 2, o.L / 2), d = Math.hypot(me.x - o.x - s * a, me.z - o.z - c * a); if (o.z > me.z - 800 && o.z < me.z) this.once('log'); if (d < L * 0.2 && life.grace <= 0) { const r = life.bite(); if (r !== 'safe') this.news.push(r === 'dead' ? 'logdead' : 'log'); o.z += 260; me.stamina *= 0.5; } }
    if (me.z > SEA) { life.legacy = 1; this.from = START; this.news.push('done'); } void h;
  }
  target(): Spot | null {
    const { me } = this, S = this.stage, by = <T extends Spot & { gone: number }>(l: T[]) => l.filter((q) => q.gone <= 0).sort((a, b) => near(a, me) - near(b, me))[0] ?? null; if (S === 0) return by(this.fry); if (S === 3) return null; if (S === 2) return by(this.drift); const p = this.pool(), here = this.drift.filter((q) => this.pool(q) === p); return by(here) ?? by(this.drift);
  }
  /** The way over the bars that are still under water, to another pool: along the lowest line. */ way(to: number): Spot { const p = POOLS[to], { me } = this, dz = Math.sign(p.z - me.z), z = me.z + dz * 130; if (Math.abs(p.z - me.z) < 380) return p; let best = { x: me.x, z }, h = 1e9; for (let o = -420; o <= 420; o += 30) { const x = middle(z) + o, k = this.bed(x, z) + Math.abs(x - me.x) * 0.06; if (k < h) { h = k; best = { x, z }; } } return best; }
}

