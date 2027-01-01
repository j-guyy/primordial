import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { AIR, around, growth, inland, PLANTS, shore, THICKETS, under, within, type Plant } from './hawk-lake.ts';
import type { Life, Stage } from './life.ts';
import { lenient, mode } from './mode.ts';

/**
 * The life of a winged Meganeurites as rules, with nothing drawn. Fossils show huge eyes that met on top of its head, spiny legs set far forward, and wings without the joint that lets living dragonflies turn on the spot.
 * Nel and colleagues (2018) read from this a hunter of open air at dusk that came up at other insects from below. So here everybody hunts upwards: what flies over you stands out against the sky, and so do you for whoever flies under you. Speeds, and how well anybody sees, are our guess.
 */
type P3 = { x: number; y: number; z: number };
/** Its wings do not grow any more once it has them: what changes is how well it uses them, and what it can carry. */
export const SPAN = 32;
export const MEGANEURITES_STAGES: Stage[] = [{ name: 'New wings', length: SPAN, food: 9 }, { name: 'Hunter', length: SPAN, food: 5 }, { name: 'Grown', length: SPAN, food: 0 }];
/** cm a second. Living dragonflies mostly fly at up to 400 and seldom reach 1,000. */
export const CRUISE = 330, GLIDE = 225, RUSH = 560;
/** Seconds that a swoop upwards lasts, and how far it reaches. */ export const SWOOP = 0.5, REACH = 165;
export interface Wing extends P3 { yaw: number; pitch: number; bank: number; speed: number; /** Up and down. */ vy: number; turn: number; /** How hard it beats its wings, 0 to 1.5. */ beat: number }
export interface Order { /** Where to, in the world; none to glide. */ x: number; z: number; /** 1 up, -1 down. */ rise: number; rush: boolean; snatch: boolean }
export const STILL: Order = { x: 0, z: 0, rise: 0, rush: false, snatch: false };
export type Mood = 'fly' | 'bolt' | 'gone' | 'held' | 'sits';
export interface Prey extends Wing { kind: 'dancer' | 'sucker'; L: number; mood: Mood; left: number; /** How much it has noticed of you, 0 to 1. */ wary: number; seed: number; /** The swarm it belongs to, or the trees it flies between. */ home: number; from: Plant | null; to: Plant | null; high: number; t: number }
export type Giant = Wing & { mood: 'beat' | 'stalk' | 'aim' | 'swoop' | 'leave' | 'hunt'; left: number; /** How long it has lost sight of you. */ blind: number; goal: P3; quarry: Prey | null; L: number };
export type Say = 'ate' | 'grabbed' | 'missed' | 'bolted' | 'landed' | 'off' | 'bump' | 'splash' | 'dropped' | 'fed' | 'grown' | 'stalked' | 'aims' | 'lost' | 'dodged' | 'bitten' | 'dead' | 'kill' | 'tired';
const len = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), flat = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Where swarms dance in the evening: over the edge of the water, in front of the thickets. */
export const SWARMS = [-2450, -1050, 150, 2100, 3150].map((x, i) => ({ x, z: shore(x) + (i % 2 ? 90 : -40), y: 250 + 50 * (i % 3) }));
const PERCH = 62;

