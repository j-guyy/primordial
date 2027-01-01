import { clamp, rng, smooth } from '../core/noise.ts';
import { DENS, FERNS, height, keepOut, LOGS, onPath, type Den, type Flat } from './coal-forest.ts';
import type { HollowTrees } from './hollow-trees.ts';
import { mode } from './mode.ts';

/**
 * The last chapter of Hylonomus: a fire in the dry season, free of graphics. Wind drives it from the scrub towards the wet forest, along falling z. It creeps while the wind rests. Then a gust
 * throws its heat far ahead, and only who lies flat on damp, bare ground gets through that. At the end stand three hollow trunks: two smoulder, and one has a floor deep enough to lie under the heat.
 * Distances are cm, times seconds.
 */
export interface Damp extends Flat { r: number; row: number }
/** A fire that a spark has started ahead of the front: it glows first, and then burns for a while. */
export interface Spark extends Flat { age: number; r: number }
export type Phase = 'lull' | 'warn' | 'gust' | 'trunks' | 'storm' | 'over';
export type FireWord = 'wind' | 'gust' | 'cool' | 'burnt' | 'dead' | 'ember' | 'trunks' | 'smoulders' | 'deep' | 'passes' | 'done';
export const START = { x: 10, z: 905 }, /** How long a spark glows before it flares up, and how long it burns. */ GLOW = 1.2, BURN = 9, /** How wide it gets. */ WIDE = 16;
export const ROWS = [735, 570, 405, 245];
const LULL = 4, WARN = 1.8, GUST = 3, /** How fast the front creeps, and how fast it runs in a gust. */ CREEP = 19, RUN = 30, /** How far ahead of the front a life starts. */ LEAD = 200, /** How long the trunks may be looked at before the whole forest burns. */ LOOK = 19;
const gap = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z);
/** The line of the fire is never straight. */
export const wobble = (x: number): number => 17 * Math.sin(x / 47) + 11 * Math.sin(x / 19 + 2);
/** It runs ahead on both sides, so that whoever flees sees it there too. Where the hollow trunks stand, the way between its arms gets wide. */
export const ARMS = { mid: 20, steep: 3, most: 600, half: (z: number): number => 185 + 400 * (1 - smooth(230, 420, z)) };
export const arm = (x: number, z: number): number => Math.min(ARMS.most, ARMS.steep * Math.max(0, Math.abs(x - ARMS.mid) - ARMS.half(z)));
/** The hollow trunks it can get to at the end. */
export const TRUNKS = [DENS[0], DENS[1], DENS[3]];

