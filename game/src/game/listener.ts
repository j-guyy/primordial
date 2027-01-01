import { Way } from './ways.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { FERNS, footing, height, keepOut, LOGS, logOver, sandy, shore, WOOD, type Flat } from './coal-forest.ts';
import { HollowTrees, type Hunter, type Kin, type Order } from './hollow-trees.ts';
import type { Life, Stage } from './life.ts';
import { Lurker } from './shallows.ts';

/**
 * The rules of Dendrerpeton's life at Joggins, in cm and seconds: it lies still, hears where others step, and strikes once. That it listened like this is our guess,
 * from the place of a bone in its ear. No graphics here.
 */
export const DENDRERPETON_STAGES: Stage[] = [{ name: 'Larva', length: 5, food: 6 }, { name: 'Young', length: 14, food: 5 }, { name: 'Half grown', length: 24, food: 4 }, { name: 'Adult', length: 35, food: 0 }];
/** How long a strike takes, and how long it takes to hear as well as it can. */
export const STRIKE = 0.2, HUSH = 1.3;
/** Something small that lives out of sight, under mud or dead leaves, and moves in short hops. Each hop can be heard. */
export interface Quarry { x: number; z: number; yaw: number; size: number; /** Seconds to the next hop, and left of this one. */ wait: number; hop: number; /** How far out of the mud it is, 0 to 1. */ out: number; /** Seconds since it was last heard. */ heard: number; /** Seconds it stays frozen, after a fright. */ fright: number; gone: number; seed: number }
/** A ring that spreads from where somebody has stepped, as far as the player can hear it. */
export interface Echo { x: number; z: number; age: number; size: number; kind: 'prey' | 'foe' | 'kin' | 'call' | 'answer' }
/** Stems that stand in the shallows, where a larva is out of sight while it keeps still. */
export const REEDS: { x: number; z: number; r: number }[] = Array.from({ length: 13 }, (_, i) => { const z = -720 + i * 120 + 30 * Math.sin(i * 4.1); return { x: shore(z) + 27 + 9 * Math.sin(i * 2.3), z, r: 17 + (i * 5) % 7 }; });
/** The middles of the black pools between the trees. */
export const POOLS: Flat[] = (() => { const all: (Flat & { h: number })[] = []; for (let x = -WOOD; x < WOOD; x += 16) for (let z = -WOOD; z < 420; z += 16) { if (Math.hypot(x, z) > WOOD - 90 || shore(z) - x < 130) continue; const h = height(x, z); if (h < -7 && height(x + 20, z) < -4 && height(x - 20, z) < -4 && height(x, z + 20) < -4 && height(x, z - 20) < -4 && [0, 12, -12].every((q) => footing(x + q, z) < -5.6 && footing(x, z + q) < -5.6)) all.push({ x, z, h }); } all.sort((a, b) => a.h - b.h); const out: Flat[] = []; for (const p of all) if (out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 150)) out.push({ x: p.x, z: p.z }); return out; })();
const far = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z), nearest = <T extends Flat>(p: Flat, list: T[]): T => list.reduce((a, b) => (far(a, p) < far(b, p) ? a : b));

interface Struck { who: object; x: number; z: number; r: number; kind: 'quarry' | 'young' | 'winged' | 'millipede'; along: number }

