import { clamp, damp as ease, fbm, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';
import { ground } from './mudflat.ts';

/**
 * A film of rain on the top of the green, and the swimming cells that cross it to an egg: the rules, without any graphics. Mosses, liverworts and ferns still need a film of water for this.
 * Lengths are mm. The green has rims that stand out of the water and gaps between them. The film sinks all the time; every drop of rain fills it again, and sends out a wave that carries a cell along.
 */
export const POND = 19; /** Where the plant has spread over the top of a plate. */ export interface Meadow { x: number; z: number; /** The height that levels in the film count from. */ y: number }
let found: Meadow | null = null;
/** The flattest top of a plate near the middle of the flat. */
export function meadow(): Meadow {
  if (found) return found; let best = -1e9; for (let gx = -96; gx <= 96; gx += 8) for (let gz = -96; gz <= 96; gz += 8) { let low = 0, high = -1e9; for (let i = 0; i < 24; i++) { const a = i * 2.4, d = POND * Math.sqrt((i + 0.5) / 24), y = ground(gx + Math.cos(a) * d, gz + Math.sin(a) * d); if (y < -4.5) low++; high = Math.max(high, y); } const v = -low * 5 - Math.hypot(gx, gz) * 0.02 - high * 0.3; if (v > best) { best = v; found = { x: gx, z: gz, y: high }; } }
  let top = -1e9; for (let i = -10; i <= 10; i++) for (let k = -10; k <= 10; k++) if (i * i + k * k <= 100) top = Math.max(top, ground(found!.x + (i / 10) * POND, found!.z + (k / 10) * POND)); found!.y = top + 0.45; return found!;
}
/** Rims across the way, from the middle outwards, each with low gaps. */ const RIMS = [{ r: 4.7, gaps: [0.75, 2.9, 4.75] }, { r: 9.2, gaps: [0.1, 1.95, 3.95] }, { r: 13.6, gaps: [1.0, 3.1, 5.2] }];
/** The eggs, each in the neck of a little flask, ever farther out. */ export const EGGS = [{ a: 0.15, r: 7.1 }, { a: 2.65, r: 11.5 }, { a: 4.45, r: 16.1 }].map((e) => ({ x: Math.sin(e.a) * e.r, z: Math.cos(e.a) * e.r, ...e }));
const bend = (x: number, z: number): number => (fbm(x / 5 + 40, z / 5 + 40, 2, 21) - 0.5) * 2.2;
/** How high the green stands at a point of the meadow, from its middle. */
export function bed(x: number, z: number): number {
  const r = Math.hypot(x, z) + bend(x, z), a = Math.atan2(x, z); let y = -0.2 + 0.34 * (fbm(x / 2.1 + 70, z / 2.1 + 70, 3, 22) - 0.5) + 0.2 * smooth(0.56, 0.68, fbm(x / 3.4 + 20, z / 3.4 + 90, 2, 23));
  for (const m of RIMS) { const d = Math.abs(r - m.r) / 0.72; if (d >= 1) continue; let open = 0; for (const g of m.gaps) open = Math.max(open, smooth(0.34, 0.16, Math.abs(wrapAngle(a - g)) * (m.r / 9 + 0.35))); y = lerp(y, lerp(0.5 + 0.08 * Math.sin(a * 23), 0.1, open), smooth(1, 0.35, d)); }
  for (const e of EGGS) { const d = Math.hypot(x - e.x, z - e.z); if (d < 1.5) y = lerp(y, -0.24, smooth(1.5, 0.8, d)); } const home = Math.hypot(x, z); if (home < 1.8) y = lerp(y, -0.26, smooth(1.8, 0.9, home));
  return lerp(y, 0.72, smooth(POND - 1.3, POND - 0.3, r));
}
/** Seconds of steady rain and of the pause after it. */ const SHOWER = 9, PAUSE = 5; /** How wide a drop strikes, and how long one sees it coming. */ export const SPLAT = { wide: 1.25, see: 1.5 };
/** How fast the wave of a drop runs out, how far, and how high it starts. */ export const WAVE = { speed: 5, far: 7.5, high: 0.34, wide: 0.95 }; const SWIM = 1.9, HOLD = 3.6; /** Cells that are left to try with. */ export const CELLS = 6;
export interface Wave { x: number; z: number; t: number } export interface Drop { x: number; z: number; t: number }
export interface Cell { x: number; z: number; yaw: number; speed: number; dry: number; think: number; off: number; slow: number }
const fresh = (): Cell => ({ x: 0, z: 0, yaw: 0, speed: 0, dry: 0, think: 0, off: 0, slow: 1 });
const waveAt = (w: Wave): number => 0.9 + w.t * WAVE.speed;

export class Film {
  readonly at = meadow(); clock = 0; level = 0.3; rain = 1; drops: Drop[] = []; waves: Wave[] = []; readonly me: Cell = fresh(); rivals: Cell[] = []; /** Which egg is open now. */ egg = 0; left = CELLS; /** Just struck by a drop. */ stun = 0; /** Seconds until the next cell sets off. */ rest = 0; readonly news: string[]; private next = 1; private spell = 0; private random: () => number; private warned = false; private wait = 0;
  constructor(egg: number, news: string[], random: () => number) { this.egg = clamp(egg, 0, EGGS.length - 1); this.news = news; this.random = random; this.start(); }
  get goal() { return EGGS[this.egg]; } /** 0 to 1: how much of the film is left. */ get share(): number { return clamp((this.level - 0.02) / 0.32); } get riding(): number { return this.ride; } private ride = 0;
  private start(): void { const m = this.me, a = this.goal.a; Object.assign(m, fresh(), { x: Math.sin(a) * 0.5, z: Math.cos(a) * 0.5, yaw: a }); this.stun = 0; this.level = Math.max(this.level, 0.26); this.rivals = Array.from({ length: [0, 3, 5][this.egg] }, (_, i) => ({ ...fresh(), x: Math.sin(i * 1.4) * 0.9, z: Math.cos(i * 1.4) * 0.9, yaw: a, slow: 0.62 + 0.05 * i })); this.wait = this.egg ? 2.5 : 0; }
  /** How high the water stands at a point: the film, and the waves that run over it. */
  water(x: number, z: number): number { let h = this.level; for (const w of this.waves) { const d = Math.hypot(x - w.x, z - w.z), R = waveAt(w), k = 1 - Math.abs(d - R) / WAVE.wide; if (k > 0) h += WAVE.high * (1 - R / WAVE.far) * k * k * (3 - 2 * k); } return h; }
  depth(x: number, z: number): number { return this.water(x, z) - bed(x, z); }
  /** The way a cell has to take: to the nearest gap in the next rim, or straight to the egg. */
  route(c: { x: number; z: number }): { x: number; z: number; gap: boolean } {
    const g = this.goal, r = Math.hypot(c.x, c.z) + bend(c.x, c.z), a = Math.atan2(c.x, c.z); let inner = 0;
    // Where the way lies round a rim, a point farther along the open water between two of them.
    const round = (to: number, R: number, gap: boolean) => { const off = wrapAngle(to - a), far = Math.abs(off) * r > 2.6 && r > 2.5, k = far ? a + Math.sign(off) * (2.4 / r) : to, q = far ? clamp(r, inner + 1.9, R) : R; return { x: Math.sin(k) * (q - bend(Math.sin(k) * q, Math.cos(k) * q)), z: Math.cos(k) * (q - bend(Math.sin(k) * q, Math.cos(k) * q)), gap }; };
    for (const m of RIMS) { if (m.r > g.r || r > m.r + 1.1) { if (r > m.r) inner = m.r; continue; } let best = m.gaps[0], d = 1e9; for (const q of m.gaps) { const k = Math.abs(wrapAngle(q - a)) + 0.9 * Math.abs(wrapAngle(q - g.a)); if (k < d) { d = k; best = q; } } const near = Math.abs(wrapAngle(best - a)) * m.r < 0.9; return near ? { x: Math.sin(best) * (m.r + 1.7 - bend(Math.sin(best) * m.r, Math.cos(best) * m.r)), z: Math.cos(best) * (m.r + 1.7 - bend(Math.sin(best) * m.r, Math.cos(best) * m.r)), gap: true } : round(best, m.r - 1.7, true); }
    return Math.abs(wrapAngle(g.a - a)) * r > 3 ? round(g.a, g.r, false) : { x: g.x, z: g.z, gap: false };
  }
  private go(c: Cell, x: number, z: number, v: number, dt: number): void {
    const want = Math.min(1, Math.hypot(x, z)), here = this.depth(c.x, c.z); if (want > 0.1) c.yaw += clamp(wrapAngle(Math.atan2(x, z) - c.yaw), -5 * dt, 5 * dt); let vx = Math.sin(c.yaw) * v * want * smooth(0.005, 0.1, here), vz = Math.cos(c.yaw) * v * want * smooth(0.005, 0.1, here), ride = 0;
    for (const w of this.waves) { const dx = c.x - w.x, dz = c.z - w.z, d = Math.hypot(dx, dz) || 1e-3, R = waveAt(w), k = 1 - Math.abs(d - R) / WAVE.wide; if (k > 0) { const p = 4.6 * (1 - R / WAVE.far) ** 0.5 * k; vx += (dx / d) * p; vz += (dz / d) * p; ride = Math.max(ride, p / 4.6); } } if (c === this.me) this.ride = ride;
    // Out of the water it cannot move. Along a rim it slides.
    const s = Math.hypot(vx, vz), a = Math.atan2(vx, vz); c.speed = 0; if (s < 0.01) return; for (const turn of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) { const k = Math.cos(turn) * s * dt, X = c.x + Math.sin(a + turn) * k, Z = c.z + Math.cos(a + turn) * k, D = this.depth(X, Z); if (D < 0.012 && D < this.depth(c.x, c.z)) continue; c.x = X; c.z = Z; c.speed = k / dt; return; }
  }
  update(dt: number, x: number, z: number, calm = false): void {
    this.clock += dt; const m = this.me; this.spell += dt; const u = this.spell % (SHOWER + PAUSE), wet = u < SHOWER; this.rain = ease(this.rain, wet ? 1 : 0.12, 2.5, dt); if (!wet && !this.warned) { this.warned = true; this.news.push('thins'); } if (wet) this.warned = false;
    this.level = clamp(this.level - dt * (calm ? 0.022 : 0.037 * mode.air), 0.03, 0.36); for (const w of this.waves) w.t += dt; this.waves = this.waves.filter((w) => waveAt(w) < WAVE.far);
    if (wet && (this.next -= dt) < 0) { this.next = 1.5 + 0.9 * this.random(); const q = this.route(m), near = this.random() < 0.7, a = near ? Math.atan2(m.x - q.x, m.z - q.z) + (this.random() - 0.5) * 2.2 : this.random() * 6.283, d = near ? 1.9 + 2 * this.random() : 3 + 7 * this.random(); this.drops.push({ x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d, t: SPLAT.see }); }
    for (const d of this.drops) { const was = d.t; d.t -= dt; if (was <= 0 || d.t > 0) continue; this.news.push('splat'); this.level = Math.min(0.36, this.level + 0.085); this.waves.push({ x: d.x, z: d.z, t: 0 }); if (this.rest <= 0 && Math.hypot(d.x - m.x, d.z - m.z) < SPLAT.wide) { this.stun = 1.1; const a = this.goal.a + Math.PI + (this.random() - 0.5) * 2; for (let i = 0; i < 9; i++) { const X = m.x + Math.sin(a) * 0.3, Z = m.z + Math.cos(a) * 0.3; if (Math.hypot(X, Z) < POND - 2) { m.x = X; m.z = Z; } } this.news.push('struck'); } } this.drops = this.drops.filter((d) => d.t > -0.5);
    if (this.rest > 0) { if ((this.rest -= dt) <= 0) { this.start(); this.news.push('setoff'); } return; }
    this.stun = Math.max(0, this.stun - dt); this.go(m, this.stun > 0 ? 0 : x, this.stun > 0 ? 0 : z, SWIM, dt); const q = this.goal;
    if (this.depth(m.x, m.z) < 0.03) { if (m.dry === 0) this.news.push('stranded'); m.dry += dt * (calm ? 0 : 1) + 1e-6; if (m.dry > HOLD) { this.left--; this.news.push(this.left > 0 ? 'cell' : 'none'); this.rest = this.left > 0 ? 1.4 : 1e9; return; } } else m.dry = Math.max(0, m.dry - dt * 2);
    if (Math.hypot(q.x - m.x, q.z - m.z) < 0.62) { this.news.push('met'); if (this.egg < EGGS.length - 1) { this.egg++; this.rest = 2.6; } else this.rest = 1e9; return; }
    // Cells of other plants follow the same trail, not as straight as the player can.
    this.wait -= dt; for (const c of this.rivals) { c.think -= dt; if (c.think < 0) { c.think = 0.4 + 0.5 * this.random(); c.off = (this.random() - 0.5) * 1.5; } const t = this.route(c), a = Math.atan2(t.x - c.x, t.z - c.z) + c.off; if (this.wait <= 0) this.go(c, Math.sin(a), Math.cos(a), SWIM * c.slow, dt); if (Math.hypot(q.x - c.x, q.z - c.z) < 0.55) { this.news.push('beaten'); this.rest = 1.8; return; } }
  }
}
