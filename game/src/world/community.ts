import * as THREE from 'three/webgpu';
import { makeFlock } from '../creature/fauna.ts';
import type { Flock } from '../creature/kit.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { Shoal, sheltered, type Danger, type Fish, type Style } from './shoal.ts';
import type { Terrain } from './terrain.ts';
import type { Obstacle } from './flora.ts';
import type { Bulk, Solids } from './solid.ts';

/** Sizes are typical adults in cm, kept within the range of the fossils. */
export const SIZE: Record<string, number> = { marrella: 2, waptia: 5, metaspriggina: 6, opabinia: 6, sanctacaris: 8, hallucigenia: 2.6, wiwaxia: 3.6, haplophrentis: 3 };
/** Thick shell or stiff spines: ruinous for the thin limbs of Anomalocaris. */
export const ARMOURED = new Set(['hallucigenia', 'wiwaxia', 'haplophrentis']);
// How many of each there are is a guess, chosen so that the sea feels alive; Metaspriggina was very rare at the main quarry.
const SWARMS: Record<string, { count: number; groups: number; style: Style }> = {
  marrella: { count: 26, groups: 2, style: { cruise: 2.2, flee: 7, dart: 13, low: 0.7, band: 2.4, spread: 7, full: 2, beat: 2.4, bulk: { front: 0.55, back: 0.45, wide: 0.2, tall: 0.09 } } },
  waptia: { count: 9, groups: 2, style: { cruise: 3.4, flee: 9, dart: 26, low: 1.6, band: 4, spread: 9, full: 5, beat: 2, bulk: { front: 0.7, back: 0.5, wide: 0.12, tall: 0.09 } } }, // a flick of the tail sends it off
  metaspriggina: { count: 6, groups: 2, style: { cruise: 5, flee: 13, dart: 22, low: 4, band: 6, spread: 6, full: 6, beat: 1.5, bulk: { front: 0.5, back: 0.5, wide: 0.045, tall: 0.07 } } },
};
const LONERS: Record<string, number> = { opabinia: 2, sanctacaris: 1, hallucigenia: 5, wiwaxia: 5, haplophrentis: 6 };

/** The shapes of the others, for a length of 1. */
const BULK: Record<string, Bulk> = { opabinia: { front: 0.82, back: 0.5, wide: 0.16, tall: 0.08 }, sanctacaris: { front: 0.56, back: 0.5, wide: 0.2, tall: 0.09 }, hallucigenia: { front: 0.45, back: 0.45, wide: 0.09, tall: 0.08 }, wiwaxia: { front: 0.45, back: 0.5, wide: 0.3, tall: 0.25 }, haplophrentis: { front: 0.42, back: 0.5, wide: 0.28, tall: 0.1 } };

/** One animal that is not part of a swarm. */
export interface Loner { id: string; i: number; x: number; y: number; z: number; yaw: number; pitch: number; bend: number; length: number; phase: number; speed: number; act: number; timer: number; mood: 'go' | 'stop' | 'work' | 'flee'; goal: number; gone: number; path: { x: number; y: number; z: number; yaw: number }[]; along: number; way: number }
export type Local = { id: string; x: number; y: number; z: number; length: number; fish?: Fish; loner?: Loner };
/** Finds the surface of a sponge from outside, at one height. */
export type Stem = (o: Obstacle, angle: number, y: number) => THREE.Vector3 | null;

/** Everything that shares the sea with the player and is neither played nor feared. It lives around whichever animal is chosen. */
export class Community {
  readonly root = new THREE.Group(); readonly swarms: { id: string; shoal: Shoal }[] = []; readonly loners: Loner[] = []; readonly size = SIZE; private art: Record<string, Flock> = {}; private stones: Obstacle[] = []; private look = 0; private edge = 98; private fresh = true;

  constructor(private terrain: Terrain, private rocks: Obstacle[], private solids: Solids, private stem: Stem, private puff: (x: number, y: number, z: number, strength: number) => void, detail: number, share = 1) {
    for (const id in SWARMS) { const s = SWARMS[id], n = Math.max(s.groups * 3, Math.round(s.count * share)), art = makeFlock(id, n, detail), shoal = new Shoal(terrain, rocks, solids, n, s.groups, 0, 98, art, s.style); this.swarms.push({ id, shoal }); this.root.add(art.mesh); }
    for (const id in LONERS) { this.art[id] = makeFlock(id, LONERS[id], detail); this.root.add(this.art[id].mesh); for (let i = 0; i < LONERS[id]; i++) this.loners.push({ id, i, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bend: 0, length: SIZE[id] * (0.8 + 0.25 * Math.random()), phase: Math.random() * 6, speed: 0, act: 0, timer: 1, mood: 'go', goal: 0, gone: 0, path: [], along: 0, way: 1 }); }
  }

