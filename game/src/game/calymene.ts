import { clamp, damp, lerp } from '../core/noise.ts';
import { exposure, REEFS, REEFS_EDGE, rise, WAY, type Ground, type Reef, type Swell } from './dudley.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * Calymene as rules, with nothing drawn. It walks slowly, and it can roll into a ball. A ball has no legs to hold on with: the slope and the swell take it wherever they go, and that is how it gets about.
 * Known: it rolled up tightly, head to tail. That it let itself be carried that way, what it ate, and every number here are our guess.
 * Sizes: one from Wren's Nest sold with a length of 5.3 cm is the full size here. The smaller sizes are chosen for play. Lengths are cm, times seconds.
 */
export const CALYMENE_STAGES: Stage[] = [{ name: 'Small', length: 1.7, food: 6 }, { name: 'Growing', length: 2.9, food: 6 }, { name: 'Nearly grown', length: 4.2, food: 6 }, { name: 'Full grown', length: 5.3, food: 0 }];
export type P2 = { x: number; z: number };
/** How fast it walks, and how fast the water runs along the bottom at the height of a push. */ export const stroll = (length: number): number => 5.4 * Math.sqrt(length), surge = (length: number): number => 33 + 3 * length;
/** Seconds that it can stay shut, and how fast it breathes in again. */ export const SHUTS = 8, GASPS = 0.3;
/** Pull of a slope, hold of the water on a ball, how far a ball can be leant to one side, and what slows it on the ground. */ export const PULL = 112, CATCH = 2, LEANS = 24, RUB = 7;
/** Half the height of a ball over its length when flat. */ export const RADIUS = 0.17;

