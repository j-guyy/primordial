import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The slope of the Decorah crater as rules, with nothing drawn: where the ground and the broken rocks lie, how the tide brings food, where the dead water begins, how long a
 * breath lasts, and how the hunters think. Lengths are cm, times seconds. That there was a crater full of broken rock, and that its bottom water held little or no oxygen, is known.
 * The real basin was some 210 m deep, so its depth is squeezed here to what a small animal can swim. The tide, its speed, and every number that is not a body length are our guess.
 */
export const CRATER = 900; /** As high as anybody swims here. */ export const TOP = 120;
/** Sizes of Iowagnathus. Its teeth tell of an animal that may have passed half a metre; the smaller steps are chosen for play. */
export const IOWAGNATHUS_STAGES: Stage[] = [{ name: 'Small', length: 5, food: 20 }, { name: 'Half grown', length: 15, food: 42 }, { name: 'Nearly grown', length: 32, food: 7 }, { name: 'Full grown', length: 55, food: 3 }, { name: 'Lord of the dark', length: 56, food: 0 }];
/** Sizes of Pentecopterus. Young ones of 10 to 15 cm and grown ones of mostly 75 to 100 cm are known; those between are chosen for play. */
export const PENTECOPTERUS_STAGES: Stage[] = [{ name: 'Young', length: 12, food: 14 }, { name: 'Half grown', length: 30, food: 28 }, { name: 'Nearly grown', length: 60, food: 5 }, { name: 'Full grown', length: 98, food: 3 }, { name: 'Survivor', length: 100, food: 0 }];

/** The edge of the crater runs roughly along z, and the ground falls away towards +x. */
export const lip = (z: number): number => -170 + 42 * Math.sin(z / 262) + 17 * Math.sin(z / 93 + 1.1);
/** How far into the crater a place lies, measured from its edge. Below 0 is the flat sea floor outside. */
export const inside = (x: number, z: number): number => x - lip(z);
/** The four walls that the slope climbs down by: how far in each stands and how high it is. */
export const WALLS = [{ s: 120, h: 58 }, { s: 285, h: 66 }, { s: 455, h: 70 }, { s: 620, h: 64 }], FLOOR = -560;
/** Where a wall has slumped into a ramp, as places along z. A ramp comes round every `RAMP` cm, at another place on each wall. */
const RAMP = 390, RAMPS = [40, 235, 130, 330];
/** The nearest ramps of a wall to a place along it. */
export const ramps = (wall: number, z: number): number[] => { const k = Math.round((z - RAMPS[wall]) / RAMP); return [k - 1, k, k + 1].map((i) => i * RAMP + RAMPS[wall] + 38 * Math.sin(i * 2.7 + wall)); };
/** 1 where a wall stands sheer, 0 in the middle of a ramp. */
export const sheer = (wall: number, z: number): number => { let d = 1e9; for (const r of ramps(wall, z)) d = Math.min(d, Math.abs(z - r)); return smooth(44, 96, d); };
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, s = inside(x, z), rough = (fbm(X / 210, Z / 210, 2, 5) - 0.5) * 26, d = clamp(s, 0, 760);
  // Between the walls the ground falls gently; each wall takes the rest of the way, over a few cm where it is sheer and over a long ramp where it has slumped.
  let y = -302 * (d / 760) * smooth(-10, 70, d) + 14 * smooth(30, 420, -s); WALLS.forEach((w, i) => { const near = Math.abs(s - w.s); if (s > w.s + 100) y -= w.h; else if (near <= 100) { const k = sheer(i, z), wide = lerp(92, 13, k), at = w.s + (fbm(X / 34, Z / 34, 2, 41 + i) - 0.5) * 26 * k; y -= w.h * smooth(at - wide, at + wide, s); } });
  return y + rough * smooth(-200, 60, s) * 0.8 + rough * 0.3 + (fbm(X / 58, Z / 58, 2, 13) - 0.5) * 8 + (fbm(X / 12, Z / 12, 2, 23) - 0.5) * 1.6 + (fbm(X / 3.4, Z / 3.4, 2, 33) - 0.5) * 0.45;
}

