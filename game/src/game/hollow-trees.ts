import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { DENS, denAt, dryness, FERNS, footing, height, holeOf, keepOut, logOver, LOGS, onPath, PERCHES, porch, sandy, shore, TREES, WOOD, type Den, type Flat } from './coal-forest.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { Way } from './ways.ts';

/** The rules of Hylonomus's life at Joggins, in cm and seconds. No graphics here. */
export const HYLONOMUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 7, food: 7 }, { name: 'Young', length: 12, food: 3 }, { name: 'Nearly grown', length: 17.5, food: 6 }, { name: 'Adult', length: 22, food: 0 }];
export const LEAP = 0.24, /** How long it takes to fall asleep in a den. */ SLEEP = 2.2, SPRAYED = 3.4, /** How long a hunter warns before it strikes. */ WARN = 0.55;
/** An insect of any size. Small ones sit in the litter; the large winged ones have a few perches and come back to them. */
export interface Insect { winged: boolean; x: number; y: number; z: number; yaw: number; size: number; alarm: number; /** Seconds of flight left, and from where to where. */ fly: number; flight: number; from: [number, number, number]; to: [number, number, number]; gone: number; perch: number; sit: number; seed: number; tired: number }
/** A millipede: its head leads, and every ring follows the way the head went. */
export interface Millipede { x: number; z: number; yaw: number; long: number; trail: Flat[]; /** Bites it has taken on the head. */ hurt: number; /** Seconds rolled up, and how far rolled. */ coil: number; roll: number; quick: number; gone: number; way: number; think: number; seed: number }
export type Mood = 'roam' | 'stalk' | 'aim' | 'strike' | 'rest' | 'wait';
export interface Hunter { kind: 'scorpion' | 'dendrerpeton' | 'calligenethlon'; x: number; z: number; yaw: number; length: number; speed: number; mood: Mood; timer: number; /** Seconds until it cares about the player again. */ off: number; goal: Flat; /** Whether it is after the player, or whom else. */ prey: 'me' | 'kin' | 'bug' | null; jaw: number; /** Where it will strike. */ mark: Flat; home: Den | null; lost: number; fed: number; /** How fast somebody sent to a place goes there. */ hurry?: number }
/** Another Hylonomus, grown up, with a life of its own. */
export interface Kin { x: number; z: number; yaw: number; speed: number; length: number; goal: Flat; rest: number; fear: number; den: Den | null; /** How near it has come to its goal, and seconds since it last came nearer. */ best?: number; idle?: number }
export interface Order { x: number; z: number; run: boolean; creep: boolean; leap: boolean }
const seg = (a: number, b: number, x: number, z: number): number => Math.hypot(a - x, b - z);

/** Whether a trunk or a log stands between two places. */
const blocked = (a: Flat, b: Flat): boolean => { const n = Math.ceil(seg(a.x, a.z, b.x, b.z) / 9); if (n > 40) return true; for (let i = 1; i < n; i++) { const q = { x: lerp(a.x, b.x, i / n), z: lerp(a.z, b.z, i / n) }; if (keepOut(q, 0.6, false)) return true; } return false; };

export class HollowTrees {
  readonly me = { x: 0, z: 0, y: 0, yaw: 0.6, speed: 0, breath: 1, puffed: false, /** Seconds left of a pounce, and of the pause after it. */ leap: 0, rest: 0, air: 0, sprayed: 0, sleep: 0, still: 0, turn: 0, chew: 0 };
  insects: Insect[] = []; millipedes: Millipede[] = []; hunters: Hunter[] = []; kin: Kin[] = []; readonly news: string[] = []; calm = false; clock = 0; protected r = rng(5); protected target: { kind: 'insect' | 'head'; who: Insect | Millipede } | null = null; protected life: Life; protected aim: number | null = null; readonly seen = new Set<Den>();
  constructor(life: Life) { this.life = life; this.populate(); }
  get L(): number { return this.life.length; } /** Half its width. */ get w(): number { return this.L * 0.062; }
  get mouth(): Flat { const m = this.me; return { x: m.x + Math.sin(m.yaw) * this.L * 0.43, z: m.z + Math.cos(m.yaw) * this.L * 0.43 }; }
  /** Lying where it can sleep and grow. */ protected snug(hold: boolean): boolean { const d = this.den, m = this.me; return hold && !!d && !d.taken && seg(m.x, m.z, d.x, d.z) < d.inner; }
  /** Whether it goes into water this deep. */ protected wades(x: number, z: number): boolean { return height(x, z) > -this.L * 0.09 - 0.6 || shore(z) - x > -10; }
  /** Whether it fits under a log. */ protected get flat(): boolean { return true; }
  /** How far beyond its snout a pounce carries. */ get reach(): number { return this.L * 1.25 + 1; }
  /** What it stands on, or floats at where a pool is too deep to wade. */ stand(x: number, z: number): number { return Math.max(footing(x, z), -this.L * 0.045); } get afloat(): boolean { const { x, z } = this.me; return footing(x, z) < -this.L * 0.045; }
  get den(): Den | null { return denAt(this.me.x, this.me.z); }
  /** In a den with a narrow doorway, or under a log: no hunter fits in there. */ get safe(): boolean { const d = this.den; return d ? !d.taken : !!logOver(this.me.x, this.me.z); }
  /** In ferns, or for the smallest under the litter: seen by nobody while it does not move. */
  get cover(): boolean { const { x, z } = this.me; return FERNS.some((f) => seg(f.x, f.z, x, z) < f.r) || (this.life.stage === 0 && sandy(x, z) < 0.4 && height(x, z) > 1); }
  get hidden(): boolean { return this.safe || (this.cover && this.me.still > 0.25); }