export interface Roll { x: number; z: number; /** F: rolled up. */ ball: boolean; /** E: claws in the ground. */ hold: boolean }
export type Word = 'rolls' | 'opens' | 'gasps' | 'swept' | 'lands' | null;
/** The one that is played. */
export class Roller {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; length = 1.7; /** 0 flat to 1 rolled up. */ ball = 0; /** How far it has turned over, in radians. */ spin = 0; grip = false; breath = 1; /** It walks on its own legs, as a share of its full speed. */ go = 0; /** In the air, so to speak: above the ground. */ up = false; /** Ash on its back, which slows it, 0 to 1. */ load = 0; private spent = false; private swept = false; private walk: Ground; /** The top of soft mud, if there is any. */ mud = -1e9;
  constructor(walk: Ground) { this.walk = walk; }
  place(x: number, z: number, length: number): void { Object.assign(this, { x, z, length, vx: 0, vy: 0, vz: 0, ball: 0, spin: 0, breath: 1, grip: false, up: false, spent: false, load: 0 }); this.walk.push(this, length * 0.3); this.y = this.floor; }
  get ground(): number { return this.walk.height(this.x, this.z); } get floor(): number { return Math.max(this.ground, this.mud); } get shut(): boolean { return this.ball > 0.6; } get speed(): number { return Math.hypot(this.vx, this.vz); } get muddy(): boolean { return this.mud > this.ground + 0.3; }
  /** How steep it is, as the height lost over one cm in each direction. */
  slope(): P2 { const s = Math.max(1.1, this.length * 0.4), h = (x: number, z: number) => Math.max(this.mud, this.walk.height(x, z)); return { x: clamp((h(this.x - s, this.z) - h(this.x + s, this.z)) / (2 * s), -1.6, 1.6), z: clamp((h(this.x, this.z - s) - h(this.x, this.z + s)) / (2 * s), -1.6, 1.6) }; }
  update(dt: number, w: Roll, s: Swell): Word {
    const L = this.length, mag = Math.min(1, Math.hypot(w.x, w.z)), k = mag > 0.05 ? 1 / Math.hypot(w.x, w.z) : 0, wx = w.x * k * mag, wz = w.z * k * mag, water = s.flow * s.power * surge(L) * exposure(this.x, this.z, s.flow || 1), G = this.slope(), steep = Math.hypot(G.x, G.z); let out: Word = null;
    if (!w.ball) this.spent = false; const roll = w.ball && !this.spent, was = this.shut; this.ball = clamp(this.ball + (roll ? dt / 0.24 : -dt / 0.32)); if (this.ball > 0.3) { this.breath = Math.max(0, this.breath - dt / SHUTS); if (this.breath <= 0 && roll) { this.spent = true; out = 'gasps'; } } else this.breath = Math.min(1, this.breath + dt * GASPS); if (this.shut !== was && !out) out = was ? 'opens' : 'rolls';
    if (this.shut) {
      this.grip = false; this.go = 0; const q = PULL / (1 + steep * steep), on = this.up ? 0.15 : 1, c = CATCH * (this.up ? 0.6 : 1); this.vx += (G.x * q * on + (WAY.x * water - this.vx * 0.9) * c * (water ? 1 : 0.5) + wx * LEANS) * dt; this.vz += (G.z * q * on + (WAY.z * water - this.vz * 0.9) * c * (water ? 1 : 0.5) + wz * LEANS) * dt;
      const v = this.speed, rub = this.up ? 0 : RUB * dt; if (v > 0) { const f = Math.max(0, v - rub) / v; this.vx *= f; this.vz *= f; } this.load = Math.max(0, this.load - dt * (0.3 + v / 28));
    } else {
      // On its legs. Uphill is slow, and the swell shoves whoever does not hold on.
      const up = mag > 0 ? Math.max(0, -(G.x * wx + G.z * wz) / mag) : 0, pace = stroll(L) * (w.hold ? 0.22 : w.ball && this.spent ? 0.12 : 1) * (1 - 0.66 * this.load) * (this.muddy ? 0.3 : 1) * (1 - this.ball) / (1 + 1.3 * up); this.grip = w.hold && !this.up; const give = this.grip ? 0.02 : 0.4, slip = this.grip ? 0 : (this.mud > -1e8 ? Math.max(0, steep - 1.7) * 6 : Math.max(0, steep - 1.25) * 9) /* in the ash it climbs for its life, so that no step is a dead end */; this.go = damp(this.go, mag * (w.hold ? 0.3 : 1), 7, dt);
      const tx = wx * pace + WAY.x * water * give + G.x * slip, tz = wz * pace + WAY.z * water * give + G.z * slip, h = this.grip ? 11 : 6; this.vx = damp(this.vx, tx, h, dt); this.vz = damp(this.vz, tz, h, dt); const pushed = Math.abs(water) * give > pace * 0.9 && !this.grip; if (pushed && !this.swept && !out) out = 'swept'; this.swept = pushed;
    }
    const v = this.speed, most = 78; if (v > most) { this.vx *= most / v; this.vz *= most / v; } this.x += this.vx * dt; this.z += this.vz * dt; const d = Math.hypot(this.x, this.z), edge = REEFS_EDGE - 8; if (d > edge) { this.x *= edge / d; this.z *= edge / d; } this.bump();
    // Over an edge it sails on for a moment, as anything does under water.
    const f = this.floor; if (this.up) { this.vy = Math.max(-46, this.vy - 95 * dt); this.y += this.vy * dt; if (this.y <= f) { if (this.vy < -14 && !out) out = 'lands'; this.y = f; this.vy = 0; this.up = false; } } else { const fall = (f - this.y) / dt; if (this.shut && fall < this.vy - 95 * dt - 12) { this.up = true; this.vy = clamp(this.vy, -20, 16); this.y += this.vy * dt; } else { this.vy = clamp(fall, -60, 30); this.y = f > this.y ? damp(this.y, f, 24, dt) : f; } }
    if (this.shut) { const go = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); this.spin += (go / (L * RADIUS)) * dt; if (v > 5) this.turn(Math.atan2(this.vx, this.vz), 5 * dt); } else { this.spin = damp(Math.atan2(Math.sin(this.spin), Math.cos(this.spin)), 0, 8, dt); if (mag > 0.1) this.turn(Math.atan2(wx, wz), 4.4 * dt); } return out;
  }
  private turn(to: number, most: number): void { this.yaw += clamp(Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)), -most, most); }
  /** Round stands of stems: what runs into them goes, what runs past them stays. Nothing bounces. */
  private bump(): void { const x = this.x, z = this.z; if (!this.walk.push(this, this.length * 0.2)) return; const nx = this.x - x, nz = this.z - z, n = Math.hypot(nx, nz); if (n < 1e-5) return; const into = (this.vx * nx + this.vz * nz) / n; if (into < 0) { this.vx -= (into * nx) / n; this.vz -= (into * nz) / n; } }
}
const flat = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- small: crumbs that the swell sweeps together
/** A line of crumbs in a trough between two ripples. The swell shakes it over to the next trough and back. What it is made of is our guess: most trilobites of this kind are thought to have lived on small and dead things on the ground. */
export interface Row { x: number; z: number; yaw: number; left: boolean[]; wait: number; shift: number }
export const CRUMBS = 9, ROWS = 6, APART = 1.5, CRUMB = 0.34;
export class Rows {
  readonly list: Row[] = Array.from({ length: ROWS }, () => ({ x: 0, z: 0, yaw: 0, left: new Array(CRUMBS).fill(false), wait: 0, shift: 0 })); private ok: (x: number, z: number) => boolean; private rand: () => number;
  constructor(ok: (x: number, z: number) => boolean = () => true, rand: () => number = Math.random) { this.ok = ok; this.rand = rand; }
  private put(r: Row, me: P2, near: number, far: number): void { for (let k = 0; k < 60; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d, yaw = Math.atan2(-WAY.z, WAY.x) + (this.rand() - 0.5) * 0.5, e = APART * CRUMBS * 0.5; if (Math.hypot(x, z) > REEFS_EDGE - 40 || [-1, 0, 1].some((q) => !this.ok(x + Math.sin(yaw) * e * q, z + Math.cos(yaw) * e * q)) || this.list.some((o) => o !== r && o.left.some(Boolean) && flat(o, { x, z }) < 15)) continue; Object.assign(r, { x, z, yaw, wait: 0, shift: 0 }); r.left.fill(true); return; } r.wait = 1; }
  gather(me: P2): void { for (const r of this.list) r.left.fill(false); this.list.forEach((r, i) => this.put(r, me, i ? 18 : 7, i ? 55 : 9)); }
  /** Where a crumb lies now. */ at(r: Row, i: number): P2 { const u = (i - (CRUMBS - 1) / 2) * APART, side = Math.sin(i * 2.7 + r.x) * 0.35 + r.shift * (1 + 0.3 * Math.sin(i * 4.1)); return { x: r.x + Math.sin(r.yaw) * u + WAY.x * side, z: r.z + Math.cos(r.yaw) * u + WAY.z * side }; }
  update(dt: number, s: Swell, me: P2): void { for (const r of this.list) { r.shift = s.lean * 2.6; if (!r.left.some(Boolean)) { if ((r.wait += dt) > 2) this.put(r, me, 20, 50); } else if (flat(r, me) > 95) this.put(r, me, 30, 60); } }
  /** Takes the crumbs under its mouth. While the water runs they fly about, and it finds none. */
  nibble(m: P2, reach: number, s: Swell): number { if (Math.abs(s.flow) > 0.45) return 0; let n = 0; for (const r of this.list) if (flat(r, m) < APART * CRUMBS) for (let i = 0; i < CRUMBS; i++) if (r.left[i] && flat(this.at(r, i), m) < reach) { r.left[i] = false; n++; } return n; }
  closest(p: P2): P2 | null { let best: P2 | null = null, d = 1e9; for (const r of this.list) for (let i = 0; i < CRUMBS; i++) { if (!r.left[i]) continue; const q = this.at(r, i), k = flat(q, p); if (k < d) { d = k; best = q; } } return best; }
}
/** A young Phragmoceras that lets itself drift over a small one and reaches down. That they ate trilobites is made up, here as in the life of Phragmoceras itself. */
export type Reach = 'came' | 'over' | 'got' | 'slid' | 'missed' | 'left';
export class Reacher {
  x = 0; z = 0; /** How high it hangs. */ y = 14; yaw = 0; /** How far its arms are down, 0 to 1. */ down = 0; mood: 'away' | 'comes' | 'over' | 'leaves' = 'away'; timer = 9; private tries = 0; private aim = { x: 0, z: 0 }; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  reset(wait = 14): void { this.mood = 'away'; this.timer = wait; this.down = 0; this.tries = 0; } get near(): boolean { return this.mood === 'comes' || this.mood === 'over'; } get level(): number { return this.mood === 'over' ? 1 : this.mood === 'comes' ? 0.45 : 0; }
  private off(seconds: number): void { this.mood = 'leaves'; this.timer = seconds; }
  /** `safe`: between stems, where its arms do not reach. */
  update(dt: number, me: P2 & { shut: boolean; safe: boolean; length: number }, s: Swell, open: boolean): Reach | null {
    this.timer -= dt; const d = flat(this, me), c = s.flow * s.power * 13; if (this.mood === 'away') { this.down = 0; if (!open || this.timer > 0) return null; const a = this.rand() * 6.283; this.x = me.x + Math.cos(a) * 62; this.z = me.z + Math.sin(a) * 62; this.y = 16; this.tries = 0; this.mood = 'comes'; this.timer = 26; return 'came'; }
    const to = this.mood === 'leaves' ? { x: this.x * 2 - me.x, z: this.z * 2 - me.z } : this.mood === 'over' ? this.aim : me, e = flat(this, to) || 1, v = this.mood === 'leaves' ? 15 : this.mood === 'over' ? Math.min(20, e * 7) : Math.min(13, e * 2); this.x += ((to.x - this.x) / e) * v * dt + (this.mood === 'over' ? 0 : WAY.x * c * dt); this.z += ((to.z - this.z) / e) * v * dt + (this.mood === 'over' ? 0 : WAY.z * c * dt); const yaw = Math.atan2(to.x - this.x, to.z - this.z); if (e > 1.5) this.yaw += clamp(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), -2.4 * dt, 2.4 * dt); this.y = damp(this.y, this.mood === 'over' ? lerp(7, 3.4, this.down) : this.mood === 'leaves' ? 20 : clamp(d * 0.3 + 6, 7, 16), 3, dt); this.down = damp(this.down, this.mood === 'over' ? 1 : 0, 2.2, dt);
    if (this.mood === 'leaves') { if (d > 75 || this.timer < 0) { const n = this.timer; this.reset(26 * mode.peace + Math.max(0, n)); } return null; }
    if (this.mood === 'comes') { if (!open || this.timer < 0 || (me.safe && d < 12)) { this.off(8); return 'left'; } if (d < 6.5) { this.mood = 'over'; this.timer = 1.15 * mode.warn; this.aim = { x: me.x, z: me.z }; return 'over'; } return null; }
    // It follows for the first part, and then reaches down on one spot.
    if (this.timer > 0.4) { this.aim.x = me.x; this.aim.z = me.z; } if (this.timer > 0) return null; const hit = flat(this, me) < 2.6 + me.length * 0.4; if (hit && !me.shut && !me.safe) { this.off(9); return 'got'; } if (++this.tries >= 2) { this.off(8); return hit ? 'slid' : 'missed'; } this.mood = 'comes'; return hit ? 'slid' : 'missed';
  }
}

