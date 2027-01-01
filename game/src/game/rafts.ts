import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Bay, Build, Thicket } from './bay.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The bay at Bear Gulch as rules, with nothing drawn: weed that drifts from the shallows out over the deeper basin, the shrimps that cling under it, small fish that
 * rest in its shade, and the milky water without oxygen that sinks through the bay after heavy rain. Lengths are cm, times seconds.
 * Known: the shallows with their small shrimps and young fish, the stands of sponges beside a deeper basin, and weed with more than a hundred small clams on it. That
 * weed drifted as rafts, and every number below that is not the length of a body, is our guess. The sinking milky layer follows one published model, which others dispute.
 */
export const GULCH = 600, SURFACE = 100, LOW = -78, FULL = 26;
export const FALCATUS_STAGES: Stage[] = [{ name: 'Pup', length: 8, food: 16 }, { name: 'Half grown', length: 14, food: 17 }, { name: 'Nearly grown', length: 20, food: 7 }, { name: 'Male with a spine', length: FULL, food: 4 }, { name: 'Chosen', length: FULL, food: 0 }], /** The size at which he has to be chosen. */ WED = 3;
type P = { x: number; y: number; z: number };

/** How far down the slope a place lies: 0 in the shallows, 1 in the basin. */
export const down = (x: number, z: number): number => smooth(170, -230, z + 38 * Math.sin(x / 150 + 0.6) + 20 * Math.sin(x / 61));
/** Channels that storms have cut down the slope and out over the basin: how deep a place lies in one, 0 to 1. That there were some is our guess; mud that slid down the slope did settle in the basin in thin beds. */
export const channel = (x: number, z: number): number => { let most = 0; for (const [c, k] of [[-330, 0.4], [-95, 2.1], [150, 4.4], [380, 1.2]]) { const off = (x - c - 46 * Math.sin(z / 74 + k) - 15 * Math.sin(z / 27 + k * 2)) / 21; most = Math.max(most, Math.exp(-off * off)); } return most * smooth(0.5, 0.72, down(x, z)); };
/** Limy mud: rippled and lumpy in the shallows, low mounds and hollows in the basin. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, d = down(x, z); return LOW * d + (fbm(X / 230, Z / 230, 2, 3) - 0.5) * lerp(22, 12, d) + ((fbm(X / 64, Z / 64, 2, 13) - 0.5) * 9 + (fbm(X / 13, Z / 13, 2, 23) - 0.5) * 1.8) * lerp(1, 0.6, d) + (fbm(X / 3.6, Z / 3.6, 2, 33) - 0.5) * 0.4 + smooth(0.5, 0.78, fbm(X / 31, Z / 31, 2, 43)) * 5 * smooth(0.35, 0.8, d) - 11 * channel(x, z);
}
export const START = { x: 20, z: 190 };

export interface Sponge { x: number; z: number; h: number; yaw: number; tone: number; stand: number }
/** Stands of branching sponges along the slope, and a few single ones. */
export function layOut(seed = 326): { stands: Thicket[]; sponges: Sponge[] } {
  const r = rng(seed), stands: Thicket[] = [], sponges: Sponge[] = [], grow = (x: number, z: number, R: number) => { const n = stands.length; stands.push({ x, z, r: R, top: 34, ways: 'wide' }); const own: Sponge[] = []; for (let i = 0; i < 400 && own.length < R * R / 105; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (R - 5), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (own.every((o) => Math.hypot(o.x - X, o.z - Z) > 10.5)) own.push({ x: X, z: Z, h: lerp(24, 44, r()) * lerp(1, 0.75, d / R), yaw: r() * 6.283, tone: r(), stand: n }); } sponges.push(...own); };
  const fits = (x: number, z: number, R: number) => Math.hypot(x, z) + R < GULCH - 20 && down(x, z) > 0.34 && down(x, z) < 0.78 && stands.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + R + 46);
  for (let i = 0; i < 4000 && stands.length < 15; i++) { const x = (r() - 0.5) * GULCH * 1.9, z = lerp(-210, 110, r()), R = lerp(34, 54, r()); if (fits(x, z, R)) grow(x, z, R); }
  for (let i = 0; i < 1500 && i < 900; i++) { const x = (r() - 0.5) * GULCH * 1.9, z = lerp(-240, 210, r()), d = down(x, z); if (Math.hypot(x, z) < GULCH && d > 0.15 && d < 0.86 && r() < 0.12 && stands.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + 14) && Math.hypot(x - START.x, z - START.z) > 40) sponges.push({ x, z, h: lerp(12, 30, r()), yaw: r() * 6.283, tone: r(), stand: -1 }); }
  return { stands, sponges };
}

