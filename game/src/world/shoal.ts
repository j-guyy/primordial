import type * as THREE from 'three/webgpu';
import { Pikaias } from '../creature/pikaia.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import type { Terrain } from './terrain.ts';
import { HOME } from './bounds.ts';
import type { Obstacle } from './flora.ts';
import type { Bulk, Solids } from './solid.ts';
import { Need, Pasture, pursue, type Diet, type Web } from '../game/needs.ts';
import { Follow } from '../core/motion.ts';
import { bearing, Helm } from './helm.ts';

export interface Fish { id: string; /** In somebody's mouth, who says where it is. */ held: boolean; /** Its own hunger, for a kind that hunts. */ need: Need | null; x: number; y: number; z: number; yaw: number; pitch: number; speed: number; length: number; phase: number; group: number; alive: boolean; dart: number; tired: number; veer: number; wait: number; panic: number; flee: number; helm: Helm; /** The spot among the others that it is on its way to, seen from the middle of the group, and for how much longer. */ spot: { x: number; z: number; left: number }; /** The sponge it hides behind. */ nook: Obstacle | null; /** How far its tail is bent for a flick. */ flick: Follow }
export interface Danger { x: number; y: number; z: number; speed: number; reach: number; /** The player's own kind, which swims with it instead of fleeing from it. */ kin?: string }

/** Is this point down among the stems of a sponge, where a big hunter cannot follow? */
export function sheltered(rocks: Obstacle[], x: number, y: number, z: number, room = 3.2): boolean {
  for (const o of rocks) if (Math.abs(o.x - x) < 6 && Math.abs(o.z - z) < 6 && y < o.top && Math.hypot(o.x - x, o.z - z) < o.r + room) return true; return false;
}

/** An angle for x = cos, z = sin: any at all, or within a wide fan around `way`. */
export const towards = (way: number) => (Number.isNaN(way) ? Math.random() * 6.28 : way + (Math.random() - 0.5) * 2.6);

/** Whatever draws the animals. `act` is 1 during a sudden escape. */
export interface Art { mesh: THREE.Object3D; set(i: number, p: { x: number; y: number; z: number }, length: number, yaw: number, pitch: number, phase: number, effort: number, act?: number): void }
/** How a kind of animal swims in company. Speeds are cm/s; the beat is how fast its limbs or tail go; `bulk` is its shape for a length of 1. */
export interface Style { cruise: number; flee: number; dart: number; low: number; band: number; spread: number; full: number; beat: number; bulk: Bulk; /** What a group of them needs, and whether it goes down to the mud for it or stays up. */ diet: Diet; mud: boolean }
const PIKAIA_STYLE: Style = { cruise: 2.6, flee: 9, dart: 19, low: 3, band: 5, spread: 8, full: 5.5, beat: 1.9, bulk: { front: 0.5, back: 0.5, wide: 0.06, tall: 0.075 }, diet: { lasts: 70, fills: 16, range: 34, wakes: 170, rests: 14 }, mud: true };

/** Loose groups of Pikaia that feed near the bottom, dart away from danger, and make for the sponges. */
export class Shoal {
  readonly list: Fish[] = []; readonly art: Art; readonly style: Style; private stones: Obstacle[] = []; private look = 0; private centres: { x: number; z: number; goalX: number; goalZ: number; need: Need }[] = []; /** What it feeds on, and how it finds and catches others. The sea sets this when it is shared. */ web: Web | null = null; food = new Pasture(5, 26); readonly id: string;
  /** `first` leaves room at the front of the draw call, which the player uses when playing as Pikaia. */
  private terrain: Terrain; private rocks: Obstacle[]; private solids: Solids; private first: number; range: number;
  constructor(terrain: Terrain, rocks: Obstacle[], solids: Solids, count: number, groups: number, first = 0, range = HOME, art?: Art, style: Style = PIKAIA_STYLE, id = 'pikaia') {
    this.id = id;
    this.terrain = terrain; this.rocks = rocks; this.solids = solids; this.first = first; this.range = range;
    this.art = art ?? new Pikaias(count + first); this.style = style;
    for (let g = 0; g < groups; g++) this.centres.push({ x: 0, z: 0, goalX: 0, goalZ: 0, need: new Need() });
    for (let i = 0; i < count; i++) this.list.push({ id, held: false, need: style.diet.hunts ? new Need() : null, x: 0, y: 0, z: 0, yaw: Math.random() * 6.28, pitch: 0, speed: 2, length: 4, phase: Math.random() * 6, group: i % groups, alive: true, dart: 0, tired: 0, veer: 0, wait: 0, panic: 0, flee: 0, helm: new Helm(), spot: { x: 0, z: 0, left: 0 }, nook: null, flick: new Follow() });
  }

