import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { ARM_END, armAt, armZ, brink, type Bed, type Hands } from './flood.ts';
import { locked, mode } from './mode.ts';

/**
 * The side arm of the river and what lives in it: weed, shoals of young fish, small shrimps, a school of young Acanthostega, and a Holoptychius that hunts them all.
 * Every life on the plain shares it. Lengths are cm, times are seconds. No graphics here.
 */
export interface Weed { x: number; z: number; r: number }
/** Patches of weed along both banks of the arm. A small animal that keeps still in one is out of sight. */
export const WEED: Weed[] = Array.from({ length: 13 }, (_, i) => { const x = -430 + i * 68, side = i % 2 ? 1 : -1, r = 30 + (i * 7) % 13; return { x, z: armZ(x) + side * (58 + (i * 29) % 34), r }; });
export const weedAt = (x: number, z: number): Weed | null => { for (const w of WEED) if (Math.hypot(w.x - x, w.z - z) < w.r) return w; return null; };
export const nearestWeed = (x: number, z: number): Weed => WEED.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) - a.r < Math.hypot(b.x - x, b.z - z) - b.r ? a : b));

/** Anybody that small animals look out for. */
export interface Neighbour { x: number; y: number; z: number; L: number; speed: number; /** In the open, and not one of us. */ seen: boolean; /** Moves without a stir. */ soft?: boolean }

/** An animal that swims freely between the bed and the surface. */
export class Swimmer {
  x = 0; y = 0; z = 0; yaw = 0; L = 15; speed = 0; turn = 0; climb = 0; stamina = 1; dashing = false; snap = 0; depth = 0; /** Speed left over from a dart, in cm a second. */ rush = 0;
  /** Lengths a second when it swims, and how many times that when it dashes. */ pace = 1.2; burst = 2.1; private bed: Bed;
  constructor(bed: Bed) { this.bed = bed; }
  put(x: number, z: number, yaw: number, L: number, level = 0): void { Object.assign(this, { x, z, yaw, L, speed: 0, turn: 0, climb: 0, stamina: 1, dashing: false, snap: 0, rush: 0 }); this.y = clamp(this.bed(x, z) + L * 0.6, this.low, Math.max(this.low, level - L * 0.12)); }
  get low(): number { return this.bed(this.x, this.z) + this.L * 0.1; }
  get mouth(): { x: number; y: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.L * 0.46, y: this.y, z: this.z + Math.cos(this.yaw) * this.L * 0.46 }; }
  /** `slow` below 1 holds it back; `push` is what the current adds, in cm a second. */
  update(dt: number, h: Hands, level: number, slow = 1, push = { x: 0, z: 0 }, shallow = 0.16): void {
    const L = this.L, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : this.yaw, need = wrapAngle(want - this.yaw); this.snap = Math.max(0, this.snap - dt);
    this.dashing = h.dash && hard > 0.1 && this.stamina > (this.dashing ? 0 : 0.25); this.stamina = clamp(this.stamina + dt * (this.dashing ? -1 / 1.8 : 1 / 3.6)); this.turn = damp(this.turn, clamp(need * 6, -4.2, 4.2), 10, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt);
    this.speed = damp(this.speed, L * this.pace * hard * slow * (this.dashing ? this.burst : 1) * (Math.abs(need) > 1.4 ? 0.4 : 1), this.dashing ? 6 : 3.5, dt); this.rush *= Math.exp(-3.4 * dt); if (this.rush < L * 0.05) this.rush = 0;
    const v = this.speed + this.rush + (this.snap > 0.44 ? L * 1.6 : 0), dx = (Math.sin(this.yaw) * v + push.x) * dt, dz = (Math.cos(this.yaw) * v + push.z) * dt, room = (x: number, z: number) => level - this.bed(x, z) > L * shallow || this.bed(x, z) <= this.bed(this.x, this.z);
    // Where the water gets too shallow it slides along the bank.
    if (room(this.x + dx, this.z + dz)) { this.x += dx; this.z += dz; }
    else {
      const way = Math.atan2(dx, dz), step = Math.hypot(dx, dz) * 0.75, far = L * 0.7, deep = (a: number) => level - this.bed(this.x + Math.sin(a) * far, this.z + Math.cos(a) * far), side = deep(way + 1.2) >= deep(way - 1.2) ? 1 : -1;
      const free = [0.5, 1, 1.5, 1.9].flatMap((a) => [way + a * side, way - a * side]).find((a) => room(this.x + Math.sin(a) * step, this.z + Math.cos(a) * step)); if (free === undefined) this.speed *= 0.5; else { this.x += Math.sin(free) * step; this.z += Math.cos(free) * step; }
    }
    this.depth = level - this.bed(this.x, this.z); const low = this.low, top = Math.max(low, level - L * 0.09), was = this.y, up = h.rise ? 1 : h.sink ? -1 : 0; this.y = clamp(this.y + up * L * 1.1 * dt, low, top); this.climb = damp(this.climb, (this.y - was) / Math.max(dt, 1e-4) / L, 7, dt); if (h.snap && this.snap <= 0) this.snap = 0.6;
  }
}