/** A block of broken rock: the middle of its foot, half its width and depth, its height, and the pile it belongs to. */
export interface Block { x: number; y: number; z: number; a: number; b: number; h: number; yaw: number; tone: number; shape: number; pile: number }
/** Blocks that lie close together, with gaps between them that only a small animal fits into. */
export interface Pile { x: number; z: number; r: number; top: number; /** The block on which a hunter likes to lie. */ perch: Block }
export interface Crater { piles: Pile[]; blocks: Block[] }
export function layOut(seed = 465): Crater {
  const rand = rng(seed), piles: Pile[] = [], blocks: Block[] = [];
  const low = (x: number, z: number, r: number) => { let y = 1e9; for (let i = 0; i < 9; i++) { const a = i * 0.785, q = i ? r * 0.75 : 0; y = Math.min(y, bed(x + Math.cos(a) * q, z + Math.sin(a) * q)); } return y; };
  const put = (x: number, z: number, a: number, b: number, h: number, pile: number): Block => { const o: Block = { x, z, y: low(x, z, Math.min(a, b)) - 2 - a * 0.16, a, b, h: h + 2 + a * 0.16, yaw: rand() * 6.283, tone: rand(), shape: Math.floor(rand() * 6), pile }; blocks.push(o); return o; };
  const pile = (x: number, z: number, wide: number, size: number) => {
    const id = piles.length, mine: Block[] = []; let reach = 0;
    for (let k = 0; k < 260 && mine.length < 15; k++) { const first = !mine.length, big = first ? 1 : mine.length < 4 ? 0.8 : lerp(0.32, 0.72, rand()), a = size * big * lerp(0.8, 1.15, rand()), b = a * lerp(0.62, 0.95, rand()), R = Math.max(a, b), q = first ? 0 : Math.sqrt(rand()) * wide, t = rand() * 6.283, px = x + Math.cos(t) * q, pz = z + Math.sin(t) * q; if (mine.some((o) => Math.hypot(o.x - px, o.z - pz) < Math.max(o.a, o.b) * 0.92 + R * 0.92 + 4.6)) continue; mine.push(put(px, pz, a, b, a * lerp(0.75, 1.25, rand()) * (first ? 1.05 : 0.95), id)); reach = Math.max(reach, Math.hypot(px - x, pz - z) + R); }
    piles.push({ x, z, r: reach, top: Math.max(...mine.map((o) => o.y + o.h)), perch: mine.reduce((p, o) => (o.y + o.h > p.y + p.h && o.a > size * 0.55 ? o : p), mine[0]) });
  };
  // The first few stand round the place where a life begins.
  pile(lip(0) + 52, 34, 62, 24); pile(lip(-150) + 30, -150, 78, 32); pile(lip(170) + 66, 176, 74, 30); pile(lip(40) + 205, 60, 70, 27); pile(lip(-90) + 226, -118, 84, 34); pile(lip(-20) + 372, -10, 88, 36);
  for (let k = 0; k < 4000 && piles.length < 46; k++) { const z = (rand() - 0.5) * 1660, s = lerp(-150, 760, rand() ** 0.9), x = lip(z) + s, size = lerp(20, 40, rand()), wide = size * lerp(2.1, 2.8, rand()); if (Math.hypot(x, z) > CRATER - 70 || WALLS.some((w) => Math.abs(s - w.s) < wide * 0.55 + 12) || piles.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + wide + 62)) continue; pile(x, z, wide, size); }
  // Single blocks on the open slope.
  for (let k = 0, n = 0; k < 7000 && n < 300; k++) { const z = (rand() - 0.5) * 1700, x = lip(z) + lerp(-420, 900, rand()), a = 5 + rand() ** 2 * 24; if (Math.hypot(x, z) > CRATER || piles.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + a + 15) || blocks.some((o) => o.pile < 0 && Math.hypot(o.x - x, o.z - z) < o.a + a + 12) || Math.hypot(x - lip(0) - 5, z + 30) < 34) continue; put(x, z, a, a * lerp(0.6, 0.95, rand()), a * lerp(0.7, 1.5, rand()), -1); n++; }
  // Rubble that has come off the piles, too large to be walked through.
  for (const p of piles) for (let k = 0, n = 0; k < 40 && n < 7; k++) { const t = rand() * 6.283, a = 3 + rand() ** 1.6 * 5, q = p.r + a + 4 + rand() ** 1.5 * 34, x = p.x + Math.cos(t) * q, z = p.z + Math.sin(t) * q; if (Math.hypot(x, z) > CRATER || blocks.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.a, o.b) + a + 5)) continue; put(x, z, a, a * lerp(0.65, 0.95, rand()), a * lerp(0.6, 1.1, rand()), -1); n++; }
  return { piles, blocks };
}
/** How far inside a pile a place is, in cm, or 0 if it is out in the open or above the rocks. */
export function cover(c: Crater, p: { x: number; y: number; z: number }): number { let best = 0; for (const o of c.piles) { const d = o.r - Math.hypot(p.x - o.x, p.z - o.z); if (d > best && p.y < o.top - 3) best = d; } return best; }
export const nearest = (c: Crater, p: { x: number; z: number }, ok: (o: Pile) => boolean = () => true): Pile | null => { let best: Pile | null = null, d = Infinity; for (const o of c.piles) { const k = Math.hypot(o.x - p.x, o.z - p.z) - o.r; if (k < d && ok(o)) { d = k; best = o; } } return best; };

/** The rocks sorted by place, so that whoever walks can ask how high the top of the ground is, blocks included. */
export class Crags {
  private cells = new Map<string, Block[]>(); private ground: (x: number, z: number) => number; private static CELL = 60;
  constructor(blocks: Block[], ground: (x: number, z: number) => number) { this.ground = ground; for (const o of blocks) { const R = Math.max(o.a, o.b), C = Crags.CELL; for (let i = Math.floor((o.x - R) / C); i <= Math.floor((o.x + R) / C); i++) for (let k = Math.floor((o.z - R) / C); k <= Math.floor((o.z + R) / C); k++) { const id = `${i} ${k}`; this.cells.set(id, [...(this.cells.get(id) ?? []), o]); } } }
  /** The block under a place, if it stands on one, and how high its top is there. */
  over(x: number, z: number): { block: Block; y: number } | null {
    let best: { block: Block; y: number } | null = null; for (const o of this.cells.get(`${Math.floor(x / Crags.CELL)} ${Math.floor(z / Crags.CELL)}`) ?? []) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z, u = Math.abs(dx * c - dz * s) / o.a, v = Math.abs(dx * s + dz * c) / o.b, e = Math.max(u, v); if (e >= 1) continue; const y = o.y + o.h * lerp(0.9, 1, smooth(1, 0.7, e)) * smooth(1, 0.94, e); if (!best || y > best.y) best = { block: o, y }; } return best;
  }
  height = (x: number, z: number): number => Math.max(this.ground(x, z), this.over(x, z)?.y ?? -1e9);
}
/** The round lumps that a block is made of, for whatever swims into it. */
export function lumps(o: Block): number[] {
  const r = Math.min(o.a, o.b, o.h / 2) * 0.98, out: number[] = [], c = Math.cos(o.yaw), s = Math.sin(o.yaw), row = (half: number) => { const free = Math.max(0, half - r), n = Math.ceil(free / (r * 0.75)); return n ? Array.from({ length: n * 2 + 1 }, (_, i) => (i / n - 1) * free) : [0]; };
  for (const u of row(o.a * 0.96)) for (const v of row(o.b * 0.96)) for (const w of row(o.h / 2)) out.push(o.x + u * c + v * s, o.y + o.h / 2 + w, o.z - u * s + v * c, r); return out;
}