  protected place(near?: Flat, lo = 40, hi = 300): Flat { for (let i = 0; i < 60; i++) { const a = this.r() * 6.283, d = near ? lerp(lo, hi, this.r()) : Math.sqrt(this.r()) * (WOOD - 50), p = { x: (near?.x ?? 0) + Math.sin(a) * d, z: (near?.z ?? 0) + Math.cos(a) * d }; if (Math.hypot(p.x, p.z) > WOOD - 40 || shore(p.z) - p.x < 30 || height(p.x, p.z) < 1.5) continue; const q = { ...p }; if (!keepOut(q, 5, false)) return p; } return { x: near?.x ?? 0, z: near?.z ?? 0 }; }
  protected populate(): void {
    const r = this.r; for (let i = 0; i < 46; i++) { const p = this.place(i < 9 ? { x: 0, z: 0 } : undefined, 26, 170); this.insects.push({ winged: false, x: p.x, y: footing(p.x, p.z), z: p.z, yaw: r() * 6.28, size: 1.1 + r() * 0.5, alarm: 0, fly: 0, flight: 1, from: [0, 0, 0], to: [0, 0, 0], gone: 0, perch: -1, sit: 0, seed: i, tired: 0 }); }
    for (let i = 0; i < 15; i++) { const k = (i * 7) % PERCHES.length, p = PERCHES[k]; this.insects.push({ winged: true, x: p.x, y: height(p.x, p.z) + p.high, z: p.z, yaw: r() * 6.28, size: 4.5, alarm: 0, fly: 0, flight: 1, from: [0, 0, 0], to: [0, 0, 0], gone: 0, perch: k, sit: 3 + r() * 5, seed: 100 + i, tired: 0 }); }
    for (let i = 0; i < 12; i++) { const p = this.place(); this.millipedes.push({ ...p, yaw: r() * 6.28, long: 9 + r() * 5, trail: [], hurt: 0, coil: 0, roll: 0, quick: 0, gone: 0, way: 0, think: 0, seed: i }); this.lay(this.millipedes[i]); }
    for (let i = 0; i < 4; i++) { const p = this.place(); this.hunters.push(this.hunter('scorpion', p, 8.5)); } for (let i = 0; i < 2; i++) this.hunters.push(this.hunter('dendrerpeton', this.place(), 35));
    for (const d of DENS) if (d.taken) { const h = this.hunter('dendrerpeton', d, 33); h.home = d; h.mood = 'wait'; h.yaw = d.way; this.hunters.push(h); }
    for (let i = 0; i < 3; i++) { const p = this.place(); this.kin.push({ ...p, yaw: 0, speed: 0, length: 19 + i * 1.5, goal: this.place(p), rest: 0, fear: 0, den: null }); }
  }
  protected hunter(kind: Hunter['kind'], p: Flat, length: number): Hunter { return { kind, x: p.x, z: p.z, yaw: this.r() * 6, length, speed: 0, mood: 'roam', timer: 0, off: 8, goal: this.place(p), prey: null, jaw: 0, mark: { x: 0, z: 0 }, home: null, lost: 0, fed: 20 + this.r() * 30 }; }
  protected lay(m: Millipede): void { m.trail = Array.from({ length: 40 }, (_, i) => ({ x: m.x - Math.sin(m.yaw) * i * 0.5, z: m.z - Math.cos(m.yaw) * i * 0.5 })); }

