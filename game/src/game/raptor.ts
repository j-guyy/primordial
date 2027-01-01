import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { HOME } from '../world/bounds.ts';
import { mode } from './mode.ts';

/** How an Anomalocaris hunts from open water: cruise, notice, stoop, strike, climb away. No graphics, so it can be tested. */
export interface Target { x: number; y: number; z: number; speed: number; hidden: boolean; sheltered: boolean; wanted: boolean; /** Small fry that it snatches without much ado, and not the player. */ quick?: boolean }
export interface Body { x: number; y: number; z: number; yaw: number; length: number; floor: number }
export type Phase = 'cruise' | 'notice' | 'stoop' | 'strike' | 'climb';
export interface Will { x: number; z: number; up: number; dash: boolean; grab: boolean; /** The share of its fastest turn that it uses. */ bank: number }

export const TELEGRAPH = 0.6;
/** After losing its prey it keeps away for at least SHY seconds, and for WARY seconds after the prey leaves its hiding place. */
export const SHY = 26, WARY = 8;
/** How far from the prey it stays while it keeps away, in cm. */
const STOOP = 3.2, HEIGHT = 24, AWAY = 130;
/** How many seconds ahead of its prey it aims. */ const LEAD = 0.24;

/** Is a point inside the space the front limbs close on? Lengths scale with the hunter. */
export function inGrasp(b: Body, x: number, y: number, z: number, ease = 1): boolean {
  const L = b.length, dx = x - b.x, dy = y - b.y, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw), along = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
  return along > L * 0.32 && along < L * (0.72 + 0.13 * ease) + 1.2 && side < L * 0.1 * ease + 0.6 && Math.abs(dy + L * 0.05) < L * 0.14 * ease + 1.4;
}

/** A missed strike still sweeps water past the prey. Keep this outside the catch calculation. */
export function closeMiss(b: Body, target: Target, grab: boolean, other: boolean, caught: boolean): boolean {
  return grab && !other && !caught && target.wanted && !target.hidden && !target.sheltered
    && inGrasp(b, target.x, target.y, target.z, 2);
}

export function sightRange(t: Target): number { return !t.wanted || t.hidden ? 0 : t.sheltered ? 0 : (t.speed > 6 ? 55 : t.speed > 0.8 ? 40 : 22) * (t.quick ? 1 : mode.sight); }

export class Raptor {
  mood: Phase = 'cruise'; escaped = 0; /** How far from the middle of the level it flies, in cm. */ edge = HOME;
  private timer = 0; private shy = 0; private goal = { x: 40, z: 0 }; private aim = { x: 0, y: 0, z: 0 }; /** Where the prey was, and how it moves. */ private was = { x: NaN, z: NaN }; private goes = { x: 0, z: 0 }; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  begin(): void { this.mood = 'climb'; this.timer = 18; this.shy = 0; this.goal = { x: NaN, z: NaN }; }
  /** After a hunt for somebody else it soon looks round again. */
  again(seconds: number): void { if (this.mood === 'climb') this.timer = Math.min(this.timer, seconds); this.shy = 0; }
  /** Leaves with what it caught. */
  leave(): void { this.mood = 'climb'; this.timer = 9; this.goal = { x: NaN, z: NaN }; }
  /** Somewhere far from the prey, without flying back over it if that can be helped. */
  private depart(b: Body, t: Target): void {
    let best = -Infinity; const turn = this.rand() * Math.PI * 2;
    for (let k = 0; k < 12; k++) {
      const a = turn + (k / 12) * Math.PI * 2, g = { x: t.x + Math.cos(a) * AWAY, z: t.z + Math.sin(a) * AWAY }, d = Math.max(1, Math.hypot(g.x, g.z) / this.edge); g.x /= d; g.z /= d;
      const gx = g.x - b.x, gz = g.z - b.z, l = Math.hypot(gx, gz) || 1, on = clamp(((t.x - b.x) * gx + (t.z - b.z) * gz) / (l * l)), pass = Math.hypot(b.x + gx * on - t.x, b.z + gz * on - t.z);
      const score = Math.min(Math.hypot(g.x - t.x, g.z - t.z), 70) + Math.min(pass, 60) * 2 + ((gx * Math.sin(b.yaw) + gz * Math.cos(b.yaw)) / l) * 10 - (l < 30 ? 40 : 0); if (score > best) { best = score; this.goal = g; }
    }
  }

