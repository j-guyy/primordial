import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import type { SpringTide } from './spring-tide.ts';
import { BANK, barred, BED, beside, brow, CHANNEL, FEASTS, DANCES, DRINKS, GAP, height, HIGH, holeOf, isleAt, keepOut, LAND, logOver, LOGS, out, rounding, soft, tideAt, TREES, untilEbb, untilRise, USUAL, type Flat, type Rhythm, type TideWord } from './tide-wood.ts';

/** The rules of the life of Petrolacosaurus at Garnett, in cm and seconds. No graphics here. */
export const PETROLACOSAURUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 15, food: 8 }, { name: 'Young', length: 27, food: 9 }, { name: 'Nearly grown', length: 43, food: 5 }, { name: 'Adult', length: 60, food: 0 }];
/** The softest mud that still carries each size. */ export const HOLD = [0.97, 0.52, 0.36, 0.24];
export const SNAP = 0.24, /** How long a hunter warns before it strikes. */ WARN = 0.6, /** How long it takes to settle under a trunk. */ SETTLE = 2;
/** `stuck`: small, glued to the wet mud by its wings. `dance`: small, in a swarm over the mud. `drink`: large, at the edge of a firm strip. `bark`: a cockroach on a trunk. */
export type BugKind = 'stuck' | 'dance' | 'drink' | 'bark';
export interface Bug { kind: BugKind; x: number; y: number; z: number; yaw: number; size: number; gone: number; /** Seconds in the air, out of reach. */ up: number; seed: number; /** What it dances over, drinks at or sits on. */ home: number; /** How near it is to getting away. */ alarm: number; sit: number; /** Where on the trunk. */ turn: number; tired: number }
/** What a snap can go for. */ export interface Target { x: number; y: number; z: number; size: number }
export type Mood = 'roam' | 'stalk' | 'aim' | 'strike' | 'rest' | 'bogged';
export interface Beast { kind: 'haptodus' | 'ophiacodon'; x: number; z: number; yaw: number; length: number; speed: number; mood: Mood; timer: number; off: number; goal: Flat; prey: 'me' | 'kin' | null; who: Kin | null; jaw: number; mark: Flat; lost: number; fed: number; sunk: number; /** Its head: 1 is down at its food, -1 up and looking round. */ head?: number; /** How far somebody's raised sail has worn it down. */ nerve?: number; /** How often it has struck in vain. */ tries?: number }
/** Another Petrolacosaurus with a life of its own. It knows when the water comes. */
export interface Kin { x: number; z: number; yaw: number; speed: number; length: number; goal: Flat; rest: number; fear: number; home: boolean; gone: number; snap: number; sunk: number }
/** A footprint, until the tide takes it. */ export interface Print { x: number; z: number; yaw: number; size: number; deep: number; t: number }
export interface Order { x: number; z: number; run: boolean; creep: boolean; snap: boolean; /** Turns its side to somebody. */ show?: boolean }
const seg = (a: number, b: number, x: number, z: number): number => Math.hypot(a - x, b - z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
const PRINTS = 900, /** Every place where swarms dance. Those of the last chapter come after the usual ones. */ SWARMS = [...DANCES, ...FEASTS];

export class TideRunner {
  readonly me = { x: 0, z: 0, y: 0, yaw: 1.5, speed: 0, breath: 1, puffed: false, /** How far its feet have gone into the mud, 0 to 1. */ sunk: 0, stuck: false, /** Seconds left of a strike with the neck, and of the pause after it. */ snap: 0, rest: 0, still: 0, /** In water too deep to stand in. */ afloat: false, swept: 0, settle: 0, aim: 0, up: 0 };
  bugs: Bug[] = []; beasts: Beast[] = []; kin: Kin[] = []; /** Grown Ianthasaurus, slow walkers of the wood, which turn their side to a hunter that comes close. */ sails: Kin[] = []; readonly prints: Print[] = []; /** Counts up with every new print, for whoever draws them. */ printed = 0; readonly news: string[] = []; calm = false; clock = 0; /** How many tides have gone by. */ tides = 0.93; level = -13; word: TideWord = 'falling'; r = rng(11); life: Life; protected target: Target | null = null; private trod = new WeakMap<object, Flat>(); protected wake = -1e9; private nib = 0; private carried = -99;
  constructor(life: Life) { this.life = life; this.populate(); this.tide(0); }
  get L(): number { return this.life.length; } /** Half its width. */ get w(): number { return this.L * 0.055; } get hold(): number { return HOLD[this.life.stage]; }
  /** How fast it walks and runs, how long it can run, how long it rests after a snap, and how fast a hunter comes. */ get pace(): { walk: number; run: number; wind: number; pause: number; chase: number; creep: number } { const L = this.L; return { walk: 2.3 * L + 14, run: 5.6 * L + 42, wind: 5.2, pause: 0.3, chase: 3.5 * L + 62, creep: 1.05 * L + 4 }; } /** Whether it goes straight over any mud. */ protected get light(): boolean { return this.life.stage === 0; }
  /** How far beyond its snout its neck reaches, and how high. */ get reach(): number { return this.L * 0.34 + 7; } get high(): number { return this.L * 0.42 + 3; }
  get mouth(): Flat { const m = this.me; return { x: m.x + Math.sin(m.yaw) * this.L * 0.4, z: m.z + Math.cos(m.yaw) * this.L * 0.4 }; }
  /** Under a fallen trunk: nobody that hunts it fits in there. */ get safe(): boolean { return !!logOver(this.me.x, this.me.z); } get hidden(): boolean { return this.safe; }
  protected get rhythm(): Rhythm { return USUAL; } /** Whether nobody hunts a grown one now. */ protected get peace(): boolean { return this.life.adult && !(this.spring?.phase === 'home' && !this.spring.shaken); }
  /** Seconds until the water starts to come. */ get left(): number { return untilRise(this.tides, this.rhythm); } get ebb(): number { return untilEbb(this.tides, this.rhythm); } get dry(): boolean { return this.word === 'low' || this.level < -6; }
  wetAt(x: number, z: number): number { return this.level - height(x, z); }

  /** A place on firm ground in the wood, or out on the flat. */
  place(near: Flat | null, lo: number, hi: number, where: 'wood' | 'bank' | 'flat' = 'wood'): Flat { for (let i = 0; i < 90; i++) { const a = this.r() * 6.283, d = near ? lerp(lo, hi, this.r()) : Math.sqrt(this.r()) * (LAND - 80), x = (near?.x ?? 0) + Math.sin(a) * d, z = (near?.z ?? 0) + Math.cos(a) * d, u = out(x, z); if (Math.hypot(x, z) > LAND - 60 || (where === 'wood' ? u > -70 : where === 'bank' ? u < -60 || u > BANK - 15 : u < BANK + 20 || u > CHANNEL - 130)) continue; const q = { x, z }; if (!keepOut(q, 7, false)) return q; } const z = clamp(near?.z ?? 0, -900, 900) + (this.r() - 0.5) * 200, p = { x: brow(z) + (where === 'flat' ? 260 : where === 'bank' ? 30 : -190), z }; keepOut(p, 8, false); return p; }
  protected populate(): void {
    const r = this.r, bug = (kind: BugKind, home: number, size: number): void => { this.bugs.push({ kind, x: 0, y: 0, z: 0, yaw: r() * 6.28, size, gone: 0, up: 0, seed: r() * 100, home, alarm: 0, sit: 2 + r() * 6, turn: r() * 6.28, tired: 0 }); };
    for (let i = 0; i < 40; i++) bug('stuck', i, 2 + r() * 0.5); for (let d = 0; d < DANCES.length; d++) for (let i = 0; i < 5; i++) bug('dance', d, 2.2 + r() * 0.5); for (let i = 0; i < 17; i++) bug('drink', (i * 2) % DRINKS.length, 2.6 + r() * 0.4); for (let i = 0; i < 26; i++) bug('bark', (i * 3) % TREES.length, 2.6 + r() * 0.7);
    for (const b of this.bugs) this.put(b); for (let i = 0; i < 3; i++) this.beasts.push(this.beast('haptodus', this.place(null, 0, 0), 84 + i * 7)); this.beasts.push(this.beast('ophiacodon', this.place({ x: -300, z: 500 }, 0, 500, 'bank'), 175));
    for (let i = 0; i < 7; i++) { const p = this.place(null, 0, 0); this.kin.push({ ...p, yaw: r() * 6, speed: 0, length: [22, 31, 38, 47, 54, 58, 60][i], goal: this.place(p, 60, 300), rest: r() * 3, fear: 0, home: true, gone: 0, snap: 0, sunk: 0 }); }
  }
  /** The sail-backs have dice of their own, so that they change nothing for anybody else. */ private dice = rng(77);
  /** Puts the first of them into the wood. */ settle(): void {
    if (!this.sails.length) for (const z of [-180, 380]) { const p = { x: brow(z) - 230, z }; keepOut(p, 9, false); this.sails.push({ ...p, yaw: z, speed: 0, length: z < 0 ? 75 : 66, goal: p, rest: 1, fear: 0, home: true, gone: 0, snap: 0, sunk: 0 }); }
  }
  private sailors(dt: number): void {
    this.settle();
    for (const k of this.sails) {
      if (k.rest > 1e3) continue; k.rest -= dt; k.snap = Math.max(0, k.snap - dt); const h = this.beasts.find((b) => b.mood !== 'bogged' && seg(b.x, b.z, k.x, k.z) < 210); if (h) { const a = wrapAngle(face(k, h) + Math.PI / 2 - k.yaw), b = Math.abs(a) > Math.PI / 2 ? wrapAngle(a + Math.PI) : a; k.yaw = wrapAngle(k.yaw + clamp(b, -2.2 * dt, 2.2 * dt)); k.speed = damp(k.speed, 0, 8, dt); continue; }
      if (seg(k.goal.x, k.goal.z, k.x, k.z) < 15) { if (k.rest > 0) { k.speed = damp(k.speed, 0, 7, dt); continue; } k.rest = 2.5 + this.dice() * 4; k.snap = 0.3; for (let i = 0; i < 20; i++) { const a = this.dice() * 6.283, q = { x: k.x + Math.sin(a) * (90 + this.dice() * 200), z: k.z + Math.cos(a) * (90 + this.dice() * 200) }; if (out(q.x, q.z) < -45 && out(q.x, q.z) > -700 && Math.hypot(q.x, q.z) < LAND - 90 && !keepOut({ ...q }, 10, false)) { k.goal = q; break; } } }
      k.speed = damp(k.speed, 62, 5, dt); this.drive(k, k.goal, dt, k.length * 0.07, 2.6); this.tread(k, k.x, k.z, k.yaw, k.length, 0);
    }
  }
  protected beast(kind: Beast['kind'], p: Flat, length: number): Beast { return { kind, ...p, yaw: this.r() * 6, length, speed: 0, mood: 'roam', timer: 0, off: 8, goal: p, prey: null, who: null, jaw: 0, mark: p, lost: 0, fed: 15 + this.r() * 30, sunk: 0 }; }
  /** Sets an insect down where its kind is found. */
  private put(b: Bug): void {
    b.alarm = 0; b.tired = 0; if (b.kind === 'stuck') { for (let i = 0; i < 40; i++) { const p = this.place(i < 24 && this.life.stage === 0 && out(this.me.x, this.me.z) > -500 ? { x: brow(this.me.z) + 430, z: this.me.z } : null, 60, 560, 'flat'); if (soft(p.x, p.z) > 0.25 && height(p.x, p.z) > -8) { b.x = p.x; b.z = p.z; break; } } b.y = height(b.x, b.z); }
    else if (b.kind === 'drink') { const d = DRINKS[b.home]; b.x = d.x; b.z = d.z; b.y = height(d.x, d.z); b.sit = 7 + this.r() * 8; } else if (b.kind === 'bark') this.cling(b); else { const d = SWARMS[b.home]; b.x = d.x; b.z = d.z; }
  }
  private cling(b: Bug): void { const t = TREES[b.home]; b.y = height(t.x, t.z) + this.high * 0.62; b.x = t.x + Math.sin(b.turn) * (t.r * 1.12 + b.size * 0.1); b.z = t.z + Math.cos(b.turn) * (t.r * 1.12 + b.size * 0.1); b.yaw = b.turn; }

  begin(): void {
    const { me: m, life } = this; life.restart(); const near = LOGS.slice(0, 5).map((l) => holeOf(l)).sort((a, b) => seg(a.x, a.z, m.x, m.z) - seg(b.x, b.z, m.x, m.z))[0], start = this.clock < 1 ? { x: brow(60) + 60, z: 60 } : near, q = { x: start.x + (this.clock < 1 ? 0 : 42), z: start.z }; keepOut(q, this.w + 1, false); Object.assign(m, { ...q, yaw: 1.5, speed: 0, breath: 1, puffed: false, sunk: 0, stuck: false, snap: 0, rest: 0, still: 0, afloat: false, swept: 0, settle: 0, up: 0 });
    // A new try starts as the water leaves, so that there is a whole low tide to eat in.
    const t = this.tides % 1; if (t > 0.25 && t < 0.9) { this.tides = Math.floor(this.tides) + 0.9; for (const p of this.prints) p.deep = 0; this.printed++; } this.tide(0); this.news.length = 0; this.target = null; m.y = this.stand(m.x, m.z); for (const b of this.bugs) { b.gone = 0; b.up = 0; if (b.kind === 'stuck' || b.kind === 'bark') this.put(b); }
    for (const h of this.beasts) { Object.assign(h, { off: 15 * mode.peace, prey: null, who: null, mood: 'roam', sunk: 0 }); if (seg(h.x, h.z, m.x, m.z) < 420) { const p = this.place(m, 430, 800); h.x = p.x; h.z = p.z; h.goal = this.place(h, 60, 300); } }
  }
  /** What this size eats now: the best one to go for, and what to call it. */
  food(): { x: number; y: number; z: number; label: string } | null {
    const { life, me: m } = this; if (life.adult || life.ready) return null; let best: { x: number; y: number; z: number; label: string } | null = null, d = Infinity; const take = (x: number, y: number, z: number, label: string, more = 0) => { const q = seg(x, z, m.x, m.z) + more; if (q < d) { d = q; best = { x, y, z, label }; } }, flat = this.dry && (this.word !== 'low' || this.left > 7);
    if (flat) for (const b of this.bugs) { if (b.gone > 0 || b.kind !== (['stuck', 'dance', 'drink'] as const)[life.stage]) continue; if (b.kind === 'dance') { const h = SWARMS[b.home]; if (this.wetAt(h.x, h.z) < 0) take(h.x, height(h.x, h.z) + this.high * 0.6, h.z, 'Swarm'); } else if (this.wetAt(b.x, b.z) < 0 && (b.kind !== 'drink' || b.sit > 1.5 || b.up > 0)) take(b.x, b.y, b.z, b.kind === 'stuck' ? 'Stuck insect' : 'Long-tailed insect', b.up > 0 ? 200 : 0); }
    else for (const b of this.bugs) if (b.kind === 'bark' && b.gone <= 0 && out(b.x, b.z) < 0) take(b.x, b.y, b.z, 'Cockroach', b.tired > 0.5 ? 0 : 30); return best;
  }
  /** Where to walk for a place on the flat: along the firm strips for whoever is too heavy to go straight there. */
  route<T extends Flat & { y?: number }>(f: T): T & { via?: boolean } {
    const { me: m, hold } = this, d = seg(f.x, f.z, m.x, m.z), shut = barred(m, f, this.w); if (!shut && (this.light || d < 60)) return f; let worst = shut ? 9 : 0; for (let i = 1; i < d / 14; i++) { const k = (i * 14) / d; worst = Math.max(worst, soft(lerp(m.x, f.x, k), lerp(m.z, f.z, k))); } if (worst < hold + 0.06) return f;
    const q = (this.road ??= new Ground()).next(this.hold, m, f); return q ? { ...f, x: q.x, z: q.z, ...(f.y === undefined ? {} : { y: height(q.x, q.z) }), via: true } : f;
  }
  private road: Ground | null = null;
  /** The nearest gap under a fallen trunk. */
  get refuge(): Flat { const m = this.me, near = LOGS.reduce((a, b) => { const p = holeOf(a), q = holeOf(b); return seg(p.x, p.z, m.x, m.z) < seg(q.x, q.z, m.x, m.z) ? a : b; }), q = beside(near, m.x, m.z), h = holeOf(near); if (Math.abs(q.along - near.hole) < GAP * 0.75) return h; /* in front of the gap first, and then straight in */ const s = Math.cos(near.yaw), c = -Math.sin(near.yaw), off = (Math.sign(q.side) || 1) * (near.r + 14 + this.L * 0.3); return { x: h.x + s * off, z: h.z + c * off }; }
  /** The nearest firm ground above the highest water. */
  get bank(): Flat { const m = this.me; let best: Flat = { x: brow(m.z), z: m.z }, d = Infinity; for (let i = -8; i <= 8; i++) { const z = m.z + i * 45, x = brow(z) + 15, q = seg(x, z, m.x, m.z); if (q < d && Math.hypot(x, z) < LAND) { d = q; best = { x, z }; } } return best; }

  /** Whether something to eat sits close by. */
  protected get near(): boolean { const m = this.me, d = 12 + this.L * 0.95; return this.bugs.some((b) => b.gone <= 0 && b.up <= 0 && Math.abs(b.x - m.x) < d && Math.abs(b.z - m.z) < d && b.y - m.y < this.high * 1.4); }
  /** Right before a gap under a trunk, when it wants to get in. */
  protected get threshold(): boolean { const { life, me: m, L } = this; return (life.ready || this.spring?.phase === 'home') && !this.safe && LOGS.some((l) => { const b = beside(l, m.x, m.z); return Math.abs(b.side) < l.r + 30 + L * 0.5 && Math.abs(b.along - l.hole) < GAP + 25 + L * 0.3; }); }
  /** What a snap from here would take. */
  get prey(): Target | null {
    const { me: m, mouth: q, reach } = this; let best: Bug | null = null, d = Infinity; for (const b of this.bugs) { if (b.gone > 0 || b.up > 0 || Math.abs(b.x - m.x) > 90 || Math.abs(b.z - m.z) > 90) continue; const k = seg(b.x, b.z, q.x, q.z), a = Math.abs(wrapAngle(Math.atan2(b.x - m.x, b.z - m.z) - m.yaw)); if (k > reach || (a > (b.kind === 'bark' ? 1.8 : 0.75) && k > this.L * 0.22) || b.y - m.y > this.high) continue; if (b.kind === 'bark') { const t = TREES[b.home]; if (Math.abs(wrapAngle(Math.atan2(m.x - t.x, m.z - t.z) - b.turn)) > 1.05) continue; } if (k < d) { d = k; best = b; } } return best;
  }
  protected stand(x: number, z: number): number { return Math.max(height(x, z), this.level - this.L * 0.055); }

  update(dt: number, o: Order, playing: boolean): void {
    this.clock += dt; const { life, me: m } = this; life.update(dt); this.tide(dt); this.move(dt, life.alive ? o : { x: 0, z: 0, run: false, creep: false, snap: false }); this.insects(dt); this.family(dt); this.sailors(dt); this.hunt(dt, playing && life.alive && !this.calm && !this.peace);
    if (life.ready && life.alive && this.safe && m.speed < this.L * 0.6) { m.settle += dt / SETTLE; if (m.settle >= 1) { m.settle = 0; life.grow(); this.news.push('grown'); } } else m.settle = Math.max(0, m.settle - dt);
  }
  /** The lowest tide of the year, in the last chapter. */ spring: SpringTide | null = null;
  /** Starts it, or a new try of it. */
  launch(s: SpringTide): void { if (this.spring !== s) { this.spring = s; this.bugs = this.bugs.filter((b) => b.home < DANCES.length || b.kind !== 'dance'); FEASTS.forEach((_, i) => { for (let k = 0; k < 6; k++) { const b: Bug = { kind: 'dance', x: 0, y: 0, z: 0, yaw: 0, size: 2.5 + this.r() * 0.7, gone: 0, up: 0, seed: this.r() * 100, home: DANCES.length + i, alarm: 0, sit: 2, turn: 0, tired: 0 }; this.put(b); this.bugs.push(b); } }); } s.begin(this); this.tide(0); this.me.y = this.stand(this.me.x, this.me.z); }
  /** The sea goes on as usual: it is high water now. */
  settleTide(): void { this.spring?.end(this); this.spring = null; this.bugs = this.bugs.filter((b) => b.home < DANCES.length || b.kind !== 'dance'); this.tides = Math.floor(this.tides) + HIGH; this.tide(0); }
  /** Puts the sea where it stands at a moment of the day. */ setTide(at: number): void { this.tides = at; this.tide(0); }
  protected tide(dt: number): void {
    if (this.spring) { const S = this.spring; if (dt > 0) S.update(dt, this); this.level = S.level; this.word = S.rising ? 'rising' : 'low'; if (dt > 0 && S.rising && this.clock - this.wake > 0.25) { this.wake = this.clock; this.wipe(); } return; }
    const was = this.word, before = this.left; this.tides += dt / this.rhythm.time; const t = tideAt(this.tides, this.rhythm); this.level = t.level; this.word = t.word; if (dt <= 0) return; if (this.word !== was) this.news.push(`tide:${this.word}`); if (before > 9 && this.left <= 9 && this.word === 'low') this.news.push('tide:soon');
    if (this.word !== 'low' && this.clock - this.wake > 0.25) { this.wake = this.clock; this.wipe(); } if (this.word === 'low' && was !== 'low') for (const b of this.bugs) if (b.kind === 'stuck') { b.gone = 0; b.up = 0; this.put(b); }
  }
  /** The water takes every print that it covers. */
  protected wipe(): void { for (const p of this.prints) if (p.deep > 0 && this.wetAt(p.x, p.z) > 0.5) { p.deep = 0; this.printed++; } }
  tread(who: object, x: number, z: number, yaw: number, L: number, sunk: number): void { const last = this.trod.get(who); if (last && seg(last.x, last.z, x, z) < L * 0.27) return; this.trod.set(who, { x, z }); const s = soft(x, z); if (out(x, z) < BANK * 0.5 || this.wetAt(x, z) > 0) return; const i = this.nib++ % PRINTS; this.prints[i] = { x, z, yaw, size: L, deep: clamp(0.35 + s * 0.5 + sunk * 0.5, 0, 1), t: this.clock }; this.printed++; }

  protected move(dt: number, o: Order): void {
    const { me: m, L } = this, P = this.pace, full = Math.min(1, Math.hypot(o.x, o.z)), go = full > 0.08, deep = this.wetAt(m.x, m.z), was = m.afloat; m.afloat = deep > L * (was ? 0.07 : 0.11); const low = o.creep && !m.afloat, run = go && o.run && !m.puffed && !low && !m.stuck; m.rest = Math.max(0, m.rest - dt); m.up = Math.max(0, m.up - dt);
    m.breath = clamp(m.breath + (run && m.speed > L ? -dt / P.wind : dt * (m.stuck ? 0.1 : go ? 0.24 : 0.5))); if (m.breath <= 0) { if (!m.puffed) this.news.push('puffed'); m.puffed = true; } if (m.breath > 0.35) m.puffed = false;
    // Mud: whoever runs is off it again before it gives. Whoever stands goes in, and whoever lies flat spreads the weight.
    const s = m.afloat ? 0 : soft(m.x, m.z), over = s - this.hold - (low ? 0.24 : 0), light = clamp(m.speed / (P.run * 0.92 - 12)) * (over > 0.34 ? 0.66 : 1); const deep0 = m.sunk; if (over > 0) m.sunk += (over * 2 + 0.3) * (1 - 1.18 * light) * dt; else m.sunk -= (m.stuck && !low ? 0.16 : low ? 0.55 : 1.9) * (go || !m.stuck ? 1 : 0) * dt; /* crawling always gets one out, and soon */ if (m.stuck && low && go) m.sunk = deep0 - 0.3 * dt; m.sunk = m.afloat ? Math.max(0, m.sunk - 3 * dt) : clamp(m.sunk);
    if (m.sunk > 0.93 && !m.stuck) { m.stuck = true; this.news.push('mired'); } if (m.stuck && m.sunk < 0.4) { m.stuck = false; this.news.push('free'); }
    /* Whoever presses a moment too early still strikes as soon as something is in reach. */ this.keen = o.snap ? 0.32 : Math.max(0, this.keen - dt); if ((o.snap || this.keen > 0) && m.snap <= 0 && m.rest <= 0 && !m.afloat && (this.prey || (!o.snap && this.keen - dt <= 0))) { this.keen = 0; m.snap = SNAP; this.target = this.prey; m.aim = this.target ? face(m, this.target) : m.yaw; this.news.push('snap'); }
    if (m.snap > 0) { const t = this.target; m.snap -= dt; if (t) { m.yaw += clamp(wrapAngle(face(m, t) - m.yaw), -8 * dt, 8 * dt); if (m.snap < SNAP * 0.55) { this.target = null; this.take(t); } } if (m.snap <= 0) { m.snap = 0; m.rest = P.pause; if (!this.fed) this.missed(); this.fed = false; } }
    const grip = (1 - 0.86 * m.sunk) * (m.stuck ? (low ? 1.6 : 0.25) : 1), want = !go ? 0 : (m.afloat ? (this.spring ? 0.8 : 1.5) * L + 20 : low ? P.creep : run ? P.run : P.walk) * grip * full * (this.spring && !m.afloat && deep > 0.8 ? 0.72 : 1) * (m.puffed ? 0.62 : 1) * (!run && !m.afloat && (this.near || this.threshold) ? 0.4 : 1) /* close to food, and before the gap it makes for, it places its feet with care */; m.speed = damp(m.speed, want, want > m.speed ? 9 : 11, dt); if (go) m.yaw = wrapAngle(m.yaw + clamp(wrapAngle(Math.atan2(o.x, o.z) - m.yaw), -1, 1) * (1 - Math.exp(-(low ? 6 : 10) * dt)));
    let dx = Math.sin(m.yaw) * m.speed * dt, dz = Math.cos(m.yaw) * m.speed * dt; if (m.afloat && this.spring) { dx -= 22 * dt; } else if (m.afloat) { if (!was && this.clock - this.carried > 12) this.news.push('swept'); this.carried = this.clock; m.swept += dt; const b = this.bank, a = face(m, b), v = this.word === 'falling' ? 60 : 95 + 1.2 * L; dx += Math.sin(a) * v * dt; dz += Math.cos(a) * v * dt; } else if (was && m.swept > 0.6) { m.swept = 0; this.news.push('ashore'); } else m.swept = 0; this.slide(dx, dz);
    if (m.speed > L * 0.4) this.tread(m, m.x, m.z, m.yaw, L, m.sunk); m.still = m.speed < L * 0.4 ? m.still + dt : 0; m.y = this.stand(m.x, m.z);
  }
  protected fed = false; private keen = 0;
  protected slide(dx: number, dz: number): void {
    const { me: m, L, w } = this, p = { x: m.x + dx, z: m.z + dz }, far = Math.hypot(p.x, p.z), u = out(p.x, p.z); if (this.spring && u > CHANNEL - 200) { p.z = clamp(p.z, -BED.side, BED.side); p.x -= Math.max(0, u - BED.end); } else if (far > LAND) { p.x *= LAND / far; p.z *= LAND / far; } if (!this.spring && u > CHANNEL - 40) p.x -= u - (CHANNEL - 40); // it does not go into the channel
    for (let i = 0; i < 3; i++) { keepOut(p, w, true); const s = Math.sin(m.yaw) * L * 0.3, c = Math.cos(m.yaw) * L * 0.3, q = { x: p.x + s, z: p.z + c }; if (keepOut(q, w, true)) { p.x = q.x - s; p.z = q.z - c; } } keepOut(p, w, true);
    const want = Math.hypot(dx, dz); if (want > 1e-4 && seg(p.x, p.z, m.x, m.z) < want * 0.6) { const t = TREES.find((o) => { const q = seg(o.x, o.z, p.x, p.z); return q < o.r * 1.1 + w * 2 + L * 0.4; }); if (t) { const ox = t.x - m.x, oz = t.z - m.z, k = Math.hypot(ox, oz) || 1, side = Math.sign(dx * oz - dz * ox) || 1; p.x += (oz / k) * side * want * 0.7; p.z -= (ox / k) * side * want * 0.7; keepOut(p, w, true); } } m.x = p.x; m.z = p.z;
  }
  protected take(b: Target): void { this.ate(b as Bug); }
  private ate(b: Bug): void {
    const q = this.mouth; if (b.gone > 0 || b.up > 0 || seg(b.x, b.z, q.x, q.z) > this.reach * 1.25) return; const size = this.life.stage, own = (['stuck', 'dance', 'drink'] as const)[size]; b.gone = b.kind === 'stuck' ? 30 : b.kind === 'dance' ? 26 : b.kind === 'drink' ? 20 : 34; this.fed = true; if (this.spring && b.kind === 'dance') this.spring.ate(b.home - DANCES.length); const worth = b.kind === own ? 1 : b.kind === 'bark' ? [1, 1, 0.5][size] ?? 0 : b.kind === 'drink' ? 1 : [1, 0.5, 0.25][size] ?? 0; this.life.eat(worth); this.news.push('caught', b.kind); if (this.life.ready) this.news.push('ready');
  }
  protected missed(): void { this.news.push('missed'); const m = this.me; for (const b of this.bugs) if (b.gone <= 0 && b.up <= 0 && seg(b.x, b.z, m.x, m.z) < this.reach * 2.2) b.alarm += 0.14; }

  protected insects(dt: number): void {
    const { me: m, L } = this, alive = this.life.alive, t = this.clock; for (const b of this.bugs) {
      if (b.gone > 0) { if ((b.gone -= dt) <= 0) { b.gone = 0; if (b.kind === 'drink') b.home = this.free(b); if (b.kind === 'bark') { b.home = Math.floor(this.r() * TREES.length); b.turn = this.r() * 6.28; } this.put(b); if (b.kind === 'stuck' && !this.dry) b.gone = 5; } continue; }
      const d = seg(b.x, b.z, m.x, m.z); if (b.kind === 'stuck') {
        if (b.up > 0) { b.up -= dt; b.y = height(b.x, b.z) + 22 * Math.sin(Math.PI * clamp(1 - b.up / 1.7)); b.x += Math.sin(b.yaw) * 66 * dt; b.z += Math.cos(b.yaw) * 66 * dt; if (b.up <= 0) { b.up = 0; b.alarm = 0; if (this.wetAt(b.x, b.z) > 0.3 || soft(b.x, b.z) < 0.15 || Math.hypot(b.x, b.z) > LAND - 60 || out(b.x, b.z) > CHANNEL - 90) b.gone = 9; else b.y = height(b.x, b.z); } continue; } if (this.wetAt(b.x, b.z) > 0.3) { b.up = 1.6; continue; }
        // It struggles, and harder once somebody comes. After a moment it is free.
        b.alarm += d < 14 + L * 1.5 && alive ? (dt / 4.2) * (1 - 0.65 * b.tired) : -dt * 0.4; b.alarm = Math.max(0, b.alarm); b.yaw += Math.sin(t * 9 + b.seed) * dt * (b.alarm > 0 ? 3 : 0.5); if (b.alarm > 1) { b.up = 1.7; b.tired = 1; b.yaw = face(m, b); if (d < 70) this.news.push('loose'); }
      } else if (b.kind === 'dance') {
        const h = SWARMS[b.home], away = this.wetAt(h.x, h.z) > -1 ? 1 : 0; b.up = damp(b.up, Math.max(away, b.alarm > 0.9 ? 1 : 0), 2, dt); if (b.up < 0.05) b.up = 0; b.alarm = Math.max(0, b.alarm - dt * 0.22); const a = t * (1.5 + 0.4 * Math.sin(b.seed)) + b.seed * 2.4, R = 24 + 15 * Math.sin(t * 0.7 + b.seed * 3), dip = 0.5 + 0.5 * Math.sin(t * 1.25 + b.seed * 1.7), x = h.x + Math.sin(a) * R, z = h.z + Math.cos(a) * R, g = height(h.x, h.z); b.yaw = a + Math.PI / 2; b.x = x; b.z = z; b.y = g + 4 + this.danceHigh * (0.2 + 1.5 * dip ** 1.3) + b.up * 150;
      } else if (b.kind === 'drink') {
        if (b.up > 0) { b.up = Math.max(0, b.up - dt); const k = 1 - b.up / 2.4, h = DRINKS[b.home]; b.yaw = face(b, h); b.x = lerp(b.x, h.x, smooth(0, 1, k) * Math.min(1, 7 * dt) + (k > 0.97 ? 1 : 0)); b.z = lerp(b.z, h.z, smooth(0, 1, k) * Math.min(1, 7 * dt) + (k > 0.97 ? 1 : 0)); b.y = height(h.x, h.z) + Math.sin(Math.PI * clamp(k)) ** 0.6 * 70; if (b.up === 0) { this.put(b); } continue; } if (this.wetAt(b.x, b.z) > -0.5) { b.y = height(b.x, b.z) + 900; continue; } b.y = height(b.x, b.z); b.sit -= dt;
        // It sees somebody who comes near, and takes a moment to lift its heavy body off. A rush along firm ground is over before that.
        const near = 30 + this.reach + L * 0.9; b.alarm = Math.max(0, b.alarm + (d < near && alive ? dt * 0.52 * (1 - 0.75 * b.tired) * (m.speed > 3.4 * L ? 1.05 : m.speed > 1.3 * L ? 0.8 : 0.4) : -dt * 0.4)); if (b.alarm > 1 || (b.sit < 0 && d > 110)) { if (b.alarm > 1 && d < 130) this.news.push('flew'); b.tired = b.alarm > 1 ? Math.min(1, b.tired + 0.5) : 0; b.home = this.free(b); b.up = 2.4; b.alarm = 0; }
      } else {
        // A cockroach keeps the trunk between itself and whoever comes, until it tires.
        const T = TREES[b.home], a = Math.atan2(m.x - T.x, m.z - T.z), gap = wrapAngle(b.turn - a), q = seg(T.x, T.z, m.x, m.z); b.tired = Math.max(0, b.tired - dt * 0.05); if (q < 48 + L && alive && Math.abs(gap) < 2.5) { const v = 2.5 * (1 - b.tired * 0.94); b.turn = wrapAngle(b.turn + (Math.sign(gap) || 1) * v * dt); b.tired = Math.min(1, b.tired + dt * v * 0.14); b.alarm = 1; } else b.alarm = Math.max(0, b.alarm - dt); if (Math.hypot(T.x - m.x, T.z - m.z) < 900) this.cling(b);
      }
    }
  }
  /** How high the swarms dance: as high as a young one can just reach. */ private readonly danceHigh = 15;
  private free(b: Bug): number { let k = b.home; for (let i = 0; i < 30; i++) { k = Math.floor(this.r() * DRINKS.length); const d = DRINKS[k], q = seg(d.x, d.z, this.me.x, this.me.z); if (!this.bugs.some((o) => o !== b && o.kind === 'drink' && o.home === k) && q > 150 && (q < 620 || i > 15)) break; } return k; }

  protected family(dt: number): void {
    for (const k of this.kin) {
      if (this.spring && this.spring.phase !== 'over' && this.kin.indexOf(k) < 4 && k.gone <= 0) { this.follow(k, this.kin.indexOf(k), dt); continue; } if (k.gone > 0) { if ((k.gone -= dt) <= 0) { const p = this.place(this.me, 500, 900); k.x = p.x; k.z = p.z; k.fear = 0; } continue; } const hold = lerp(0.9, 0.2, clamp((k.length - 15) / 45)), danger = this.beasts.find((h) => h.mood !== 'bogged' && seg(h.x, h.z, k.x, k.z) < (h.who === k ? 260 : 120)); k.fear = danger ? 2.5 : Math.max(0, k.fear - dt); k.rest = Math.max(0, k.rest - dt); k.snap = Math.max(0, k.snap - dt); const flee = this.word !== 'falling' && this.left < 7 && out(k.x, k.z) > 0;
      if (flee) k.goal = { x: brow(k.z) - 90, z: k.z }; else if (danger) { const a = face(danger, k), p = { x: k.x + Math.sin(a) * 200, z: k.z + Math.cos(a) * 200 }; if (Math.hypot(p.x, p.z) < LAND - 60) k.goal = p; } else if (seg(k.goal.x, k.goal.z, k.x, k.z) < 16) { if (k.rest <= 0) { k.rest = 0.8 + this.r() * 3; k.snap = this.r() < 0.6 ? 0.3 : 0; const low = this.dry && (this.word !== 'low' || this.left > 18); let p = this.place(k, 80, 360, low && this.r() < 0.75 ? 'flat' : 'wood'); for (let i = 0; i < 12 && soft(p.x, p.z) > hold; i++) p = this.place(k, 60, 360, 'flat'); if (!low && out(p.x, p.z) > 0) p = this.place(k, 80, 400); k.goal = p; } }
      const s = soft(k.x, k.z), v = k.rest > 0 && !flee && !danger ? 0 : flee || danger ? 4.6 * k.length + 40 : 2.1 * k.length + 14; k.sunk = clamp(k.sunk + (s > hold + 0.1 && v < 3.5 * k.length ? 0.4 : -1) * dt, 0, 0.55); k.speed = damp(k.speed, v * (1 - 0.6 * k.sunk), 6, dt); this.drive(k, k.goal, dt, k.length * 0.06, 5); if (k.speed > k.length * 0.4) this.tread(k, k.x, k.z, k.yaw, k.length, k.sunk);
    }
  }
  /** Somebody who goes out to the far bar too, and knows the way back. */
  private follow(k: Kin, i: number, dt: number): void { const S = this.spring!, g = S.lead(k, i), home = S.rising && out(k.x, k.z) < 60, swims = this.wetAt(k.x, k.z) > k.length * 0.11, v = !S.rising ? 2.9 * k.length : home ? 2 * k.length : 3.7 * k.length + 24; k.snap = !S.rising && Math.sin(this.clock * 1.3 + i * 2) > 0.93 ? 0.3 : 0; k.sunk = 0; k.speed = damp(k.speed, swims ? 110 : v, 6, dt); this.drive(k, g, dt, k.length * 0.06, 5); if (!swims) this.tread(k, k.x, k.z, k.yaw, k.length, 0); }
  private jams = new WeakMap<object, { t: number; round: number; side: number }>();
  drive(k: { x: number; z: number; yaw: number; speed: number; length: number }, aim: Flat, dt: number, w: number, turn: number): void {
    const goal = rounding(k, aim, w);
    const J = this.jams.get(k) ?? { t: 0, round: 0, side: 1 }; this.jams.set(k, J); J.round = Math.max(0, J.round - dt); const d = seg(goal.x, goal.z, k.x, k.z); if (d > 2) k.yaw = wrapAngle(k.yaw + clamp(wrapAngle(face(k, goal) + (J.round > 0 ? J.side * 1.2 : 0) - k.yaw), -1, 1) * (1 - Math.exp(-turn * dt))); const p = { x: k.x + Math.sin(k.yaw) * k.speed * dt, z: k.z + Math.cos(k.yaw) * k.speed * dt }, q = { ...p }; if (keepOut(q, w, false)) { const nx = q.x - p.x, nz = q.z - p.z, n = Math.hypot(nx, nz) || 1, side = Math.sign(-(nz / n) * (goal.x - k.x) + (nx / n) * (goal.z - k.z)) || 1; q.x += (-nz / n) * side * k.speed * dt * 0.8; q.z += (nx / n) * side * k.speed * dt * 0.8; keepOut(q, w, false); } /* and the same for its head and its hips, as it is long */ for (const f of [0.44, -0.12, -0.26]) { const e = { x: q.x + Math.sin(k.yaw) * k.length * f, z: q.z + Math.cos(k.yaw) * k.length * f }, o = { ...e }; if (!keepOut(e, w * 0.7, false)) continue; const n = Math.hypot(e.x - o.x, e.z - o.z) || 1, s = Math.min(1, ((k.speed * 1.3 + 50) * dt) / n); q.x += (e.x - o.x) * s; q.z += (e.z - o.z) * s; } if (out(q.x, q.z) > CHANNEL - 60) q.x -= 2; k.x = q.x; k.z = q.z; const won = d - seg(goal.x, goal.z, k.x, k.z); J.t = k.speed < 8 || J.round > 0 || won > k.speed * dt * 0.3 ? Math.max(0, J.t - dt) : J.t + dt; if (J.t > 0.7) { J.t = 0; J.round = 0.9 + this.r(); J.side = -J.side; }
  }

  /** How near the player is to being caught, 0 to 1, and by whom. */
  get danger(): { level: number; who: Beast | null } { let level = 0, who: Beast | null = null; for (const h of this.beasts) { const v = h.prey !== 'me' ? 0 : h.mood === 'stalk' ? 0.55 : h.mood === 'aim' || h.mood === 'strike' ? 1 : 0; if (v > level) { level = v; who = h; } } return { level, who }; }
  /** The large one does not trouble with hatchlings. */ protected eats(h: Beast): boolean { return h.kind === 'haptodus' || this.life.stage > 0; }
  /** Whether this hunter is busy with something of its own, in another life than this one. */ protected errand(_h: Beast, _dt: number, _able: boolean): boolean { return false; }
  /** How easily somebody is seen from where this hunter stands. */ protected shown(_h: Beast): number { return 1; }
  protected hunt(dt: number, able: boolean): void {
    const { me: m, life, L } = this, busy = this.beasts.some((h) => h.prey === 'me'); for (const h of this.beasts) {
      h.off -= dt; h.timer -= dt; h.fed -= dt; const S = h.length, big = h.kind === 'ophiacodon', hold = big ? 0.1 : 0.2, u = out(h.x, h.z), head = { x: h.x + Math.sin(h.yaw) * S * 0.42, z: h.z + Math.cos(h.yaw) * S * 0.42 }, d = seg(h.x, h.z, m.x, m.z), close = seg(head.x, head.z, m.x, m.z), deep = this.wetAt(h.x, h.z) > S * 0.06, s = soft(h.x, h.z); h.jaw = damp(h.jaw, h.mood === 'aim' || h.mood === 'strike' ? 1 : 0, 12, dt);
      h.sunk = clamp(h.sunk + (s > hold ? (s - hold) * (h.prey ? 1.7 : 0.5) + 0.06 : -0.8) * dt); if (h.sunk > 0.72 && h.mood !== 'bogged') { if (h.prey === 'me') this.news.push('bogged'); h.mood = 'bogged'; h.timer = 4.5; h.prey = null; h.who = null; h.off = 13 * mode.peace; }
      if (this.errand(h, dt, able)) { if (h.speed > S * 0.15) this.tread(h, h.x, h.z, h.yaw, S, h.sunk); continue; } if (h.prey === 'me' && (!able || life.grace > 0)) this.leave(h, '', 3); const back = { x: brow(h.z) - 20, z: h.z };
      if (h.mood === 'bogged') { h.speed = damp(h.speed, h.timer > 2.2 ? 0 : 16, 4, dt); h.sunk = h.timer > 2.2 ? Math.max(0.72, h.sunk) : Math.max(0, h.sunk - 0.35 * dt); this.drive(h, back, dt, S * 0.07, 1.2); if (h.timer < 0 && h.sunk < 0.3) { h.mood = 'roam'; h.goal = this.place(h, 100, 400, big ? 'bank' : 'wood'); } }
      else if (h.mood === 'roam') {
        const ahead = Math.abs(wrapAngle(face(h, m) - h.yaw)), sees = able && !busy && life.grace <= 0 && h.off <= 0 && this.eats(h) && !this.hidden && !m.afloat && d < (big ? 330 : 280) * mode.sight * this.shown(h) && (ahead < 1.2 || d < 90 || (m.speed > 4 * L && d < 190)); if (sees) { h.prey = 'me'; h.mood = 'stalk'; h.timer = 11; h.lost = 0; this.news.push(big ? 'seen:ophiacodon' : 'seen:haptodus'); continue; }
        if (h.fed <= 0 && !h.who) { const k = this.kin.find((q) => q.gone <= 0 && (big || q.length < 50) && seg(q.x, q.z, h.x, h.z) < 300 && soft(q.x, q.z) < 0.3); if (k) { h.who = k; h.prey = 'kin'; h.timer = 9; } else h.fed = 4; }
        if (h.who) { const k = h.who, c = seg(head.x, head.z, k.x, k.z); if (c < S * 0.14 && k.gone <= 0) { k.gone = 40; h.who = null; h.prey = null; h.fed = 60; h.mood = 'rest'; h.timer = 5; continue; } if (h.timer < 0 || k.gone > 0) { h.who = null; h.prey = null; h.fed = 18 + this.r() * 20; h.goal = this.place(h, 90, 400, big ? 'bank' : 'wood'); } }
        // The large one walks along the edge of the water as it rises, where everybody comes back from the flat.
        const waits = big || this.word === 'rising', g = h.who ?? h.goal; if (!h.who && seg(g.x, g.z, h.x, h.z) < S * 0.6) h.goal = h.off <= 0 && this.r() < 0.3 && out(m.x, m.z) < BANK * 2 && d < 1300 ? this.place(m, 60, 260, waits ? 'bank' : 'wood') : this.place(h, 120, 520, waits || this.r() < 0.3 ? 'bank' : 'wood'); if (!h.who && (deep || u > BANK + 40)) h.goal = back; h.speed = damp(h.speed, (h.who ? 185 : big ? 42 : 38) * (1 - 0.7 * h.sunk), 3, dt); this.drive(h, g, dt, S * 0.07, h.who ? 4 : 1.9);
      } else if (h.mood === 'stalk') {
        if (this.spring?.shaken) { this.leave(h, 'lost', 17); continue; } const gone = this.hidden || m.afloat; h.lost = gone ? h.lost + dt : Math.max(0, h.lost - dt); if (h.lost > 1.8 || h.timer < 0) { this.leave(h, gone ? 'shut' : 'lost', 17); continue; } if (deep) { this.leave(h, 'lost', 12); continue; }
        // It gains on a walking animal, but not on one that runs on firm ground.
        h.speed = damp(h.speed, (gone && close < S * 0.3 ? 0 : this.pace.chase + (big ? 12 : 0)) * (1 - 0.8 * h.sunk), 4, dt); this.drive(h, m, dt, S * 0.07, 4); if (!gone && close < S * 0.24 + L * 0.2) { h.mood = 'aim'; h.timer = WARN * mode.warn; h.mark = { x: m.x, z: m.z }; this.news.push('aims'); }
      } else if (h.mood === 'aim') { h.speed = damp(h.speed, 0, 11, dt); if (h.timer > 0.24) { h.mark.x = lerp(h.mark.x, m.x, 1 - Math.exp(-9 * dt)); h.mark.z = lerp(h.mark.z, m.z, 1 - Math.exp(-9 * dt)); } h.yaw += wrapAngle(face(h, h.mark) - h.yaw) * (1 - Math.exp(-9 * dt)); if (this.hidden) { this.leave(h, 'shut', 17); continue; } if (h.timer <= 0) { h.mood = 'strike'; h.timer = 0.26; this.news.push('strikes'); } }
      else if (h.mood === 'strike') { h.speed = Math.min(seg(h.mark.x, h.mark.z, head.x, head.z) / Math.max(h.timer, 0.03), 300) * (1 - 0.6 * h.sunk); this.drive(h, h.mark, dt, S * 0.07, 1); if (close < S * 0.055 + L * 0.13 && !this.hidden) this.bitten(h); else if (h.timer <= 0) { h.mood = 'rest'; h.timer = 1.3; this.news.push('dodged'); } }
      else { h.speed = damp(h.speed, 0, 9, dt); if (h.timer <= 0) { if (h.prey === 'me' && h.off <= 0) { h.mood = 'stalk'; h.timer = 6; } else h.mood = 'roam'; } }
      if (h.speed > S * 0.15) this.tread(h, h.x, h.z, h.yaw, S, h.sunk);
    }
  }
  leave(h: Beast, why: string, off: number): void { h.prey = null; h.mood = 'roam'; h.off = off * mode.peace; h.fed = Math.min(h.fed, 5); h.goal = this.place(h, 250, 600, h.kind === 'ophiacodon' ? 'bank' : 'wood'); if (why) this.news.push(why); }
  bitten(h: Beast): void { const r = this.life.bite(); h.mood = 'rest'; h.timer = 2; h.prey = null; if (r === 'safe') return; for (const o of this.beasts) o.off = Math.max(o.off, 14 * mode.peace); h.off = 24 * mode.peace; this.news.push(`${r}:${h.kind}`); }
}

/** Ways over the flat for somebody who sinks, on a grid of squares. */
const CELL = 30, N = Math.ceil((LAND * 2) / CELL), at = (v: number) => clamp(Math.floor((v + LAND) / CELL), 0, N - 1), mid = (i: number) => (i + 0.5) * CELL - LAND; let ground: Float32Array | null = null; /** Which of its eight neighbours a cell is cut off from by a fallen trunk. */ let walls: Uint8Array | null = null;
class Ground {
  private far = new Float32Array(N * N); private goal = -1; private hold = -1;
  next(hold: number, p: Flat, goal: Flat): Flat | null {
    ground ??= Float32Array.from({ length: N * N }, (_, i) => { const x = mid(i % N), z = mid((i / N) | 0); return Math.hypot(x, z) > LAND - 20 || out(x, z) > CHANNEL - 60 ? 9 : out(x, z) < BANK ? (keepOut({ x, z }, 4, false) ? 9 : 0) : isleAt(x, z) < 1 && keepOut({ x, z }, 9, false) ? 9 : soft(x, z); }); walls ??= Uint8Array.from({ length: N * N }, (_, i) => { const p = { x: mid(i % N), z: mid((i / N) | 0) }; return out(p.x, p.z) > BANK ? 0 : AROUND.reduce((m, [a, b], k) => m | (barred(p, { x: mid((i % N) + a), z: mid(((i / N) | 0) + b) }, 2) ? 1 << k : 0), 0); }); const g = at(goal.z) * N + at(goal.x); if (g !== this.goal || hold !== this.hold) { this.goal = g; this.hold = hold; this.spread(g, hold); }
    let c = at(p.z) * N + at(p.x); const start = c; for (let k = 0; k < 3; k++) { let best = c; for (const [i, [a, b]] of AROUND.entries()) { if ((walls[c] >> i) & 1) continue; const x = (c % N) + a, z = ((c / N) | 0) + b; if (x >= 0 && z >= 0 && x < N && z < N && this.far[z * N + x] < this.far[best]) best = z * N + x; } if (best === c || (k && barred(p, { x: mid(best % N), z: mid((best / N) | 0) }, 0))) break; c = best; } return c === start || this.far[c] > 1e8 ? null : { x: mid(c % N), z: mid((c / N) | 0) };
  }
  private spread(goal: number, hold: number): void { const F = this.far.fill(1e9), rings: number[][] = [[goal]]; F[goal] = 0; for (let d = 0; d < rings.length && d < 20000; d++) for (const c of rings[d] ?? []) { if (F[c] !== d) continue; for (const [k, [a, b]] of AROUND.entries()) { const x = (c % N) + a, z = ((c / N) | 0) + b, q = z * N + x; if (x < 0 || z < 0 || x >= N || z >= N || ground![q] > 2 || (walls![c] >> k) & 1) continue; const e = d + Math.round((a && b ? 14 : 10) * (1 + 9 * smooth(hold - 0.06, hold + 0.16, ground![q]))); if (e < F[q]) { F[q] = e; (rings[e] ??= []).push(q); } } } }
}
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

