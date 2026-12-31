import { Follow, swing } from '../core/motion.ts';
import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { flat } from './flats.ts';
import { locked, mode } from './mode.ts';

/**
 * The lagoon of the Bertie rocks as rules, with nothing drawn: where it is shallow and where it is deep, how a day goes by, how the sea scorpions of a
 * crowd live, and how the two that hunt go about it. Lengths are cm, times seconds. That the water was shallow and at times too salty for most animals,
 * that microbes built mounds in it, and that nearly every fossil is an empty skin is known. That water and salt went up and down within a day, and every
 * number below that is not a body length, is our guess.
 */
export const LAGOON = 900, /** How high the water stands over the shelf. */ TOP = 104;
export const EURYPTERUS_STAGES: Stage[] = [{ name: 'Small', length: 4, food: 7 }, { name: 'Half grown', length: 9, food: 8 }, { name: 'Nearly grown', length: 14.5, food: 8 }, { name: 'Full grown', length: 19, food: 3 }, { name: 'In your last skin', length: 20, food: 0 }];
export interface Spot { x: number; z: number }
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** How far down in the deep middle a place lies, 0 to 1. */
export const basin = (x: number, z: number): number => smooth(1, 0.6, Math.hypot(x / 430, (z + 380) / 330));
/** How far past the edge of the water a place is. */
export const inland = (x: number, z: number): number => z - (690 + 55 * Math.sin(x / 190) + 22 * Math.sin(x / 83 + 1));
export interface Pool extends Spot { r: number }
/** Hollows on the shelf that keep their water when the rest of it sinks. */
export const POOLS: Pool[] = [{ x: -70, z: 35, r: 30 }, { x: 78, z: 62, r: 34 }, { x: -215, z: -40, r: 32 }, { x: 215, z: -52, r: 30 }, { x: -12, z: 152, r: 32 }, { x: -318, z: 48, r: 34 }, { x: 415, z: 10, r: 34 }, { x: 190, z: 92, r: 27 }];
/** Smooth lime mud, nearly flat, with the hollows, the deep middle and the beach. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000; let h = (fbm(X / 420, Z / 420, 2, 5) - 0.5) * 15 + (fbm(X / 70, Z / 70, 2, 15) - 0.5) * 3.4 + (fbm(X / 13, Z / 13, 2, 25) - 0.5) * 0.9 + (fbm(X / 3.1, Z / 3.1, 2, 35) - 0.5) * 0.24 - 118 * basin(x, z) + 122 * smooth(-330, 80, inland(x, z));
  for (const p of POOLS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.5) h += -11 * smooth(p.r, p.r * 0.35, d) + 1.6 * smooth(p.r * 1.45, p.r * 1.1, d) * smooth(p.r * 0.8, p.r * 1.05, d); }
  // Beyond the edge of the water lies a wide, wet flat.
  const dry = smooth(-170, -60, inland(x, z)); return dry > 0 ? lerp(h, TOP + flat(x, z), dry) : h;
}

export interface Mound extends Spot { r: number; h: number; yaw: number; group: number }
export interface Reef extends Spot { r: number }
export interface Lagoon { mounds: Mound[]; reefs: Reef[] }
const MADE: [number, number][] = [[-150, 96], [130, 196], [-58, 262], [306, 118], [-292, 190], [40, 330], [0, -350], [-205, -430], [195, -300], [40, -520]];
/** Lays out the mounds. They stand in groups, close enough for cracks between them that only the smallest can use. */
export function layOut(seed = 420): Lagoon {
  const rand = rng(seed), mounds: Mound[] = [], reefs: Reef[] = [];
  const add = (x: number, z: number) => {
    const n = 5 + Math.floor(rand() * 4), group = reefs.length; let reach = 0; const own: Mound[] = [];
    for (let i = 0, k = 0; i < n && k < 400; k++) {
      const r = i ? lerp(8, 18, rand() ** 1.3) : lerp(17, 24, rand()), a = rand() * 6.283; let mx = x, mz = z;
      // Each new one is slid in until it all but touches one that stands there already.
      if (i) { const o = own[Math.floor(rand() ** 2 * own.length)], d = o.r + r + 3.2 + rand() * 1.6; mx = o.x + Math.cos(a) * d; mz = o.z + Math.sin(a) * d; if ([...own, ...mounds].some((q) => Math.hypot(q.x - mx, q.z - mz) < q.r + r + (q.group === group ? 3 : 14)) || POOLS.some((q) => Math.hypot(q.x - mx, q.z - mz) < q.r * 0.9 + r)) continue; }
      own.push({ x: mx, z: mz, r, h: r * lerp(0.55, 0.85, rand()), yaw: rand() * 6.283, group }); reach = Math.max(reach, Math.hypot(mx - x, mz - z) + r); i++;
    } mounds.push(...own); reefs.push({ x, z, r: reach });
  };
  for (const [x, z] of MADE) add(x, z);
  for (let k = 0; k < 4000 && reefs.length < 17; k++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * LAGOON * 0.92, x = Math.cos(a) * d, z = Math.sin(a) * d; if (inland(x, z) > -200 || (basin(x, z) > 0.02 && basin(x, z) < 0.95) || POOLS.some((p) => far(p, { x, z }) < p.r + 75) || reefs.some((r) => far(r, { x, z }) < r.r + 130)) continue; add(x, z); }
  return { mounds, reefs };
}
/** How far it is from here to the nearest and the second nearest mound. */
export function beside(L: Lagoon, p: Spot): [number, number] { let a = 1e9, b = 1e9; for (const m of L.mounds) { const d = far(m, p) - m.r; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; }
/** Whether an animal of this length sits in a crack between two mounds. */
/** A place to start from, this far from a point: the way given, or the next one round that is clear of the mounds. */
export function clearing(L: Lagoon, at: Spot, x: number, z: number): Spot { const r = Math.hypot(x, z), way = Math.atan2(x, z); let best = { x: at.x + x, z: at.z + z }, most = -1e9; for (let k = 0; k < 16; k++) { const a = way + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, p = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }, room = inland(p.x, p.z) > -120 ? -1e8 : beside(L, p)[0]; if (room > 22) return p; if (room > most) { most = room; best = p; } } return best; }
export const CRACK = 6, cracked = (L: Lagoon, p: Spot, length: number): boolean => { if (length > CRACK) return false; const [a, b] = beside(L, p); return a < 4.6 && b < 6.4; };
/** The nearest crack that it can get into. */
export function crack(L: Lagoon, p: Spot, reach = 1e9): Spot | null {
  let best: Spot | null = null, d = reach; for (let i = 0; i < L.mounds.length; i++) for (let k = i + 1; k < L.mounds.length; k++) { const a = L.mounds[i], b = L.mounds[k]; if (a.group !== b.group) continue; const D = far(a, b), gap = D - a.r - b.r; if (gap > 5.6) continue; const t = (a.r + gap / 2) / D, q = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }, l = far(p, q); if (l < d) { d = l; best = q; } } return best;
}
/** Whether a mound stands between the two. */
export const screened = (L: Lagoon, a: Spot, b: Spot, tall: number): boolean => { const x = b.x - a.x, z = b.z - a.z, D = x * x + z * z || 1; return L.mounds.some((m) => { if (m.h < tall) return false; const t = ((m.x - a.x) * x + (m.z - a.z) * z) / D; return t > 0.05 && t < 1 && Math.hypot(a.x + x * t - m.x, a.z + z * t - m.z) < m.r * 0.72; }); };
/** Keeps a walker out of the mounds. */
export function clear(L: Lagoon, p: Spot, r: number): void { for (const m of L.mounds) { const x = p.x - m.x, z = p.z - m.z; if (Math.abs(x) > m.r + r || Math.abs(z) > m.r + r) continue; const d = Math.hypot(x, z) || 1e-3, in_ = m.r * 0.94 + r - d; if (in_ > 0) { p.x += (x / d) * in_; p.z += (z / d) * in_; } } }

