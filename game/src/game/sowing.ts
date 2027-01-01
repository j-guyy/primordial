import { clamp, damp as ease, noise2, smooth, wrapAngle } from '../core/noise.ts';
import { EGGS, meadow } from './film.ts';
import { damp, FLAT, ground, height, salty, sunny } from './mudflat.ts';

/**
 * The last day of the life at Zapla, without any graphics: three spore cases stand up into the wind. Let go in a gust, and a cloud of spores sails over the flat; what is let fall over a damp crack turns it green.
 * At dusk the wind drops. That the cases stood on stalks and burst in the wind is our guess. Lengths are mm.
 */
export const GOAL = 12, HANDFULS = 6, CASES = 3; /** How high a case stands. */ export const STALK = 2.6; /** How far apart new places have to be. */ export const SPACE = 19; /** Seconds in which the green spreads on over the whole flat. */ export const SPREADS = 12; /** Seconds from the hand to the ground. */ export const FALLS = 1.1;
/** Seconds of play for a whole day here, and when its first light is. */ const LONG = 150, MORNING = 0.1, DUSK = 0.8;
export interface Site { x: number; z: number; t: number; grown: number; way: number; /** Brown again. */ lost: boolean }
export interface Handful { x: number; y: number; z: number; to: [number, number, number]; t: number; good: boolean }
export const cases = (): { x: number; y: number; z: number }[] => { const m = meadow(); return EGGS.map((e) => ({ x: m.x + e.x * 0.45, y: ground(m.x + e.x * 0.45, m.z + e.z * 0.45) + 0.55, z: m.z + e.z * 0.45 })); };
export class Sowing {
  phase: 'case' | 'cloud' | 'green' | 'over' = 'case'; clock = 0; days = MORNING; which = 0; readonly at = cases(); open: number[] = [0, 0, 0]; /** 0 to 1. */ wind = 0; way = 0; sites: Site[] = []; falls: Handful[] = []; round = 0; readonly news: string[];
  readonly me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, left: 0, speed: 0 }; rest = 0; /** The flat is green already, and the wind is only for fun. */ done = false; /** In the last pictures the cloud goes where the wind takes it: 0 to 1, or below 0. */ adrift = -1; private cool = 0; private random: () => number; private beat = 0; private full = false; private warm = 0; private look = 0;
  constructor(news: string[], random: () => number) { this.news = news; this.random = random; this.place(); this.turnWind(); }
  get count(): number { return this.sites.filter((s) => !s.lost).length; } get dusk(): number { return clamp((this.days - MORNING) / (DUSK - MORNING)); }
  /** The case that stands ready. */ get case(): { x: number; y: number; z: number } { return this.at[this.which]; }
  private place(): void { const c = this.case, m = this.me; Object.assign(m, { x: c.x, y: c.y + STALK, z: c.z, vx: 0, vy: 0, vz: 0, left: 0, speed: 0 }); this.beat = this.random() * 2; }
  /** The wind turns a little for each case, so that no two clouds go the same way. */ private turnWind(): void { this.way = (this.round * 1.1 + this.which * 2.1 + 0.6 * this.random()) % 6.283; this.me.yaw = this.way; }
  /** Whether spores would grow there. */
  suits(x: number, z: number): boolean { return Math.hypot(x, z) < FLAT - 8 && damp(ground(x, z)) > 0.35 && salty(x, z) < 0.1 && !this.sites.some((s) => !s.lost && Math.hypot(s.x - x, s.z - z) < SPACE); }
  /** Where a handful would come down if it were let go now. */ aim(): { x: number; z: number } { const m = this.me; return { x: m.x + m.vx * FALLS * 0.55, z: m.z + m.vz * FALLS * 0.55 }; }
  /** The same, or the nearest place within a few millimetres that suits: a handful is wide. */
  private near(): { x: number; z: number; good: boolean } { const a = this.aim(); if (this.suits(a.x, a.z)) return { ...a, good: true }; for (const d of [2, 4]) for (let i = 0; i < 8; i++) { const x = a.x + Math.sin(i * 0.785) * d, z = a.z + Math.cos(i * 0.785) * d; if (this.suits(x, z)) return { x, z, good: true }; } return { ...a, good: false }; }
  /** How far the green has spread by itself, 0 to 1, once enough places are sown. */ get spreading(): number { return this.done || this.phase === 'over' ? 1 : this.phase === 'green' ? clamp(1 - this.rest / SPREADS) : 0; }
  get golden(): boolean { return this.phase === 'cloud' && this.me.left > 0 && this.near().good; }

  update(dt: number, o: { x: number; z: number; burst: boolean }, calm = false): void {
    this.clock += dt; if (this.phase === 'over') return; const m = this.me; if (this.phase !== 'green') this.days += (dt / LONG) * (calm ? 0.6 : 1); const late = smooth(1, 0.86, this.dusk); this.cool = Math.max(0, this.cool - dt); for (let i = 0; i < CASES; i++) if (this.open[i] > 0) this.open[i] = Math.min(1, this.open[i] + dt * 2.2);
    for (const s of this.sites) s.t += dt; for (const f of this.falls) { f.t += dt / FALLS; if (f.t < 1) continue; if (f.good && this.suits(f.to[0], f.to[2])) { this.sites.push({ x: f.to[0], z: f.to[2], t: 0, grown: 0, way: this.random() * 6.283, lost: false }); this.news.push('took'); } else this.news.push(salty(f.to[0], f.to[2]) > 0.1 ? 'waste:salt' : damp(ground(f.to[0], f.to[2])) > 0.35 ? 'waste:near' : 'waste:dry'); } this.falls = this.falls.filter((f) => f.t < 1);
    if (this.count >= GOAL && !this.done && this.phase !== 'green') { this.phase = 'green'; this.rest = SPREADS; m.left = 0; this.news.push('green'); } if (this.phase === 'green') { this.wind = ease(this.wind, 0.3, 1, dt); { const on = this.sites.filter((s) => !s.lost), e = 1 - Math.exp(-0.7 * dt), to = (k: 'x' | 'z') => on.reduce((a, s) => a + s[k], 0) / on.length; m.x += (to('x') - m.x) * e; m.z += (to('z') - m.z) * e; m.y += (8 - m.y) * e; } if ((this.rest -= dt) <= 0) { this.phase = 'over'; this.news.push('done'); } return; }
    this.beat += dt; const beat = Math.sin((this.beat / 5.2) * 6.283), gust = (0.5 + 0.5 * beat) ** 1.5 * (0.85 + 0.3 * noise2(this.clock * 0.7, 3, 4)); this.wind = ease(this.wind, clamp(0.08 + 0.95 * gust) * late * (this.round || this.which || this.phase !== 'case' ? 1 : smooth(3, 5.5, this.clock)), 5, dt); // A lull at first, so that there is time to read what to do.
    if (this.dusk >= 1 && (this.phase === 'case' || m.left <= 0)) { this.evening(); return; }
    if (this.phase === 'case') {
      if (this.rest > 0) { if ((this.rest -= dt) <= 0) { this.place(); this.news.push('next'); } return; } if (this.wind > 0.72 && !this.full) { this.full = true; this.news.push('puff'); } if (this.wind < 0.5) this.full = false;
      if (o.burst) { const k = this.wind; this.open[this.which] = 0.01; this.phase = 'cloud'; m.left = HANDFULS; const v = 10 + 24 * k; m.vx = Math.sin(this.way) * v; m.vz = Math.cos(this.way) * v; m.vy = 16 + 52 * k; this.cool = 0.5; this.news.push(k > 0.66 ? 'burst:high' : k > 0.36 ? 'burst:fair' : 'burst:low'); } return;
    }
    this.drift(dt, o, late);
    if (o.burst && this.cool <= 0 && m.left > 0) { const q = this.near(); this.cool = q.good ? 0.55 : 1; m.left--; this.falls.push({ x: m.x, y: m.y, z: m.z, to: [q.x, height(q.x, q.z), q.z], t: 0, good: q.good }); this.news.push('let'); }
    const low = m.y < ground(m.x, m.z) + 2.5, done = m.left <= 0 && !this.falls.length; if (low && m.left > 0) { m.left = 0; this.news.push('settled'); } if (done || low) { if (this.falls.length) return; if (this.which < CASES - 1) { this.which++; this.phase = 'case'; this.rest = 1.3; this.turnWind(); } else this.evening(); }
  }
  /** The cloud sails with the wind. Over sunlit mud warm air carries it, and in the cold evening it sinks. */
  private drift(dt: number, o: { x: number; z: number }, late: number): void {
    const m = this.me; if ((this.look -= dt) < 0) { this.look = 0.25; this.warm = sunny(m.x, m.z, 3, this.sunWay) * (1 - damp(ground(m.x, m.z))); } const w = (6 + 13 * this.wind) * late; m.vx = ease(m.vx, o.x * 22 + Math.sin(this.way) * w, 2, dt); m.vz = ease(m.vz, o.z * 22 + Math.cos(this.way) * w, 2, dt); m.vy = ease(m.vy, -2.6 - 4 * (1 - late) + 2 * this.warm * smooth(70, 30, m.y), 1.5, dt); m.x += m.vx * dt; m.z += m.vz * dt; m.y += m.vy * dt; const d = Math.hypot(m.x, m.z), far = FLAT - 14; if (d > far) { m.x *= far / d; m.z *= far / d; } m.speed = Math.hypot(m.vx, m.vz); if (m.speed > 1) m.yaw += clamp(wrapAngle(Math.atan2(m.vx, m.vz) - m.yaw), -4 * dt, 4 * dt);
  }
  /** One more day on the wind, once the flat is green. */ again(): void { this.done = true; this.adrift = -1; this.evening(); this.news.pop(); }
  /** The last spores of all: a case opens in the evening wind, and its cloud drifts out over the bay. */
  drifts(part: number, dt: number): void {
    const m = this.me; if (this.adrift < 0) { this.which = 0; this.open = [0, 0, 0]; this.phase = 'over'; this.falls = []; this.place(); this.beat = 0; } this.adrift = part; this.clock += dt; this.days = 0.72; this.wind = 0.25 + 0.6 * smooth(0.25, 0.4, part); if (part < 0.42) return; if (m.left <= 0) { m.left = HANDFULS; this.news.push('split'); } this.open[0] = Math.min(1, this.open[0] + dt * 2.2); const c = this.case, t = (part - 0.42) / 0.58; m.vx = Math.sin(this.way) * 12; m.vz = Math.cos(this.way) * 12; m.x = c.x + Math.sin(this.way) * 46 * t ** 1.5; m.z = c.z + Math.cos(this.way) * 46 * t ** 1.5; m.y = c.y + STALK + 16 * t ** 1.2;
  }
  sunWay: [number, number, number] = [0, 1, 0];
  /** Night comes before enough of it was green: part of what has sprouted dries up, and three more cases ripen for the next day. */
  private evening(): void { this.round++; this.days = MORNING; this.which = 0; this.open = [0, 0, 0]; this.phase = 'case'; this.rest = 1.6; this.me.left = 0; this.falls = []; const alive = this.sites.filter((s) => !s.lost); let n = this.done ? 0 : Math.ceil(alive.length * 0.78); for (const s of alive) if (n-- > 0) s.lost = true; this.turnWind(); this.news.push('evening'); }
  /** The nearest damp mud that is still bare, for the arrow. */
  spot(): { x: number; z: number } | null { const m = this.me, a = this.aim(); let best: { x: number; z: number } | null = null, v = 1e9; for (let d = 0; d < 90; d += 6) for (let i = 0, n = Math.max(1, Math.round(d * 0.6)); i < n; i++) { const t = (i / n) * 6.283 + d, x = a.x + Math.sin(t) * d, z = a.z + Math.cos(t) * d; if (!this.suits(x, z) || damp(ground(x, z)) < 0.8) continue; const k = d + 14 * Math.abs(wrapAngle(t - m.yaw)); if (k < v) { v = k; best = { x, z }; } } return best; }
}
