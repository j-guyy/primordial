import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import type { Ground } from '../creature/walker.ts';
import { dimness } from '../game/delta.ts';
import type { Local } from './community.ts';
import type { Danger } from './shoal.ts';
import type { Bulk, Solids } from './solid.ts';

/** How each kind gets about. All of it is our guess, from the shape of its body. */
type Style = 'shoal' | 'zip' | 'walk' | 'hop' | 'lie' | 'stand';
interface Species { id: string; style: Style; length: [number, number]; count: number; /** Heights above the mud. */ high: [number, number]; pace: number; kick: number; beat: number; /** Which half it lives in: -1 near the river, 1 far from it, 0 both. */ side: -1 | 0 | 1; groups?: number }
export const DWELLERS: Species[] = [
  { id: 'yunnanozoon', style: 'shoal', length: [2.6, 5.6], count: 33, high: [5, 26], pace: 7, kick: 30, beat: 1, side: 0, groups: 4 },
  { id: 'haikouichthys', style: 'shoal', length: [1.8, 2.5], count: 34, high: [4, 13], pace: 6, kick: 26, beat: 0.8, side: -1, groups: 3 },
  { id: 'isoxys', style: 'zip', length: [2, 3.6], count: 9, high: [5, 24], pace: 5, kick: 32, beat: 1.3, side: 0 },
  { id: 'leanchoilia', style: 'zip', length: [2.6, 4.6], count: 8, high: [2.5, 9], pace: 4, kick: 13, beat: 1.8, side: 0 },
  { id: 'eoredlichia', style: 'walk', length: [5, 11], count: 6, high: [0, 0], pace: 3.4, kick: 0, beat: 4, side: 0 },
  { id: 'fuxianhuia', style: 'walk', length: [3.5, 8], count: 6, high: [0, 0], pace: 2.6, kick: 0, beat: 4, side: -1 },
  { id: 'kunmingella', style: 'hop', length: [0.35, 0.55], count: 70, high: [0.3, 1.8], pace: 0.9, kick: 5, beat: 1.6, side: -1 },
  { id: 'cricocosmia', style: 'lie', length: [3.2, 6], count: 13, high: [0, 0], pace: 0, kick: 0, beat: 5, side: -1 },
  { id: 'diandongia', style: 'stand', length: [1.2, 2.3], count: 32, high: [0, 0], pace: 0, kick: 0, beat: 3, side: -1 },
];
export interface Dweller { id: string; kind: number; group: number; x: number; y: number; z: number; length: number; yaw: number; goal: number; speed: number; high: number; phase: number; timer: number; act: number; /** Seconds of fright left. */ fear: number; /** Seconds until one that was eaten turns up again as another. */ gone: number; pitch: number; ox: number; oz: number; /** Held in a claw: somebody else says where it is. */ held: boolean }
interface School { x: number; z: number; yaw: number; high: number; timer: number; fear: number }
const BULK: Bulk = { front: 0.5, back: 0.5, wide: 0.2, tall: 0.16 };