export interface Fry { x: number; y: number; z: number; yaw: number; turn: number; speed: number; length: number; shoal: number; gone: number; fear: number; seed: number }
export interface Shoal { x: number; z: number; y: number; goal: { x: number; z: number }; wait: number; scared: number }
/** Where shoals may go: `spot` picks the next place. */
export interface Range { spot(r: () => number): { x: number; z: number }; /** Share of the depth at which they swim. */ high: number }
export const IN_ARM: Range = { spot: (r) => { const w = WEED[Math.floor(r() * WEED.length)], a = r() * 6.28; return { x: w.x + Math.sin(a) * (w.r + 6), z: w.z + Math.cos(a) * (w.r + 6) }; }, high: 0.4 };
/** Shoals of small fish. Each keeps with its own, shies from whatever comes fast, and forgets a slow shape among the weed. */
export class Shoals {
  fish: Fry[] = []; shoals: Shoal[] = []; private rand: () => number; private bed: Bed; private range: Range; private clock = 0; /** How far off, in lengths of the hunter, a fast and a slow one is noticed. */ wary: [number, number] = [2.6, 0.2];
  constructor(bed: Bed, count: number, each: number, length: [number, number], range: Range = IN_ARM, seed = 5) {
    this.bed = bed; this.range = range; this.rand = rng(seed); for (let s = 0; s < count; s++) { const p = range.spot(this.rand); this.shoals.push({ ...p, y: 0, goal: range.spot(this.rand), wait: this.rand() * 8, scared: 0 }); for (let i = 0; i < each; i++) this.fish.push({ x: p.x + (this.rand() - 0.5) * 20, y: bed(p.x, p.z) + 8, z: p.z + (this.rand() - 0.5) * 20, yaw: this.rand() * 6.28, turn: 0, speed: 0, length: lerp(...length, this.rand()), shoal: s, gone: 0, fear: 0, seed: this.rand() * 6.28 }); }
  }
  near(p: { x: number; y: number; z: number }, open = true): Fry | null { let best: Fry | null = null, d = 1e9; for (const f of this.fish) { if (f.gone > 0 && open) continue; const k = Math.hypot(f.x - p.x, (f.y - p.y) * 1.5, f.z - p.z); if (k < d) { d = k; best = f; } } return best; }
  /** Takes the first one within reach of a mouth. */
  take(m: { x: number; y: number; z: number }, reach: number, most = 1): number { let n = 0; for (const f of this.fish) { if (f.gone > 0 || n >= most) continue; if (Math.hypot(f.x - m.x, (f.y - m.y) * 0.8, f.z - m.z) < reach + f.length * 0.45) { f.gone = 14 + this.rand() * 8; n++; this.shoals[f.shoal].scared = 2.4; for (const o of this.fish) if (o.shoal === f.shoal) o.fear = 1.6; } } return n; }
  update(dt: number, level: number, them: readonly Neighbour[]): void {
    this.clock += dt; for (const s of this.shoals) { s.scared = Math.max(0, s.scared - dt); s.wait -= dt; const dx = s.goal.x - s.x, dz = s.goal.z - s.z, d = Math.hypot(dx, dz); if (d < 8 || s.wait < -25) { if (s.wait <= 0) { s.goal = this.range.spot(this.rand); s.wait = 7 + this.rand() * 9; } } else if (s.wait <= 0 || s.scared > 0) { const v = (s.scared > 0 ? 34 : 13) * dt; s.x += (dx / d) * v; s.z += (dz / d) * v; } }
    for (const f of this.fish) {
      if (f.gone > 0) { if ((f.gone -= dt) <= 0) { const s = this.shoals[f.shoal]; if (them.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < t.L * 4 + 40)) { f.gone = 2; continue; } f.x = s.x; f.z = s.z; f.y = this.bed(s.x, s.z) + 5; } else continue; }
      const L = f.length, s = this.shoals[f.shoal]; f.fear = Math.max(0, f.fear - dt); let ax = 0, az = 0; for (const t of them) { if (!t.seen && t.soft) continue; const dx = f.x - t.x, dz = f.z - t.z, d = Math.hypot(dx, (f.y - t.y) * 0.8, dz), quick = !t.soft && t.speed > t.L * 0.5; if (d < t.L * this.wary[quick ? 0 : 1] + L * 1.3) { f.fear = 0.7; s.scared = Math.max(s.scared, 0.5); ax += dx / (d + 1); az += dz / (d + 1); } }
      const q = f.seed + this.clock * 0.5, r = L * (2 + 1.4 * Math.sin(f.seed * 5)), gx = s.x + Math.sin(q) * r - f.x, gz = s.z + Math.cos(q * 0.8) * r - f.z, run = f.fear > 0; let want = run && (ax || az) ? Math.atan2(ax, az) + Math.sin(f.seed * 9) * 0.6 : Math.atan2(gx, gz);
      const look = L * 2.5 + f.speed * 0.25; if (level - this.bed(f.x + Math.sin(want) * look, f.z + Math.cos(want) * look) < L * 0.9) want = Math.atan2(s.x - f.x, s.z - f.z) + (run ? 0.5 * Math.sin(f.seed) : 0);
      f.turn = damp(f.turn, clamp(wrapAngle(want - f.yaw) * 6, -7, 7), 9, dt); f.yaw = wrapAngle(f.yaw + f.turn * dt); f.speed = damp(f.speed, run ? 22 + L * 5 : Math.min(L * 2.2, Math.hypot(gx, gz) * 0.8 + L * 0.35), run ? 9 : 3, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt;
      const g = this.bed(f.x, f.z), deep = Math.max(L * 0.4, level - g); f.y = damp(f.y, clamp(g + deep * this.range.high + L * 1.5 * Math.sin(f.seed * 7), g + L * 0.25, g + deep - L * 0.15), 3, dt);
    }
  }
}

