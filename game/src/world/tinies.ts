import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { tinyFlock } from '../creature/orsten.ts';
import type { Flock } from '../creature/kit.ts';
import type { Ground } from '../creature/walker.ts';
import { Need, Pasture, type Diet } from '../game/needs.ts';
import type { Local } from './community.ts';
import type { Danger } from './shoal.ts';
import type { Bulk, Solids } from './solid.ts';

/** How each kind gets about. All of it is our guess, from the shape of its limbs. */
type Style = 'drift' | 'hop' | 'zip' | 'creep' | 'graze' | 'crowd';
interface Species { id: string; model: string; style: Style; length: [number, number]; count: number; /** Heights above the mud, in lengths of the animal and then in units. */ high: [number, number]; pace: number; kick: number; beat: number }
export const SPECIES: Species[] = [
  { id: 'rehbachiella', model: 'rehbachiella1', style: 'drift', length: [2.2, 6], count: 22, high: [12, 70], pace: 3, kick: 11, beat: 0.45 },
  { id: 'skara', model: 'skara', style: 'hop', length: [6, 12], count: 13, high: [3, 20], pace: 2, kick: 60, beat: 1.8 },
  { id: 'oelandocaris', model: 'oelandocaris', style: 'zip', length: [6, 10.5], count: 11, high: [14, 80], pace: 6, kick: 105, beat: 1.1 },
  { id: 'martinssonia', model: 'martinssonia', style: 'creep', length: [8, 15], count: 10, high: [1.6, 5], pace: 5, kick: 40, beat: 2.4 },
  { id: 'hesslandona', model: 'hesslandona', style: 'graze', length: [12, 29], count: 12, high: [4, 20], pace: 8, kick: 34, beat: 1.4 },
  { id: 'agnostus', model: 'agnostus', style: 'crowd', length: [20, 95], count: 10, high: [2, 8], pace: 10, kick: 14, beat: 1.6 },
];
/**
 * How they live. Skara probably brushed and scraped its food together, and young Rehbachiella sieved the water; the rest, and every number, is our guess. The
 * loose fluff is food for nearly all of them. A surge stirs it up, and then there is something to eat everywhere again.
 */
const DIETS: Record<string, Diet> = {
  rehbachiella: { lasts: 40, fills: 14, range: 45, wakes: 220, rests: 8 },
  skara: { lasts: 50, fills: 11, range: 45, wakes: 180, rests: 10 },
  oelandocaris: { lasts: 60, fills: 14, range: 80, wakes: 160, rests: 9 },
  martinssonia: { lasts: 60, fills: 13, range: 50, wakes: 180, rests: 12 },
  hesslandona: { lasts: 60, fills: 12, range: 60, wakes: 200, rests: 12 },
  agnostus: { lasts: 80, fills: 14, range: 70, wakes: 200, rests: 20 },
};
/** Kinds that keep to the water above the fluff when they feed. */
const UP = new Set(['rehbachiella', 'oelandocaris']);
export interface Tiny { need: Need; /** In somebody's grasp, who says where it is. */ held: boolean; id: string; kind: number; x: number; y: number; z: number; length: number; yaw: number; goal: number; speed: number; high: number; phase: number; timer: number; act: number; /** Seconds of fright left. */ fear: number; /** Seconds until one that was eaten turns up again somewhere else. */ gone: number; pitch: number }
/** How many Agnostus there are around a much smaller player, and how long they get. More or bigger ones would fill the whole view. */
const GIANTS = 2, GIANT = 48;
const BULK: Bulk = { front: 0.5, back: 0.5, wide: 0.2, tall: 0.16 };