  begin(): void {
    const { me: m, life } = this; life.restart(); const from = life.stage ? DENS.filter((d) => { const q = porch(d, 12 + this.L * 1.9); return !d.taken && height(q.x, q.z) > 1; }).sort((a, b) => seg(a.x, a.z, m.x, m.z) - seg(b.x, b.z, m.x, m.z))[0] : null; if (from) { const p = porch(from, 12 + this.L * 1.9); Object.assign(m, { x: p.x, z: p.z, yaw: from.way }); } else Object.assign(m, { x: 0, z: 0, yaw: 0.6 });
    Object.assign(m, { speed: 0, breath: 1, puffed: false, leap: 0, rest: 0, air: 0, sprayed: 0, sleep: 0, still: 0, turn: 0, chew: 0 }); m.y = this.stand(m.x, m.z); this.news.length = 0; this.target = null;
    for (const h of this.hunters) { h.off = 14 * mode.peace; h.prey = null; if (h.home) { h.x = h.home.x; h.z = h.home.z; h.yaw = h.home.way; h.mood = 'wait'; } else { h.mood = 'roam'; if (seg(h.x, h.z, m.x, m.z) < 260) Object.assign(h, this.place(m, 330, 600)); } }
    if (life.stage === 1 && !this.millipedes.some((q) => seg(q.x, q.z, m.x, m.z) < 190)) { const q = this.millipedes[0]; Object.assign(q, this.place(m, 70, 150), { gone: 0, hurt: 0, coil: 0 }); this.lay(q); }
  }
  /** What this size eats: the nearest one, and what to call it. */
  food(): { x: number; y: number; z: number; label: string } | null {
    const { life } = this, p = this.me; if (life.adult || life.ready) return null; const inside = this.den; if (inside) { const q = porch(inside, 14); return { x: q.x, y: footing(q.x, q.z), z: q.z, label: 'Way out' }; } let best: { x: number; y: number; z: number; label: string } | null = null, d = Infinity; const take = (x: number, y: number, z: number, label: string) => { const q = seg(x, z, p.x, p.z) + (blocked(p, { x, z }) ? 70 : 0); if (q < d) { d = q; best = { x, y, z, label }; } };
    if (life.stage === 1) { for (const m of this.millipedes) if (m.gone <= 0) take(m.x, footing(m.x, m.z), m.z, 'Millipede'); } else for (const b of this.insects) if (b.gone <= 0 && b.winged === (life.stage === 2)) { const t = b.fly > 0 ? b.to : [b.x, b.y, b.z]; take(t[0], t[1], t[2], b.winged ? 'Winged insect' : 'Insect'); } return best;
  }
  private road: Way | null = null;
  /** The next point on the way to a place, round whatever trunk stands before it. `via` says that it is only a point on the way. */
  route<T extends { x: number; z: number; y?: number }>(f: T): T & { via?: boolean } { if (!blocked(this.me, f)) return f; const q = (this.road ??= new Way(-14)).next(this.me, f); return q.x === f.x && q.z === f.z ? f : { ...f, x: q.x, z: q.z, ...(f.y === undefined ? {} : { y: footing(q.x, q.z) }), via: true }; }
  /** The nearest den with a narrow doorway, and the nearest way out of sight. */
  get bed(): Flat { const m = this.me, d = DENS.filter((o) => !o.taken).reduce((a, b) => (seg(a.x, a.z, m.x, m.z) < seg(b.x, b.z, m.x, m.z) ? a : b)); return this.toward(d); }
  /** The next point on the way into a den: round its wall to the front, and then straight in. */
  toward(d: Den): Flat { const m = this.me, q = seg(m.x, m.z, d.x, d.z), off = wrapAngle(Math.atan2(m.x - d.x, m.z - d.z) - d.way); if (q < d.inner || onPath(d, m.x, m.z, 2)) return d; if (Math.abs(off) < 0.7 || q > d.r + 90) return porch(d); const a = d.way + off - Math.sign(off) * Math.min(Math.abs(off), 0.8), R = d.r + 16 + this.L * 0.3; return { x: d.x + Math.sin(a) * R, z: d.z + Math.cos(a) * R }; }
  get refuge(): Flat { const m = this.me; let best: Flat = this.bed, d = seg(best.x, best.z, m.x, m.z); for (const l of LOGS) { const h = holeOf(l), q = seg(h.x, h.z, m.x, m.z); if (q < d) { d = q; best = h; } } return best; }

  /** What a pounce from here would be aimed at. */
  get prey(): { x: number; z: number; r: number; head?: boolean } | null { const t = this.seek(); if (!t) return null; return t.kind === 'insect' ? { x: t.who.x, z: t.who.z, r: (t.who as Insect).size * 0.9 } : { x: t.who.x, z: t.who.z, r: 1.7, head: true }; }
  protected seek(): typeof this.target {
    const { me: m, mouth: q } = this, R = this.reach; let best: typeof this.target = null, d = R; const near = (x: number, z: number) => { const k = seg(x, z, q.x, q.z), a = Math.abs(wrapAngle(Math.atan2(x - m.x, z - m.z) - m.yaw)); return a < 0.62 || k < this.L * 0.3 ? k : Infinity; };
    for (const b of this.insects) if (b.gone <= 0 && b.fly <= 0 && (!b.winged || this.life.stage > 1)) { const k = near(b.x, b.z); if (k < d) { d = k; best = { kind: 'insect', who: b }; } } if (this.life.stage > 0) for (const b of this.millipedes) if (b.gone <= 0 && b.coil <= 0) { const k = near(b.x, b.z); if (k < d) { d = k; best = { kind: 'head', who: b }; } } return best;
  }