/** The way to go for somebody who wants to get to `to`: straight there, or past the mounds that stand in between. `side` is the side that it passed the last one on, and it keeps to that until it is past, so it never dithers. */
export function past(L: Lagoon, p: Spot, to: Spot, r: number, reach: number, side: number): { way: number; side: number } {
  const dx = to.x - p.x, dz = to.z - p.z, D = Math.hypot(dx, dz), straight = Math.atan2(dx, dz), ahead = Math.min(reach, D); let way = straight, keep = side, met = false;
  for (let k = 0; k < 4; k++) {
    let first: Mound | null = null, at = ahead, off = 0; const s = Math.sin(way), c = Math.cos(way);
    for (const m of L.mounds) { const x = m.x - p.x, z = m.z - p.z; if (Math.abs(x) > ahead + 40 || Math.abs(z) > ahead + 40) continue; const along = x * s + z * c, aside = x * c - z * s, wide = m.r + r; if (along <= 0 || along - m.r > at || Math.abs(aside) >= wide || Math.hypot(to.x - m.x, to.z - m.z) < wide) continue; at = Math.max(0, along - m.r); first = m; off = aside; }
    if (!first) break; met = true; if (!keep) keep = off > 0 ? -1 : 1; const x = first.x - p.x, z = first.z - p.z, d = Math.hypot(x, z); way = Math.atan2(x, z) + keep * (Math.asin(clamp((first.r + r) / Math.max(d, 1e-3), 0, 1)) + 0.04);
  }
  return Math.abs(wrapAngle(way - straight)) > 2 ? { way: straight, side: 0 } : { way, side: met ? keep : 0 };
}

/** A day and a night in the lagoon. It goes as fast as the player does: morning at the start of a size, too much salt at noon, dusk when it is time to moult, night while the new skin is soft. */
export class Day {
  /** The hour. It runs from 6 to 30, which is the next morning. */ hour = 7; /** How far the water sinks at noon: 1 on the driest days. */ dry = 1; /** How far it has run off besides, in cm. */ ebb = 0; private idle = 0;
  /** Starts at this hour. */
  set(hour: number): void { this.hour = hour; this.idle = 0; }
  /** `want` is the hour to be at by now. Time never runs backwards, and never so fast that the light jumps. */
  update(dt: number, want: number, rate = 0.55): void { this.idle += dt; if (want > this.hour) this.hour = Math.min(want, this.hour + rate * dt * clamp((want - this.hour) / 0.6, 0.15, 1)); if (this.hour >= 30) this.set(6); }
  /** The hour by how much has been eaten, with a slow clock of its own for whoever dawdles. */
  static by(share: number, seconds: number): number { return Math.min(15.4, Math.max(7 + 8.4 * share, 7 + seconds * 0.075)); }
  /** How bright the salt lies on the shelf, and how far the water there has turned too salty to stay in, 0 to 1. */
  get salt(): number { return this.dry * smooth(10.2, 11.6, this.hour) * smooth(16.2, 14.9, this.hour); }
  get night(): number { return smooth(18.6, 20.2, this.hour) * smooth(29.7, 28.2, this.hour); }
  /** How low and red the sun is. */
  get glow(): number { return Math.max(smooth(16.4, 18.4, this.hour) * smooth(20.4, 19.2, this.hour), smooth(27.8, 28.8, this.hour), smooth(7.4, 6, this.hour)); }
  /** Where the surface is. */
  get level(): number { return TOP - 30 * this.salt - this.ebb; }
}

/** An empty skin on the mud: a roof for anybody who is smaller. */
export interface Husk extends Spot { yaw: number; length: number; /** How far it is tipped up, 0 to 1, and which way it slides. */ tip: number; vx: number; vz: number; /** Whether somebody small lives under it, and seconds until somebody moves in. */ lodger: boolean; wait: number; /** Whether it is lifted off the mud by whoever hides under it, 0 to 1. */ lift: number }
export const husk = (x: number, z: number, yaw: number, length: number, lodger = false): Husk => ({ x, z, yaw, length, tip: 0, vx: 0, vz: 0, lodger, wait: 0, lift: 0 });
/** Skins are light, so the water has swept them together, against the mounds and in long lines. */
export function drifts(L: Lagoon, count: number, seed = 77): Husk[] {
  const rand = rng(seed), out: Husk[] = [], put = (x: number, z: number) => { const length = lerp(14.5, 20, rand()); if (inland(x, z) > -170 || Math.hypot(x, z) > LAGOON * 0.86 || POOLS.some((p) => far(p, { x, z }) < p.r) || beside(L, { x, z })[0] < 4 || out.some((o) => far(o, { x, z }) < 17)) return false; out.push(husk(x, z, 1.2 + (rand() - 0.5) * 1.3 + (rand() < 0.5 ? Math.PI : 0), length, rand() < 0.62)); return true; };
  for (let k = 0; k < 6000 && out.length < count; k++) { if (rand() < 0.6) { const r = L.reefs[Math.floor(rand() ** 1.5 * L.reefs.length)], a = rand() * 6.283, d = r.r + 3 + rand() * 26; put(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d); } else { const x = (rand() - 0.5) * 700, z = rand() * 380 - 20; for (let i = 0; i < 3 && out.length < count; i++) put(x + i * 21 + rand() * 6, z + i * 8 + rand() * 9); } } return out;
}

