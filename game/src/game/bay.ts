import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { locked, mode } from './mode.ts';

/**
 * The bay at Qujing as rules, with nothing drawn: where the corals stand and who fits between them, how the big fish hunt, and how two
 * Entelognathus settle who owns a thicket. Lengths are cm, times seconds. That corals and shells grew here is known. How thickly the corals
 * stood, and every number below that is not a body length, is our guess.
 */
export const BAY = 1300;
export const ENTELOGNATHUS_STAGES: Stage[] = [{ name: 'Small', length: 5, food: 26 }, { name: 'Half grown', length: 12, food: 30 }, { name: 'Full grown', length: 20, food: 4 }, { name: 'Owner of a thicket', length: 21, food: 0 }];

/** How wide the ways through a thicket are. A fish is about a fifth as wide as it is long, so size alone decides who gets in. */
export type Ways = 'tight' | 'middling' | 'wide';
export const GAP: Record<Ways, number> = { tight: 2, middling: 3.6, wide: 7.6 };
const COLONY: Record<Ways, { r: number; high: [number, number]; thicket: [number, number] }> = { tight: { r: 4.6, high: [9, 15], thicket: [32, 50] }, middling: { r: 7, high: [17, 25], thicket: [55, 90] }, wide: { r: 10.5, high: [27, 40], thicket: [85, 125] } };
export const fits = (length: number, ways: Ways): boolean => length * 0.2 < GAP[ways];
/** The thickets where a fish of this length is at home: the tightest that it still fits into. */
export const homeFor = (length: number): Ways => (fits(length, 'tight') ? 'tight' : fits(length, 'middling') ? 'middling' : 'wide');

export type Form = 'bush' | 'fence' | 'dome';
export interface Colony { x: number; z: number; r: number; h: number; form: Form; yaw: number; tone: number; thicket: number }
export interface Thicket { x: number; z: number; r: number; top: number; ways: Ways }
export interface Bay { thickets: Thicket[]; colonies: Colony[] }