// ---------------------------------------------------------------- growing: green film on the steps of a reef
/** A way up one side of a reef, which the swell runs up and down. */
export interface Flank { reef: Reef; /** Which way is up. */ ux: number; uz: number; foot: P2 }
/** All the ways up that are free of stems and face the swell on one side or the other. */
export function flanks(g: Ground, wide = 3.4, most = 0.85): Flank[] { const out: Flank[] = []; for (const o of REEFS) for (const s of [1, -1]) for (let a = -most; a <= most + 1e-6; a += 0.06) { const t = Math.atan2(WAY.z * s, WAY.x * s) + a, ux = -Math.cos(t), uz = -Math.sin(t); let far = o.r * 1.3; while (far > 20 && rise(o.x - ux * far, o.z - uz * far) < 0.04) far -= 2; const foot = { x: o.x - ux * far, z: o.z - uz * far }; if (Math.hypot(foot.x, foot.z) > REEFS_EDGE - 40) continue; const top = (d: number) => g.height(foot.x + ux * d, foot.z + uz * d); /* it has to be a way up, and not the dip before the next reef */ if (top(42) - top(0) < 24 || top(24) - top(0) < 8) continue; let free = true; for (let d = -14; d < 54 && free; d += 3) { const x = foot.x + ux * d, z = foot.z + uz * d; if (g.near(x, z).some((c) => g.stands.includes(c) && Math.hypot(c.x - x, c.z - z) < c.r * 0.86 + wide)) free = false; } if (free) out.push({ reef: o, ux, uz, foot }); } return out; }
/** Whether the swell runs nearly straight up it and no step is too high. On slopes that lie aslant a careful test player never reached the top; on those left here it always does. */
const kind = (g: Ground, f: Flank): boolean => { if (Math.abs(f.ux * WAY.x + f.uz * WAY.z) < 0.87 || f.reef === REEFS[5]) return false; for (let d = 0; d < 46; d += 1.5) if (Math.abs(g.height(f.foot.x + f.ux * (d + 1.5), f.foot.z + f.uz * (d + 1.5)) - g.height(f.foot.x + f.ux * d, f.foot.z + f.uz * d)) > 14) return false; return true; };
/** Whether the way there leads over low ground, and not over another reef. */
const level = (g: Ground, a: P2, b: P2): boolean => { const from = Math.max(g.height(a.x, a.z), g.height(b.x, b.z)) + 9; for (let u = 0.1; u < 0.95; u += 0.1) if (g.height(lerp(a.x, b.x, u), lerp(a.z, b.z, u)) > from) return false; return true; };
export interface Film { x: number; z: number; left: number; r: number }
export const FILMS = 4, GRAZE = 1.25, TRAIL = [6, 18, 30, 42];
export class Slopes {
  readonly list: Film[] = Array.from({ length: FILMS * 2 }, () => ({ x: 0, z: 0, left: 0, r: 4 })); ways: Flank[]; private rand: () => number; readonly on: (Flank | null)[] = [null, null]; private g: Ground; constructor(g: Ground, rand: () => number = Math.random) { this.g = g; this.ways = flanks(g).filter((f) => kind(g, f)); this.rand = rand; }
  private put(n: number, me: P2, near: number, far: number): void { const other = this.on[1 - n], l = this.ways.filter((w) => { const d = flat(w.foot, me); return d > near && d < far && (!other || flat(other.foot, w.foot) > 34) && level(this.g, me, w.foot); }), w = l.length ? l[Math.floor(this.rand() * l.length)] : this.ways.filter((q) => !other || flat(other.foot, q.foot) > 34).reduce((a, b) => (flat(a.foot, me) < flat(b.foot, me) ? a : b)); this.on[n] = w; for (let i = 0; i < FILMS; i++) { const side = (this.rand() - 0.5) * 3, f = this.list[n * FILMS + i]; f.x = w.foot.x + w.ux * TRAIL[i] - w.uz * side; f.z = w.foot.z + w.uz * TRAIL[i] + w.ux * side; f.left = 1; } }
  gather(me: P2): void { this.on[0] = this.on[1] = null; this.put(0, me, 12, 75); this.put(1, me, 30, 150); }
  private stuck = 0; private skip = -1;
  /** Where the arrow leads: to the patch itself, or first to the foot of its slope, for whoever comes from the side. */ lead(p: P2): P2 | null { const f = this.closest(p), w = f && this.on[Math.floor(this.list.indexOf(f) / FILMS)]; if (!f || !w) return f; const x = p.x - w.foot.x, z = p.z - w.foot.z, up = x * w.ux + z * w.uz, side = Math.abs(z * w.ux - x * w.uz), far = flat(f, p); return side > 11 && up > -6 && far > 9 ? { x: w.foot.x - w.ux * 7, z: w.foot.z - w.uz * 7 } : f; }
  update(me: P2, dt = 0): void { /* Whoever gets nowhere for a while is sent to the other slope. */ if ((this.stuck += dt) > 26) { const f = this.closest(me), n = f ? Math.floor(this.list.indexOf(f) / FILMS) : 0; this.stuck = 0; this.skip = n; if (this.list.slice((1 - n) * FILMS, (1 - n) * FILMS + FILMS).every((q) => q.left <= 0)) this.put(1 - n, me, 24, 130); } for (const n of [0, 1]) { const mine = this.list.slice(n * FILMS, n * FILMS + FILMS); if (mine.every((f) => f.left <= 0 && flat(f, me) > 14) || mine.every((f) => flat(f, me) > 190)) this.put(n, me, 24, 130); } }
  /** The lowest one left on the nearest way up. */ closest(p: P2): Film | null { let best: Film | null = null, d = 1e9; for (const [i, f] of this.list.entries()) { if (f.left <= 0) continue; const k = flat(f, p) + (Math.floor(i / FILMS) === this.skip ? 1e5 : 0); if (k < d) { d = k; best = f; } } return best; }
  /** Scraping the stone: only while it stands. Returns what it got. */ graze(dt: number, p: P2, length: number, still: boolean): number { const f = this.list.find((q) => q.left > 0 && flat(q, p) < q.r + length * 0.35); if (!f || !still) return 0; const n = Math.min(f.left, dt / GRAZE); this.stuck = 0; this.skip = -1; f.left = f.left - n < 1e-4 ? 0 : f.left - n; return n; }
}