/** What was under a skin and bolts for the next one. */
export interface Runner extends Spot { yaw: number; left: number; age: number; seed: number; kind: 'proscorpius' | 'diploaspis'; length: number; /** How fast it turns. */ turn: number }
/** Small things that live under empty skins. A nudge sends them running, and within seconds they are under another one. That they lived there is our guess. */
export class Lodgers {
  readonly loose: Runner[] = []; readonly husks: Husk[]; private rand: () => number;
  constructor(husks: Husk[], rand: () => number = Math.random) { this.husks = husks; this.rand = rand; }
  /** Who lives under this one: a small scorpion, or now and then one of the smaller swimmers. */
  kind(h: Husk): Runner['kind'] { return (this.husks.indexOf(h) * 7) % 10 < 3 ? 'diploaspis' : 'proscorpius'; }
  /** Somebody walks into a skin. It tips and slides, and whoever lives under it runs away from them. */
  nudge(h: Husk, from: Spot, push: number): Runner | null {
    const d = far(h, from) || 1, x = (h.x - from.x) / d, z = (h.z - from.z) / d; h.vx = x * push; h.vz = z * push; h.tip = Math.max(h.tip, 0.8); if (!h.lodger) return null; h.lodger = false; h.wait = 24 + this.rand() * 20;
    const yaw = Math.atan2(x, z) + (this.rand() < 0.5 ? -1 : 1) * (0.5 + this.rand() * 0.5), small = this.kind(h) === 'diploaspis', r: Runner = { x: h.x + Math.sin(yaw) * 5, z: h.z + Math.cos(yaw) * 5, yaw, left: 4.4, age: 0, seed: this.rand() * 9, kind: small ? 'diploaspis' : 'proscorpius', length: small ? 2.6 : lerp(2.6, 4, this.rand()), turn: 0 }; this.loose.push(r); return r;
  }
  update(dt: number, me: Spot): void {
    for (const h of this.husks) { h.x += h.vx * dt; h.z += h.vz * dt; h.vx = damp(h.vx, 0, 3.4, dt); h.vz = damp(h.vz, 0, 3.4, dt); h.tip = Math.max(0, h.tip - dt * 0.7); if (!h.lodger && (h.wait -= dt) < 0 && far(h, me) > 110) { h.wait = 30; h.lodger = this.rand() < 0.7; } }
    for (let i = this.loose.length - 1; i >= 0; i--) { const r = this.loose[i]; r.age += dt; r.left -= dt; /* it gets going within a few steps, and runs in curves */ const pace = 10 + 17 * smooth(0.05, 0.45, r.age), d = far(r, me), away = d < 16 ? clamp(wrapAngle(Math.atan2(r.x - me.x, r.z - me.z) - r.yaw) * 4, -1.5, 1.5) : 0; r.turn = damp(r.turn, away + Math.sin(r.age * 3.4 + r.seed) * 1.05, 9, dt); r.yaw += r.turn * dt; r.x += Math.sin(r.yaw) * pace * dt; r.z += Math.cos(r.yaw) * pace * dt; if (r.left <= 0) this.loose.splice(i, 1); }
  }
  /** Catches one near a mouth. */
  snap(p: Spot, reach: number): Runner | null { let best = -1, d = reach; this.loose.forEach((r, i) => { const k = far(r, p); if (k < d) { d = k; best = i; } }); return best < 0 ? null : this.loose.splice(best, 1)[0]; }
}

/** Ceratiocaris that the sinking water has left in a hollow. Too much salt makes them slow. */
export interface Stranded extends Spot { pool: number; yaw: number; length: number; gone: number; flop: number; /** The way it wants to go, how fast it turns, and how hard it is beating right now. */ goal: number; turn: number; kick: number }
export class Strandings {
  readonly list: Stranded[] = []; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  fill(): void { this.list.length = 0; POOLS.forEach((_, i) => { for (let k = 0; k < (i % 3 ? 1 : 2); k++) this.list.push(this.put({ pool: i, x: 0, z: 0, yaw: 0, length: 7, gone: 0, flop: 0, goal: 0, turn: 0, kick: 0 })); }); }
  private put(s: Stranded): Stranded { const p = POOLS[s.pool], a = this.rand() * 6.283, r = this.rand() * p.r * 0.45; Object.assign(s, { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, yaw: this.rand() * 6.283, length: 6 + this.rand() * 2.5, gone: 0, flop: 0, turn: 0, kick: 0 }); s.goal = s.yaw; return s; }
  update(dt: number, me: Spot): void { for (const s of this.list) { const p = POOLS[s.pool]; if (s.gone > 0) { s.gone -= dt; if (s.gone <= 0) { if (far(p, me) < 90) s.gone = 1; else this.put(s); } continue; } s.flop = Math.max(0, s.flop - dt * 1.2); if (far(s, me) < 15 && s.flop <= 0.1) { s.flop = 1; s.goal = Math.atan2(s.x - me.x, s.z - me.z) + (this.rand() - 0.5) * 1.8; }
    // It feels the edge of its hollow coming and curves away from it. If it gets there all the same, it slides along.
    const R = p.r * 0.62, x = s.x - p.x, z = s.z - p.z, d = Math.hypot(x, z) || 1e-3, out = Math.atan2(x, z), off = wrapAngle(s.goal - out); if (d > R * 0.6 && Math.abs(off) < 1.75) s.goal = out + (off < 0 ? -1 : 1) * 1.8;
    s.kick = damp(s.kick, s.flop, s.flop > s.kick ? 14 : 5, dt); s.turn = swing(s.turn, wrapAngle(s.goal - s.yaw), 1.3 + 8 * s.flop, 5 + 75 * s.flop, dt); s.yaw += s.turn * dt; const v = 1 + 15 * s.kick, nx = x + Math.sin(s.yaw) * v * dt, nz = z + Math.cos(s.yaw) * v * dt, n = Math.hypot(nx, nz), k = n > R ? R / n : 1; s.x = p.x + nx * k; s.z = p.z + nz * k; } }
  take(s: Stranded): void { s.gone = 13; }
  near(p: Spot, reach: number): Stranded | null { let best: Stranded | null = null, d = reach; for (const s of this.list) { const k = far(s, p); if (s.gone <= 0 && k < d) { d = k; best = s; } } return best; }
}