  update(dt: number, o: Order, playing: boolean): void {
    this.clock += dt; const { life, me: m } = this; life.update(dt); this.move(dt, life.alive ? o : { x: 0, z: 0, run: false, creep: false, leap: false }); this.bugs(dt); this.crawlers(dt); this.relatives(dt); this.hunt(dt, playing && life.alive && !this.calm && this.prized);
    if (life.ready && life.alive && this.snug(o.creep)) { m.sleep += dt / SLEEP; if (m.sleep >= 1) { m.sleep = 0; life.grow(); this.news.push('grown'); } } else m.sleep = Math.max(0, m.sleep - dt);
  }
  protected move(dt: number, o: Order): void {
    const { me: m, L } = this, full = Math.hypot(o.x, o.z), go = full > 0.08, run = go && o.run && !m.puffed && !o.creep; m.rest = Math.max(0, m.rest - dt); m.sprayed = Math.max(0, m.sprayed - dt); m.chew = Math.max(0, m.chew - dt);
    // It bends from side to side as it runs, which squeezes its lungs, so it runs out of breath and has to stop to breathe, as lizards do.
    m.breath = clamp(m.breath + (run && m.speed > L ? -dt / 3.1 : dt * (go ? 0.24 : 0.55))); if (m.breath <= 0) { if (!m.puffed) this.news.push('puffed'); m.puffed = true; } if (m.breath > 0.4) m.puffed = false;
    if (o.leap && m.leap <= 0 && m.rest <= 0 && !m.puffed) { m.leap = LEAP; m.breath = Math.max(0, m.breath - 0.13); this.target = this.seek(); this.news.push('leap'); this.aim = null; }
    const before = m.yaw; if (m.leap > 0) {
      const t = this.target?.who; if (t && (t as Insect).gone <= 0) this.aim = Math.atan2(t.x - m.x, t.z - m.z); if (this.aim !== null) m.yaw += clamp(wrapAngle(this.aim - m.yaw), -9 * dt, 9 * dt); const far = t ? clamp(seg(t.x, t.z, this.mouth.x, this.mouth.z) + L * 0.05, 0, this.reach) : this.reach * 0.8, v = t ? Math.min(far / Math.max(m.leap, dt), (this.reach * 1.25) / LEAP) : far / LEAP; m.speed = v; m.leap -= dt; m.air = Math.sin(Math.PI * clamp(1 - m.leap / LEAP)); this.step(Math.sin(m.yaw) * v * dt, Math.cos(m.yaw) * v * dt); this.bite(); if (m.leap <= 0) { m.leap = 0; m.air = 0; m.rest = 0.42; m.speed *= 0.2; if (this.target !== null || !this.caught) this.missed(); this.caught = false; }
    } else {
      const slow = (m.puffed ? 0.55 : 1) * (m.sprayed > 0 ? 0.5 : 1) * (m.chew > 0 ? 0.35 : 1) * (this.afloat ? 0.55 : m.y < 0.3 ? 0.7 : 1), want = !go || m.rest > 0.2 ? 0 : (o.creep ? 0.95 * L : run ? 6.2 * L + 28 : 2.4 * L + 12) * slow * Math.min(1, full); m.speed = damp(m.speed, want, want > m.speed ? 9 : 12, dt);
      // Somebody who crouches still turns to face whatever small thing comes to sit close by.
      if (!go && o.creep) { const b = this.insects.filter((q) => q.gone <= 0 && (q.fly <= 0 || q.fly < 0.5) && (!q.winged || this.life.stage > 1)).sort((p, q) => seg(p.x, p.z, m.x, m.z) - seg(q.x, q.z, m.x, m.z))[0]; if (b && seg(b.x, b.z, m.x, m.z) < this.reach + L * 0.6) m.yaw += clamp(wrapAngle(Math.atan2(b.x - m.x, b.z - m.z) - m.yaw), -1, 1) * (1 - Math.exp(-3.5 * dt)); }
      if (go) m.yaw += clamp(wrapAngle(Math.atan2(o.x, o.z) - m.yaw), -1, 1) * (1 - Math.exp(-(o.creep ? 7 : 10) * dt)); this.step(Math.sin(m.yaw) * m.speed * dt, Math.cos(m.yaw) * m.speed * dt);
    }
    m.yaw = wrapAngle(m.yaw); m.turn = damp(m.turn, wrapAngle(m.yaw - before) / Math.max(dt, 1e-3), 12, dt); m.still = m.speed < L * 0.5 ? m.still + dt : 0; m.y = this.stand(m.x, m.z);
  }
  protected caught = false; protected round = 1;
  protected step(dx: number, dz: number): void {
    const { me: m, L, w } = this, ok = (x: number, z: number) => this.wades(x, z), p = { x: m.x + dx, z: m.z + dz }; if (!ok(p.x + dx * 2, p.z + dz * 2)) { const e = 2, gx = height(m.x + e, m.z) - height(m.x - e, m.z), gz = height(m.x, m.z + e) - height(m.x, m.z - e), g = Math.hypot(gx, gz) || 1, into = (dx * gx + dz * gz) / g; if (into < 0) { p.x -= (gx / g) * into; p.z -= (gz / g) * into; } p.x += (gx / g) * 4 * L * 0.004; p.z += (gz / g) * 4 * L * 0.004; }
    const far = Math.hypot(p.x, p.z); if (far > WOOD) { p.x *= WOOD / far; p.z *= WOOD / far; }
    for (let i = 0; i < 3; i++) { keepOut(p, w, this.flat); const s = Math.sin(m.yaw) * L * 0.3, c = Math.cos(m.yaw) * L * 0.3, q = { x: p.x + s, z: p.z + c }; if (keepOut(q, w, this.flat)) { p.x = q.x - s; p.z = q.z - c; } } keepOut(p, w, this.flat);
    // Whoever runs straight at a trunk slips round it instead of stopping dead.
    const want = Math.hypot(dx, dz); if (want > 1e-4 && Math.hypot(p.x - m.x, p.z - m.z) < want * 0.6) { const o = [...TREES, ...DENS].find((t) => { const q = seg(t.x, t.z, p.x, p.z); return q > t.r * 0.95 && q < t.r * 1.06 + w * 2 + L * 0.35; }); if (o) { const ox = o.x - m.x, oz = o.z - m.z, k = Math.hypot(ox, oz) || 1, turn = (dx * oz - dz * ox) / (want * k), way = Math.abs(turn) > 0.04 ? Math.sign(turn) : this.round; this.round = way; p.x += (oz / k) * way * want * 0.7; p.z -= (ox / k) * way * want * 0.7; keepOut(p, w, this.flat); } }
    m.x = p.x; m.z = p.z;
  }
  protected bite(): void {
    const q = this.mouth, { life, L, me: m } = this, t = this.target; if (t?.kind === 'insect' && t.who) { const b = t.who as Insect; if (seg(b.x, b.z, q.x, q.z) < L * 0.14 + b.size * 0.4 && b.fly <= 0) { b.gone = 14; m.chew = 0.35; this.target = null; this.caught = true; this.feed(b.winged === (life.stage === 2) ? 1 : 0.34, b.winged ? 'winged' : 'insect'); } return; }
    if (life.stage > 0) for (const b of this.millipedes) { if (b.gone > 0 || b.coil > 0) continue; if (seg(b.x, b.z, q.x, q.z) < L * 0.12 + 1.7) { this.target = null; this.caught = true; b.hurt++; if (b.hurt > 1) { b.gone = 22; m.chew = 0.8; this.feed(life.stage === 1 ? 1 : 0.5, 'millipede'); } else { b.quick = 2.6; b.yaw += this.r() < 0.5 ? 1.5 : -1.5; this.news.push('held'); } return; }
      if (this.body(b).slice(3).some((s) => seg(s.x, s.z, q.x, q.z) < L * 0.09 + 0.9) && m.leap < LEAP * 0.5) { this.target = null; this.caught = true; b.coil = 4.5; b.hurt = 0; m.sprayed = SPRAYED; m.breath = Math.min(m.breath, 0.3); this.news.push('sprayed'); return; } }
  }
  protected feed(worth: number, what: string): void { this.life.eat(worth); this.news.push('caught', what); if (this.life.ready) this.news.push('ready'); }
  protected missed(): void { this.target = null; this.news.push('missed'); const { me: m } = this; for (const b of this.insects) if (b.fly <= 0 && b.gone <= 0 && seg(b.x, b.z, m.x, m.z) < 26 + this.L * 2) b.alarm += 0.75; }