/** The middle line of the deeper channel, and how far down a place in it lies, 0 to 1. */
export const channel = (z: number): number => 390 + 95 * Math.sin(z / 270) + 45 * Math.sin(z / 118 + 1.4);
export const deep = (x: number, z: number): number => smooth(215, 70, Math.abs(x - channel(z)));
/** Soft mud with low, limy ledges, and the channel. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, ledge = fbm(X / 170, Z / 170, 2, 7);
  return (fbm(X / 520, Z / 520, 2, 3) - 0.5) * 34 + (fbm(X / 84, Z / 84, 2, 13) - 0.5) * 6 + (fbm(X / 15, Z / 15, 2, 23) - 0.5) * 1.5 + (fbm(X / 3.6, Z / 3.6, 2, 33) - 0.5) * 0.4 + 3.4 * smooth(0.5, 0.518, ledge) + 3 * smooth(0.6, 0.616, ledge) - 88 * deep(x, z);
}

/** Lays out the corals. Within a thicket they stand in a loose honeycomb that never closes, so no way through it is a dead end. */
export function layOut(seed = 425): Bay {
  const rand = rng(seed), thickets: Thicket[] = [], colonies: Colony[] = [], free = (x: number, z: number, r: number, gap: number) => deep(x, z) < 0.04 && deep(x + r, z) < 0.3 && Math.hypot(x, z) + r < BAY - 60 && thickets.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + gap);
  const add = (x: number, z: number, ways: Ways, r: number) => {
    const C = COLONY[ways], step = C.r * 2 + GAP[ways], turn = rand() * 6.283, c = Math.cos(turn), s = Math.sin(turn), n = Math.ceil(r / step) + 1, id = thickets.length; let top = 0, reach = 0;
    for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
      const u = (i + k / 2) * step, v = k * step * 0.866, x0 = u * c - v * s, z0 = u * s + v * c, d = Math.hypot(x0, z0), a = Math.atan2(z0, x0); if (d > r * (0.86 + 0.14 * Math.sin(a * 3 + turn) + 0.08 * Math.sin(a * 5))) continue;
      const cr = C.r * lerp(0.84, 1, rand()), slack = C.r - cr, q = rand() * 6.283, edge = d / r, h = lerp(...C.high, rand()) * lerp(1, 0.72, smooth(0.6, 1, edge)), f = rand(), dome = edge > 0.72 && f < 0.3;
      colonies.push({ x: x + x0 + Math.cos(q) * slack, z: z + z0 + Math.sin(q) * slack, r: cr, h: dome ? Math.min(h, cr * 1.15) : h, form: dome ? 'dome' : f < 0.72 ? 'bush' : 'fence', yaw: rand() * 6.283, tone: rand(), thicket: id }); if (d + cr > reach) reach = d + cr; top = Math.max(top, h);
    }
    thickets.push({ x, z, r: reach, top, ways });
  };
  // The first few stand where a new life begins, one of each kind within a short swim.
  add(8, 74, 'tight', 44); add(-128, 20, 'middling', 66); add(118, -52, 'tight', 38); add(-40, -178, 'middling', 78); add(-235, 215, 'wide', 104); add(70, 235, 'tight', 48); add(-330, -110, 'wide', 98); add(-60, 335, 'tight', 34);
  const kinds: Ways[] = ['tight', 'middling', 'wide', 'middling', 'tight', 'wide'];
  for (let k = 0, i = 0; k < 3000 && thickets.length < 34; k++) { const ways = kinds[i % 6], r = lerp(...COLONY[ways].thicket, rand()), a = rand() * 6.283, d = Math.sqrt(rand()) * BAY, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, r, 70)) { add(x, z, ways, r); i++; } }
  // Single colonies on the open mud: something to swim round, but no shelter.
  for (let k = 0, i = 0; k < 4000 && i < 170; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * BAY, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 2.5 + rand() ** 2 * 8; if (Math.hypot(x, z) < 16 || !free(x, z, r, 16)) continue; colonies.push({ x, z, r, h: r * lerp(0.8, 1.7, rand()), form: rand() < 0.5 ? 'dome' : rand() < 0.6 ? 'bush' : 'fence', yaw: rand() * 6.283, tone: rand(), thicket: -1 }); i++; }
  return { thickets, colonies };
}
/** How far inside a thicket a place is, in cm, or 0 if it is out in the open or above the corals. `floor` is the height of the mud there. */
export function cover(bay: Bay, p: { x: number; y: number; z: number }, floor: number): number { let best = 0; for (const t of bay.thickets) { const d = t.r - Math.hypot(p.x - t.x, p.z - t.z); if (d > best && p.y - floor < t.top * 0.92) best = d; } return best; }
export const nearest = (bay: Bay, p: { x: number; z: number }, ok: (t: Thicket) => boolean = () => true): Thicket | null => { let best: Thicket | null = null, d = Infinity; for (const t of bay.thickets) { const k = Math.hypot(t.x - p.x, t.z - p.z) - t.r; if (k < d && ok(t)) { d = k; best = t; } } return best; };

/** Small animals under a mound in the mud. `many` is how many of them lie in it, `stir` how far it has been dug up, 0 to 1. */
export interface Nest { x: number; z: number; many: number; stir: number; /** Seconds until another one turns up instead of an empty one. */ wait: number }
/** One that has been dug out: it bolts, zigzags, and is back in the mud within seconds. */
export interface Bolter { x: number; y: number; z: number; yaw: number; left: number; age: number; seed: number }
/** Few lie close to the corals, and many far out, where the way back is long. */
export const RICH = 60, HOLD = 4.8, BOLT = 40, DIG = 0.75, MOUND = 5;
/**
 * What a fish that digs lives on. Digging alone feeds nobody: it only drives them out, all at once and away from the digger, and then it takes
 * quick turns to catch more than one. That small animals hid in this mud is likely; the mounds and how they bolt are our guess.
 */