/** The small animals around the player. The ones left behind turn up again ahead, out in the haze. */
export class Tinies {
  readonly root = new THREE.Group(); readonly list: Tiny[] = []; private flocks: Flock[]; private rand: () => number; private ticks = 0; private far = 200; private ground: Ground; private solids: Solids; private edge: number; /** The kind that the player is. These do not take fright at it, unless it hunts. */ friend = ''; /** The longest that the player can catch, or 0 if it does not hunt. More of these are about then, or it would search for minutes. */ bite = 0;
  /** The fluff, and what there is to eat in it. */ readonly pasture = new Pasture(9, 58, 60);
  constructor(ground: Ground, solids: Solids, edge: number, detail: number, share = 1, rand = rng(77)) {
    this.ground = ground; this.solids = solids; this.edge = edge; this.rand = rand;
    SPECIES.forEach((s, kind) => { const n = Math.max(3, Math.round(s.count * share)); for (let i = 0; i < n; i++) this.list.push({ need: new Need(rand), held: false, id: s.id, kind, x: 0, y: 0, z: 0, length: lerp(s.length[0], s.length[1], rand() ** 1.3), yaw: 0, goal: 0, speed: 0, high: 0, phase: rand() * 9, timer: rand() * 2, act: 0, fear: 0, gone: 0, pitch: 0 }); });
    this.flocks = SPECIES.map((s, kind) => tinyFlock(s.model, this.list.filter((t) => t.kind === kind).length, detail)); for (const f of this.flocks) this.root.add(f.mesh);
  }
  /** When the player is very small, fewer of them share its small surroundings. */
  crowded(i: number, kind: number): boolean { const s = SPECIES[kind]; if (s.id === 'agnostus' && this.friend !== s.id) return i >= GIANTS; if (this.bite > s.length[0]) return i >= s.count; return i > 1 && i >= SPECIES[kind].count * clamp((this.far / 240) ** 1.5, 0.3, 1); }
  private put(t: Tiny, x: number, z: number, near: number, far: number): void {
    for (let k = 0; k < 12; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())); t.x = x + Math.cos(a) * r; t.z = z + Math.sin(a) * r; if (Math.hypot(t.x, t.z) < this.edge) break; }
    const s = SPECIES[t.kind], most = s.id === 'agnostus' && this.friend !== s.id ? GIANT : s.length[1]; t.length = lerp(s.length[0], this.bite > s.length[0] && this.rand() < 0.65 ? Math.min(most, this.bite) : most, this.rand() ** 1.3); t.high = lerp(s.high[0], s.high[1], this.rand()) + t.length * 0.14; t.y = this.ground.height(t.x, t.z) + t.high; t.yaw = t.goal = this.rand() * 6.283; t.speed = t.fear = t.act = t.gone = 0; t.held = false; t.need.reset();
  }
  gather(x: number, z: number, near: number, far: number): void { this.far = far; for (const t of this.list) this.put(t, x, z, near + t.length, far); }
  /** Eaten: it comes back later as another one. */
  take(t: Tiny): void { t.gone = 14; t.held = false; if (t.length > 4) this.pasture.drop(t.x, t.z, 9); }
  /** The closest one of this size within reach that nobody holds, for a hunter. Those shut tight are no use to it. */
  quarry(least: number, most: number, p: { x: number; y: number; z: number }, reach: number): Tiny | null { let best: Tiny | null = null, d = reach; const seen = SPECIES.map(() => 0); for (const t of this.list) { const i = seen[t.kind]++; if (t.gone > 0 || t.held || t.length < least || t.length > most || t.act > 0.5 || this.crowded(i, t.kind)) continue; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d) { d = l; best = t; } } return best; }
  /** Draws one that is held in somebody's limbs. */
  hold(t: Tiny, at: { x: number; y: number; z: number }, share: number, yaw: number): void { t.held = true; Object.assign(t, { x: at.x, y: at.y, z: at.z, yaw }); t.phase += 0.4; const i = this.list.filter((o) => o.kind === t.kind).indexOf(t); this.flocks[t.kind].set(i, t, t.length * share, yaw, 0.3, t.phase, 1.4, 0); }
  /** Everything close by darts off, when a grab misses. */
  scare(p: { x: number; y: number; z: number }, reach: number): void { for (const t of this.list) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < reach + t.length * 0.5) { t.fear = 1.6; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (this.rand() - 0.5); t.timer = 0; } }
  *locals(): Generator<Local> { for (const t of this.list) if (t.gone <= 0) yield t; }

  /** `flow` is the current, `lift` how hard a surge tears at the floor, 0 to 1. */
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, flow: { x: number; z: number }, lift = 0): void {
    this.far = far; this.ticks++; this.pasture.update(dt); if (lift > 0.6) this.pasture.renew(); const seen = SPECIES.map(() => 0);
    this.list.forEach((t, n) => {
      const s = SPECIES[t.kind], i = seen[t.kind]++, d = Math.hypot(t.x - me.x, t.z - me.z), idle = this.crowded(i, t.kind); if (t.held) return;
      if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me.x, me.z, far * 0.9, far * 1.05); } else if (d > far * 1.15) this.put(t, me.x, me.z, Math.max(near, far * 0.9), far * 1.08);
      // Those left out are out of reach as well, so that nothing hunts or points at an animal that is not drawn.
      if (idle) t.y = -999; else if (t.y < -900) this.put(t, me.x, me.z, far * 0.9, far * 1.05);
      if (t.gone > 0 || idle) { this.flocks[t.kind].set(i, t, 0, 0, 0, 0, 0); return; }
      // Fright: something quick and close. The rest is a slow wander.
      for (const e of dangers) { if (e === dangers[0] && t.id === this.friend && t.id === 'agnostus') continue; if (e.speed < 1 && e.reach < 1) continue; const D = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (D < (e.reach + t.length * 0.4) * (e.speed > 50 ? 1 : t.need.nerve) && t.fear < 0.4) { t.fear = 1; t.goal = Math.atan2(t.x - e.x, t.z - e.z) + (this.rand() - 0.5) * 0.8; t.timer = Math.min(t.timer, 0.08); } }
      t.fear = Math.max(0, t.fear - dt); t.timer -= dt; const shut = (s.style === 'crowd' || s.style === 'graze') && t.fear > 0; t.act = damp(t.act, shut ? 1 : 0, shut ? 9 : 2.5, dt);
      const N = t.need; if (t.fear > 0) { if (N.doing !== 'roam') N.startle(); } else N.update(dt, t, DIETS[t.id], { pasture: this.pasture }); if (N.doing === 'seek' && N.goal) t.goal = Math.atan2(N.goal.x - t.x, N.goal.z - t.z);
      // Feeding, it comes down into the fluff and works through it in short pushes. Resting, it hardly stirs.
      const still = N.still && t.fear <= 0, down = N.doing === 'feed' && !UP.has(t.id); if (down) t.high = damp(t.high, t.length * 0.3 + 1.5, 0.9, dt);
      if (t.timer <= 0) { t.timer = s.beat * (0.5 + this.rand()) * (t.fear > 0 ? 0.3 : 1); if (t.fear <= 0 && N.doing !== 'seek') { t.goal += (this.rand() - 0.5) * (s.style === 'zip' ? 3.2 : 1.4); if (!down && this.rand() < 0.3) t.high = lerp(s.high[0], s.high[1], this.rand()) + t.length * 0.14; } if (!shut) t.speed += s.kick * (0.7 + 0.5 * this.rand()) * Math.sqrt(t.length / s.length[1]) * (t.fear > 0 ? 1.35 : N.doing === 'rest' ? 0.08 : still ? 0.22 : 1); }
      if (Math.hypot(t.x, t.z) > this.edge * 0.97) t.goal = Math.atan2(-t.x, -t.z);
      const turn = wrapAngle(t.goal - t.yaw), rate = t.fear > 0 ? 12 : 3; t.yaw += clamp(turn, -rate * dt, rate * dt); t.speed = damp(t.speed, shut ? 0 : s.pace * Math.sqrt(t.length / s.length[1]) * (still ? 0.3 : 1), s.style === 'drift' ? 3 : 5, dt);
      t.x += (Math.sin(t.yaw) * t.speed + flow.x) * dt; t.z += (Math.cos(t.yaw) * t.speed + flow.z) * dt;
      const floor = this.ground.height(t.x, t.z), hop = s.style === 'hop' ? Math.min(12, t.speed * 0.25) : 0, want = floor + (shut && s.style === 'crowd' ? t.length * 0.1 : t.high + hop) + lift * 30 * (n % 5) / 4, old = t.y; t.y = Math.max(floor + t.length * 0.09, damp(t.y, want, hop ? 5 : 1.6, dt));
      if (d < far * 0.7) this.solids.push(t, t.yaw, 0, t.length, BULK);
      t.pitch = damp(t.pitch, clamp((t.y - old) / Math.max(dt, 1e-3) / 30, -0.5, 0.5), 5, dt); t.phase += dt * (s.style === 'drift' ? 7 : 9) * (0.6 + Math.min(1.8, t.speed / (s.pace + 6))) / Math.sqrt(t.length / 10);
      this.flocks[t.kind].set(i, t, t.length, t.yaw, t.pitch - (down ? 0.32 * (0.7 + 0.3 * Math.sin(t.phase * 0.5)) : 0) + (s.style === 'crowd' ? -0.14 * (1 - t.act) : 0), t.phase, shut ? 0 : 0.5 + Math.min(0.8, t.speed / 60), t.act, clamp(turn, -0.3, 0.3) * 0.2, lift * Math.sin(t.phase * 0.3) * 0.8);
    });
  }
}
