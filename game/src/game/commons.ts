import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { BIG, feetBy, Mat, PADS, slim, SMALL, spot, THICKETS, thicketsBy, under, type Flat, type Lie } from './mat.ts';
import { mode } from './mode.ts';

/**
 * What every life at Nilpena shares, in cm and seconds: the mat with everybody's marks on it, the storms, and the other Dickinsonia, which feed by the same rules whether the player is one of them,
 * a Kimberella or a worm under the sand. No graphics here.
 */
export type Weather = 'calm' | 'warn' | 'blow' | 'after';
export interface Rival extends Lie { speed: number; goal: Flat | null; aim: number; press: number; rest: number; hue: number; phase: number; wait: number; row: number; flat: number; stuck?: number }
/** How long a storm warns, a gust lasts and the lull after it, in seconds. */ export const WARN = 4.2, GUST = 1.8, LULL = 1.5;
/** From this share of untouched mat on, a print is clean. */ export const CLEAN = 0.8;
export const seg = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
/** How fast a Dickinsonia of this length goes. */ export const SPEED = (L: number): number => 3.3 * L ** 0.72;
/** One storm of a size: how long it is calm before, how many times it pulls, and how far the water turns between two pulls. */ export interface Season { calm: number; gusts: number; veer: number }

export abstract class Commons {
  readonly mat = new Mat(); readonly news: string[] = []; clock = 0; abstract readonly me: Flat & { yaw: number; bend: number; press: number };
  readonly rivals: Rival[] = []; sky: { mode: Weather; t: number; /** Where the water goes. */ way: number; gust: number; /** How hard it pulls now, 0 to 1. */ g: number; count: number } = { mode: 'calm', t: 15, way: 1.2, gust: 0, g: 0, count: 0 };
  protected r: () => number;
  constructor(seed: number) { this.r = rng(seed); for (let i = 0; i < 11; i++) { const L = i < 7 ? 5 + i * 1.1 : 18 + (i - 7) * 7, pads = L < 15 ? SMALL : BIG, p = pads[(i * 5 + 2) % pads.length]; this.rivals.push({ x: p.x, z: p.z + p.r, yaw: this.r() * 6.28, bend: 0, length: L, speed: 0, goal: null, aim: 0, press: 0, rest: this.r() * 3, hue: this.r(), phase: 0, wait: 0, row: 0, flat: 0 }); } this.older(); }
  /** How long the player is. */ abstract readonly L: number;
  /** Whether the others have to go round the player. */ protected get solid(): boolean { return true; }
  protected abstract readonly season: Season;
  /** Prints that were there before the player came: whoever lived here had fed here for a long time. */
  private older(): void { const r = rng(91); for (let i = 0; i < 46; i++) { const big = i % 4 === 0, L = big ? 16 + r() * 22 : 4 + r() * 8, p = (big ? BIG : SMALL)[Math.floor(r() * (big ? BIG : SMALL).length)]; if (seg(p, { x: 20, z: 30 }) < 5) continue; const a = r() * 6.28; let q: Lie = { x: p.x + Math.sin(a) * p.r * 0.6 * r(), z: p.z + Math.cos(a) * p.r * 0.6 * r(), yaw: r() * 6.28, length: L, bend: 0 }; for (let k = 0; k < 3; k++) { if (this.mat.taste(q).fresh < 0.75) break; this.mat.lay({ ...q, mine: false, deep: 1, t: -99, row: 1 }); q = { ...q, x: q.x + Math.sin(q.yaw) * L * 1.04, z: q.z + Math.cos(q.yaw) * L * 1.04, yaw: q.yaw + (r() - 0.5) * 0.3 }; } } for (let i = 0; i < 34; i++) { const t = THICKETS[Math.floor(r() * THICKETS.length)], a = r() * 6.28, d = t.r + 9 + r() * 12, L = 12 + r() * 12; this.mat.lay({ x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d, yaw: a + (r() - 0.5) * 1.5, length: L, bend: 0, fan: 0.45 + r() * 0.5, mine: false, deep: 1, t: -99, row: 1 }); } }