export type Mood = 'cruise' | 'stalk' | 'aim' | 'rush' | 'rest';
/** A hunter with a body as long as several of the player's. It comes for whoever swims in the open, and gives up on whoever is out of sight. */
export class Lurker {
  x = 0; y = 0; z = 0; yaw = 0; turn = 0; speed = 0; jaw = 0; length: number; mood: Mood = 'cruise'; timer = 0; off = 8; lost = 0; private left = 0; private bitten = false; private bed: Bed; private lane = 1; private goalFry: Fry | null = null; private meal = 6;
  /** Where it goes up and down: a place on its way for a share from 0 to 1. */ path: (t: number) => { x: number; z: number }; t = 0.5; sight = 5; /** Seconds of warning before it shoots forward. */ warn = 1.05; tireless = false;
  constructor(bed: Bed, length: number, path: Lurker['path']) { this.bed = bed; this.length = length; this.path = path; this.place(0.5); }
  place(t: number): void { this.t = t; const p = this.path(t); Object.assign(this, { x: p.x, z: p.z, y: this.bed(p.x, p.z) + this.length * 0.2, mood: 'cruise', speed: 0, jaw: 0, timer: 0, off: 8 * mode.peace, lost: 0 }); }
  get after(): boolean { return this.mood === 'stalk' || this.mood === 'aim' || (this.mood === 'rush' && !this.goalFry); }
  get mouth(): { x: number; y: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.length * 0.46, y: this.y, z: this.z + Math.cos(this.yaw) * this.length * 0.46 }; }
  update(dt: number, level: number, me: Neighbour & { hidden: boolean; safe: boolean }, fry: Shoals | null): 'seen' | 'aims' | 'bite' | 'miss' | 'left' | null {
    const L = this.length, dx = me.x - this.x, dz = me.z - this.z, d = Math.hypot(dx, dz), face = Math.atan2(dx, dz), open = me.seen && !me.hidden && !me.safe; let out: ReturnType<Lurker['update']> = null, want = this.yaw, go = 0, rate = 1.5, high = this.bed(this.x, this.z) + L * 0.2; this.off = Math.max(0, this.off - dt); this.jaw = Math.max(0, this.jaw - dt * 2.5); this.timer -= dt; this.meal -= dt;
    const sees = open && d < L * this.sight * 0.5 * mode.sight * (Math.abs(wrapAngle(face - this.yaw)) < 1.3 || d < L * 0.9 ? 1 : 0.45);
    if (this.mood === 'cruise') {
      if (this.meal <= 0 && fry && !this.goalFry) { const f = fry.near(this); if (f && Math.hypot(f.x - this.x, f.z - this.z) < L * 1.8) this.goalFry = f; this.meal = 9; } const g = this.goalFry; if (g && (g.gone > 0 || this.meal < 2)) this.goalFry = null;
      const p = this.path(this.t), q = g ?? p; if (Math.hypot(p.x - this.x, p.z - this.z) < L * 0.6) { this.t += this.lane * 0.08; if (this.t > 1) { this.t = 1; this.lane = -1; } if (this.t < 0) { this.t = 0; this.lane = 1; } } want = Math.atan2(q.x - this.x, q.z - this.z); go = L * (g ? 0.75 : 0.42);
      if (g && fry && Math.hypot(g.x - this.mouth.x, g.z - this.mouth.z) < L * 0.16) { g.gone = 16; this.jaw = 1; this.goalFry = null; this.meal = 14; } if (sees && this.off <= 0) { this.mood = 'stalk'; this.goalFry = null; this.lost = 0; this.timer = 9; out = 'seen'; }
    } else if (this.mood === 'stalk') {
      this.lost = open ? 0 : this.lost + dt; want = face; go = L * 0.78; rate = 2.2; high = me.y; if (this.lost > 1.1 || (this.timer <= 0 && !this.tireless)) { this.mood = 'cruise'; this.off = 7 * mode.peace; this.meal = 0; out = 'left'; } else if (open && d < L * 1.15 && Math.abs(wrapAngle(face - this.yaw)) < 0.35) { this.mood = 'aim'; this.timer = this.warn * mode.warn; out = 'aims'; }
    } else if (this.mood === 'aim') {
      const fixed = locked(0.42, this.warn * mode.warn); if (this.timer > fixed) want = face; go = -L * 0.06; rate = 3; high = me.y; this.jaw = Math.max(this.jaw, 0.35); if (this.timer <= 0) { this.mood = 'rush'; this.left = Math.min(L * 1.7, d + L * 0.2); this.bitten = false; }
    } else if (this.mood === 'rush') {
      const step = Math.min(this.left, L * 3.3 * dt); this.left -= step; go = L * 3.3; this.speed = go; this.jaw = 1; rate = 0; const m = this.mouth; high = me.y; if (!this.bitten && me.seen && !me.safe && Math.hypot(me.x - m.x, (me.y - m.y) * 0.7, me.z - m.z) < L * 0.09 + me.L * 0.24) { this.bitten = true; out = 'bite'; }
      if (this.left <= 0) { this.mood = 'rest'; this.timer = 1.4; if (!this.bitten) out = out ?? 'miss'; this.off = (this.bitten ? 16 : 9) * mode.peace; }
    } else { go = L * 0.2; want = this.yaw + 0.8; if (this.timer <= 0) { this.mood = 'cruise'; this.meal = 0; } }
    // It keeps to water that covers its back.
    const look = L * 0.55, at = (a: number) => level - this.bed(this.x + Math.sin(a) * look, this.z + Math.cos(a) * look); if (this.mood !== 'rush' && at(want) < L * 0.26) { let best = want, deep = -1e9; for (const k of [0.6, -0.6, 1.2, -1.2, 2, -2, 3.1]) { const v = Math.min(L * 0.5, at(want + k)) * 2 - Math.abs(k) * L * 0.05; if (v > deep) { deep = v; best = want + k; } } want = best; }
    this.turn = damp(this.turn, clamp(wrapAngle(want - this.yaw) * 2.6, -rate, rate), 5, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, go, this.mood === 'rush' ? 20 : 2.4, dt); const nx = this.x + Math.sin(this.yaw) * this.speed * dt, nz = this.z + Math.cos(this.yaw) * this.speed * dt; if (level - this.bed(nx, nz) > L * 0.17 || this.bed(nx, nz) < this.bed(this.x, this.z)) { this.x = nx; this.z = nz; } else if (this.mood === 'rush') this.left = 0;
    const g = this.bed(this.x, this.z); this.y = damp(this.y, clamp(high, g + L * 0.12, Math.max(g + L * 0.12, level - L * 0.13)), 2.4, dt); return out;
  }
}
/** The middle of the arm, from its blind end to the river. */
export const LANE = (t: number): { x: number; z: number } => { const x = lerp(ARM_END + 70, brink(1000) + 40, t); return { x, z: armZ(x) }; };