  protected bugs(dt: number): void {
    const { me: m, L } = this, loud = m.speed / (2.4 * L + 12), awake = this.life.alive && !this.hiddenDeep; for (const b of this.insects) {
      if (b.gone > 0) { if ((b.gone -= dt) <= 0) { b.gone = 0; if (b.winged) this.settle(b, this.perchFor(b, true)); else { const p = this.place(m, 120, 420); b.x = p.x; b.z = p.z; b.y = height(p.x, p.z); } b.alarm = 0; } continue; }
      if (b.fly > 0) { b.fly = Math.max(0, b.fly - dt); const t = 1 - b.fly / b.flight, high = b.winged ? 46 : 7, loop = b.winged ? Math.sin(Math.PI * t) * 60 : 0, a = b.seed + this.clock * 1.6, x = lerp(b.from[0], b.to[0], smooth(0, 1, t)) + Math.sin(a) * loop, z = lerp(b.from[2], b.to[2], smooth(0, 1, t)) + Math.cos(a) * loop; if (Math.hypot(x - b.x, z - b.z) > 1e-3) b.yaw = Math.atan2(x - b.x, z - b.z); b.x = x; b.z = z; b.y = lerp(b.from[1], b.to[1], t) + Math.sin(Math.PI * t) ** 0.7 * high; if (b.fly === 0) { b.alarm = 0; b.sit = 5 + this.r() * 6; } continue; }
      const d = seg(b.x, b.z, m.x, m.z); if (b.winged) { b.tired = Math.max(0, b.tired - dt * 0.03);
        // A large one sees well: it leaves as soon as somebody walks up, and comes back to where it sat when nothing moves there.
        if (d < 78 && awake) b.alarm += dt * (loud < 0.12 ? (d < 40 ? 0.3 : 0.05) : loud < 0.5 ? 0.85 : 3.5) * (1 - 0.85 * b.tired); else b.alarm = Math.max(0, b.alarm - dt); b.sit -= dt; if (b.alarm > 1) { b.tired = Math.min(1, b.tired + 0.24); this.take(b, b.perch, 2.6 + this.r() * 1.2); } else if (b.sit <= 0) { const near = d < 110 && m.still > 0.5 && this.life.stage === 2; if (near) b.sit = 3; else this.take(b, this.perchFor(b, false), 3.5 + this.r() * 2); }
      } else {
        const ear = L * 2.4 + 24; b.tired = Math.max(0, b.tired - dt * 0.06); b.alarm = d < ear && awake ? b.alarm + dt * (loud < 0.08 ? -0.4 : loud < 0.36 ? 0.16 : loud < 1.2 ? 1.5 : 4) * (1.25 - d / ear) * (1 - 0.6 * b.tired) : b.alarm - dt * 0.5; b.alarm = Math.max(0, b.alarm); if (Math.sin(this.clock * 0.7 + b.seed * 2.1) > 0.93) { b.yaw += dt * 1.5 * Math.sin(b.seed); b.x += Math.sin(b.yaw) * 1.6 * dt; b.z += Math.cos(b.yaw) * 1.6 * dt; b.y = height(b.x, b.z); }
        if (b.alarm > 1) { const p = this.place(b, 34, 74), t = footing(p.x, p.z); b.tired = Math.min(1, b.tired + 0.5); b.from = [b.x, b.y, b.z]; b.to = [p.x, t, p.z]; b.fly = b.flight = 0.75; if (d < 60) this.news.push('fled'); }
      }
    }
  }
  protected get hiddenDeep(): boolean { return !!this.den; }
  protected perchFor(b: Insect, far: boolean): number { const m = this.me; let k = b.perch; for (let i = 0; i < 24; i++) { k = Math.floor(this.r() * PERCHES.length); const p = PERCHES[k], d = seg(p.x, p.z, m.x, m.z); if (this.insects.some((o) => o !== b && o.perch === k)) continue; if (far ? d > 120 && d < 520 : d < 560 && seg(p.x, p.z, b.x, b.z) < 420) break; } return k; }
  protected settle(b: Insect, k: number): void { const p = PERCHES[k]; b.perch = k; b.x = p.x; b.z = p.z; b.y = height(p.x, p.z) + p.high; b.sit = 4; }
  protected take(b: Insect, k: number, seconds: number): void { const p = PERCHES[k], y = height(p.x, p.z) + p.high; if (b.alarm > 1 && seg(b.x, b.z, this.me.x, this.me.z) < 90) this.news.push('flew'); b.perch = k; b.from = [b.x, b.y, b.z]; b.to = [p.x, y, p.z]; b.fly = b.flight = seconds; b.alarm = 0; }