export class Nests {
  readonly list: Nest[] = []; readonly loose: Bolter[] = []; private rand: () => number; private bay: Bay;
  constructor(bay: Bay, count = 9, rand: () => number = Math.random) { this.bay = bay; this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 0, z: 0, many: 0, stir: 0, wait: 0 }); }
  /** How far it is from here to the nearest corals. */
  static far(bay: Bay, p: { x: number; z: number }): number { const t = nearest(bay, p); return t ? Math.hypot(t.x - p.x, t.z - p.z) - t.r : 999; }
  private settle(n: Nest, me: { x: number; z: number }, near: number, far: number, home: boolean): void {
    for (let k = 0; k < 60; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())), x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r, d = Nests.far(this.bay, { x, z }); if (Math.hypot(x, z) > BAY * 0.95 || d < 12 || deep(x, z) > 0.5 || this.list.some((o) => o !== n && o.many && Math.hypot(o.x - x, o.z - z) < 34) || (k < 40 && home !== d < RICH) || this.bay.colonies.some((c) => Math.abs(c.x - x) < c.r + 6 && Math.abs(c.z - z) < c.r + 6)) continue; Object.assign(n, { x, z, many: d < RICH ? 2 : 5, stir: 0, wait: 0 }); return; }
    n.many = 0; n.wait = 2;
  }
  gather(me: { x: number; z: number }, far: number): void { this.loose.length = 0; for (const n of this.list) n.many = 0; this.list.forEach((n, i) => this.settle(n, me, 24, far * 0.8, i % 3 === 0)); }
  /** Digs at this spot. Returns the nest that has just been broken open. */
  dig(dt: number, at: { x: number; z: number }, yaw: number, floor: number): Nest | null {
    const n = this.list.find((o) => o.many > 0 && Math.hypot(o.x - at.x, o.z - at.z) < MOUND + 2); if (!n) return null; n.stir += dt / DIG; if (n.stir < 1) return null;
    for (let i = 0; i < n.many; i++) this.loose.push({ x: n.x, y: floor + 1, z: n.z, yaw: yaw + (n.many > 1 ? i / (n.many - 1) - 0.5 : 0) * 3.4 + (this.rand() - 0.5) * 0.4, left: HOLD * (0.8 + this.rand() * 0.4), age: 0, seed: this.rand() * 9 });
    const was = { ...n }; n.many = 0; n.stir = 0; n.wait = 14 + this.rand() * 10; return was;
  }
  /** Takes the one closest to the mouth, if any is within reach. */
  snap(m: { x: number; y: number; z: number }, reach: number): boolean { let best = -1, d = reach; this.loose.forEach((b, i) => { if (b.age < 0.3) return; const k = Math.hypot(b.x - m.x, (b.y - m.y) * 0.6, b.z - m.z); if (k < d) { d = k; best = i; } }); if (best < 0) return false; this.loose.splice(best, 1); return true; }
  update(dt: number, me: { x: number; z: number }, far: number, floor: (x: number, z: number) => number, seen: (n: Nest) => boolean = () => false): void {
    for (const [i, n] of this.list.entries()) { if (n.many <= 0) { if ((n.wait -= dt) <= 0) this.settle(n, me, far * 0.4, far * 0.85, i % 3 === 0); continue; } n.stir = Math.max(0, n.stir - dt * 0.15); if (Math.hypot(n.x - me.x, n.z - me.z) > far * 1.25 && !seen(n)) this.settle(n, me, far * 0.75, far * 1.1, i % 3 === 0); }
    for (const b of this.loose) { b.left -= dt; b.age += dt; const pace = BOLT * smooth(0, 0.6, b.left) * smooth(0, 0.12, b.age), turn = b.yaw + 0.7 * Math.sin(b.left * 5 + b.seed); b.x += Math.sin(turn) * pace * dt; b.z += Math.cos(turn) * pace * dt; const f = floor(b.x, b.z); b.y = f + lerp(1, 2.6 + 1.2 * Math.sin(b.age * 3 + b.seed), smooth(0, 0.3, b.age)) * smooth(0, 0.5, b.left); }
    for (let i = this.loose.length - 1; i >= 0; i--) if (this.loose[i].left <= 0) this.loose.splice(i, 1);
  }
}

