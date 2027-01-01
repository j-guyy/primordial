import { clamp, damp, smooth, wrapAngle } from '../core/noise.ts';
import type { ClosingIsland } from './closing-island.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { SNAP, TideRunner, type Beast, type Kin, type Order, type Target } from './tide-runner.ts';
import { BANK, beside, brow, EBB, FULL, GAP, GLADES, height, holeOf, HUMPS, keepOut, LOGS, LYING, out, rounding, STRANDED, TREES, USUAL, type Flat, type Rhythm } from './tide-wood.ts';

/**
 * The rules of the life of "Haptodus" at Garnett, in cm and seconds, without graphics. Small, it takes scraps from beside hunters that are eating. Half grown, it lies in wait where small animals
 * come out from under a trunk. Nearly grown, it lets the rising tide shut them in on humps of sand. All of this is our guess; its teeth only say that it ate animals.
 */
export const HAPTODUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 20, food: 7 }, { name: 'Young', length: 38, food: 5 }, { name: 'Nearly grown', length: 65, food: 6 }, { name: 'Adult', length: 95, food: 0 }];
const HOLDS = [0.9, 0.4, 0.24, 0.2], /** Its tides: a short ebb, and a flood that comes quickly over the flat and then slowly up the humps, so that one can see island after island being cut off. */ SLOW: Rhythm = { time: 88, low: 0.1, risen: 0.7, top: 0.79, curve: (k) => (k < 0.14 ? (k / 0.14) * 0.45 : 0.45 + ((k - 0.14) / 0.86) * 0.55) };
/** Something torn off a fish. */ export interface Scrap extends Target { of: Meal; old: number }
/** A hunter at its meal. It tears with its head down, lifts it, looks round, and goes on. */
export interface Meal { x: number; z: number; who: Beast; phase: 'come' | 'tear' | 'lift' | 'look'; t: number; tears: number; next: number; /** How far it has noticed somebody, 0 to 1. */ notice: number }
/** Small animals that it hunts. */
export interface Quarry extends Kin { /** Seconds of a fast dash left, from about 1.5. */ dash: number; /** The trunk it lives by. */ log: number; /** Under that trunk, and for how long. */ under: number; /** How long nothing has stirred outside. */ quiet: number; /** Out on the side of the one who waits, and knows nothing yet. */ bold: number; /** The hump it is on, or going to. */ hump: number; swims: boolean; hide: number }
interface Bite extends Target { who: Quarry }
const seg = (a: number, b: number, x: number, z: number): number => Math.hypot(a - x, b - z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
/** How high the water has to stand before a hump is cut off: the lowest place on the way from it to the wood. */
export const NECK: number[] = HUMPS.map((h) => { let low = 99; for (let d = 90; d < 190 && h.u - d > BANK; d += 15) { let best = -99; for (let s = -45; s <= 45; s += 15) best = Math.max(best, height(h.x - d, h.z + s)); low = Math.min(low, best); } return low; });

export class TideHunter extends TideRunner {
  meals: Meal[] = []; scraps: Scrap[] = []; quarry: Quarry[] = []; /** The hump that the large hunter wants for itself. */ claim = -1; /** The last chapter. */ isle: ClosingIsland | null = null; private stocked = -1; /** How long it has lain in wait. */ wait = 0; /** Animals it has cornered tire sooner after every miss, up to a point, so that nobody is stuck at this size. */ luck = 0; private haste = 1;
  constructor(life: Life) { super(life); this.stock(); }
  override get hold(): number { return HOLDS[this.life.stage]; } protected override get rhythm(): Rhythm { return this.life?.stage === 2 ? SLOW : USUAL; } protected override get peace(): boolean { return this.life.adult && !this.isle; }
  override get pace() { const L = this.L, walk = 1.15 * L + 24; return { walk, run: 2.4 * L + 56, wind: 4.4, pause: 0.45, chase: walk * 1.35 + 14, creep: 0.45 * L + 12 }; }
  override get reach(): number { return this.L * 0.34 + 8; } override get high(): number { return 60; }
  /** Under a trunk while it still fits. */ override get safe(): boolean { return this.life.stage < 2 ? super.safe : this.life.stage === 2 && out(this.me.x, this.me.z) < -15 && LOGS.some((l) => { const b = beside(l, this.me.x, this.me.z); return Math.abs(b.side) < l.r + this.w + 24 && Math.abs(b.along) < l.long / 2; }); }
  /** Whether a trunk stands between it and a pair of eyes. */
  blocked(h: Flat, p: Flat = this.me, L = this.L): boolean {
    const d = seg(h.x, h.z, p.x, p.z); if (d < 1) return false; for (const l of LYING) { const a = beside(l, h.x, h.z), b = beside(l, p.x, p.z); if (a.side * b.side >= 0 || Math.abs(b.side) > l.r + 26 + L * 0.5) continue; const k = a.side / (a.side - b.side); if (Math.abs(a.along + (b.along - a.along) * k) < l.long / 2) return true; }
    if (L < 50) for (const t of TREES) { const q = seg(t.x, t.z, p.x, p.z); if (q > 26 + L * 0.7 || q > d) continue; const k = clamp(((t.x - p.x) * (h.x - p.x) + (t.z - p.z) * (h.z - p.z)) / (d * d)); if (seg(p.x + (h.x - p.x) * k, p.z + (h.z - p.z) * k, t.x, t.z) < t.r) return true; } return false;
  }
  override get hidden(): boolean { if (this.life.stage < 2 && super.safe) return true; const h = this.danger.who ?? this.great; return this.blocked(h); }
  get great(): Beast { return this.beasts.find((h) => h.kind === 'ophiacodon')!; }
  override get refuge(): Flat { if (this.life.stage < 2) return super.refuge; return this.isle ? this.isle.cover(this) : this.behind(LOGS.reduce((a, b) => (seg(a.x, a.z, this.me.x, this.me.z) < seg(b.x, b.z, this.me.x, this.me.z) ? a : b)), this.great); }
  /** The side of a trunk that is turned away from somebody. */
  behind(l: (typeof LYING)[number], from: Flat): Flat { const a = beside(l, from.x, from.z), b = beside(l, this.me.x, this.me.z), s = -(Math.sign(a.side) || 1) * (l.r + this.w + 9 + this.L * 0.2), t = clamp(b.along, -l.long * 0.3, l.long * 0.3); return { x: l.x + Math.sin(l.yaw) * t + Math.cos(l.yaw) * s, z: l.z + Math.cos(l.yaw) * t - Math.sin(l.yaw) * s }; }
  override get bank(): Flat { return this.isle && this.isle.phase === 'hunt' ? this.isle.shore(this.me) : super.bank; }

  /** Who lives here besides, for each size. */
  private stock(): void {
    const size = this.life.stage, r = this.r; this.stocked = size; this.scraps.length = 0; this.meals.length = 0; this.claim = -1; const one = (p: Flat, length: number, log = 0): Quarry => ({ ...p, yaw: r() * 6, speed: 0, length, goal: p, rest: r() * 3, fear: 0, home: true, gone: 0, snap: 0, sunk: 0, dash: 1.5, log, under: 0, quiet: 0, bold: 0, hump: -1, swims: false, hide: 0 });
    for (const h of this.beasts) Object.assign(h, { prey: null, who: null, mood: 'roam' }); if (size === 0 || size === 3) { this.quarry = []; for (const k of this.kin) if (k.length < 20) k.length = 40; if (!size) for (const who of [this.great, this.beasts[0]]) this.meals.push(this.serve(who)); this.kin = this.kin.slice(0, 7); while (this.kin.length < 7) this.kin.push(one(this.place(null, 0, 0), 26 + r() * 30)); return; }
    if (size === 1) this.quarry = Array.from({ length: 9 }, (_, i) => { const log = i < 5 ? i : 5 + ((i - 5) % 8), h = LOGS[log], q = one(this.place(h, 30, 130), 13 + r() * 3, log); return q; }); else { this.quarry = Array.from({ length: 9 }, () => one({ x: 0, z: 0 }, 21 + r() * 7)); this.spread(); } this.kin = this.quarry;
  }
  /** Small animals go out over the flat to feed, in groups of three. */
  private spread(): void { const near = HUMPS.map((h, i) => ({ i, d: seg(h.x, h.z, brow(this.me.z), this.me.z) * 0.6 + Math.abs(h.z - this.me.z) })).sort((a, b) => a.d - b.d).slice(0, 7).map((o) => o.i), far = near.filter((i) => HUMPS[i].u > 800), mid = near.filter((i) => HUMPS[i].u > 500 && HUMPS[i].u <= 800), close = near.filter((i) => HUMPS[i].u <= 500), pick = [far, mid, close].map((l) => l[Math.floor(this.r() * l.length)] ?? near[0]); this.quarry.forEach((q, i) => { const k = pick[i % 3], h = HUMPS[k], p = this.place(h, 50, 200, 'flat'); q.hump = k; q.swims = false; q.goal = p; if (seg(q.x, q.z, this.me.x, this.me.z) > 500 || !q.x) { q.x = p.x; q.z = p.z; } }); }
  /** A new fish for a hunter, in an open place not far from the player. */
  private serve(who: Beast): Meal { const other = this.meals.find((m) => m.who !== who), m = this.me, old = this.meals.find((q) => q.who === who), far = (g: Flat) => Math.abs(seg(g.x, g.z, m.x, m.z) - 330) + this.r() * 130, p = GLADES.filter((g) => (!other || seg(g.x, g.z, other.x, other.z) > 190) && (!old || seg(g.x, g.z, old.x, old.z) > 60)).map((g) => ({ g, d: far(g) })).sort((a, b) => a.d - b.d)[0].g; return { ...p, who, phase: 'come', t: 0, tears: 0, next: 1, notice: 0 }; }

  override begin(): void {
    super.begin(); const { me: m, life } = this; if (this.stocked !== life.stage || life.stage === 1) this.stock(); this.wait = 0; if (life.stage === 0) { const M = this.meals[0], a = this.r() * 6.28; for (let i = 0; i < 24; i++) { const q = { x: M.x + Math.sin(a + i) * 230, z: M.z + Math.cos(a + i) * 230 }; if (this.clock < 1 && out(q.x, q.z) < -40 && !keepOut({ ...q }, 9, false)) { m.x = q.x; m.z = q.z; break; } } this.scraps.length = 0; for (const M of this.meals) { M.who.x = M.x + 20; M.who.z = M.z + M.who.length * 0.45; M.phase = 'come'; M.notice = 0; } }
    if (life.stage === 2 && !this.isle) { this.tides = Math.floor(this.tides) + 0.02; this.tide(0); this.spread(); } m.y = this.stand(m.x, m.z); this.isle?.begin(this);
  }
  /** What to go for now, and what to call it. */
  override food(): { x: number; y: number; z: number; label: string } | null {
    const { life, me: m } = this; if (life.adult || life.ready) return null; const near = <T extends Flat>(l: T[], more: (o: T) => number = () => 0) => l.reduce<T | null>((a, b) => (!a || seg(b.x, b.z, m.x, m.z) + more(b) < seg(a.x, a.z, m.x, m.z) + more(a) ? b : a), null), at = (p: Flat, label: string) => ({ x: p.x, z: p.z, y: height(p.x, p.z), label });
    if (life.stage === 0) { const s = near(this.scraps); if (s) return at(s, 'Scrap of fish'); const M = near(this.meals); return M ? at(M, 'Hunter at its meal') : null; }
    if (life.stage === 1) { const inn = near(this.quarry.filter((q) => q.gone <= 0 && q.under > 0)), open = near(this.quarry.filter((q) => q.gone <= 0 && q.under <= 0), (q) => (q.bold > 0 ? -400 : 120)); if (open && (open.bold > 0 || !inn)) return at(open, 'Small animal'); if (!inn) return null; return at(this.lair(inn), 'Lie in wait here'); }
    const live = this.quarry.filter((q) => q.gone <= 0), on = this.onHump; if (on >= 0 && this.level > NECK[on] - 2) { const q = near(live.filter((k) => k.hump === on && !k.swims)); if (q) return at(q, 'Small animal'); } const t = this.target2(); return t >= 0 ? at(HUMPS[t], this.word === 'low' || this.word === 'falling' ? 'Sand hump' : 'Next island') : null;
  }
  /** Where to lie for one that is under a trunk: close beside the gap, on this side, and out of its sight. */
  lair(q: Flat): Flat { const l = LOGS.find((o) => { const h = holeOf(o); return seg(h.x, h.z, q.x, q.z) < 9; }); if (!l) return q; const b = beside(l, this.me.x, this.me.z), s = (Math.sign(b.side) || 1) * (l.r + this.w + 11), t = l.hole + (Math.sign(b.along - l.hole) || 1) * (GAP + 8 + this.L * 0.3); return { x: l.x + Math.sin(l.yaw) * t + Math.cos(l.yaw) * s, z: l.z + Math.cos(l.yaw) * t - Math.sin(l.yaw) * s }; }
  /** Where to walk for a place: round a trunk that lies across the way. */ rounded<T extends Flat>(f: T): T { if (LOGS.some((l) => Math.abs(beside(l, f.x, f.z).side) < 2)) return f; const q = rounding(this.me, f, this.w); return { ...f, x: q.x, z: q.z }; }
  get onHump(): number { const m = this.me; return HUMPS.findIndex((h) => seg(h.x, h.z, m.x, m.z) < h.r); }
  /** Seconds until the way to a hump is under water. */
  cutIn(i: number): number { const R = this.rhythm, want = clamp((NECK[i] + this.L * 0.1 - EBB) / (FULL - EBB)); let a = 0, b = 1; for (let k = 0; k < 14; k++) { const c = (a + b) / 2; if ((R.curve?.(c) ?? smooth(0, 1, c)) < want) a = c; else b = c; } const t = ((this.tides % 1) + 1) % 1, at = R.low + (R.risen - R.low) * a; return t >= R.top ? (1 - t + at) * R.time : (at - t) * R.time; }
  /** The island that is cut off next, as long as there is time to walk there. */
  target2(): number { const m = this.me; let best = -1, d = Infinity; HUMPS.forEach((h, i) => { if (i === this.claim || !this.quarry.some((q) => q.gone <= 0 && q.hump === i && !q.swims)) return; const c = this.cutIn(i), far = seg(h.x, h.z, m.x, m.z); if (c < (far / this.pace.walk) * 1.15 || h.top < this.level) return; if (c + far * 0.02 < d) { d = c + far * 0.02; best = i; } }); return best; }

  override get prey(): Target | null {
    if (!this.life) return null; const { me: m, mouth: q, reach } = this; let best: Target | null = null, d = Infinity; const look = (t: Target, more = 0) => { const k = seg(t.x, t.z, q.x, q.z), a = Math.abs(wrapAngle(face(m, t) - m.yaw)); if (k > reach + more || (a > 1.2 && k > this.L * 0.22) || k >= d) return; d = k; best = t; };
    if (this.life.stage === 0 || this.isle) for (const s of this.scraps) look(s, this.life.stage ? 8 : 5); if (this.life.stage > 0) for (const k of this.quarry) if (k.gone <= 0 && k.under <= 0) look({ x: k.x, y: height(k.x, k.z), z: k.z, size: k.length * 0.3, who: k } as Bite, k.length * 0.5); return best;
  }
  protected override get near(): boolean { const m = this.me; if (this.life.stage === 1) return this.quarry.some((q) => { if (q.under <= 0 || q.gone > 0 || seg(q.x, q.z, m.x, m.z) > 90) return false; const p = this.lair(q); return seg(p.x, p.z, m.x, m.z) < 22; }); return this.life.stage === 0 && this.scraps.some((s) => seg(s.x, s.z, this.me.x, this.me.z) < 12 + this.L * 0.8); } protected override get threshold(): boolean { return this.life.stage < 2 && super.threshold; }
  protected override take(t: Target): void {
    const q = this.mouth, { life } = this; if ('of' in t) { const s = t as Scrap; if (seg(s.x, s.z, q.x, q.z) > this.reach * 1.3 + 8 || !this.scraps.includes(s)) return; this.scraps.splice(this.scraps.indexOf(s), 1); this.fed = true; if (this.isle) { this.isle.ate(this, s, true); return; } life.eat(1); this.news.push('caught', 'scrap'); }
    else { const k = (t as Bite).who; if (!k || k.gone > 0 || k.under > 0 || seg(k.x, k.z, q.x, q.z) > this.reach * (1.3 + this.luck) + k.length * 0.5) return; k.gone = this.isle ? 999 : life.stage === 1 ? 24 : 1e4; k.bold = 0; this.fed = true; if (this.isle) { this.isle.ate(this, k); return; } life.eat(1); this.luck = Math.max(0, this.luck - 0.1); this.news.push('caught', life.stage === 1 ? 'small' : 'island'); } if (life.ready) this.news.push('ready');
  }
  protected override missed(): void { this.news.push('missed'); this.luck = Math.min(0.45, this.luck + 0.12); const m = this.me; for (const k of this.quarry) if (seg(k.x, k.z, m.x, m.z) < 120) { k.fear = 2; k.bold = 0; } }
  override update(dt: number, o: Order, playing: boolean): void {
    if (this.life.stage !== this.stocked) this.stock(); super.update(dt, o, playing); const m = this.me; if (m.snap > 0 && !m.stuck) { const v = (this.L * 0.5) / SNAP; this.slide(Math.sin(m.yaw) * v * dt, Math.cos(m.yaw) * v * dt); } this.low = o.creep && !m.afloat; /* Whoever lies in wait turns its head, and then its body, to what comes. */ if (this.life.alive && m.speed < this.L * 0.3 && !o.x && !o.z && m.snap <= 0) { const k = this.quarry.filter((q) => q.gone <= 0 && q.under <= 0 && (q.bold > 0 || this.low) && seg(q.x, q.z, m.x, m.z) < 50 + this.L * 0.6).sort((a, b) => seg(a.x, a.z, m.x, m.z) - seg(b.x, b.z, m.x, m.z))[0]; if (k) m.yaw = wrapAngle(m.yaw + clamp(wrapAngle(face(m, k) - m.yaw), -4.5 * dt, 4.5 * dt)); } this.isle?.update(dt, this);
  }
  /** Flat on its belly. */ low = false;
  protected override tide(dt: number): void { const S = this.isle; if (!S) { const was = this.word, idle = dt > 0 && this.life.stage === 2 && !this.life.ready && was !== 'low' && !this.danger.who && !this.food(); /* With nothing left to hunt before the next low water, the tide goes by faster. */ this.haste = damp(this.haste || 1, idle ? 3.5 : 1, 2, dt); super.tide(dt * this.haste || 0); if (was !== 'high' && this.word === 'high') this.luck = Math.min(0.45, this.luck + 0.12); if (this.life.stage === 2 && this.stocked === 2 && was === 'high' && this.word === 'falling') { for (const q of this.quarry) if (q.gone > 100) { q.gone = 0; q.x = 0; } this.spread(); } return; } this.level = S.level; this.word = S.phase === 'hunt' ? 'rising' : 'falling'; if (dt > 0 && this.clock - this.wake > 0.25) { this.wake = this.clock; this.wipe(); } }

  // ---- Small animals
  protected override family(dt: number): void { const s = this.life.stage; if (this.isle) { this.isle.crowd(dt, this); return; } if (s === 1) this.burrowers(dt); else if (s === 2) this.stragglers(dt); else super.family(dt); }
  /** Runs it on, with a fast dash first and a slow rest after it. */
  flee(k: Quarry, to: Flat, dt: number, quick = 1.12): void { const run = this.pace.run; k.dash = Math.max(-4, k.dash - dt); if (k.dash <= -4) k.dash = 0.9; k.speed = damp(k.speed, k.dash > 0 ? run * quick : run * 0.36, 9, dt); this.drive(k, to, dt, k.length * 0.06, 9); }
  stroll(k: Quarry, dt: number, v = 1): void { k.dash = Math.min(1.5, k.dash + dt * 0.4); k.speed = damp(k.speed, seg(k.goal.x, k.goal.z, k.x, k.z) < 7 ? 0 : (1.9 * k.length + 12) * v, 6, dt); this.drive(k, k.goal, dt, k.length * 0.06, 5); }
  private burrowers(dt: number): void {
    const { me: m, L } = this, able = this.life.alive; let waiting = false; for (const k of this.quarry) {
      if (k.gone > 0) { if ((k.gone -= dt) <= 0) { k.log = Math.floor(this.r() * LOGS.length); const p = this.place(LOGS[k.log], 40, 200); Object.assign(k, { x: p.x, z: p.z, under: 0, bold: 0, fear: 0, goal: p, dash: 1.5 }); if (seg(k.x, k.z, m.x, m.z) < 300) k.gone = 2; } continue; }
      const l = LOGS[k.log], h = holeOf(l), d = seg(k.x, k.z, m.x, m.z), B = beside(l, m.x, m.z), off = Math.abs(B.along - l.hole), great = this.beasts.some((b) => seg(b.x, b.z, k.x, k.z) < b.length * 1.1); k.rest = Math.max(0, k.rest - dt); k.snap = Math.max(0, k.snap - dt);
      if (k.under > 0) {
        k.under += dt; k.x = damp(k.x, h.x, 12, dt); k.z = damp(k.z, h.z, 12, dt); k.speed = 0; const close = seg(h.x, h.z, m.x, m.z) < 120 && able, still = m.speed < L * 0.5, apart = off > GAP * 0.8, here = close && still && apart && (this.low || m.still > 1.2) && Math.abs(B.side) < l.r + 46 + L * 0.3; if (here) waiting = true; k.quiet = here ? k.quiet + dt * (this.low ? 1 : 0.5) : Math.max(0, k.quiet - dt * 2);
        if (close && !apart && Math.abs(B.side) < l.r + 16 + L * 0.2) { const s = -(Math.sign(B.side) || 1); this.exit(k, l, s, 70); k.fear = 2.4; k.log = this.otherLog(k.log); this.news.push('bolted'); }
        else if (k.quiet > 1.9 && !great) { this.exit(k, l, Math.sign(B.side) || 1, 52); k.bold = 3.4; k.goal = { x: k.goal.x + Math.sin(l.yaw) * Math.sign(B.along - l.hole) * 16, z: k.goal.z + Math.cos(l.yaw) * Math.sign(B.along - l.hole) * 16 }; this.news.push('out'); } else if (!close && k.under > 5 && !great) this.exit(k, l, this.r() < 0.5 ? 1 : -1, 90); continue;
      }
      if (k.bold > 0) { k.bold -= dt; this.stroll(k, dt, 1.1); if (k.bold <= 0 || m.speed > L * 1.5) { k.bold = 0; k.fear = 2; this.news.push('noticed'); } continue; }
      const see = able && d < (this.low ? 46 : m.speed > 2.4 * L ? 210 : m.speed > L * 0.4 ? 130 : 60) && !this.blocked(k); if (see || great) { if (k.fear <= 0 && see && d < 220) this.news.push('fled'); k.fear = 1.6; } k.fear = Math.max(0, k.fear - dt);
      if (k.fear > 0) { const a = beside(l, k.x, k.z), front = Math.abs(a.along - l.hole) < GAP * 0.7 ? h : { x: h.x + Math.cos(l.yaw) * (Math.sign(a.side) || 1) * (l.r + 14), z: h.z - Math.sin(l.yaw) * (Math.sign(a.side) || 1) * (l.r + 14) }; k.dash = Math.max(k.dash, 0.3); this.flee(k, front, dt, 1.2); if (seg(k.x, k.z, h.x, h.z) < l.r + 12) { k.under = 0.01; k.quiet = 0; k.fear = 0; } continue; }
      if (seg(k.x, k.z, k.goal.x, k.goal.z) < 12 && k.rest <= 0) { k.rest = 1 + this.r() * 3; k.snap = 0.3; k.goal = this.place(l, 30, 150); } this.stroll(k, dt);
    } this.wait = waiting ? this.wait + dt : 0;
  }
  private exit(k: Quarry, l: (typeof LOGS)[number], s: number, far: number): void { const h = holeOf(l), c = Math.cos(l.yaw), n = -Math.sin(l.yaw), R = l.r + 5; k.x = h.x + c * s * R; k.z = h.z + n * s * R; k.yaw = Math.atan2(c * s, n * s); k.goal = { x: h.x + c * s * far, z: h.z + n * s * far }; k.under = 0; k.quiet = 0; k.rest = 0.5; }
  private otherLog(i: number): number { const a = LOGS[i]; return LOGS.map((l, k) => ({ k, d: seg(l.x, l.z, a.x, a.z) })).filter((o) => o.k !== i).sort((p, q) => p.d - q.d)[Math.floor(this.r() * 2)].k; }
  private stragglers(dt: number): void {
    const { me: m, L } = this, t = this.word, warned = t === 'rising' || t === 'high' || (t === 'low' && this.left < 2); for (const k of this.quarry) {
      if (k.gone > 0) continue; const d = seg(k.x, k.z, m.x, m.z), H = HUMPS[Math.max(0, k.hump)], on = seg(k.x, k.z, H.x, H.z), wet = this.wetAt(k.x, k.z) > k.length * 0.14; k.rest = Math.max(0, k.rest - dt); k.snap = Math.max(0, k.snap - dt); k.swims = wet; k.sunk = 0;
      if (wet && warned) { /* the next hump towards the wood, or the wood */ if (H.top < this.level + 1 || on > H.r) { if (H.top < this.level + 1) { const n = HUMPS.map((h, i) => ({ h, i })).filter((o) => o.h.top > this.level + 1.5 && o.h.u < H.u - 60).sort((a, b) => seg(a.h.x, a.h.z, k.x, k.z) - seg(b.h.x, b.h.z, k.x, k.z))[0]; if (n && seg(n.h.x, n.h.z, k.x, k.z) < 420) k.hump = n.i; else { k.goal = { x: brow(k.z) - 60, z: k.z }; k.speed = 105; this.drive(k, k.goal, dt, 2, 5); continue; } } } k.speed = 105; this.drive(k, HUMPS[k.hump], dt, 2, 5); continue; }
      const scared = this.life.alive && d < (m.speed < L * 0.3 ? (this.low ? 34 : 50) : this.low ? 60 : m.speed > 2 * L ? 170 : 110); if (scared) k.fear = 0.8; k.fear = Math.max(0, k.fear - dt);
      if (warned) { // On the hump it runs round and round, but not into the water.
        if (on > H.r * 0.62 && k.fear <= 0) { k.dash = Math.max(k.dash, 0); k.speed = damp(k.speed, 3.4 * k.length + 50, 6, dt); this.drive(k, H, dt, 2, 6); continue; } if (scared && on < H.r && this.level < NECK[Math.max(0, k.hump)] - 1 && d < 75) { const n = HUMPS.map((h, i) => ({ h, i })).filter((o) => o.i !== k.hump && o.h.u < H.u + 40).sort((a, b) => seg(a.h.x, a.h.z, k.x, k.z) - seg(b.h.x, b.h.z, k.x, k.z))[0]; if (n) { k.hump = n.i; k.dash = 1.5; this.news.push('early'); continue; } } if (k.fear > 0 && on > H.r) { k.dash = Math.max(k.dash, 0.1); this.flee(k, H, dt, 1.05); continue; } if (k.fear > 0) { const a = face(m, k), side = Math.sign(wrapAngle(face(H, k) - a)) || 1; let to: Flat = k, best = -1e9; for (let i = 0; i < 9; i++) { const q = a + side * (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42, p = { x: k.x + Math.sin(q) * 34, z: k.z + Math.cos(q) * 34 }, water = this.wetAt(p.x, p.z) > 0.5 ? 200 : 0, v = seg(p.x, p.z, m.x, m.z) - water - Math.max(0, seg(p.x, p.z, H.x, H.z) - H.r * 0.9) * 2; if (v > best) { best = v; to = p; } } this.flee(k, to, dt, 1 - this.luck); } else { if (seg(k.x, k.z, k.goal.x, k.goal.z) < 9 || seg(k.goal.x, k.goal.z, H.x, H.z) > H.r * 0.6) { const q = this.r() * 6.28, R = H.r * 0.5 * this.r(); k.goal = { x: H.x + Math.sin(q) * R, z: H.z + Math.cos(q) * R }; } this.stroll(k, dt, 0.7); } continue; }
      if (k.fear > 0) { const a = face(m, k); k.dash = Math.max(k.dash, 0.4); this.flee(k, { x: k.x + Math.sin(a) * 90, z: k.z + Math.cos(a) * 90 }, dt, 1.25); if (d < 110) this.news.push('outrun'); continue; } if (seg(k.x, k.z, k.goal.x, k.goal.z) < 12 && k.rest <= 0) { k.rest = 1 + this.r() * 2.5; k.snap = 0.3; k.goal = this.place(H, 20, 170, 'flat'); } this.stroll(k, dt);
    }
  }

  // ---- Hunters
  protected override eats(h: Beast): boolean { return h.kind === 'ophiacodon'; }
  protected override errand(h: Beast, dt: number, able: boolean): boolean {
    if (h.prey === 'me' || h.mood === 'rest') h.head = damp(h.head ?? 0, 0, 7, dt); if (this.isle) return h.kind === 'ophiacodon' ? this.isle.hunter(h, dt, able, this) : true; if (h.prey === 'me') return false; const M = this.meals.find((q) => q.who === h); if (M) { this.dine(M, h, dt, able); return true; } if (this.life.stage !== 2 || h.kind !== 'ophiacodon' || h.mood !== 'roam') return false;
    // While the water rises, the large one goes to an island close to the wood, before the way there is shut.
    const t = this.word; if (t !== 'rising' && !(t === 'low' && this.left < 6)) { this.claim = -1; return false; } if (this.claim < 0) { const l = HUMPS.map((q, i) => ({ q, i })).filter((o) => o.q.u < 500 && NECK[o.i] > this.level).sort((a, b) => seg(a.q.x, a.q.z, h.x, h.z) - seg(b.q.x, b.q.z, h.x, h.z)); if (!l.length) return false; this.claim = l[0].i; } const H = HUMPS[this.claim], d = seg(h.x, h.z, this.me.x, this.me.z); if (this.level > NECK[this.claim] - 1) return false; if (able && d < 300 && h.off <= 0 && Math.abs(wrapAngle(face(h, this.me) - h.yaw)) < 1.2 && !this.hidden && this.life.grace <= 0) return false;
    h.speed = damp(h.speed, seg(h.x, h.z, H.x, H.z) < 40 ? 0 : 95, 3, dt); this.drive(h, H, dt, h.length * 0.07, 2.4); const k = this.quarry.find((q) => q.gone <= 0 && seg(q.x, q.z, h.x + Math.sin(h.yaw) * 60, h.z + Math.cos(h.yaw) * 60) < 24); if (k) { k.gone = 1e4; h.mood = 'rest'; h.timer = 4; } return true;
  }
  /** How fast somebody notices the player. Whoever stands still in front of it is not seen. */
  notices(h: Beast, range: number, still = 0): number { const m = this.me, d = seg(h.x, h.z, m.x, m.z); if (d > range || this.blocked(h) || (this.life.stage < 2 && super.safe)) return -1.2; if (Math.abs(wrapAngle(face(h, m) - h.yaw)) > 1.9) return -0.4; const v = m.speed / this.L; return v > 1.5 ? 3 : v > 0.3 ? (this.low ? 0.7 : 1.6) : still; }
  private dine(M: Meal, h: Beast, dt: number, able: boolean): void {
    const S = h.length, d = seg(h.x, h.z, M.x, M.z), set = S * 0.47; h.sunk = 0; if (h.mood === 'rest' && h.timer > 0) { h.speed = damp(h.speed, 0, 9, dt); return; } h.mood = 'roam'; if (M.phase === 'come' || d > set + 30) { M.phase = 'come'; h.head = damp(h.head ?? 0, 0, 5, dt); h.speed = damp(h.speed, 70, 4, dt); this.drive(h, M, dt, S * 0.07, 3); if (d < set + 3) { M.phase = 'tear'; M.t = 3.6; M.next = 0.9; } return; }
    h.speed = damp(h.speed, 0, 9, dt); h.yaw = wrapAngle(h.yaw + wrapAngle(face(h, M) - h.yaw) * (1 - Math.exp(-4 * dt))); M.t -= dt; h.off = 0;
    h.head = damp(h.head ?? 0, M.phase === 'tear' ? 1 : -0.7, M.phase === 'lift' ? 3.4 / mode.warn : 7, dt); if (M.phase === 'tear') { M.notice = Math.max(0, M.notice - dt); h.jaw = 0.5 + 0.5 * Math.sin(this.clock * 9); if ((M.next -= dt) <= 0) { M.next = 1.5; M.tears++; if (this.scraps.filter((s) => s.of === M).length < 4) { const a = h.yaw + (this.r() < 0.5 ? 1 : -1) * (0.5 + this.r() * 1.5), R = 26 + this.r() * 44, p = { x: M.x + Math.sin(a) * R, z: M.z + Math.cos(a) * R }; keepOut(p, 5, false); this.scraps.push({ ...p, y: height(p.x, p.z), size: 3, of: M, old: 0 }); this.news.push('scrap'); } } if (M.t <= 0) { M.phase = 'lift'; M.t = 0.7 * mode.warn; if (seg(h.x, h.z, this.me.x, this.me.z) < 260) this.news.push('lifts'); } }
    else if (M.phase === 'lift') { h.jaw = damp(h.jaw, 0, 9, dt); if (M.t <= 0) { M.phase = 'look'; M.t = 1.5 + this.r(); } }
    else { if (able && this.life.grace <= 0) { M.notice = clamp(M.notice + this.notices(h, h.kind === 'ophiacodon' ? 250 : 200) * dt * 1.5); if (M.notice >= 1) { M.notice = 0; M.phase = 'come'; h.prey = 'me'; h.mood = 'stalk'; h.timer = 3.4; h.lost = 0; this.news.push(h.kind === 'ophiacodon' ? 'seen:ophiacodon' : 'seen:haptodus'); return; } } if (M.t <= 0) { M.phase = 'tear'; M.t = 3.2 + this.r() * 1.4; M.next = 0.8; if (M.tears > 11) { const i = this.meals.indexOf(M); this.scraps = this.scraps.filter((s) => s.of !== M); this.meals[i] = this.serve(h); } } }
  }
  /** How near a hunter that eats is to noticing somebody. */
  get noticed(): number { return this.isle ? this.isle.notice : this.meals.reduce((a, M) => Math.max(a, M.notice), 0); }
  /** The last chapter begins, or begins again. */
  strand(s: ClosingIsland): void { this.isle = s; this.begin(); } /** The sea goes on as usual. */ unstrand(): void { this.isle = null; this.stock(); this.tides = Math.floor(this.tides) + 0.1; this.tide(0); }
}
export { STRANDED };