/** The tide: which way the current runs, and when it is about to turn. It moves the edge of the dead water by a few cm only: whether it ever moved is not known. */
export const CYCLE = 100, MIDDLE = -138, SWING = 7, SIGN = 8;
export class Tide {
  /** 0 when the dead water stands highest, half way when it lies lowest. */ t = 0.06; /** Moves on its own, unless the last chapter holds it. */ held: number | null = null; private level = NaN;
  get rising(): boolean { return this.t < 0.5; }
  /** 1 when the tide pours in over the edge, -1 when it draws back out. */
  get flow(): number { return Math.sin(this.t * 6.283); }
  /** Where the dead water begins. */
  get lid(): number { return Number.isNaN(this.level) ? this.goal : this.level; }
  private get goal(): number { return this.held ?? MIDDLE + SWING * Math.cos(this.t * 6.283); }
  /** Seconds until it turns, and how close that is, 0 to 1. */
  get left(): number { return ((this.rising ? 0.5 : 1) - this.t) * CYCLE; }
  get sign(): number { return this.held === null ? smooth(SIGN, 1.5, this.left) : 0; }
  set(t: number): void { this.t = ((t % 1) + 1) % 1; this.held = null; this.level = NaN; }
  /** Returns what has just begun. */
  update(dt: number): 'turning' | 'rising' | 'falling' | null { const was = this.t, near = this.left > SIGN; this.t = (this.t + dt / CYCLE) % 1; this.level = Number.isNaN(this.level) ? this.goal : damp(this.level, this.goal, 1.6, dt); if (this.held !== null) return null; if (this.t < was) return 'rising'; if (was < 0.5 && this.t >= 0.5) return 'falling'; return near && this.left <= SIGN ? 'turning' : null; }
}

/** Air for a dive. It runs out in the dead water, sooner for whoever hurries, and comes back only well above it. */
export const CLEAR = 26, GASP = 5;
export class Breath {
  left = 1; /** Seconds without any. */ out = 0; /** Seconds since it last came up. */ up = 99; under = false;
  /** `span` is how many seconds a breath lasts while swimming. Returns what has just happened. */
  update(dt: number, y: number, lid: number, span: number, effort: number, calm = false): 'dive' | 'low' | 'empty' | 'gone' | 'up' | null {
    const was = this.under, before = this.left; this.under = y < lid - (was ? -2 : 2); this.up += dt; if (!this.under) { this.out = 0; if (was) this.up = 0; this.left = clamp(this.left + dt * (y > lid + CLEAR ? 0.3 : 0.035)); return was ? 'up' : null; }
    if (calm) return was ? null : 'dive'; this.left = clamp(this.left - (dt / (span * mode.air)) * lerp(0.45, 1.25, clamp(effort))); if (this.left <= 0) { this.out += dt; if (this.out > GASP) return 'gone'; if (before > 0) return 'empty'; } else if (this.left < 0.34 && before >= 0.34) return 'low'; return was ? null : 'dive';
  }
}

/** What a hunter knows of the one that it is after. */
export interface Target { x: number; y: number; z: number; length: number; /** How far it is in among the rocks. */ cover: number; /** Whether it is down in the dark, and how much it stirs there, 0 to 1. */ dark: boolean; stir: number }
export interface Build { length: number; cruise: number; stalk: number; spring: number; sight: number; reach: number; wind: number; tries: number; /** Seconds that it can stay in the dead water; 0 for one that never goes there. */ air: number; /** Lies on a rock between hunts instead of swimming about. */ lies: boolean; /** Nearer than this it cannot rear up, and swims past first: its mouth is already beside its prey, and nobody could get out of the way. */ room?: number }
export const ADULT: Build = { length: 92, cruise: 30, stalk: 58, spring: 235, sight: 330, reach: 8, wind: 0.85, tries: 2, air: 15, lies: true };
export const ARCHEOGNATHUS: Build = { length: 30, cruise: 19, stalk: 31, spring: 108, sight: 120, reach: 3, wind: 0.75, tries: 2, air: 7, lies: false };
export type Mood = 'rest' | 'stalk' | 'rear' | 'spring' | 'turn' | 'wait' | 'grope' | 'home' | 'feed';
export type Event = 'rears' | 'springs' | 'bite' | 'miss' | 'quit' | null;
export interface Water { lid: number; floor(x: number, z: number): number }