  /** Where the rings of a millipede are, from the head back. */
  body(m: Millipede, n = 18): (Flat & { yaw: number })[] {
    const out: (Flat & { yaw: number })[] = [], gap = m.long / n; for (let i = 0; i < n; i++) { const t = (i * gap) / 0.5, k = Math.min(m.trail.length - 2, Math.floor(t)), f = t - k, a = m.trail[k], b = m.trail[k + 1]; let x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f), yaw = Math.atan2(a.x - b.x, a.z - b.z); if (m.roll > 0.01) { const q = (i / n) * 9.5, R = 0.7 + (m.long / 11) * (i / n) * 1.5, cx = m.trail[8].x, cz = m.trail[8].z; x = lerp(x, cx + Math.sin(q) * R, m.roll); z = lerp(z, cz + Math.cos(q) * R, m.roll); yaw = lerp(yaw, yaw + wrapAngle(q - Math.PI / 2 - yaw), m.roll); } out.push({ x, z, yaw }); } return out;
  }
  protected crawlers(dt: number): void {
    for (const m of this.millipedes) {
      if (m.gone > 0) { if ((m.gone -= dt) <= 0) { m.gone = 0; m.hurt = 0; m.coil = m.roll = 0; Object.assign(m, this.place(this.me, 130, 420)); this.lay(m); } continue; } m.coil = Math.max(0, m.coil - dt); m.quick = Math.max(0, m.quick - dt); m.roll = damp(m.roll, m.coil > 0 ? 1 : 0, 5, dt); if (m.coil > 0 || m.roll > 0.15) continue; if (m.quick <= 0 && m.hurt > 0 && seg(m.x, m.z, this.me.x, this.me.z) > 170) m.hurt = 0;
      if ((m.think -= dt) < 0) { m.think = 1 + this.r() * 2; m.way = (this.r() - 0.5) * 1.3; } const v = m.quick > 0 ? 9 : 3.4; m.yaw += (m.way + 0.5 * Math.sin(this.clock * 1.4 + m.seed)) * dt * (m.quick > 0 ? 1.6 : 1); const p = { x: m.x + Math.sin(m.yaw) * v * dt, z: m.z + Math.cos(m.yaw) * v * dt }; if (keepOut(p, 2.4, false) || height(p.x, p.z) < 1.2 || Math.hypot(p.x, p.z) > WOOD - 30 || shore(p.z) - p.x < 20) m.yaw += 2.2 * dt * (m.seed % 2 ? 1 : -1) * 2; if (height(p.x, p.z) > 0.6) { m.x = p.x; m.z = p.z; }
      // The trail keeps a point every half centimetre, with the head always in front of it.
      m.trail[0] = { x: m.x, z: m.z }; if (seg(m.trail[1].x, m.trail[1].z, m.x, m.z) >= 0.5) { m.trail.unshift({ x: m.x, z: m.z }); m.trail.length = 40; }
    }
  }
  protected relatives(dt: number): void {
    for (const k of this.kin) {
      const foe = this.hunters.find((h) => h.kind === 'dendrerpeton' && !h.home && seg(h.x, h.z, k.x, k.z) < (h.prey === 'kin' ? 170 : 95)); if (foe && k.fear <= 0) { k.den = DENS.filter((d) => !d.taken).reduce((a, b) => (seg(a.x, a.z, k.x, k.z) + 0.6 * -seg(a.x, a.z, foe.x, foe.z) < seg(b.x, b.z, k.x, k.z) + 0.6 * -seg(b.x, b.z, foe.x, foe.z) ? a : b)); k.fear = 9; } k.fear = Math.max(0, k.fear - dt); k.rest = Math.max(0, k.rest - dt); if (k.fear <= 0) k.den = null;
      const inDen = k.den && seg(k.den.x, k.den.z, k.x, k.z) < k.den.inner * 0.8, goal = k.den ? (inDen ? k : seg(k.x, k.z, k.den.x, k.den.z) < k.den.r + 24 ? k.den : porch(k.den)) : k.goal, d = seg(goal.x, goal.z, k.x, k.z), v = inDen || k.rest > 0 ? 0 : k.fear > 0 ? 128 : 46; k.speed = damp(k.speed, v, 7, dt);
      if (!k.den && d < 14 && k.rest <= 0) { k.rest = 1.5 + this.r() * 4; const b = this.insects.filter((q) => q.winged && q.gone <= 0 && q.fly <= 0).sort((a, c) => seg(a.x, a.z, k.x, k.z) - seg(c.x, c.z, k.x, k.z))[0]; if (b && seg(b.x, b.z, k.x, k.z) < 22) b.gone = 20; k.goal = this.r() < 0.2 && b ? { x: b.x, z: b.z } : this.place(k, 90, 380); } this.drive(k, goal, dt, 1.2, 5);
    }
  }
  /** Walks somebody towards a place and round whatever stands in the way. */
  protected drive(k: { x: number; z: number; yaw: number; speed: number }, goal: Flat, dt: number, w: number, turn: number, deep = (k as Hunter).kind === 'calligenethlon' ? -14 : -5): void {
    const d = seg(goal.x, goal.z, k.x, k.z), J = this.jams.get(k) ?? { t: 0, round: 0, side: 1 }; this.jams.set(k, J); J.round = Math.max(0, J.round - dt); const way = Math.atan2(goal.x - k.x, goal.z - k.z) + (J.round > 0 ? J.side * 1.25 : 0); if (d > 1) k.yaw = wrapAngle(k.yaw + clamp(wrapAngle(way - k.yaw), -1, 1) * (1 - Math.exp(-turn * dt))); const p = { x: k.x + Math.sin(k.yaw) * k.speed * dt, z: k.z + Math.cos(k.yaw) * k.speed * dt }, q = { ...p }; if (keepOut(q, w, false)) { const nx = q.x - p.x, nz = q.z - p.z, n = Math.hypot(nx, nz) || 1, side = Math.sign(-(nz / n) * (goal.x - k.x) + (nx / n) * (goal.z - k.z)) || 1; q.x += (-nz / n) * side * k.speed * dt * 0.8; q.z += (nx / n) * side * k.speed * dt * 0.8; keepOut(q, w, false); } const was = d; if (height(q.x, q.z) > deep) { k.x = q.x; k.z = q.z; } else k.yaw += 2.5 * dt;
    // Whoever gets no nearer for a while goes round whatever is in the way, now to this side and now to that.
    const won = was - seg(goal.x, goal.z, k.x, k.z); J.t = k.speed < 8 || J.round > 0 || won > k.speed * dt * 0.3 ? Math.max(0, J.t - dt) : J.t + dt; if (J.t > 0.7) { J.t = 0; J.round = 1 + this.r(); J.side = -J.side; }
  }
  protected jams = new WeakMap<object, { t: number; round: number; side: number }>();


  /** How near the player is to being caught, 0 to 1, and by whom. */
  get danger(): { level: number; who: Hunter | null } { let level = 0, who: Hunter | null = null; for (const h of this.hunters) { const v = h.prey !== 'me' ? 0 : h.mood === 'stalk' ? 0.55 : h.mood === 'aim' || h.mood === 'strike' ? 1 : 0; if (v > level) { level = v; who = h; } } return { level, who }; }
  protected hunt(dt: number, able: boolean): void {
    const { me: m, life, L } = this, felt = m.speed / (2.4 * L + 12), small = life.stage === 0, free = !this.hunters.some((h) => h.prey === 'me');
    for (const h of this.hunters) {
      h.off -= dt; h.timer -= dt; h.fed -= dt; const scorpion = h.kind === 'scorpion', d = seg(h.x, h.z, m.x, m.z), S = h.length, head = { x: h.x + Math.sin(h.yaw) * S * 0.42, z: h.z + Math.cos(h.yaw) * S * 0.42 }, close = seg(head.x, head.z, m.x, m.z), may = able && life.grace <= 0 && h.off <= 0 && this.eats(h), giant = h.kind === 'calligenethlon'; h.jaw = damp(h.jaw, h.mood === 'aim' || h.mood === 'strike' ? 1 : 0, 12, dt);
      if (h.home) { this.lodger(h, dt, able && this.eats(h)); continue; }
      if (h.prey === 'me' && !may) this.leave(h, 'left', 4);
      if (h.mood === 'roam') {
        // A scorpion feels steps through the ground. Dendrerpeton looks ahead of itself, and hears somebody run.
        const notice = may && free && !this.hidden && (scorpion ? d < 74 * mode.sight && felt > 0.5 : d < this.sight * mode.sight && (Math.abs(wrapAngle(Math.atan2(m.x - h.x, m.z - h.z) - h.yaw)) < 1.25 || d < 90 || felt > 1.3) && (!giant || m.still < 0.3 || d < 75)); if (notice) { h.prey = 'me'; h.mood = 'stalk'; h.timer = 11; h.lost = 0; this.news.push(scorpion ? 'felt' : 'seen'); continue; }
        if (h.fed <= 0 && !scorpion && h.prey !== 'kin') { const k = this.kin.find((q) => !q.den && seg(q.x, q.z, h.x, h.z) < 260); if (k) { h.prey = 'kin'; h.timer = 8; } else h.fed = 5; } const k = h.prey === 'kin' ? this.kin.reduce((a, b) => (seg(a.x, a.z, h.x, h.z) < seg(b.x, b.z, h.x, h.z) ? a : b)) : null; if (k && (h.timer < 0 || (k.den && seg(k.x, k.z, k.den.x, k.den.z) < k.den.r))) { h.prey = null; h.fed = 25 + this.r() * 25; h.goal = this.place(h, 120, 420); }
        h.speed = damp(h.speed, k ? 84 : scorpion ? (Math.sin(this.clock * 0.6 + S) > 0 ? 5 : 0) : h.hurry ?? 26, 3, dt); if (seg(h.goal.x, h.goal.z, h.x, h.z) < S && h.hurry === undefined) h.goal = h.off <= 0 && this.r() < this.linger && d < 900 ? this.place(m, 20, scorpion ? 60 : 200) : this.place(h, 90, scorpion ? 200 : 480);
        // A scorpion is slow, so one that is far off comes out of the litter somewhere nearer, behind the player.
        if (scorpion && small && able && h.off <= 0 && d > 250) { const p = this.place(m, 105, 170); if (Math.abs(wrapAngle(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw)) > 1.7) { h.x = p.x; h.z = p.z; h.goal = this.place(m, 10, 50); } h.off = 2; }
 this.drive(h, k ?? h.goal, dt, S * 0.1, k ? 4 : 2.2);
      } else if (h.mood === 'stalk') {
        const lost = this.hidden || (scorpion && felt < 0.3 && d > 13); h.lost = lost ? h.lost + dt : Math.max(0, h.lost - dt * 0.5); if (h.lost > (scorpion ? 1.3 : this.safe ? 2.2 : 1.6) || h.timer < 0) { this.leave(h, this.safe ? 'shut' : 'lost', 16); continue; }
        // It gains on a walking animal, but not on one that runs.
        const v = scorpion ? 21 : 2.7 * L + 44, goal = lost && this.safe ? (this.den ? porch(this.den, S * 0.45) : m) : m; h.speed = damp(h.speed, lost && seg(goal.x, goal.z, h.x, h.z) < S * 0.55 ? 0 : v, 4, dt); this.drive(h, goal, dt, S * 0.1, 4.5); if (!lost && close < (scorpion ? 6.5 : 27) + L * 0.2) { h.mood = 'aim'; h.timer = WARN * mode.warn; h.mark = { x: m.x + Math.sin(m.yaw) * m.speed * 0.25, z: m.z + Math.cos(m.yaw) * m.speed * 0.25 }; this.news.push('aims'); }
      } else if (h.mood === 'aim') { h.speed = damp(h.speed, 0, 12, dt); if (h.timer > 0.22) h.mark = { x: lerp(h.mark.x, m.x, 8 * dt), z: lerp(h.mark.z, m.z, 8 * dt) }; h.yaw += wrapAngle(Math.atan2(h.mark.x - h.x, h.mark.z - h.z) - h.yaw) * (1 - Math.exp(-9 * dt)); if (this.safe) { this.leave(h, 'shut', 16); continue; } if (h.timer <= 0) { h.mood = 'strike'; h.timer = 0.24; this.news.push('strikes'); } }
      else if (h.mood === 'strike') {
        const t = seg(h.mark.x, h.mark.z, head.x, head.z); h.speed = Math.min(t / Math.max(h.timer, 0.03), scorpion ? 60 : 210); this.drive(h, h.mark, dt, S * 0.1, 1); if (close < (scorpion ? 2.2 : giant ? 7 : 4.6) + L * 0.2 && !this.safe) this.bitten(h); else if (h.timer <= 0) { h.mood = 'rest'; h.timer = scorpion ? 1.3 : 1.15; this.news.push('dodged'); }
      } else { h.speed = damp(h.speed, 0, 10, dt); if (h.timer <= 0) { if (h.prey === 'me' && h.off <= 0) { h.mood = 'stalk'; h.timer = 6; } else h.mood = 'roam'; } }
    }
  }
  /** How often a hunter with nothing to do comes back to where the player is. */ protected get linger(): number { return 0.1; }
  /** Whether anybody would hunt it at this size. */ protected get prized(): boolean { return !this.life.adult; }
  /** From how far a hunter on four legs sees the player. */ protected get sight(): number { return 210; }
  /** Whether this one hunts the player at its size. */ protected eats(h: Hunter): boolean { return this.life.stage === 0 ? h.kind === 'scorpion' : h.kind === 'dendrerpeton'; }
  /** Somebody who lives in a wide hollow: it strikes at whoever comes in. */
  protected lodger(h: Hunter, dt: number, able: boolean): void {
    const d = h.home!, { me: m, L } = this, to = seg(d.x, d.z, m.x, m.z), door = porch(d, 0), enters = to < d.r + L * 0.25 && seg(door.x, door.z, m.x, m.z) < d.r; h.speed = 0; if (to < d.r + 70 && !this.seen.has(d)) { this.seen.add(d); this.news.push('tracks'); }
    if (h.mood === 'wait') { h.x = damp(h.x, d.x - Math.sin(d.way) * 6, 3, dt); h.z = damp(h.z, d.z - Math.cos(d.way) * 6, 3, dt); h.yaw = d.way; if (enters && able && this.life.grace <= 0) { h.prey = 'me'; h.mood = 'aim'; h.timer = 0.6 * mode.warn; this.news.push('lodger'); } }
    else if (h.mood === 'aim') { h.mark = { ...door }; if (h.timer <= 0) { h.mood = 'strike'; h.timer = 0.3; } } else if (h.mood === 'strike') { const k = 1 - clamp(h.timer / 0.3); h.x = lerp(h.x, d.x + Math.sin(d.way) * d.r * 0.62, k); h.z = lerp(h.z, d.z + Math.cos(d.way) * d.r * 0.62, k); if (seg(h.x + Math.sin(d.way) * h.length * 0.45, h.z + Math.cos(d.way) * h.length * 0.45, m.x, m.z) < 9 + L * 0.3 || to < d.r * 0.9) { this.bitten(h); return; } if (h.timer <= -0.5) { h.mood = 'wait'; h.prey = null; } } else if (h.timer <= 0) { h.mood = 'wait'; h.prey = null; }
  }
  protected leave(h: Hunter, why: string, off: number): void { h.prey = null; h.mood = 'roam'; h.off = off * mode.peace; h.fed = Math.min(h.fed, 4); h.goal = this.place(h, 200, 480); this.news.push(why); }
  protected bitten(h: Hunter): void { const r = this.life.bite(); h.mood = 'rest'; h.timer = 2; h.off = 24 * mode.peace; h.prey = h.home ? null : 'me'; if (r === 'safe') return; for (const o of this.hunters) o.off = Math.max(o.off, 14 * mode.peace); h.prey = null; this.news.push(`${r}:${h.home ? 'lodger' : h.kind}`); }
}
export { dryness };