/** One shrimp under a raft. `on` the weed it sits at `u`, which turns with the raft; `loose` it is off, and swims back when it has calmed down. */
export interface Shrimp extends P { u: P; state: 'on' | 'loose' | 'gone'; length: number; yaw: number; left: number; seed: number; /** The snap of its tail, 0 to 1. */ snap: number }
export interface Raft extends P { r: number; yaw: number; spin: number; form: number; list: Shrimp[]; /** How scared the shrimps are, 0 to 1. At 1 the raft tips and they all let go. */ fright: number; /** Seconds for which it is tipped over, and gives no shade. */ over: number; tilt: number; lean: number; /** Seconds for which its shrimps are dazed by the milky water, and hold still whatever happens. */ dazed: number; seed: number }
/** How far the weed hangs down. */
export const hangs = (r: Raft): number => r.r * 0.72;
export const CURRENT = 3, FLEE = 33, /** How fast a fish may swim among the weed before the shrimps take fright. */ CALM = 24;

export class Rafts {
  readonly list: Raft[] = []; private rand: () => number; private clock = 0; private ground: (x: number, z: number) => number;
  constructor(count = 10, per = 13, rand: () => number = Math.random, ground = bed) {
    this.rand = rand; this.ground = ground;
    for (let i = 0; i < count; i++) { const n = Math.round(per * lerp(0.7, 1.2, rand())); this.list.push({ x: 0, y: 0, z: 0, r: 30, yaw: 0, spin: 0, form: i % 3, list: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, u: { x: 0, y: 0, z: 0 }, state: 'on' as const, length: lerp(1.9, 3, rand()), yaw: 0, left: 0, seed: rand() * 9, snap: 0 })), fright: 0, over: 0, tilt: 0, lean: 0, dazed: 0, seed: rand() * 9 }); }
  }
  /** Puts one down between two distances from the player, apart from the others. */
  private settle(r: Raft, me: { x: number; z: number }, near: number, far: number): void {
    r.r = lerp(23, 36, this.rand()); let x = 0, z = 0; for (let k = 0; k < 50; k++) { const a = this.rand() * 6.283, d = lerp(near, far, Math.sqrt(this.rand())); x = me.x + Math.cos(a) * d; z = me.z + Math.sin(a) * d; if (Math.hypot(x, z) < GULCH * 0.8 && this.list.every((o) => o === r || Math.hypot(o.x - x, o.z - z) > o.r + r.r + 46 - k * 0.6)) break; }
    Object.assign(r, { x, z, y: lerp(50, 63, this.rand()), yaw: this.rand() * 6.283, spin: (this.rand() - 0.5) * 0.06, fright: 0, over: 0, tilt: 0, dazed: 0 }); for (const s of r.list) this.sit(r, s);
  }
  private sit(r: Raft, s: Shrimp): void { const a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * 0.74; s.u = { x: Math.cos(a) * d * r.r, y: -hangs(r) * lerp(0.95, 0.55, d / 0.74) * lerp(0.75, 1, this.rand()), z: Math.sin(a) * d * r.r }; s.state = 'on'; s.yaw = a; s.snap = 0; this.carry(r, s); }
  /** Where a point that is fixed to the weed is now. */
  private carry(r: Raft, s: Shrimp): void { const c = Math.cos(r.yaw), n = Math.sin(r.yaw), x = s.u.x * c + s.u.z * n, z = -s.u.x * n + s.u.z * c, C = Math.cos(r.lean), N = Math.sin(r.lean), a = x * N + z * C, b = x * C - z * N, t = Math.sin(r.tilt), q = Math.cos(r.tilt), A = a * q + s.u.y * t; s.x = r.x + A * N + b * C; s.z = r.z + A * C - b * N; s.y = r.y + s.u.y * q - a * t; }
  /** The first ones lie close by, so that a life starts beside a meal. */
  gather(me: { x: number; z: number }, far: number): void { for (const r of this.list) r.x = r.z = 1e5; this.list.forEach((r, i) => (i < 2 ? this.settle(r, me, 62 + i * 40, 78 + i * 50) : this.settle(r, me, 120, far))); }
  /** How deep in the shade of a raft a point is, in cm, or 0, and which raft that is. */
  shade(p: P): { cover: number; raft: Raft | null } { let cover = 0, raft: Raft | null = null; for (const r of this.list) { if (r.over > 0.4) continue; const d = r.r + 3 - Math.hypot(p.x - r.x, p.z - r.z); if (d > cover && p.y < r.y + 9 && p.y > r.y - hangs(r) - 15) { cover = d; raft = r; } } return { cover, raft }; }
  /** The shrimp closest to a mouth. */
  closest(m: P, reach: number, ok: (s: Shrimp, r: Raft) => boolean = () => true): { s: Shrimp; r: Raft } | null { let best: { s: Shrimp; r: Raft } | null = null, d = reach; for (const r of this.list) { if (Math.hypot(r.x - m.x, r.z - m.z) > reach + r.r + 90) continue; for (const s of r.list) { if (s.state === 'gone' || !ok(s, r)) continue; const k = Math.hypot(s.x - m.x, s.y - m.y, s.z - m.z); if (k < d) { d = k; best = { s, r }; } } } return best; }
  /** Scares the shrimps of a raft. Returns true if that tips it over. */
  disturb(r: Raft, much: number, from: { x: number; z: number }): boolean { if (r.dazed > 0 || r.over > 0) return false; r.fright += much; if (r.fright < 1) return false; r.over = 2.6; r.fright = 0; r.lean = Math.atan2(r.x - from.x, r.z - from.z); for (const s of r.list) if (s.state === 'on') { s.state = 'loose'; s.left = 5 + this.rand() * 2.5; s.snap = 1; s.yaw = Math.atan2(s.x - from.x, s.z - from.z) + (this.rand() - 0.5) * 2; } return true; }
  /** Taken from under raft `r`: what that does to the others. */
  take(s: Shrimp): void { s.state = 'gone'; s.left = 34 + this.rand() * 16; }
  update(dt: number, me: P & { speed: number }, far: number, seen: (r: Raft) => boolean = () => false): Raft | null {
    this.clock += dt; let tipped: Raft | null = null;
    for (const r of this.list) {
      const w = this.clock * 0.13 + r.seed; r.x += (Math.sin(w) * 2.4 + 1) * dt; r.z -= CURRENT * lerp(0.7, 1.25, 0.5 + 0.5 * Math.sin(w * 0.7)) * dt; r.y += Math.sin(this.clock * 0.9 + r.seed * 3) * 0.9 * dt; r.yaw += r.spin * dt;
      const d = Math.hypot(r.x - me.x, r.z - me.z); if ((d > far * 1.12 || Math.hypot(r.x, r.z) > GULCH * 0.97) && !seen(r)) { this.settle(r, me, far * 0.94, far * 1.08); continue; }
      r.fright = Math.max(0, r.fright - dt * 0.1); r.over = Math.max(0, r.over - dt); r.dazed = Math.max(0, r.dazed - dt); r.tilt = damp(r.tilt, r.over > 0.5 ? 1.15 : 0.22 * r.fright * Math.sin(this.clock * 7), r.over > 0.5 ? 5 : 1.8, dt);
      // Whoever rushes in among the weed shakes it.
      if (me.speed > CALM && d < r.r * 0.95 && me.y < r.y + 9 && me.y > r.y - hangs(r) - 3 && this.disturb(r, dt * ((me.speed - CALM) / 26) ** 1.25, me)) tipped = r;
      for (const s of r.list) {
        s.snap = damp(s.snap, 0, 3, dt); if (s.state === 'gone') { if ((s.left -= dt) <= 0 && d > r.r + 110) this.sit(r, s); continue; } if (s.state === 'on') { this.carry(r, s); continue; }
        s.left -= dt; const home = s.left <= 0, dx = home ? r.x - s.x : s.x - me.x, dz = home ? r.z - s.z : s.z - me.z, near = Math.hypot(s.x - me.x, s.z - me.z) < 75, want = home || near ? Math.atan2(dx, dz) + 0.8 * Math.sin(this.clock * 3.1 + s.seed * 4) : s.yaw + Math.sin(this.clock + s.seed), fresh = s.snap > 0.12, v = (fresh ? FLEE : near || home ? FLEE * 0.42 : 12) * (0.8 + 0.5 * Math.max(0, Math.sin(this.clock * 8 + s.seed))) + 46 * s.snap;
        s.yaw += clamp(wrapAngle(want - s.yaw), -5 * dt, 5 * dt); s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; const high = home ? r.y - hangs(r) * 0.7 : r.y - hangs(r) - 9 - 7 * Math.sin(s.seed * 5) ; s.y = Math.max(this.ground(s.x, s.z) + 2, damp(s.y, high, 1.3, dt)); if (home && Math.hypot(r.x - s.x, r.z - s.z) < r.r * 0.6) this.sit(r, s);
      }
    }
    return tipped;
  }
}