/** Everybody small on the delta. The ones left behind turn up again ahead, out in the haze, in the half of the sea they belong to. */
export class Dwellers {
  readonly root = new THREE.Group(); readonly list: Dweller[] = []; private flocks: Flock[]; private schools: School[][]; private rand: () => number; private ticks = 0; private ground: Ground; private solids: Solids; private edge = 700; /** Where the lid of river water lies during a flood: everybody keeps below it. */ top = Infinity;
  constructor(ground: Ground, solids: Solids, detail: number, share = 1, rand = rng(518)) {
    this.ground = ground; this.solids = solids; this.rand = rand;
    DWELLERS.forEach((s, kind) => { const n = Math.max(3, Math.round(s.count * share)); for (let i = 0; i < n; i++) this.list.push({ id: s.id, kind, group: s.groups ? i % s.groups : 0, x: 0, y: 0, z: 0, length: lerp(...s.length, rand()), yaw: 0, goal: 0, speed: 0, high: 0, phase: rand() * 9, timer: rand() * 2, act: 0, fear: 0, gone: 0, pitch: 0, ox: 0, oz: 0, held: false }); });
    this.schools = DWELLERS.map((s) => Array.from({ length: s.groups ?? 0 }, () => ({ x: 0, z: 0, yaw: 0, high: 8, timer: 0, fear: 0 })));
    this.flocks = DWELLERS.map((s, kind) => deltaFlock(s.id, this.list.filter((t) => t.kind === kind).length, detail)); for (const f of this.flocks) this.root.add(f.mesh);
  }
  /** A spot in the ring around the player that suits the kind. False if there is none, as for a shellfish far from the river. */
  private spot(side: number, x: number, z: number, near: number, far: number, to: { x: number; z: number }): boolean {
    for (let k = 0; k < 14; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())); to.x = x + Math.cos(a) * r; to.z = z + Math.sin(a) * r; if (Math.hypot(to.x, to.z) > this.edge) continue; const d = dimness(to.x); if (side === 0 || this.rand() < (side < 0 ? 1 - d : d)) return true; } return false;
  }
  private put(t: Dweller, x: number, z: number, near: number, far: number): void {
    const s = DWELLERS[t.kind], g = this.schools[t.kind][t.group]; t.speed = t.fear = t.act = 0; t.held = false; t.gone = 0; t.high = lerp(...s.high, this.rand());
    if (g) { const wide = 3 + t.length * 2.6; t.ox = (this.rand() - 0.5) * 2 * wide; t.oz = (this.rand() - 0.5) * 2 * wide; t.x = g.x + t.ox; t.z = g.z + t.oz; t.high = g.high + (this.rand() - 0.5) * wide * 0.8; t.yaw = t.goal = g.yaw; }
    else { if (!this.spot(s.side, x, z, near + t.length, far, t)) t.gone = 3 + this.rand() * 4; t.yaw = t.goal = this.rand() * 6.283; }
    t.y = this.ground.height(t.x, t.z) + Math.max(0.3, t.high);
  }
  private school(kind: number, i: number, x: number, z: number, near: number, far: number): boolean { const g = this.schools[kind][i], s = DWELLERS[kind], ok = this.spot(s.side, x, z, near, far, g); g.yaw = this.rand() * 6.283; g.high = lerp(...s.high, this.rand()); g.timer = 2; g.fear = 0; return ok; }
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.edge = edge; const fits = this.schools.map((G, kind) => G.map((_, i) => this.school(kind, i, x, z, near + 6 + (far - near) * (i / G.length) * 0.6, near + 10 + (far - near) * ((i + 1) / G.length)))); for (const t of this.list) { this.put(t, x, z, near, far); if (this.schools[t.kind].length && !fits[t.kind][t.group]) t.gone = 5; }
  }
  /** Eaten: it comes back later as another one. */
  take(t: Dweller): void { t.gone = 16; t.held = false; }
  scare(p: { x: number; y: number; z: number }, reach: number): void { for (const t of this.list) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < reach + t.length * 0.5) { t.fear = 1.8; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (this.rand() - 0.5); t.timer = 0; } }
  *locals(): Generator<Local> { for (const t of this.list) if (t.gone <= 0) yield t; }
  /** The closest one of these kinds within reach that is free to be hunted. */
  quarry(kinds: string[], p: { x: number; y: number; z: number }, reach: number): Dweller | null { let best: Dweller | null = null, d = reach; for (const t of this.list) { if (t.gone > 0 || t.held || !kinds.includes(t.id)) continue; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d) { d = l; best = t; } } return best; }
  /** How many of a kind swim close around a point. */
  around(id: string, p: { x: number; y: number; z: number }, r: number): number { let n = 0; for (const t of this.list) if (t.id === id && t.gone <= 0 && Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r) n++; return n; }
  /** Draws one that is held in a claw. */
  hold(t: Dweller, at: { x: number; y: number; z: number }, share: number, yaw: number): void { t.held = true; Object.assign(t, { x: at.x, y: at.y, z: at.z, yaw }); t.phase += 0.35; const i = this.list.filter((o) => o.kind === t.kind).indexOf(t); this.flocks[t.kind].set(i, t, t.length * share, yaw, 0.3, t.phase, 1.5); }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.edge = edge; this.ticks++; const seen = DWELLERS.map(() => 0), lost = DWELLERS.map(() => new Set<number>());
    this.schools.forEach((G, kind) => G.forEach((g, i) => {
      const s = DWELLERS[kind]; g.timer -= dt; g.fear = Math.max(0, g.fear - dt); if (Math.hypot(g.x - me.x, g.z - me.z) > far * 1.2) { if (this.school(kind, i, me.x, me.z, Math.max(near, far * 0.86), far * 1.08)) lost[kind].add(i); }
      if (g.timer <= 0) { g.timer = 2 + this.rand() * 4; g.yaw += (this.rand() - 0.5) * 1.6; g.high = clamp(g.high + (this.rand() - 0.5) * 6, ...s.high); if (s.side < 0 && dimness(g.x) > 0.6) g.yaw = -Math.PI / 2; if (Math.hypot(g.x, g.z) > edge * 0.95) g.yaw = Math.atan2(-g.x, -g.z); }
      g.x += Math.sin(g.yaw) * s.pace * 0.75 * dt; g.z += Math.cos(g.yaw) * s.pace * 0.75 * dt;
    }));
    this.list.forEach((t, n) => {
      const s = DWELLERS[t.kind], i = seen[t.kind]++, g = this.schools[t.kind][t.group], flock = this.flocks[t.kind]; if (t.held) return;
      const d = Math.hypot(t.x - me.x, t.z - me.z);
      if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me.x, me.z, Math.max(near, far * 0.86), far * 1.05); } else if (g ? lost[t.kind].has(t.group) : d > far * 1.15) this.put(t, me.x, me.z, Math.max(near, far * 0.88), far * 1.08);
      if (t.gone > 0) { flock.set(i, t, 0, 0, 0, 0, 0); return; }
      const rooted = s.style === 'lie' || s.style === 'stand';
      for (const e of dangers) { if (e.speed < 1.5 && e.reach < 1) continue; const D = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (D < e.reach + t.length * 0.4 && t.fear < 0.5) { t.fear = 1.2; if (g) g.fear = 1; if (!rooted) { t.goal = Math.atan2(t.x - e.x, t.z - e.z) + (this.rand() - 0.5) * 0.9; t.timer = Math.min(t.timer, 0.1); } } }
      t.fear = Math.max(0, t.fear - dt); t.timer -= dt;
      if (rooted) {
        t.y = this.ground.height(t.x, t.z) + (s.style === 'stand' ? t.length * 0.42 : -t.length * 0.006); const open = s.style === 'stand' ? (t.fear > 0 ? 0 : 0.75 + 0.2 * Math.sin(t.phase * 0.2)) : 0; t.act = damp(t.act, open, t.fear > 0 ? 14 : 1.2, dt); t.phase += dt * (t.fear > 0 ? 6 : 1.4);
        flock.set(i, t, t.length, t.yaw, 0, t.phase, s.style === 'lie' ? (t.fear > 0 ? 0.6 : 0.42) : 0, t.act, s.style === 'lie' ? 0.35 : 0, s.style === 'stand' ? 0.12 * Math.sin(t.phase * 0.35 + t.yaw) : 0); return;
      }
      if (t.timer <= 0) { t.timer = s.beat * (0.5 + this.rand()) * (t.fear > 0 ? 0.3 : 1); if (t.fear <= 0 && !g) { t.goal += (this.rand() - 0.5) * (s.style === 'zip' ? 2.8 : 1.5); if (this.rand() < 0.35) t.high = lerp(...s.high, this.rand()); if (s.side < 0 && dimness(t.x) > 0.7) t.goal = -Math.PI / 2; } if (!g || t.fear > 0) t.speed += s.kick * (0.7 + 0.5 * this.rand()) * (t.fear > 0 ? 1.35 : 1); }
      let pace = s.pace * Math.sqrt(t.length / s.length[1]);
      if (g && t.fear <= 0) { const c = Math.cos(g.yaw), q = Math.sin(g.yaw), gx = g.x + t.ox * c + t.oz * q, gz = g.z - t.ox * q + t.oz * c, off = Math.hypot(gx - t.x, gz - t.z); t.goal = off > 2 ? Math.atan2(gx - t.x + q * 5, gz - t.z + c * 5) : g.yaw; pace *= clamp(0.6 + off * 0.12, 0.6, 2.4); t.high = damp(t.high, g.high + t.oz * 0.4, 0.8, dt); }
      if (Math.hypot(t.x, t.z) > edge * 0.98) t.goal = Math.atan2(-t.x, -t.z);
      const turn = wrapAngle(t.goal - t.yaw), rate = t.fear > 0 ? 11 : s.style === 'walk' ? 0.8 : 3.2; t.yaw += clamp(turn, -rate * dt, rate * dt); if (s.style === 'walk' && t.fear > 0) pace *= 2.4; t.speed = damp(t.speed, pace, 3.2, dt);
      t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; const floor = this.ground.height(t.x, t.z), old = t.y;
      if (s.style === 'walk') { const L = t.length * 0.35, dy = this.ground.height(t.x + Math.sin(t.yaw) * L, t.z + Math.cos(t.yaw) * L) - this.ground.height(t.x - Math.sin(t.yaw) * L, t.z - Math.cos(t.yaw) * L); t.y = damp(t.y, floor + t.length * (t.id === 'eoredlichia' ? 0.072 : 0.075), 14, dt); t.pitch = damp(t.pitch, Math.atan2(dy, 2 * L), 9, dt); }
      else { const jump = s.style === 'hop' ? Math.min(2.4, t.speed * 0.35) : 0; t.y = Math.max(floor + t.length * 0.45, damp(t.y, Math.min(floor + t.high + jump, Math.max(floor + 1, this.top - 2 - t.length)), jump ? 5 : 1.6, dt)); t.pitch = damp(t.pitch, clamp((t.y - old) / Math.max(dt, 1e-3) / 14, -0.5, 0.5), 5, dt); }
      if ((this.ticks + n) % 3 === 0 && d < far * 0.6 && s.style !== 'hop') this.solids.push(t, t.yaw, 0, t.length, BULK);
      t.phase += dt * (s.style === 'walk' ? t.speed / t.length * 11 : 5 + 5 * Math.min(2, t.speed / (pace + 1)) / Math.sqrt(Math.max(0.5, t.length / 3)));
      flock.set(i, t, t.length, t.yaw, t.pitch, t.phase, s.style === 'walk' ? clamp(t.speed / 2) : 0.55 + Math.min(0.8, t.speed / 40), 0, clamp(turn, -0.4, 0.4) * 0.25);
    });
  }
}