// ---------------------------------------------------------------- nearly grown: a feast that others hold
/** A bigger trilobite, Dalmanites, at a dead animal. It shoves smaller ones off. That trilobites fought over food is our guess. */
export interface Guest { x: number; z: number; yaw: number; length: number; /** Seconds for which it stays away. */ away: number; vx: number; vz: number; /** How far it has turned over. */ over: number; push: number; seat: number }
export type FeastWord = 'shoved' | 'bowled' | 'weak' | 'back' | 'empty';
export const GUESTS = 3, HARD = 25, HELPINGS = 3, BITES = 0.62, KEEP = 8;
export class Feast {
  x = 0; z = 0; yaw = 0; left = 0; way: Flank | null = null; readonly guests: Guest[]; private ways: Flank[]; private rand: () => number; private told = 0; private gone = 0; private g: Ground;
  constructor(g: Ground, rand: () => number = Math.random) { this.g = g; this.ways = flanks(g, 5, 0.6).filter((w) => this.gap(w) > 0 && [0, 2, 3].includes(REEFS.indexOf(w.reef)) && !(w.reef === REEFS[0] && w.foot.z < -100)); /* the other slopes have hollows in which a ball comes to rest */ this.rand = rand; this.guests = Array.from({ length: GUESTS }, (_, i) => ({ x: 0, z: 0, yaw: 0, length: [6.4, 5.6, 6], away: 0, vx: 0, vz: 0, over: 0, push: 0, seat: i * 2.094 + 0.5 })).map((o, i) => ({ ...o, length: [6.4, 5.6, 6][i] })); }
  /** How far out from the foot of a slope there is room for a dead animal among the corals, or 0 if there is none. */ private gap(w: Flank): number { for (let d = 7; d <= 17; d += 2) { const x = w.foot.x - w.ux * d, z = w.foot.z - w.uz * d; if (!this.g.near(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < c.r + (c.h > 3 ? 7.5 : 5))) return d; } return 0; }
  place(me: P2, near: number, far: number): void { const ok = this.ways.filter((w) => w !== this.way), l = ok.filter((w) => { const d = flat(w.foot, me); return d > near && d < far && level(this.g, me, w.foot); }), w = l.length ? l[Math.floor(this.rand() * l.length)] : ok.reduce((a, b) => (Math.abs(flat(a.foot, me) - near) < Math.abs(flat(b.foot, me) - near) ? a : b)); this.way = w; const gap = this.gap(w); this.x = w.foot.x - w.ux * gap; this.z = w.foot.z - w.uz * gap; this.yaw = Math.atan2(w.ux, w.uz) + 1.5; this.left = HELPINGS; this.gone = 0; this.guests.forEach((o, i) => { o.seat = Math.atan2(w.uz, w.ux) + [-0.8, 0.8, 3][i]; o.away = 0; o.vx = o.vz = o.over = o.push = 0; o.x = this.x + Math.cos(o.seat) * 5.2; o.z = this.z + Math.sin(o.seat) * 5.2; o.yaw = Math.atan2(this.x - o.x, this.z - o.z); }); }
  /** Nobody who would mind is at the table. */ get free(): boolean { return this.guests.every((o) => o.away > 0); } get start(): P2 { const w = this.way!; return { x: w.foot.x + w.ux * 34, z: w.foot.z + w.uz * 34 }; }
  /** The way to the slope above the table, round whoever sits there. */ lead(p: P2): P2 { const w = this.way!, x = p.x - w.foot.x, z = p.z - w.foot.z, up = x * w.ux + z * w.uz, side = z * w.ux - x * w.uz, s = side < 0 ? -15 : 15; return up < 3 || Math.abs(side) > 24 && up < 14 ? { x: w.foot.x + w.ux * 8 - w.uz * s, z: w.foot.z + w.uz * 8 + w.ux * s } : this.start; }
  update(dt: number, r: Roller): FeastWord | null {
    let out: FeastWord | null = null; this.told = Math.max(0, this.told - dt); if (this.left <= 0) { if ((this.gone += dt) > 3.5) this.place(r, 70, 210); }
    const near = flat(this, r); /* A ball that comes roughly their way is drawn into the hollow where they sit, so that a near miss is a hit. */ if (r.shut && this.left > 0 && near < 34 && near > 3 && r.speed > 9) { const a = Math.atan2(this.x - r.x, this.z - r.z), b = Math.atan2(r.vx, r.vz), c = Math.atan2(Math.sin(a - b), Math.cos(a - b)), v = r.speed; if (Math.abs(c) < 1.05) { const t = b + clamp(c, -2.6 * dt, 2.6 * dt); r.vx = Math.sin(t) * v; r.vz = Math.cos(t) * v; } } for (const o of this.guests) {
      const was = o.away; o.away = Math.max(0, o.away - dt); if (was > 0 && o.away <= 0 && near < 20 && this.left > 0) out ??= 'back'; const d = flat(o, r), wide = o.length * 0.36 + r.length * (r.shut ? 0.2 : 0.34), through = r.shut && o.away <= 0 && near < 5 && r.speed > HARD * 0.8; if (d < wide || through) {
        const nx = (o.x - r.x) / (d || 1), nz = (o.z - r.z) / (d || 1), v = r.vx * nx + r.vz * nz; if (through || r.shut && v > HARD * (o.away > 0 ? 0.6 : 1)) { const v = r.speed; for (const q of this.guests) { const e = flat(q, r); if (q !== o && e > 13) continue; const k = q === o ? 1 : 0.55, a = Math.atan2(q.z - r.z, q.x - r.x); q.vx += Math.cos(a) * v * 1.25 * k; q.vz += Math.sin(a) * v * 1.25 * k; q.away = KEEP + this.rand() * 2; if (q === o) q.over = 6.283; } r.vx *= 0.55; r.vz *= 0.55; out = 'bowled'; }
        else { r.x = o.x - nx * wide; r.z = o.z - nz * wide; if (v > 0) { r.vx -= nx * v; r.vz -= nz * v; } if (r.shut && v > 8 && this.told <= 0) { this.told = 4; out ??= 'weak'; } }
      }
      // Whoever comes to the table on foot is shoved off.
      if (o.away <= 0 && !r.shut && near < 8.5 && d < 7.5 && this.left > 0) o.push = Math.min(1, o.push + dt / 0.5); else o.push = Math.max(0, o.push - dt * 2); if (o.push >= 1) { o.push = 0; const k = near || 1; r.vx += ((r.x - this.x) / k) * 46; r.vz += ((r.z - this.z) / k) * 46; out = 'shoved'; }
      o.vx = damp(o.vx, 0, 2.6, dt); o.vz = damp(o.vz, 0, 2.6, dt); o.over = Math.max(0, o.over - dt * 7); const a = o.seat, out_ = o.away > 1.6 ? 26 : 5.2, tx = o.push > 0.1 ? r.x : this.x + Math.cos(a) * out_, tz = o.push > 0.1 ? r.z : this.z + Math.sin(a) * out_, e = Math.hypot(tx - o.x, tz - o.z), v = Math.min(o.away > 0 ? 9 : 7, e * 2) * (o.over > 0 ? 0 : 1); if (e > 0.3) { o.x += ((tx - o.x) / e) * v * dt; o.z += ((tz - o.z) / e) * v * dt; } o.x += o.vx * dt; o.z += o.vz * dt; const want = e > 1.5 && v > 1 ? Math.atan2(tx - o.x, tz - o.z) : Math.atan2(this.x - o.x, this.z - o.z); o.yaw += clamp(Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw)), -3 * dt, 3 * dt);
    } return out;
  }
  /** Eats, if it stands at the table. */ eat(dt: number, r: Roller): number { if (r.ball > 0.2 || this.left <= 0 || flat(this, r) > 5.4) return 0; const n = Math.min(this.left, BITES * dt); this.left = this.left - n < 1e-4 ? 0 : this.left - n; return n; }
}