  /** Puts one group somewhere between two distances from a point: anywhere around it, or roughly in the direction `way`. */
  settle(g: number, x: number, z: number, near: number, far: number, length: number, way = NaN): void {
    const c = this.centres[g]; for (let k = 0; k < 20; k++) { const a = towards(way), r = near + Math.random() * (far - near); c.x = x + Math.cos(a) * r; c.z = z + Math.sin(a) * r; if (Math.hypot(c.x, c.z) < this.range) break; }
    const d = Math.hypot(c.x, c.z); if (d > this.range) { c.x *= this.range / d; c.z *= this.range / d; } c.goalX = c.x; c.goalZ = c.z; c.need.reset();
    for (const f of this.list) if (f.group === g) this.still(f), Object.assign(f, { alive: true, held: false, wait: 0, dart: 0, tired: 0, panic: 0, length: length * (0.8 + Math.random() * 0.4), x: c.x + (Math.random() - 0.5) * 2 * this.style.spread, z: c.z + (Math.random() - 0.5) * 2 * this.style.spread, y: this.terrain.height(c.x, c.z) + this.style.low + Math.random() * this.style.band }), this.free(f);
  }

  /** Moves one that was put down inside a sponge out of it. */
  private free(f: Fish): void { for (let i = 0; i < 24; i++) { if (!this.solids.push(f, f.yaw, f.pitch, f.length, this.style.bulk).hit) break; if (i > 6) f.y += 0.4; } }

