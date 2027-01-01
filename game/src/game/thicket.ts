import { clamp, damp, rng, smooth } from '../core/noise.ts';
import { add, Climber, Footing, sub, unit, type Stem, type V3 } from '../world/footing.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { Rising, trunkTop, type Trunk } from './rising.ts';
import { Perched, Reapers, roll, ROLL, SINK, Stalking, UPPER, type Grip, type Reaper } from './thicket-others.ts';

/**
 * How Palaeocharinus lives in the thicket of Rhynie, with no graphics in it, so that whole lives can be played by a test. One unit is a millimetre.
 * A stem is its web: whoever holds on to a plant feels every step on it and round its foot. Springtails feel steps on the ground too, but not somebody
 * above them, so the way to catch one is to climb and drop. That it hunted so is our guess; that it had feelers for tremors near the tips of its legs is not.
 * Each size has its own food and its own danger: mites and grown ones of its kind, springtails and the centipede, harvestmen and the giant, and then the spring.
 */
export const PALAEOCHARINUS_STAGES: Stage[] = [{ name: 'Very young', length: 1.5, food: 10 }, { name: 'Half grown', length: 2.5, food: 8 }, { name: 'Nearly grown', length: 3.3, food: 4 }, { name: 'Fully grown', length: 4, food: 0 }];
/** How far from the middle of the map one can go. */ export const THICKET = 640;
/** Beyond this height on a stem the centipede cannot reach. */ export const SAFE = 12;
/** How far round the foot of a plant its stems feel steps, and how far off a springtail feels somebody walk and run. */ export const FEEL = 42, HEARS = 8, HEARS_RUN = 20;
/** Seconds: from one flood to the next, its warning, and how long it stands. Seconds in warm water that one survives. */ export const FLOOD = { every: 85, warn: 7, stand: 13 }, SCALD = 2.6, /** The same once the spring rises for good. */ HOT = 2.3;
const PULL = 95, MOST = 46, TAU = Math.PI * 2;

/** Small game on the ground. How far off it feels somebody walk, run and stand, whom a landing scares, how far and long it leaps, and how fast it walks in body lengths. */
interface Game { walk: number; run: number; stand: number; scare: number; far: [number, number]; long: number; pace: number }
const SPRINGTAIL: Game = { walk: HEARS, run: HEARS_RUN, stand: 3.2, scare: 13, far: [12, 7], long: 0.62, pace: 2.6 }, MITE: Game = { walk: 2.4, run: 9, stand: 0.9, scare: 5.5, far: [5, 4], long: 0.4, pace: 3 };
/** How far a very young one can pounce over the ground. */ export const POUNCE = 5.2;

/** Where the player looks from, which way (a length of 1), and how far the picture opens to the side and up: the tangents of half its angles. */
export interface Lens { x: number; y: number; z: number; way: V3; wide: number; tall: number }

export type Mood = 'graze' | 'hop' | 'held' | 'gone';
export interface Tail { /** A mite, and not a springtail. */ mite?: boolean; x: number; y: number; z: number; yaw: number; length: number; mood: Mood; /** Seconds left of what it does. */ t: number; to: { x: number; z: number }; speed: number; /** Its leap: how it moves, and how far through it is. */ v: V3; long: number; seed: number }
export type HuntMood = 'roam' | 'after' | 'strike' | 'eat' | 'puzzled';
export interface Hunter { x: number; y: number; z: number; yaw: number; length: number; speed: number; mood: HuntMood; t: number; to: { x: number; z: number }; prey: Tail | null; /** Seconds until it is hungry for the player again. */ peace: number; meal: number }
export interface Wants { /** Over the ground, as the camera sees it. */ x: number; z: number; /** Along the stem and round it. */ up: number; round: number; run: boolean; leap: boolean; hide: boolean }
/** Where a leap would come down. */ export interface Aim { x: number; z: number; far: number; on: Tail | null; /** A harvestman that it would leap at. */ reaper?: Reaper | null; /** It would land on a straw afloat, or on the trunk. */ dry?: boolean }

const turn = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); };