/** The mind of a hunter that moves up and down as well as about: it rests, sees something, comes closer, rears up, and springs in a straight line. In the dark it can only feel. */
export class Raptor {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; speed = 0; turn = 0; vy = 0; mood: Mood = 'rest'; timer = 0; tries = 0; air = 1; /** How far its limbs are thrown out, and shut. */ reach = 0; grip = 0; phase = 0; /** Where it goes when it hunts nobody. */ readonly goal = { x: 0, y: 0, z: 0 };
  /** Where it last knew its prey to be. */ readonly last = { x: 0, y: 0, z: 0 }; private aim = 0; private dive = 0; private ran = 0; private long = 0; readonly how: Build; private rand: () => number; /** Length of this one. */ length: number;
  constructor(how: Build, rand: () => number = Math.random, length = how.length) { this.how = how; this.rand = rand; this.length = length; }
  place(x: number, y: number, z: number, yaw: number): void { Object.assign(this, { x, y, z, yaw, speed: 0, vy: 0, turn: 0, pitch: 0, air: 1 }); Object.assign(this.goal, { x, y, z }); this.calm(); }
  calm(): void { this.mood = this.how.lies ? 'home' : 'rest'; this.timer = 0; this.tries = 0; }
  feed(seconds: number): void { this.mood = 'feed'; this.timer = seconds; }
  get after(): boolean { return this.mood !== 'rest' && this.mood !== 'home' && this.mood !== 'feed'; }
  get resting(): boolean { return this.mood === 'rest' && this.how.lies; }
  get mouth(): { x: number; y: number; z: number } { const c = Math.cos(this.pitch), L = this.length * (this.how.lies ? 0.52 : 0.46); return { x: this.x + Math.sin(this.yaw) * c * L, y: this.y + Math.sin(this.pitch) * L, z: this.z + Math.cos(this.yaw) * c * L }; }
  /** How close it is to biting, 0 to 1. */
  get level(): number { return this.mood === 'spring' ? 1 : this.mood === 'rear' ? 0.85 : this.mood === 'stalk' ? 0.6 : this.mood === 'grope' ? 0.55 : this.mood === 'turn' || this.mood === 'wait' ? 0.45 : 0; }
  /** `sight` is the share of its usual sight. */
  update(dt: number, t: Target | null, w: Water, sight = 1): Event {
    const H = this.how, L = this.length, m = this.mouth; this.timer -= dt; let event: Event = null, pace = 0, rate = 0.8, want = this.yaw, high = this.y, climb = 1.4, quick = 2;
    if (!t && this.after) { this.calm(); event = 'quit'; } const dx = t ? t.x - this.x : 0, dy = t ? t.y - this.y : 0, dz = t ? t.z - this.z : 0, flat = Math.hypot(dx, dz), d = t ? Math.hypot(flat, dy) : 1e9, way = Math.atan2(dx, dz), hidden = !!t && t.cover > H.reach, lost = !!t && t.dark && d > L * 0.55 + 90 * t.stir;
    const under = this.y < w.lid - 4; this.air = clamp(this.air + (under ? -dt / Math.max(1, H.air) : dt / 5)); if (t && !lost && !hidden) Object.assign(this.last, { x: t.x, y: t.y, z: t.z });
    if (t && !this.after && this.mood !== 'feed' && d < H.sight * sight && !hidden && !lost) { this.mood = 'stalk'; this.tries = 0; this.long = 0; }
    // Out of air it has to go, whatever it is after.
    if (this.after && this.air <= 0.04) { this.calm(); event = 'quit'; }
    switch (this.mood) {
      case 'rest': if (H.lies) { pace = 0; high = this.goal.y; climb = 3; break; } if (Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < L) { const a = this.yaw + (this.rand() - 0.5) * 2.2, r = L * (3 + this.rand() * 4); this.goal.x = this.x + Math.sin(a) * r; this.goal.z = this.z + Math.cos(a) * r; if (Math.hypot(this.goal.x, this.goal.z) > CRATER * 0.85) { this.goal.x *= 0.5; this.goal.z *= 0.5; } } want = Math.atan2(this.goal.x - this.x, this.goal.z - this.z); pace = H.cruise; high = w.lid + 14 + 8 * Math.sin(this.phase * 0.2); break;
      case 'home': { const gx = this.goal.x - this.x, gz = this.goal.z - this.z, off = Math.hypot(gx, gz); if (off < 5 && Math.abs(this.goal.y - this.y) < 8) { this.mood = 'rest'; break; } want = Math.atan2(gx, gz); pace = H.stalk * 0.75 * smooth(0, L * 0.5, off); high = this.goal.y + Math.min(40, off * 0.35); rate = 1.4; break; }
      case 'stalk': {
        want = way; pace = H.stalk; rate = 2; high = t!.y + L * 0.05; climb = 2; this.long += dt; if (d > H.sight * 1.35 * sight || this.long > 16) { this.calm(); event = 'quit'; break; } if (lost) { this.mood = 'grope'; this.timer = 7; break; }
        if (H.room && d < H.room && !lost) { want = this.yaw; pace = H.stalk; this.long = 0; break; } if (hidden && d < L * 0.9 + t!.cover) { this.mood = 'wait'; this.timer = lerp(4, 7, this.rand()); break; } if (!hidden && d < L * 1.15 + 34 && Math.abs(wrapAngle(way - this.yaw)) < 0.5) { this.mood = 'rear'; this.timer = H.wind * mode.warn; event = 'rears'; } break;
      }
      case 'rear': want = way; pace = 0; rate = 2.6; high = this.y; if (hidden) { this.mood = 'wait'; this.timer = 4; break; } if (this.timer <= 0) { this.mood = 'spring'; this.aim = way; this.dive = Math.atan2(t!.y - this.y, flat); this.ran = 0; event = 'springs'; } break;
      case 'spring': {
        this.aim += clamp(wrapAngle(way - this.aim), -0.5 * dt, 0.5 * dt); want = this.aim; pace = H.spring; rate = 9; quick = 7; this.ran += Math.hypot(this.speed, this.vy) * dt; const near = Math.hypot(t!.x - m.x, t!.y - m.y, t!.z - m.z); if (near < L * 0.09 + 2 + t!.length * 0.24 && t!.cover < H.reach) { event = 'bite'; this.mood = 'turn'; this.timer = 1.1; break; }
        if (this.ran > L * 1.5 + 45 || (this.ran > L * 0.5 && Math.abs(wrapAngle(way - this.yaw)) > 1.5)) { event = 'miss'; this.mood = 'turn'; this.timer = 1.7; this.tries++; } break;
      }
      case 'turn': want = way; pace = H.cruise * 0.6; rate = 1.4; if (this.timer <= 0) { if (this.tries >= H.tries) { this.calm(); event = 'quit'; } else { this.mood = 'stalk'; this.long = 0; } } break;
      case 'wait': { if (!hidden) { this.mood = 'rear'; this.timer = H.wind * mode.warn; event = 'rears'; break; } if (this.timer <= 0) { this.calm(); event = 'quit'; break; } want = way; pace = d > L * 0.6 + t!.cover ? H.cruise : 0; rate = 1.4; high = t!.y + L * 0.15; break; }
      case 'grope': { // it has lost sight of its prey, and feels about where that was
        if (!lost && !hidden) { this.mood = 'rear'; this.timer = H.wind * 0.8 * mode.warn; event = 'rears'; break; } if (this.timer <= 0) { this.calm(); event = 'quit'; break; } const a = this.phase * 0.5, gx = this.last.x + Math.sin(a) * L * 0.5 - this.x, gz = this.last.z + Math.cos(a) * L * 0.5 - this.z; want = Math.atan2(gx, gz); pace = H.cruise; rate = 1.3; high = this.last.y; break; }
      case 'feed': pace = H.lies ? 0 : H.cruise * 0.3; high = this.goal.y; if (this.timer <= 0) this.calm(); break;
    }
    this.turn = damp(this.turn, clamp(wrapAngle(want - this.yaw) * 2.6, -rate, rate), 6, dt); this.yaw += this.turn * dt; const hot = this.mood === 'spring', on = hot ? pace * Math.cos(this.dive) : pace; this.speed = damp(this.speed, on, quick, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt;
    const floor = w.floor(this.x, this.z) + L * (H.lies ? 0.08 : 0.1), ahead = w.floor(this.x + Math.sin(this.yaw) * L * 0.5, this.z + Math.cos(this.yaw) * L * 0.5) + L * 0.08; if (this.mood !== 'rest') high = Math.max(high, ahead); this.vy = damp(this.vy, hot ? pace * Math.sin(this.dive) : clamp((high - this.y) * climb, -H.stalk, H.stalk), hot ? 7 : 5, dt); this.y += this.vy * dt; if (this.y < floor) { this.y = damp(this.y, floor, 14, dt); this.vy = Math.max(0, this.vy); }
    this.pitch = damp(this.pitch, this.resting ? 0 : this.mood === 'rear' ? 0.32 + clamp(dy / Math.max(20, flat), -0.6, 0.6) * 0.7 : clamp(Math.atan2(this.vy, Math.max(this.speed, H.cruise)), -0.9, 0.9), 6, dt); this.reach = damp(this.reach, hot || this.mood === 'rear' ? 1 : 0, 10, dt); this.grip = damp(this.grip, event === 'bite' || this.mood === 'feed' ? 1 : 0, 8, dt); this.phase += dt * (1.5 + (this.speed / H.cruise) * 2.2) * Math.pow(30 / L, 0.35); return event;
  }
}

/** Small swimmers in a swarm. They feed where the tide spills over the edge, and dive into the dark when something comes close: there they huddle, as they can stay down longer than most. */
export interface Mite { x: number; y: number; z: number; ox: number; oy: number; oz: number; yaw: number; pitch: number; speed: number; phase: number; length: number; gone: number; seed: number }
export interface Swarm { x: number; y: number; z: number; yaw: number; mood: 'feed' | 'dive' | 'huddle' | 'climb'; timer: number; tight: number; list: Mite[]; goal: { x: number; y: number; z: number }; /** How often it has been hunted down. */ thin: number }
export const DIVE = 46;
export class Swarms {
  readonly list: Swarm[] = []; private rand: () => number;
  constructor(count = 5, each = 26, rand: () => number = Math.random) { this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 0, y: -999, z: 0, yaw: 0, mood: 'feed', timer: 0, tight: 1, thin: 0, goal: { x: 0, y: 0, z: 0 }, list: Array.from({ length: each }, () => ({ x: 0, y: -999, z: 0, ox: 0, oy: 0, oz: 0, yaw: 0, pitch: 0, speed: 0, phase: rand() * 9, length: 1.7 + rand() * 1.1, gone: 0, seed: rand() * 9 })) }); }
  /** Where a swarm likes to be: over the slope, not far above the dead water while the tide falls, and up where the food comes in while it rises. */
  private haunt(s: Swarm, me: { x: number; z: number }, near: number, far: number, w: Water, flow: number): void { for (let k = 0; k < 40; k++) { const z = me.z + (this.rand() < 0.5 ? -1 : 1) * lerp(near, far, this.rand()), x = lip(z) + lerp(40, 330, this.rand()); if (Math.hypot(x, z) > CRATER * 0.92 || (k < 30 && Math.hypot(x - me.x, z - me.z) > far * 1.3)) continue; const f = w.floor(x, z); if (f > w.lid + 60) { if (k < 34) continue; } Object.assign(s.goal, { x, z, y: Math.max(f + 24, w.lid + (flow > 0.2 ? 56 : 30) + this.rand() * 20) }); return; } }
  private scatter(s: Swarm): void { for (const m of s.list) { const a = this.rand() * 6.283, r = Math.sqrt(this.rand()); m.ox = Math.cos(a) * r; m.oz = Math.sin(a) * r; m.oy = (this.rand() - 0.5) * 1.2; m.x = s.x + m.ox * 22; m.y = s.y + m.oy * 14; m.z = s.z + m.oz * 22; m.gone = 0; m.speed = 4; m.yaw = s.yaw; } }
  gather(me: { x: number; z: number }, near: number, far: number, w: Water, flow: number): void { this.list.forEach((s, i) => { this.haunt(s, me, near + (i / this.list.length) * (far - near) * 0.5, lerp(near, far, (i + 1) / this.list.length), w, flow); Object.assign(s, { x: s.goal.x, y: s.goal.y, z: s.goal.z, yaw: this.rand() * 6.283, mood: 'feed', timer: 4, tight: 1, thin: 0 }); this.scatter(s); }); }
  update(dt: number, dangers: { x: number; y: number; z: number; reach: number }[], me: { x: number; z: number }, far: number, w: Water, flow: number): void {
    for (const s of this.list) {
      s.timer -= dt; const live = s.list.filter((m) => m.gone <= 0).length; if (Math.hypot(s.x - me.x, s.z - me.z) > far * 1.35 || live < s.list.length * 0.3) { this.haunt(s, me, far * 0.8, far * 1.15, w, flow); Object.assign(s, { ...s.goal, mood: 'feed', timer: 3, tight: 1, thin: 0 }); this.scatter(s); }
      let scare: (typeof dangers)[number] | null = null; for (const e of dangers) if (e.reach > 0 && Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z) < e.reach + 20 * s.tight) scare = e;
      if (scare && (s.mood === 'feed' || s.mood === 'climb')) { s.mood = 'dive'; const a = Math.atan2(s.x - scare.x, s.z - scare.z) + (this.rand() - 0.5) * 0.9; Object.assign(s.goal, { x: s.x + Math.sin(a) * 60 + 26, z: s.z + Math.cos(a) * 60, y: 0 }); s.timer = 4; }
      if (s.mood === 'dive') { s.goal.y = Math.max(w.floor(s.goal.x, s.goal.z) + 10, w.lid - DIVE); if (Math.hypot(s.goal.x - s.x, s.goal.y - s.y, s.goal.z - s.z) < 12 || s.timer <= 0) { s.mood = 'huddle'; s.timer = 7 + this.rand() * 5; } }
      else if (s.mood === 'huddle') { if (s.timer <= 0) { s.mood = 'climb'; this.haunt(s, me, 20, far * 0.7, w, flow); s.timer = 9; } }
      else if (s.timer <= 0 || (s.mood === 'feed' && s.goal.y < w.lid + 18)) { s.mood = 'feed'; s.timer = 6 + this.rand() * 6; const z = s.z + (this.rand() - 0.5) * 90, x = clamp(s.x + (this.rand() - 0.5) * 80, lip(z) + 25, lip(z) + 380); Object.assign(s.goal, { x, z, y: Math.max(w.floor(x, z) + 16, w.lid + (flow > 0.2 ? 52 : 28) + this.rand() * 16) }); }
      const gx = s.goal.x - s.x, gy = s.goal.y - s.y, gz = s.goal.z - s.z, d = Math.hypot(gx, gy, gz), pace = Math.min(d * 1.5, s.mood === 'dive' ? 47 : s.mood === 'climb' ? 24 : s.mood === 'huddle' ? 6 : 9), k = (pace / Math.max(d, 1)) * dt; s.x += gx * k; s.y += gy * k; s.z += gz * k; if (d > 6) s.yaw += wrapAngle(Math.atan2(gx, gz) - s.yaw) * (1 - Math.exp(-2.5 * dt)); s.tight = damp(s.tight, s.mood === 'huddle' ? 0.42 : s.mood === 'dive' ? 0.8 : 1, 1.2, dt);
      for (const m of s.list) {
        if (m.gone > 0) { m.gone -= dt; if (m.gone <= 0) { m.x = s.x; m.y = s.y; m.z = s.z; } continue; } const t = m.phase * 0.23 + m.seed, r = 23 * s.tight, tx = s.x + (m.ox + 0.25 * Math.sin(t * 1.3)) * r, ty = Math.max(s.y + (m.oy + 0.3 * Math.sin(t * 0.9 + 2)) * r * 0.7, w.floor(m.x, m.z) + 1.5), tz = s.z + (m.oz + 0.25 * Math.cos(t * 1.1)) * r; let vx = (tx - m.x) * 1.8, vy = (ty - m.y) * 1.8, vz = (tz - m.z) * 1.8;
        // Close by, each one gets out of the way for itself.
        for (const e of dangers) { const ex = m.x - e.x, ey = m.y - e.y, ez = m.z - e.z, l = Math.hypot(ex, ey, ez), near = e.reach * 0.3 + 2; if (l < near) { const q = (34 * (1 - l / near)) / Math.max(l, 0.5); vx += ex * q; vy += ey * q; vz += ez * q; } }
        const v = Math.hypot(vx, vy, vz), most = s.mood === 'dive' ? 60 : 30, q = v > most ? most / v : 1; m.x += vx * q * dt; m.y += vy * q * dt; m.z += vz * q * dt; const go = Math.min(v, most); m.speed = damp(m.speed, go, 4, dt); if (go > 2) m.yaw += wrapAngle(Math.atan2(vx, vz) - m.yaw) * (1 - Math.exp(-5 * dt)); m.pitch = damp(m.pitch, clamp(Math.atan2(vy, Math.hypot(vx, vz) + 4), -0.9, 0.9), 4, dt); m.phase += dt * (3 + m.speed * 0.25);
      }
    }
  }
  /** The nearest swarm in the light drifts past somebody who lies quite still. */
  coax(p: { x: number; y: number; z: number }, w: Water, dt: number): void { let best: Swarm | null = null, d = 340; for (const s of this.list) { const k = Math.hypot(s.x - p.x, s.z - p.z); if (k < d && s.mood === 'feed') { d = k; best = s; } } if (!best || d < 45) return; Object.assign(best.goal, { x: p.x + (best.x > p.x ? -25 : 25), z: p.z, y: Math.max(w.lid + 22, p.y + 24) }); best.timer = Math.max(best.timer, 2); const k = Math.min(1, (18 * dt) / Math.max(18, d)); best.x += (best.goal.x - best.x) * k; best.z += (best.goal.z - best.z) * k; }
  /** Every one that is within reach of a mouth is eaten, up to a mouthful. */
  snap(p: { x: number; y: number; z: number }, reach: number, most = 99): Mite[] { const out: Mite[] = []; for (const s of this.list) { if (Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) > reach + 60) continue; for (const m of s.list) if (out.length < most && m.gone <= 0 && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < reach) { m.gone = 30 + this.rand() * 20; out.push(m); s.thin++; } } return out; }
  /** The nearest swarm, counting depth as distance. */
  near(p: { x: number; y: number; z: number }): Swarm | null { let best: Swarm | null = null, d = 1e9; for (const s of this.list) { const k = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (k < d) { d = k; best = s; } } return best; }
}