/** A young Acanthostega that keeps with its school. */
export interface Mate { x: number; y: number; z: number; yaw: number; turn: number; speed: number; length: number; seed: number; air: number; rise: number; climb: number }
/** The school: it feeds along the bottom, and goes up for air together. */
export class School {
  mates: Mate[]; x: number; z: number; goal: { x: number; z: number }; /** Seconds until the next breath, below 0 while they are up. */ next = 14; up = false; private bed: Bed; private rand: () => number; private range: (r: () => number) => { x: number; z: number }; clock = 0; /** Seconds between two breaths, and how long they stay up. */ every = 17; stay = 4.2; still = false;
  constructor(bed: Bed, n: number, length: number, range: School['range'], seed = 9) { this.bed = bed; this.rand = rng(seed); this.range = range; const p = range(this.rand); this.x = p.x; this.z = p.z; this.goal = range(this.rand); this.mates = Array.from({ length: n }, (_, i) => ({ x: p.x + (this.rand() - 0.5) * length * 5, y: bed(p.x, p.z) + length * 0.4, z: p.z + (this.rand() - 0.5) * length * 5, yaw: this.rand() * 6.28, turn: 0, speed: 0, length: length * (0.85 + this.rand() * 0.25), seed: i * 2.4, air: 1, rise: 0, climb: 0 })); }
  /** How many are at the surface within `r` of a place. */
  above(p: { x: number; z: number }, r: number, level: number): number { let n = 0; for (const m of this.mates) if (level - m.y < m.length * 0.32 && Math.hypot(m.x - p.x, m.z - p.z) < r) n++; return n; }
  update(dt: number, level: number, me: { x: number; z: number; L: number } | null, foe: { x: number; z: number; speed: number; length: number } | null): 'rises' | 'sinks' | null {
    this.clock += dt; let out: 'rises' | 'sinks' | null = null; this.next -= dt; if (!this.up && this.next <= 0) { this.up = true; this.next = this.stay; out = 'rises'; } else if (this.up && this.next <= 0) { this.up = false; this.next = this.every; out = 'sinks'; }
    const dx = this.goal.x - this.x, dz = this.goal.z - this.z, d = Math.hypot(dx, dz), L = this.mates[0]?.length ?? 20; if (d < L) this.goal = this.range(this.rand); else if (!this.still) { const v = (this.up ? 0.12 : 0.4) * L * dt; this.x += (dx / d) * v; this.z += (dz / d) * v; }
    this.mates.forEach((m, i) => {
      const q = m.seed + this.clock * 0.22, r = m.length * (1 + (i % 3) * 0.7); let gx = this.x + Math.sin(q) * r - m.x, gz = this.z + Math.cos(q) * r - m.z, fast = Math.min(m.length * 1.1, Math.hypot(gx, gz) * 0.7 + m.length * 0.12); for (const o of this.mates) if (o !== m) { const ex = m.x - o.x, ez = m.z - o.z, e = Math.hypot(ex, ez) || 1; if (e < m.length * 0.8) { gx += (ex / e) * m.length; gz += (ez / e) * m.length; } } if (me) { const ex = m.x - me.x, ez = m.z - me.z, e = Math.hypot(ex, ez) || 1; if (e < (m.length + me.L) * 0.45) { gx += (ex / e) * m.length * 1.5; gz += (ez / e) * m.length * 1.5; } }
      if (foe && foe.speed > foe.length) { const ex = m.x - foe.x, ez = m.z - foe.z, e = Math.hypot(ex, ez); if (e < foe.length * 0.8) { gx = ex; gz = ez; fast = m.length * 3; } }
      const want = Math.atan2(gx, gz); m.turn = damp(m.turn, clamp(wrapAngle(want - m.yaw) * 3, -2.6, 2.6), 6, dt); m.yaw = wrapAngle(m.yaw + m.turn * dt); m.speed = damp(m.speed, fast, 2.5, dt); const nx = m.x + Math.sin(m.yaw) * m.speed * dt, nz = m.z + Math.cos(m.yaw) * m.speed * dt; if (level - this.bed(nx, nz) > m.length * 0.2) { m.x = nx; m.z = nz; }
      // The first one goes up a moment before the others, which is the sign for all.
      const late = i * 0.16; m.rise = damp(m.rise, this.up && this.stay - this.next > late ? 1 : 0, 2.2, dt); const g = this.bed(m.x, m.z), low = g + m.length * 0.14, top = Math.max(low, level - m.length * 0.1), was = m.y; m.y = damp(m.y, lerp(Math.min(top, low + m.length * 0.35 * (1 + Math.sin(m.seed + this.clock * 0.6))), top, m.rise), 2.6, dt); m.climb = damp(m.climb, (m.y - was) / Math.max(dt, 1e-4) / m.length, 6, dt);
    }); return out;
  }
}