// ---------------------------------------------------------------- the last chapter
/** The three reefs that still stand out of the mud, in the order of the way, and how high the mud comes. */
export const ISLES = [REEFS[3], REEFS[2], REEFS[0]], MUD = { from: -14, flood: 7, most: 9 }, /** Slower than this, a ball sinks in, and how many seconds that takes. */ SKIM = 15, SINKS = 1.1;
export type FallWord = 'dark' | 'floods' | 'crosses' | 'landed' | 'mired' | 'laden' | 'done';
/**
 * Ash falls from the sky, and everything low turns to soft mud. Legs sink in it. A ball with enough speed rolls across, so the way from reef to reef is down one slope and over, with a push of the swell behind.
 * Ten thin beds of ash lie in this rock. That one of them smothered these reefs, and that anybody rolled away from it, is our guess: breaks in the reefs are put down to a deepening sea.
 */
export class Ashfall {
  isle = 0; phase: 'falls' | 'flees' | 'done' = 'falls'; time = 0; level = MUD.from; /** How thick the ash comes down, 0 to 1. */ thick = 0; /** How far it has sunk in. */ deep = 0; readonly news: FallWord[] = []; /** How often it sank in on this stretch. Each time the mud lets it live a little longer. */ private tries = 0; /** Help is for those who stop and look before they set off again, not for whoever just holds the key. */ private rested = 0; private get mercy(): number { return this.rested > 0.45 ? this.tries : 0; } private over = false; private laden = false;
  /** Where the way down to the next reef starts, for the arrow. */
  get next(): Reef { return ISLES[Math.min(this.isle + 1, ISLES.length - 1)]; } get home(): Reef { return ISLES[this.isle]; }
  get goal(): P2 { const n = this.next, h = this.home; if (this.isle >= ISLES.length - 1) return { x: h.x, z: h.z }; return { x: n.x, z: n.z }; }
  get progress(): number { return this.phase === 'done' ? 1 : clamp(this.isle / ISLES.length + (this.over ? 0.15 : 0)); } get crossing(): boolean { return this.over && !this.shallow; } /** Firm ground is close under the mud, and legs can find it. */ shallow = false;
  begin(r: Roller, fresh = true): void { const o = this.home; if (fresh) { this.isle = this.tries = 0; this.time = 0; this.level = MUD.from; this.phase = 'falls'; this.thick = 0; } this.deep = this.rested = 0; this.over = false; const h = ISLES[this.isle], end = this.isle === ISLES.length - 1, n = end ? ISLES[this.isle - 1] : this.next, d = flat(h, n) || 1, k = fresh ? 0 : h.r * (end ? 0.6 : 0.25); void o; r.place(h.x + ((n.x - h.x) / d) * k, h.z + ((n.z - h.z) / d) * k, r.length); r.mud = this.level; r.y = r.floor; }
  update(dt: number, r: Roller): void {
    if (this.phase === 'done') { this.thick = damp(this.thick, 0.35, 0.5, dt); return; } const was = this.time; this.time += dt; if (was < 1.5 && this.time >= 1.5) this.news.push('dark'); this.thick = damp(this.thick, 1, 0.35, dt);
    this.level = Math.min(MUD.most, this.time < 9 ? lerp(MUD.from, MUD.flood, clamp((this.time - 2) / 7)) : this.level + dt * 0.07); if (this.phase === 'falls' && this.time > 7) { this.phase = 'flees'; this.news.push('floods'); } r.mud = this.level;
    if (!r.shut) r.load = Math.min(1, r.load + dt * this.thick / 13); if (r.load > 0.7 && !this.laden) { this.laden = true; this.news.push('laden'); } else if (r.load < 0.2) this.laden = false;
    if (!this.over && !r.shut) this.rested += dt; this.shallow = r.muddy && r.mud - r.ground < 3.6; if (r.muddy && !r.up && !this.shallow) { if (!this.over) { this.over = true; this.news.push('crosses'); } this.deep = clamp(this.deep + dt * (r.shut ? Math.max(-1, 1 - r.speed / SKIM) * 1.4 : 1) / (SINKS + 0.55 * Math.min(4, this.mercy))); } else this.deep = Math.max(0, this.deep - dt * 1.6);
    if (this.over && r.shut && this.mercy > 0 && r.speed > 6) { /* Whoever sank before is helped to keep to the way, if they were on it. */ const g = this.goal, v = r.speed, b = Math.atan2(r.vx, r.vz), e = Math.atan2(g.x - r.x, g.z - r.z) - b, c = Math.atan2(Math.sin(e), Math.cos(e)), t = b + (Math.abs(c) < 0.75 ? c : 0) * Math.min(1, 0.6 * Math.min(4, this.mercy) * dt); r.vx = Math.sin(t) * v; r.vz = Math.cos(t) * v; }
    if (this.deep >= 1) { this.tries++; this.news.push('mired'); this.begin(r, false); return; }
    for (let i = this.isle + 1; i < ISLES.length; i++) if (!r.muddy && flat(r, ISLES[i]) < ISLES[i].r * 1.05 && r.ground > this.level + 3) { this.isle = i; this.over = false; this.tries = 0; this.news.push('landed'); } if (this.over && !r.muddy && r.ground > this.level + 3) this.over = false;
    if (this.isle === ISLES.length - 1 && flat(r, this.home) < this.home.r * 0.42) { this.phase = 'done'; this.news.push('done'); }
  }
}