  /** Whether the tubes of a dense thicket keep the water off it: inside one, or close behind it. Only a small body finds room there. */
  lee(q: Flat = this.me, L: number = this.L): boolean { if (L > 14) return false; const S = Math.sin(this.sky.way), C = Math.cos(this.sky.way); return thicketsBy(q.x, q.z).some((t) => { const dx = q.x - t.x, dz = q.z - t.z, along = dx * S + dz * C, off = Math.abs(dx * C - dz * S); return Math.hypot(dx, dz) < t.r || (along > 0 && along < t.r * 2 && off < t.r * 0.8); }); }
  /** Where it could feed next: beside its last print if there is room, else on the nearest good mat. */
  protected seek(q: Lie, pads: typeof PADS, row: Lie | null): { at: Lie; label: string } | null {
    const L = q.length; let best: Lie | null = null, top = -1e9, joined = false; const take = (at: Lie, more: number, j: boolean) => { const t = this.mat.taste(at); if (t.fresh < CLEAN + 0.06 || t.food < 0.3) return; const s = t.food * 3 + more - seg(at, q) / (L * 4); if (s > top) { top = s; best = at; joined = j; } };
    if (row) for (let i = 0; i < 16; i++) { const a = row.yaw + (i / 16) * 6.283, c = Math.abs(Math.cos(a - row.yaw)); take({ x: row.x + Math.sin(a) * L * 1.06, z: row.z + Math.cos(a) * L * 1.06, yaw: a, length: L, bend: 0 }, 1 + c * 0.3, true); } if (best && top > 1.6) return { at: best, label: joined ? 'Next print' : 'Clean mat' };
    const close = pads.filter((p) => p.r * 2 > L * 0.9).sort((a, b) => seg(a, q) - a.r - seg(b, q) + b.r).slice(0, 7); for (const p of close) for (let i = 0; i < 14; i++) { const a = i * 2.4, d = p.r * 0.86 * Math.sqrt(i / 14), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; take({ x, z, yaw: seg({ x, z }, q) > L * 0.3 ? face(q, { x, z }) : q.yaw, length: L, bend: 0 }, 0, false); } return best ? { at: best, label: 'Clean mat' } : null;
  }
  /** The current at a place, in cm a second: what pushes and what drags. */
  get current(): Flat { const { way, g } = this.sky, v = 130 * g; return { x: Math.sin(way) * v, z: Math.cos(way) * v }; }
  protected storm(dt: number): void {
    const S = this.sky, N = this.season; S.t -= dt; const to = (m: Weather, t: number) => { S.mode = m; S.t += t; }; if (S.mode === 'calm' && S.t <= 0) { S.way = wrapAngle(S.way + Math.PI + (this.r() - 0.5) * 1.5); S.count++; to('warn', WARN * mode.warn); this.news.push('warn'); } else if (S.mode === 'warn' && S.t <= 0) { S.gust = 0; to('blow', GUST); this.news.push('gust'); } else if (S.mode === 'blow' && S.t <= -LULL) { S.gust++; if (S.gust >= N.gusts) { S.t = 0; to('after', 3); this.news.push('over'); } else { S.t = 0; to('blow', GUST); this.news.push('gust'); } } else if (N.veer && S.mode === 'blow' && S.t <= -0.15 && S.t + dt > -0.15 && S.gust < N.gusts - 1) { S.way = wrapAngle(S.way + (this.r() < 0.5 ? -1 : 1) * N.veer * (0.6 + 0.4 * this.r())); this.news.push('veer'); } else if (S.mode === 'after' && S.t <= 0) to('calm', N.calm * (0.85 + this.r() * 0.3));
    S.g = S.mode === 'blow' && S.t > 0 ? Math.sin(Math.PI * clamp(1 - S.t / GUST)) ** 0.7 : 0;
  }

