import { lerp } from '../core/noise.ts';
import { mode } from './mode.ts';
import type { TideRunner } from './tide-runner.ts';
import { brow, FEASTS, fordZ, FULL, LOWEST, out, TROUGHS, type Flat, type Ford, type Trough } from './tide-wood.ts';

/**
 * The last chapter of Petrolacosaurus, free of graphics: once a year the tide falls so low that the bed of the channel lies almost bare, and swarms rise on its bars. It goes out from bar to bar,
 * and then has to be back in the wood before the water is. The troughs fill first, and the fords of firm sand through them go under one after another. Distances are cm, times seconds.
 */
export type Phase = 'out' | 'race' | 'home' | 'over';
export type SpringWord = 'bar' | 'eaten' | 'turns' | 'shut' | 'swims' | 'taken' | 'home' | 'done';
/** How high the water stands, so many seconds after it turned. */
const RISE: [number, number][] = [[0, LOWEST], [4, -55], [9, -40], [17, -32.5], [24, -22], [31, -12], [38, -3], [48, 6], [60, 14], [75, FULL]];
export const levelAt = (t: number): number => { const i = RISE.findIndex(([q]) => q > t); if (i < 0) return FULL; if (i === 0) return LOWEST; const [a, x] = RISE[i - 1], [b, y] = RISE[i]; return lerp(x, y, (t - a) / (b - a)); };
/** When the water is this high. */
export const timeOf = (level: number): number => { const i = RISE.findIndex(([, h]) => h >= level); if (i <= 0) return i < 0 ? 999 : 0; const [a, x] = RISE[i - 1], [b, y] = RISE[i]; return lerp(a, b, (level - x) / (y - x)); };
/** Water this deep over a ford lifts a grown one off its feet. */ export const LIFT = 5.5;
/** How many insects each bar has to give. The far one has as many as anybody wants. */ export const SHARE = [0, 3, 3, 4];
export const /** How long it can keep its head up before the current takes it. */ HOLDS = 1.8;
/** The firm ground between the troughs, from the flat to the far bar: how far out its middle lies, and how long after the water turned a quick one gets there. */
const BARS = [{ u: 1150, t: 17 }, { u: 1595, t: 12 }, { u: 2130, t: 6 }, { u: 2660, t: 0 }];
const firm = (t: Trough, z: number): Ford => t.fords.reduce((a, b) => (Math.abs(a.z - z) < Math.abs(b.z - z) ? a : b)), gap = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z), put = (u: number, z: number): Flat => ({ x: u + brow(z), z });

export class SpringTide {
  phase: Phase = 'out'; /** Seconds since the water turned. */ t = 0; level = LOWEST; /** What it has caught on each bar. */ readonly got = [0, 0, 0, 0]; /** The last bank it got to, as a place in `BARS`. */ stop = 0; tries = 0; readonly news: SpringWord[] = []; private wet = 0; private settle = 0; private shut = new Set<Ford>(); private spot: Flat = put(1010, TROUGHS[0].fords[1].z); /** Below 1 on a calm shore. */ pace = 1; private clock = 0;
  get rising(): boolean { return this.phase !== 'out'; } get caught(): number { return Math.min(this.need, this.got.reduce((n, g, i) => n + (i === 3 ? g : Math.min(g, SHARE[i])), 0)); } get need(): number { return SHARE.reduce((a, b) => a + b); }
  private wood = 0; /** Whoever still follows gives up now. */ get shaken(): boolean { return this.wood > 7; }
  get progress(): number { return this.phase === 'over' ? 1 : this.rising ? 0.5 + (3 - this.stop) * 0.13 : (0.48 * this.caught) / this.need; }
  open(f: Ford): boolean { return this.level < f.sill + LIFT; }
  /** Which bar a place belongs to, or -1 in a trough. */
  bar(p: Flat): number { const u = out(p.x, p.z); if (u < TROUGHS[0].from - 15) return 0; for (const i of [1, 2]) if (u > TROUGHS[i - 1].to + 10 && u < TROUGHS[i].from - 15) return i; return u > TROUGHS[2].to + 15 ? 3 : -1; }
  /** Whether there is still something to do on this bar before going farther out. */
  hungry(bar: number): boolean { return !this.rising && bar > 0 && (this.got[bar] < SHARE[bar] || bar === 3); }
  ate(feast: number): void { const b = FEASTS[feast]?.bar; if (b === undefined || this.rising) return; this.got[b]++; if (b < 3 && this.got[b] === SHARE[b]) this.news.push('eaten'); }