/** Bits of food that the rising tide carries over the edge and down the slope. */
export interface Mote { x: number; y: number; z: number; r: number; seed: number; live: boolean; high: number }
/** How strongly the tide pulls at a place, in cm/s towards +x: strongest close to the ground just inside the edge. */
export const pull = (x: number, z: number, over: number, flow: number): number => { const s = inside(x, z); return flow * (flow > 0 ? 17 : 9) * smooth(-150, -10, s) * smooth(460, 240, s) * smooth(120, 45, over); };
export class Motes {
  readonly list: Mote[]; private rand: () => number;
  constructor(count = 60, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => ({ x: 0, y: -999, z: 0, r: 0.3 + rand() * 0.35, seed: rand() * 9, live: false, high: 9 })); }
  private spawn(m: Mote, me: { z: number }, wide: number, floor: (x: number, z: number) => number, anywhere: boolean): void { m.z = me.z + (this.rand() - 0.5) * 2 * wide; m.x = lip(m.z) + (anywhere ? lerp(-50, 170, this.rand()) : -55); m.high = 5 + this.rand() ** 1.4 * 42; m.y = floor(m.x, m.z) + m.high; m.live = true; }
  gather(me: { z: number }, wide: number, floor: (x: number, z: number) => number, flow: number): void { for (const m of this.list) { m.live = false; if (flow > 0.1) this.spawn(m, me, wide, floor, true); } }
  update(dt: number, me: { z: number }, wide: number, flow: number, w: Water): void { for (const m of this.list) { if (!m.live) { if (flow > 0.12 && this.rand() < dt * flow * 0.9) this.spawn(m, me, wide, w.floor, false); continue; } const f = w.floor(m.x, m.z), v = pull(m.x, m.z, m.y - f, flow); m.seed += dt; m.x += (v * 0.85 + 1.2 * Math.sin(m.seed * 1.7)) * dt; m.z += 2.4 * Math.sin(m.seed * 0.9 + m.high) * dt; m.high = Math.max(2.5, m.high - 0.35 * dt); m.y = damp(m.y, f + m.high + 1.6 * Math.sin(m.seed * 1.3), 2.2, dt); if (m.y < w.lid - 12 || inside(m.x, m.z) > 380 || Math.abs(m.z - me.z) > wide * 1.3) m.live = false; } }
  snap(p: { x: number; y: number; z: number }, reach: number): number { let n = 0; for (const m of this.list) if (m.live && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < reach) { m.live = false; m.y = -999; n++; } return n; }
}