export type Mode = 'day' | 'salt' | 'dusk' | 'night' | 'mass';
export interface Fellow extends Spot { /** Set by whoever draws it. */ y: number; up: number; yaw: number; length: number; speed: number; swim: number; feed: number; soft: number; mood: 'go' | 'rake' | 'still' | 'flee'; t: number; gx: number; gz: number; seed: number; /** Turns up only for the great gathering. */ guest: boolean; gone: boolean; /** Seconds until it sheds, or below 0 once it has. */ shed: number; /** Seconds until it dares to go for a hollow. */ raid: number; prize: Stranded | null; vx: number; vz: number; /** How fast it turns, and how hard somebody it touches turns it, both in radians per second. */ turn: number; nudged: number; /** The side it passes mounds on, 0 if none is in its way. */ side: number; /** Whether it is on a long way and swims, and whether it stands where it wanted to go. */ far: boolean; there: boolean }
/** What the crowd is up to, for whoever draws it or feeds on it. */
export type Doing = { what: 'crumbs' | 'shed' | 'robbed'; who: Fellow };
/** How far apart two of them stand in the crowd. */
const ELBOW = 15.5;

/** The grown sea scorpions of the lagoon. By day they rake the mud, at noon they go down to the deep, at dusk they come together to moult. That they came together for it is the leading idea about the crowds of skins. How they went about it is our guess. */
export class Herd {
  readonly list: Fellow[] = []; readonly news: Doing[] = []; /** Where the middle of the crowd is, and where it is going. */ readonly at: Spot = { x: 0, z: 110 }; readonly to: Spot = { x: 0, z: 110 }; private timer = 0; private rand: () => number; private L: Lagoon; private was: Mode = 'day'; /** Seconds of holding still because something big is near. */ hush = 0; /** For how long they run after a charge. */ panic = 0; /** Seconds until a new skin is hard. */ hardens = 34; strand: Strandings | null = null;
  constructor(L: Lagoon, count: number, guests: number, rand: () => number = Math.random) { this.L = L; this.rand = rand; for (let i = 0; i < count + guests; i++) this.list.push({ x: 0, y: 0, z: 0, up: 0, yaw: rand() * 6.283, length: lerp(15.5, 20, rand()), speed: 0, swim: 0, feed: 0, soft: 0, mood: 'go', t: rand() * 3, gx: 0, gz: 0, seed: rand() * 100, guest: i >= count, gone: i >= count, shed: 0, raid: 0, prize: null, vx: 0, vz: 0, turn: 0, nudged: 0, side: 0, far: false, there: false }); }
  /** Where they come together at dusk. */
  static readonly PLACES: Spot[] = [{ x: 20, z: 118 }, { x: -230, z: 118 }, { x: 226, z: 176 }];
  /** Puts everybody down around a place. */
  gather(x: number, z: number, wide = 125): void { Object.assign(this.at, { x, z }); Object.assign(this.to, { x, z }); this.timer = 14; this.hush = this.panic = 0; this.news.length = 0; this.list.forEach((f, i) => { const a = i * 2.4 + this.rand() * 0.5, r = wide * Math.sqrt((i + 0.5) / this.list.length); Object.assign(f, { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, speed: 0, soft: 0, mood: 'go', t: 0, shed: 0, prize: null, swim: 0, up: 0, feed: 0, raid: 4 + this.rand() * 10, gone: f.guest, vx: 0, vz: 0, turn: 0, nudged: 0, side: 0, far: false, there: false }); this.aim(f, wide); f.t = this.rand() * 4; if (i % 2) f.mood = 'rake'; clear(this.L, f, 4); }); }
  private aim(f: Fellow, wide: number): void { for (let k = 0; k < 8; k++) { const a = this.rand() * 6.283, r = wide * Math.sqrt(this.rand()); f.gx = this.at.x + Math.cos(a) * r; f.gz = this.at.z + Math.sin(a) * r; if (beside(this.L, { x: f.gx, z: f.gz })[0] > 7 && this.list.every((o) => o === f || o.gone || Math.hypot(o.gx - f.gx, o.gz - f.gz) > 26)) return; } }
  /** Everybody runs from here. */
  scatter(from: Spot, reach: number, seconds: number): void { for (const f of this.list) { if (f.gone || far(f, from) > reach) continue; f.mood = 'flee'; f.t = seconds * (0.7 + this.rand() * 0.5); const a = Math.atan2(f.x - from.x, f.z - from.z) + (this.rand() - 0.5) * 0.7; f.gx = f.x + Math.sin(a) * 300; f.gz = f.z + Math.cos(a) * 300; f.prize = null; } }