  /** Brings everything near a point, as when a life begins. */
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.edge = edge; this.fresh = false; for (const { id, shoal } of this.swarms) { shoal.range = edge; for (let g = 0; g < SWARMS[id].groups; g++) shoal.settle(g, x, z, near, g ? far : (near + far) / 2, SIZE[id]); } for (const l of this.loners) this.settle(l, x, z, near, far);
  }

  private settle(l: Loner, x: number, z: number, near: number, far: number): void {
    l.gone = 0; l.act = 0; l.mood = 'go'; l.timer = 1 + Math.random() * 6; l.path = []; l.speed = 0;
    if (l.id === 'hallucigenia' && l.i % 5 < 2 && this.climb(l, x, z, near, far)) return; // some are on sponges: a few fossils lie beside Vauxia
    for (let k = 0; k < 20; k++) { const a = Math.random() * 6.28, r = near + Math.random() * (far - near), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, d = Math.max(1, Math.hypot(X, Z) / this.edge); l.x = X / d; l.z = Z / d; if (!this.rocks.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.wide + l.length)) break; }
    l.yaw = l.goal = Math.random() * 6.28; l.y = this.terrain.height(l.x, l.z) + (l.id === 'sanctacaris' ? 5 : l.id === 'opabinia' ? 3 : 0); l.pitch = 0;
  }
  /** Puts a Hallucigenia on the side of a sponge and works out a line for it to climb along. */
  private climb(l: Loner, x: number, z: number, near: number, far: number): boolean {
    const all = this.rocks.filter((o) => { const d = Math.hypot(o.x - x, o.z - z); return d > near && d < far; }), thin = all.filter((o) => o.slim);
    for (let k = 0; k < 16 && all.length; k++) {
      const from = k < 8 && thin.length ? thin : all, o = from[Math.floor(Math.random() * from.length)], a = Math.random() * 6.28, low = this.terrain.height(o.x, o.z) + 0.9 + Math.random() * 1.2, path: Loner['path'] = [];
      for (let i = 0; i < 6; i++) { const p = this.stem(o, a, low + i * 0.4), last = path[path.length - 1]; if (!p || (last && Math.hypot(p.x - last.x, p.z - last.z) > 0.42)) break; path.push({ x: p.x, y: p.y, z: p.z, yaw: a + Math.PI }); }
      if (path.length < 3) continue; l.path = path;
      // Only where there is room for its body between the branches, all the way along.
      let room = true; for (let t = 0; t <= path.length - 1 && room; t += 0.25) { const q = this.perch(l, t); for (const lean of [-0.12, 0.12]) if (this.solids.depth(q, q.yaw, Math.PI / 2 - q.lean + lean, l.length, BULK.hallucigenia) > 0.02) room = false; } if (!room) { l.path = []; continue; }
      l.along = Math.random() * (path.length - 1); l.way = 1; return true;
    }
    return false;
  }

  /** Where a climbing animal's body is at some point of its line, standing on its legs, and how the surface leans there. */
  private perch(l: Loner, along: number): { x: number; y: number; z: number; yaw: number; lean: number } {
    const i = Math.min(l.path.length - 2, Math.floor(along)), t = along - i, a = l.path[i], b = l.path[i + 1], out = 0.215 * l.length, s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    return { x: a.x + (b.x - a.x) * t - s * out, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t - c * out, yaw: a.yaw, lean: clamp(Math.atan2((b.x - a.x) * s + (b.z - a.z) * c, b.y - a.y), -0.5, 0.5) };
  }

  /** `near` and `far` set how close newcomers appear; dangers are what the animals flee from. */
  update(dt: number, me: { x: number; y: number; z: number }, dangers: Danger[], near: number, far: number, edge: number): void {
    if ((this.look -= dt) < 0) { this.look = 0.7; this.stones = this.rocks.filter((o) => Math.hypot(o.x - me.x, o.z - me.z) < far * 1.5 + 20); }
    if (this.fresh) this.gather(me.x, me.z, near, far, edge); this.edge = edge;
    for (const { id, shoal } of this.swarms) { shoal.range = edge; shoal.update(dt, dangers, me, SIZE[id], near, far); }
    for (const l of this.loners) {
      if (l.gone > 0) { l.gone -= dt; if (l.gone <= 0) this.settle(l, me.x, me.z, near, far); else { this.art[l.id].set(l.i, l, 0, 0, 0, 0, 0); continue; } }
      if (Math.hypot(l.x - me.x, l.z - me.z) > far * 1.5) this.settle(l, me.x, me.z, near, far);
      let scare: Danger | null = null; for (const d of dangers) if (Math.hypot(l.x - d.x, l.y - d.y, l.z - d.z) < d.reach * (d.speed > 14 ? 1 : 0.6)) scare = d;
      this[l.id === 'opabinia' || l.id === 'sanctacaris' ? 'swim' : l.id === 'haplophrentis' ? 'sit' : 'crawl'](l, dt, me, scare);
    }
  }

  private swim(l: Loner, dt: number, me: { x: number; z: number }, scare: Danger | null): void {
    const opabinia = l.id === 'opabinia', floor = this.terrain.height(l.x, l.z); l.timer -= dt; let want = opabinia ? 3.2 : 5.5, height = opabinia ? 2.4 + l.i : 5 + Math.sin(l.phase * 0.05) * 2;
    if (scare) { l.mood = 'flee'; l.timer = 1.6; l.goal = Math.atan2(l.x - scare.x, l.z - scare.z) + Math.sin(l.phase) * 0.6; }
    if (l.timer <= 0) {
      if (opabinia && l.mood === 'go') { l.mood = 'work'; l.timer = 6 + Math.random() * 5; } // settle down to feel through the mud
      else { l.mood = 'go'; l.timer = 5 + Math.random() * 7; l.goal = Math.hypot(l.x - me.x, l.z - me.z) > 40 ? Math.atan2(me.x - l.x, me.z - l.z) + (Math.random() - 0.5) * 1.6 : l.yaw + (Math.random() - 0.5) * 2.4; }
    }
    if (Math.hypot(l.x, l.z) > this.edge - 6) l.goal = Math.atan2(-l.x, -l.z);
    // Curve round a sponge well before reaching it.
    let turnBy = 0; const sx = Math.sin(l.yaw), cz = Math.cos(l.yaw), view = l.length + 3 + l.speed * 0.6;
    for (const o of this.stones) { const ox = o.x - l.x, oz = o.z - l.z; if (l.y > o.top) continue; const on = ox * sx + oz * cz, off = ox * cz - oz * sx, r = o.r + 1.3 + l.length * 0.2; if (on > 0 && on < view + r && Math.abs(off) < r) turnBy += (off > 0 ? -1 : 1) * (1.2 - Math.abs(off) / r) * (1 - on / (view + r)) * 3; }
    let act = opabinia ? 0 : Math.max(0, Math.sin(l.phase * 0.21)) ** 12 * 0.6;
    if (l.mood === 'flee') { want = opabinia ? 12 : 15; height += 3; }
    if (l.mood === 'work') { want = 0.25; height = l.length * 0.33; act = l.y - floor < l.length * 0.5 ? 0.62 + 0.38 * Math.sin(l.phase * 0.55) : 0; if (act > 0.93 && Math.random() < dt * 3) this.puff(l.x + Math.sin(l.yaw) * l.length * 0.62, floor + 0.1, l.z + Math.cos(l.yaw) * l.length * 0.62, 0.35); }
    const turn = Math.abs(turnBy) > 0.3 ? clamp(turnBy, -1, 1) * (l.mood === 'flee' ? 3 : 1.1) : clamp(wrapAngle(l.goal - l.yaw) * 1.6, -1, 1) * (l.mood === 'flee' ? 3 : 0.8); l.yaw += turn * dt; l.bend = damp(l.bend, clamp(turn, -1, 1) * 0.2, 3, dt); l.speed = damp(l.speed, want, l.mood === 'flee' ? 6 : 1.6, dt); l.act = damp(l.act, act, 5, dt);
    const up = clamp((floor + height - l.y) * 0.8, -2.2, 2.2 + (l.mood === 'flee' ? 2 : 0)); l.y += up * dt; l.x += Math.sin(l.yaw) * l.speed * dt; l.z += Math.cos(l.yaw) * l.speed * dt;
    const touch = this.solids.push(l, l.yaw, l.pitch, l.length, BULK[l.id]); if (touch.hit) { l.yaw += clamp(touch.twist, -1.5 * dt, 1.5 * dt); l.speed *= Math.exp(-3 * dt); if (l.mood === 'go') l.goal = l.yaw; }
    l.y = Math.max(l.y, this.terrain.height(l.x, l.z) + l.length * 0.12);
    l.pitch = damp(l.pitch, l.mood === 'work' ? -0.16 : clamp(up / Math.max(3, l.speed), -0.4, 0.4), 2.5, dt); l.phase += dt * (3 + l.speed * 0.7); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 0.7 + clamp(l.speed / 12) * 0.5, l.act, l.bend, -turn * 0.12);
  }

  private crawl(l: Loner, dt: number, me: { x: number; z: number }, scare: Danger | null): void {
    l.timer -= dt; const going = l.mood === 'go' && !scare; if (l.timer <= 0) { l.mood = l.mood === 'go' ? 'stop' : 'go'; l.timer = l.mood === 'go' ? 6 + Math.random() * 10 : 2 + Math.random() * 4; if (l.mood === 'go') l.goal = l.yaw + (Math.random() - 0.5) * 1.8; }
    const pace = l.id === 'wiwaxia' ? 0.32 : 0.42; l.speed = damp(l.speed, going ? pace : 0, 3, dt); l.phase += dt * l.speed * (l.id === 'wiwaxia' ? 9 : 7);
    if (l.path.length) {
      l.along += (l.way * l.speed * dt) / 0.4; const end = l.path.length - 1; if (l.along > end || l.along < 0) { l.along = clamp(l.along, 0, end); l.way *= -1; l.mood = 'stop'; l.timer = 5 + Math.random() * 6; }
      const q = this.perch(l, l.along); l.pitch = damp(l.pitch || 1.57, Math.PI / 2 - q.lean, 3, dt); l.yaw = q.yaw; l.x = q.x; l.y = q.y; l.z = q.z;
      this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 0.25 + l.speed * 1.8); return;
    }
    if (Math.hypot(l.x - me.x, l.z - me.z) > 45) l.goal = Math.atan2(me.x - l.x, me.z - l.z);
    l.yaw += clamp(wrapAngle(l.goal - l.yaw), -1, 1) * 0.35 * dt * (l.speed / pace); l.x += Math.sin(l.yaw) * l.speed * dt; l.z += Math.cos(l.yaw) * l.speed * dt;
    const b = BULK[l.id], held = this.solids.brace(l, l.yaw, b.back * l.length, b.wide * l.length, l.y - 0.2 * l.length, l.y + 0.7 * l.length); if (held.hit) { l.yaw = held.yaw; const o = this.stones.reduce((n, q) => (Math.hypot(q.x - l.x, q.z - l.z) < Math.hypot(n.x - l.x, n.z - l.z) ? q : n)); l.goal = Math.atan2(l.x - o.x, l.z - o.z); }
    this.ground(l, l.id === 'wiwaxia' ? 0 : 0.215); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, l.id === 'wiwaxia' ? 1 : 0.25 + l.speed * 1.8);
  }
  private sit(l: Loner, dt: number, me: { x: number; y: number; z: number }, scare: Danger | null): void { // shuts its lid when anything comes close, then opens slowly
    const close = scare || Math.hypot(l.x - me.x, l.y - me.y, l.z - me.z) < 3.2; l.act = damp(l.act, close ? 1 : 0, close ? 14 : 0.9, dt); l.phase += dt * 2.2; this.ground(l, 0.08); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch + 0.13, l.phase, 1, l.act);
  }
  private ground(l: Loner, height: number): void { const s = Math.sin(l.yaw) * l.length * 0.4, c = Math.cos(l.yaw) * l.length * 0.4, a = this.terrain.height(l.x + s, l.z + c), b = this.terrain.height(l.x - s, l.z - c); l.y = (a + b) / 2 + height * l.length; l.pitch = Math.atan2(a - b, l.length * 0.8); }

  /** Every animal that is there now, for looking at and for catching. */
  *all(): Generator<Local> {
    for (const { id, shoal } of this.swarms) for (const f of shoal.list) if (f.alive) yield { id, x: f.x, y: f.y, z: f.z, length: f.length, fish: f };
    for (const l of this.loners) if (l.gone <= 0) yield { id: l.id, x: l.x, y: l.y, z: l.z, length: l.length, loner: l };
  }
  /** The slow animals of the sea floor, which stay put when something bumps into them. */
  lumps(): number[] { return this.loners.filter((l) => l.gone <= 0 && ARMOURED.has(l.id) && !l.path.length).flatMap((l) => [l.x, l.y + l.length * (l.id === 'wiwaxia' ? 0.2 : 0), l.z, l.length * 0.32]); }
  hidden(a: Local): boolean { return sheltered(this.rocks, a.x, a.y, a.z, 1); }
  /** Moves a caught animal to the mouth and shrinks it as it is eaten. */
  hold(a: Local, p: { x: number; y: number; z: number }, size: number, yaw: number, phase: number): void {
    if (a.fish) { const s = this.swarms.find((x) => x.id === a.id)!.shoal; Object.assign(a.fish, { x: p.x, y: p.y, z: p.z, speed: 0, dart: 0 }); s.art.set(s.list.indexOf(a.fish), p, a.length * size, yaw, 0, phase, 1.4); }
    if (a.loner) { Object.assign(a.loner, { x: p.x, y: p.y, z: p.z, speed: 0 }); this.art[a.id].set(a.loner.i, p, a.length * size, yaw, 0, phase, 1.4); }
  }
  take(a: Local): void { if (a.fish) this.swarms.find((x) => x.id === a.id)!.shoal.take(a.fish); if (a.loner) a.loner.gone = 25; }
}