/** What a big fish knows of the one that it is after. */
export interface Target { x: number; y: number; z: number; length: number; /** How far inside a thicket it is. */ cover: number; /** It lies in the mud, not between corals. */ buried?: boolean }
/** How a big fish is built. Speeds are cm/s. `reach` is how far its snout gets in between the corals. */
export interface Build { length: number; cruise: number; stalk: number; charge: number; sight: number; reach: number; wind: number; tries: number; high: [number, number]; lurks: [number, number] }
export const MEGAMASTAX: Build = { length: 105, cruise: 40, stalk: 56, charge: 172, sight: 380, reach: 13, wind: 0.85, tries: 2, high: [20, 46], lurks: [6, 10] };
export const GUIYU: Build = { length: 35, cruise: 17, stalk: 29, charge: 90, sight: 145, reach: 5, wind: 0.75, tries: 2, high: [9, 24], lurks: [4, 7] };
export type Mood = 'cruise' | 'stalk' | 'windup' | 'charge' | 'turn' | 'dazed' | 'lurk' | 'feed' | 'flee';
/** Bitten, dodged, run into the corals, a thrust of the snout that found nothing, or gave the whole thing up. */
export type Event = 'bite' | 'miss' | 'crash' | 'poke' | 'quit' | null;

/**
 * The mind of a big fish. It swims its rounds until it is told of a target, comes closer, gathers itself with its mouth open, and rushes: fast, but
 * hardly able to turn. If the target slips in between the corals it waits outside, thrusts its snout in, and after a while gives up.
 */
export class Prowler {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; speed = 0; turn = 0; jaw = 0; phase = 0; mood: Mood = 'cruise'; timer = 0; tries = 0; /** Where it is heading on its rounds. */ goal = { x: 0, z: 0 }; private aim = 0; private ran = 0; private thrust = 0; private far = 0; /** How fast it rises, and how it shifts sideways while it holds itself before the corals. */ private climb = 0; private vx = 0; private vz = 0; /** Whether it has reached its post there, and which way round it went. */ private posted = false; private round = 1;
  readonly how: Build; private rand: () => number;
  constructor(how: Build, rand: () => number = Math.random) { this.how = how; this.rand = rand; }
  place(x: number, z: number, floor: number): void { this.x = x; this.z = z; this.y = floor + lerp(...this.how.high, 0.6); this.yaw = this.rand() * 6.283; this.speed = this.how.cruise; this.turn = this.climb = this.vx = this.vz = 0; this.calm(); this.goal = { x, z }; }
  calm(): void { this.mood = 'cruise'; this.timer = 0; this.tries = 0; this.far = 0; }
  /** Eats for a while, and takes no notice of anything else. */
  feed(seconds: number): void { this.mood = 'feed'; this.timer = seconds; }
  /** Something bigger is close: it bolts away from there. */
  flee(from: { x: number; z: number }, seconds = 1.4): void { this.mood = 'flee'; this.timer = seconds; this.aim = Math.atan2(this.x - from.x, this.z - from.z) + (this.rand() - 0.5) * 0.7; }
  get after(): boolean { return this.mood === 'stalk' || this.mood === 'windup' || this.mood === 'charge' || this.mood === 'turn' || this.mood === 'dazed' || this.mood === 'lurk'; }
  /** The end of its snout. */
  get mouth(): { x: number; y: number; z: number } { const c = Math.cos(this.pitch), L = this.how.length * 0.46; return { x: this.x + Math.sin(this.yaw) * c * L, y: this.y + Math.sin(this.pitch) * L, z: this.z + Math.cos(this.yaw) * c * L }; }
  /** How close it is to biting, 0 to 1. */
  get level(): number { return this.mood === 'charge' ? 1 : this.mood === 'windup' ? 0.85 : this.mood === 'stalk' ? 0.6 : this.mood === 'lurk' ? 0.5 : this.mood === 'turn' || this.mood === 'dazed' ? 0.55 : 0; }