export interface Fish extends P { length: number; yaw: number; pitch: number; speed: number; turn: number; phase: number; gone: number; held: boolean; off: P; school: number }
interface School extends P { raft: Raft | null; rest: number; fear: number; way: number }
/** Small fish that go from shade to shade. They see a hunter coming a long way off over open water, but hardly notice one that hangs in the shade itself. */
export class Shoals {
  readonly fish: Fish[] = []; readonly schools: School[]; private rand: () => number; private clock = 0; /** After some misses in a row they flee less fast and come back sooner. */ eager = false;
  constructor(schools = 2, each = 8, rand: () => number = Math.random) { this.rand = rand; this.schools = Array.from({ length: schools }, () => ({ x: 0, y: 40, z: 0, raft: null, rest: 0, fear: 0, way: 0 })); for (let i = 0; i < schools * each; i++) this.fish.push({ x: 0, y: 0, z: 0, length: lerp(6.5, 9, rand()), yaw: 0, pitch: 0, speed: 0, turn: 0, phase: rand() * 9, gone: 0, held: false, off: { x: (rand() - 0.5) * 26, y: (rand() - 0.5) * 13, z: (rand() - 0.5) * 26 }, school: i % schools }); }
  gather(rafts: Rafts): void { this.schools.forEach((s, i) => { s.raft = rafts.list[(3 + i * 3) % rafts.list.length]; s.rest = 4 + i * 5; s.fear = 0; Object.assign(s, { x: s.raft.x, y: s.raft.y - hangs(s.raft) - 6, z: s.raft.z }); }); for (const f of this.fish) { const s = this.schools[f.school]; Object.assign(f, { x: s.x + f.off.x, y: s.y + f.off.y, z: s.z + f.off.z, yaw: this.rand() * 6, gone: 0, held: false, speed: 12 }); } }
  /** The next raft to rest under: near this one, near the player's part of the sea, and often just the one where somebody waits unseen. */
  private next(s: School, rafts: Rafts, me: P, lurk: Raft | null): void { if (lurk && lurk !== s.raft && this.rand() < 0.62) { s.raft = lurk; return; } const all = rafts.list.filter((r) => r !== s.raft && Math.hypot(r.x - me.x, r.z - me.z) < 300 && Math.hypot(r.x - me.x, r.z - me.z) > (s.fear > 0 ? 120 : 40)).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)); s.raft = all[Math.floor(this.rand() * Math.min(3, all.length))] ?? s.raft; }
  /** Scares a school away from a place. */
  scare(k: number, from: P): void { const s = this.schools[k]; if (s.fear <= 0.6) s.way = Math.atan2(s.x - from.x, s.z - from.z); s.fear = this.eager ? 1.1 : 1.7; s.rest = 0; }
  update(dt: number, me: P & { /** How far off they notice the player. */ wary: number; lurk: Raft | null }, rafts: Rafts, floor: (x: number, z: number) => number, big: P[] = []): void {
    this.clock += dt;
    this.schools.forEach((s, k) => {
      const d = Math.hypot(s.x - me.x, s.y - me.y, s.z - me.z); if (d < me.wary + 12) this.scare(k, me); for (const b of big) if (Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z) < 62) this.scare(k, b);
      const was = s.fear; s.fear = Math.max(0, s.fear - dt); if (was > 0 && s.fear <= 0) { s.fear = 0.01; this.next(s, rafts, me, null); s.fear = 0; }
      if (Math.hypot(s.x - me.x, s.z - me.z) > 420) { this.next(s, rafts, me, null); const r = s.raft!; if (Math.hypot(r.x - me.x, r.z - me.z) > 230) { s.x = r.x; s.z = r.z; s.y = r.y - 26; for (const f of this.fish) if (f.school === k && !f.held) { f.x = s.x + f.off.x; f.y = s.y + f.off.y; f.z = s.z + f.off.z; f.gone = Math.min(f.gone, 0.1); } } }
      // A school that is not in flight makes for the shade where somebody hangs unseen, one school at a time.
      if (me.lurk && s.fear <= 0 && s.raft !== me.lurk && s.rest >= 0 && !this.schools.some((o) => o !== s && o.raft === me.lurk) && !this.schools.some((o) => o !== s && o.fear <= 0 && Math.hypot(o.x - me.x, o.z - me.z) < d - 1)) { s.raft = me.lurk; s.rest = 0; }
      const r = s.raft; if (!r) return; const dx = r.x - s.x, dz = r.z - s.z, far = Math.hypot(dx, dz), y = r.y - hangs(r) - 7;
      if (s.fear > 0) { s.x += Math.sin(s.way) * 74 * dt; s.z += Math.cos(s.way) * 74 * dt; } else if (far > r.r * 0.3) { const v = Math.min(r === me.lurk ? (this.eager ? 84 : 52) : 36, far * 1.5) * dt / far; s.x += dx * v; s.z += dz * v; s.y += clamp(y - s.y, -16 * dt, 16 * dt); if (far < r.r) s.rest = Math.max(s.rest, 0) + dt; } else { s.x += dx * dt; s.z += dz * dt; s.y = damp(s.y, y, 1, dt); s.rest += dt; if (s.rest > 9 || r.over > 0) { s.rest = 0; this.next(s, rafts, me, me.lurk); } }
      if (Math.hypot(s.x, s.z) > GULCH * 0.9) s.way = Math.atan2(-s.x, -s.z); s.y = clamp(s.y, floor(s.x, s.z) + 12, SURFACE - 16);
    });
    for (const f of this.fish) {
      if (f.held) continue; const s = this.schools[f.school]; if (f.gone > 0) { f.gone -= dt; if (f.gone <= 0) { if (Math.hypot(s.x - me.x, s.z - me.z) < 190) f.gone = 2; else Object.assign(f, { x: s.x + f.off.x, y: s.y + f.off.y, z: s.z + f.off.z }); } continue; }
      // At rest the school turns slowly under the weed, each on its own round.
      const rest = s.rest > 0 ? 1 : 0, a = this.clock * 0.55 * (f.school % 2 ? 1 : -1), c = Math.cos(a * rest), n = Math.sin(a * rest), gx = s.x + f.off.x * c - f.off.z * n + 3 * Math.sin(this.clock * 0.7 + f.phase), gy = s.y + f.off.y + 2 * Math.sin(this.clock * 0.5 + f.length * 9), gz = s.z + f.off.x * n + f.off.z * c, dx = gx - f.x, dy = gy - f.y, dz = gz - f.z, d = Math.hypot(dx, dz), want = s.fear > 1 ? s.way + 0.4 * Math.sin(f.length * 30) : d > 2 ? Math.atan2(dx, dz) : f.yaw, off = wrapAngle(want - f.yaw), v = s.fear > 0 ? (this.eager ? 62 : 92) : clamp(d * 1.7, 7, 58) * Math.max(0.35, Math.cos(off));
      f.turn = damp(f.turn, clamp(off * 4, -4.5, 4.5), 9, dt); f.yaw += f.turn * dt; f.speed = damp(f.speed, v, s.fear > 0 ? 4.5 : 3, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; const up = clamp(dy * 1.5, -22, 22); f.y = Math.max(floor(f.x, f.z) + 4, f.y + up * dt); f.pitch = damp(f.pitch, clamp(Math.atan2(up, Math.max(18, f.speed)), -0.5, 0.5), 5, dt); f.phase += dt * (3 + f.speed * 0.2);
    }
  }
}