  update(dt: number, mode: Mode, me: Spot & { length: number; shove?: boolean }): { x: number; z: number } {
    if (mode !== this.was) this.turn(mode); this.was = mode; this.timer -= dt; this.hush = Math.max(0, this.hush - dt); this.panic = Math.max(0, this.panic - dt); const push = { x: 0, z: 0 };
    if (mode === 'day' && this.timer <= 0) { this.timer = 20 + this.rand() * 10; const p = Herd.PLACES[Math.floor(this.rand() * 3)], near = Math.hypot(p.x - this.at.x, p.z - this.at.z) < 60; Object.assign(this.to, near ? { x: p.x + (this.rand() - 0.5) * 130, z: p.z + (this.rand() - 0.5) * 90 } : p); }
    const d = Math.hypot(this.to.x - this.at.x, this.to.z - this.at.z), v = Math.min(d / Math.max(dt, 1e-3), mode === 'day' ? 6 : mode === 'mass' ? 24 : 34); if (d > 0.5) { this.at.x += ((this.to.x - this.at.x) / d) * v * dt; this.at.z += ((this.to.z - this.at.z) / d) * v * dt; }
    if (mode === 'mass') { this.mill(dt, me, push); return push; }
    for (const f of this.list) { if (f.gone) continue; this.live(dt, f, mode); } return push;
  }
  private turn(mode: Mode): void {
    if (mode === 'salt') { Object.assign(this.to, { x: (this.rand() - 0.5) * 60, z: -290 }); this.at.x = lerp(this.at.x, this.to.x, 0.6); this.at.z = lerp(this.at.z, this.to.z, 0.6); }
    if (mode === 'dusk' || (mode === 'mass' && this.was !== 'dusk')) { const p = Herd.PLACES.reduce((a, b) => (Math.hypot(a.x - this.at.x, a.z - this.at.z) < Math.hypot(b.x - this.at.x, b.z - this.at.z) ? a : b)); Object.assign(this.to, p); Object.assign(this.at, p); }
    this.list.forEach((f, i) => { if (f.gone) return; if (mode === 'dusk') { this.aim(f, 105); f.mood = 'go'; f.shed = 9 + 17 * ((i * 0.618) % 1); } else if (mode === 'salt') { this.aim(f, 125); f.mood = 'go'; f.t = this.rand() * 3; f.shed = 0; } else if (mode === 'day') { f.shed = 0; f.soft = 0; this.aim(f, 125); f.mood = 'go'; } });
  }
  /** How many are soft now. */ get soft(): number { return this.list.filter((f) => !f.gone && f.soft > 0.15).length; }
  /** Guests come in from all sides. */
  invite(): void { this.list.forEach((f, i) => { if (!f.guest || !f.gone) return; const a = i * 1.9; f.gone = false; f.x = this.at.x + Math.cos(a) * 330; f.z = this.at.z + Math.sin(a) * 260; if (basin(f.x, f.z) < 0.3 && inland(f.x, f.z) > -160) f.z = 380; f.soft = 0; f.up = 0; f.mood = 'go'; }); }