/** Single small swimmers that rest just under the haze while the tide draws back, and are a safe first dip for a beginner. */
export class Strays {
  readonly list: Mite[]; private rand: () => number;
  constructor(count = 7, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => ({ x: 0, y: -999, z: 0, ox: 0, oy: 0, oz: 0, yaw: 0, pitch: 0, speed: 1, phase: rand() * 9, length: 2 + rand(), gone: 1, seed: rand() * 9 })); }
  update(dt: number, me: { x: number; z: number }, wide: number, flow: number, w: Water): void {
    for (const m of this.list) {
      if (m.gone > 0) { m.gone -= dt; if (m.gone > 0) continue; if (flow > 0.15) { m.gone = 2; continue; } for (let i = 0; i < 20; i++) { const a = this.rand() * 6.283, r = lerp(wide * 0.5, wide, this.rand()); m.x = me.x + Math.sin(a) * r; m.z = me.z + Math.cos(a) * r; m.oy = -5 - this.rand() * 7; if (w.floor(m.x, m.z) < w.lid - 16 && inside(m.x, m.z) < 420) { m.y = w.lid + m.oy - 20; break; } m.gone = 1; } if (m.y < -900) m.gone = 1; continue; }
      if (Math.hypot(m.x - me.x, m.z - me.z) > wide * 1.5 || w.floor(m.x, m.z) > w.lid - 8) { m.gone = 1.5; m.y = -999; continue; } m.phase += dt * 5; m.yaw += Math.sin(m.phase * 0.21 + m.seed) * 0.8 * dt; m.x += Math.sin(m.yaw) * 2.2 * dt; m.z += Math.cos(m.yaw) * 2.2 * dt; m.y = damp(m.y, w.lid + m.oy + Math.sin(m.phase * 0.17) * 1.5, 1.2, dt); m.pitch = 0.1;
    }
  }
  snap(p: { x: number; y: number; z: number }, reach: number): number { let n = 0; for (const m of this.list) if (m.gone <= 0 && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < reach) { m.gone = 6 + this.rand() * 5; m.y = -999; n++; } return n; }
}
/** How much of the current reaches a place: little of it in the lee of a rock. */
export function lee(blocks: Iterable<Block>, p: { x: number; y: number; z: number }, flow: number): number { let k = 1; const way = Math.sign(flow) || 1; for (const o of blocks) { const dx = (p.x - o.x) * way, R = Math.max(o.a, o.b); if (dx < -R * 0.4 || dx > R * 4 + 6 || p.y > o.y + o.h + 3) continue; const off = Math.abs(p.z - o.z); if (off < R * 1.25) k = Math.min(k, 0.12 + 0.88 * Math.max(smooth(R * 2, R * 4 + 6, dx), smooth(R * 0.7, R * 1.25, off))); } return k; }

