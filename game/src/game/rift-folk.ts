import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { around, inland, LAND, rift, shore, thick } from './rift.ts';
import { footing, inTrunk, roundTrunks } from './rift-logs.ts';

/**
 * Neighbours by the lake that no life depends on: each goes after its own food, comes up for air, warms itself, drinks, and gets away from whatever is bigger.
 * All four are known from the rocks of this valley, though not all from the same place. What they did there is ours. No graphics here.
 */
export type FolkId = 'claudiosaurus' | 'barasaurus' | 'acerosodontosaurus' | 'oudenodon';
export type FolkMood = 'go' | 'feed' | 'air' | 'bask' | 'drink' | 'listen' | 'flee';
export interface Folk { id: FolkId; x: number; y: number; z: number; yaw: number; L: number; speed: number; turn: number; swims: boolean; mood: FolkMood; /** Seconds left of what it is doing. */ left: number; to: { x: number; y: number; z: number }; /** Seconds since its last breath. */ held: number; home: number; seed: number; nod: number; jaw: number; afraid: number }
/** Somebody it has to look out for: where, how long, and whether it hunts. */
export interface Threat { x: number; y: number; z: number; L: number; hunts: boolean }
/** How fast each goes and flees, in body lengths a second, how long it can hold its breath, and where it feeds: how far out on the lake, or inland below 0. */
const WAYS: Record<FolkId, { pace: number; rush: number; breath: number; out: [number, number]; n: number; L: [number, number] }> = {
  claudiosaurus: { pace: 0.5, rush: 1.7, breath: 46, out: [130, 620], n: 3, L: [52, 64] }, barasaurus: { pace: 0.55, rush: 2.6, breath: 60, out: [90, 420], n: 5, L: [20, 25] },
  acerosodontosaurus: { pace: 0.45, rush: 1.6, breath: 38, out: [70, 330], n: 1, L: [64, 66] }, oudenodon: { pace: 0.38, rush: 1.25, breath: 1, out: [-900, -110], n: 2, L: [70, 82] },
};
const turnTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class RiftFolk {
  readonly all: Folk[] = []; private r = rng(4711); clock = 0;
  constructor(at: number) { for (const id of Object.keys(WAYS) as FolkId[]) for (let i = 0; i < WAYS[id].n; i++) { const w = WAYS[id], f: Folk = { id, x: 0, y: 0, z: 0, yaw: this.r() * 6.28, L: lerp(...w.L, this.r()), speed: 0, turn: 0, swims: id !== 'oudenodon', mood: 'go', left: 0, to: { x: 0, y: 0, z: 0 }, held: this.r() * w.breath * 0.7, home: 0, seed: this.r(), nod: 0, jaw: 0, afraid: 0 }; this.all.push(f); this.settle(f, at, 350 + 420 * i); } }
  /** Gives one a home within reach of the player, but not in sight of them. */
  private settle(f: Folk, x: number, off: number): void { const s = this.r() < 0.5 ? 1 : -1, ok = (v: number) => v > LAND.west + 200 && v < LAND.east - 200; f.home = ok(x + s * off) ? x + s * off : x - s * off; f.home = clamp(f.home, LAND.west + 200, LAND.east - 200); const p = this.spot(f); f.x = p.x; f.z = p.z; f.y = f.swims ? p.y : footing(p.x, p.z); this.choose(f); }
  private spot(f: Folk, wide = 300): { x: number; y: number; z: number } { const [a, b] = WAYS[f.id].out; for (let i = 0; ; i++) { const x = clamp(f.home + (this.r() - 0.5) * 2 * wide, LAND.west, LAND.east), z = shore(x) + lerp(a, b, this.r()); if (i < 30 && f.id === 'oudenodon' && ([...around(x, z, 120)].length > 0 || inland(x, z) < 60)) continue; if (i < 30 && f.swims && inTrunk(x, this.bed(f, x, z), z, f.L * 0.3)) continue; return { x, y: this.bed(f, x, z), z }; } }
  /** Where its middle is when it goes along the bottom. */ private bed(f: Folk, x: number, z: number): number { return rift(x, z) + f.L * 0.055; }
  private choose(f: Folk): void {
    const w = WAYS[f.id]; f.left = 0; if (f.swims && f.held > w.breath) { f.mood = 'air'; f.to = { x: f.x + Math.sin(f.yaw) * f.L * 2, y: -f.L * 0.035, z: f.z + Math.cos(f.yaw) * f.L * 2 }; return; }
    const k = this.r(); if (f.id === 'oudenodon' && k < 0.16) { const x = f.home + (this.r() - 0.5) * 240; f.mood = 'drink'; f.to = { x, y: 0, z: shore(x) - f.L * 0.45 }; } else if ((f.id === 'acerosodontosaurus' && k < 0.5) || (f.id === 'claudiosaurus' && k < 0.14)) { const x = f.home + (this.r() - 0.5) * 300; f.mood = 'bask'; f.to = { x, y: 0, z: shore(x) - 12 - 16 * this.r() }; } else { f.mood = 'go'; f.to = this.spot(f); }
  }
  /** `hidden`: nobody can see a place, so that one may be given a new home there. */
  update(dt: number, me: Threat, others: Threat[], level = 0): void {
    this.clock += dt; for (const f of this.all) {
      const w = WAYS[f.id]; if (Math.hypot(f.x - me.x, f.z - me.z) > 3600) { this.settle(f, me.x, 2000 + 900 * this.r()); if (Math.hypot(f.x - me.x, f.z - me.z) < 1500) f.y = -1e4; continue; }
      if (f.y < -5000) f.y = f.swims ? this.bed(f, f.x, f.z) : footing(f.x, f.z);
      // Whoever is bigger and close sends it off. A hunter does so from farther away.
      let worst: Threat | null = null, by = 1; for (const o of [me, ...others]) { if (o.L < f.L * (o.hunts ? 0.8 : 1.15)) continue; const d = Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z) / (o.hunts ? 190 + o.L * 1.6 : f.L * 0.9 + o.L * 0.7); if (d < by) { by = d; worst = o; } }
      f.afraid = Math.max(0, f.afraid - dt); if (worst) { const a = Math.atan2(f.x - worst.x, f.z - worst.z); f.afraid = Math.max(f.afraid, 1.8); f.mood = 'flee'; f.left = 0; const far = 260, x = clamp(f.x + Math.sin(a) * far, LAND.west, LAND.east), z = f.z + Math.cos(a) * far; f.to = f.swims ? { x, z: Math.max(z, shore(x) + 70), y: 0 } : { x, z: Math.min(z, shore(x) - 70), y: 0 }; f.to.y = f.swims ? Math.min(-f.L * 0.1, this.bed(f, f.to.x, f.to.z) + f.L * 0.5) : 0; } else if (f.mood === 'flee' && f.afraid <= 0) { if (f.id === 'oudenodon') { f.mood = 'listen'; f.left = 3; } else this.choose(f); }
      const dx = f.to.x - f.x, dz = f.to.z - f.z, d = Math.hypot(dx, dz), still = f.left > 0, near = f.mood === 'flee' ? 20 : f.L * 0.3; let want = still ? 0 : (f.mood === 'flee' ? w.rush : w.pace) * f.L * smooth(0, f.L * 0.5, d - near * 0.4);
      if (!still && d < near) { if (f.mood === 'air') { if (f.y > -f.L * 0.12) { f.held = 0; f.left = 1.6 + 2 * f.seed; } } else if (f.mood === 'go') { f.mood = 'feed'; f.left = 3.5 + 5 * this.r(); } else if (f.mood === 'bask') f.left = 12 + 16 * this.r(); else if (f.mood === 'drink') f.left = 5 + 3 * this.r(); else if (f.mood === 'flee') want = f.L * w.pace; }
      if (still) { f.left -= dt; if (f.left <= 0) { if (f.mood === 'feed' && this.r() < 0.55 && f.held < w.breath) { f.mood = 'go'; const q = this.spot(f, 90); f.to = Math.hypot(q.x - f.x, q.z - f.z) < 400 ? q : this.spot(f); f.left = 0; } else this.choose(f); } }
      const wet = level - rift(f.x, f.z), afloat = wet > f.L * 0.13; f.held = afloat && f.y < level - f.L * 0.14 ? f.held + dt : 0; if (f.swims && f.held > w.breath && f.mood !== 'air' && f.mood !== 'flee') this.choose(f);
      // It turns as it goes, and leaves room for trees.
      let way = d > 1 ? Math.atan2(dx, dz) : f.yaw; if (!afloat) for (const t of around(f.x, f.z, 130)) { const q = Math.atan2(t.x - f.x, t.z - f.z), e = Math.hypot(t.x - f.x, t.z - f.z), a = turnTo(way, q); if (e < thick(t, 20) + f.L * 0.8 && Math.abs(a) < 1.1) way = q - Math.sign(a || 1) * 1.25; }
      const gap = want > 1 ? turnTo(f.yaw, way) : 0, most = f.mood === 'flee' ? 3.4 : 1.25; f.turn += clamp(clamp(gap * 2.2, -most, most) - f.turn, -6 * dt, 6 * dt); f.yaw += f.turn * dt; want *= 1 - 0.7 * smooth(0.6, 2.2, Math.abs(gap)); f.speed += clamp(want - f.speed, -f.L * 2.4 * dt, f.L * (f.mood === 'flee' ? 5 : 1.2) * dt);
      f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt;
      for (const t of around(f.x, f.z, 120)) { const R = thick(t, 20) + f.L * 0.16, e = Math.hypot(f.x - t.x, f.z - t.z); if (e < R && e > 0.1) { f.x = t.x + ((f.x - t.x) / e) * R; f.z = t.z + ((f.z - t.z) / e) * R; } }
      for (const o of [me, ...others, ...this.all]) { if ((o as unknown) === f) continue; const R = (f.L + Math.min(o.L, 160)) * 0.17, e = Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z); if (e < R && e > 0.1) { const push = (R - e) * Math.min(1, dt * 8); f.x += ((f.x - o.x) / e) * push; f.z += ((f.z - o.z) / e) * push; } }
      const low = this.bed(f, f.x, f.z); if (!f.swims || level - rift(f.x, f.z) <= f.L * 0.13) { const g = footing(f.x, f.z); f.y += (g - f.y) * Math.min(1, dt * 10); } else { const goal = f.mood === 'air' ? level - f.L * 0.035 : f.mood === 'feed' ? low : Math.max(low + f.L * (d > f.L * 2 ? 0.25 : 0), f.mood === 'flee' ? f.to.y : -1e4); f.y += clamp((Math.min(goal, level - f.L * 0.035) - f.y) * 2, -f.L * 0.6, f.L * 0.6) * dt; f.y = Math.max(f.y, low - 0.5); const q = { x: f.x, y: f.y, z: f.z }; roundTrunks(q, f.L * 0.06); roundTrunks(q, f.L * 0.06); f.x = q.x; f.y = q.y; f.z = q.z; }
      const eats = f.mood === 'feed' && still, sips = f.mood === 'drink' && still; f.nod += ((eats ? 0.75 : sips ? 0.9 : f.mood === 'listen' ? -0.35 : 0) - f.nod) * Math.min(1, dt * 4); f.jaw = eats ? Math.max(0, Math.sin(this.clock * (f.id === 'oudenodon' ? 4 : 6) + f.seed * 9)) * 0.4 : 0;
    }
  }
}
