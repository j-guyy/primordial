import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { ledge as wall } from '../game/tide.ts';

interface P { x: number; y: number; z: number }
/** How far apart the schools are, and how far off one is taken round to the other side, lost in the haze. */
const GAP = 250, TURN = 0.55;
/** Schools of small fish off the wall, so that the open water is not empty. Nobody hunts them: they keep out of reach and open up where the player swims through. That so many lived there is our guess. */
export class Offing {
  private schools: (P & { way: number; off: number; out: number; high: number; yaw: number })[]; private each: number; private fish: { a: number; r: number; h: number; s: number }[]; private t = 0; /** 0 to 1: they make wide room for an animal that comes to rest, and are gone in the end. */ room = 0; private art: Flock; private ledge: (x: number, y: number) => number;
  constructor(art: Flock, schools: number, /** Where the wall stands at a height. */ ledge = wall) { this.ledge = ledge;
    const r = rng(77); this.art = art; this.each = Math.floor(art.count / schools); this.schools = Array.from({ length: schools }, (_, k) => ({ x: 0, y: -60, z: 0, way: k % 2 ? -1 : 1, off: k * GAP + r() * 60, out: [70, 210, -60, 130, 260][k % 5] + r() * 30, high: -22 + r() * 58, yaw: 0 }));
    this.fish = Array.from({ length: art.count }, () => ({ a: r() * 6.283, r: Math.sqrt(r()), h: r() * 2 - 1, s: r() })); for (let i = 0; i < art.count; i++) art.exact.add(i);
  }
  update(dt: number, me: P, level: number, jump = false): void {
    this.t += dt; const span = this.schools.length * GAP, t = this.t;
    this.schools.forEach((s, k) => {
      const at = (((s.off + s.way * t * 13 - me.x) % span) + span * 1.5) % span - span / 2, x = me.x + at, far = jump || Math.abs(x - s.x) > GAP, y = clamp(me.y + s.high, level + 34, -18), z = Math.max(this.ledge(x, y) + 85, me.z + s.out) + 26 * Math.sin(t * 0.13 + k * 2), was = s.z; s.x = x; s.y = far ? y : damp(s.y, y, 0.5, dt); s.z = far ? z : damp(s.z, z, 0.12, dt); if (dt > 0) s.yaw = far ? s.way * Math.PI / 2 : s.yaw + clamp(wrapAngle(Math.atan2(s.way * 13, (s.z - was) / dt) - s.yaw), -TURN * dt, TURN * dt);
      for (let i = 0; i < this.each; i++) {
        const n = k * this.each + i, f = this.fish[n], w = 0.16 + 0.1 * f.s, along = Math.sin(f.a + t * w) * f.r * 58, side = Math.cos(f.a * 1.7 + t * w * 0.8) * f.r * 24, p = { x: s.x + Math.sin(s.yaw) * along + Math.cos(s.yaw) * side, y: s.y + f.h * 17 + 3 * Math.sin(t * 0.5 + f.a * 3), z: s.z + Math.cos(s.yaw) * along - Math.sin(s.yaw) * side }, dx = p.x - me.x, dy = p.y - me.y, dz = p.z - me.z, d = Math.hypot(dx, dy, dz) || 1, push = Math.max(0, 62 + 240 * this.room - d) * 0.8; p.x += dx / d * push; p.y = Math.max(level + 8, p.y + dy / d * push * 0.5); p.z += dz / d * push;
        this.art.set(n, p, (8 + 3 * f.s) * (1 - this.room ** 3), s.yaw + 0.22 * Math.sin(t * w * 2 + f.a), 0.06 * Math.sin(t * 0.5 + f.a * 3), t * (7 + 2 * f.s) + f.a * 5, 0.6);
      }
    });
  }
}