  /** `sight` is the share of its usual sight that is left, as in a cloud of mud. */
  update(dt: number, target: Target | null, bay: Bay, floor: (x: number, z: number) => number, sight = 1): Event {
    const H = this.how, L = H.length; this.timer -= dt; let want = this.yaw, pace = H.cruise, rate = 0.5, jaw = 0, event: Event = null, sx = 0, sz = 0, firm = 4;
    if (!target && this.after) { this.calm(); event = 'quit'; }
    const t = target, m = this.mouth, dx = t ? t.x - this.x : 0, dz = t ? t.z - this.z : 0, d = t ? Math.hypot(dx, dz) : 1e9, way = Math.atan2(dx, dz), near = t ? Math.hypot(t.x - m.x, (t.y - m.y) * 0.8, t.z - m.z) : 1e9, sheltered = !!t && t.cover > 0;
    if (t && this.mood === 'cruise' && d < H.sight * sight) { this.mood = 'stalk'; this.tries = 0; this.far = 0; }
    switch (this.mood) {
      case 'cruise': { if (Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < L * 1.2) { /* its next way lies ahead, so that it swings wide and never wheels round; only at the edge of the bay does it turn back */ const a = this.yaw + (this.rand() - 0.5) * 2.4, r = L * (3 + this.rand() * 4); this.goal = { x: this.x + Math.sin(a) * r, z: this.z + Math.cos(a) * r }; if (Math.hypot(this.goal.x, this.goal.z) > BAY * 0.9) this.goal = { x: this.goal.x * 0.45, z: this.goal.z * 0.45 }; } want = Math.atan2(this.goal.x - this.x, this.goal.z - this.z); break; }
      case 'stalk': {
        want = way; pace = H.stalk; rate = 1.5; jaw = 0.12; if (d > H.sight * 1.3 * sight) this.far += dt; else this.far = 0; if (this.far > 2.5) { this.calm(); event = 'quit'; break; }
        if (sheltered && d < L * 0.6 + t!.cover + 6) { this.mood = 'lurk'; this.timer = lerp(...H.lurks, this.rand()); this.thrust = 1.2; this.posted = false; break; }
        if (!sheltered && d < L * 1.25 + 40 && Math.abs(wrapAngle(way - this.yaw)) < 0.4) { this.mood = 'windup'; this.timer = H.wind * mode.warn; } break;
      }
      case 'windup': want = way; pace = H.cruise * 0.25; rate = 2.2; jaw = 0.55; if (this.timer <= 0) { this.mood = 'charge'; this.aim = way; this.ran = 0; } break;
      case 'charge': {
        want = this.aim = this.aim + clamp(wrapAngle(way - this.aim), -0.55 * dt, 0.55 * dt); pace = H.charge; rate = 9; jaw = 1; this.ran += this.speed * dt; if (near < L * 0.06 + 2.5 + t!.length * 0.32 && t!.cover < H.reach) { event = 'bite'; this.mood = 'turn'; this.timer = 1; break; }
        const c = bay.thickets.find((o) => o.r - Math.hypot(m.x - o.x, m.z - o.z) > H.reach && m.y - floor(m.x, m.z) < o.top); if (c) { event = 'crash'; this.mood = 'dazed'; this.timer = 1.9; break; }
        if (this.ran > L * 0.8 + d * 0.4 + 60 || (this.ran > L * 0.5 && Math.abs(wrapAngle(way - this.yaw)) > 1.5)) { event = 'miss'; this.mood = 'turn'; this.timer = 1.5; this.tries++; } break;
      }
      case 'dazed': pace = 0; rate = 0.2; jaw = 0.25; if (this.timer <= 0) { this.tries++; this.mood = 'turn'; this.timer = 0.6; } break;
      case 'turn': want = way; pace = H.cruise * 0.8; rate = 1.7; if (this.timer <= 0) { if (this.tries >= H.tries) { this.calm(); event = 'quit'; } else this.mood = 'stalk'; } break;
      case 'lurk': {
        if (!sheltered) { this.mood = 'windup'; this.timer = H.wind * mode.warn; break; } if (this.timer <= 0) { this.calm(); event = 'quit'; break; }
        // It holds itself just outside, at the spot nearest to what it is after, and thrusts now and then.
        if (t!.buried) { // it has lost it, and swims slowly round and round the spot
          const a = Math.atan2(this.x - t!.x, this.z - t!.z) + 0.5, gx = t!.x + Math.sin(a) * L * 0.5, gz = t!.z + Math.cos(a) * L * 0.5; want = Math.atan2(gx - this.x, gz - this.z); pace = H.cruise * 0.6; rate = 1.6; jaw = 0.1; break;
        }
        const o = nearest(bay, t!)!, a = Math.atan2(t!.x - o.x, t!.z - o.z), poke = this.thrust < 0.34, here = Math.atan2(this.x - o.x, this.z - o.z); let turn = wrapAngle(a - here); if (Math.abs(turn) < 2.6) this.round = Math.sign(turn) || 1; else turn = Math.abs(turn) * this.round; this.thrust -= dt;
        // Far from its post it swims there, round the corals and not through them. Once there it shifts by its fins alone, and a thrust swells and fades.
        const to = here + clamp(turn, -0.6, 0.6), out = o.r + L * 0.5 + 4 - (poke ? H.reach + 8 : 0), gx = o.x + Math.sin(to) * out - this.x, gz = o.z + Math.cos(to) * out - this.z, off = Math.hypot(gx, gz); if (off > L * 1.1 || Math.abs(turn) > 0.9) this.posted = false; else if (off < L * 0.7) this.posted = true;
        const most = (poke ? H.charge : H.stalk * 0.6) / Math.max(1e-3, off), k = Math.min(poke ? 11 : 1.6, most); sx = gx * k; sz = gz * k; firm = poke ? 24 : 5; want = this.posted ? a + Math.PI : Math.atan2(gx, gz); pace = this.posted ? 0 : H.stalk * 0.7; if (!this.posted && !poke) { sx *= 0.4; sz *= 0.4; } rate = 1.8; jaw = this.thrust < 0.5 ? 0.9 : 0.2;
        if (this.thrust <= 0) { this.thrust = 1.8 + this.rand() * 1.2; event = near < t!.length * 0.35 + 5 && t!.cover < H.reach ? 'bite' : 'poke'; } break;
      }
      case 'flee': want = this.aim; pace = H.charge * 0.78; rate = 3.4; if (this.timer <= 0) this.calm(); break;
      case 'feed': pace = H.cruise * 0.22; want = this.yaw + 0.5; rate = 0.4; jaw = 0.35 + 0.35 * Math.sin(this.phase * 2.2); if (this.timer <= 0) this.calm(); break;
    }
    const bend = clamp(wrapAngle(want - this.yaw) * 2.4, -rate, rate); this.turn = damp(this.turn, bend, 5, dt); this.yaw += this.turn * dt; this.speed = damp(this.speed, pace, this.mood === 'charge' ? 4.2 : this.mood === 'dazed' ? 15 /* the corals stop it within a tenth of its length */ : 1.8, dt); this.vx = damp(this.vx, sx, firm, dt); this.vz = damp(this.vz, sz, firm, dt); this.x += (Math.sin(this.yaw) * this.speed + this.vx) * dt; this.z += (Math.cos(this.yaw) * this.speed + this.vz) * dt;
    // It passes over the corals, and comes down to its prey only in the open.
    const ground = Math.max(floor(this.x, this.z), floor(m.x, m.z)); let high = ground + lerp(...H.high, 0.5 + 0.5 * Math.sin(this.phase * 0.07)); if (t && this.after) high = Math.max(ground + L * 0.13, t.y + (this.mood === 'stalk' ? L * 0.12 : 0)); if (this.mood === 'feed') high = ground + H.high[0]; if (this.mood === 'lurk' && t?.buried) high = ground + L * 0.2;
    if (this.mood !== 'lurk' && this.mood !== 'dazed' && this.mood !== 'charge') for (const o of bay.thickets) { const e = Math.hypot(o.x - this.x, o.z - this.z) - o.r; if (e < L * 0.75) high = Math.max(high, lerp(floor(o.x, o.z) + o.top + L * 0.16, ground, smooth(L * 0.3, L * 0.75, e))); }
    const old = this.y, hot = this.mood === 'charge'; this.climb = damp(this.climb, (high - old) * (hot ? 6 : 1.7), hot ? 16 : 6, dt); this.y = Math.max(ground + L * 0.09, old + this.climb * dt); this.climb = Math.max(this.climb, Math.min(0, (this.y - old) / Math.max(dt, 1e-3))); this.pitch = damp(this.pitch, clamp(Math.atan2(this.climb, Math.max(this.speed, H.cruise * 0.6)), -0.5, 0.5), 4, dt); this.jaw = damp(this.jaw, jaw, 9, dt); this.phase += dt * (1.6 + (this.speed / H.cruise) * 2.6) * Math.pow(35 / L, 0.4); return event;
  }
}