  /** Swings it round towards a heading, at up to `most` radians per second. Whoever it touches turns it as well. */
  private steer(dt: number, f: Fellow, off: number, most: number, force: number): void { /* a small correction is made without haste, or it would shake in a crowd */ const want = off * 0.5 + clamp(f.nudged, -1.5, 1.5) * 0.3; f.turn = swing(f.turn, want, most, force * clamp(Math.abs(want) * 2, 0.3, 1), dt); f.yaw += f.turn * dt; f.nudged = damp(f.nudged, 0, 5, dt); }
  private step(dt: number, f: Fellow, x: number, z: number, pace: number, swim: number): number {
    const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz); f.there = d < (f.there ? 6 : 3); let off = 0;
    if (!f.there) { const to = past(this.L, f, { x, z }, 5, 22 + pace * 0.9, f.side); f.side = to.side; off = wrapAngle(to.way - f.yaw); }
    // It turns in an arc: slowly while it hardly moves, and it always keeps some way on until it has turned.
    this.steer(dt, f, off, Math.min(1.5 + pace * 0.03, 1 + (f.speed / f.length) * 1.6), 5 + pace * 0.12); f.speed = damp(f.speed, f.there ? 0 : pace * clamp(d / 14, 0.25, 1) * Math.max(0.42, Math.cos(off)), 3, dt);
    f.vx = Math.sin(f.yaw) * f.speed; f.vz = Math.cos(f.yaw) * f.speed; f.x += f.vx * dt; f.z += f.vz * dt; clear(this.L, f, 3.5); f.swim = swim; f.up = damp(f.up, swim * (7 + (f.seed % 9)), 1.6, dt); return d;
  }
  private live(dt: number, f: Fellow, mode: Mode): void {
    f.t -= dt; f.feed = f.mood === 'rake' && !this.hush ? 1 : 0;
    if (f.shed > 0 && (mode === 'dusk' || mode === 'night')) { f.shed -= dt; if (f.shed <= 0) { f.shed = -1; f.soft = 1; f.mood = 'still'; this.news.push({ what: 'shed', who: f }); const a = f.yaw + 0.7; f.gx = f.x + Math.sin(a) * f.length * 0.85; f.gz = f.z + Math.cos(a) * f.length * 0.85; } }
    if (f.soft > 0) f.soft = Math.max(0, f.soft - dt / this.hardens);
    if (f.mood === 'flee') { if (f.t <= 0) { f.mood = 'go'; this.aim(f, 125); } this.step(dt, f, f.gx, f.gz, 62, 1); return; }
    if (this.hush > 0 || f.mood === 'still') { this.step(dt, f, f.mood === 'still' && !this.hush ? f.gx : f.x, f.mood === 'still' && !this.hush ? f.gz : f.z, 6, 0); return; }
    if (mode === 'salt' && this.strand && f.seed < 14 && !f.guest) { // the boldest ones go back up for what is left in the hollows
      f.raid -= dt; if (f.raid <= 0 && !f.prize) { const open = this.strand.list.filter((s) => s.gone <= 0 && !this.list.some((o) => o.prize === s)); f.prize = open.length ? open[Math.floor(this.rand() * open.length)] : null; f.raid = 9 + this.rand() * 8; }
      if (f.prize) { if (f.prize.gone > 0) f.prize = null; else { if (this.step(dt, f, f.prize.x, f.prize.z, 34, 1) < 8) { this.strand.take(f.prize); f.prize = null; f.raid = 14 + this.rand() * 10; this.aim(f, 120); f.mood = 'go'; this.news.push({ what: 'robbed', who: f }); } return; } }
    }
    f.far = Math.hypot(this.at.x - f.x, this.at.z - f.z) > (f.far ? 150 : 175); const trek = f.far || mode === 'dusk';
    if (f.mood === 'go') { const d = this.step(dt, f, f.gx, f.gz, trek ? 44 : 15, trek && Math.hypot(f.gx - f.x, f.gz - f.z) > 40 ? 1 : 0); if (d < 6 || (f.t < -9 && !trek)) { f.mood = mode === 'dusk' || mode === 'night' ? 'still' : 'rake'; f.t = 4.5 + this.rand() * 4; if (f.mood === 'still') { f.gx = f.x; f.gz = f.z; } } return; }
    /* while it rakes it creeps along, and sways slowly from side to side */ const sway = f.yaw + 0.042 * Math.sin(f.t * 1.3 + f.seed); this.step(dt, f, f.x + Math.sin(sway) * 9, f.z + Math.cos(sway) * 9, 3, 0); if (Math.floor(f.t * 1.15) !== Math.floor((f.t + dt) * 1.15)) this.news.push({ what: 'crumbs', who: f }); if (f.t <= 0) { this.aim(f, 125); f.mood = 'go'; f.t = 0; }
  }

  /** How many others stand between a place and the open water outside the crowd. */
  depth(p: Spot, self?: Fellow): number { const c = this.middle, d = far(p, c), a = Math.atan2(p.x - c.x, p.z - c.z); let n = 0; for (const f of this.list) { if (f.gone || f === self) continue; const k = far(f, c); if (k < d + 3 || far(f, p) > 58) continue; if (d < 9 || Math.abs(wrapAngle(Math.atan2(f.x - c.x, f.z - c.z) - a)) < 0.95) n++; } return n; }
  /** Where the crowd really is, which lags behind where it is going. */ readonly middle: Spot = { x: 0, z: 0 };
  /** The great gathering: everybody wants to be inside, so those on the rim keep pushing in and the crowd never rests. `push` is what the player feels of it. */
  private mill(dt: number, me: Spot & { length: number; shove?: boolean }, push: Spot): void {
    const here = this.list.filter((f) => !f.gone); let mx = 0, mz = 0, n = 0; for (const f of here) if (far(f, this.at) < 170) { mx += f.x; mz += f.z; n++; } Object.assign(this.middle, n > 6 ? { x: mx / n, z: mz / n } : this.at);
    for (const f of here) {
      f.feed = 0; if (f.soft > 0 && f.shed !== -2) f.soft = Math.max(0, f.soft - dt / this.hardens); if (f.mood === 'flee') { f.t -= dt; if (f.t <= 0) f.mood = 'go'; this.step(dt, f, f.gx, f.gz, 78, 1); continue; }
      const cx = this.at.x - f.x, cz = this.at.z - f.z, d = Math.hypot(cx, cz) || 1; f.far = d > (f.far ? 112 : 130); if (f.far) { this.step(dt, f, this.at.x, this.at.z, 62, 1); continue; }
      // In towards the middle, harder from the rim, and slowly round it.
      const rim = smooth(25, 75, d), pull = 5 + 17 * rim, swirl = 5.5 * Math.sin(f.seed); let ax = (cx / d) * pull + (cz / d) * swirl, az = (cz / d) * pull - (cx / d) * swirl;
      for (const o of here) { if (o === f) continue; const x = f.x - o.x, z = f.z - o.z; if (Math.abs(x) > ELBOW || Math.abs(z) > ELBOW) continue; const k = Math.hypot(x, z) || 0.1; if (k < ELBOW) { const s = (1 - k / ELBOW) * 62; ax += (x / k) * s; az += (z / k) * s; } }
      const x = f.x - me.x, z = f.z - me.z, k = Math.hypot(x, z) || 0.1, room = ELBOW * 0.82; if (k < room) { const s = 1 - k / room; ax += (x / k) * s * (me.shove ? 190 : 62); az += (z / k) * s * (me.shove ? 190 : 62); push.x -= (x / k) * s * (me.shove ? 13 : 46); push.z -= (z / k) * s * (me.shove ? 13 : 46); }
      // Legs carry it forwards far better than sideways, so it turns the way it wants to go, unless it hardly wants to go anywhere.
      const want = Math.hypot(ax, az), s = Math.sin(f.yaw), c = Math.cos(f.yaw), on = ax * s + az * c, by = (ax * c - az * s) * 0.45, fore = on < 0 ? on * 0.6 : on; f.there = want < (f.there ? 9 : 5); this.steer(dt, f, f.there ? 0 : wrapAngle(Math.atan2(ax, az) - f.yaw), Math.min(1.7, 0.7 + f.speed * 0.09), 5);
      f.vx = damp(f.vx, s * fore + c * by, 4, dt); f.vz = damp(f.vz, c * fore - s * by, 4, dt); f.x += f.vx * dt; f.z += f.vz * dt; clear(this.L, f, 4); f.speed = Math.hypot(f.vx, f.vz); f.swim = 0; f.up = damp(f.up, 0, 1.6, dt);
    }
  }
  /** The one with the fewest others around it on the side that looks towards `from`. */
  loner(from: Spot): Fellow | null { const c = this.middle, a = Math.atan2(from.x - c.x, from.z - c.z); let best: Fellow | null = null, most = -1e9; for (const f of this.list) { if (f.gone) continue; const s = Math.cos(Math.atan2(f.x - c.x, f.z - c.z) - a) * far(f, c) - this.depth(f, f) * 9; if (s > most) { most = s; best = f; } } return best; }
}

export interface How { id: string; length: number; cruise: number; stalk: number; lunge: number; sight: number; /** Seconds of drawing back before it lunges, how long it then needs to recover, how far a lunge goes, and how close its claws have to come. */ rear: number; spent: number; run: number; reach: number; tries: number; /** How far off it draws back. */ range: number; /** How fast it can turn as it swims, in radians per second, and how fast it can change that. */ turn: number; force: number }
/** Acutiramus macrophthalmus, 1.25 m, with long toothed claws and eyes that were not very sharp. */
export const GIANT: How = { id: 'acutiramus', length: 125, cruise: 52, stalk: 72, lunge: 265, sight: 300, rear: 1.15, spent: 1.9, run: 215, reach: 17, tries: 3, range: 165, turn: 1.5, force: 3.6 };
/** Dolichopterus, 25 to 30 cm, with spiny walking legs. */
export const LURKER: How = { id: 'dolichopterus', length: 27, cruise: 21, stalk: 33, lunge: 118, sight: 125, rear: 0.75, spent: 1.35, run: 74, reach: 5, tries: 3, range: 50, turn: 2.1, force: 8 };
export type Mood = 'roam' | 'stalk' | 'rear' | 'lunge' | 'spent' | 'search' | 'visit' | 'lift' | 'feed';
export type Event = 'seen' | 'rears' | 'lunges' | 'bite' | 'miss' | 'lost' | 'quit' | 'lifted' | 'put';
export interface Prey extends Spot { length: number; /** Whether it can be made out from where the hunter is. */ plain: boolean; /** How brisk it is: 0 lies still, 1 moves. */ stir: number; /** The player. */ me?: boolean }