  /** Starts it somewhere in the middle. */
  skip(bar: number, t?: number): void { this.stop = bar; this.spot = put(BARS[bar].u, bar ? [0, -120, 200, 60][bar] : TROUGHS[0].fords[1].z); if (t === undefined) { for (let i = 1; i < bar; i++) this.got[i] = SHARE[i]; return; } this.got.splice(0, 4, ...SHARE); this.phase = bar ? 'race' : 'home'; this.from = t; }
  private from = NaN;
  begin(R: TideRunner): void {
    const m = R.me; Object.assign(m, { x: this.spot.x, z: this.spot.z, speed: 0, breath: 1, puffed: false, sunk: 0, stuck: false, snap: 0, rest: 0, still: 0, afloat: false, swept: 0, settle: 0, up: 0 }); this.wet = this.settle = 0;
    /* each new try gives it a little longer */ if (this.rising) { this.t = Number.isNaN(this.from) ? Math.max(-4, BARS[this.stop].t - 1 - 1.5 * this.tries) : this.from; this.from = NaN; this.level = levelAt(this.t); this.shut.clear(); for (const q of TROUGHS) for (const f of q.fords) if (!this.open(f)) this.shut.add(f); } const w = this.goal(m); if (w) m.yaw = Math.atan2(w.x - m.x, w.z - m.z);
    // Others of its kind go out too.
    R.kin.slice(0, 4).forEach((k, i) => Object.assign(k, { x: m.x - 20 - 14 * i, z: m.z + [-44, 38, -80, 84][i], yaw: m.yaw, gone: 0, fear: 0, sunk: 0, speed: 0, rest: 0 }));
    for (const h of R.beasts) { const big = h.kind === 'ophiacodon'; Object.assign(h, { prey: null, who: null, mood: 'roam', sunk: 0, off: big ? 1 : 999 }); if (big) Object.assign(h, put(30, m.z + 330), { goal: put(40, m.z + 120) }); }
  }
  /** Back as it was before. */
  end(R: TideRunner): void { for (const h of R.beasts) if (h.off > 100) h.off = 12; }