export class Thicket {
  readonly body: Climber; readonly life: Life; readonly tails: Tail[] = []; readonly mites: Tail[] = []; readonly kin: Perched; readonly reapers: Reapers; readonly giant: Stalking; /** The last chapter, once it has begun. */ rising: Rising | null = null; /** Holding on to a harvestman in the air. */ grip: Grip | null = null; /** Seconds until it has got over a hard fall. */ dazed = 0; protected trunk: Trunk | null = null; crowds: { x: number; z: number; t: number; /** How many of it were taken. */ lost: number }[] = []; readonly hunter: Hunter; news: string[] = []; clock = 0;
  /** How high the water stands, and where it is going. */ level = 0; flood = { next: FLOOD.every * 0.8, phase: 'low' as 'low' | 'warn' | 'rise' | 'stand' | 'fall', t: 0, high: 0 }; /** 0 to 1, how much of the heat it has borne. */ heat = 0;
  /** What it has caught, and how far it is through eating it. */ catch: Tail | Reaper | null = null; chew = 0; /** Seconds since it last moved over the ground, and how loud its steps are now. */ loud = 0; aim: Aim | null = null; hidden = false; calm = false; /** Seconds since it last touched the ground. */ protected still = 0; /** The straw it is folded up in. */ den: { stem: number; at: V3 } | null = null;
  protected r = rng(11); protected last: V3 = [0, 0, 0]; protected wet = false; /** The plant that each stem belongs to. */ protected plant: number[] = []; /** Stems that come up from the ground. */ protected uprights: number[] = []; protected feet = new Map<number, V3[]>(); protected leaping = false; protected target: Tail | null = null; protected goal: { stem: number; t: number } | null = null; readonly dens: { stem: number; at: V3 }[] = [];
  readonly footing: Footing; /** The same without the slopes up to fallen stems, for feet: those stand on the stem or beside it. */ readonly steps: Footing; protected readonly under: Footing['stems']; protected readonly low: number; /** The bare ground, without what floats or lies on it. */ protected readonly base: (x: number, z: number) => number;
  constructor(place: Footing, life: Life, hollow: (s: Stem) => boolean, low = 0) {
    const log = place.stems.list.find((s) => s.kind === 'prototaxites'); if (log) this.trunk = { a: log.points[0], b: log.points[log.points.length - 1], r: log.radii[0] };
    // What one can stand on: the ground, fallen stems, the great trunk, and what floats once the water has come.
    this.under = place.stems; this.base = (x, z) => place.ground.height(x, z); const bare = (x: number, z: number) => Math.max(this.base(x, z), this.wood(x, z), this.rising?.height(x, z) ?? -1e9), footing = new Footing({ height: (x, z) => Math.max(bare(x, z), this.fallen(x, z)) }, place.stems); this.steps = new Footing({ height: bare }, place.stems); this.footing = footing; this.life = life; this.low = low; this.body = new Climber(footing); const S = footing.stems.list;
    S.forEach((s, i) => { let p = i; while (S[p].parent !== undefined) p = S[p].parent!; this.plant[i] = p; if (!s.lies && s.parent === undefined || (s.parent !== undefined && S[s.parent].lies)) { this.uprights.push(i); (this.feet.get(p) ?? this.feet.set(p, []).get(p)!).push(s.points[0]); } if (hollow(s) && s.radii[0] > 1.7) this.dens.push({ stem: i, at: s.points[0] }, { stem: i, at: s.points[s.points.length - 1] }); });
    this.hunter = { x: 200, y: 0, z: 200, yaw: 0, length: 28, speed: 0, mood: 'roam', t: 0, to: { x: 0, z: 0 }, prey: null, peace: 25, meal: 0 }; for (let i = 0; i < 26; i++) this.tails.push(this.fresh(i)); for (let i = 0; i < 24; i++) this.mites.push({ ...this.fresh(i), mite: true, length: 0.4 + 0.08 * this.r() });
    this.strongs = this.uprights.filter((i) => this.strong(i)); this.kin = new Perched(this, this.r); this.reapers = new Reapers(this, this.r); this.giant = new Stalking(this, this.r);
  }
  /** Set by the game. A life that a test plays may go without. */ lens: (() => Lens) | null = null; /** A new start moves everybody at once, while the picture changes anyway. */ protected starting = false;
  /** Whether the player could see somebody of this length at this place, so that nobody comes or goes there. Stems in the way do not count as cover. With no lens, whatever is near the player counts as seen. */
  seen(x: number, y: number, z: number, length: number): boolean {
    if (this.starting) return false; const l = this.lens?.(), p = this.body.p; if (!l) return Math.hypot(x - p[0], z - p[2]) < Math.min(45, 22 + this.life.length);
    const dx = x - l.x, dy = y - l.y, dz = z - l.z, [a, b, c] = l.way, d = Math.hypot(dx, dy, dz), far = dx * a + dy * b + dz * c, room = length * 1.2 + d * 0.1; if (d > Math.min(185, length * 130) || far < -room) return false;
    const h = Math.hypot(a, c) || 1, side = (dx * -c + dz * a) / h, up = dy * h - ((dx * a + dz * c) / h) * b; return Math.abs(side) < Math.max(0, far) * l.wide + room && Math.abs(up) < Math.max(0, far) * l.tall + room;
  }
  /** Free ground round the player that it cannot see. */
  unseen(near: number, far: number, length: number, fit: (x: number, z: number) => boolean = () => true): { x: number; z: number } | null { const p = this.body.p; for (let k = 0; k < 40; k++) { const a = this.r() * TAU, d = near + (far - near) * this.r(), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET && fit(x, z) && !this.seen(x, this.floor(x, z), z, length)) return { x, z }; } return null; }
  protected fresh(i: number): Tail { return { x: 0, y: 0, z: 0, yaw: this.r() * TAU, length: 1 + 0.6 * this.r(), mood: 'gone', t: 0, to: { x: 0, z: 0 }, speed: 0, v: [0, 0, 0], long: 1, seed: i }; }
  /** Stems that bear somebody and are tall enough to be out of reach. */ readonly strongs: number[];
  protected wood(x: number, z: number): number { const t = this.trunk; return t ? trunkTop(t.a, t.b, x, z) : -1e9; }
  /** The back of a stem that lies here, with a slope up to it on either side, so that one walks over it and not through it. */
  protected fallen(x: number, z: number): number {
    const g = this.base(x, z), n = this.under.near([x, g + 1, z], 7, (s) => !!s.lies && s.kind !== 'prototaxites'); if (!n || n.middle[1] - n.r > g + 1.5) return -1e9; const up = n.middle[1] + n.r - g; if (up <= 0) return -1e9;
    const t = clamp(1 - (Math.hypot(x - n.middle[0], z - n.middle[2]) - n.r * 0.6) / (up * 1.3 + 0.6)); return g + up * t * t * (3 - 2 * t);
  }
  /** The one that comes up from the ground, of which this is a branch. */ upright(stem: number): number { const S = this.footing.stems.list; while (S[stem].parent !== undefined && !S[S[stem].parent!].lies) stem = S[stem].parent!; return stem; }
  plantOf(stem: number): number { return this.plant[stem]; } get lowest(): number { return this.low; } room(x: number, z: number, wide: number): boolean { return this.free(x, z, wide) && this.wood(x, z) < -1e8; }
  /** Where the plant of this stem comes out of the ground, nearest to somebody. */ footAt(stem: number, to: { x: number; z: number }): V3 { let best: V3 = this.footing.stems.list[stem].points[0], d = 1e9; for (const f of this.feet.get(this.plant[stem]) ?? []) { const k = Math.hypot(f[0] - to.x, f[2] - to.z); if (k < d) { d = k; best = f; } } return best; }
  /** Who is a danger to the player at this size: grown ones of Palaeocharinus that drop from stems, the centipede, and the giant; whether the giant is about at all; and how fast the centipede runs after it. Another animal has others. */
  get perils(): { kin: boolean; centipede: boolean; giant: boolean; giantOut: boolean; chase: number; /** Seconds for which it rears up before it bites. */ rear?: number } { const s = this.life.stage; return { kin: s === 0, centipede: s > 0, giant: s === 2, giantOut: s >= 2, chase: this.life.length * 5.3 + 2 }; }
  /** How much the small game on the ground minds the player, 1 for a hunter of its size. */ protected shy(t: Tail): number { return this.life.length < 2 && !t.mite ? 0.4 : 1; }
  /** True if this life itself moves that relative of spiders. */ owns(_k: object): boolean { return false; }
  /** True if this life itself moves that harvestman now. */ drives(_h: Reaper, _dt: number): boolean { return false; }
  /** What it hunts at this size. */ get prey(): 'mite' | 'tail' | 'reaper' { return (['mite', 'tail', 'reaper', 'tail'] as const)[this.life.stage]; }
  protected h(x: number, z: number): number { return this.footing.ground.height(x, z); }
  /** The ground, or the water that stands on it: a springtail is too light to break through the skin of the water. */ floor(x: number, z: number): number { return Math.max(this.h(x, z), this.level); }
  protected free(x: number, z: number, wide: number): boolean { return !this.footing.stems.near([x, this.h(x, z) + 1, z], wide, (s) => !s.lies); }

  protected strong(id: number): boolean { const s = this.footing.stems.list[id], P = s.points; return !s.lies && s.radii[0] >= 0.6 && P[P.length - 1][1] > P[0][1] + 28; }
  /** A good place to begin near here: free ground above the water, with several strong stems round it. */
  protected open(x: number, z: number): [number, number] {
    const all = this.uprights.filter((i) => this.strong(i)).map((i) => this.footing.stems.list[i].points[0]).filter((q) => Math.hypot(q[0] - x, q[2] - z) < 260); let best: [number, number] = [x, z], score = -1e9;
    for (let k = 0; k < 160; k++) { const a = k * 2.4, d = 15 * Math.sqrt(k), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (Math.hypot(px, pz) > THICKET * 0.8 || this.h(px, pz) < this.low + 4 || !this.free(px, pz, 5)) continue; let n = 0; for (const q of all) if (Math.hypot(q[0] - px, q[2] - pz) < 42) n++; const v = Math.min(n, 5) * 30 - d; if (v > score) { score = v; best = [px, pz]; } } return best;
  }
  begin(nx = 0, nz = 0, yaw = 0): void {
    this.starting = true; const back = this.rising?.part === 'done' ? null : this.rising?.resume(); if (this.rising?.part === 'done') this.rising = null; const [x, z] = back ? [back.x, back.z] : this.open(nx, nz); if (back) yaw = back.yaw; const level = back ? this.rising!.level : this.low;
    const L = this.life.length; this.body.place(x, z, yaw, L * 0.185); this.catch = null; this.chew = this.heat = 0; this.level = level; this.grip = null; this.dazed = 0; this.flood = { next: this.life.stage ? FLOOD.every * 0.8 : 48, phase: 'low', t: 0, high: 0 }; this.leaping = this.hidden = false; this.den = null; this.last = [...this.body.p];
    for (const t of this.tails) this.settle(t, 9, 70); this.crowds = []; for (const [near, far] of [[9, 16], [24, 40], [40, 60]]) this.crowds.push(this.crowd(near, far, near > 9)); for (const t of this.mites) this.gatherMite(t); this.kin.begin(); for (const c of this.crowds.slice(1)) this.kin.watch(c); this.reapers.begin(); this.giant.begin(); const a = this.r() * TAU, h = this.hunter; Object.assign(h, { x: x + Math.cos(a) * 130, z: z + Math.sin(a) * 130, mood: 'roam', prey: null, peace: 25, t: 0, speed: 0 }); h.y = this.h(h.x, h.z); h.to = { x: h.x, z: h.z }; this.starting = false;
  }
  /** Puts a springtail somewhere round the player, out of sight if it can, and near a plant, as nobody can drop on one in the open. */
  protected settle(t: Tail, near: number, far: number): void {
    const p = this.body.p; for (let k = 0; k < 50; k++) { const a = this.r() * TAU, d = near + (far - near) * Math.sqrt(this.r()), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > THICKET || this.h(x, z) < this.level + 0.6 || !this.free(x, z, 1.2) || (k < 35 && !this.footing.stems.near([x, this.h(x, z) + 8, z], 9, (s) => !s.lies)) || this.seen(x, this.h(x, z), z, t.length)) continue; Object.assign(t, { x, z, y: this.floor(x, z), mood: 'graze', t: 1 + this.r() * 4, speed: 0, to: { x, z }, yaw: this.r() * TAU }); return; } t.mood = 'gone'; t.t = 3;
  }

  /** A place where mites crowd round something that rots. */
  protected crowd(near: number, far: number, foot = true): Thicket['crowds'][number] { const p = this.body.p; for (let k = 0; k < 90; k++) { const a = this.r() * TAU, d = near + (far - near) * this.r(), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET && this.h(x, z) > this.level + 1 && this.wood(x, z) < 0 && this.free(x, z, 2.5) && (k > 80 || !this.seen(x, this.h(x, z), z, 0.45)) && !this.crowds.some((c) => Math.hypot(c.x - x, c.z - z) < 17) && (!foot || k > 60 || this.strongs.some((i) => { const f = this.footing.stems.list[i].points[0]; return Math.hypot(f[0] - x, f[2] - z) < 8; }))) return { x, z, t: 40 + 25 * this.r(), lost: 0 }; } return { x: p[0] + far, z: p[2], t: 3, lost: 0 }; }
  /** Puts a mite into its crowd. While the player looks there, it comes out of the litter somewhere behind the player, and is food there as well. */
  protected gatherMite(t: Tail): void { const c = this.crowds[t.seed % this.crowds.length], p = this.body.p; for (let k = 0; k < 40; k++) { const a = this.r() * TAU, back = k >= 20, d = back ? 14 + 22 * this.r() : 5.5 * Math.sqrt(this.r()), x = (back ? p[0] : c.x) + Math.cos(a) * d, z = (back ? p[2] : c.z) + Math.sin(a) * d; if (!this.free(x, z, 0.4) || this.h(x, z) < this.level + 0.5 || this.seen(x, this.h(x, z), z, t.length)) continue; Object.assign(t, { x, z, y: this.floor(x, z), mood: 'graze', t: this.r() * 3, speed: 0, to: { x, z }, yaw: this.r() * TAU }); return; } t.mood = 'gone'; t.t = 2; }

  get stem(): number | null { return this.body.stem; }
  /** How high it is over the ground, or over the water if that is higher. */ get high(): number { const p = this.body.p; return p[1] - this.floor(p[0], p[2]); }
  protected get mouth(): V3 { return add(this.body.p, this.body.ahead, this.life.length * 0.5); }
  /** Whether it feels the steps of somebody here, through the plant it holds on to. */
  feels(x: number, z: number, y = -Infinity): number {
    const b = this.body; if (b.stem === null) return 0; const id = this.plant[b.stem], own = this.footing.stems.near([x, y, z], 3, (s) => !s.lies); if (own && this.plant[own.stem] === id && y > this.h(x, z) + 3) return 1;
    let d = Infinity; for (const f of this.feet.get(id) ?? []) d = Math.min(d, Math.hypot(f[0] - x, f[2] - z)); return smooth(FEEL, FEEL * 0.55, d);
  }

  /** A leap comes down where one looks: `look` runs from the lens through the animal. */
  protected sight(look: V3): Aim | null {
    const b = this.body, p = b.p, L = this.life.length, up = this.high; if (this.catch || this.grip) return null; if (this.prey === 'reaper') { const h = this.reapers.sight(look); if (h) return { x: h.x, z: h.z, far: Math.hypot(h.x - p[0], h.z - p[2]), on: null, reaper: h }; }
    if (b.stem === null) return this.ahead(look); if (this.rising?.wet && up < 26) { const s = this.ahead(look); if (s) return s; } if (up < 3) return null; const flat = Math.hypot(look[0], look[2]) || 1, sink = Math.max(0.06, -look[1]), far = clamp((up * flat) / sink, 1.5, 8 + up * 0.65); let x = p[0] + (look[0] / flat) * far, z = p[2] + (look[2] / flat) * far, on: Tail | null = null, best = L * 0.95;
    if (this.rising?.wet) { const o = this.rising.under(x, z); return { x, z, far, on: null, dry: !!o && !o.low || this.wood(x, z) > this.level }; } if (this.prey === 'tail') for (const t of this.tails) { if (t.mood !== 'graze') continue; const d = Math.hypot(t.x - x, t.z - z); if (d < best) { best = d; on = t; } } if (on) { x = on.x + Math.sin(on.yaw) * on.speed * 0.3; z = on.z + Math.cos(on.yaw) * on.speed * 0.3; } return { x, z, far, on };
  }
  /** From the ground: a mite within a pounce, or the next straw afloat. */
  protected ahead(look: V3): Aim | null {
    const p = this.body.p, l = Math.hypot(look[0], look[2]) || 1; if (this.rising?.wet) { const s = this.rising.reach(p, { x: look[0], z: look[2] }, 19); return s && { x: s.x, z: s.z, far: Math.hypot(s.x - p[0], s.z - p[2]), on: null, dry: true }; } if (this.prey !== 'mite') return null;
    let on: Tail | null = null, best = 0.6; for (const t of this.mites) { const dx = t.x - p[0], dz = t.z - p[2], d = Math.hypot(dx, dz); if (t.mood !== 'graze' || d > POUNCE || d < 0.9) continue; const v = (dx * look[0] + dz * look[2]) / (d * l) - d * 0.03; if (v > best) { best = v; on = t; } } return on && { x: on.x, z: on.z, far: Math.hypot(on.x - p[0], on.z - p[2]), on };
  }
  /** In the air it keeps to the one it let go for, unless that one leaps. */
  protected track(t: Tail, ride: number, dt: number): void { const b = this.body, p = b.p; if (t.mood !== 'graze') { this.target = null; return; } let y = p[1], v = b.v[1], T = 0; const low = this.floor(t.x, t.z) + ride; while (y > low && T < 3) { v = Math.max(-MOST, v - PULL / 30); y += v / 30; T += 1 / 30; } T = Math.max(T, dt * 2); const k = 1 - Math.exp(-9 * dt), most = 32; b.v[0] += (clamp((t.x + Math.sin(t.yaw) * t.speed * T - p[0]) / T, -most, most) - b.v[0]) * k; b.v[2] += (clamp((t.z + Math.cos(t.yaw) * t.speed * T - p[2]) / T, -most, most) - b.v[2]) * k; }
  protected jump(a: Aim): void { this.target = a.on; const p = this.body.p; if (a.reaper) { this.quarry = a.reaper; this.body.leap([0, 0, 0]); this.leaping = true; this.news.push('leap'); return; } const low = this.body.stem === null || !!(this.rising?.wet && a.far < 19.1), y = this.floor(a.x, a.z) + (low ? this.life.length * 0.185 : 0) - p[1], hop = Math.max(low ? (a.on ? 13 : 19) : 7, y > 0 ? Math.sqrt(2 * PULL * (y + 4)) : 0), T = (hop + Math.sqrt(Math.max(1, hop * hop - 2 * PULL * y))) / PULL; this.body.leap([(a.x - p[0]) / T, hop, (a.z - p[2]) / T]); this.leaping = true; this.news.push('leap'); }

  /** Whether it is in deep water, where nobody can leap. */ get swims(): boolean { const b = this.body; return !!this.rising?.wet && b.stem === null && !b.loose && b.p[1] < this.level + this.life.length * 0.05; }
  /** The harvestman that it leaps at. */ protected quarry: Reaper | null = null;
  /** Through the air at a harvestman, and then down with it. Two of them sink slowly, rolling over and over, and whoever is beneath at the bottom comes off worse. */
  protected wrestle(dt: number, leap: boolean): void {
    const b = this.body, L = this.life.length, q = this.quarry, G = this.grip; if (q) { const to: V3 = [q.x - b.p[0], q.y - b.p[1], q.z - b.p[2]], d = Math.hypot(...to); if (q.mood !== 'graze') { this.quarry = null; b.v = [0, 0, 0]; return; } const s = Math.min(d, 52 * dt); b.p = add(b.p, to, s / (d || 1)); b.ahead = unit(to); b.up = unit([b.up[0], Math.max(0.2, b.up[1]), b.up[2]]); if (d - s < L * 0.5) { q.mood = 'held'; const a = unit([to[0] || 0.1, 0, to[2]]); this.grip = { on: q, roll: Math.PI * (0.55 + 0.5 * this.r()), done: '', t: 0, side: [a[2], 0, -a[0]] }; this.quarry = null; this.news.push('gripped'); } return; }
    if (!G) return; G.t += dt; if (leap && !G.done && G.t > 0.12) { const off = Math.abs(Math.atan2(Math.sin(G.roll), Math.cos(G.roll))); G.done = off < UPPER() ? 'top' : 'under'; this.news.push(G.done === 'top' ? 'ontop' : 'beneath'); }
    if (!G.done) G.roll += ROLL * dt; else { const to = G.done === 'top' ? 0 : Math.PI, d = Math.atan2(Math.sin(to - G.roll), Math.cos(to - G.roll)); G.roll += d * (1 - Math.exp(-9 * dt)); } const f: V3 = [-G.side[2], 0, G.side[0]]; b.up = roll([0, 1, 0], G.side, G.roll); b.ahead = roll(f, G.side, G.roll); b.p[1] -= SINK * dt; const h = G.on, c = add(add(b.p, b.up, -L * 0.42), b.ahead, L * 0.3); [h.x, h.y, h.z] = c; h.up = b.up; h.ahead = b.ahead;
    const y = this.floor(b.p[0], b.p[2]) + L * (G.done === 'top' ? 0.6 : 0.3); if (b.p[1] > y) return; this.grip = null; b.place(b.p[0], b.p[2], Math.atan2(f[0], f[2]), L * 0.185); this.leaping = false; if (G.done === 'top') { this.catch = h; this.chew = 0; this.news.push('caught'); } else { this.dazed = 1.1; this.reapers.flee(h); this.news.push('shaken'); }
  }

  update(dt: number, w: Wants, look: V3, playing: boolean): void {
    this.clock += dt; this.still = this.body.stem === null ? 0 : this.still + dt; const { life, body: b } = this, L = life.length, S = { ride: L * 0.185, speed: L * (w.run ? 6 : 4), climb: 0.8, nimble: 7, brisk: 10, half: L * 0.5, fall: PULL, most: MOST }, alive = life.alive; if (this.swims) S.speed *= 0.42; this.dazed = Math.max(0, this.dazed - dt); if (playing) life.update(dt); this.tide(dt, playing);
    this.hidden = false; if (this.den && (!w.hide || !alive)) this.den = null; if (alive && w.hide && !b.loose && b.stem === null && !this.catch) { const d = this.den ?? this.nearDen(L * 1.6); if (d) { if (!this.den) this.news.push('hidden'); this.den = d; this.hidden = true; } }
    if (alive && (this.quarry || this.grip)) { this.aim = null; this.wrestle(dt, w.leap); } else if (alive && !b.loose) { const still = this.catch || this.hidden || this.dazed > 0, go = still ? { x: 0, z: 0, up: 0, round: 0 } : w; this.aim = playing ? this.sight(look) : null;
      if (this.hidden) { const d = this.den!, to: V3 = [d.at[0], Math.max(d.at[1], this.h(d.at[0], d.at[2]) + S.ride), d.at[2]]; b.p = add(b.p, sub(to, b.p), 1 - Math.exp(-7 * dt)); b.v = [0, 0, 0]; b.pace = 0; }
      else { b.update(dt, go, S); if (b.stem === null && !still && b.free > 0.5 && Math.hypot(w.x, w.z) > 0.2) this.climbOn(w, S); }
      if (w.leap && !still && !this.swims) { if (this.aim && (this.aim.on || this.aim.reaper || b.stem !== null || this.rising?.wet)) this.jump(this.aim); else if (b.stem === null && b.free > 0.5) { const f = Math.hypot(w.x, w.z) > 0.1 ? unit([w.x, 0, w.z]) : unit([b.ahead[0], 0, b.ahead[2]]); b.leap([f[0] * L * 7, 17, f[2] * L * 7]); this.leaping = true; this.news.push('hop'); } }
    } else if (alive) { this.aim = null; if (this.target) this.track(this.target, S.ride, dt); else if (!this.rising?.wet) { b.v[0] += w.x * 26 * dt; b.v[2] += w.z * 26 * dt; } b.update(dt, w, S); if (b.landed) this.land(); } else { this.aim = null; this.quarry = null; if (this.grip) { this.reapers.flee(this.grip.on); this.grip = null; } if (b.loose || b.stem !== null) { if (b.stem !== null) b.leap([0, 0, 0]); b.update(dt, { x: 0, z: 0, up: 0, round: 0 }, S); } }
    const p = b.p, out = Math.hypot(p[0], p[2]); if (out > THICKET && b.stem === null) { p[0] *= THICKET / out; p[2] *= THICKET / out; } if (b.stem === null && !this.quarry && !this.grip) { this.bump(L); if (this.rising?.wet && alive && !w.run) this.brink(); this.edge(L); } const moved = Math.hypot(p[0] - this.last[0], p[2] - this.last[2]) / Math.max(dt, 1e-3); this.last = [...p]; this.loud = b.stem === null && !b.loose && !this.hidden ? (moved > L * 4.7 ? 2 : moved > L * 0.5 ? 1 : 0) : 0;
    if (this.catch) { const m = this.mouth; Object.assign(this.catch, { x: m[0], y: m[1], z: m[2] }); if (!this.chew && 'mite' in this.catch) this.crowds[this.catch.seed % this.crowds.length].lost++; const big = 'home' in this.catch; if (big) this.catch.y += L * 0.16; if ((this.chew += dt / (big ? 2 : this.catch.length < 0.6 ? 0.6 : 1.1)) >= 1) { this.settleLater(this.catch, 4); this.catch = null; this.chew = 0; life.eat(); this.news.push('eaten'); if (life.ready) this.news.push('ready'); } }
    if (alive && life.ready && playing && life.moult(dt, this.hidden)) { this.news.push('grown'); life.soft = 0.3; life.grace = 7; if (life.stage === 2) { this.reapers.closer(); this.giant.begin(); } } this.others(dt, playing);
  }
  /** Everybody else, whoever the player is. */
  protected others(dt: number, playing: boolean): void { this.graze(dt, this.tails, SPRINGTAIL); this.graze(dt, this.mites, MITE); this.kin.update(dt, playing); this.reapers.update(dt); if (this.perils.giantOut) this.giant.update(dt, playing); this.stalk(dt, playing); }
  /** Whether a stem stands here, for the lens. The great trunk counts as ground, as it does for feet. */
  readonly solid = (x: number, y: number, z: number, room: number): boolean => !!this.footing.stems.near([x, y, z], room, (s) => !(s.lies && s.radii[0] > 15));
  protected settleLater(t: { mood: string; t: number }, s: number): void { t.mood = 'gone'; t.t = s; }
  nearDen(reach: number): { stem: number; at: V3 } | null { const p = this.body.p; let best = null, d = reach; for (const e of this.dens) { const k = Math.hypot(e.at[0] - p[0], Math.max(0, Math.abs(e.at[1] - p[1]) - 5), e.at[2] - p[2]); if (k < d) { d = k; best = e; } } return best; }
  /** The way to the nearest empty straw. */ shelter(): V3 | null { return this.nearDen(260)?.at ?? null; }
  /** Walking up against a stem takes one onto it. */
  protected climbOn(w: Wants, s: { half: number; ride: number; speed: number; climb: number; nimble: number; brisk: number; fall: number; most: number }): void { const b = this.body, n = this.footing.stems.near(b.p, s.half * 1.1, (x) => !x.lies && x.radii[0] > 0.5); if (!n || w.up < -0.3) return; /* Whoever still pulls back has just climbed down, and would be caught by the same stem for ever. */ const to = sub(n.middle, b.p), l = Math.hypot(to[0], to[2]) || 1; if ((to[0] * w.x + to[2] * w.z) / l > 0.55 * Math.hypot(w.x, w.z) && b.grab(s.half * 1.1, s)) this.news.push('climbs'); }
  /** Nobody walks through a stem. */
  protected bump(L: number): void { const b = this.body; if (b.loose) return; const n = this.footing.stems.near([b.p[0], b.p[1], b.p[2]], L * 0.16, (s) => !s.lies); if (!n) return; const d = [b.p[0] - n.middle[0], b.p[2] - n.middle[2]], l = Math.hypot(d[0], d[1]) || 1, push = L * 0.16 - n.gap; b.p[0] += (d[0] / l) * push; b.p[2] += (d[1] / l) * push; }
  /** Whoever walks stops at the edge of a straw, unless a living stem is close by. */
  protected brink(): void { const R = this.rising!, p = this.body.p, o = R.under(this.last[0], this.last[2]); if (!o || o.sag > 0.9 || R.under(p[0], p[2]) || this.wood(p[0], p[2]) > this.level || this.footing.stems.near(p, 7, (s) => !s.lies)) return; const s = R.spot(o, p[0], p[2]), x = p[0] - s.x, z = p[2] - s.z, d = Math.hypot(x, z) || 1, k = Math.min(d, o.r * 1.05); p[0] = s.x + (x / d) * k; p[2] = s.z + (z / d) * k; }
  /** The great trunk is a wall from the side, and one falls off its edge. */
  protected edge(L: number): void { const b = this.body, t = this.trunk; if (b.loose || !t) return; const p = b.p, foot = p[1] - L * 0.185, top = this.wood(p[0], p[2]); if (top > foot + (this.rising?.wet ? 6 : 3.5)) { const ux = t.b[0] - t.a[0], uz = t.b[2] - t.a[2], k = ((p[0] - t.a[0]) * ux + (p[2] - t.a[2]) * uz) / (ux * ux + uz * uz), cx = t.a[0] + ux * k, cz = t.a[2] + uz * k, d = Math.hypot(p[0] - cx, p[2] - cz) || 1, y = foot - t.a[1]; let r = t.r + 0.4; for (let q = t.r; q > 0; q -= 0.5) if (Math.sqrt(t.r * t.r - q * q) * 0.86 <= y + 3) r = q; else break; if (k < 0.02 || k > 0.98) { p[0] = this.last[0]; p[2] = this.last[2]; } else { p[0] = cx + ((p[0] - cx) / d) * r; p[2] = cz + ((p[2] - cz) / d) * r; } } else if (foot > this.floor(p[0], p[2]) + 4) { const v = b.v; b.leap([v[0] * 0.8, 0, v[2] * 0.8]); } }
  protected land(): void {
    const b = this.body, L = this.life.length, p = b.p, mite = this.prey === 'mite', game = mite ? this.mites : this.prey === 'tail' && !this.rising?.wet ? this.tails : [], meant = !!this.target; let best: Tail | null = null, d = L * 0.62; for (const t of game) { if (t.mood !== 'graze') continue; const k = Math.hypot(t.x - p[0], t.z - p[2]) - t.length * 0.4; if (k < d) { d = k; best = t; } } const dropped = this.leaping && (mite ? meant : b.landed > 14); this.leaping = false; this.target = null;
    if (best && dropped && this.life.alive) { best.mood = 'held'; this.catch = best; this.chew = 0; b.v = [0, 0, 0]; const to = unit([best.x - p[0], 0, best.z - p[2]]); if (Math.hypot(best.x - p[0], best.z - p[2]) > 0.3) b.ahead = to; this.news.push('caught'); } else this.news.push(this.floor(p[0], p[2]) <= this.level + 0.05 && this.level > this.base(p[0], p[2]) + 0.3 ? 'splash' : this.rising?.wet ? 'aboard' : dropped ? 'missed' : 'landed'); for (const [list, k] of [[this.tails, SPRINGTAIL], [this.mites, MITE]] as const) for (const t of list) if (t !== best && t.mood === 'graze' && Math.hypot(t.x - p[0], t.z - p[2]) < k.scare * (this.life.length < 2 && !t.mite ? 0.4 : 1)) this.hop(t, p[0], p[2], k);
  }

  protected hop(t: Tail, fx: number, fz: number, K: Game = SPRINGTAIL): void {
    let best = 0, score = -1e9; for (let k = 0; k < 7; k++) { const a = Math.atan2(t.x - fx, t.z - fz) + (this.r() - 0.5) * 2, x = t.x + Math.sin(a) * 22, z = t.z + Math.cos(a) * 22, s = (this.free(x, z, 1.4) ? 3 : 0) + (Math.hypot(x, z) < THICKET ? 3 : 0) + this.r(); if (s > score) { score = s; best = a; } }
    const far = K.far[0] + K.far[1] * this.r(), T = K.long * (1 + 0.2 * this.r()); t.long = T; t.t = T; t.mood = 'hop'; t.yaw = best; const y1 = this.floor(t.x + Math.sin(best) * far, t.z + Math.cos(best) * far); t.v = [(Math.sin(best) * far) / T, (y1 - t.y) / T + 0.5 * PULL * T, (Math.cos(best) * far) / T];
  }
  /** Whether that lies no further from a plant. Food falls round their feet, so once it is quiet they come back, first of all to the plant that the player holds on to, as nobody walks there. */
  protected nearer(t: Tail, x: number, z: number): boolean { const b = this.body; if (b.stem !== null && this.still > 1.5) { const d = Math.hypot(t.x - b.p[0], t.z - b.p[2]); if (d < 60 && d > 11) return Math.hypot(x - b.p[0], z - b.p[2]) < d - 2; } return !!this.footing.stems.near([x, this.h(x, z) + 4, z], 11, (s) => !s.lies); }
  protected graze(dt: number, list: Tail[], K: Game): void {
    if (K === MITE) for (const c of this.crowds) { c.t -= dt; const q = Math.hypot(c.x - this.body.p[0], c.z - this.body.p[2]); if (q > 75 || (c.t <= 0 && q > 26) || c.lost > 2) { Object.assign(c, this.crowd(26, 46)); this.kin.watch(c); } }
    const p = this.body.p, on = this.body.stem === null && !this.body.loose && this.life.alive; let mind = false;
    for (const t of list) {
      if (t.mood === 'held') continue; t.t -= dt; if (t.mood === 'gone') { if (t.t <= 0) if (t.mite) this.gatherMite(t); else this.settle(t, 38, 85); continue; }
      if (t.mood === 'hop') { t.v[1] -= PULL * dt; t.x += t.v[0] * dt; t.z += t.v[2] * dt; t.y += t.v[1] * dt; if (t.t <= 0) { t.y = this.floor(t.x, t.z); t.mood = 'graze'; t.speed = 0; t.t = 1.5 + this.r() * 2; t.to = { x: t.x, z: t.z }; } continue; }
      const d = Math.hypot(t.x - p[0], t.z - p[2]); if (d > 120 && !this.seen(t.x, t.y, t.z, t.length)) { if (t.mite) this.gatherMite(t); else this.settle(t, 45, 95); continue; } const small = this.shy(t);
      if (on && !this.hidden && !this.calm && d < (this.loud === 2 ? K.run : this.loud ? K.walk : K.stand) * small) { this.hop(t, p[0], p[2], K); if (!mind && d < 30 && !!t.mite === (this.prey === 'mite')) this.news.push('felt'); mind = true; continue; }
      const h = this.hunter; if (h.speed > 2 && Math.hypot(t.x - h.x, t.z - h.z) < h.length * 0.42 && h.prey !== t) { this.hop(t, h.x, h.z, K); continue; }
      // It walks from one mouthful to the next, and keeps away from where somebody sits on the ground.
      const gx = t.to.x - t.x, gz = t.to.z - t.z, g = Math.hypot(gx, gz); if (g > 0.4 && this.free(t.x + (gx / g) * 1.2, t.z + (gz / g) * 1.2, 0.5)) { const want = Math.atan2(gx, gz); t.yaw = turn(t.yaw, want, 3.4 * dt); t.speed = damp(t.speed, K.pace * t.length * clamp(Math.cos(want - t.yaw)), 5, dt); } else { t.speed = damp(t.speed, 0, 8, dt); if (t.t <= 0) { t.t = (2 + this.r() * 3) * (t.mite ? 0.6 : 1); if (t.mite) { const c = this.crowds[t.seed % this.crowds.length], a = this.r() * TAU, q = 5.5 * Math.sqrt(this.r()), far = Math.hypot(c.x - t.x, c.z - t.z); if (far > 24 && !this.seen(t.x, t.y, t.z, t.length)) this.gatherMite(t); else t.to = { x: c.x + Math.cos(a) * q, z: c.z + Math.sin(a) * q }; } else for (let k = 0; k < 8; k++) { const a = t.yaw + (this.r() - 0.5) * (k < 3 ? 3.4 : 6.2), q = 4 + this.r() * 9, x = t.x + Math.sin(a) * q, z = t.z + Math.cos(a) * q; if (this.free(x, z, 1) && (k > 5 || this.nearer(t, x, z)) && (!on || Math.hypot(x - p[0], z - p[2]) > 14) && Math.hypot(x, z) < THICKET) { t.to = { x, z }; break; } } } else if (g > 0.4) t.to = { x: t.x, z: t.z }; }
      t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; t.y = damp(t.y, this.floor(t.x, t.z), 16, dt);
    }
  }

  /** The centipede runs on the ground. It feels steps as well, and gives up on whoever is out of its reach. */
  protected stalk(dt: number, playing: boolean): void {
    const h = this.hunter, p = this.body.p, life = this.life, d = Math.hypot(p[0] - h.x, p[2] - h.z), low = this.body.stem === null || this.high < SAFE, flooded = this.level > this.h(h.x, h.z) + 1; h.peace -= dt; h.t -= dt; const seen = playing && life.alive && this.perils.centipede && !this.rising && !(this.perils.giant && this.giant.threat > 0) && !this.calm && !this.hidden && life.grace <= 0 && low && !flooded; let go = { x: h.to.x, z: h.to.z }, fast = 13;
    if (h.mood === 'eat') { h.speed = damp(h.speed, 0, 6, dt); if (h.t <= 0) { if (h.prey) { this.settleLater(h.prey, 6); h.prey = null; } h.mood = 'roam'; h.t = 9; } h.y = this.h(h.x, h.z); return; }
    if (h.mood === 'puzzled') { h.speed = damp(h.speed, 0, 5, dt); h.y = this.h(h.x, h.z); if (seen && d < 24 && this.loud) { h.mood = 'after'; return; } if (h.t <= 0) { h.mood = 'roam'; h.peace = 22 * mode.peace; h.t = 0; this.news.push('left'); } return; }
    if (h.mood === 'roam' && seen && !this.catch && h.peace <= 0 && d < (this.loud === 2 ? 75 : this.loud ? 52 : 18) * mode.sight * (this.perils.giant ? 0.7 : 1)) { h.mood = 'after'; h.t = 1.3; h.prey = null; this.news.push('hunted'); }
    if (h.mood === 'after' || h.mood === 'strike') {
      if (!seen) { h.mood = 'puzzled'; h.t = 2.6; this.news.push(this.hidden ? 'lost' : 'baulked'); return; } go = { x: p[0], z: p[2] }; fast = this.perils.chase; if (d > 110) { h.mood = 'roam'; h.peace = 20; this.news.push('left'); }
      const reach = h.length * 0.46 + 1.5; if (h.mood === 'after' && h.t <= 0 && d < reach + 4) { h.mood = 'strike'; h.t = (this.perils.rear ?? 0.42) * mode.warn; this.news.push('rears'); } if (h.mood === 'strike') { fast *= 1.12; if (h.t <= 0) { h.mood = 'after'; if (d < reach + 1 && !this.body.loose && Math.cos(Math.atan2(go.x - h.x, go.z - h.z) - h.yaw) > 0.45) { const b = life.bite(); if (b !== 'safe') { this.news.push(b); if (this.body.stem !== null) this.body.leap([0, 4, 0]); h.mood = b === 'dead' ? 'eat' : 'puzzled'; h.t = b === 'dead' ? 6 : 3.2; h.peace = 30 * mode.peace; } } } }
    } else { // Somebody else is on its menu most of the time.
      if (!h.prey && h.t <= 0 && this.r() < dt * 0.5) h.prey = this.tails.find((t) => t.mood === 'graze' && Math.hypot(t.x - h.x, t.z - h.z) < 55) ?? null; if (h.prey) { const t = h.prey; if (t.mood === 'hop' || t.mood === 'gone' || t.mood === 'held') { h.prey = null; h.t = 4; } else { go = t; fast = 16; if (Math.hypot(t.x - h.x, t.z - h.z) < h.length * 0.5) { t.mood = 'held'; h.mood = 'eat'; h.t = 5; this.news.push('feast'); } } }
      else if (Math.hypot(go.x - h.x, go.z - h.z) < 12 || h.t < -9) { h.t = 0; for (let k = 0; k < 20; k++) { const a = this.r() * TAU, q = 45 + this.r() * 70, x = p[0] + Math.cos(a) * q, z = p[2] + Math.sin(a) * q; if (Math.hypot(x, z) < THICKET && this.h(x, z) > 2 && this.free(x, z, 2.5)) { h.to = { x, z }; break; } } go = h.to; }
    }
    if (d > 230) { const q = this.unseen(140, 170, h.length) ?? { x: p[0] + 190, z: p[2] }; h.x = q.x; h.z = q.z; h.to = { x: h.x, z: h.z }; h.mood = 'roam'; h.prey = null; h.y = this.h(h.x, h.z); return; }
    // It picks the clearest way that still leads there.
    const want = Math.atan2(go.x - h.x, go.z - h.z), half = h.length * 0.5; let way = want, best = -1e9; for (let k = -5; k <= 5; k++) { const a = want + k * 0.3; let room = 26; for (const q of [half * 0.7, half + 4, half + 11, half + 20]) { const x = h.x + Math.sin(a) * q, z = h.z + Math.cos(a) * q; if (!this.free(x, z, 1.6) || this.h(x, z) < this.low - 0.5) { room = q; break; } } const s = room * 0.09 - Math.abs(k) * 0.24 - Math.abs(Math.atan2(Math.sin(a - h.yaw), Math.cos(a - h.yaw))) * 0.25; if (s > best) { best = s; way = a; } }
    const was = h.yaw; h.yaw = turn(h.yaw, way, 2.6 * dt); const bend = Math.abs(Math.atan2(Math.sin(way - was), Math.cos(way - was))); h.speed = damp(h.speed, (flooded ? 0.35 : 1) * fast * clamp(1.15 - bend * 0.55, 0.25, 1), 3.5, dt); /* It stops with its head over the player, and does not run past it. */ if (h.mood === 'after' || h.mood === 'strike') h.speed = Math.min(h.speed, Math.max(0, d - (h.length * 0.46 + 1.5) * 0.86) / dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.y = damp(h.y, this.floor(h.x, h.z), 12, dt);
  }
  /** How much it is to be feared now, 0 to 1. */ get threat(): number { const h = this.hunter; return Math.max(h.mood === 'strike' ? 1 : h.mood === 'after' ? 0.75 : 0, this.kin?.threat ?? 0, this.perils.giant ? this.giant?.threat ?? 0 : 0); }
  /** Where it comes from. */ get foe(): { x: number; z: number } { const k = this.kin.threat, g = this.perils.giant ? this.giant.threat : 0; return g > 0 ? this.giant.it : k > 0 ? this.kin.from : this.hunter; }

  /** Warm water wells up between the plants now and then, with a warning, and runs off again. */
  protected tide(dt: number, playing: boolean): void {
    const f = this.flood, p = this.body.p, R = this.rising; if (R) { R.update(playing && this.life.alive ? dt : 0, p, this.high, this.body.stem, this.body.loose); this.news.push(...R.news.splice(0)); if (R.part === 'done') R.ebb(dt, this.low); this.level = R.wet || R.part === 'done' ? R.level : damp(this.level, this.low, 0.7, dt); this.scald(dt, R.wet && !this.quarry); return; }
    if (playing && this.life.alive) f.t += dt; const next = (phase: typeof f.phase, n: string) => { f.phase = phase; f.t = 0; this.news.push(n); };
    if (f.phase === 'low') { this.level = damp(this.level, this.low, 0.7, dt); if (f.t > f.next && !this.calm) { f.high = clamp(this.h(p[0], p[2]) + 4.5, 7, 17); next('warn', 'trembles'); } }
    else if (f.phase === 'warn') { if (f.t > FLOOD.warn) next('rise', 'rises'); } else if (f.phase === 'rise') { this.level = Math.min(f.high, this.level + dt * 2.3); if (this.level >= f.high) next('stand', 'stands'); } else if (f.phase === 'stand') { if (f.t > FLOOD.stand) next('fall', 'falls'); } else { this.level = damp(this.level, this.low, 0.55, dt); if (this.level < this.low + 0.4) { f.next = FLOOD.every; next('low', 'low'); } }
    this.scald(dt, f.phase !== 'low');
  }
  /** Seconds in the warm water add up, and are forgotten again out of it. */
  protected scald(dt: number, warm: boolean): void {
    const p = this.body.p, under = this.life.alive && warm && p[1] < this.level + this.life.length * 0.05; if (under && !this.wet) this.news.push('scalds'); this.wet = under; this.heat = clamp(this.heat + (under ? dt / (this.rising ? HOT : SCALD) : -dt / (this.rising ? 6 : 3))); if (this.heat >= 1) { this.life.die(); this.news.push('boiled'); }
  }
  /** How strongly the ground trembles before the water comes, 0 to 1. */ get tremble(): number { const f = this.flood, R = this.rising; if (R) return R.part === 'warn' ? smooth(0, 1.5, R.t) : R.part === 'cross' ? 0.55 : R.part === 'safe' ? 0.3 : 0; return f.phase === 'warn' ? smooth(0, 2, f.t) : f.phase === 'rise' ? 1 : f.phase === 'stand' ? 0.35 : 0; }
  /** Begins the last chapter: somewhere between here and the great trunk the spring will rise. */ rise(): void { if (!this.trunk) return; this.rising = new Rising(this.base, this.footing.stems.list, this.strongs, this.trunk, (x, y, z, w) => !this.footing.stems.near([x, y, z], w, (s) => !s.lies)); }
  /** The nearest mite or springtail that is worth going for. */ food(): Tail | null { const p = this.body.p; let best: Tail | null = null, d = 1e9; for (const t of this.prey === 'mite' ? this.mites : this.tails) if (t.mood === 'graze') { const k = Math.hypot(t.x - p[0], t.z - p[2]); if (k < d) { d = k; best = t; } } return best; }
  /** The stem from which the nearest harvestman can be leapt at, and that harvestman. */
  blind(): { x: number; z: number; stem: number; on: Reaper } | null { const h = this.reapers.nearest(); if (!h || h.beside < 0) return null; const f = this.footing.stems.list[this.upright(h.beside)].points[0]; return { x: f[0], z: f[2], stem: h.beside, on: h }; }
  /** A stem worth climbing: strong, not far off, and with springtails round its foot. It stays the same one until that is reached or it takes too long. */
  perch(): { x: number; z: number } | null {
    const S = this.footing.stems.list, p = this.body.p, spot = (i: number) => ({ x: S[i].points[0][0], z: S[i].points[0][2] }); if (this.goal && this.clock - this.goal.t < 14 && this.clock >= this.goal.t && this.body.stem === null) return spot(this.goal.stem);
    let best = -1, score = -1e9; for (const id of this.uprights) { const s = S[id]; if (s.lies || !this.strong(id)) continue; const q = spot(id), d = Math.hypot(q.x - p[0], q.z - p[2]); if (d > 150) continue; let n = 0; for (const t of this.tails) if (t.mood === 'graze' && Math.hypot(t.x - q.x, t.z - q.z) < 22) n++; const v = Math.min(3, n) * 9 - d; if (v > score) { score = v; best = id; } }
    if (best < 0) return null; this.goal = { stem: best, t: this.clock }; return spot(best);
  }
}