export class Listener extends HollowTrees {
  /** How well it hears now, 0 to 1. */ hear = 0; /** Held down to lie still. */ hush = false; quarry: Quarry[] = []; /** Young Hylonomus on their ways between the trees. */ young: Kin[] = []; echoes: Echo[] = []; fish: Lurker; private kindOf = -1; /** The young one that is on its way past the player, where it goes then, and seconds to the next. */ private passing: Kin | null = null; private beyond: Flat = { x: 0, z: 0 }; private due = 2; private line: { x: number; z: number; far: number } | null = null; /** Seconds until each walker is heard again. */ private ticks = new Map<object, number>();
  /** Night: everybody is heard, and only what is heard is seen. */ night = false; /** While it is kept still from outside. */ held = false;
  constructor(life: Life) {
    super(life); this.insects = this.insects.filter((b) => b.winged); this.hunters = this.hunters.filter((h) => h.kind !== 'dendrerpeton' || h.home); for (let i = 0; i < 2; i++) this.hunters.push(this.hunter('calligenethlon', this.place(), 110)); this.hunters.push(this.hunter('dendrerpeton', this.place(), 33));
    for (let i = 0; i < 8; i++) this.young.push({ ...this.place(), yaw: 0, speed: 0, length: 11 + (i % 3), goal: this.place(), rest: i % 3, fear: 0, den: null }); this.fish = new Lurker((x, z) => height(x, z), 46, (t) => { const z = this.me.z + lerp(-300, 300, t); return { x: shore(z) + 118, z }; });
  }
  override get w(): number { const s = this.life.stage; return this.L * (s > 1 ? 0.17 : 0.13); } get larva(): boolean { return this.life.stage === 0; }
  /** A half-grown one is too thick for the gap under a log. */ protected override get flat(): boolean { return this.life.stage < 2; }
  override get safe(): boolean { return !this.larva && this.flat && !!logOver(this.me.x, this.me.z); }
  /** Deep enough to sink to the eyes. */ get wet(): boolean { const { x, z } = this.me; return footing(x, z) < -Math.min(this.L * 0.16, 5.4); }
  protected override wades(x: number, z: number): boolean { return x < shore(z) + 24; }
  get sunk(): boolean { return this.hush && this.wet; }
  override get cover(): boolean { const { x, z } = this.me; if (this.larva) return REEDS.some((r) => Math.hypot(r.x - x, r.z - z) < r.r); return FERNS.some((f) => Math.hypot(f.x - x, f.z - z) < f.r) || this.sunk; }
  override get hidden(): boolean { return this.safe || (this.cover && this.me.still > 0.25); }
  override stand(x: number, z: number): number { const g = footing(x, z); return this.larva ? Math.max(g + this.L * 0.2, Math.min(-this.L * 0.3, g + this.L * 0.55)) : Math.max(g, this.hush ? -this.L * 0.105 : -this.L * 0.045); }
  /** How far it hears, and how far a strike carries. */ get ear(): number { return (this.L * 4 + 22) * (0.35 + 0.65 * this.hear) * (this.night ? 3.4 : this.life.stage > 1 ? 1.5 : 1); } override get reach(): number { return this.L * (0.5 + 1.75 * this.hear); } private get wide(): number { return this.L * 0.13 + 0.8; }
  protected override get sight(): number { return this.night ? 85 : 210; } /** Others of its kind that have come to its call. */ guests: Hunter[] = [];
  /** Sends somebody somewhere. */ lead(h: Hunter, goal: Flat, speed: number, dt: number): void { h.speed = damp(h.speed, far(h, goal) < h.length * 0.6 ? 0 : speed, 4, dt); this.drive(h, this.way.next(h, goal), dt, h.length * 0.08, 3.5, -40); } private way = new Way();
  spot(near: Flat, lo: number, hi: number): Flat { return this.place(near, lo, hi); } another(p: Flat, length: number): Hunter { return this.hunter('dendrerpeton', p, length); }
  protected override get linger(): number { return this.night ? 0.12 : 0.6; }
  protected override get prized(): boolean { return !this.life.adult || this.night; }
  protected override eats(h: Hunter): boolean { return h.kind === 'calligenethlon' && !this.larva; }
  override get bed(): Flat { const m = this.me; if (this.larva) { let best = { x: shore(m.z) - 14, z: m.z }; for (const q of [-40, 40, 0]) { const z = m.z + q; for (let x = shore(z) + 30; x > shore(z) - 40; x -= 3) if (height(x, z) > 1.5) { const p = { x: x - 6, z }; if (far(p, m) < far(best, m) || height(best.x, best.z) < 1) best = p; break; } } return best; } return nearest(m, POOLS); }
  override get refuge(): Flat { const m = this.me; if (this.larva) return nearest(m, REEDS); const all: Flat[] = [...FERNS, ...POOLS]; if (this.flat) for (const l of LOGS) all.push({ x: l.x + Math.sin(l.yaw) * l.hole, z: l.z + Math.cos(l.yaw) * l.hole }); const h = this.danger.who, back = (p: Flat) => far(p, m) + (h && far(p, h) < far(p, m) ? 120 : 0); return all.reduce((a, b) => (back(a) < back(b) ? a : b)); }