export class Hawker {
  readonly life: Life; readonly me: Wing = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bank: 0, speed: GLIDE, vy: 0, turn: 0, beat: 0 }; readonly news: Say[] = []; r: () => number = Math.random; clock = 0; calm = false;
  state: 'air' | 'perch' = 'air'; perch: Plant | null = null; /** The side of the stem it clings to. */ side = 0;
  /** Strength left for climbing and rushing. */ stamina = 1; private spent = false; /** Seconds left of a swoop upwards, and until the next. */ swoop = 0; rest = 0; private aim: Prey | null = null; private was = false; /** What it holds in its legs, and how much of it is left. */ load: Prey | null = null; meal = 0; /** Seconds for which it is thrown off course. */ dazed = 0;
  readonly prey: Prey[] = []; readonly giant: Giant; /** Seconds for which the giant leaves it alone. */ truce = 30; /** How close the growth is around it. */ cover = 0; /** The way the wind carries the scent of nothing: turns to flip. */ private stuck = 0; /** Which way leads round the stem it ran into. */ private past = 0;
  constructor(life: Life) { this.life = life; this.giant = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bank: 0, speed: 300, vy: 0, turn: 0, beat: 1, mood: 'beat', left: 0, blind: 0, goal: { x: 0, y: 0, z: 0 }, quarry: null, L: 70 }; }
  get stage(): number { return this.life.stage; }
  /** What it hunts at this size. */ get kind(): Prey['kind'] { return this.stage ? 'sucker' : 'dancer'; }

  begin(): void {
    const m = this.me, s = SWARMS[this.stage ? 2 : 1]; this.life.restart(); Object.assign(m, { x: s.x - 560, z: shore(s.x - 560) + 330, yaw: 1.9, pitch: 0, bank: 0, speed: CRUISE, vy: 0, turn: 0 }); m.y = 130; this.state = 'air'; this.perch = null; this.stamina = 1; this.spent = false; this.swoop = this.rest = this.meal = this.dazed = 0; this.load = this.aim = null; this.truce = this.stage ? 22 : 42; this.prey.length = 0;
    SWARMS.forEach((_, h) => { for (let i = 0; i < 7; i++) this.prey.push(this.born('dancer', h)); }); for (let i = 0; i < 9; i++) this.prey.push(this.born('sucker', i)); this.patrol(true);
  }
  private born(kind: Prey['kind'], home: number): Prey { const r = this.r, p: Prey = { x: 0, y: 0, z: 0, yaw: r() * 6.283, pitch: 0, bank: 0, speed: 60, vy: 0, turn: 0, beat: 1, kind, L: kind === 'dancer' ? 6 + 3 * r() : 15 + 5 * r(), mood: 'fly', left: 0, wary: 0, seed: r() * 99, home, from: null, to: null, high: 0, t: 0 }; if (kind === 'sucker') { p.from = this.tree(null); this.route(p); p.t = r(); } this.place(p, 0); return p; }
  private tree(not: Plant | null, near?: { x: number; z: number }): Plant { const all = PLANTS.filter((t) => t !== not && t.kind !== 'needles' && t.tall > 420 && inland(t.x, t.z) < 900 && Math.abs(t.x) < AIR.side - 250 && (!near || (flat(t, near) > 700 && flat(t, near) < 2200))); return all[Math.floor(this.r() * all.length)] ?? PLANTS[0]; }
  /** A flight from one tree to another, out over the open shore. */
  private route(p: Prey): void { const a = p.from!; p.to = this.tree(a, a); p.t = 0; p.high = 300 + 260 * this.r(); }
  private place(p: Prey, dt: number): void {
    const t = this.clock + p.seed;
    if (p.kind === 'dancer') { const s = SWARMS[p.home], a = t * (0.55 + 0.05 * (p.seed % 5)) + p.seed, w = 45 + 9 * (p.seed % 9), nx = s.x + Math.sin(a) * w + Math.sin(t * 0.21) * 60, nz = s.z + Math.cos(a * 0.8) * w, lift = (t * 0.33 + p.seed * 0.13) % 1, ny = s.y + (lift < 0.35 ? smooth(0, 0.35, lift) : 1 - smooth(0.35, 1, lift)) * 110 - 55; if (dt > 0) { const way = Math.atan2(nx - p.x, nz - p.z); p.yaw += wrapAngle(way - p.yaw) * Math.min(1, dt * 4); } const k = dt > 0 ? 1 - Math.exp(-3 * dt) : 1; p.x = lerp(p.x, nx, k); p.z = lerp(p.z, nz, k); p.y = lerp(p.y, Math.max(ny, under(nx, nz) + 110), k); p.beat = lift < 0.35 ? 1.2 : 0.3; p.speed = 60; return; }
    const A = p.from!, B = p.to!, far = flat(A, B), v = 165 + 20 * Math.sin(p.seed); if (dt > 0) p.t = Math.min(1, p.t + (dt * v) / (far * 1.2)); const u = p.t, out = Math.sin(u * Math.PI) * clamp(520 - Math.min(inland(A.x, A.z), inland(B.x, B.z)), 120, 620), x = lerp(A.x, B.x, u), z = lerp(A.z, B.z, u) + out, y = under(x, z) + lerp(A.tall * 0.55, p.high, Math.sin(u * Math.PI) ** 0.6) + 16 * Math.sin(t * 1.9), k = dt > 0 ? 1 - Math.exp(-4 * dt) : 1, ox = p.x, oz = p.z; p.x = lerp(p.x, x, k); p.z = lerp(p.z, z, k); p.y = lerp(p.y, y, k);
    if (dt > 0) { const way = Math.atan2(p.x - ox, p.z - oz), d = wrapAngle(way - p.yaw); p.yaw += d * Math.min(1, dt * 3); p.bank = damp(p.bank, clamp(d * 2, -0.6, 0.6), 3, dt); p.speed = flat(p, { x: ox, z: oz }) / dt; } p.beat = 0.7 + 0.4 * Math.sin(t * 1.9); if (u >= 1 && dt > 0) { p.mood = 'sits'; p.left = 2 + 3 * this.r(); p.from = B; }
  }

  // ---- what it can do just now
  /** How good the moment for a swoop at this one is: 0 none, 1 in reach. */
  chance(p: Prey): boolean { const m = this.me, d = flat(m, p), up = p.y - m.y; if (p.mood !== 'fly' || d > REACH || up < 4 || up > Math.min(150, 10 + d * 1.15)) return false; return Math.abs(wrapAngle(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw)) < 0.62 || d < 26; }
  /** The one that a swoop would go for. */
  get target(): Prey | null { let best: Prey | null = null, d = 1e9; for (const p of this.prey) if (p.kind === this.kind && this.chance(p)) { const k = len(p, this.me); if (k < d) { d = k; best = p; } } return best; }
  /** The closest worth flying to. */
  get food(): Prey | null { let best: Prey | null = null, d = 1e9; if (this.load || this.life.adult) return null; for (const p of this.prey) { if (p.kind !== this.kind || p.mood !== 'fly') continue; const k = flat(p, this.me) + (p.kind === 'sucker' && (p.t > 0.8 || p.t < 0.06) ? 900 : 0) + (Math.abs(wrapAngle(Math.atan2(p.x - this.me.x, p.z - this.me.z) - this.me.yaw)) > 1.6 ? 260 : 0); if (k < d) { d = k; best = p; } } return best; }
  /** The stem within reach of its legs, and the closest one to make for. */
  get hold(): Plant | null { const m = this.me; let best: Plant | null = null, d = PERCH; for (const t of around(m.x, m.z, 110)) { const h = m.y - t.foot, k = flat(t, m) - t.r; if (h > 20 && h < t.tall * 0.95 && k < d) { d = k; best = t; } } return best; }
  get stem(): Plant { const m = this.me, hidden = this.hunted; let best = PLANTS[0], d = 1e9; for (const t of around(m.x, m.z, 2600)) { const shy = growth({ x: t.x, y: t.foot + 120, z: t.z }), k = flat(t, m) + (shy > 0.6 ? 0 : hidden ? 900 : 260) + Math.abs(wrapAngle(Math.atan2(t.x - m.x, t.z - m.z) - m.yaw)) * 90; if (k < d) { d = k; best = t; } } return best; }
  get hunted(): boolean { const g = this.giant.mood; return g === 'stalk' || g === 'aim' || g === 'swoop'; }
  get height(): number { return this.me.y - under(this.me.x, this.me.z); }

  update(dt: number, o: Order, playing: boolean): void {
    this.clock += dt; const { life, me: m } = this, hit = o.snatch && !this.was; this.was = o.snatch; if (playing) life.update(dt); this.cover = growth(m); this.rest = Math.max(0, this.rest - dt); this.dazed = Math.max(0, this.dazed - dt); if (!playing) o = STILL;
    if (!life.alive) { m.vy = damp(m.vy, -160, 2, dt); m.y = Math.max(under(m.x, m.z) + 2, m.y + m.vy * dt); m.speed = damp(m.speed, 0, 1.5, dt); this.forward(dt); m.bank += dt * 2 * (m.y > under(m.x, m.z) + 4 ? 1 : 0); m.beat = 0; } else if (this.state === 'perch') this.sit(dt, o, hit && playing); else this.fly(dt, o, hit && playing);
    for (const p of this.prey) this.live(p, dt); this.hunt(dt, playing); if (life.alive && life.grow()) { this.news.push('grown'); this.truce = Math.max(this.truce, 20); }
  }
  private forward(dt: number): void { const m = this.me; m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; }
  private fly(dt: number, o: Order, hit: boolean): void {
    const m = this.me, L = this.load, heavy = L ? 1 : 0, push = Math.hypot(o.x, o.z), hurt = this.life.wound > 0 ? 0.85 : 1, rush = o.rush && !this.spent && !heavy && push > 0.1;
    // Strength goes into climbing and rushing, and comes back as it glides along.
    const climbs = o.rise > 0 && !this.spent, cost = (rush ? 0.34 : 0) + (climbs && this.swoop <= 0 ? (heavy ? 0.2 : 0.1) : 0); this.stamina = clamp(this.stamina + dt * (cost > 0 ? -cost : push > 0.1 ? 0.14 : 0.24)); if (this.stamina <= 0 && !this.spent) { this.spent = true; this.news.push('tired'); } else if (this.stamina > 0.3) this.spent = false;
    const up = climbs ? o.rise : Math.min(0, o.rise), fast = (push > 0.1 ? CRUISE : GLIDE) * hurt * (heavy ? 0.78 : 1) * (this.cover > 0.4 ? 0.72 : 1) + (rush ? RUSH - CRUISE : 0) + (up < 0 ? 60 : 0) - (up > 0 ? 35 : 0); m.speed = damp(m.speed, this.dazed > 0 ? 110 : fast, this.dazed > 0 ? 6 : 1.7, dt);
    // Wide turns: the faster it goes, the wider. It has no joint in its wings to spin on the spot.
    const want = push > 0.1 ? wrapAngle(Math.atan2(o.x, o.z) - m.yaw) : 0, most = 1.75 * (GLIDE / Math.max(GLIDE, m.speed)) ** 0.55 * (this.cover > 0.4 ? 1.5 : 1) * (this.swoop > 0 ? 0.5 : 1); m.turn = damp(m.turn, clamp(want * 2.6, -most, most), 5.5, dt); m.yaw += m.turn * dt; m.bank = damp(m.bank, clamp(-m.turn * 0.62, -1, 1), 5, dt);
    let vy = up > 0 ? 165 * hurt * (heavy ? 0.34 : 1) : up < 0 ? -230 : push > 0.1 ? 0 : -26; if (heavy) vy -= 24 + 24 * Math.max(0, Math.sin(this.clock * 7)) + (push > 0.1 ? 0 : 40);
    if (hit && !this.load && this.rest <= 0) { const s = this.hold, t = this.target; if (s && !t) return this.land(s); this.swoop = SWOOP; this.rest = 0.95; this.stamina = Math.max(0, this.stamina - 0.07); this.aim = t; } else if (o.snatch && this.load) { const s = this.hold; if (s) return this.land(s); }
    if (this.swoop > 0) {
      this.swoop -= dt; const p = this.aim; vy = 260;
      if (p && p.mood === 'fly') { const k = Math.max(0.06, this.swoop), dx = p.x + Math.sin(p.yaw) * p.speed * k - m.x, dz = p.z + Math.cos(p.yaw) * p.speed * k - m.z; m.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - m.yaw), -2.3 * dt, 2.3 * dt); vy = clamp((p.y - 3 - m.y) / k, -60, 420); m.speed = damp(m.speed, clamp(Math.hypot(dx, dz) / k, 70, 480), 15, dt); }
      for (const q of this.prey) if (q.kind === this.kind && q.mood === 'fly' && !this.load && Math.hypot(q.x - m.x, q.z - m.z) < 19 + q.L * 0.5 && Math.abs(q.y - m.y) < 22) this.grab(q);
      if (this.swoop <= 0) { if (this.aim && this.aim.mood === 'fly') this.news.push('missed'); this.aim = null; }
    }
    m.vy = damp(m.vy, vy, this.swoop > 0 ? 16 : 3.6, dt); m.y += m.vy * dt; m.pitch = damp(m.pitch, clamp(m.vy / Math.max(160, m.speed), -0.8, 1), 7, dt); m.beat = clamp(0.45 + (push > 0.1 ? 0.25 : -0.3) + (rush ? 0.6 : 0) + Math.max(0, up) * 0.4 + heavy * 0.5 + (this.swoop > 0 ? 0.5 : 0), 0.08, 1.5); this.forward(dt); this.meet(dt, o);
  }
  /** Stems, leaves, water and the end of the world. */
  private meet(dt: number, o: Order): void {
    const m = this.me, x = m.x, z = m.z; if (within(m)) { const s = { x: 0, z: shore(0) + 300 }; m.yaw += clamp(wrapAngle(Math.atan2(s.x - x, s.z - z) - m.yaw), -2.6 * dt, 2.6 * dt); } if (m.y > AIR.top) { m.y = AIR.top; m.vy = Math.min(0, m.vy); }
    this.stuck = Math.max(0, this.stuck - dt); if (this.stuck > 0.25 && this.past) m.yaw += clamp(wrapAngle(this.past - m.yaw), -3.2 * dt, 3.2 * dt); else this.past = 0; for (const t of around(m.x, m.z, 300)) { const h = m.y - t.foot; if (h < 0 || h > t.tall) continue; const d = flat(t, m), room = t.r * (1 - 0.6 * (h / t.tall)) + 9; if (d < room) { const nx = (m.x - t.x) / (d || 1), nz = (m.z - t.z) / (d || 1); m.x = t.x + nx * room; m.z = t.z + nz * room; const head = -(Math.sin(m.yaw) * nx + Math.cos(m.yaw) * nz), side = Math.sign(Math.sin(m.yaw) * nz - Math.cos(m.yaw) * nx) || 1; m.yaw += side * -dt * 5 * Math.max(0.3, head); if (head > 0.45 && m.speed > 170 && this.stuck <= 0) { this.stuck = 1; this.past = Math.atan2(nx, nz) - side * 1.25; this.dazed = 0.5; m.speed *= 0.35; m.vy = -60; this.news.push('bump'); } } else if (h > t.low && d < t.soft * (t.kind === 'treefern' ? 1 : 0.7) && this.cover < 0.4) m.speed = damp(m.speed, 190, 2.5, dt); }
    const g = under(m.x, m.z), wet = inland(m.x, m.z) < 0, low = g + (wet ? 13 : 20); if (m.y < low) { if (this.load && m.vy < -12) { if (m.y < low - 4 || o.rise <= 0) { this.drop(); this.news.push('dropped'); } } if (wet && m.vy < -120 && this.stuck <= 0) { this.stuck = 1.5; this.dazed = 0.7; m.speed *= 0.5; this.news.push('splash'); } m.y = damp(m.y, low + 2, 12, dt); m.vy = Math.max(m.vy, 0); } else if (m.y < low + 40 && m.vy < 0 && !this.load && o.rise >= 0) m.vy = damp(m.vy, 0, 8, dt);
  }
  private grab(p: Prey): void { const { life } = this; p.wary = 0; if (p.kind === 'dancer') { p.mood = 'gone'; p.left = 9 + 8 * this.r(); life.eat(1); this.news.push('ate'); } else { p.mood = 'held'; this.load = p; this.meal = 1; this.news.push('grabbed'); this.swoop = Math.min(this.swoop, 0.08); } }
  private drop(): void { const p = this.load; if (!p) return; this.load = null; p.mood = 'bolt'; p.left = 3; p.wary = 1; }
  private land(t: Plant): void { const m = this.me; this.state = 'perch'; this.perch = t; this.side = Math.atan2(m.x - t.x, m.z - t.z); this.swoop = 0; m.vy = m.speed = m.turn = 0; this.news.push('landed'); }
  private sit(dt: number, o: Order, hit: boolean): void {
    const m = this.me, t = this.perch!, h = clamp(m.y - t.foot + (o.rise * 46) * dt, 26, t.tall * 0.93), w = t.r * (1 - 0.6 * (h / t.tall)) + 3, k = 1 - Math.exp(-9 * dt); m.x = lerp(m.x, t.x + Math.sin(this.side) * w, k); m.z = lerp(m.z, t.z + Math.cos(this.side) * w, k); m.y = t.foot + h; m.yaw += wrapAngle(this.side + Math.PI - m.yaw) * k; m.pitch = damp(m.pitch, 1.15, 8, dt); m.bank = damp(m.bank, 0, 8, dt); m.beat = 0; this.stamina = clamp(this.stamina + 0.3 * dt); this.spent = this.stamina < 0.3 && this.spent;
    if (this.load) { this.load.x = m.x; this.load.z = m.z; this.load.y = m.y - 5; this.meal -= dt / 3.4; if (this.meal <= 0) { const p = this.load; this.load = null; p.mood = 'gone'; p.left = 14; this.life.eat(1); this.news.push('fed'); } return; }
    const push = Math.hypot(o.x, o.z); if (hit || push > 0.5) { const way = push > 0.5 ? Math.atan2(o.x, o.z) : this.side, off = Math.cos(way - this.side) < -0.2 ? this.side + 1.5 * Math.sign(wrapAngle(way - this.side) || 1) : way; this.state = 'air'; this.perch = null; m.yaw = off; m.x = t.x + Math.sin(off) * (w + 10); m.z = t.z + Math.cos(off) * (w + 10); m.speed = 190; m.vy = -30; m.pitch = -0.1; this.rest = 0.4; this.news.push('off'); }
  }

  // ---- the others
  private live(p: Prey, dt: number): void {
    const m = this.me; if (p.mood === 'held') { if (this.state === 'air') { p.x = m.x + Math.sin(m.yaw) * 5; p.z = m.z + Math.cos(m.yaw) * 5; p.y = m.y - 5; p.yaw = m.yaw + 0.4 * Math.sin(this.clock * 9); } return; } p.left -= dt;
    if (p.mood === 'gone') { if (p.left <= 0) { p.mood = 'fly'; p.wary = 0; if (p.kind === 'sucker') { p.from = this.tree(null, this.r() < 0.8 ? m : undefined); this.route(p); } this.place(p, 0); } return; } if (p.mood === 'sits') { p.beat = 0; p.speed = 0; if (p.left <= 0) { this.route(p); p.mood = 'fly'; } return; }
    if (p.mood === 'bolt') { const t = p.home; p.speed = damp(p.speed, p.kind === 'dancer' ? 260 : 400, 4, dt); p.beat = 1.4; p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; p.yaw += Math.sin(this.clock * 5 + p.seed) * 1.6 * dt; p.y = Math.max(under(p.x, p.z) + 25, p.y - (p.kind === 'dancer' ? 90 : 170) * dt); if (p.left <= 0) { p.mood = p.kind === 'dancer' ? 'fly' : 'gone'; p.left = 5; p.wary = 0; p.home = t; } return; }
    this.place(p, dt); const d = len(p, m), see = (p.kind === 'dancer' ? 150 : 430) * lenient() ** -0.5; if (d > see || !this.life.alive || this.state === 'perch') { p.wary = Math.max(0, p.wary - dt * 0.5); return; }
    // Against the dark water and the land below it you are hard to see. Level with it, or over it, you stand in the light.
    const slope = (m.y - p.y) / Math.max(1, d), bare = smooth(-0.3, 0.05, slope), before = 0.5 + 0.5 * Math.max(0, Math.cos(Math.atan2(m.x - p.x, m.z - p.z) - p.yaw)); p.wary = clamp(p.wary + dt * (bare * before * (1.1 - d / see) * (m.speed > 420 ? 3.4 : 2.1) - (bare < 0.1 ? 0.35 : 0)) * (p.kind === 'dancer' ? 0.8 : 1)); if (p.wary >= 1) { p.mood = 'bolt'; p.left = p.kind === 'dancer' ? 1.6 : 2.6; p.yaw = Math.atan2(p.x - m.x, p.z - m.z) + (this.r() - 0.5); if (p.kind === this.kind) this.news.push('bolted'); }
  }
  /** The giant flies its beat low along the shore, where everything over it stands against the sky. */
  private patrol(far = false): void { const G = this.giant, x = far ? (this.me.x > 0 ? -3900 : 3900) : clamp(G.x + (G.x > 3000 ? -1 : G.x < -3000 ? 1 : Math.sign(Math.sin(G.yaw)) || 1) * (1500 + 900 * this.r()), this.me.x - 1700, this.me.x + 1700); G.goal = { x, z: shore(x) + 200 + 900 * this.r(), y: 150 + 60 * this.r() }; G.mood = 'beat'; if (far) { Object.assign(G, G.goal); G.yaw = x > 0 ? -1.5 : 1.5; this.patrol(); } }
  /** What the giant can make out: whoever flies over it, in the open. */
  private sees(p: P3, cover: number): boolean { const G = this.giant; return cover < 0.45 && len(G, p) < 1150 * mode.sight && p.y > G.y - 35; }
  private hunt(dt: number, playing: boolean): void {
    const G = this.giant, m = this.me, { life } = this; if (playing) this.truce = Math.max(0, this.truce - dt); let fast = 300, goal: P3 = G.goal, most = 0.95, lift = 2; G.left -= dt; const open = playing && life.alive && !this.calm && life.grace <= 0;
    if (G.mood === 'beat') { if (flat(G, G.goal) < 260) this.patrol(); if (open && this.truce <= 0 && !life.adult && this.sees(m, this.cover)) { G.mood = 'stalk'; G.left = 9; G.blind = 0; this.news.push('stalked'); } else if (this.truce > 0 && this.truce < 12 && !G.quarry) { const p = this.prey.find((q) => q.kind === 'sucker' && q.mood === 'fly' && len(q, G) < 1000 && len(q, m) > 300); if (p) { G.mood = 'hunt'; G.quarry = p; G.left = 8; } } }
    else if (G.mood === 'stalk') {
      // It comes up from behind and below, as you do. Under it, or among the thickets, it loses you.
      goal = { x: m.x - Math.sin(m.yaw) * 190, z: m.z - Math.cos(m.yaw) * 190, y: Math.max(under(m.x, m.z) + 70, m.y - 120) }; fast = Math.min(560, Math.max(300, m.speed) + clamp(flat(G, goal) * 0.5, 50, 150)); most = 1.5; const seen = this.sees(m, this.cover) && open; G.blind = seen ? Math.max(0, G.blind - dt * 2) : G.blind + dt; if (G.blind > 1.1 * lenient() ** -1 || G.left < 0) { this.lose(G.blind > 0 ? 'lost' : null); } else if (len(G, m) < 330 && seen && G.left < 7.6) { G.mood = 'aim'; G.left = 1.15 * mode.warn; this.news.push('aims'); }
    } else if (G.mood === 'aim') { goal = { x: m.x - Math.sin(m.yaw) * 150, z: m.z - Math.cos(m.yaw) * 150, y: Math.max(under(m.x, m.z) + 50, m.y - 110) }; fast = this.me.speed + clamp(flat(G, goal), 0, 120); most = 1.8; if (!this.sees(m, this.cover)) G.blind += dt; if (G.blind > 0.8) this.lose('lost'); else if (G.left < -3) this.lose('dodged'); else if (G.left <= 0 && len(G, m) < 290 && Math.abs(wrapAngle(Math.atan2(m.x - G.x, m.z - G.z) - G.yaw)) < 0.6) { G.mood = 'swoop'; G.left = 0.95; const k = 0.5; G.goal = { x: m.x + Math.sin(m.yaw) * m.speed * k, y: m.y, z: m.z + Math.cos(m.yaw) * m.speed * k }; } }
    else if (G.mood === 'swoop') { fast = 640; most = G.left > 0.5 ? 2.6 : 0.35; lift = 9; if (G.left > 0.5) { const k = clamp(len(G, m) / 640, 0.05, 0.6); G.goal = { x: m.x + Math.sin(m.yaw) * m.speed * k, y: m.y + m.vy * k * 0.5, z: m.z + Math.cos(m.yaw) * m.speed * k }; } goal = G.goal; if (open && Math.hypot(G.x - m.x, G.z - m.z) < 50 && Math.abs(G.y - m.y) < 50) { const b = life.bite(); if (b !== 'safe') { this.drop(); this.state = 'air'; this.perch = null; m.vy = -140; this.dazed = 0.8; this.news.push(b === 'dead' ? 'dead' : 'bitten'); } this.lose(null); } else if (G.left <= 0) this.lose('dodged'); }
    else if (G.mood === 'leave') { fast = 420; if (G.left <= 0) this.patrol(); }
    else if (G.mood === 'hunt') { const p = G.quarry!; if (p.mood !== 'fly' || G.left < 0) { G.quarry = null; this.patrol(); } else { const d = len(G, p); goal = { x: p.x, z: p.z, y: d < 260 ? p.y : p.y - 130 }; fast = d < 260 ? 560 : 420; most = 1.6; lift = d < 260 ? 6 : 2; if (d < 45) { p.mood = 'gone'; p.left = 16; G.quarry = null; G.mood = 'leave'; G.left = 9; const t = THICKETS[0]; G.goal = { x: t.x, y: 420, z: t.z - 900 }; this.news.push('kill'); } } }
    G.speed = damp(G.speed, fast, G.mood === 'swoop' ? 7 : 1.6, dt); const d = wrapAngle(Math.atan2(goal.x - G.x, goal.z - G.z) - G.yaw); G.turn = damp(G.turn, clamp(d * 2, -most, most), 4, dt); G.yaw += G.turn * dt; G.bank = damp(G.bank, clamp(-G.turn * 0.6, -0.8, 0.8), 4, dt); const vy = G.mood === 'swoop' ? clamp((goal.y - G.y) / Math.max(0.08, flat(G, goal) / 600), -420, 460) : clamp((goal.y - G.y) * lift, -260, 190); G.vy = damp(G.vy, vy, G.mood === 'swoop' ? 10 : 3, dt); G.y = Math.max(under(G.x, G.z) + 55, G.y + G.vy * dt); G.pitch = damp(G.pitch, clamp(G.vy / Math.max(200, G.speed), -0.7, 0.9), 6, dt); G.x += Math.sin(G.yaw) * G.speed * dt; G.z += Math.cos(G.yaw) * G.speed * dt; G.beat = G.mood === 'swoop' ? 1.5 : G.mood === 'beat' ? 0.35 + 0.35 * smooth(-0.2, 0.6, Math.sin(this.clock * 0.9)) : 0.8;
    // It has no room between stems, so it goes round them, and over the thickets.
    for (const t of around(G.x, G.z, 260)) { const h = G.y - t.foot, n = flat(t, G), room = t.r + 62; if (h > 0 && h < t.tall && n < room) { G.x = lerp(G.x, t.x + ((G.x - t.x) / (n || 1)) * room, 1 - Math.exp(-9 * dt)); G.z = lerp(G.z, t.z + ((G.z - t.z) / (n || 1)) * room, 1 - Math.exp(-9 * dt)); } } if (growth(G) > 0.3) G.y += 330 * dt;
  }
  private lose(how: Say | null): void { const G = this.giant; if (how) this.news.push(how); G.mood = 'leave'; G.left = 5; G.blind = 0; this.truce = (this.stage ? 19 : 24) * mode.peace; const way = G.yaw + 0.5; G.goal = { x: clamp(G.x + Math.sin(way) * 2200, -4000, 4000), y: 260, z: clamp(G.z + Math.cos(way) * 2200, shore(G.x) - 300, shore(G.x) + 2400) }; }
}
