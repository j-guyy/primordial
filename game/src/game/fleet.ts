import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { gap, LID, SEA, steer, SURFACE, swim, type P, type Swim } from './shale-sea.ts';

/** The rules of the life as Cladoselache, without any graphics. One unit is ten centimetres. */
export const FLEET = 18;
/** Born at about 45 cm is our guess; the grown length, up to about 2 m, is that of the largest fossils. */
export const CLADO_STAGES: Stage[] = [{ name: 'Young', length: 4.5, food: 9 }, { name: 'Half grown', length: 9, food: 5 }, { name: 'Nearly grown', length: 15, food: 9 }, { name: 'Grown', length: FLEET, food: 30 }, { name: 'Well fed', length: FLEET, food: 0 }], /** The size at which it joins the great ball. */ BALL = 3;

// ---- Fish that are run down ------------------------------------------------------------------------------------------------------------------------
export type RunMood = 'cruise' | 'run' | 'spent';
export interface Runner extends Swim { mood: RunMood; left: number; gone: number; way: number; /** Which side it will dodge to next, and how long until then. */ side: number; dodge: number; goal: P; seed: number }
/** Fast fish that swim alone. They weave when they are followed, and lean to one side a moment before each turn. */
export class Runners {
  readonly list: Runner[]; private rand: () => number; private clock = 0;
  constructor(count = 4, rand: () => number = Math.random) { this.rand = rand; this.list = Array.from({ length: count }, () => ({ ...swim(lerp(2.5, 3.1, rand())), mood: 'cruise' as RunMood, left: 0, gone: 0, way: 0, side: 1, dodge: 1, goal: { x: 0, y: 0, z: 0 }, seed: rand() * 9 })); }
  private aim(t: Runner, me: P): void { const a = this.rand() * 6.283, d = 130 * Math.sqrt(this.rand()); let x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; const k = Math.hypot(x, z) / (SEA * 0.85); if (k > 1) { x /= k; z /= k; } t.goal = { x, y: lerp(-25, 70, this.rand()), z }; }
  private put(t: Runner, me: P, d: number): void { const a = this.rand() * 6.283; Object.assign(t, { x: me.x + Math.cos(a) * d, y: clamp(me.y + (this.rand() - 0.5) * 40, -30, 80), z: me.z + Math.sin(a) * d, yaw: this.rand() * 6.283, speed: 16, turn: 0, vy: 0, mood: 'cruise', gone: 0 }); this.aim(t, me); }
  gather(me: P, far: number): void { this.list.forEach((t, i) => this.put(t, me, i ? lerp(110, far * 0.7, this.rand()) : 60)); }
  nearest(p: P): Runner | null { let best: Runner | null = null, d = 1e9; for (const t of this.list) { const k = t.gone > 0 ? 1e9 : gap(t, p); if (k < d) { d = k; best = t; } } return best; }
  take(t: Runner): void { t.gone = 14 + this.rand() * 8; }
  update(dt: number, me: P, hunter: (P & { length: number }) | null, far: number, lid = LID): void {
    this.clock += dt; for (const t of this.list) {
      if (t.gone > 0) { if ((t.gone -= dt) <= 0) this.put(t, me, Math.min(far, 260)); continue; } const d = hunter ? gap(t, hunter) : 1e9; if (gap(t, me) > far) this.put(t, me, Math.min(far * 0.9, 260)); t.left -= dt;
      if (t.mood === 'cruise') { steer(t, dt, Math.atan2(t.goal.x - t.x, t.goal.z - t.z) + 0.3 * Math.sin(this.clock * 0.7 + t.seed), t.goal.y, 17, 1.2, 3); if (Math.hypot(t.goal.x - t.x, t.goal.z - t.z) < 14) this.aim(t, me); if (hunter && d < 30 + hunter.length) { t.mood = 'run'; t.left = 8.5; t.way = Math.atan2(t.x - hunter.x, t.z - hunter.z); t.dodge = 0.8; t.side = this.rand() < 0.5 ? -1 : 1; } }
      else if (t.mood === 'run') {
        // It leans first and turns after that, so whoever watches it can turn with it.
        t.dodge -= dt; if (t.dodge < 0) { t.way = wrapAngle(t.yaw + t.side * lerp(0.7, 1.25, this.rand())); t.dodge = lerp(1.4, 2.3, this.rand()); t.side = this.rand() < 0.68 ? -t.side : t.side; } if (Math.hypot(t.x, t.z) > SEA * 0.93) t.way = Math.atan2(-t.x, -t.z);
        steer(t, dt, t.way, t.y + 7 * Math.sin(this.clock * 1.1 + t.seed), d < 46 ? 36 : 22, 3.4, 7); if (t.left < 0) { t.mood = 'spent'; t.left = 8; } if (d > 95) { t.mood = 'cruise'; this.aim(t, me); }
      } else { steer(t, dt, t.yaw + 0.4 * Math.sin(this.clock * 2 + t.seed), t.y, 17, 1.2, 3); if (t.left < 0) { t.mood = 'cruise'; this.aim(t, me); } }
      t.y = clamp(t.y, lid + 9, SURFACE - 10);
    }
  }
}
/** How well it stays on the tail of a fish, 0 to 1. Only from behind can it swallow one, tail first, as its fossils show. */
export class Tail {
  level = 0; on: Runner | null = null;
  update(dt: number, mouth: P, yaw: number, t: Runner | null): void { if (t !== this.on) { this.on = t; this.level = 0; } if (!t) return; const back = { x: t.x - Math.sin(t.yaw) * t.length * 0.4, y: t.y, z: t.z - Math.cos(t.yaw) * t.length * 0.4 }, d = gap(back, mouth), off = Math.abs(wrapAngle(Math.atan2(mouth.x - t.x, mouth.z - t.z) - t.yaw - Math.PI)), with_ = Math.abs(wrapAngle(yaw - t.yaw)), near = d < 21 && (off < 1.25 || d < 6) && with_ < 1.4; this.level = clamp(this.level + dt * (near ? (t.mood === 'spent' ? 1.3 : 0.6) : d < 60 ? -0.05 : -0.4)); }
}