/** One that hunts by sight: it comes closer, draws back, and lunges along a straight line. Whoever steps aside in time gets away, and whoever is out of sight is soon given up. */
export class Raider {
  readonly how: How; x = 0; z = 0; yaw = 0; speed = 0; mood: Mood = 'roam'; t = 0; tries = 0; readonly goal: Spot = { x: 0, z: 0 }; private last: Spot = { x: 0, z: 0 }; private unseen = 0; private run = 0; private struck = false; /** How fast it turns, and how hard it is thrusting. */ turn = 0; private thrust = new Follow(); /** Whether it has come to where it lost somebody. */ private near = false; /** How far its claws are stretched out, 0 to 1. */ reach = 0;
  constructor(how: How) { this.how = how; }
  place(x: number, z: number, yaw: number): void { this.x = x; this.z = z; this.yaw = yaw; this.speed = this.turn = 0; this.calm(); }
  calm(): void { this.mood = 'roam'; this.t = this.tries = this.unseen = 0; }
  /** Its mind is on somebody. */ get after(): boolean { return this.mood === 'stalk' || this.mood === 'rear' || this.mood === 'lunge' || this.mood === 'search' || (this.mood === 'spent' && this.tries > 0); }
  get claws(): Spot { const l = this.how.length * 0.52; return { x: this.x + Math.sin(this.yaw) * l, z: this.z + Math.cos(this.yaw) * l }; }
  /** How well it makes somebody out: from 0 to 1 at the moment it sees them. Its eyes are for what moves. */
  sees(p: Prey): boolean { return p.plain && far(p, this) < this.how.sight * lerp(0.45, 1, p.stir) * (p.me ? mode.sight : 1); }
  /** Moves it on the way it points, turning by `off` at most this fast. */
  private swim(dt: number, off: number, most = this.how.turn, force = this.how.force): void { this.turn = swing(this.turn, off, most, force, dt); this.yaw += this.turn * dt; this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; }
  /** It never stops to turn, but swings round in an arc. When it gets to where it was going it swims on until it knows better. */
  private go(dt: number, to: Spot, pace: number): number { const x = to.x - this.x, z = to.z - this.z, L = this.how.length, d = Math.hypot(x, z), off = d < L * 0.4 ? 0 : wrapAngle(Math.atan2(x, z) - this.yaw); this.speed = damp(this.speed, Math.max(pace * Math.cos(off), Math.min(pace, L * 0.34)), 2.6, dt); this.swim(dt, off); return d; }
  private to(m: Mood): void { this.mood = m; this.t = 0; }
  /** Sends it to a skin, to look under it. */
  visit(p: Spot): void { Object.assign(this.goal, { x: p.x, z: p.z }); this.to('visit'); }
  /** Leaves whatever it was doing, and goes for somebody. */
  hunt(): void { this.tries = 0; this.unseen = 0; this.to('stalk'); }
  /** Starts a charge at somebody from wherever it is. */
  charge(): void { this.tries = 0; this.to('rear'); }

  update(dt: number, prey: Prey | null): Event | null {
    const H = this.how, L = H.length; this.t += dt; this.reach = damp(this.reach, this.mood === 'rear' || this.mood === 'lunge' || this.mood === 'lift' ? 1 : 0, this.mood === 'lunge' ? 16 : 5, dt); if (prey?.plain) { this.last.x = prey.x; this.last.z = prey.z; this.unseen = 0; } else this.unseen += dt;
    if (!prey && this.after && this.mood !== 'lunge') this.calm(); const d = prey ? far(prey, this) : 1e9;
    switch (this.mood) {
      case 'roam': this.go(dt, this.goal, H.cruise); if (prey && this.sees(prey)) { this.tries = 0; this.to('stalk'); return 'seen'; } return null;
      case 'stalk': { if (this.unseen > 0.45) { this.to('search'); return null; } const off = wrapAngle(Math.atan2(prey!.x - this.x, prey!.z - this.z) - this.yaw); this.go(dt, prey!, d < H.range * 0.75 ? H.stalk * 0.3 : H.stalk); if (d < H.range && Math.abs(off) < 0.3) { this.to('rear'); return 'rears'; } if (this.t > 14) { this.calm(); return 'quit'; } return null; }
      case 'rear': { // it draws back a little, still turning with its prey, and for the last moment aims at one spot
        this.speed = damp(this.speed, -L * 0.13, 5, dt); const aim = prey?.plain ? prey : this.last; if (this.t < H.rear * mode.warn - locked(0.22, H.rear)) this.swim(dt, wrapAngle(Math.atan2(aim.x - this.x, aim.z - this.z) - this.yaw) * 0.6, 2.6, 16); else { this.turn = damp(this.turn, 0, 14, dt); this.swim(dt, 0, 1e3, 0); } if (this.t >= H.rear * mode.warn) { this.to('lunge'); this.thrust.at = this.speed; this.thrust.speed = 0; this.run = 0; this.struck = false; this.tries++; return 'lunges'; } return null; }
      case 'lunge': { this.speed = this.thrust.to(H.lunge, 28, dt); this.turn = damp(this.turn, 0, 14, dt); const s = this.speed * dt, n = Math.max(1, Math.ceil(s / (H.reach * 0.6))); this.run += s; for (let i = 0; i < n; i++) { this.x += (Math.sin(this.yaw) * s) / n; this.z += (Math.cos(this.yaw) * s) / n; if (prey && !this.struck && far(this.claws, prey) < H.reach + prey.length * 0.22) { this.struck = true; this.to('spent'); return 'bite'; } } if (this.run > H.run) { this.to('spent'); return 'miss'; } return null; }
      case 'spent': this.speed = damp(this.speed, H.cruise * 0.2, 3, dt); this.swim(dt, 0); if (this.t > H.spent * mode.warn) { if (!prey || this.tries >= H.tries) { this.calm(); return prey ? 'quit' : null; } this.to(this.unseen > 0.3 ? 'search' : 'stalk'); } return null;
      case 'search': { /* it glides over the place and looks from side to side */ const near = this.near = (this.near && this.t > dt * 1.5) || far(this, this.last) < L * 0.75; if (near) { this.speed = damp(this.speed, L * 0.07, 2.2, dt); this.swim(dt, 0.45 * Math.sin(this.t * 1.7)); } else this.go(dt, this.last, H.stalk * 0.8); if (prey && this.sees(prey) && this.unseen < 0.1 && this.t > 0.35) { this.to('stalk'); return null; } if (this.t > (near ? 2.6 : 5)) { this.calm(); return 'lost'; } return null; }
      case 'visit': { const d = far(this, this.goal); if (d > L * 0.62) this.go(dt, this.goal, H.cruise * 1.15); else { this.speed = damp(this.speed, 0, 5, dt); const off = wrapAngle(Math.atan2(this.goal.x - this.x, this.goal.z - this.z) - this.yaw); this.swim(dt, off); if (Math.abs(off) < 0.2 || this.t > 6) this.to('lift'); } return null; }
      case 'lift': this.speed = damp(this.speed, 0, 5, dt); this.swim(dt, 0); if (this.t - dt < LOOK && this.t >= LOOK) return 'lifted'; if (this.t > LOOK + HELD) { this.calm(); return 'put'; } return null;
      case 'feed': this.speed = damp(this.speed, 0, 2, dt); this.swim(dt, 0); if (this.t > 4) this.calm(); return null;
    }
  }
}
/** How long the giant feels around a skin before it lifts it, and for how long it is then busy with it. */
export const LOOK = 1.5, HELD = 1.3;

