import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { BAY, deep, nearest, type Bay } from './bay.ts';
import type { Stage } from './life.ts';
import { Swimmer } from '../creature/swimmer.ts';
import type { Limit } from '../creature/walker.ts';
import type { Lumps } from '../world/solid.ts';

/**
 * How Dunyu lives: it gathers speed with its tail, then holds still and coasts on its shield and its side fins, and sucks up what has settled
 * on the mud. A beat of the tail low down blows that food away, and big hunters feel it. That the long side fins of its relatives gave lift was
 * worked out with a computer; that Dunyu fed and hid like this is our guess. Lengths are cm, times seconds.
 */
export const DUNYU_STAGES: Stage[] = [{ name: 'Small', length: 5, food: 56 }, { name: 'Half grown', length: 11, food: 84 }, { name: 'Full grown', length: 18, food: 3 }, { name: 'Among its kind', length: 19, food: 0 }];
export const DUNYU_FULL = 19;

export interface GlideSteer { x: number; z: number; /** Turns while it coasts: -1 for left, 1 for right. */ side: number; /** Beats its tail. */ beat: boolean; /** Holds itself up against the water, to slow down. */ brake: boolean; up: number; dash: boolean }
/** Height is worth speed, and speed is worth height. */
const WEIGHT = 26;
export class Glider extends Swimmer {
  /** How far it has settled into the mud, 0 to 1. */ settled = 0; /** 1 at a beat of the tail, fading once it holds still. */ loud = 0; beating = false; /** Seconds since the last beat. */ coast = 0; private landed = 0;
  get buried(): boolean { return this.settled > 0.95; }
  /** Down where food can be reached, and where a beat would stir it up. */
  get low(): boolean { return this.altitude < 5 * this.size + 1.4; }
  glide(dt: number, want: GlideSteer, limit: Limit, others: Lumps[] = []): void {
    const F = this.fins, quick = Math.sqrt(this.size) * this.pace, cruise = F.cruise * quick, p = this.position, beat = want.beat || want.dash; this.dashing = want.dash && this.stamina > (this.dashing ? 0 : 0.25); this.stamina = clamp(this.stamina + (this.dashing ? -dt / F.dashTime : dt / F.rest));
    this.beating = beat; this.coast = beat ? 0 : this.coast + dt; this.loud = beat ? Math.max(damp(this.loud, this.dashing ? 1.3 : 1, 5, dt), this.loud) : Math.max(0, this.loud - dt / 1.3); if (beat && !this.dashing) this.loud = Math.min(1, this.loud);
    const rate = F.turn / Math.sqrt(Math.max(0.3, this.size)), share = clamp(this.speed / cruise); let turn = 0; if (beat && Math.hypot(want.x, want.z) > 0.05) turn = clamp(wrapAngle(Math.atan2(want.x, want.z) - this.yaw) * 3.5, -rate, rate); else if (!beat) turn = -want.side * rate * lerp(0.3, 0.62, share);
    if (this.settled > 0.2) turn *= 0.2; this.turn = damp(this.turn, turn, 5, dt); this.yaw += this.turn * dt;
    if (beat) this.speed = damp(this.speed, Math.max(this.dashing ? F.dash * quick : cruise, this.speed * 0.9), this.dashing ? 5 : 2.6, dt); else this.speed *= Math.exp(-dt * ((this.low ? 0.13 : 0.2) + Math.abs(this.turn) * 0.07 + (want.brake ? 2.2 : 0) + (this.landed > 0.3 ? 2.6 : 0)));
    const lift = want.up > 0 ? (beat ? F.climb * quick : this.speed * 0.6 * smooth(0.12, 0.5, share)) : want.up < 0 ? -Math.max(F.climb * quick * 0.8, this.speed * 0.62) : beat ? 0 : -F.climb * quick * 0.16 * (1 - 0.75 * share);
    this.velocity.set(Math.sin(this.yaw) * this.speed, damp(this.velocity.y, lift, 5, dt), Math.cos(this.yaw) * this.speed); const was = p.y; p.addScaledVector(this.velocity, dt); limit(p, 0);
    const touch = this.solids.push(p, this.yaw, this.pitch, this.size, F.bulk, others); this.blocked = touch.hit ? 0.3 : Math.max(0, this.blocked - dt); if (touch.hit) { this.yaw += clamp(touch.twist, -1.6 * dt, 1.6 * dt); this.speed = Math.max(0, this.speed - Math.min(this.speed * dt * 7, touch.back / Math.max(dt, 1e-3) * 0.6)); }
    const floor = this.floor(), top = floor + F.ceiling; if (p.y < floor) { p.y = damp(p.y, floor, 18, dt); this.velocity.y = Math.max(0, this.velocity.y); } if (p.y > top) p.y = damp(p.y, top, 4, dt);
    const rise = p.y - was; if (!touch.hit) this.speed = Math.sqrt(Math.max(0, this.speed ** 2 - 2 * WEIGHT * this.size * (rise > 0 && beat ? rise * 0.35 : rise)));
    // Sunk to the bottom with hardly any speed left, it shuffles down into the mud.
    const down = p.y - floor < 0.8 * this.size + 0.15; this.landed = want.up < 0 && down ? this.landed + dt : 0; this.settled = beat || want.up > 0 ? Math.max(0, this.settled - dt * 4) : (want.up < 0 || this.settled > 0.05) && down && this.speed < cruise * 0.4 ? Math.min(1, this.settled + dt / 0.8) : Math.max(0, this.settled - dt * 2); if (this.settled > 0.3) this.speed *= Math.exp(-6 * dt);
    this.pitch = damp(this.pitch, clamp(Math.atan2(rise / Math.max(dt, 1e-3), Math.max(this.speed, cruise * 0.5)), -0.7, 0.7) * (1 - this.settled), 6, dt);
    this.phase += dt * (beat ? (this.dashing ? 13 : 8.5) : 0.8) / Math.sqrt(Math.max(0.25, this.size)) * 0.62;
  }
}