// ---- Packing a school -----------------------------------------------------------------------------------------------------------------------------
/** Going round a school without pause frightens it into a ball. `pack` rises while the player circles, whichever way round. */
export class Herding {
  private was: number | null = null; /** How fast it goes round, in radians a second. */ rate = 0; /** Whether it is circling now. */ on = false;
  reset(): void { this.was = null; this.rate = 0; this.on = false; }
  /** What to add to how tightly the school is packed. */
  update(dt: number, s: P, me: P): number { const a = Math.atan2(me.x - s.x, me.z - s.z), d = Math.hypot(me.x - s.x, me.z - s.z), high = Math.abs(me.y - s.y); if (this.was !== null && dt > 0) this.rate = damp(this.rate, wrapAngle(a - this.was) / dt, 4, dt); this.was = a; this.on = d < 62 && d > 11 && high < 34 && Math.abs(this.rate) * d > 15; return this.on ? dt * 0.24 * clamp(Math.abs(this.rate) * d / 34, 0.5, 1.25) : -dt * (d < 90 ? 0.035 : 0.3); }
}

// ---- The great ball -------------------------------------------------------------------------------------------------------------------------------
export type Burst = 'deep' | 'rising' | 'up' | 'down';
/** A giant that comes up through the ball from the dark. First it can only be made out as a shadow right below; then it shoots up. */
export class Breacher implements Swim {
  x = 0; y = -60; z = 0; yaw = 0; pitch = 0; turn = 0; speed = 0; vy = 0; phase = 0; length: number; mood: Burst = 'deep'; left = 5; jaw = 0; private from: P = { x: 0, y: 0, z: 0 }; private way = 0;
  constructor(length: number) { this.length = length; }
  /** `wait`: seconds before it starts. */ reset(c: P, wait: number, rand: () => number = Math.random): void { const a = rand() * 6.283; this.mood = 'deep'; this.left = wait; this.x = c.x + Math.cos(a) * 60; this.z = c.z + Math.sin(a) * 60; this.y = LID - 20; this.pitch = 0; this.yaw = a; this.jaw = 0; }
  /** Where it will come through: a line from below to above the middle of the ball. */ get line(): P { return this.from; }
  /** Seconds of warning. */ static readonly WARN = 1.7;
  update(dt: number, c: P, warn = 1, rand: () => number = Math.random): 'shadow' | 'bursts' | null {
    this.left -= dt; this.phase += dt * (1.2 + this.speed * 0.05); const was = { x: this.x, y: this.y, z: this.z }; let news: 'shadow' | 'bursts' | null = null;
    if (this.mood === 'deep') { steer(this, dt, Math.atan2(c.x - this.x, c.z - this.z) + 1.2, LID - 14, 24, 0.8, 2); this.jaw = damp(this.jaw, 0.04, 4, dt); if (this.left < 0) { this.mood = 'rising'; this.left = Breacher.WARN * warn; this.way = rand() * 6.283; const r = rand() * 7; this.from = { x: c.x + Math.cos(this.way) * r, y: c.y, z: c.z + Math.sin(this.way) * r }; news = 'shadow'; } return news; }
    if (this.mood === 'rising') { // gathers itself right under the ball, and grows out of the dark
      const u = 1 - this.left / (Breacher.WARN * warn), y = lerp(c.y - 88, c.y - 58, u); this.x = damp(this.x, this.from.x, 5, dt); this.z = damp(this.z, this.from.z, 5, dt); this.y = damp(this.y, y, 3.5, dt); this.pitch = damp(this.pitch, 1.25, 4, dt); this.yaw += wrapAngle(this.way - this.yaw) * (1 - Math.exp(-4 * dt)); this.jaw = damp(this.jaw, 0.15, 4, dt); this.speed = 18; if (this.left < 0) { this.mood = 'up'; this.left = 1.05; this.speed = 60; news = 'bursts'; } return news;
    }
    if (this.mood === 'up') { this.speed = damp(this.speed, 128, 6, dt); this.y += this.speed * 0.95 * dt; this.x += Math.sin(this.yaw) * this.speed * 0.16 * dt; this.z += Math.cos(this.yaw) * this.speed * 0.16 * dt; this.jaw = damp(this.jaw, this.left > 0.3 ? 1 : 0.1, 11, dt); if (this.y > SURFACE - 20) { this.y = SURFACE - 20; this.left = Math.min(this.left, 0); } if (this.left < 0) { this.mood = 'down'; this.left = 6.5; } return null; }
    // Over the top it tips forward and glides back down.
    this.pitch = damp(this.pitch, -0.55, 1.5, dt); this.speed = damp(this.speed, 32, 1.4, dt); this.yaw += 0.25 * dt; this.turn = 0.25; this.jaw = damp(this.jaw, 0.05, 4, dt); this.x += Math.sin(this.yaw) * Math.cos(this.pitch) * this.speed * dt; this.z += Math.cos(this.yaw) * Math.cos(this.pitch) * this.speed * dt; this.y = Math.max(LID - 16, this.y + Math.sin(this.pitch) * this.speed * dt); if (this.left < 0) { this.mood = 'deep'; this.left = lerp(0.8, 2.6, rand()); } void was; return null;
  }
  /** Whether somebody is caught in the rush. */
  hits(p: P, size: number): boolean { return this.mood === 'up' && Math.hypot(p.x - this.x, p.z - this.z) < this.length * 0.2 + size * 0.24 && p.y > this.y - this.length * 0.3 && p.y < this.y + this.length * 0.55 + size * 0.1; }
}