/** The tooth basket: it opens, and snaps shut a moment later. */
export class Snap {
  /** 0 shut, 1 wide open. */ open = 0; t = -1; rest = 0;
  begin(): boolean { if (this.t >= 0 || this.rest > 0) return false; this.t = 0; return true; }
  /** Food is between the teeth: they need not wait. */
  ready(): void { if (this.t > 0.09) this.t = 9; }
  /** Returns true at the moment it closes. */
  update(dt: number, size: number): boolean { const long = lerp(0.26, 0.4, size); this.rest = Math.max(0, this.rest - dt); if (this.t < 0) { this.open = damp(this.open, 0, 18, dt); return false; } this.t += dt; this.open = damp(this.open, 1, 20, dt); if (this.t < long) return false; this.t = -1; this.rest = lerp(0.22, 0.4, size); return true; }
}

/** Larger animals that swim alone over the slope. */
export interface Loner { id: string; /** Which one of its kind. */ slot: number; x: number; y: number; z: number; yaw: number; pitch: number; bank: number; speed: number; vy: number; phase: number; length: number; mood: 'cruise' | 'flee' | 'torn' | 'below'; timer: number; gone: number; /** In somebody's grip, who says where it is. */ held: boolean; goal: { x: number; y: number; z: number }; act: number; /** Its way down is cut off, and it does not know where to go. */ cut?: boolean }
/** How each kind gets about. `flees` is the way it goes when it is afraid: down into the dark, or up and away. `below` is how well it sees what comes from under it. */
export interface Kind { id: string; count: number; length: [number, number]; pace: number; dash: number; flees: 'down' | 'up'; below: number; /** Heights above the dead water. */ high: [number, number]; /** Eats from the swarms. */ hunts?: boolean }
export const LONERS: Kind[] = [
  { id: 'decoracaris', count: 7, length: [13, 18], pace: 12, dash: 62, flees: 'up', below: 0.24, high: [62, 130] },
  { id: 'iosuperstes', count: 12, length: [5, 7], pace: 9, dash: 50, flees: 'up', below: 0.5, high: [30, 120] },
  { id: 'winneshiekia', count: 9, length: [6, 8.5], pace: 7, dash: 36, flees: 'up', below: 0.4, high: [24, 90] },
  { id: 'iowagnathus', count: 5, length: [22, 38], pace: 26, dash: 74, flees: 'down', below: 1, high: [26, 90], hunts: true },
];
export class Loners {
  readonly list: Loner[] = []; private rand: () => number; private kinds: Kind[];
  constructor(kinds = LONERS, share = 1, rand: () => number = Math.random) { this.rand = rand; this.kinds = kinds; for (const k of kinds) for (let i = 0; i < Math.max(2, Math.round(k.count * share)); i++) this.list.push({ id: k.id, slot: i, x: 0, y: -999, z: 0, yaw: 0, pitch: 0, bank: 0, speed: 0, vy: 0, phase: rand() * 9, length: lerp(...k.length, rand()), mood: 'cruise', timer: 0, gone: 0, held: false, goal: { x: 0, y: 0, z: 0 }, act: 0 }); }
  kind(t: Loner): Kind { return this.kinds.find((k) => k.id === t.id)!; }
  private haunt(t: Loner, me: { x: number; z: number }, near: number, far: number, w: Water): void { const k = this.kind(t); for (let i = 0; i < 24; i++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, s = inside(x, z), f = w.floor(x, z); if (Math.hypot(x, z) > CRATER * 0.92 || ((s < -120 || s > 470) && i < 20)) continue; Object.assign(t.goal, { x, z, y: Math.max(f + 14 + t.length * 0.5, w.lid + lerp(...k.high, this.rand())) }); return; } }
  private put(t: Loner, me: { x: number; z: number }, near: number, far: number, w: Water): void { this.haunt(t, me, near, far, w); Object.assign(t, { x: t.goal.x, y: t.goal.y, z: t.goal.z, yaw: this.rand() * 6.283, mood: 'cruise', gone: 0, held: false, speed: 5, vy: 0, bank: 0, timer: 0 }); this.haunt(t, me, 0, far, w); }
  gather(me: { x: number; z: number }, near: number, far: number, w: Water): void { for (const t of this.list) this.put(t, me, near + t.length, far, w); }
  /** Bitten, but not yet eaten: it goes down in a spin. */
  tear(t: Loner): void { t.mood = 'torn'; t.timer = 11; }
  take(t: Loner): void { t.gone = 14 + this.rand() * 8; t.held = false; t.y = -999; }
  startle(t: Loner, from: { x: number; z: number }, w: Water): void { if (t.mood === 'torn') return; const below = 'y' in from && (from as { y: number }).y < t.y - 9, down = this.kind(t).flees === 'down' && !below, a = Math.atan2(t.x - from.x, t.z - from.z) + (this.rand() - 0.5) * 0.8, r = down ? 90 : 150; t.mood = 'flee'; t.cut = below && this.kind(t).flees === 'down'; t.timer = down ? 5 : 2.6; const x = t.x + Math.sin(a) * r + (down ? 50 : 0), z = t.z + Math.cos(a) * r; Object.assign(t.goal, { x, z, y: down ? Math.max(w.floor(x, z) + 12, w.lid - 55) : Math.min(t.y + 40, w.lid + this.kind(t).high[1] + 25, TOP - 20) }); }
  *all(): Generator<Loner> { for (const t of this.list) if (t.gone <= 0) yield t; }
  update(dt: number, dangers: { x: number; y: number; z: number; reach: number; at?: unknown }[], me: { x: number; z: number }, far: number, w: Water, swarms: Swarms): void {
    for (const t of this.list) {
      const k = this.kind(t); if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me, far * 0.8, far * 1.1, w); continue; } if (t.held) { t.phase += dt * 12; continue; } if (Math.hypot(t.x - me.x, t.z - me.z) > far * 1.35) this.put(t, me, far * 0.85, far * 1.15, w); t.timer -= dt; const L = t.length;
      if (t.mood === 'cruise' || t.mood === 'below') for (const e of dangers) { if (e.at === t || e.reach <= 0) continue; const flat = Math.hypot(e.x - t.x, e.z - t.z), d = Math.hypot(flat, e.y - t.y), under = smooth(0.25, 0.9, (t.y - e.y) / Math.max(1, flat)); if (d < e.reach * lerp(1, k.below, under) + L * 0.5) { this.startle(t, e, w); break; } }
      let pace = k.pace, rate = 1.2; if (t.mood === 'torn') { pace = 9; rate = 2.4; t.goal.x = t.x + Math.sin(t.yaw + 1.2) * 20; t.goal.z = t.z + Math.cos(t.yaw + 1.2) * 20; t.goal.y = Math.max(w.floor(t.x, t.z) + L * 0.2, t.y - 40); if (t.timer <= 0) { t.mood = 'flee'; t.timer = 2; t.goal.y = w.lid + 80; } }
      else if (t.mood === 'flee') { pace = k.dash * Math.sqrt(L / k.length[1]) * (t.cut ? 0.5 : 1); rate = 4; if (t.timer <= 0) { if (k.flees === 'down' && !t.cut) { t.mood = 'below'; t.timer = 4 + this.rand() * 4; } else { t.mood = 'cruise'; this.haunt(t, me, 0, far, w); } } }
      else if (t.mood === 'below') { pace = k.pace * 0.3; if (t.timer <= 0) { t.mood = 'cruise'; this.haunt(t, me, 0, far, w); } }
      else { const s = k.hunts && (t.phase * 0.05 + t.slot) % 3 < 1 ? swarms.near(t) : null; if (s && s.mood === 'feed' && s.y > w.lid) { Object.assign(t.goal, { x: s.x, y: s.y, z: s.z }); t.act = damp(t.act, Math.hypot(s.x - t.x, s.y - t.y, s.z - t.z) < 40 ? 0.5 + 0.5 * Math.sin(t.phase * 1.5) : 0, 8, dt); if (swarms.snap({ x: t.x + Math.sin(t.yaw) * L * 0.45, y: t.y, z: t.z + Math.cos(t.yaw) * L * 0.45 }, L * 0.09 + 1, 1).length) t.phase += 20; } else t.act = damp(t.act, 0, 6, dt); if (Math.hypot(t.goal.x - t.x, t.goal.z - t.z) < L + 12) this.haunt(t, me, 0, far, w); if (t.goal.y < w.lid + 15) t.goal.y = w.lid + lerp(...k.high, this.rand()); }
      const gx = t.goal.x - t.x, gy = t.goal.y - t.y, gz = t.goal.z - t.z, off = clamp(wrapAngle(Math.atan2(gx, gz) - t.yaw) * 2.2, -rate, rate); t.bank = damp(t.bank, off, 5, dt); t.yaw += t.bank * dt; t.speed = damp(t.speed, pace * (0.45 + 0.55 * Math.max(0, Math.cos(off))), t.mood === 'flee' ? 6 : 1.6, dt); t.vy = damp(t.vy, clamp(gy * 0.9, -pace * 0.9, pace * 0.9), 3, dt); t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; t.y += t.vy * dt; const f = w.floor(t.x, t.z) + L * 0.16; if (t.y < f) { t.y = damp(t.y, f, 10, dt); t.vy = Math.max(0, t.vy); }
      t.pitch = damp(t.pitch, clamp(Math.atan2(t.vy, t.speed + 4), -0.8, 0.8), 4, dt); t.phase += dt * (3 + (t.speed / k.pace) * 2.6);
    }
  }
}