/** Rain falls, and a while later a milky band without oxygen sinks from the surface to the bottom of the basin, lies there and thins out. */
export type Told = 'rain' | 'sinks' | 'settles' | 'clears';
export const CLEAR = SURFACE - 19, THICK = 60, SINK = 8.5;
export class Milk {
  phase: 'clear' | 'rain' | 'sink' | 'settle' = 'clear'; left = 55; /** Its underside; its top is `thick` above it. */ low = 1e4; thick = THICK; /** How hard it rains, 0 to 1. */ rain = 0; /** How well it hides what is in it, against usual. */ veil = 1;
  /** Rain keeps stirring air into the uppermost water, so that always stays clear: whoever swims up gets out, however early. */ get top(): number { return Math.min(CLEAR, this.low + this.thick); }
  begin(phase: Milk['phase'], left: number): void { this.veil = 1; this.phase = phase; this.left = left; this.thick = THICK; this.low = phase === 'sink' ? CLEAR : phase === 'settle' ? LOW - 12 : 1e4; }
  /** How far inside it a point is, or below 0 how far outside. */
  inside(p: { y: number }): number { return Math.min(p.y - this.low, this.top - p.y); }
  update(dt: number): Told | null {
    this.left -= dt; this.rain = damp(this.rain, this.phase === 'rain' ? 1 : this.phase === 'sink' ? 0.5 : 0, 0.9, dt);
    if (this.phase === 'sink') { this.low -= SINK * dt; if (this.low <= LOW - 12) { this.phase = 'settle'; this.left = 13; return 'settles'; } return null; }
    if (this.phase === 'settle') this.thick = damp(this.thick, this.left < 5 ? 0 : 40, 0.5, dt);
    if (this.left > 0) return null; if (this.phase === 'clear') { this.phase = 'rain'; this.left = 7; return 'rain'; } if (this.phase === 'rain') { this.begin('sink', 99); return 'sinks'; } this.begin('clear', 58); return 'clears';
  }
}
/** What one breath lasts in the milky water: long enough to swim up through it at once, and too short to stay or to sink with it. */
export const BREATH = 6.2;
export class Breath { left = 1; /** Returns true when there is none left. */ update(dt: number, inside: boolean): boolean { this.left = clamp(this.left + (inside ? (-dt * mode.air) / BREATH : dt / 3)); return inside && this.left <= 0; } }

