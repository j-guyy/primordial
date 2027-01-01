import { clamp, damp, fbm, lerp, noise2, rng } from '../core/noise.ts';
import type { Stem, V3 } from '../world/footing.ts';
import { mode } from './mode.ts';

/**
 * The rising spring, the last chapter of Palaeocharinus, with nothing drawn. One unit is a millimetre. Warm water floods the thicket for good, and the only
 * dry place left is the great fallen trunk. Dead stems come afloat between here and there: pale ones ride high and bear a spider's cousin for some seconds,
 * dark ones lie low and go under at once. The straight way across is all dark ones. The spring comes in surges, and then only a living stem is high enough. That hot water flooded these plants is known, this crossing is ours.
 */
export type Part = 'go' | 'warn' | 'cross' | 'safe' | 'done';
export interface Raft { x: number; z: number; yaw: number; long: number; r: number; /** Full of water: it lies low and does not bear anybody. */ low: boolean; /** 0 afloat to 1 gone under. */ sag: number; seed: number; /** On the long way round, by its number from the start, and the stretch it is on. */ step: number; leg: number }
export interface Trunk { a: V3; b: V3; r: number }
/** Seconds from one surge to the next, its warning, how long it stands and how high. */ export const SURGE = { every: 5.5, warn: 5, stand: 3, high: 7 };
const AFLOAT = 1.1, BEARS = 3.4, SOAKED = 0.22, /** Living stems between the first one and the trunk. */ RESTS = 4;

