import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { bed, down, GULCH } from './rafts.ts';

/**
 * How a grown male Falcatus is chosen, as rules with nothing drawn. Known: only grown males carry the spine, far more males than females were found, and one fossil shows a pair, her mouth on his spine.
 * That males gathered and showed themselves off is what the man who described them thought possible. The patches of sunlight, the passes before her eyes and the swim as a pair are our guess. No fossil shows males fighting, so nobody fights here.
 */
type P = { x: number; y: number; z: number };
/** A fish that the rules steer. */
export interface Swim extends P { yaw: number; pitch: number; phase: number; speed: number; turn: number }
/** The player, as she sees him. */
export interface Suit extends P { yaw: number; speed: number; /** cm/s upwards. */ rise: number; turn: number; dashing: boolean }
export type Word = 'watches' | 'won' | 'faded' | 'startled' | 'scattered' | 'back' | 'takes' | 'slips' | 'done';
/** What she makes of the player now: what he would have to change, or `good`. */
export type View = 'far' | 'shade' | 'close' | 'turned' | 'still' | 'rival' | 'good';

export const ROUNDS = 3, LIGHT = 48, /** Closer than this she takes fright, and farther than that she does not look. */ CLOSE = 6, FAR = 38, /** Seconds of showing off that win her over, and for which one patch of sun lasts. */ CHARM = 3.6, SUN = 34, /** How far the two swim together. */ WAY = 210, LEVEL = 10;
const fish = (): Swim => ({ x: 0, y: LEVEL, z: 0, yaw: 0, pitch: 0, phase: 0, speed: 0, turn: 0 });

export class Courtship {
  phase: 'dance' | 'take' | 'carry' | 'done' = 'dance'; wins = 0; /** 0 to 1. */ interest = 0; view: View = 'far'; /** Whom she looks at: the player (-1), a rival by number, or nobody. */ gaze: number | null = null; /** Her hold on the spine, 0 to 1. */ grip = 1;
  readonly light = { x: 0, y: LEVEL, z: 0, r: LIGHT, left: SUN, glow: 0 }; readonly female = fish(); readonly rivals: Swim[] = [fish(), fish()]; away = false;
  private clock = 0; private shy = 0; private spot = 0; private near = 0; private rand: () => number; private open: (x: number, z: number, r: number) => boolean; private bolt = { x: 0, z: 0 };
  /** `open` says whether a patch of this size lies clear of everything that drifts overhead. */
  constructor(rand: () => number = Math.random, open: (x: number, z: number, r: number) => boolean = () => true) { this.rand = rand; this.open = open; }
  /** How many rivals have come. */ get crowd(): number { return this.phase === 'dance' ? Math.min(this.wins, this.rivals.length) : 0; }
  get progress(): number { return clamp(this.phase === 'dance' ? (this.wins + this.interest) / (ROUNDS + 1) : this.phase === 'done' ? 1 : (ROUNDS + (this.phase === 'carry' ? 1 - clamp((this.near - LIGHT * 0.5) / WAY) : 0)) / (ROUNDS + 1)); }

  /** All of it is over, and everybody has gone. */
  end(): void { this.phase = 'done'; for (const f of [this.female, ...this.rivals]) f.x = this.bolt.x = 9e4; }
  /** Starts near the player. */
  start(me: P): void { this.phase = 'dance'; this.interest = this.shy = 0; this.grip = 1; this.away = false; this.shine(me, 105); const L = this.light, a = this.rand() * 6.283; Object.assign(this.female, { x: L.x + Math.sin(a) * 90, y: LEVEL, z: L.z + Math.cos(a) * 90 }); this.rivals.forEach((r, i) => Object.assign(r, { x: L.x + Math.sin(a + 2 + i * 2) * 240, y: LEVEL, z: L.z + Math.cos(a + 2 + i * 2) * 240 })); }
  /** The sun breaks through at another place over the basin. */
  private shine(from: P, far: number): void { let x = from.x, z = from.z; for (let k = 0; k < 400; k++) { const a = this.rand() * 6.283, d = far * lerp(0.9, 1.25, this.rand()) * (k > 200 ? 1 + k / 300 : 1); x = from.x + Math.cos(a) * d; z = from.z + Math.sin(a) * d; if (Math.hypot(x, z) < GULCH * 0.72 && down(x, z) > 0.8 && this.open(x, z, LIGHT * (k > 300 ? 0.5 : 1))) break; } Object.assign(this.light, { x, z, left: SUN, glow: 0 }); this.spot = this.rand() * 6.283; }

