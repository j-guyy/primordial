import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { tinyFlock } from '../creature/orsten.ts';
import type { Flock } from '../creature/kit.ts';
import type { Ground } from '../creature/walker.ts';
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
export interface Tiny { id: string; kind: number; x: number; y: number; z: number; length: number; yaw: number; goal: number; speed: number; high: number; phase: number; timer: number; act: number; /** Seconds of fright left. */ fear: number; /** Seconds until one that was eaten turns up again somewhere else. */ gone: number; pitch: number }
const BULK: Bulk = { front: 0.5, back: 0.5, wide: 0.2, tall: 0.16 };

/** The small animals around the player. The ones left behind turn up again ahead, out in the haze. */
export class Tinies {
  readonly root = new THREE.Group(); readonly list: Tiny[] = []; private flocks: Flock[]; private rand: () => number; private ticks = 0; private far = 200; private ground: Ground; private solids: Solids; private edge: number;
  constructor(ground: Ground, solids: Solids, edge: number, detail: number, share = 1, rand = rng(77)) {
    this.ground = ground; this.solids = solids; this.edge = edge; this.rand = rand;
    SPECIES.forEach((s, kind) => { const n = Math.max(3, Math.round(s.count * share)); for (let i = 0; i < n; i++) this.list.push({ id: s.id, kind, x: 0, y: 0, z: 0, length: lerp(s.length[0], s.length[1], rand() ** 1.3), yaw: 0, goal: 0, speed: 0, high: 0, phase: rand() * 9, timer: rand() * 2, act: 0, fear: 0, gone: 0, pitch: 0 }); });
    this.flocks = SPECIES.map((s, kind) => tinyFlock(s.model, this.list.filter((t) => t.kind === kind).length, detail)); for (const f of this.flocks) this.root.add(f.mesh);
  }
  /** When the player is very small, fewer of them share its small surroundings. */
  private crowded(i: number, kind: number): boolean { return i > 1 && i >= SPECIES[kind].count * clamp((this.far / 240) ** 1.5, 0.3, 1); }
  private put(t: Tiny, x: number, z: number, near: number, far: number): void {
    for (let k = 0; k < 12; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())); t.x = x + Math.cos(a) * r; t.z = z + Math.sin(a) * r; if (Math.hypot(t.x, t.z) < this.edge) break; }
    const s = SPECIES[t.kind]; t.high = lerp(s.high[0], s.high[1], this.rand()) + t.length * 0.14; t.y = this.ground.height(t.x, t.z) + t.high; t.yaw = t.goal = this.rand() * 6.283; t.speed = t.fear = t.act = t.gone = 0;
  }
  gather(x: number, z: number, near: number, far: number): void { this.far = far; for (const t of this.list) this.put(t, x, z, near + t.length, far); }
  /** Eaten: it comes back later as another one. */
  take(t: Tiny): void { t.gone = 14; }
  /** Everything close by darts off, when a grab misses. */
  scare(p: { x: number; y: number; z: number }, reach: number): void { for (const t of this.list) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < reach + t.length * 0.5) { t.fear = 1.6; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (this.rand() - 0.5); t.timer = 0; } }
  *locals(): Generator<Local> { for (const t of this.list) if (t.gone <= 0) yield t; }

  /** `flow` is the current, `lift` how hard a surge tears at the floor, 0 to 1. */
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, flow: { x: number; z: number }, lift = 0): void {
    this.far = far; this.ticks++; const seen = SPECIES.map(() => 0);
    this.list.forEach((t, n) => {
      const s = SPECIES[t.kind], i = seen[t.kind]++, d = Math.hypot(t.x - me.x, t.z - me.z), idle = this.crowded(i, t.kind);
      if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me.x, me.z, far * 0.9, far * 1.05); } else if (d > far * 1.15) this.put(t, me.x, me.z, Math.max(near, far * 0.9), far * 1.08);
      // Those left out are out of reach as well, so that nothing hunts or points at an animal that is not drawn.
      if (idle) t.y = -999; else if (t.y < -900) this.put(t, me.x, me.z, far * 0.9, far * 1.05);
      if (t.gone > 0 || idle) { this.flocks[t.kind].set(i, t, 0, 0, 0, 0, 0); return; }
      // Fright: something quick and close. The rest is a slow wander.
      for (const e of dangers) { if (e.speed < 1 && e.reach < 1) continue; const D = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (D < e.reach + t.length * 0.4 && t.fear < 0.4) { t.fear = 1; t.goal = Math.atan2(t.x - e.x, t.z - e.z) + (this.rand() - 0.5) * 0.8; t.timer = Math.min(t.timer, 0.08); } }
      t.fear = Math.max(0, t.fear - dt); t.timer -= dt; const shut = (s.style === 'crowd' || s.style === 'graze') && t.fear > 0; t.act = damp(t.act, shut ? 1 : 0, shut ? 9 : 2.5, dt);
      if (t.timer <= 0) { t.timer = s.beat * (0.5 + this.rand()) * (t.fear > 0 ? 0.3 : 1); if (t.fear <= 0) { t.goal += (this.rand() - 0.5) * (s.style === 'zip' ? 3.2 : 1.4); if (this.rand() < 0.3) t.high = lerp(s.high[0], s.high[1], this.rand()) + t.length * 0.14; } if (!shut) t.speed += s.kick * (0.7 + 0.5 * this.rand()) * Math.sqrt(t.length / s.length[1]) * (t.fear > 0 ? 1.35 : 1); }
      if (Math.hypot(t.x, t.z) > this.edge * 0.97) t.goal = Math.atan2(-t.x, -t.z);
      const turn = wrapAngle(t.goal - t.yaw), rate = t.fear > 0 ? 12 : 3; t.yaw += clamp(turn, -rate * dt, rate * dt); t.speed = damp(t.speed, shut ? 0 : s.pace * Math.sqrt(t.length / s.length[1]), s.style === 'drift' ? 3 : 5, dt);
      t.x += (Math.sin(t.yaw) * t.speed + flow.x) * dt; t.z += (Math.cos(t.yaw) * t.speed + flow.z) * dt;
      const floor = this.ground.height(t.x, t.z), hop = s.style === 'hop' ? Math.min(12, t.speed * 0.25) : 0, want = floor + (shut && s.style === 'crowd' ? t.length * 0.1 : t.high + hop) + lift * 30 * (n % 5) / 4, old = t.y; t.y = Math.max(floor + t.length * 0.09, damp(t.y, want, hop ? 5 : 1.6, dt));
      if ((this.ticks + n) % 3 === 0 && d < far * 0.7) this.solids.push(t, t.yaw, 0, t.length, BULK);
      t.pitch = damp(t.pitch, clamp((t.y - old) / Math.max(dt, 1e-3) / 30, -0.5, 0.5), 5, dt); t.phase += dt * (s.style === 'drift' ? 7 : 9) * (0.6 + Math.min(1.8, t.speed / (s.pace + 6))) / Math.sqrt(t.length / 10);
      this.flocks[t.kind].set(i, t, t.length, t.yaw, t.pitch + (s.style === 'crowd' ? -0.14 * (1 - t.act) : 0), t.phase, shut ? 0 : 0.5 + Math.min(0.8, t.speed / 60), t.act, clamp(turn, -0.3, 0.3) * 0.2, lift * Math.sin(t.phase * 0.3) * 0.8);
    });
  }
}