/** Both hunters. We found no length for Stethacanthus from this bay; Thrinacodus is about 1 m long. Speeds are ours. */
export const STETHACANTHUS: Build = { length: 78, cruise: 40, stalk: 54, charge: 168, sight: 235, reach: 6, wind: 0.85, tries: 2, high: [62, 104], lurks: [4.5, 7] };
export const THRINACODUS: Build = { length: 100, cruise: 24, stalk: 40, charge: 140, sight: 130, reach: 46, wind: 0.8, tries: 1, high: [7, 15], lurks: [3, 4] };
/** How high above the mud Thrinacodus bothers to follow. */ export const LOWDOWN = 44;
/** What shelters somebody from a hunter at this height: the stands, and the rafts that hang about as high. Tops count from `floor`. */
export function shelters(stands: Thicket[], rafts: Rafts, y: number, floor: (x: number, z: number) => number, out: Bay): Bay { out.thickets.length = 0; for (const t of stands) out.thickets.push({ ...t, top: bed(t.x, t.z) + t.top - floor(t.x, t.z) }); for (const r of rafts.list) if (r.over <= 0.4 && Math.abs(r.y - hangs(r) * 0.5 - y) < 44) out.thickets.push({ x: r.x, z: r.z, r: r.r + 3, top: r.y + 8 - floor(r.x, r.z), ways: 'wide' }); return out; }