  private steer(f: Swim, to: P, most: number, look: number | null, dt: number): void {
    const dx = to.x - f.x, dz = to.z - f.z, d = Math.hypot(dx, dz), go = most * clamp(d / 22), way = d > 16 || look === null ? Math.atan2(dx, dz) : look, was = f.yaw; f.speed = damp(f.speed, go, 2.4, dt); const turn = clamp(wrapAngle(way - f.yaw) * 3, -2.6, 2.6); f.turn = damp(f.turn, turn, 6, dt); f.yaw += f.turn * dt; void was;
    // Far from its place it swims where it points. Close to it, it hangs in the water and drifts there.
    const own = smooth(8, 26, d), sx = lerp(d ? dx / d : 0, Math.sin(f.yaw), own), sz = lerp(d ? dz / d : 0, Math.cos(f.yaw), own); f.x += sx * f.speed * dt; f.z += sz * f.speed * dt; const y = Math.max(to.y, bed(f.x, f.z) + 16), v = clamp((y - f.y) * 1.6, -26, 26); f.y += v * dt; f.pitch = damp(f.pitch, clamp(v / 60, -0.4, 0.4), 4, dt); f.phase += dt * (2.2 + f.speed * 0.11);
  }

  /** `alarm` is a hunter close by, from which everybody scatters. */
  update(dt: number, me: Suit, alarm: P | null = null): Word | null {
    this.clock += dt; const F = this.female, L = this.light, bear = Math.atan2(me.x - F.x, me.z - F.z), d = Math.hypot(me.x - F.x, me.y - F.y, me.z - F.z); let word: Word | null = null; L.glow = damp(L.glow, this.phase === 'done' ? 0.4 : this.phase === 'take' ? 0.8 : clamp(L.left / 4), 1.3, dt); this.shy = Math.max(0, this.shy - dt);
    if (alarm && !this.away && this.phase !== 'carry' && this.phase !== 'done') { this.away = true; const a = Math.atan2(L.x - alarm.x, L.z - alarm.z); this.bolt = { x: L.x + Math.sin(a) * 210, z: L.z + Math.cos(a) * 210 }; word = 'scattered'; } else if (this.away && !alarm) { this.away = false; L.left = Math.max(L.left, 18); word = 'back'; }
    if (this.away) { this.gaze = null; this.view = 'far'; this.steer(F, { ...this.bolt, y: LEVEL }, 85, null, dt); this.rivals.forEach((r, i) => this.steer(r, { x: this.bolt.x + 60 - i * 120, y: LEVEL, z: this.bolt.z + 40 }, 85, null, dt)); return word; }
    if (this.phase === 'dance') {
      this.spot += dt * 0.16; const at = { x: L.x + Math.sin(this.spot) * 24, y: LEVEL + 3 * Math.sin(this.clock * 0.7), z: L.z + Math.cos(this.spot) * 24 }, here = Math.hypot(F.x - L.x, F.z - L.z) < L.r; if (this.shy > 0) { at.x += Math.sin(bear + Math.PI) * 34; at.z += Math.cos(bear + Math.PI) * 34; }
      // Whoever shows himself closest before her has her eye.
      const lit = Math.hypot(me.x - L.x, me.z - L.z) < L.r, side = Math.abs(Math.sin(me.yaw - bear)), was = this.gaze; let best = lit && d < FAR ? d - (was === -1 ? 5 : 0) : 1e9; this.gaze = best < 1e9 ? -1 : null; for (let i = 0; i < this.crowd; i++) { const r = this.rivals[i], k = Math.hypot(r.x - F.x, r.y - F.y, r.z - F.z); if (k < best && k < FAR) { best = k; this.gaze = i; } }
      this.view = !lit ? (d < FAR * 1.6 || Math.hypot(me.x - L.x, me.z - L.z) < L.r * 1.7 ? 'shade' : 'far') : d > FAR ? 'far' : this.shy > 0 || d < CLOSE ? 'close' : this.gaze !== -1 ? 'rival' : side < 0.6 ? 'turned' : me.speed < 15 ? 'still' : 'good';
      if (this.shy <= 0 && here && (d < CLOSE || (me.dashing && d < 26))) { this.shy = 1.8; this.interest = Math.max(0, this.interest - 0.12); word = 'startled'; }
      if (here && this.view === 'good') { if (this.interest === 0) word = 'watches'; this.interest += dt / CHARM; } else if (this.view === 'rival') this.interest = Math.max(0, this.interest - dt / 16);
      const eye = this.gaze === null ? bear : this.gaze < 0 ? bear : Math.atan2(this.rivals[this.gaze].x - F.x, this.rivals[this.gaze].z - F.z); this.steer(F, at, this.shy > 0 ? 70 : 46, eye, dt);
      this.rivals.forEach((r, i) => { const w = this.clock * (0.95 + i * 0.17) + i * 2.1, on = i < this.crowd, out = 24 + i * 4, s = 30 * Math.sin(w), yaw = this.spot + Math.PI, X = at.x + Math.sin(yaw) * out + Math.cos(yaw) * s, Z = at.z + Math.cos(yaw) * out - Math.sin(yaw) * s; this.steer(r, on ? { x: X, y: LEVEL + 7 - i * 13 + 2 * Math.sin(w * 1.3), z: Z } : { x: L.x + Math.sin(i * 2.4 + 1) * 190, y: LEVEL, z: L.z + Math.cos(i * 2.4 + 1) * 190 }, on ? 44 : 30, null, dt); });
      if (this.interest >= 1) { this.wins++; this.interest = 0; if (this.wins >= ROUNDS) { this.phase = 'take'; L.left = 1e9; } else this.shine(L, 128); return 'won'; }
      if (here || lit) L.left -= dt; if (L.left <= 0) { this.interest *= 0.5; this.shine(L, 112); return 'faded'; } return word;
    }
    this.rivals.forEach((r, i) => this.steer(r, { x: L.x + Math.sin(i * 2.4 + 1) * 240, y: LEVEL, z: L.z + Math.cos(i * 2.4 + 1) * 240 }, 34, null, dt));
    if (this.phase === 'take') {
      const calm = me.speed < 17 && !me.dashing, to = calm ? { x: me.x, y: me.y + 3.6, z: me.z } : { x: me.x + Math.sin(bear + Math.PI) * 24, y: me.y + 9, z: me.z + Math.cos(bear + Math.PI) * 24 }; this.view = calm ? 'good' : 'close'; this.gaze = -1; this.steer(F, to, calm ? 30 : 40, d < 26 ? me.yaw : null, dt); if (calm && d < 14) { F.yaw += wrapAngle(me.yaw - F.yaw) * (1 - Math.exp(-4 * dt)); }
      if (calm && d < 5.6 && Math.abs(wrapAngle(me.yaw - F.yaw)) < 0.35) { this.phase = 'carry'; this.grip = 1; this.shine(me, WAY); this.near = Math.hypot(L.x - me.x, L.z - me.z); return 'takes'; } return null;
    }
    if (this.phase === 'carry') {
      // She holds on by the mouth alone. Whoever jerks, climbs steeply or ploughs the mud shakes her off.
      Object.assign(F, { yaw: me.yaw, x: me.x, y: me.y + 3.6, z: me.z, speed: me.speed, turn: me.turn }); F.phase += dt * 3; L.left = 1e9; const strain = Math.max(0, Math.abs(me.rise) - 15) / 22 + Math.max(0, Math.abs(me.turn) - 1.25) * 0.8 + (me.dashing ? 1.6 : 0) + (me.y - bed(me.x, me.z) < 7 ? 0.8 : 0); this.view = strain > 0.25 ? 'close' : 'good'; this.grip = clamp(this.grip + (strain > 0.05 ? -strain * 0.85 : 0.22) * dt); this.near = Math.hypot(L.x - me.x, L.z - me.z);
      if (this.grip <= 0) { this.phase = 'take'; this.shy = 1.5; F.y += 6; return 'slips'; } if (this.near < L.r * 0.5) { this.phase = 'done'; this.bolt = { x: F.x + Math.sin(me.yaw + 0.7) * 420, z: F.z + Math.cos(me.yaw + 0.7) * 420 }; return 'done'; } return null;
    }
    this.gaze = null; this.steer(F, { ...this.bolt, y: LEVEL }, 40, null, dt); return null;
  }
}