/** A tiny shrimp that drifts with the current. */
export interface Bit { x: number; y: number; z: number; yaw: number; length: number; gone: number; lane: number; seed: number }
/** Everybody in the arm, for whichever life is being lived. */
export class Arm {
  readonly fry: Shoals; readonly lurker: Lurker; school: School; bits: Bit[] = []; /** The current towards the blind end, in cm a second. */ flow = 5; readonly bed: Bed; private rand: () => number; private clock = 0; /** A small Brittagnathus that hunts fry on its own account. */ readonly small = { x: -120, y: -40, z: armZ(-120), yaw: 0, turn: 0, speed: 0, length: 25, snap: 0, wait: 4, prey: null as Fry | null };
  constructor(bed: Bed, seed = 77) {
    this.bed = bed; this.rand = rng(seed + 11); this.fry = new Shoals(bed, 7, 7, [1.9, 3.2], IN_ARM, seed); this.lurker = new Lurker(bed, 92, LANE); this.lurker.place(0.95); this.school = new School(bed, 6, 24, (r) => { const p = LANE(0.45 + r() * 0.5); return { x: p.x, z: p.z + (r() - 0.5) * 90 }; });
    for (let i = 0; i < 70; i++) { const b: Bit = { x: 0, y: 0, z: 0, yaw: 0, length: 0.9 + this.rand() * 0.7, gone: 0, lane: 0, seed: this.rand() * 6.28 }; this.float(b, this.rand()); this.bits.push(b); }
  }
  /** Puts a shrimp back into the current. They come in clouds, one after the other. */
  private float(b: Bit, t = 1): void { b.lane = (this.rand() + this.rand() - 1) * 0.62; b.x = lerp(ARM_END + 10, 470, t) + (this.rand() - 0.5) * 30; b.z = armZ(b.x) + b.lane * 150; b.y = this.bed(b.x, b.z) + 6 + this.rand() * 14; b.gone = 0; }
  update(dt: number, level: number, me: Neighbour & { hidden: boolean; safe: boolean }): ReturnType<Lurker['update']> {
    this.clock += dt; const h = this.lurker, s = this.small, told = h.update(dt, level, me, this.fry); this.school.update(dt, level, me.seen ? me : null, h);
    // The small hunter picks a fish, comes close along the bottom, and snaps.
    s.snap = Math.max(0, s.snap - dt); s.wait -= dt; if (!s.prey && s.wait <= 0) { s.prey = this.fry.near(s); s.wait = 12; } let want = s.yaw + 0.3 * Math.sin(this.clock * 0.4), go = s.length * 0.2; const p = s.prey; if (p) { const d = Math.hypot(p.x - s.x, p.z - s.z); want = Math.atan2(p.x - s.x, p.z - s.z); go = s.length * (d < 45 ? 0.4 : 0.8); if (d < s.length * 0.62) { p.gone = 15; s.snap = 0.5; s.prey = null; s.wait = 9; } else if (p.gone > 0 || s.wait <= 0) { s.prey = null; s.wait = 4; } }
    if (Math.hypot(h.x - s.x, h.z - s.z) < h.length * 0.8) { want = Math.atan2(s.x - h.x, s.z - h.z); go = s.length * 1.6; } if (armAt(s.x + Math.sin(want) * 25, s.z + Math.cos(want) * 25) > 0.72) want = Math.atan2(-s.x - 100, armZ(s.x) - s.z); s.turn = damp(s.turn, clamp(wrapAngle(want - s.yaw) * 3, -2.4, 2.4), 6, dt); s.yaw = wrapAngle(s.yaw + s.turn * dt); s.speed = damp(s.speed, go, 3, dt); s.x += Math.sin(s.yaw) * s.speed * dt; s.z += Math.cos(s.yaw) * s.speed * dt; s.y = damp(s.y, this.bed(s.x, s.z) + s.length * 0.16, 4, dt);
    this.fry.update(dt, level, [me, { x: h.x, y: h.y, z: h.z, L: h.length * 0.4, speed: h.speed * 0.4, seen: true }, { x: s.x, y: s.y, z: s.z, L: s.length * 0.5, speed: s.speed * 0.4, seen: true }]);
    for (const b of this.bits) { if (b.gone > 0) { if ((b.gone -= dt) <= 0) this.float(b); continue; } const q = this.clock * 1.3 + b.seed; b.x -= this.flow * (1 - 0.35 * b.lane * b.lane) * dt; b.z = armZ(b.x) + b.lane * 150 + 3 * Math.sin(q * 0.7); b.yaw = -Math.PI / 2 + 0.9 * Math.sin(q * 0.8); const g = this.bed(b.x, b.z); b.y = damp(b.y, g + 7 + 5 * (1 + Math.sin(b.seed * 3 + q * 0.3)), 2, dt); if (b.x < ARM_END) this.float(b); }
    return told;
  }
}
