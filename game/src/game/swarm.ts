import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { Feeder, spread, type Spot } from './clouds.ts';

/**
 * What gives a filter feeder something to chase and something to ride, with nothing drawn. A swarm is a dense knot of small swimmers that
 * scatters from a wide open net; a river is a band of fast water that winds towards a bloom. No fossil shows either here: both are our guess.
 */
export interface Hunter { mouth: Spot; x: number; y: number; z: number; yaw: number; length: number; quick: number; net: number }
export class Swarm implements Spot {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; /** How frightened it is, and how long it can still race away, each 0 to 1. */ fear = 0; breath = 1; /** How worn out it is by a long chase, 0 to 1. It gets its strength back once the feeder is far away. */ tired = 0; /** Seconds until there is one. */ wait = 3; private bend = 1; private time = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get here(): boolean { return this.wait <= 0; }
  /** Puts a new one a short swim ahead of the feeder. */
  come(m: Hunter, low: number, high: number): void { const S = spread(m.length), a = m.yaw + (this.rand() - 0.5) * 2.2, d = S * lerp(300, 430, this.rand()); this.x = m.x + Math.sin(a) * d; this.z = m.z + Math.cos(a) * d; this.y = clamp(m.y + (this.rand() - 0.5) * S * 60, low, high); this.yaw = this.rand() * 6.283; this.fear = this.speed = this.tired = 0; this.breath = 1; this.bend = this.rand() < 0.5 ? -1 : 1; this.wait = 0; }
  /** How close a feeder gets before they scatter: a shut net hardly stirs the water. */
  static notice(m: Hunter): number { return spread(m.length) * lerp(52, 130, m.net); }
  /** Returns whether the net has closed over it. */
  update(dt: number, m: Hunter, low: number, high: number): boolean {
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.come(m, low, high); return false; }
    this.time += dt; const S = spread(m.length), dx = this.x - m.mouth.x, dy = this.y - m.mouth.y, dz = this.z - m.mouth.z, d = Math.hypot(dx, dy, dz); if (d > S * 900) { this.wait = 1.5; return false; }
    if (d < Swarm.notice(m)) this.fear = 1; else this.fear = Math.max(0, this.fear - dt / 2.5); const flees = this.fear > 0.3; this.tired = clamp(this.tired + (flees ? dt / 12 : d > S * 400 ? -dt / 30 : 0)); this.breath = clamp(this.breath + (flees ? -dt / 3 : dt / 8));
    // Faster than an open net at first, and never as fast as a surge. After about three seconds it tires.
    const go = Feeder.OPEN * m.quick * (flees ? lerp(0.4, 1.12, smooth(0, 0.35, this.breath)) * lerp(1, 0.55, this.tired) : 0.16), way = flees ? Math.atan2(dx, dz) + this.bend * 0.55 * Math.sin(this.time * 1.1) : this.yaw + 0.3 * this.bend; this.yaw += clamp(wrapAngle(way - this.yaw), -2.4 * dt, 2.4 * dt); this.speed = damp(this.speed, go, 3.5, dt);
    this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = clamp(this.y + (flees ? this.bend * 0.22 * this.speed : Math.sin(this.time * 0.5) * S * 3) * dt, low, high);
    if (d < (S * 27 + m.length * 0.24) * (1 + 0.6 * this.tired) && m.net > 0.5) { this.wait = 4.5; return true; } return false;
  }
}

/** A band of fast water from one place to another. */
export class River {
  readonly points: Spot[] = []; readonly wide: number; readonly pace: number; private static N = 56;
  constructor(from: Spot, to: Spot, length: number, seed: number) {
    const S = spread(length), n = River.N, dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1, side = Math.min(S * 150, l * 0.13); this.wide = S * 58; this.pace = Feeder.OPEN * Math.pow(length / 20, 0.68) * 1.5;
    for (let i = 0; i <= n; i++) { const u = i / n, ease = Math.sin(u * Math.PI) ** 0.6, b = side * ease * Math.sin(u * l / (S * 210) + seed); this.points.push({ x: from.x + dx * u + dz / l * b, y: lerp(from.y, to.y, u) + S * 26 * ease * Math.sin(u * l / (S * 260) + seed * 2), z: from.z + dz * u - dx / l * b }); }
  }
  /** How strongly it carries whoever is here, which way it runs, where its middle is, and a place to aim for. */
  at(p: Spot): { on: number; x: number; z: number; middle: Spot; ahead: Spot; part: number } {
    const L = this.points; let low = 1e18, at = 0, k0 = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, k = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1)), d = (p.x - a.x - x * k) ** 2 + (p.y - a.y - y * k) ** 2 + (p.z - a.z - z * k) ** 2; if (d < low) { low = d; at = i; k0 = k; } }
    const a = L[at], b = L[at + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, middle = { x: lerp(a.x, b.x, k0), y: lerp(a.y, b.y, k0), z: lerp(a.z, b.z, k0) }, d = Math.hypot(p.x - middle.x, (p.y - middle.y) * 0.6, p.z - middle.z); return { on: smooth(this.wide * 1.25, this.wide * 0.55, d), x: (b.x - a.x) / l, z: (b.z - a.z) / l, middle, ahead: L[Math.min(L.length - 1, at + 3)], part: (at + k0) / (L.length - 1) };
  }
}
