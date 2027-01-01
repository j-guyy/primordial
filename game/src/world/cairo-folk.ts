import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { cairoFlock, stripedFish } from '../creature/cairo-fish.ts';
import type { Flock } from '../creature/kit.ts';
import { BANKS, riverMid, RIVER } from '../game/cairo-map.ts';
import { keepOut } from '../game/drowned-wood.ts';
import type { Groenlandaspis } from '../game/groenlandaspis.ts';
import type { Local } from './community.ts';

/**
 * Fish that only live beside the player: shoals of small spiny fish, and others of its own kind that nose about on the bottom. They hunt nothing, hide from the player's hunter and hinder nobody.
 * Both kinds are known from Cairo, and several Groenlandaspis lay close together there. How they kept company is our guess.
 */
type Spot = { x: number; z: number };
interface One { x: number; y: number; z: number; yaw: number; speed: number; turn: number; length: number; beat: number; seed: number; /** 0 while it is out of sight, 1 when all there. */ here: number }
interface Band { kin: boolean; x: number; z: number; goal: Spot; rest: number; list: One[]; fright: number; on: boolean }
/** How far off a band comes and goes: behind what the water lets one see. */ const FAR = { pool: 190, river: 330, wood: 400, way: 330 };
export class CairoFolk {
  readonly root = new THREE.Group(); private small: Flock; private kin: Flock; readonly striped: Flock; readonly bands: Band[] = []; private was = ''; private r = rng(3859); private clock = 0;
  constructor(private ground: (x: number, z: number) => number, low: boolean) {
    const shoal = low ? 7 : 11; for (let i = 0; i < 4; i++) this.bands.push(this.band(false, shoal)); for (let i = 0; i < 2; i++) this.bands.push(this.band(true, 3)); const D = low ? 0.45 : 1; this.small = cairoFlock('cairo-acanthodian', shoal * 4, D); this.kin = cairoFlock('groenlandaspis', 5, low ? 0.5 : 1.2);
    this.striped = stripedFish(low ? 1 : 2);
    this.root.add(this.small.mesh, this.kin.mesh, this.striped.mesh);
  }
  private band(kin: boolean, n: number): Band { return { kin, x: 0, z: 0, goal: { x: 0, z: 0 }, rest: 0, fright: 0, on: false, list: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, turn: 0, length: 1, beat: this.r() * 9, seed: this.r() * 6.28, here: 0 })) }; }
  /** Whether a fish may be here: in water deep enough, and where the player can see it. */
  private wet(x: number, z: number, level: number, L: number): boolean { return level - this.ground(x, z) > 5 + L * 0.45; }
  private pick(me: Spot & { yaw: number }, near: number, far: number, level: number, L: number, ahead: number, river: boolean): Spot | null {
    for (let i = 0; i < 12; i++) { const a = me.yaw + (this.r() - 0.5) * ahead, d = lerp(near, far, this.r()), p = { x: me.x + Math.sin(a) * d, z: me.z + Math.cos(a) * d }; if (river) p.x = riverMid(p.z) + (this.r() - 0.5) * (RIVER.half * 1.2); if (this.wet(p.x, p.z, level, L) && !BANKS.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + 12)) return p; } return null;
  }
  update(dt: number, R: Groenlandaspis): void {
    const me = R.me, where = R.way ? 'way' : R.place, river = where === 'river', far = FAR[where], on = R.ebb === null; // Keep the marked fish in the scene for the closing shot. The chapter poses it then.
    this.small.mesh.visible = this.kin.mesh.visible = on;
    if (!on) return; this.clock += dt; const fresh = where !== this.was; this.was = where; this.deep = me.y; const first = fresh || Math.hypot(me.x - this.at.x, me.z - this.at.z) > 200; this.at = { x: me.x, z: me.z };
    const hunter = R.way ? R.way.shark : where === 'wood' ? R.shark : where === 'pool' ? R.pool.hunter : R.river.nearest(me);
    const k = where === 'pool' ? 0.45 : 1; let a = 0, b = 0; for (const [n, B] of this.bands.entries()) {
      const L = B.kin ? me.L : where === 'pool' ? 3.4 : 8, size = (i: number) => L * (B.kin ? [1, 0.85, 1.2][i % 3] : 0.8 + 0.4 * ((i * 0.37) % 1));
      if (first || !B.on || Math.hypot(B.x - me.x, B.z - me.z) > far + 40) {
        const p = first ? this.pick(me, (60 + n * 22) * k, (130 + n * 30) * k, R.level, L, n % 4 ? 3.4 : 1.1, river) : this.pick(me, far * 0.82, far, R.level, L, 2.4, river); B.on = !!p; if (p) { B.x = p.x; B.z = p.z; B.goal = { ...p }; B.rest = 0; B.fright = 0; B.list.forEach((f, i) => { f.length = size(i); const q = this.slot(B, f, i); f.x = q.x; f.z = q.z; f.y = this.high(B, f, R.level); f.yaw = this.r() * 6.28; f.speed = 0; f.here = first ? 1 : 0; }); }
      }
      if (B.on) {
        // The band wanders from place to place about the player, and now and then stops.
        B.rest -= dt; const dx = B.goal.x - B.x, dz = B.goal.z - B.z, d = Math.hypot(dx, dz); if (d < 12 && B.rest < 0) { B.rest = B.kin ? 3 + 5 * this.r() : 0.5 + 2 * this.r(); const p = this.pick(me, 50 * k, where === 'way' ? 150 : 210 * k, R.level, L, n % 4 ? 4.4 : 1.8, river); if (p) B.goal = p; }
        B.fright = Math.max(0, B.fright - dt); const go = B.rest > 0 ? 0 : (B.kin ? 0.8 : 2.4) * L * (1 + B.fright); if (d > 1) { const s = Math.min(d, go * dt); B.x += (dx / d) * s; B.z += (dz / d) * s; }
        B.list.forEach((f, i) => {
          const q = this.slot(B, f, i); let vx = (q.x - f.x) * 1.3, vz = (q.z - f.z) * 1.3, scared = 0; for (const [e, room] of [[me, me.L * 0.9 + L * 2.2], [hunter, hunter.length * 0.9 + 30]] as const) { const ex = f.x - e.x, ez = f.z - e.z, w = Math.hypot(ex, ez) || 1, k = clamp(1 - w / room); if (k > 0) { vx += (ex / w) * k * L * 16; vz += (ez / w) * k * L * 16; scared = Math.max(scared, k); } } if (scared > 0.3) B.fright = Math.max(B.fright, 1.2);
          const want = Math.hypot(vx, vz), top = L * (B.kin ? 2 + 3 * scared : 4.5 + 7 * scared), v = Math.min(want, top), still = want < L * 0.25, goal = still ? f.yaw : Math.atan2(vx, vz), turn = clamp(wrapAngle(goal - f.yaw) * 4, -5, 5); f.turn = damp(f.turn, turn, 8, dt); f.yaw += f.turn * dt; f.speed = damp(f.speed, still ? L * 0.06 : v * (0.35 + 0.65 * Math.max(0, Math.cos(goal - f.yaw))), 4, dt); let x = f.x + Math.sin(f.yaw) * f.speed * dt, z = f.z + Math.cos(f.yaw) * f.speed * dt; const p = { x, z }; if (where === 'wood') keepOut(p, f.length * 0.4); else for (const t of BANKS) { const tx = p.x - t.x, tz = p.z - t.z, w = Math.hypot(tx, tz) || 1, m = t.r + f.length * 0.4; if (w < m) { p.x = t.x + (tx / w) * m; p.z = t.z + (tz / w) * m; } } x = p.x; z = p.z;
          const dry = !this.wet(x, z, R.level, f.length * 0.6); if (!dry) { f.x = x; f.z = z; } else f.yaw += 2.4 * dt; f.y = damp(f.y, this.high(B, f, R.level), 2.5, dt); f.here = damp(f.here, dry || !this.wet(f.x, f.z, R.level, 0) ? 0 : 1, 1.6, dt); f.beat += dt * (3.4 + (f.speed / f.length) * 5);
        });
      }
      for (const f of B.list) { const nose = B.kin && B.rest > 0 ? 0.32 : 0.03, l = B.on ? f.length * f.here : 0, slot = B.kin ? b++ : -1;
        const flock = slot < 0 ? this.small : slot === 0 ? this.striped : this.kin;
        const i = slot < 0 ? a++ : Math.max(0, slot - 1); if (fresh || first) flock.moved(i); flock.set(i, f, l < 0.2 ? 0 : l, f.yaw, nose, f.beat, Math.min(1.4, 0.4 + (f.speed / f.length) * 0.35), 0, f.turn * 0.22, f.turn * 0.08); }
    }
  }
  private at: Spot = { x: 1e9, z: 0 }; /** How deep the player swims: shoals keep near that, so that they are in view. */ private deep = 0;
  /** Where a fish would like to be within its band. */
  private slot(B: Band, f: One, i: number): Spot { const L = f.length, t = this.clock, w = B.kin ? 3.2 : 1.25, R = L * w * Math.sqrt(i + 0.6), a = i * 2.399 + 0.25 * Math.sin(t * 0.3 + f.seed); return { x: B.x + Math.sin(a) * R + L * 0.5 * Math.sin(t * 0.7 + f.seed), z: B.z + Math.cos(a) * R + L * 0.5 * Math.cos(t * 0.6 + f.seed * 2) }; }
  private high(B: Band, f: One, level: number): number { const g = this.ground(f.x, f.z), deep = Math.max(0, level - g), L = f.length; return g + (B.kin ? Math.min(deep * 0.6, L * (B.rest > 0 ? 0.24 : 0.42)) : clamp(lerp(deep * (0.3 + 0.28 * ((f.seed * 1.7) % 1)), this.deep - g + L * (1.9 * ((f.seed * 1.7) % 1) - 1.3), 0.88), Math.min(L * 0.5, deep * 0.5), Math.max(L * 0.5, deep - L * 0.5))); }
  *all(): Generator<Local> { for (const B of this.bands) if (B.on) for (const f of B.list) if (f.here > 0.5) yield { id: B.kin ? 'groenlandaspis' : 'cairo-acanthodian', x: f.x, y: f.y, z: f.z, length: f.length }; }
}