  /** Nobody lies in a foot or on somebody else, and nobody bounces: whoever meets something slides along it. */
  protected free(q: Flat & { yaw: number; bend: number }, L: number, who: Rival | null = null): void {
    const w = (L / slim(L)) * 0.42, lie = { ...q, length: L }; for (const s of [0.6, 0, -0.6]) { const p = spot(lie, s, 0); for (const f of feetBy(p.x, p.z)) { const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 0.01, far = f.foot + w; if (d < far) { q.x += (dx / d) * (far - d); q.z += (dz / d) * (far - d); p.x += (dx / d) * (far - d); p.z += (dz / d) * (far - d); } } if (L > 14) for (const t of thicketsBy(p.x, p.z)) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 0.01, far = t.r + w * 0.7; if (d < far) { q.x += (dx / d) * (far - d); q.z += (dz / d) * (far - d); p.x += (dx / d) * (far - d); p.z += (dz / d) * (far - d); } } }
    for (const o of this.rivals) if (o !== who && Math.abs(o.x - q.x) < 80 && Math.abs(o.z - q.z) < 80) this.shoulder(q, L, o, o.length, o.press > 0.5); if (who && this.solid) this.shoulder(q, L, this.me, this.L, this.me.press > 0.5);
  }
  /** The heavier one pushes the lighter one aside, and one that lies down stays put. */
  protected shoulder(a: Flat & { yaw: number; bend: number }, A: number, b: Flat & { yaw: number; bend: number }, B: number, rooted: boolean): void { const wa = (A / slim(A)) * 0.44, wb = (B / slim(B)) * 0.44, la = { ...a, length: A }, lb = { ...b, length: B }, share = rooted ? 1 : (B * B) / (A * A + B * B); for (const s of [0.6, 0, -0.6]) { const p = spot(la, s, 0); for (const u of [0.6, 0, -0.6]) { const q = spot(lb, u, 0), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01, deep = wa + wb - d; if (deep <= 0) continue; const k = (deep * 0.5) / d; a.x += dx * k * share; a.z += dz * k * share; if (!rooted) { b.x -= dx * k * (1 - share); b.z -= dz * k * (1 - share); } } } }

  /** The others feed as it does. They go for the good mat near them, and it is gone when they have been there. */
  protected others(dt: number): void {
    const S = this.sky; for (const o of this.rivals) {
      const blow = S.g > 0 || (S.mode === 'blow' && S.t > -0.9) || (S.mode === 'warn' && S.t < 1); o.flat = damp(o.flat, blow ? 1 : 0, 6, dt); o.phase += dt * (1.1 + (o.speed / o.length) * 5); o.wait -= dt; if (blow) { o.press = Math.max(0, o.press - dt * 2); o.speed = damp(o.speed, 0, 6, dt); const v = S.g * 0.35 * (o.length + 12); o.x += Math.sin(S.way) * v * dt; o.z += Math.cos(S.way) * v * dt; this.free(o, o.length, o); continue; }
      if (o.rest > 0) { o.rest -= dt; o.speed = damp(o.speed, 0, 5, dt); continue; }
      if (!o.goal && o.wait <= 0) { const last = o.row > 0 && o.row < 6 ? { x: o.x, z: o.z, yaw: o.yaw, length: o.length, bend: 0 } : null, n = this.seek(o, o.length < 15 ? SMALL : BIG, last); o.wait = 1.5 + this.r(); if (n) { o.goal = n.at; o.aim = n.at.yaw; } else { o.row = 0; const a = this.r() * 6.28; o.goal = { x: clamp(o.x + Math.sin(a) * 140, -480, 480), z: clamp(o.z + Math.cos(a) * 140, -480, 480) }; o.aim = a; } }
      const g = o.goal; if (!g) { o.speed = damp(o.speed, 0, 5, dt); continue; } const d = seg(g, o);
      if (o.press > 0 || d < o.length * 0.16) { o.speed = damp(o.speed, 0, 9, dt); o.bend = damp(o.bend, 0, 4, dt); o.press += dt / (1.6 + o.length * 0.05); if (o.press >= 1) { const q: Lie = { x: o.x, z: o.z, yaw: o.yaw, length: o.length, bend: o.bend }, t = this.mat.taste(q); if (t.food > 0.15) { this.mat.lay({ ...q, mine: false, deep: clamp(t.food * 1.3), t: this.clock, row: 1 }); o.row++; if (seg(o, this.me) < this.L * 2.2 + 12) this.news.push('rival'); } else o.row = 0; o.press = 0; o.goal = null; o.wait = 0; o.rest = o.row > 5 ? 3 + this.r() * 4 : 0.5; } continue; }
      const off = wrapAngle(face(o, g) - o.yaw); o.yaw = wrapAngle(o.yaw + clamp(off * 2.5, -1.6, 1.6) * dt); o.bend = damp(o.bend, clamp(off, -0.9, 0.9), 4, dt); o.speed = damp(o.speed, SPEED(o.length) * 0.62 * smooth(1.9, 0.5, Math.abs(off)), 4, dt); const px = o.x, pz = o.z; o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; this.free(o, o.length, o); if (Math.hypot(o.x - px, o.z - pz) < o.speed * dt * 0.3 && o.speed > 1) { if ((o.stuck = (o.stuck ?? 0) + dt) > 1.2) { o.stuck = 0; o.goal = null; o.row = 0; o.wait = 0.3; o.yaw = wrapAngle(o.yaw + 0.3); } } else o.stuck = 0;
    }
  }
}
void lerp; void under;