  override begin(): void {
    const { me: m, life } = this, keep = { x: m.x, z: m.z }; super.begin(); if (this.larva) Object.assign(m, { x: shore(30) + 34, z: 30, yaw: 0.3 }); else if (keep.x || keep.z) Object.assign(m, this.dryNear(keep)); else Object.assign(m, this.dryNear(POOLS[0])); m.y = this.stand(m.x, m.z); this.hear = 0; this.line = null; this.echoes.length = 0; this.hush = false; this.ticks.clear();
    if (this.kindOf !== life.stage) this.settleIn(); this.fish.place(0.05); for (const h of this.hunters) if (!h.home && far(h, m) < 330) Object.assign(h, this.place(m, 380, 620));
  }
  private dryNear(p: Flat): Flat { for (let d = 0; d < 260; d += 12) for (let a = 0; a < 6.28; a += 0.5) { const q = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; if (height(q.x, q.z) > 1.2 && Math.hypot(q.x, q.z) < WOOD - 40) { const k = { ...q }; if (!keepOut(k, 5, false)) return q; } } return { x: 0, z: 0 }; }
  /** Fills the mud, or the dead leaves, with what this size eats. */
  private settleIn(): void { this.kindOf = this.life.stage; const s = this.life.stage; this.quarry = s > 1 ? [] : Array.from({ length: s ? 30 : 26 }, (_, i) => { const q: Quarry = { x: 0, z: 0, yaw: this.r() * 6.28, size: s ? 2 + this.r() : 1.3 + this.r() * 0.5, wait: this.r() * 2, hop: 0, out: 0, heard: 9, fright: 0, gone: 0, seed: i }; this.hide(q, i < 9 ? 90 : 300); return q; }); }
  private hide(q: Quarry, reach: number): void { const m = this.me; for (let i = 0; i < 40; i++) { const p = this.larva ? (() => { const z = clamp(m.z + (this.r() - 0.5) * 2 * reach, -800, 800); return { x: shore(z) + 6 + this.r() * 80, z }; })() : this.place(m, 24, reach + 40); if (far(p, m) > this.L * 3 && this.fits(p.x, p.z)) { q.x = p.x; q.z = p.z; return; } } q.gone = 2; }
  private fits(x: number, z: number): boolean { if (!this.larva) return height(x, z) > 1 && sandy(x, z) < 0.7 && Math.hypot(x, z) < WOOD - 30; const h = height(x, z); return h < -2.4 && h > -36; }