/** 'feint': it rears up twice before it lunges. 'double': if the first lunge misses, a second one follows at once. */
export type Habit = 'plain' | 'feint' | 'double';
/** Another Entelognathus that wants the same thicket. It circles with its armoured head towards you, rears up with its mouth open, and lunges in a straight line; only after that, slow for a moment, can it be rammed. Nobody knows if they fought. */
export class Rival {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; jaw = 0; phase = 0; mood: 'come' | 'circle' | 'rear' | 'lunge' | 'spent' | 'flee' | 'gone' = 'gone'; timer = 0; /** How many more knocks it takes. */ left = 1; length = 18; private aim = 0; private way = 1; private hit = false; /** Lunges that a player close by has swum clear of. Every third one wears it down like a knock. */ private missed = 0; /** How fast it is turning, how far it has reared up, 0 to 1, and how it still slides from a knock. */ turn = 0; rear = 0; private vx = 0; private vz = 0; private habit: Habit = 'plain'; private trick = false; /** Seconds until it can be run into again. */ private guard = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get here(): boolean { return this.mood !== 'gone'; }
  begin(x: number, y: number, z: number, length: number, knocks: number, habit: Habit = 'plain'): void { this.habit = habit; this.missed = 0; Object.assign(this, { x, y, z, length, left: knocks, mood: 'come', timer: 0, speed: 20, jaw: 0, turn: 0, rear: 0, vx: 0, vz: 0 }); this.way = this.rand() < 0.5 ? -1 : 1; }
  /** 'struck': it has hit the player. 'knocked': the player has rammed it. 'beaten': that was enough, and it flees. */
  update(dt: number, me: { x: number; y: number; z: number; length: number; ramming: boolean; /** Swimming at a fair speed, which is enough while the rival is slow. */ brisk?: boolean }, den: { x: number; z: number }): 'struck' | 'knocked' | 'beaten' | 'rears' | 'feint' | 'again' | 'dodged' | 'tires' | 'blocked' | null {
    if (!this.here) return null; this.timer -= dt; const dx = me.x - this.x, dz = me.z - this.z, d = Math.hypot(dx, me.y - this.y, dz), way = Math.atan2(dx, dz), home = Math.hypot(den.x - this.x, den.z - this.z) /* it wants the corals, and does not follow anybody far away from them */, touch = (me.length + this.length) * 0.36, bite = Math.hypot(this.x + Math.sin(this.yaw) * this.length * 0.42 - me.x, this.y - me.y, this.z + Math.cos(this.yaw) * this.length * 0.42 - me.z); let want = way, pace = 24, rate = 3, jaw = 0, out: ReturnType<Rival['update']> = null;
    switch (this.mood) {
      case 'come': want = d < 110 && home < 130 ? way : Math.atan2(den.x - this.x, den.z - this.z); pace = lerp(30, 72, smooth(90, 190, d)); if (d < this.length * 2.4 && home < 150) { this.mood = 'circle'; this.timer = 1.2 + this.rand(); } break;
      case 'circle': want = way + this.way * lerp(0.5, 1.9, smooth(this.length * 3, this.length * 1.4, d)); jaw = 0.2; if (d > 130 || home > 210) this.mood = 'come'; else if (this.timer <= 0 && d < this.length * 2.6) { this.mood = 'rear'; this.timer = mode.warn; this.trick = this.habit !== 'plain'; out = 'rears'; } break;
      case 'rear': if (this.timer > locked(0.22, 0.8)) this.aim = way; want = this.aim; pace = 3; rate = 5; jaw = 1; if (this.timer <= 0) { if (this.habit === 'feint' && this.trick) { this.trick = false; this.timer = 0.85 * mode.warn; out = 'feint'; break; } this.mood = 'lunge'; this.timer = 0.55; this.hit = false; } break;
      case 'lunge': want = this.aim; pace = 118; rate = 12; jaw = 1; if (!this.hit && (bite < me.length * 0.3 + 2 || (me.ramming && d < touch * 1.1 && Math.abs(wrapAngle(way - this.yaw)) < 1.1) /* whoever swims at it head on meets its armour */)) { this.hit = true; out = 'struck'; } if (this.timer <= 0) { if (this.habit === 'double' && this.trick && !this.hit) { this.trick = false; this.mood = 'rear'; this.timer = 0.6 * mode.warn; out = 'again'; break; } if (!this.hit) out = 'dodged'; this.mood = 'spent'; this.timer = this.hit ? 0.7 : 3.2 * mode.warn; if (!this.hit && d < this.length * 5 && ++this.missed >= 3) { this.missed = 0; out = 'tires'; if (--this.left <= 0) { this.mood = 'flee'; this.timer = 7; } } } break;
      case 'spent': want = this.yaw + this.way * 0.6; pace = 7; rate = 0.8; jaw = 0.15; if (this.timer <= 0) { this.mood = 'circle'; this.timer = 0.9 + this.rand() * 1.2; this.way = -this.way; } break;
      case 'flee': want = way + Math.PI; pace = 74; rate = 6; if (d > 430 /* lost in the haze */ || this.timer <= 0) this.mood = 'gone'; break;
    }
    this.guard -= dt; if (me.ramming && d < touch && this.guard <= 0 && (this.mood === 'circle' || (this.mood === 'rear' && !out))) { this.mood = 'rear'; this.timer = Math.max(this.timer, 0.7); this.guard = 1; out = 'blocked'; }
    else if ((me.ramming || me.brisk) && d < touch && this.mood === 'spent') { this.left--; this.vx = -Math.sin(way) * this.length * 2.1; this.vz = -Math.cos(way) * this.length * 2.1; /* a knock that carries it a third of its length */ if (this.left <= 0) { this.mood = 'flee'; this.timer = 7; out = 'beaten'; } else { this.mood = 'circle'; this.timer = 1.4; out = 'knocked'; } }
    this.turn = damp(this.turn, clamp(wrapAngle(want - this.yaw) * 5, -rate, rate), 11, dt); this.yaw += this.turn * dt; this.rear = damp(this.rear, this.mood === 'rear' ? 1 : 0, 6, dt); this.vx = damp(this.vx, 0, 6, dt); this.vz = damp(this.vz, 0, 6, dt); this.x += this.vx * dt; this.z += this.vz * dt; this.speed = damp(this.speed, pace, this.mood === 'lunge' ? 14 : 3.5, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = damp(this.y, me.y + (this.mood === 'rear' ? this.length * 0.18 : 0), 2.5, dt); this.jaw = damp(this.jaw, jaw, 10, dt); this.phase += dt * (3 + this.speed * 0.2); return out;
  }
}