/** One fish of the great ball. */
export interface Member extends P { yaw: number; pitch: number; length: number; phase: number; turn: number; gone: boolean; r: number; high: number; a: number; fast: number; seed: number; /** How far it has been pushed aside, and where to. */ px: number; py: number; pz: number }
/** Hundreds of fish that circle in one ball, layer upon layer, and open up round whatever comes at them. */
export class Crowd {
  readonly list: Member[]; x = 0; y = 0; z = 0; /** How wide the ball is. */ wide = 15; /** Seconds until they have closed up again after a dash through them. */ shy = 0; private clock = 0;
  constructor(count: number, rand: () => number = Math.random) { this.list = Array.from({ length: count }, () => { const u = rand() * 2 - 1, r = Math.cbrt(0.08 + 0.92 * rand()); return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, length: lerp(1.3, 1.9, rand()), phase: rand() * 9, turn: 0, gone: false, r: r * Math.sqrt(1 - u * u), high: u * r, a: rand() * 6.283, fast: lerp(0.8, 1.2, rand()), seed: rand() * 9, px: 0, py: 0, pz: 0 }; }); }
  get full(): number { return this.list.reduce((n, f) => n + (f.gone ? 0 : 1), 0) / this.list.length; }
  place(x: number, y: number, z: number): void { Object.assign(this, { x, y, z }); for (const f of this.list) { f.gone = false; f.px = f.py = f.pz = 0; } }
  nearest(p: P, reach: number): Member | null { let best: Member | null = null, d = reach; for (const f of this.list) { if (f.gone) continue; const k = gap(f, p); if (k < d) { d = k; best = f; } } return best; }
  /** `from`: whoever they shrink back from, and how far. */
  update(dt: number, from: ReadonlyArray<P & { r: number }>): void {
    this.clock += dt; this.shy = Math.max(0, this.shy - dt); const T = this.clock, full = this.full, wide = (this.wide = damp(this.wide, lerp(9, 15.5, Math.sqrt(full)) * (this.shy > 0.6 ? 1.75 : 1), this.shy > 0.6 ? 4 : 1.8, dt)) * (1 + 0.06 * Math.sin(T * 0.9)), ease = 1 - Math.exp(-7 * dt), back = Math.exp(-1.5 * dt);
    for (const f of this.list) {
      if (f.gone) continue; const layer = Math.sin(f.high * 3.1 + T * 0.13) > -0.25 ? 1 : -1, v = (17 * f.fast) / Math.max(3.5, f.r * wide); f.a += layer * v * dt; const r = wide * (f.r * (1 + 0.1 * Math.sin(T * 1.1 + f.seed))), gx = this.x + Math.cos(f.a) * r, gz = this.z + Math.sin(f.a) * r, gy = this.y + f.high * wide * 1.15 + 1.2 * Math.sin(T * 0.8 + f.seed * 2);
      for (const o of from) { const dx = gx + f.px - o.x, dy = gy + f.py - o.y, dz = gz + f.pz - o.z, d = Math.hypot(dx, dy, dz) || 1; if (d < o.r) { const k = ((o.r - d) / d) * ease * 1.4; f.px += dx * k; f.py += dy * k; f.pz += dz * k; } } f.px *= back; f.py *= back; f.pz *= back;
      const x = gx + f.px, y = gy + f.py, z = gz + f.pz, vx = (x - f.x) / Math.max(dt, 1e-3), vz = (z - f.z) / Math.max(dt, 1e-3), vy = (y - f.y) / Math.max(dt, 1e-3), fast = Math.hypot(vx, vz); Object.assign(f, { x, y, z }); if (fast > 1 && fast < 400) { const off = wrapAngle(Math.atan2(vx, vz) - f.yaw); f.turn = damp(f.turn, clamp(off * 6, -6, 6), 8, dt); f.yaw = wrapAngle(f.yaw + off * (1 - Math.exp(-9 * dt))); f.pitch = damp(f.pitch, clamp(Math.atan2(vy, fast), -0.9, 0.9), 6, dt); } f.phase += dt * (5 + Math.min(40, fast) * 0.25);
    }
  }
}