  /** What a strike would hit if it came now. */
  get struck(): Struck | null {
    const m = this.me, s = Math.sin(m.yaw), c = Math.cos(m.yaw), from = this.L * 0.42, to = from + this.reach; let best: Struck | null = null; for (const o of this.all()) { const dx = o.x - m.x, dz = o.z - m.z, along0 = dx * s + dz * c, t = STRIKE * clamp(along0 / to), x = o.x + o.vx * t, z = o.z + o.vz * t, along = (x - m.x) * s + (z - m.z) * c, side = Math.abs((x - m.x) * c - (z - m.z) * s); if (along > from * 0.5 && along < to + o.r * 0.5 && side < this.wide + o.r && (!best || along < best.along)) best = { ...o, x, z, along }; } return best;
  }
  private *all(): Generator<{ who: object; x: number; z: number; vx: number; vz: number; r: number; kind: 'quarry' | 'young' | 'winged' | 'millipede' }> {
    const s = this.life.stage; for (const q of this.quarry) if (q.gone <= 0 && q.heard < 2.6) { const v = q.hop > 0 ? this.hopSpeed(q) : 0; yield { who: q, x: q.x, z: q.z, vx: Math.sin(q.yaw) * v, vz: Math.cos(q.yaw) * v, r: q.size * 0.45, kind: 'quarry' }; }
    if (s > 1) { for (const k of this.young) if (k.rest < 90) yield { who: k, x: k.x, z: k.z, vx: Math.sin(k.yaw) * k.speed, vz: Math.cos(k.yaw) * k.speed, r: k.length * 0.24, kind: 'young' }; for (const b of this.millipedes) if (b.gone <= 0) yield { who: b, x: b.x, z: b.z, vx: 0, vz: 0, r: 1.4, kind: 'millipede' }; } if (s > 0) for (const b of this.insects) if (b.gone <= 0 && b.fly <= 0) yield { who: b, x: b.x, z: b.z, vx: 0, vz: 0, r: 1.6, kind: 'winged' };
  }
  override get prey(): { x: number; z: number; r: number } | null { const t = this.life.adult || this.life.ready ? null : this.struck; return t && { x: t.x, z: t.z, r: Math.max(t.r * 1.3, this.L * 0.1) }; }
  override food(): { x: number; y: number; z: number; label: string } | null {
    const { life, me: m } = this; if (life.adult || life.ready) return null; if (life.stage > 1) { const k = this.young.filter((q) => q.rest < 90 && !q.den), b = k.length ? k.reduce((a, c) => (far(a, m) < far(c, m) ? a : c)) : null; if (!b) return null; /* the arrow leads to a hiding place beside its way, not to the animal */ if (!this.cover && far(b, m) < 330) { const q = nearest(m, [...FERNS, ...POOLS]); return { x: q.x, y: height(q.x, q.z), z: q.z, label: 'Lie in wait here' }; } return { x: b.x, y: height(b.x, b.z), z: b.z, label: 'Young Hylonomus' }; }
    const all = this.quarry.filter((q) => q.gone <= 0), b = all.length ? nearest(m, all) : null; return b && { x: b.x, y: height(b.x, b.z), z: b.z, label: this.larva ? 'Shrimps in the mud' : 'Insects under the leaves' };
  }