/** A ribbon of food that slow water has laid down on the mud. */
export interface Crumb { x: number; z: number; here: boolean; /** Seconds since it was eaten or blown away, for the picture. */ gone: number }
export interface Drift { crumbs: Crumb[]; /** How many were taken in the glide that is under way. */ run: number; wait: number }
/** How the ribbons lie for a fish of one size: how many bits, how far apart, how much they wind, and how far from the corals. */
export interface Lay { many: number; gap: number; bend: number; from: number; to: number }
export const LAYS: Lay[] = [{ many: 7, gap: 5.2, bend: 0.012, from: 7, to: 34 }, { many: 10, gap: 9, bend: 0.024, from: 26, to: 190 }, { many: 10, gap: 12, bend: 0.016, from: 26, to: 240 }];
export const DRIFTS = 9, LONGEST = 10;
/** What feeding on it brought. `clean`: the whole ribbon went down in a single glide. */
export interface Sip { taken: number; clean: boolean; run: number }
export class Drifts {
  readonly list: Drift[] = []; lay: Lay = LAYS[0]; private bay: Bay; private rand: () => number;
  constructor(bay: Bay, count = DRIFTS, rand: () => number = Math.random) { this.bay = bay; this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ crumbs: [], run: 0, wait: 0 }); }
  private settle(d: Drift, me: { x: number; z: number }, near: number, far: number): void {
    const L = this.lay, r = this.rand; for (let k = 0; k < 90; k++) {
      const a = r() * 6.283, q = lerp(near, far, Math.sqrt(r())), crumbs: Crumb[] = []; let x = me.x + Math.cos(a) * q, z = me.z + Math.sin(a) * q, yaw = r() * 6.283, ok = true; const bend = (r() < 0.5 ? -1 : 1) * L.bend * (0.4 + r() * 0.8), swing = r() < 0.5 && L.bend > 0.02;
      for (let i = 0; i < L.many && ok; i++) {
        const t = nearest(this.bay, { x, z }), out = t ? Math.hypot(t.x - x, t.z - z) - t.r : 999; ok = Math.hypot(x, z) < BAY * 0.95 && out > 4 && deep(x, z) < 0.05 && (k > 60 || (out > L.from && out < L.to)) && !this.bay.colonies.some((c) => Math.abs(c.x - x) < c.r + 5 + L.gap && Math.abs(c.z - z) < c.r + 5 + L.gap) && !this.list.some((o) => o !== d && o.crumbs.some((c) => c.here && Math.hypot(c.x - x, c.z - z) < L.gap * 3));
        crumbs.push({ x, z, here: true, gone: 0 }); yaw += bend * L.gap * (swing && i > L.many / 2 ? -1.4 : 1); x += Math.sin(yaw) * L.gap; z += Math.cos(yaw) * L.gap;
      }
      if (ok) { d.crumbs = crumbs; d.run = 0; d.wait = 0; return; }
    }
    d.crumbs = []; d.wait = 1.5;
  }
  gather(me: { x: number; z: number }, near: number, far: number): void { for (const d of this.list) d.crumbs = []; this.list.forEach((d, i) => this.settle(d, me, near, lerp(near * 2, far, Math.min(1, (i + 1) / 4)))); }
  /** The closest ribbon that still has something on it, and its nearer end, where a glide should start. */
  start(p: { x: number; z: number }): Crumb | null { let best: Crumb | null = null, far = Infinity; for (const d of this.list) { const c = d.crumbs.filter((o) => o.here); if (c.length < 2) continue; for (const e of [c[0], c[c.length - 1]]) { const k = Math.hypot(e.x - p.x, e.z - p.z); if (k < far) { far = k; best = e; } } } return best; }
  /** Sucks up whatever lies under the mouth. */
  sip(m: { x: number; z: number }, reach: number): Sip | null { for (const d of this.list) { const hit = d.crumbs.filter((c) => c.here && Math.hypot(c.x - m.x, c.z - m.z) < reach); if (!hit.length) continue; for (const c of hit) c.here = false; d.run += hit.length; const over = !d.crumbs.some((c) => c.here); return { taken: hit.length, clean: over && d.run >= this.lay.many - 2, run: d.run }; } return null; }
  /** Somebody else takes a bit. */
  steal(p: { x: number; z: number }, reach: number): boolean { for (const d of this.list) for (const c of d.crumbs) if (c.here && Math.hypot(c.x - p.x, c.z - p.z) < reach) { c.here = false; return true; } return false; }
  /** A beat of the tail blows away what lies here. Returns how many bits. */
  blow(p: { x: number; z: number }, r: number): number { let n = 0; for (const d of this.list) for (const c of d.crumbs) if (c.here && Math.hypot(c.x - p.x, c.z - p.z) < r) { c.here = false; n++; } return n; }
  /** A new glide counts from nothing. */
  fresh(): void { for (const d of this.list) d.run = 0; }
  update(dt: number, me: { x: number; z: number }, far: number): void {
    for (const d of this.list) { let left = 0, close = false; for (const c of d.crumbs) { if (c.here) left++; else c.gone += dt; if (Math.hypot(c.x - me.x, c.z - me.z) < far * 1.2) close = true; } if (!left && (d.wait += dt) > 3) this.settle(d, me, far * 0.45, far * 0.95); else if (left && !close) this.settle(d, me, far * 0.7, far * 1.05); }
  }
}