  /** The next stretch of the way, out or home: a ford that will still be open when somebody gets there, or its far end. Null on the last bank. */
  way(p: Flat, fast = 235): (Flat & { ford?: Ford }) | null {
    const u = out(p.x, p.z); if (this.phase === 'over') return null;
    if (!this.rising) { for (const t of TROUGHS) { if (u > t.to + 22) continue; if (u > t.from - 25) { const f = firm(t, p.z), v = Math.min(t.to + 70, u + 120); return { ...put(v, fordZ(f, v)), ford: f }; } const f = firm(t, p.z); return { ...put(t.from - 10, fordZ(f, t.from)), ford: f }; } return null; }
    for (let i = TROUGHS.length - 1; i >= 0; i--) {
      const t = TROUGHS[i]; if (u < t.from - 18) continue; if (u < t.to + 25) { const f = firm(t, p.z), v = Math.max(t.from - 60, u - 120); if (Math.abs(fordZ(f, u) - p.z) < 70 || u < t.to - 20) return { ...put(v, fordZ(f, v)), ford: f }; }
      const when = (f: Ford) => this.t + (Math.abs(f.z - p.z) * 0.9 + u - t.from) / fast, fits = t.fords.filter((f) => when(f) < timeOf(f.sill + LIFT)), from = fits.length ? fits : [t.fords.reduce((a, b) => (a.sill > b.sill ? a : b))], next = (z: number): number => (i ? Math.min(...TROUGHS[i - 1].fords.map((f) => Math.abs(f.z - z))) : 0), cost = (f: Ford) => Math.abs(f.z - p.z) + next(f.z), f = from.reduce((a, b) => (cost(a) < cost(b) ? a : b)); return { ...put(t.to + 10, fordZ(f, t.to)), ford: f };
    }
    return null;
  }
  /** The nearest swarm on this bar. */
  swarm(p: Flat, bar: number): Flat { return FEASTS.filter((f) => f.bar === bar).reduce((a, b) => (gap(a, p) < gap(b, p) ? a : b)); }
  /** Where the player should go now, on the bed of the channel. */
  goal(p: Flat): (Flat & { label: string }) | null { const b = this.bar(p); if (b > 0 && this.hungry(b)) return { ...this.swarm(p, b), label: 'Swarm' }; const w = this.way(p); if (!w && this.phase === 'home') return { ...put(-140, Math.max(-950, Math.min(950, p.z))), label: 'The wood' }; return w && { x: w.x, z: w.z, label: this.rising ? 'Ford that is still open' : 'Ford of firm sand' }; }
  /** Where a companion runs: to the bar where the player is, and home a little faster. */
  lead(k: Flat, i: number): Flat { const b = this.bar(k); if (!this.rising && b >= 0 && b >= this.stop) { if (b === 0) return put(1120, this.spot.z + i * 30); const f = FEASTS.filter((q) => q.bar === b)[i % 2], a = this.clock * 0.9 + i * 2; return { x: f.x + 50 * Math.sin(a), z: f.z + 50 * Math.cos(a) }; } return this.way(k, 300) ?? put(-120, k.z); }

  update(dt: number, R: TideRunner): void {
    this.clock += dt; const m = R.me, on = this.bar(m);
    if (!this.rising) { if (on > this.stop) { this.stop = on; this.tries = 0; this.spot = { x: m.x, z: m.z }; this.news.push('bar'); } if (this.caught >= this.need) { this.phase = 'race'; this.t = 0; this.stop = 3; this.tries = 0; this.spot = { x: m.x, z: m.z }; this.news.push('turns'); } }
    else { this.t += dt * this.pace * (mode.warn > 1 ? 0.88 : mode.warn < 1 ? 1.08 : 1); this.level = levelAt(this.t); for (const q of TROUGHS) for (const f of q.fords) if (!this.open(f) && !this.shut.has(f)) { this.shut.add(f); this.news.push('shut'); } if (this.phase === 'race' && on >= 0 && on < this.stop) { this.stop = on; this.tries = 0; this.spot = { x: m.x, z: m.z }; if (!on) { this.phase = 'home'; this.news.push('home'); } } }
    const was = this.wet; this.wet = m.afloat && this.phase !== 'over' ? this.wet + dt : Math.max(0, this.wet - 2 * dt); if (was === 0 && this.wet > 0) this.news.push('swims'); if (this.wet > (this.rising ? HOLDS : 2.6)) { this.tries++; this.wet = -99; this.news.push('taken'); }
    // Under a trunk it is safe at once. In the open wood it has to be rid of the hunter for a moment.
    if (this.phase === 'home' && out(m.x, m.z) < -30) this.wood += dt; // the tall hunter keeps to the bank, and turns back from the wood before long
    if (this.phase === 'home' && !R.danger.who && ((R.safe && m.speed < R.L * 0.6) || out(m.x, m.z) < -30)) { this.settle += dt * (R.safe ? 2.5 : 1); if (this.settle > 2.5) { this.phase = 'over'; this.news.push('done'); } } else this.settle = Math.max(0, this.settle - dt * (R.danger.who ? 9 : 1));
  }
}