  override update(dt: number, o: Order, playing: boolean): void { this.hush = (o.creep || this.held) && this.life.alive; super.update(dt, { ...o, creep: false }, playing); this.rummage(dt); this.listen(dt); if (this.larva) this.swimmers(dt, playing); this.ashore(); }
  /** Later it rests sunk in a pool to grow. */ protected override snug(): boolean { return this.hush && !this.larva && this.wet && this.me.still > 0.3; }
  /** A larva walks out of the water for good. */
  private ashore(): void { const { life, me: m } = this; if (this.larva && life.ready && life.alive && height(m.x, m.z) > 0.4) { life.grow(); this.fish.place(0.05); this.news.push('grown', 'ashore'); } if (this.kindOf !== life.stage) this.settleIn(); }
  protected override move(dt: number, o: Order): void {
    const { me: m, L } = this, full = Math.hypot(o.x, o.z), turn0 = m.yaw, still = this.hush, go = full > 0.08 && !still, run = go && o.run && !m.puffed; m.rest = Math.max(0, m.rest - dt); m.chew = Math.max(0, m.chew - dt); m.breath = clamp(m.breath + (run && m.speed > L ? -dt / 3.4 : dt * (go ? 0.22 : 0.5))); if (m.breath <= 0) { if (!m.puffed) this.news.push('puffed'); m.puffed = true; } if (m.breath > 0.4) m.puffed = false;
    if (o.leap && m.leap <= 0 && m.rest <= 0) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); this.line = { x: m.x + s * this.reach, z: m.z + c * this.reach, far: this.reach }; m.leap = STRIKE; this.caught = false; this.news.push('leap'); }
    if (m.leap > 0) { const v = this.line!.far / STRIKE; m.speed = v; m.leap = Math.max(0, m.leap - dt); m.air = this.larva ? 0 : 0.4 * Math.sin(Math.PI * clamp(1 - m.leap / STRIKE)); this.go(Math.sin(m.yaw) * v * dt, Math.cos(m.yaw) * v * dt); this.snap(); if (m.leap <= 0 || this.caught) { m.leap = 0; m.air = 0; m.speed *= 0.1; m.rest = this.caught ? 0.5 : 0.75; if (!this.caught) this.misses(); this.hear = 0; } }
    else {
      const slow = (m.puffed ? 0.6 : 1) * (m.chew > 0 ? 0.3 : 1) * (!this.larva && m.y < -L * 0.03 ? 0.75 : 1), want = !go || m.rest > 0.3 ? 0 : (this.larva ? (run ? 6.5 * L + 14 : 2.8 * L + 9) : run ? 4.2 * L + 26 : 1.9 * L + 13) * slow * Math.min(1, full); m.speed = damp(m.speed, want, want > m.speed ? 7 : 11, dt);
      if (full > 0.08) { const d = wrapAngle(Math.atan2(o.x, o.z) - m.yaw), most = still ? 1.7 : 99; m.yaw += clamp(clamp(d, -1, 1) * (1 - Math.exp(-(still ? 6 : 8) * dt)), -most * dt, most * dt); }
      else if (still) { const q = this.loudest(); if (q) { const d = wrapAngle(Math.atan2(q.x - m.x, q.z - m.z) - m.yaw); if (Math.abs(d) < 1.5) m.yaw += clamp(d * 2.2, -0.75, 0.75) * dt; } }
      this.go(Math.sin(m.yaw) * m.speed * dt, Math.cos(m.yaw) * m.speed * dt);
    }
    m.yaw = wrapAngle(m.yaw); m.turn = damp(m.turn, wrapAngle(m.yaw - turn0) / Math.max(dt, 1e-3), 12, dt); m.still = m.speed < L * 0.3 ? m.still + dt : 0; this.hear = clamp(this.hear + (m.still > 0.15 && m.rest <= 0 ? dt / HUSH * (still ? 1 : 0.35) : -dt * 2.5)); const y = this.stand(m.x, m.z); m.y = this.larva ? damp(m.y, y, 6, dt) : y;
  }
  /** The prey that it turns to by itself while it lies still. */
  private loudest(): Flat | null { const m = this.me; let best: Flat | null = null, d = this.ear; for (const o of this.all()) { const k = far(o, m); if (k < d && Math.abs(wrapAngle(Math.atan2(o.x - m.x, o.z - m.z) - m.yaw)) < 1.5) { d = k; best = { x: o.x + o.vx * 0.15, z: o.z + o.vz * 0.15 }; } } return best; }
  /** Moves it, in the water for a larva and round whatever stands in the way for the others. */
  private go(dx: number, dz: number): void {
    if (!this.larva) { this.step(dx, dz); return; } const m = this.me, ok = (x: number, z: number) => { const h = height(x, z); return h > -40 && (this.life.ready || h < -this.L * 0.42) && Math.abs(z) < 860; }; let free = ok(m.x + dx, m.z + dz); if (free) { m.x += dx; m.z += dz; return; }
    const way = Math.atan2(dx, dz), step = Math.hypot(dx, dz) * 0.75; for (const a of [0.5, -0.5, 1, -1, 1.5, -1.5, 1.9, -1.9]) { const x = m.x + Math.sin(way + a) * step, z = m.z + Math.cos(way + a) * step; if ((free = ok(x, z))) { m.x = x; m.z = z; return; } }
    // Whoever has got stuck in too little water is let back in.
    if (!ok(m.x, m.z)) { const x = shore(m.z) + 30; m.x += Math.sign(x - m.x) * step; }
  }
  private snap(): void {
    const q = this.mouth, r = this.wide; for (const o of this.all()) { if (Math.hypot(o.x - q.x, o.z - q.z) > r + o.r) continue; this.caught = true; this.me.chew = 0.4; const { life } = this;
      if (o.kind === 'quarry') { const b = o.who as Quarry; b.gone = 5 + this.r() * 4; this.feed(1, this.larva ? 'shrimp' : 'insect'); for (const k of this.quarry) if (k !== b && far(k, b) < this.L * 3) k.fright = Math.max(k.fright, 1.2); }
      else if (o.kind === 'young') { const k = o.who as Kin; Object.assign(k, this.place(this.me, 320, 520)); k.rest = 2; k.fear = 0; k.den = null; this.feed(1, 'young'); this.scare(3); } else if (o.kind === 'millipede') { (o.who as { gone: number }).gone = 20; this.feed(0.5, 'millipede'); } else { (o.who as { gone: number }).gone = 20; this.feed(life.stage > 1 ? 0.34 : 0.5, 'winged'); } return; }
  }
  private misses(): void { this.news.push('missed'); this.scare(2.6); }
  private scare(t: number): void { const m = this.me, R = this.L * 3 + 20; for (const q of this.quarry) if (far(q, m) < R) { q.fright = t * (0.7 + this.r() * 0.6); q.heard = 9; } for (const k of this.young) if (far(k, m) < 90) this.bolt(k); }
  private bolt(k: Kin): void { if (k.fear <= 0) this.news.push('bolted'); k.fear = 4; k.rest = 0; if (this.passing === k) this.passing = null; const m = this.me, a = Math.atan2(k.x - m.x, k.z - m.z) + (this.r() - 0.5); k.goal = { x: k.x + Math.sin(a) * 320, z: k.z + Math.cos(a) * 320 }; }

  private hopSpeed(q: Quarry): number { return q.size * (this.larva ? 6.5 : 9); }
  private rummage(dt: number): void {
    const { me: m, L } = this, loud = m.speed / (1.9 * L + 13); for (const q of this.quarry) {
      if (q.gone > 0) { if ((q.gone -= dt) <= 0) { q.gone = 0; q.heard = 9; this.hide(q, 170); } continue; } const d = far(q, m); q.heard += dt; q.fright = Math.max(0, q.fright - dt); if (d > 260) { this.hide(q, 190); continue; }
      // Steps close by make it freeze under the mud, where nobody can hear it.
      if (loud > 0.25 && d < L * 2.6 + 12 && m.leap <= 0) { q.fright = Math.max(q.fright, 1.1 + 0.5 * this.r()); q.hop = 0; }
      if (q.hop > 0) { q.hop -= dt; const v = this.hopSpeed(q), x = q.x + Math.sin(q.yaw) * v * dt, z = q.z + Math.cos(q.yaw) * v * dt, p = { x, z }; if (this.fits(x, z) && (this.larva || !keepOut(p, 1, false))) { q.x = x; q.z = z; } else q.yaw += 2.4; } else if (q.fright <= 0 && (q.wait -= dt) <= 0) { q.hop = 0.35 + this.r() * 0.3; q.wait = 0.9 + this.r() * 1.5; q.yaw += (this.r() - 0.5) * 2.2; if (d < this.ear) { q.heard = 0; this.echo(q, 'prey', q.size * 2.4); } } q.out = damp(q.out, q.hop > 0 ? 1 : q.fright > 0 ? 0 : 0.25, 9, dt);
    }
  }
  echo(p: Flat, kind: Echo['kind'], size: number): void { this.echoes.push({ x: p.x, z: p.z, age: 0, size, kind }); if (this.echoes.length > 26) this.echoes.shift(); }
  /** Who walks can be heard by somebody who lies still: a ring for each step. */
  private listen(dt: number): void {
    for (const e of this.echoes) e.age += dt; this.echoes = this.echoes.filter((e) => e.age < (e.kind === 'call' || e.kind === 'answer' ? 2.4 : 1.05)); const m = this.me, R = this.ear, hears = this.hear > 0.3 || this.night; const beat = (o: Flat & { speed: number }, kind: Echo['kind'], size: number, every: number) => { let t = (this.ticks.get(o) ?? this.r() * every) - dt; if (o.speed < 4) t = Math.max(t, 0.1); if (t <= 0) { t = every; if (hears && far(o, m) < R * (kind === 'foe' ? 2.2 : 1)) this.echo(o, kind, size); } this.ticks.set(o, t); };
    if (this.life.stage > 1) for (const k of this.young) beat(k, 'prey', k.length * 0.75, 0.42); for (const h of this.hunters) if (h.kind === 'calligenethlon') beat(h, 'foe', 21, 0.62); else if (!h.home && h.kind === 'dendrerpeton') beat(h, 'kin', 11, 0.6);
  }
  /** Young Hylonomus: each walks its way, past somebody who lies out of sight, and round somebody in the open. */
  protected override relatives(dt: number): void {
    super.relatives(dt); const { me: m, L } = this, big = this.life.stage === 2, loud = m.speed / (1.9 * L + 13), out = this.cover && m.still > 0.3, calm = (k: Kin) => k.fear <= 0 && far(k, m) < 420;
    // While somebody lies in wait, sooner or later one of them comes by, close enough to be struck but never straight at the hunter.
    if (big && out && !this.life.ready && (this.due -= dt) <= 0) { this.due = 3.5 + this.r() * 3; if (!this.young.some((k) => this.passing === k && calm(k) && far(k, m) > L)) { const k = this.young.filter(calm).sort((a, b) => far(a, m) - far(b, m))[0]; if (k) { const a = Math.atan2(m.x - k.x, m.z - k.z), side = (this.r() < 0.5 ? -1 : 1) * L * (0.85 + this.r() * 0.75); this.passing = k; k.rest = 0; k.goal = { x: m.x + Math.cos(a) * side, z: m.z - Math.sin(a) * side }; this.beyond = { x: m.x + Math.cos(a) * side * 1.3 + Math.sin(a) * 130, z: m.z - Math.sin(a) * side * 1.3 + Math.cos(a) * 130 }; } } }
    for (const k of this.young) {
      k.fear = Math.max(0, k.fear - dt); k.rest = Math.max(0, k.rest - dt); const d = far(k, m); if (big && k.fear <= 0 && this.life.alive && m.leap <= 0 && (loud > 0.3 ? d < 100 : !out && d < 46)) this.bolt(k);
      if (d > 560) { const p = this.place(m, 240, 400); k.x = p.x; k.z = p.z; k.goal = p; } if (far(k.goal, k) < 14 && k.rest <= 0 && k.fear <= 0) { if (this.passing === k) { k.goal = this.beyond; this.passing = null; } else { k.rest = this.r() < 0.6 ? 0.6 + this.r() * 1.8 : 0; k.goal = this.place(big && this.r() < 0.5 ? m : k, 90, 300); } }
      k.speed = damp(k.speed, k.fear > 0 ? 118 : k.rest > 0 ? 0 : 43, 6, dt); this.drive(k, k.goal, dt, 1, 6, -14);
      // Whoever gets no nearer to where it was going thinks of another place.
      const left = far(k.goal, k); if (left < (k.best ?? 1e9) - 2) { k.best = left; k.idle = 0; } else if (k.rest <= 0) k.idle = (k.idle ?? 0) + dt; if ((k.idle ?? 0) > 2.2) { if (this.passing === k) this.passing = null; k.goal = this.place(k, 80, 260); k.idle = 0; k.best = 1e9; } else if (left > (k.best ?? 0) + 60) k.best = left;
    }
  }
  /** The shark in the channel, which hunts larvae. */
  private swimmers(dt: number, playing: boolean): void {
    const { me: m, L, life } = this, e = this.fish.update(dt, 0, { x: m.x, y: m.y, z: m.z, L, speed: m.speed, seen: playing && life.alive && !this.calm && life.grace <= 0, hidden: this.hidden, safe: height(m.x, m.z) > -4.6 }, null); if (e === 'seen') this.news.push('shark'); if (e === 'aims') this.news.push('aims'); if (e === 'left') this.news.push('lost'); if (e === 'miss') this.news.push('dodged'); if (e === 'bite') { const r = life.bite(); if (r !== 'safe') this.news.push(`${r}:shark`); }
  }
  override get danger(): { level: number; who: Hunter | null } { if (!this.larva) return super.danger; const f = this.fish; return f.after ? { level: f.mood === 'stalk' ? 0.55 : 1, who: f as unknown as Hunter } : { level: 0, who: null }; }
}