/** The night after a moult. The giant comes up on to the shelf, looks under some of the skins, each time closer to the player, takes somebody and goes. */
export class Vigil {
  phase: 'none' | 'wait' | 'search' | 'take' | 'away' = 'none'; t = 0; left = 0; private wait = 0; /** The skin it is making for. */ next: Husk | null = null; victim: Fellow | null = null;
  /** `wait` until it comes, and how many skins it looks under. */
  begin(wait: number, lifts: number): void { this.phase = 'wait'; this.wait = wait; this.left = lifts; this.t = 0; this.next = null; this.victim = null; this.route = null; }
  stop(): void { this.phase = 'none'; this.next = null; this.victim = null; }
  get on(): boolean { return this.phase === 'search' || this.phase === 'take'; }
  /** The skins it is going to look under, in order. It makes up its mind when it gets here, so whoever then creeps to another one has got away. The one that the player lies under comes last. */ private route: Husk[] | null = null;
  private plan(husks: Husk[], me: Spot, under: Husk | null): Husk[] { const n = this.left - (under ? 1 : 0), near = husks.filter((h) => h !== under && far(h, me) < 130).sort((a, b) => Math.abs(far(a, me) - 48) - Math.abs(far(b, me) - 48)).slice(0, Math.max(0, n)).sort((a, b) => far(b, me) - far(a, me)); return this.left > 0 && under ? [...near, under] : near; }
  /** Returns 'comes' when it sets out. */
  update(dt: number, r: Raider, husks: Husk[], me: Spot, under: Husk | null, herd: Herd): 'comes' | 'takes' | 'gone' | null {
    this.t += dt; if (this.phase === 'wait') { if (this.t > this.wait) { this.phase = 'search'; this.t = 0; return 'comes'; } return null; }
    if (this.phase === 'search' && r.mood === 'roam') { if (far(r, me) > 260) { Object.assign(r.goal, { x: me.x, z: me.z }); return null; } this.route ??= this.plan(husks, me, under); if (this.route.length) { this.next = this.route.shift()!; this.left = this.route.length; r.visit(this.next); this.t = 0; return null; } if (this.t < 7) { Object.assign(r.goal, { x: me.x + Math.sin(this.t * 0.9) * 70, z: me.z + Math.cos(this.t * 0.9) * 70 }); return null; } this.next = null; this.phase = 'take'; this.victim = herd.list.filter((f) => !f.gone && f.soft > 0.1).sort((a, b) => far(a, r) - far(b, r)).find((f) => far(f, me) > 45) ?? null; this.t = 0; }
    if (this.phase === 'take') { if (!this.victim || this.t > 14) { this.phase = 'away'; this.t = 0; return 'gone'; } if (r.mood === 'roam') r.visit(this.victim); if (r.mood === 'lift' && r.t > LOOK * 0.6) { this.phase = 'away'; this.t = 0; return 'takes'; } }
    return null;
  }
}

/** The last night: the giant circles the gathering and charges through its rim, three times. */
export const CHARGES = 3;
export class Siege {
  phase: 'none' | 'gather' | 'circle' | 'charge' | 'after' | 'won' = 'none'; t = 0; charges = 0; private side = 1; private a = 0; long = 11;
  /** How many others have to be round about one that is safe. The crowd gets more ragged with every charge, and the giant pickier. */ get need(): number { return 2 + Math.min(2, this.charges); }
  begin(done = 0): void { this.phase = 'gather'; this.t = 0; this.charges = done; }
  stop(): void { this.phase = 'none'; }
  /** Moves the giant round the crowd. Returns what has just begun. */
  update(dt: number, r: Raider, herd: Herd, ready: boolean): 'circles' | 'charges' | 'regroup' | 'won' | null {
    this.t += dt; const c = herd.middle; if (this.phase === 'gather') { if (ready && this.t > 6) { this.phase = 'circle'; this.t = 0; this.long = 11 * mode.warn; this.a = Math.atan2(r.x - c.x, r.z - c.z); return 'circles'; } return null; }
    if (this.phase === 'circle') { const R = lerp(235, 172, clamp(this.t / this.long)), now = Math.atan2(r.x - c.x, r.z - c.z); this.a = now + this.side * 0.5; Object.assign(r.goal, { x: c.x + Math.sin(this.a) * R, z: c.z + Math.cos(this.a) * R }); if (this.t > this.long && Math.abs(far(r, c) - R) < 70) { this.phase = 'charge'; this.t = 0; r.charge(); return 'charges'; } return null; }
    if (this.phase === 'charge') { if (r.mood === 'spent' || r.mood === 'roam' || this.t > 6) { this.phase = 'after'; this.t = 0; this.charges++; return null; } return null; }
    if (this.phase === 'after') { const a = Math.atan2(r.x - c.x, r.z - c.z); Object.assign(r.goal, { x: c.x + Math.sin(a) * 260, z: c.z + Math.cos(a) * 260 }); if (this.t > 2.6) { this.t = 0; if (this.charges >= CHARGES) { this.phase = 'won'; return 'won'; } this.phase = 'circle'; this.long = ([11, 9, 7][this.charges] ?? 8) * mode.warn; this.side = -this.side; return 'regroup'; } }
    return null;
  }
}