export class Rising {
  part: Part = 'go'; t = 0; level: number; readonly rafts: Raft[] = []; readonly news: string[] = []; readonly start: { x: number; z: number; stem: number }; /** Where one can step onto the trunk. */ readonly goal: { x: number; z: number }; /** The last pale straw it stood on, to start from again. */ last: Raft | null = null; /** Living stems on the way, to hold on to when the water surges. */ readonly rests: number[]; private best = 0; private calm = 0; /** A surge: seconds since its warning, or below 0 while there is none. */ surge = -1; surges = 0; private swell = 0; private readonly from: number; private readonly to: number; private readonly trunk: Trunk; private readonly way: number; private readonly stems: readonly Stem[]; /** The water without a surge. */ private still: number;
  constructor(base: (x: number, z: number) => number, stems: readonly Stem[], strong: number[], trunk: Trunk, free: (x: number, y: number, z: number, wide: number) => boolean, seed = 3) {
    this.trunk = trunk; const near = (x: number, z: number) => { const { a, b } = trunk, ux = b[0] - a[0], uz = b[2] - a[2], k = clamp(((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz), 0.12, 0.88), cx = a[0] + ux * k, cz = a[2] + uz * k, l = Math.hypot(ux, uz), side = Math.sign((x - cx) * uz - (z - cz) * ux) || 1; return { d: Math.hypot(x - cx, z - cz), x: cx + (uz / l) * side * (trunk.r - 12), z: cz - (ux / l) * side * (trunk.r - 12) }; };
    // A tall stem to feel the spring from, a good way off the trunk. It is the same one in every life, so that the crossing which has been tried out is the one that is played.
    const high = trunk.a[1] + trunk.r * 0.3, foot = (i: number) => where(stems[i], high), tall = (i: number) => stems[i].points[stems[i].points.length - 1][1] - stems[i].points[0][1], gap = (p: V3, q: { x: number; z: number }) => Math.hypot(p[0] - q.x, p[2] - q.z); let best = -1, score = -1e9, chain: number[] = [];
    // Only stems that stand straight and rise above the highest surge will do.
    const top = trunk.a[1] + trunk.r * 0.5, sound = strong.filter((i) => { const a = where(stems[i], top - 24), b = where(stems[i], top + SURGE.high), P = stems[i].points; return P[P.length - 1][1] > top + SURGE.high + 12 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 6; });
    // From there the way leads over living stems, never straight, each a few straws from the next.
    const lead = (i: number, rests: number): { v: number; way: number[] } => { const s = foot(i), g = near(s[0], s[2]), dx = g.x - s[0], dz = g.z - s[2], D = Math.hypot(dx, dz) || 1, off = (q: V3) => ((q[0] - s[0]) * dz - (q[2] - s[2]) * dx) / D, along = (q: V3) => ((q[0] - s[0]) * dx + (q[2] - s[2]) * dz) / D, all = sound.filter((k) => { const q = foot(k), u = along(q); return k !== i && u > 10 && u < D - 6 && Math.abs(off(q)) < 95 && base(stems[k].points[0][0], stems[k].points[0][2]) < trunk.a[1] + trunk.r * 0.42; }), fits = (d: number) => -Math.abs(d - 44) * 0.8 - Math.max(0, d - 54) * 2 - (d > 66 || d < 28 ? 1e4 : 0);
      /* Never back the way it came. */ const back = (p: V3, q: V3, r: V3) => { const a = [q[0] - p[0], q[2] - p[2]], b = [r[0] - q[0], r[2] - q[2]]; return a[0] * b[0] + a[1] * b[1] < 0.15 * Math.hypot(...a) * Math.hypot(...b); };
      // Layer by layer, the best way to each stem, going round rather than straight.
      let layer = all.map((k) => ({ v: fits(gap(foot(k), { x: s[0], z: s[2] })), way: [k] })); for (let n = 1; n < rests; n++) layer = all.map((k) => { let v = -1e9, way: number[] = [k]; for (const o of layer) { const last = o.way[o.way.length - 1]; if (o.v < -5e3 || o.way.includes(k) || along(foot(k)) < along(foot(last)) - 14 || back(o.way.length > 1 ? foot(o.way[o.way.length - 2]) : s, foot(last), foot(k))) continue; const w = o.v + fits(gap(foot(k), { x: foot(last)[0], z: foot(last)[2] })) + Math.min(50, Math.abs(off(foot(k)))) * 0.5 + Math.min(60, tall(k)) * 0.15; if (w > v) { v = w; way = [...o.way, k]; } } return { v, way }; });
      let best = { v: -1e9, way: [] as number[] }; for (const o of layer) { const q = foot(o.way[o.way.length - 1]), m = near(q[0], q[2]), v = o.v + fits(m.d - trunk.r + 6) - (back(o.way.length > 1 ? foot(o.way[o.way.length - 2]) : s, q, [m.x, 0, m.z]) ? 1e4 : 0); if (v > best.v) best = { v, way: o.way }; } return best; };
    const first = sound.map((i) => { const q = foot(i), d = near(q[0], q[2]).d; return { i, v: -Math.max(0, 150 - d) * 4 - Math.max(0, d - 205) * 4 + Math.min(tall(i), 70) }; }).sort((a, b) => b.v - a.v).slice(0, 45); for (let n = RESTS; n > 0 && best < 0; n--) for (const f of first) { const l = lead(f.i, n), v = f.v * 0.5 + l.v; if (l.v > -5e3 && v > score) { score = v; best = f.i; chain = l.way; } } if (best < 0) best = first[0].i;
    const rand = rng(seed * 131 + best), s = foot(best); this.start = { x: stems[best].points[0][0], z: stems[best].points[0][2], stem: best }; this.rests = chain; this.stems = stems; const end = chain.length ? foot(chain[chain.length - 1]) : s, g = near(end[0], end[2]); this.goal = { x: g.x, z: g.z }; const dx = g.x - s[0], dz = g.z - s[2], D = Math.hypot(dx, dz); this.way = D; const ax = dx / D, az = dz / D;
    // How high the water will stand on each stretch, and whether nothing grows there at that height.
    const flat = (k: number) => lerp(trunk.a[1] + trunk.r * 0.42 - 6, top, k), clear = (x: number, z: number, wide: number, k: number) => free(x, flat(k) - 7, z, wide) && free(x, flat(k), z, wide);
    const put = (x: number, z: number, yaw: number, low: boolean, leg: number, k0 = 0.5) => { // out of the way of anything that stands
      let px = x, pz = z; for (let k = 0; k < 24 && !clear(px, pz, low ? 4.5 : 3, k0); k++) { const a = k * 2.4, q = 1.2 * Math.sqrt(k + 1); px = x + Math.cos(a) * q; pz = z + Math.sin(a) * q; } this.rafts.push({ x: px, z: pz, yaw: yaw + (rand() - 0.5) * (low ? 0.9 : 0.3), long: low ? 11 + 4 * rand() : 13 + 3 * rand(), r: low ? 1.8 : 2.7 + 0.4 * rand(), low, sag: 0, seed: rand() * 100, step: -1, leg }); };
    const stops: [number, number][] = [[s[0], s[2]], ...chain.map((k): [number, number] => [foot(k)[0], foot(k)[2]]), [g.x, g.z]];
    for (let k = 1; k < stops.length; k++) { const [a, b] = [stops[k - 1], stops[k]], at = k / (stops.length - 1), line = path(a, b, (x, z) => (clear(x, z, 2, at) ? (clear(x, z, 3.5, at) ? (clear(x, z, 5, at) ? 1 : 2) : 7) : 0)), L = line[line.length - 1][2], from = 10, to = L - 10, n = Math.max(1, Math.round((to - from) / 17)); for (let j = 0; j <= n; j++) { const q = from + ((to - from) * j) / n, p = along2(line, q), u = along2(line, q - 5), v = along2(line, q + 5); put(p[0], p[1], Math.atan2(v[0] - u[0], v[1] - u[1]), false, k - 1, at); }
      // On every stretch dark ones lie on the side that leads straight to the trunk.
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(g.x - mx, g.z - mz) || 1; if (k < stops.length - 1) for (const q of [17, 31]) { const x = mx + ((g.x - mx) / l) * q, z = mz + ((g.z - mz) / l) * q; if (this.rafts.every((o) => Math.hypot(o.x - x, o.z - z) > 13)) put(x, z, rand() * 6, true, -1); } }
    // No gap on the way round is too wide for a leap, and none so narrow that one can walk across.
    const way = this.rafts.filter((o) => !o.low), skin = (o: Raft, q: Raft) => { const a = this.spot(o, q.x, q.z), b = this.spot(q, a.x, a.z); return { a, b, d: Math.hypot(a.x - b.x, a.z - b.z) }; }; for (let k = 1; k < way.length; k++) { if (way[k].leg !== way[k - 1].leg) continue; const { a, b, d } = skin(way[k - 1], way[k]); if (d < 15 || way.length > 40) continue; const o = { ...way[k], x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z), long: 8, seed: rand() * 100 }; way.splice(k, 0, o); this.rafts.push(o); } way.forEach((o, k) => { o.step = k; });
    // The straight way: one pale straw to tempt, then dark ones.
    for (let q = 24, k = 0; q < D - 12; q += 15, k++) { const x = s[0] + ax * q, z = s[2] + az * q; if (this.rafts.every((o) => Math.hypot(o.x - x, o.z - z) > 11)) put(x, z, Math.atan2(ax, az), true, -1); }
    let y = 0; for (let u = 0; u <= 1; u += 0.05) y = Math.max(y, base(s[0] + dx * u, s[2] + dz * u)); for (const o of this.rafts) y = Math.max(y, base(o.x, o.z)); y = Math.min(y, trunk.a[1] + trunk.r * 0.42 - 9); this.from = y + 3; this.to = Math.max(this.from + 6, top); this.level = this.still = base(s[0], s[2]) - 4;
  }
  /** Where the living stems on the way come out of the water, the first one included. */ get holds(): V3[] { return [this.start.stem, ...this.rests].map((k) => where(this.stems[k], this.level)); }
  get wet(): boolean { return this.part === 'cross' || this.part === 'safe'; }
  /** The upper side of a raft. */
  skin(o: Raft): number { return this.level - this.swell * 0.75 + AFLOAT * (o.low ? 0.25 : 1) - o.sag * 3.2; }
  under(x: number, z: number): Raft | null { if (!this.wet) return null; for (const o of this.rafts) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), a = (x - o.x) * s + (z - o.z) * c, w = (x - o.x) * c - (z - o.z) * s; if (Math.abs(a) < o.long / 2 && Math.abs(w) < o.r * 1.15) return o; } return null; }
  /** What one stands on here: a straw, or the water itself, in which one sinks to the neck. */
  /** 0 to 1 while the warning of a surge runs, and 1 as long as it lasts. */ get alarm(): number { return this.surge < 0 ? 0 : clamp(this.surge / SURGE.warn); }
  height(x: number, z: number): number { if (!this.wet) return -1e9; const o = this.under(x, z); return Math.max(this.level - 1.3, o ? this.skin(o) : -1e9); }
  /** The nearest spot on a straw, a little in from its ends. */
  spot(o: Raft, x: number, z: number): { x: number; z: number } { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), k = clamp((x - o.x) * s + (z - o.z) * c, 2.6 - o.long / 2, o.long / 2 - 2.6); return { x: o.x + s * k, z: o.z + c * k }; }
  /** Where a leap that way would end: a straw or the trunk. */
  reach(p: V3, way: { x: number; z: number }, far: number): { x: number; z: number; raft: Raft | null } | null {
    if (!this.wet) return null; const own = this.under(p[0], p[2]), l = Math.hypot(way.x, way.z) || 1; let best = null, score = 0.55; const look = (q: { x: number; z: number }, raft: Raft | null) => { const dx = q.x - p[0], dz = q.z - p[2], d = Math.hypot(dx, dz); if (d > far || d < 2.5) return; const c = (dx * way.x + dz * way.z) / (d * l), v = c - d * 0.012; if (c > 0.72 && v > score) { score = v; best = { x: q.x, z: q.z, raft }; } };
    for (const o of this.rafts) if (o !== own) look(this.spot(o, p[0] + (way.x / l) * 9, p[2] + (way.z / l) * 9), o); if (this.still > this.to - 5) look(this.goal, null); return best;
  }
  get progress(): number { return this.part === 'done' || this.part === 'safe' ? 1 : this.part === 'go' ? 0 : clamp(this.best) * 0.96; }
  get task(): string { return this.part === 'go' ? 'Climb the tall stem' : this.part === 'warn' ? 'Water is coming' : 'Reach the great trunk'; }
  /** Where to go now: the pale straws one after another, or a living stem while the water surges. */
  guide(x: number, z: number, stem: number | null): { x: number; z: number; y: number; label: string } | null {
    if (this.part === 'go') return { ...this.start, y: this.level + 6, label: 'Tall stem' }; if (this.part !== 'cross') return null; if (this.surge >= 0) { let best: V3 | null = null, d = 1e9; for (const h of this.holds) { const k = Math.hypot(h[0] - x, h[2] - z); if (k < d) { d = k; best = h; } } return best && { x: best[0], z: best[2], y: this.level + 6, label: 'Living stem' }; }
    const on = this.under(x, z), next = (on && !on.low ? on.step : this.last ? this.last.step : -1) + 1, o = this.rafts.find((q) => !q.low && q.step === next); if (!o) return { ...this.goal, y: this.to + 6, label: 'The great trunk' }; if (stem === null && this.last && o.leg !== this.last.leg) { const h = this.holds[o.leg]; if (h) return { x: h[0], z: h[2], y: this.level + 6, label: 'Living stem' }; } const q = this.spot(o, x, z); return { x: q.x, z: q.z, y: this.level + 1, label: 'Pale stem' };
  }
  private go(p: Part, n: string): void { this.part = p; this.t = 0; this.news.push(n); }
  /** `on` says whether it has hold of the tall stem, and `high` how far up. */
  update(dt: number, p: V3, high: number, on: number | null, loose: boolean): void {
    this.t += dt; if (this.part === 'go') { if (on === this.start.stem && high > 14) this.go('warn', 'spring'); return; } if (this.part === 'warn') { if (this.t > 4) this.go('cross', 'floods'); return; } if (this.part === 'done') return;
    const d = Math.hypot(this.goal.x - p[0], this.goal.z - p[2]); this.best = Math.max(this.best, 1 - d / this.way); const want = this.part === 'safe' ? this.to : lerp(this.from, this.to, clamp(Math.max(this.best * 1.25, this.t / 100))); 
    // Now and then the spring throws up more than the straws can ride, and only a living stem stands above it.
    if (this.part === 'cross') { if (this.surge < 0) { this.calm += dt * (this.level > this.from - 1 ? 1 : 0); if (this.calm > (this.surges ? SURGE.every : 4) && this.best < 0.93) { this.surge = 0; this.calm = 0; this.surges++; this.news.push('swells'); } } else { const was = this.surge; this.surge += dt; if (was < SURGE.warn * mode.warn && this.surge >= SURGE.warn * mode.warn) this.news.push('surge'); if (this.surge > SURGE.warn * mode.warn + SURGE.stand) { this.surge = -1; this.news.push('ebbs'); } } } else this.surge = -1;
    this.still = this.still < this.from - 0.5 ? Math.min(want, this.still + dt * 4.5) : Math.min(want, this.still + dt * 1.6); this.swell = damp(this.swell, this.surge > SURGE.warn * mode.warn ? SURGE.high : 0, this.surge < 0 ? 2.2 : 3, dt); this.level = this.still + this.swell;
    const at = loose || on !== null || p[1] > this.level + 6 ? null : this.under(p[0], p[2]); for (const o of this.rafts) { if (o === at) { o.sag = Math.min(1, o.sag + dt / (o.low ? SOAKED : BEARS * (0.6 + 0.4 * mode.warn))); if (!o.low && o.step >= 0) this.last = o; } else o.sag = Math.max(0, o.sag - dt / (o.low ? 6 : 2.5)); }
    if (this.part === 'cross' && on === null && !loose && d < 40 && this.dry(p) && p[1] > this.level + 1.6) this.go('safe', 'ashore'); else if (this.part === 'safe' && this.t > 2.5) this.go('done', 'saved');
  }
  private dry(p: V3): boolean { return this.wood(p[0], p[2]) > this.level + 0.5; }
  /** The back of the trunk at this place, or nothing. */
  wood(x: number, z: number): number { const { a, b } = this.trunk; return trunkTop(a, b, x, z); }
  /** After a death: back on the last pale straw, or on the ground by the tall stem. */
  resume(): { x: number; z: number; yaw: number } | null { this.surge = -1; this.calm = this.swell = 0; this.level = this.still; for (const o of this.rafts) o.sag = 0; if (!this.wet) return null; const o = this.last ?? this.rafts.find((q) => q.step === 0)!; return { x: o.x, z: o.z, yaw: Math.atan2(this.goal.x - o.x, this.goal.z - o.z) }; }
  /** The water runs off once it is over. */ ebb(dt: number, low: number): void { this.level = damp(this.level, low, 0.35, dt); }
}
type Line = [number, number, number][];
/** The point so far along a line, whose third number is the way to there. */
const along2 = (l: Line, d: number): [number, number] => { let i = 1; while (i < l.length - 1 && l[i][2] < d) i++; const a = l[i - 1], b = l[i], k = clamp((d - a[2]) / (b[2] - a[2] || 1)); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
/** The easiest way from one stem to another between those that stand there. `cost` is 0 where there is no way through. */
function path(a: [number, number], b: [number, number], cost: (x: number, z: number) => number): Line {
  const D = Math.hypot(b[0] - a[0], b[1] - a[1]), S = 2.5, ux = (b[0] - a[0]) / D, uz = (b[1] - a[1]) / D, nu = Math.ceil(D / S), W = Math.ceil(26 / S), N = (nu + 1) * (2 * W + 1), at = (i: number): [number, number] => { const u = Math.floor(i / (2 * W + 1)) * (D / nu), w = ((i % (2 * W + 1)) - W) * S; return [a[0] + ux * u - uz * w, a[1] + uz * u + ux * w]; }, id = (u: number, w: number) => u * (2 * W + 1) + w + W, far = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), price = new Float64Array(N).fill(-1), open = [id(0, 0)]; far[open[0]] = 0; const goal = id(nu, 0);
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (far[open[i]] < far[open[k]]) k = i; const i = open.splice(k, 1)[0]; if (done[i]) continue; done[i] = 1; if (i === goal) break; const u = Math.floor(i / (2 * W + 1)), w = (i % (2 * W + 1)) - W; for (let du = -1; du <= 1; du++) for (let dw = -1; dw <= 1; dw++) { const nx = u + du, nw = w + dw; if ((!du && !dw) || nx < 0 || nx > nu || Math.abs(nw) > W) continue; const j = id(nx, nw); if (done[j]) continue; if (price[j] < 0) { const q = at(j), near = Math.min(Math.hypot(q[0] - a[0], q[1] - a[1]), Math.hypot(q[0] - b[0], q[1] - b[1])); price[j] = cost(q[0], q[1]) || (near < 6 ? 3 : 40); } const v = far[i] + Math.hypot(du, dw) * S * price[j]; if (v < far[j]) { far[j] = v; from[j] = i; open.push(j); } } }
  const back: [number, number][] = []; for (let i = goal; i >= 0; i = from[i]) back.push(at(i)); back.reverse(); let l = 0; return back.map((p, i) => { if (i) l += Math.hypot(p[0] - back[i - 1][0], p[1] - back[i - 1][1]); return [p[0], p[1], l]; });
}
/** Where a stem passes this height. */
export const where = (s: Stem, y: number): V3 => { const P = s.points; for (let i = 1; i < P.length; i++) if (P[i][1] >= y) { const k = clamp((y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1)); return [lerp(P[i - 1][0], P[i][0], k), y, lerp(P[i - 1][2], P[i][2], k)]; } return P[P.length - 1]; };
/** The shape of the great trunk, for the picture and for the rules alike: how far out its bark is `q` round, `x` along from its middle, and where its broken ends are. It lies a little flattened. */
export const FLAT = 0.86, GIRTH = 28, rind = (x: number, q: number, long: number): number => GIRTH * (1 + 0.07 * (fbm(x / 21 + 30, Math.cos(q) * 1.6 + 30, 3, 4) - 0.5) * 2 + 0.05 * (noise2(x / 60 + 9, Math.sin(q) * 7 + Math.cos(q) * 5 + 40, 8) - 0.5) * 2) * (0.975 + 0.025 * Math.cos(clamp(x / long + 0.5) * 3));
export const broken = (q: number, side: number, long: number): number => side * (long / 2 + 7 * (noise2(Math.cos(q) * 2 + 20, Math.sin(q) * 2 + 20 + side, 6) - 0.5) * 2 + 9 * Math.cos(q + side));
/** The upper side of the trunk at this place, or far below where there is none. */
export function trunkTop(a: V3, b: V3, x: number, z: number): number {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), cx = dx / L, cz = dz / L, px = x - a[0], pz = z - a[2], u = px * cx + pz * cz - L / 2, w = pz * cx - px * cz; if (Math.abs(u) > L / 2 + 16 || Math.abs(w) > GIRTH * 1.1) return -1e9;
  let r = GIRTH, q = 0; for (let k = 0; k < 4; k++) { if (Math.abs(w) >= r) return -1e9; q = Math.acos(w / r); r = rind(u, q, L); } return Math.abs(w) >= r || u < broken(q, -1, L) || u > broken(q, 1, L) ? -1e9 : a[1] + Math.sqrt(r * r - w * w) * FLAT;
}