  update(dt: number, b: Body, t: Target): Will {
    const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, flat = Math.hypot(dx, dz), sight = sightRange(t); this.timer -= dt; let grab = false;
    const vx = (t.x - this.was.x) / Math.max(dt, 1e-3), vz = (t.z - this.was.z) / Math.max(dt, 1e-3), known = Math.hypot(vx, vz) < 60; this.was = { x: t.x, z: t.z }; this.goes = { x: known ? damp(this.goes.x, vx, 5, dt) : 0, z: known ? damp(this.goes.z, vz, 5, dt) : 0 };
    // Prey that has slipped out of sight is given up, so that it can leave its hiding place again.
    const blind = t.wanted && sight === 0, there = Math.hypot(this.goal.x - b.x, this.goal.z - b.z) < 26; this.shy = Math.max(this.shy - dt, this.shy > 0 && blind ? WARY * mode.peace : 0);
    const level = (h: number) => clamp((b.floor + h - b.y) / 8, -1, 1);
    if (this.mood === 'cruise') {
      if (flat < sight && (flat < 12 || dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw) > 0)) { this.mood = 'notice'; this.timer = t.quick ? 0.9 : 2.2 * mode.warn; }
      else if (this.timer <= 0 || there) {
        if (blind || (t.wanted && this.shy > 0)) { this.depart(b, t); this.timer = 14; } else {
        // Wide passes that keep crossing the water above the player.
        const on = (a: number, r: number) => ((t.x + Math.cos(a) * r - b.x) * Math.sin(b.yaw) + (t.z + Math.sin(a) * r - b.z) * Math.cos(b.yaw)) / (Math.hypot(t.x + Math.cos(a) * r - b.x, t.z + Math.sin(a) * r - b.z) || 1); // of three places it takes the one that lies most nearly ahead, so its way is one long curve
        const r = 15 + this.rand() * 75, a = [0, 0, 0].map(() => this.rand() * Math.PI * 2).reduce((u, v) => (on(v, r) > on(u, r) ? v : u)); this.goal = { x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r }; const d = Math.hypot(this.goal.x, this.goal.z); if (d > this.edge) { this.goal.x *= this.edge / d; this.goal.z *= this.edge / d; } this.timer = 14; }
      }
    } else if (this.mood === 'notice') {
      if (sight === 0) this.lose(); else if (this.timer <= 0) { this.mood = 'stoop'; this.timer = STOOP; }
      this.goal = { x: t.x, z: t.z };
    } else if (this.mood === 'stoop') {
      if (sight === 0 || t.sheltered || this.timer <= 0) this.lose();
      else { const ahead = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw); this.goal = { x: t.x, z: t.z }; if (flat < b.length * (t.quick ? 0.93 : 0.98) && ahead > b.length * (t.quick ? 0.39 : 0.35) && Math.abs(dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw)) < b.length * (t.quick ? 0.15 : 0.45) && Math.abs(dy + b.length * 0.05) < b.length * 0.12) { this.mood = 'strike'; this.timer = t.quick ? 0.16 : TELEGRAPH * mode.warn; this.aim = { x: t.x + this.goes.x * LEAD, y: t.y, z: t.z + this.goes.z * LEAD }; } }
    } else if (this.mood === 'strike') {
      // Committed: it goes for where the prey seemed to be going, so a sharp turn at the right moment saves you.
      this.goal = { x: this.aim.x, z: this.aim.z }; if (this.timer <= 0) { grab = true; this.lose(); }
    } else if (this.timer <= 0) { this.mood = 'cruise'; this.timer = 0; } else if (there) this.depart(b, t);

    if (Number.isNaN(this.goal.x)) this.depart(b, t);
    // It never stops. While it looks it circles its prey, and it slows as it closes in. If the prey is under its body, it first swims on.
    const L = b.length, low = this.mood === 'stoop' || this.mood === 'strike', looks = this.mood === 'notice', far = flat / L, off = wrapAngle(Math.atan2(this.goal.x - b.x, this.goal.z - b.z) - b.yaw), under = this.mood === 'stoop' && far < 0.36;
    const arc = looks ? Math.min(Math.max(0, this.timer + 0.1) * 1.15, lerp(1.95, 0, smooth(0.45, 1.8, far))) : 0, way = b.yaw + (under ? 0 : off + (off > 0 ? -arc : arc));
    const pace = looks ? 0.4 : this.mood === 'strike' ? lerp(0.12, 0.7, smooth(0.36, 0.8, far)) : this.mood === 'cruise' ? 0.65 : this.mood === 'stoop' && !under ? lerp(0.12, 0.8, smooth(0.45, 1.5, far)) : 0.8;
    return { x: Math.sin(way) * pace, z: Math.cos(way) * pace, up: low ? clamp((dy + L * 0.05) / 5, -1, 1) : level(looks ? 9 : HEIGHT), dash: this.mood === 'stoop' && flat > L * 1.3, grab, bank: low || looks ? 1 : 0.7 };
  }
  private lose(): void { if (this.mood !== 'cruise') this.escaped++; this.mood = 'climb'; this.timer = 18; this.shy = SHY * mode.peace; this.goal = { x: NaN, z: NaN }; }
}