  /** One that hunts lets go of what it has. */
  private drop(f: Fish): void { const m = f.need?.reset(); if (m) m.held = false; }
  /** Put down somewhere new. */
  private still(f: Fish): void { this.drop(f); f.helm.rest(); f.spot.left = 0; f.nook = null; f.flick.set(0); }
  /** The way it breaks out to in a sudden escape. It gets there in about the time that the dart lasts. */
  private bolt(f: Fish, seconds: number, by: number): void { f.dart = seconds; f.veer = f.yaw + by; }
  /** It picks a spot among the others to swim to, rather ahead of it than behind and on the side it is turning to, and keeps to it until it is there. So it draws long curves instead of hanging about one place. */
  private roam(f: Fish, c: { x: number; z: number }, wide: number): void {
    let least = Infinity; for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = wide * (0.3 + 0.76 * Math.sqrt(Math.random())), x = Math.cos(a) * r, z = Math.sin(a) * r, ox = c.x + x - f.x, oz = c.z + z - f.z, cost = Math.abs(wrapAngle(Math.atan2(ox, oz) - f.yaw - f.helm.turn * 0.7)) + (Math.hypot(ox, oz) < f.length * 2.5 ? 3 : 0); if (cost < least) { least = cost; f.spot.x = x; f.spot.z = z; } }
    f.spot.left = 8 + Math.random() * 8;
  }
  /** One of them has seen a hunter coming: it breaks away, and those beside it with it. */
  startle(f: Fish, from: { x: number; z: number }): void {
    for (const o of this.list) if (o.alive && !o.held && o.group === f.group && o.panic <= 0.8 && Math.hypot(o.x - f.x, o.z - f.z) < this.style.spread * 0.8) { o.panic = 1.4 + Math.random() * 1.2; o.flee = Math.atan2(o.x - from.x, o.z - from.z) + (Math.random() - 0.5) * 1.8; if (o.tired <= 0) { this.bolt(o, 0.25 + Math.random() * 0.25, wrapAngle(o.flee - o.yaw)); o.tired = 2.4; } }
  }

  update(dt: number, dangers: Danger[], centre: { x: number; z: number }, length: number, near: number, far: number, way = NaN): void {
    const { style } = this; if ((this.look -= dt) < 0) { this.look = 0.7; this.stones = this.rocks.filter((o) => Math.hypot(o.x - centre.x, o.z - centre.z) < far * 1.5 + 45); }
    if (!this.web) this.food.update(dt);
    this.centres.forEach((c, g) => {
      const mine = this.list.filter((f) => f.group === g), away = Math.hypot(c.x - centre.x, c.z - centre.z);
      if (away > far * 1.5 || !mine.some((f) => f.alive)) this.settle(g, centre.x, centre.z, near, far, length, way);
      // The group moves on when it is hungry, to where the food is better, and stays there until it has had enough or the place is grazed bare.
      c.need.update(dt, { x: c.x, y: 0, z: c.z }, style.diet, this.web ? { pasture: this.web.pasture } : { pasture: this.food }); const N = c.need; if (N.goal && N.doing === 'seek') { const d = Math.max(1, Math.hypot(N.goal.x, N.goal.z) / this.range); N.goal.x /= d; N.goal.z /= d; c.goalX = N.goal.x; c.goalZ = N.goal.z; }
      if (!N.still && N.doing !== 'seek' && Math.hypot(c.goalX - c.x, c.goalZ - c.z) < 2) { const a = Math.random() * 6.28, r = 12 + Math.random() * 25; c.goalX = c.x + Math.cos(a) * r; c.goalZ = c.z + Math.sin(a) * r; const d = Math.hypot(c.goalX, c.goalZ); if (d > this.range) { c.goalX *= this.range / d; c.goalZ *= this.range / d; } }
      const d = Math.hypot(c.goalX - c.x, c.goalZ - c.z) || 1; const v = Math.min(d, (N.still ? 0.25 : N.doing === 'seek' ? Math.max(1.6, style.cruise * 0.8) : 1.6) * dt); c.x += ((c.goalX - c.x) / d) * v; c.z += ((c.goalZ - c.z) / d) * v;
    });
    // One startled animal sets off its whole group, and each breaks away in its own direction.
    for (const f of this.list) for (const d of dangers) {
      if (!f.alive || f.held || f.panic > 0.8 || Math.hypot(f.x - d.x, f.y - d.y, f.z - d.z) > d.reach * (d.speed > 14 ? 1.35 : 0.8 * this.centres[f.group].need.nerve)) continue; // a hungry group lets danger come closer
      for (const o of this.list) if (o.alive && o.group === f.group && o.panic <= 0.8 && Math.hypot(o.x - f.x, o.z - f.z) < 26) { o.panic = 2.4 + Math.random() * 1.6; o.flee = Math.atan2(o.x - d.x, o.z - d.z) + (Math.random() - 0.5) * 2.7; if (o.tired <= 0) { this.bolt(o, 0.25 + Math.random() * 0.3, wrapAngle(o.flee - o.yaw)); o.tired = 1.8; } }
      this.centres[f.group].need.startle(); const c = this.centres[f.group], l = Math.hypot(c.x - d.x, c.z - d.z) || 1; c.goalX = c.x + ((c.x - d.x) / l) * 45; c.goalZ = c.z + ((c.z - d.z) / l) * 45; const e = Math.hypot(c.goalX, c.goalZ); if (e > this.range) { c.goalX *= this.range / e; c.goalZ *= this.range / e; }
    }
    this.list.forEach((f, i) => {
      if (f.held) { f.helm.rest(); f.flick.set(0); return; }
      // One that was eaten is replaced by another, which joins the group once that is well away from the player.
      if (!f.alive) { this.art.set(i + this.first, f, 0, 0, 0, 0, 0); f.wait += dt; const c = this.centres[f.group]; if (f.wait > 20 && Math.hypot(c.x - centre.x, c.z - centre.z) > near * 0.9) { const a = Math.atan2(c.x - centre.x, c.z - centre.z), x = c.x + Math.sin(a) * style.spread, z = c.z + Math.cos(a) * style.spread; if (Math.hypot(x, z) < this.range) { Object.assign(f, { alive: true, wait: 0, x, z, y: this.terrain.height(x, z) + style.low + style.band * 0.5, yaw: a + Math.PI, panic: 0, dart: 0, tired: 0 }); this.still(f); this.free(f); } } return; }
      const c = this.centres[f.group], N = c.need, floor = this.terrain.height(f.x, f.z), helm = f.helm, down = N.doing === 'feed' && style.mud, wide = style.spread * (N.doing === 'rest' ? 0.6 : 1); let head = 0;
      if ((f.spot.left -= dt) <= 0 || Math.hypot(c.x + f.spot.x - f.x, c.z + f.spot.z - f.z) < 0.8 + f.length * 0.7) this.roam(f, c, wide);
      let gx = c.x + f.spot.x - f.x, gz = c.z + f.spot.z - f.z, hurry = false, want = style.cruise * (N.doing === 'feed' ? 0.5 : N.doing === 'rest' ? 0.3 : 1 + 0.12 * Math.sin(f.phase * 0.15 + i)), up = clamp((floor + style.low * (down ? 0.6 : 1) + ((i * 0.618) % 1) * style.band * (down ? 0.12 : N.doing === 'rest' ? 0.4 : 1) - f.y) * 0.5, -1.5, 1.5); if (down) head = -0.3; f.dart -= dt; f.tired = Math.max(0, f.tired - dt); f.panic -= dt;
      if (f.panic > 0) { gx = Math.sin(f.flee); gz = Math.cos(f.flee); want = style.flee; up = ((i % 3) - 0.6) * 2.4; }
      // A hunting kind: each of them goes after its own prey, and comes back to the others with it.
      if (f.need && this.web && f.panic <= 0) { const ate = f.need.update(dt, f, style.diet, this.web); if (ate) this.web.take(ate); const go = pursue(dt, f.need, f, this.web); if (go) { hurry = true; gx = go.x; gz = go.z; want = style.flee * 1.15; up = clamp(go.y * 2, -4, 4); } else if (f.need.doing === 'eat') want = style.cruise * 0.3; }
      let closest = 1; if (f.panic <= 0) f.nook = null;
      for (const d of dangers) {
        const dx = f.x - d.x, dy = f.y - d.y, dz = f.z - d.z, l = Math.hypot(dx, dy, dz), alarm = d.reach * (d.speed > 14 ? 1.35 : 0.8 * N.nerve);
        if (l > alarm * closest) continue; closest = l / alarm; if (f.need?.meal) { const m = f.need.startle(); if (m) m.held = false; }
        // Swim off, to the far side of a sponge if one is near; at the last moment, break sharply to one side.
        gx = dx / (l || 1); gz = dz / (l || 1); hurry = true; let best = 18; const flat = Math.hypot(dx, dz) || 1, gone = { x: dx / flat, z: dz / flat }; let nook: Obstacle | null = null; for (const o of this.stones) { const ox = o.x - f.x, oz = o.z - f.z, k = Math.hypot(ox, oz) - (o === f.nook ? 5 : 0); if (k < best && ox * dx + oz * dz > -0.3 * Math.hypot(ox, oz) * l) { best = k; nook = o; } }
        if ((f.nook = nook)) { const out = nook.r + 0.5 + f.length * 0.2; gx = nook.x - f.x + gone.x * out; gz = nook.z - f.z + gone.z * out; }
        if (best === 18 && f.panic > 0) { gx = Math.sin(f.flee); gz = Math.cos(f.flee); }
        want = style.flee; up = best < 8 ? clamp((floor + Math.min(1.4, style.low) - f.y), -4, 4) : up;
        if (l < d.reach * 0.62 && f.tired <= 0) { this.bolt(f, 0.4, (Math.random() < 0.5 ? -1 : 1) * (1.15 + Math.random() * 0.8)); f.tired = 1.7; }
      }
      // Look where it is going, and curve round any sponge in the way.
      const darting = f.dart > 0, reach = darting ? Infinity : Math.hypot(gx, gz) || 1, view = Math.min(reach, 3 + f.length * 1.5 + f.speed * 0.7), room = (f.panic > 0 ? 0.5 : 1) + f.length * 0.15; const scared = f.panic > 0 || closest < 1; hurry ||= scared;
      for (const o of this.stones) { const ox = o.x - f.x, oz = o.z - f.z, r = o.r + room; if (Math.abs(ox) < view + r && Math.abs(oz) < view + r && f.y < o.top) helm.shy(ox, oz, r, view); }
      const most = darting ? 9 : hurry ? (scared ? 4.5 : 2.6) : bearing(f.speed, f.length, 2.2), force = darting ? 70 : hurry ? (scared ? 32 : 18) : 6.5 / Math.sqrt(f.length); f.yaw = helm.to(f.yaw, helm.way(darting ? f.veer : Math.atan2(gx, gz), f.yaw, dt), most, force, dt);
      // A dart is one stroke that is there at once and then fades as it glides.
      const quick = Math.sqrt(f.length / style.full); f.speed = helm.pace(f.speed, darting ? style.dart : want * quick, darting ? 32 : hurry ? 8 : 5, dt); up = helm.climb(up, hurry ? 12 : 5, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; f.y += up * dt; f.pitch = damp(f.pitch, clamp(up / 5, -0.5, 0.5) + (f.panic > 0 ? 0 : head * (0.7 + 0.3 * Math.sin(f.phase * 0.21 + i))), 3, dt);
      const touch = this.solids.push(f, f.yaw, f.pitch, f.length, style.bulk); if (touch.hit) { helm.touch(touch.twist * 2, 3, 26, dt); f.speed *= Math.exp(-3 * dt); }
      f.y = Math.max(f.y, this.terrain.height(f.x, f.z) + Math.min(0.5, style.low * 0.5)); f.phase += dt * (3 + f.speed * style.beat) / quick;
      this.art.set(i + this.first, f, f.length, f.yaw, f.pitch, f.phase, lerp(0.5, 1.2, clamp(f.speed / 8)), f.flick.to(darting && f.dart > 0.12 ? 1.1 : 0, 15, dt));
    });
  }
  hide(): void { this.list.forEach((f, i) => this.art.set(i + this.first, f, 0, 0, 0, 0, 0)); }
  take(f: Fish): void { f.alive = f.held = false; f.wait = 0; this.drop(f); }
}