export class FireRun {
  /** Where the front is, along z. Everything beyond it has burnt. */ front = START.z + LEAD; phase: Phase = 'lull'; /** Seconds left of it. */ timer = LULL + 1; /** How hard the wind blows, 0 to 1. */ wind = 0; /** How much heat it has taken in: at 1 it is burnt. */ heat = 0; readonly damp: Damp[] = []; sparks: Spark[] = []; readonly news: FireWord[] = []; /** The one trunk that does not smoulder. */ readonly deep: Den; /** How many rows of damp ground it has got to. */ row = 0; /** How often it was burnt. */ burns = 0; clock = 0; /** 1 as long as it burns; once all is over, the smoke thins out. */ haze = 1; private r: () => number; private was: Den | null = null; private sought = 0; /** New tries at the trunks: each gives more time, and the arrow sooner. */ private tries = 0;
  constructor(seed = 7) {
    this.r = rng(seed); this.deep = TRUNKS[Math.floor(this.r() * TRUNKS.length)]; ROWS.forEach((z, row) => { for (const s of [-1, 1]) this.damp.push(this.hollow(s * (82 + this.r() * 34) + (row % 2 ? 34 : -22), z + s * (row % 2 ? 17 : -17), row)); });
  }
  /** Bare ground close to a place, with nothing standing in it. */
  private hollow(x0: number, z0: number, row: number): Damp { const r = 15; for (let i = 0; i < 300; i++) { const q = 3.2 * Math.sqrt(i) * 2.2, a = i * 2.4, p = { x: x0 + Math.sin(a) * q, z: z0 + Math.cos(a) * q }; if (height(p.x, p.z) < 2 || DENS.some((d) => gap(d, p) < d.r + 34) || FERNS.some((f) => gap(f, p) < f.r + 14) || LOGS.some((l) => gap(l, p) < 30) || keepOut({ ...p }, r + 24, false)) continue; return { ...p, r, row }; } return { x: x0, z: z0, r, row }; }
  line(x: number, z: number): number { return this.front + wobble(x) - arm(x, z); }
  /** Where along z the flames stand at this place across. */
  edge(x: number): number { let z = this.front; for (let i = 0; i < 4; i++) z = (z + this.line(x, z)) / 2; return z; }
  /** Damp, bare ground, or a pool. */
  wet(p: Flat): boolean { return height(p.x, p.z) < 0.8 || this.damp.some((d) => gap(d, p) < d.r); }
  get windy(): boolean { return this.phase === 'gust' || this.phase === 'storm'; }
  get last(): boolean { return this.phase === 'trunks' || this.phase === 'storm' || this.phase === 'over'; }
  get progress(): number { return this.last ? (this.phase === 'trunks' ? 0.8 : this.phase === 'storm' ? 0.93 : 1) : (0.78 * this.row) / ROWS.length; }
  /** Puts it where its life, or a new try, begins: at the last row of damp ground it had got to. */
  begin(R: HollowTrees): void {
    const m = R.me, from = this.row ? this.damp.filter((d) => d.row === this.row - 1).reduce((a, b) => (gap(a, m) < gap(b, m) ? a : b)) : START; Object.assign(m, { x: from.x, z: from.z, yaw: Math.PI, speed: 0, breath: 1, puffed: false, leap: 0, rest: 0, air: 0, sprayed: 0, still: 0 }); m.y = R.stand(m.x, m.z); this.front = m.z + LEAD; this.phase = 'lull'; this.timer = LULL + 1.5; if (this.row >= ROWS.length) this.tries++; this.heat = this.wind = 0; this.sparks = []; this.was = null; this.sought = 0;
    // The others run from it too, each for itself.
    const r = this.r; for (const o of [...R.hunters.filter((h) => !h.home), ...R.kin]) { const p = { x: m.x + (r() < 0.5 ? -1 : 1) * (50 + r() * 190), z: m.z + 70 - r() * 260 }; keepOut(p, 5, false); Object.assign(o, p, { yaw: Math.PI }); }
  }
  /** Where to go now. At the trunks the player has to look for a while first: the arrow helps only who takes long. */
  goal(m: Flat): (Flat & { label: string }) | null {
    if (this.phase === 'over') return null; if (this.last) return this.sought > (this.tries ? 1.5 : 7) || this.phase === 'storm' ? { x: this.deep.x, z: this.deep.z, label: 'Trunk without smoke' } : null; const soon = this.phase !== 'lull', at = this.damp.find((d) => gap(d, m) < d.r); if (at && soon) return null;
    const own = this.damp.filter((d) => this.line(d.x, d.z) - d.z > 45 && d !== at && (soon || (d.row >= this.row && d.row < this.row + 1))), score = (d: Damp) => gap(d, m) + (soon ? 0 : this.sparks.some((s) => this.across(m, d, s)) ? 120 : 0); const best = own.length ? own.reduce((a, b) => (score(a) < score(b) ? a : b)) : null; return best ? { x: best.x, z: best.z, label: 'Damp ground' } : { x: 30, z: 130, label: 'Wet forest' };
  }
  /** Whether a fire burns in the straight way there. */
  private across(a: Flat, b: Flat, s: Spark): boolean { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = clamp(((s.x - a.x) * dx + (s.z - a.z) * dz) / L); return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) < WIDE + 5; }
  /** `flat`: it lies still, pressed to the ground. */
  update(dt: number, R: HollowTrees, flat: boolean, life: { alive: boolean; grace: number; wound: number; die(): void }): void {
    this.clock += dt; if (this.phase === 'over') { this.wind *= Math.exp(-0.5 * dt); this.haze = Math.max(0.25, this.haze - dt * 0.07); this.front = Math.max(-1600, this.front - 110 * dt); this.sparks = []; return; } const m = R.me, den = R.den, home = den === this.deep, before = this.phase; this.timer -= dt; this.wind += ((this.windy ? 1 : this.phase === 'warn' ? 0.55 : 0.12) - this.wind) * (1 - Math.exp(-3 * dt));
    // Smoke takes its breath away twice as fast as usual.
    if (m.speed > R.L * 3.6) m.breath = Math.max(0, m.breath - dt / 2.8);
    // It never falls so far behind that the player loses sight of it.
    const v = this.phase === 'storm' ? 150 : this.phase === 'gust' ? RUN : CREEP; this.front -= v * dt; if (!this.last && this.front > m.z + 330) this.front = m.z + 330; /* there is time to look at the trunks */ if (this.phase === 'trunks') this.front = Math.max(this.front, 290);
    while (this.row < ROWS.length && m.z < ROWS[this.row] + 42) this.row++;
    if (this.phase === 'lull' && this.timer <= 0) { this.phase = 'warn'; this.timer = WARN * mode.warn; this.news.push('wind'); } else if (this.phase === 'warn' && this.timer <= 0) { this.phase = 'gust'; this.timer = GUST; this.news.push('gust'); }
    else if (this.phase === 'gust' && this.timer <= 0) { if (life.alive) this.news.push('cool'); if (this.row >= ROWS.length && m.z < ROWS[3] + 42) { this.phase = 'trunks'; this.timer = LOOK * mode.warn + 7 * Math.min(3, this.tries); this.news.push('trunks'); this.sought = 0; this.front = Math.max(this.front, m.z + 170); } else { this.phase = 'lull'; this.timer = LULL; } this.throw(m); }
    else if (this.phase === 'trunks') { this.sought += dt; this.guide(dt, m); /* whoever is about to get in still makes it */ if (this.timer <= 0 && this.timer > -9 && !home && onPath(this.deep, m.x, m.z, 18)) return this.felt(dt, R, flat, life); if (this.timer <= 0 || (home && flat && gap(m, den!) < den!.inner * 0.7 && this.sought > 1)) { this.phase = 'storm'; this.timer = 6.5; this.news.push('passes'); } } else if (this.phase === 'storm' && this.timer <= 0 && this.front < this.deep.z - 260) { if (life.alive && home && flat) { this.phase = 'over'; this.heat = 0; this.news.push('done'); } }
    if (before === 'trunks' && den && den !== this.was) this.news.push(home ? 'deep' : 'smoulders'); this.was = den;
    this.felt(dt, R, flat, life);
  }
  /** Right before the doorway it finds the middle of it. */
  private guide(dt: number, m: HollowTrees['me']): void { const d = this.deep, dx = m.x - d.x, dz = m.z - d.z, s = Math.sin(d.way), c = Math.cos(d.way), ahead = dx * s + dz * c, side = dx * c - dz * s; if (ahead < d.inner * 0.6 || ahead > d.r + 30 || Math.abs(side) > 20 || Math.cos(m.yaw - d.way) > -0.4) return; const k = Math.min(Math.abs(side), m.speed * 0.4 * dt) * Math.sign(side); m.x -= c * k; m.z += s * k; }
  private felt(dt: number, R: HollowTrees, flat: boolean, life: Parameters<FireRun['update']>[3]): void {
    const m = R.me, den = R.den, home = den === this.deep;
    for (const s of this.sparks) { if (s.age < GLOW && s.age + dt >= GLOW) this.news.push('ember'); s.age += dt; s.r = s.age < GLOW ? 3 : Math.min(WIDE, 4 + (s.age - GLOW) * 22) * clamp((GLOW + BURN - s.age) / 1.5); } this.sparks = this.sparks.filter((s) => s.age < GLOW + BURN && this.line(s.x, s.z) > s.z); if (!life.alive) return;
    const low = this.wet(m) || (!!den && !TRUNKS.includes(den)), touched = !home && this.line(m.x, m.z) < m.z + 6, near = this.sparks.some((s) => s.age > GLOW && gap(s, m) < s.r + 1.5);
    const hot = touched ? 9 : near ? 2.4 : den && TRUNKS.includes(den) ? (home ? (this.phase === 'storm' && !flat ? 0.1 : -1) : 0.5) : this.windy ? (low && flat ? -0.6 : low ? 0.62 : flat ? 0.75 : 1.15) : -0.7; this.heat = clamp(this.heat + hot * dt, 0, home ? 0.95 : 1);
    if (this.heat >= 1 && life.grace <= 0) { this.heat = 0.25; this.burns++; if (life.wound > 0.35) { life.die(); this.news.push('dead'); } else { life.wound = 1; life.grace = 4; this.news.push('burnt'); if (touched && this.phase !== 'storm') this.front = m.z + 95; } }
  }
  /** Each gust drops sparks ahead: most of them near the ways the player may take next. */
  private throw(m: Flat): void {
    const r = this.r, next = this.last ? TRUNKS : this.damp.filter((d) => d.row === this.row), n = this.last ? 4 : 3 + Math.min(3, this.row); for (let i = 0; i < n && next.length; i++) for (let k = 0; k < 30; k++) { const to = next[i % next.length], t = 0.3 + 0.5 * r(), p = { x: m.x + (to.x - m.x) * t + (r() - 0.5) * 64, z: m.z + (to.z - m.z) * t + (r() - 0.5) * 50 }; if (gap(p, m) < 48 || this.damp.some((d) => gap(d, p) < d.r + WIDE + 8) || DENS.some((d) => gap(d, p) < d.r + 30) || this.sparks.some((s) => gap(s, p) < 44) || height(p.x, p.z) < 1.5 || keepOut({ ...p }, 8, false)) continue; this.sparks.push({ ...p, age: -0.35 * i, r: 3 }); break; }
  }
  /** Keeps the others running ahead of the fire. Those it has reached are gone from the picture. */
  drive(R: HollowTrees): void {
    for (const h of R.hunters) { if (h.home) continue; h.prey = null; h.mood = 'roam'; h.off = 5; if (this.line(h.x, h.z) < h.z + 12) { h.z = -700; h.x *= 0.7; } if (h.z > -500) { h.goal = { x: h.x * 0.94, z: h.z - 220 }; h.speed = h.kind === 'scorpion' ? 34 : 88; } } for (const k of R.kin) { k.rest = k.fear = 0; k.den = null; if (this.line(k.x, k.z) < k.z + 12) { k.z = -700; k.x *= 0.7; } if (k.z > -500) { k.goal = { x: k.x * 0.94, z: k.z - 220 }; k.speed = 100 + 20 * Math.sin(this.clock + k.length); } }
    if (this.phase !== 'over') for (const b of R.insects) if (b.gone <= 0 && b.fly <= 0 && this.line(b.x, b.z) < b.z + 120) { if (this.line(b.x, b.z) < b.z) b.gone = 30; else b.alarm = 2; } for (const q of R.millipedes) if (this.line(q.x, q.z) < q.z) q.gone = 30;
  }
}
