import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { add, bump, eye, flank, flow, hinge, leaf, many, matt, mix3, pore, put, sail, taper, TAU, times, tip, trunk, unit, web, X, zAt, type Fish, type Fn, type Web } from './gogo-fish.ts';
import type { Make } from './gogo.ts';
import { both, Kit, type P3 } from './kit.ts';

/** The armoured fish of the Gogo reef. No fossil here keeps its colour, so every colour is ours. */
const HORN: P3 = [0.74, 0.65, 0.46], WORN: P3 = [0.9, 0.85, 0.7];

/** The knobs and worn patches on bone: two slanted layers of noise, so that no grid shows. */
const studs = (x: number, y: number) => 0.5 * fbm(x * 0.8 + y * 0.6, y * 0.8 - x * 0.6, 2, 17) + 0.5 * fbm(x * 1.13 - y * 0.75 + 9, y * 1.13 + x * 0.75, 2, 29);

/** Plates of bone laid over a fish: how near a seam is (0 to 1), and how far the edge of the armour stands proud of the skin behind it. */
export interface Armour { neck: number; /** Where the armour of the trunk ends, by the place around: 0 on the back, 1 on the belly. */ end: Fn; seams: (t: number, x: number) => number; grooves: (t: number, x: number) => number; knobs: number; step: number }
const plated = (A: Armour, t: number, x: number) => smooth(0.004, -0.002, t - A.end(x));
/** Colour of the armour: darker along the seams and the canals that feel moving water, paler on worn edges and knobs. */
export const paintOn = (A: Armour, tint: P3) => (t: number, a: number, c: P3): P3 => {
  const x = Math.abs(a) * 2, on = plated(A, t, x), b = a * taper(t); if (on < 0.01) return times(c, lerp(0.62, 1, smooth(0, 0.03, t - A.end(x))));
  const bone = mix3(c, tint, 0.38), knob = smooth(0.4, 0.68, studs(t * 95, b * 66)), rim = bump(t - A.end(x) + 0.006, 0.006), cloud = fbm(t * 26, b * 17, 2, 23);
  let o = times(bone, (0.82 + 0.36 * cloud) * (1 + A.knobs * (knob - 0.35))); o = mix3(o, times(tint, 1.25), 0.4 * rim); o = times(o, 1 - 0.6 * A.seams(t, x) - 0.45 * A.grooves(t, x) - 0.45 * bump(t - A.neck, 0.0035)); return mix3(c, o, on);
};
export const carveOn = (A: Armour) => (t: number, a: number): number => { const x = Math.abs(a) * 2, b = a * taper(t), on = plated(A, t, x); return on * (A.step * smooth(0, 0.05, t) - 0.028 * A.seams(t, x) - 0.02 * A.grooves(t, x) + A.knobs * 0.016 * (smooth(0.4, 0.68, studs(t * 95, b * 66)) - 0.4)) - (t > A.neck ? 0.05 * bump(t - A.neck - 0.004, 0.006) : 0); };
export const between = (x: number, a: number, b: number, soft = 0.02) => smooth(a - soft, a + soft, x) * smooth(b + soft, b - soft, x);

/** A broad fin on a short stalk, low on each side. */
export function fins(k: Kit, f: Fish, t: number, a: number, o: { long: number; wide: number; rays: number; tint: Web['tint']; out?: P3; droop?: number; rear?: number; swing?: number; lag?: number }): void {
  both((s) => { const p = flank(f, t, s * a), at: P3 = [p[0] * 0.86, p[1], p[2]], d = o.droop ?? 0.4; web(k, f, { rays: o.rays, rows: 5, tint: o.tint, across: [s * 0.35, 0.93, 0], cup: 0.09, root: (q) => add(at, [-s * 0.005 * q, 0.004 * q, -o.wide * (q - 0.3)]), way: (q) => unit([s * lerp(0.86, 0.3, q), -d, -lerp(0.38, 1, q)]), reach: (q) => o.long * lerp(1, o.rear ?? 0.5, q ** 1.3) * Math.pow(clamp(0.1 + q * 7), 0.3), o: { pivot: at, axis: [0.35, s, 0], swing: o.swing ?? 0.18, lag: (o.lag ?? 0) + (s > 0 ? 0 : 0.5) } }); });
}
/** The body runs on into the longer upper lobe of the tail, and most of the fin hangs below it. */
export function fork(k: Kit, f: Fish, from: number, low: number, rays: number, tint: Web['tint'], top = 0.02): void {
  web(k, f, { rays, rows: 6, tint, root: (s) => { const t = lerp(from, 1, s ** 0.85); return [0, f.mid(t) - f.bot(t) * 0.85, zAt(f, t)]; }, way: (s) => { const g = lerp(-1.02, 0.55, s ** 0.75); return [0, Math.sin(g), -Math.cos(g)]; }, reach: (s) => 0.034 + low * bump(s - 0.13, 0.17) * smooth(-0.05, 0.12, s) + 0.03 * smooth(0.55, 1, s) });
  web(k, f, { rays: Math.round(rays * 0.6), tint, root: (s) => { const t = lerp(from + 0.02, 1, s); return [0, f.mid(t) + f.top(t) * 0.85, zAt(f, t)]; }, way: (s) => { const g = lerp(0.95, 0.5, s); return [0, Math.sin(g), -Math.cos(g)]; }, reach: (s) => top * smooth(0, 0.3, s) + 0.012 });
}
/** Blades of bone along the jaws: these fish had no teeth set in sockets. `high` gives the height of the cutting edge from the front (0) to the corner of the mouth (1). */
function blades(k: Kit, f: Fish, back: number, high: Fn, low: Fn, thick: number, gap = 0.0015): void {
  const H = hinge(f); both((s) => { for (const [L, h] of [[0, high], [1, low]] as [number, Fn][]) { const o = { pivot: H, axis: X, act: L ? f.open : -f.raise }, up = L ? 1 : -1, inset = L ? 0.72 : 0.93;
    put(k, f, many(k, 26, 9), many(k, 10, 6), (u, v) => { const t = (f.over ?? 0) + lerp(0.0022, back - (f.over ?? 0), u ** 1.2), q = v * TAU, w = Math.max(gap, f.wide(t) * tip(f, t - (L ? f.over ?? 0 : 0)) * inset), e = 0.5 - 0.5 * Math.cos(q), T = thick * (1 - 0.86 * e) * Math.sqrt(clamp(0.1 + Math.min(u, 1 - u) * 9)); return [s * (w + Math.sin(q) * T), f.mid(t) + up * (-0.006 + e * (h(u) + 0.006)), zAt(f, t) + (L ? -0.002 : 0.003) * (1 - u)]; },
      { color: (u, v) => { const e = 0.5 - 0.5 * Math.cos(v * TAU); return mix3(mix3([0.42, 0.33, 0.24], HORN, smooth(0.1, 0.5, e)), WORN, smooth(0.7, 1, e) * (0.8 + 0.2 * Math.sin(u * 60))); }, thin: 0.02, ...o }); } });
}

// ---- The fish that bore live young ----------------------------------------------------------------------------------------------------------------

interface Crusher { back: P3; flank: P3; belly: P3; mark: P3; bone: P3; iris: P3; eye: number; pattern: (t: number, x: number, a: number) => number; /** Rows of thin scales on the rear half. */ scaly: boolean; fin: Web['tint']; male?: boolean; round?: number }
/**
 * The two small crushers of the reef. Known: skull, a short ring of armour round the shoulders, tooth plates, and in both a mother with unborn young inside: one in
 * Materpiscis attenboroughi, joined by its cord, and three in Austroptyctodus gardineri (doi.org/10.1038/nature06966). Materpiscis was about 28 cm long
 * (en.wikipedia.org/wiki/Materpiscis); its first back fin starts just behind a low crest without a spine. Austroptyctodus has thin, boomerang-shaped scales in rows on flank and tail
 * (Long 1997). Males of Austroptyctodus had claspers, bony rods apart from the hip fins. Borrowed from relatives such as Ctenurella: the long whip of a tail, the low second back fin and the outline of every fin.
 */
function ptyctodont(k: Kit, o: Crusher): Kit {
  const N = 0.178, A: Armour = {
    neck: N, end: (x) => 0.252 + 0.03 * bump(x, 0.16) - 0.02 * bump(x - 0.55, 0.2) + 0.012 * smooth(0.8, 1, x), knobs: 0.3, step: 0.04,
    seams: (t, x) => Math.max(bump(x - 0.17 - 0.35 * Math.abs(t - 0.11), 0.012) * between(t, 0.075, N), bump(t - 0.112 - 0.05 * x, 0.0026) * between(x, 0, 0.3), bump(x - 0.36 - 0.9 * (t - 0.12), 0.012) * between(t, 0.115, N), bump(x - 0.21, 0.012) * smooth(N, N + 0.01, t), bump(x - 0.62, 0.012) * smooth(N, N + 0.01, t)),
    grooves: (t, x) => Math.max(bump(x - 0.28 - 0.06 * Math.sin(t * 40), 0.01) * between(t, 0.1, N - 0.004, 0.006), bump(t - 0.145 + 0.05 * x, 0.002) * between(x, 0.05, 0.28)),
  };
  const f: Fish = {
    top: flow([0, 0.022], [0.02, 0.04], [0.06, 0.063], [0.12, 0.082], [0.2, 0.093], [0.3, 0.085], [0.45, 0.056], [0.62, 0.028], [0.8, 0.0115], [1, 0.0018]), bot: flow([0, 0.022], [0.03, 0.034], [0.08, 0.05], [0.18, 0.062], [0.3, 0.063], [0.45, 0.043], [0.62, 0.021], [0.8, 0.0085], [1, 0.0016]),
    wide: flow([0, 0.021], [0.03, 0.035], [0.08, 0.052], [0.16, 0.064], [0.24, 0.063], [0.36, 0.045], [0.5, 0.026], [0.7, 0.0115], [1, 0.0016]), mid: flow([0, -0.03], [0.08, -0.028], [0.2, -0.018], [0.4, -0.002], [0.7, 0.005], [1, 0.012]),
    long: 0.985, blunt: 0.05, jaw: 0.082, gill: N, open: 0.62, raise: 0.12, roof: 0.35, rows: 46, round: 18, edge: 0, bare: true, sway: (t) => 0.004 + 0.12 * smooth(0.22, 1.1, t) ** 1.5,
    skin: (t, a) => {
      const x = Math.abs(a) * 2, b = a * taper(t), net = fbm(t * 16 + 2, b * 10 + 7, 3, 41), fine = fbm(t * 64, b * 40, 2, 44); let c = mix3(mix3(o.back, o.flank, smooth(0.12, 0.48, x + 0.3 * (net - 0.5))), o.belly, smooth(0.52, 0.86, x)); c = mix3(c, o.mark, 0.78 * o.pattern(t, x, b)); c = times(c, 0.86 + 0.28 * fine);
      if (o.scaly && t > 0.28) { const p = (t - 0.28) * 62 - 1.5 * Math.abs(((x * 9) % 1) - 0.5), row = Math.pow(Math.abs(Math.sin(p * Math.PI)), 0.5); c = times(c, lerp(1, 0.72 + 0.4 * row, smooth(0.28, 0.32, t) * smooth(0.95, 0.75, t))); } return c;
    },
    skull: paintOn(A, o.bone), carve: carveOn(A),
  };
  trunk(k, f, 40); eye(k, f, 0.074, 0.158, o.eye, o.iris, 0.12, 0.5); both((s) => { pore(k, f, 0.016, s * 0.13, 0.0035, 0.003, 0.0007); pore(k, f, 0.028, s * 0.16, 0.0025, 0.002, 0.0005); });
  // Two pairs of thick plates for crushing meet like a beak.
  const H = hinge(f); both((s) => { for (const L of [0, 1]) { const up = L ? 1 : -1; put(k, f, many(k, 14, 7), many(k, 14, 8), (u, v) => { const q = v * TAU, t = lerp(0.0005, 0.05, u), w = f.wide(t + 0.004) * tip(f, t + 0.004) * (L ? 0.44 : 0.42), e = 0.5 - 0.5 * Math.cos(q), r = Math.sqrt(clamp(Math.min(u, 1 - u) * 7)); return [s * (w * (1 + Math.sin(q) * 1.03) + 0.0002), f.mid(t) + up * (-0.007 + e * r * lerp(L ? 0.0175 : 0.0195, 0.0105, u ** 0.6) * lerp(1, 0.62, clamp(0.5 + 0.5 * Math.sin(q)) ** 1.5)), zAt(f, t) + (L ? -0.004 : 0.0015)]; }, { color: (u, v) => { const e = 0.5 - 0.5 * Math.cos(v * TAU); return mix3(mix3([0.4, 0.3, 0.2], [0.58, 0.47, 0.3], smooth(0.15, 0.6, e)), HORN, 0.8 * smooth(0.8, 1, e) * (0.5 + 0.5 * Math.sin(u * 40) ** 2)); }, pivot: H, axis: X, act: L ? f.open : -f.raise }); } });
  k.guess(() => {
    sail(k, f, 0.265, 0.375, 1, leaf(0.15, 0.28, 0.32), [0.42, 1.05], 20, o.fin); sail(k, f, 0.45, 0.69, 1, leaf(0.046, 0.25, 0.4), [0.9, 1.25], 28, o.fin); // the second one long and low
    sail(k, f, 0.7, 0.975, 1, leaf(0.017, 0.4, 0.3), [1.05, 1.3], 26, o.fin); sail(k, f, 0.62, 0.975, -1, leaf(0.021, 0.35, 0.25), [1.05, 1.3], 30, o.fin);
    fins(k, f, 0.232, 0.345, { long: 0.16, wide: 0.058, rays: 24, tint: o.fin, droop: 0.32, rear: 0.42, swing: 0.42 }); fins(k, f, 0.425, 0.41, { long: 0.078, wide: 0.036, rays: 14, tint: o.fin, droop: 0.55, rear: 0.45, swing: 0.24, lag: 1.6 });
  });
  if (o.male) both((s) => { const p = flank(f, 0.49, s * 0.44), at: P3 = [p[0] * 0.8, p[1] + 0.004, p[2]]; k.tube([at, add(at, [s * 0.007, -0.016, -0.02]), add(at, [s * 0.009, -0.021, -0.05]), add(at, [s * 0.014, -0.016, -0.072])], (t) => 0.0062 * (1 + 0.35 * bump(t - 0.85, 0.12)) * Math.sqrt(1.04 - t ** 6), { color: (t) => mix3(o.flank, HORN, smooth(0.5, 0.95, t)), side: f.sway(0.51) }, 12, 8); });
  return k;
}
const MATER: Crusher = {
  back: [0.2, 0.25, 0.2], flank: [0.6, 0.5, 0.3], belly: [0.86, 0.79, 0.62], mark: [0.13, 0.15, 0.13], bone: [0.55, 0.42, 0.24], iris: [0.72, 0.58, 0.24], eye: 0.0225, scaly: false,
  pattern: (t, x, a) => smooth(0.5, 0.86, Math.sin(t * 38 + 1.6 * fbm(t * 5, a * 6, 2, 5) * 3) * 0.5 + 0.5) * smooth(0.72, 0.4, x) * smooth(0.1, 0.17, t) + 0.6 * bump(x - 0.36 - 1.3 * (t - 0.07), 0.05) * smooth(0.14, 0.02, t),
  fin: (s, v) => mix3(mix3([0.5, 0.41, 0.24], [0.2, 0.22, 0.17], 0.8 * smooth(0.5, 0.75, Math.sin(v * 9 + s * 2) * 0.5 + 0.5)), [0.85, 0.74, 0.5], 0.5 * smooth(0.86, 1, v)),
};
const AUSTRO: Crusher = {
  back: [0.21, 0.17, 0.22], flank: [0.5, 0.42, 0.42], belly: [0.82, 0.76, 0.7], mark: [0.78, 0.7, 0.56], bone: [0.44, 0.32, 0.3], iris: [0.62, 0.72, 0.6], eye: 0.0258, scaly: true,
  pattern: (t, x, a) => 0.85 * smooth(0.66, 0.74, fbm(t * 34, a * 21, 1, 61)) * smooth(0.75, 0.5, x) * smooth(0.02, 0.1, t) + 0.5 * bump(x - 0.47, 0.035) * smooth(0.2, 0.3, t),
  fin: (_, v) => mix3(mix3([0.42, 0.34, 0.34], [0.2, 0.16, 0.2], smooth(0.55, 0.8, v)), [0.84, 0.76, 0.66], 0.8 * smooth(0.88, 0.97, v)),
};

// ---- The hunters with blades for teeth -------------------------------------------------------------------------------------------------------------

export interface Hunter { /** How far smooth skin hides the rays of its fins. */ silky?: number; /** Its own tail instead of the borrowed one, for a fish of the open sea; `rise` is how far the body turns up into it. */ tail?: (k: Kit, f: Fish) => void; rise?: number; /** How far the snout lifts as the jaw drops. */ lift?: number; /** Where the back fin starts, and how long its root is. */ back1?: [number, number]; arm?: [number, number]; /** Length of the skull and of all the armour, as shares of the whole. */ neck: number; shield: number; jaw: number; deep: number; wide: number; slim: number; snout?: number; /** A soft, ringed nose over the mouth. */ nose?: boolean; eye: number; eyeAt: [number, number]; open: number; back: P3; flank: P3; belly: P3; bone: P3; iris: P3; pattern: (t: number, x: number, a: number) => [P3, number]; knobs: number; upper: Fn; lower: Fn; blade: number; fin: Web['tint']; fork: number; dorsal: number; sway: number }
export function arthrodire(k: Kit, o: Hunter): Kit {
  const N = o.neck, S = o.shield, J = o.jaw, D = o.deep, W = o.wide, m = (N + S) / 2, e = o.eyeAt[0], A: Armour = {
    neck: N, knobs: o.knobs, step: 0.035, end: (x) => S + 0.062 * bump(x, 0.13) - 0.05 * bump(x - 0.45, 0.17) + 0.045 * smooth(0.72, 0.92, x),
    seams: (t, x) => { const h = t / N; return Math.max(
      bump(x - 0.13 - 0.16 * bump(h - 0.62, 0.16), 0.013) * between(h, 0.36, 1), bump(t - N * (0.4 - 0.12 * x), 0.0032) * between(x, 0, 0.3), bump(x - 0.33 - 0.13 * (1 - h), 0.012) * between(h, 0.55, 1), bump(t - N * (0.66 + 0.1 * Math.sin(x * 14)), 0.003) * between(x, 0.18, 0.34), bump(x - 0.47, 0.012) * between(h, 0.72, 1),
      bump(x - 0.24 + 0.35 * (t - N), 0.013) * smooth(N, N + 0.01, t), bump(t - m - 0.03 * Math.sin(x * 9), 0.0032) * between(x, 0.22, 0.64), bump(x - 0.63, 0.013) * smooth(N, N + 0.01, t), bump(t - m + 0.02, 0.0032) * between(x, 0.64, 1)); },
    grooves: (t, x) => { const h = t / N; return Math.max(bump(x - 0.23 - 0.08 * Math.cos(h * 7), 0.009) * between(h, 0.45, 0.97), bump(t - N * (0.86 - 0.55 * Math.max(0, x - 0.05)), 0.0024) * between(x, 0.04, 0.24), bump(x - 0.4 - 0.05 * Math.sin(t * 30), 0.009) * between(t, N + 0.015, S - 0.05)); },
  };
  const n = o.snout ?? 0, r = (t: number, size: number) => size * (n ? 1 - 0.0 * t : 1), f: Fish = { silky: o.silky,
    top: flow([0, r(0, D * 0.26)], ...(n ? [[n * 0.5, D * 0.2], [n, D * 0.27]] as [number, number][] : [[N * 0.12, D * 0.5]] as [number, number][]), [lerp(n, N, 0.45), D * 0.78], [N, D], [m, D * 1.06], [S + 0.03, D * 0.94], [0.62, D * 0.52 * o.slim], [0.8, D * 0.29 * o.slim], [1, 0.0035]),
    bot: flow([0, D * 0.24], ...(n ? [[n * 0.5, D * 0.12], [n, D * 0.2]] as [number, number][] : [[N * 0.12, D * 0.38]] as [number, number][]), [lerp(n, N, 0.45), D * 0.6], [N, D * 0.8], [m, D * 0.86], [S + 0.03, D * 0.74], [0.62, D * 0.42 * o.slim], [0.8, D * 0.23 * o.slim], [1, 0.0035]),
    wide: flow([0, n ? D * 0.2 : W * 0.45], ...(n ? [[n * 0.5, D * 0.19], [n, W * 0.4]] as [number, number][] : [[N * 0.12, W * 0.62]] as [number, number][]), [lerp(n, N, 0.45), W * 0.88], [N, W], [m, W], [S, W * 0.86], [0.6, W * 0.45 * o.slim], [0.8, W * 0.2 * o.slim], [1, 0.003]), mid: flow([0, -D * 0.22], [J, -D * 0.3], [N, -D * 0.12], [S, 0], [0.8, 0.004], [0.88, 0.02 * (o.rise ?? 1)], [1, 0.115 * (o.rise ?? 1)]),
    long: 0.965, blunt: n ? 0.012 : N * 0.24, jaw: J, gill: N, open: o.open, raise: o.lift ?? 0.3, roof: 0.45, over: n || undefined, rows: 52, round: 26, edge: 0, bare: true, sway: (t) => 0.003 + o.sway * smooth(S - 0.1, 1.08, t) ** 1.45,
    skin: (t, a) => { const x = Math.abs(a) * 2, b = a * taper(t), net = fbm(t * 13 + 2, b * 9 + 7, 3, 71), fine = fbm(t * 70, b * 44, 2, 74); let c = mix3(mix3(o.back, o.flank, smooth(0.16, 0.52, x + 0.32 * (net - 0.5))), o.belly, smooth(0.54, 0.8, x + 0.12 * (net - 0.5))); const [q, w] = o.pattern(t, x, b); c = mix3(c, q, w); return times(c, 0.84 + 0.32 * fine); },
    skull: paintOn(A, o.bone), carve: carveOn(A),
  };
  trunk(k, f, 46); eye(k, f, e, o.eyeAt[1], o.eye, o.iris, 0.16, 0.42);
  // A ring of four thin plates of bone lies round the eye.
  both((s) => { pore(k, f, Math.max(0.012, e - 0.045), s * 0.1, 0.0032, 0.0026, 0.0007); });
  if (o.nose) { const z = zAt(f, 0.004), y = f.mid(0.004), H = hinge(f); k.surface(many(k, 22, 10), many(k, 24, 12), (u, v) => { const q = v * TAU, r = Math.sqrt(Math.max(0, 1 - u ** 2.4)) * (1 + 0.012 * Math.sin(u * 40) * smooth(0.35, 0.6, u)); return [Math.sin(q) * W * lerp(0.46, 0.36, u) * r, y + D * lerp(0.2, 0.17, u) + Math.cos(q) * D * lerp(0.22, 0.18, u) * r - 0.008 * u, z - 0.034 + 0.05 * u]; }, { color: (u) => matt(times(mix3(mix3(o.flank, o.bone, 0.45), [0.72, 0.5, 0.36], 0.5 * smooth(0.3, 0.8, u)), 1 - 0.14 * smooth(0.35, 0.6, u) * (0.5 - 0.5 * Math.sin(u * 40)))), thin: 0.12, pivot: H, axis: X, act: -f.raise }); }
  blades(k, f, J * 0.74, o.upper, o.lower, o.blade);
  // No fin under the tail: a related hunter known with its outline, Amazichthys, shows none (doi.org/10.3389/fevo.2022.969158).
  k.guess(() => {
    const b = o.back1 ?? [S + 0.05, 0.15], arm = o.arm ?? [0.15, 0.07]; sail(k, f, b[0], b[0] + b[1], 1, leaf(o.dorsal, 0.3, 0.32), [0.6, 1.1], 20, o.fin); if (o.tail) o.tail(k, f); else fork(k, f, 0.835, o.fork, 34, o.fin);
    fins(k, f, S - 0.075, 0.36, { long: arm[0], wide: arm[1], rays: 24, tint: o.fin, droop: 0.42, rear: 0.36, swing: 0.16 }); fins(k, f, 0.6, 0.42, { long: 0.07, wide: 0.045, rays: 13, tint: o.fin, droop: 0.6, rear: 0.45, swing: 0.12, lag: 1.4 });
  }); return k;
}
/** A fang in front and a cutting edge behind, for slicing. The lower fang (`at`) shuts behind the upper one. */
export const slicer = (fang: number, edge: number, at = 0.05): Fn => (u) => fang * bump(u - at, 0.062) - 0.004 * bump(u - at - 0.17, 0.03) + edge * (0.6 + 0.4 * Math.sin(u * 7 + 1)) * smooth(0.1, 0.24, u) * smooth(1, 0.8, u) + 0.002;
export const two = (a: P3, b: P3, edge: P3): Web['tint'] => (s, v) => mix3(mix3(a, b, smooth(0.42, 0.62, fbm(s * 5 + 1, v * 3 + 4, 2, 81) + 0.2 * v)), edge, 0.45 * smooth(0.88, 1, v));

/**
 * Eastmanosteus calliaspis, among the largest armoured hunters here. Known: skull and trunk armour with knobs on them, blades of bone for teeth, a neck joint that lifts the head as the jaw drops, traces of
 * muscle and nerves; up to about 1.5 m (doi.org/10.1144/jgs2021-105), jaws for slicing (doi.org/10.1038/s41598-026-57261-3). The proportions of body and tail follow Coccosteus, a relative known whole
 * (doi.org/10.7717/peerj.15131). All fins and the tail are borrowed.
 */
const EASTMAN: Hunter = { neck: 0.198, shield: 0.352, jaw: 0.135, deep: 0.102, wide: 0.094, slim: 1.06, eye: 0.0155, eyeAt: [0.062, 0.165], open: 0.6, back: [0.12, 0.155, 0.18], flank: [0.33, 0.36, 0.36], belly: [0.8, 0.77, 0.68], bone: [0.3, 0.28, 0.24], iris: [0.62, 0.5, 0.2], knobs: 0.85, upper: slicer(0.0234, 0.0088), lower: slicer(0.01712, 0.0084, 0.2), blade: 0.0062, fork: 0.15, dorsal: 0.115, sway: 0.085,
  pattern: (t, x, a) => [[0.085, 0.1, 0.12], 0.6 * smooth(0.52, 0.66, fbm(t * 19, a * 13, 2, 91)) * smooth(0.7, 0.4, x)], fin: two([0.25, 0.28, 0.29], [0.13, 0.155, 0.175], [0.6, 0.58, 0.5]) };
/** Compagopiscis croucheri, about 30 cm by its skull (doi.org/10.1002/ar.70075). Sharp slicing blades for soft or small prey (doi.org/10.1038/s41598-026-57261-3); its fins and tail are borrowed. */
const COMPAGO: Hunter = { neck: 0.2, shield: 0.355, jaw: 0.132, deep: 0.083, wide: 0.072, slim: 1, eye: 0.0205, eyeAt: [0.066, 0.16], open: 0.66, back: [0.22, 0.17, 0.1], flank: [0.6, 0.44, 0.22], belly: [0.86, 0.78, 0.6], bone: [0.5, 0.34, 0.17], iris: [0.8, 0.62, 0.25], knobs: 0.5, upper: slicer(0.018, 0.0072), lower: slicer(0.0124, 0.00665, 0.2), blade: 0.0048, fork: 0.15, dorsal: 0.12, sway: 0.09,
  pattern: (t, x) => [[0.13, 0.1, 0.07], 0.75 * smooth(0.55, 0.85, Math.sin(t * 46 + 2 * x) * 0.5 + 0.5) * smooth(0.62, 0.42, x) * smooth(0.18, 0.3, t)], fin: two([0.58, 0.42, 0.2], [0.24, 0.17, 0.1], [0.88, 0.76, 0.5]) };
/** Mcnamaraspis kaprios, the "Gogo fish", fossil emblem of Western Australia: up to about 50 cm, large eyes, razor-like blades, and a gristly snout whose rings are preserved, which no other armoured fish shows (en.wikipedia.org/wiki/Mcnamaraspis, after Long 1995). Fins and tail are borrowed. */
const MCNAMARA: Hunter = { neck: 0.205, shield: 0.36, jaw: 0.138, deep: 0.091, wide: 0.084, slim: 1, nose: true, eye: 0.0195, eyeAt: [0.068, 0.16], open: 0.62, back: [0.24, 0.13, 0.1], flank: [0.58, 0.36, 0.24], belly: [0.88, 0.78, 0.64], bone: [0.46, 0.25, 0.17], iris: [0.78, 0.66, 0.34], knobs: 0.6, upper: slicer(0.02, 0.0085), lower: slicer(0.01271, 0.0075, 0.2), blade: 0.0052, fork: 0.15, dorsal: 0.115, sway: 0.088,
  pattern: (t, x, a) => [[0.86, 0.72, 0.52], 0.6 * smooth(0.6, 0.72, fbm(t * 26, a * 17, 2, 97)) * smooth(0.7, 0.45, x) * smooth(0.2, 0.34, t)], fin: two([0.5, 0.3, 0.2], [0.26, 0.15, 0.11], [0.88, 0.74, 0.54]) };
/** Kimberleyichthys: a wide skull, a stout fang in front and blunt blades behind, for piercing and tearing armoured prey too big to swallow; the longest jaw of eight tested, 71 mm (doi.org/10.1038/s41598-026-57261-3). Length not found; fins and tail are borrowed. */
const KIMBER: Hunter = { neck: 0.21, shield: 0.365, jaw: 0.142, deep: 0.104, wide: 0.122, slim: 0.9, eye: 0.0145, eyeAt: [0.066, 0.17], open: 0.62, back: [0.2, 0.075, 0.06], flank: [0.52, 0.22, 0.13], belly: [0.86, 0.72, 0.55], bone: [0.4, 0.17, 0.12], iris: [0.72, 0.42, 0.16], knobs: 0.75, upper: slicer(0.027, 0.005), lower: slicer(0.01722, 0.0045, 0.2), blade: 0.0085, fork: 0.15, dorsal: 0.105, sway: 0.08,
  pattern: (t, x) => [[0.08, 0.035, 0.035], 0.8 * smooth(0.45, 0.7, Math.sin(t * 24 + 5 * x) * 0.5 + 0.5) * smooth(0.75, 0.45, x) * smooth(0.2, 0.32, t)], fin: two([0.5, 0.2, 0.12], [0.18, 0.07, 0.06], [0.8, 0.6, 0.42]) };
/** Incisoscutum ritchiei, about 30 cm, found in numbers that suggest shoals. Unborn young and a bony clasper of a male are known (doi.org/10.1038/nature07732, doi.org/10.1038/nature08176). A deep notch behind the gills parts its armour. Fins and tail are borrowed. */
const INCISO: Hunter = { neck: 0.2, shield: 0.325, jaw: 0.122, deep: 0.088, wide: 0.066, slim: 0.96, eye: 0.022, eyeAt: [0.066, 0.158], open: 0.55, back: [0.13, 0.23, 0.24], flank: [0.55, 0.62, 0.55], belly: [0.88, 0.86, 0.76], bone: [0.42, 0.44, 0.34], iris: [0.82, 0.76, 0.5], knobs: 0.35, upper: slicer(0.009, 0.008), lower: slicer(0.005314, 0.0063, 0.2), blade: 0.0055, fork: 0.15, dorsal: 0.11, sway: 0.095,
  pattern: (t, x) => [[0.1, 0.16, 0.17], 0.8 * bump(x - 0.44 + 0.03 * Math.sin(t * 9), 0.05) * smooth(0.02, 0.1, t)], fin: two([0.5, 0.56, 0.48], [0.4, 0.46, 0.42], [0.8, 0.8, 0.66]) };
/** Rolfosteus canningensis: long, slim armour and a tube of bone for a snout; flat jaws that crushed small prey whole (doi.org/10.1038/s41598-026-57261-3), perhaps caught by speed in open water (doi.org/10.1144/jgs2021-105). Length not found; fins and tail are borrowed. */
const ROLFO: Hunter = { neck: 0.3, shield: 0.47, jaw: 0.215, snout: 0.115, deep: 0.063, wide: 0.05, slim: 0.95, eye: 0.0165, eyeAt: [0.165, 0.15], open: 0.36, back: [0.1, 0.19, 0.27], flank: [0.5, 0.6, 0.62], belly: [0.9, 0.89, 0.82], bone: [0.36, 0.44, 0.46], iris: [0.8, 0.72, 0.42], knobs: 0.2, upper: () => 0.0035, lower: () => 0.0035, blade: 0.005, fork: 0.15, dorsal: 0.085, sway: 0.085,
  pattern: (t, x) => [[0.09, 0.14, 0.2], 0.5 * bump(x - 0.4, 0.035) * smooth(0.1, 0.2, t)], fin: two([0.4, 0.48, 0.5], [0.25, 0.33, 0.38], [0.8, 0.82, 0.74]) };

/**
 * Bothriolepis. Known here from scraps; the shape follows the many whole ones from Canada (en.wikipedia.org/wiki/Bothriolepis): a flat-bottomed box of bone, both eyes in one opening on top of the head, a small mouth underneath,
 * and two jointed arms in bony tubes. The soft rear with its back fin and long upper tail lobe follows those fossils too. Size here not found.
 */
function bothriolepis(k: Kit): Kit {
  const top: P3 = [0.27, 0.23, 0.14], side: P3 = [0.46, 0.38, 0.22], belly: P3 = [0.74, 0.66, 0.48], dark: P3 = [0.12, 0.1, 0.075], N = 0.185, S = 0.5;
  const f: Fish = {
    top: flow([0, 0.012], [0.04, 0.034], [0.12, 0.06], [N, 0.074], [0.33, 0.1], [0.46, 0.088], [0.56, 0.055], [0.75, 0.032], [1, 0.003]), bot: flow([0, 0.012], [0.04, 0.024], [0.12, 0.034], [N, 0.04], [0.46, 0.042], [0.58, 0.036], [0.75, 0.024], [1, 0.003]), wide: flow([0, 0.05], [0.04, 0.078], [0.12, 0.098], [N, 0.106], [0.33, 0.112], [0.46, 0.09], [0.56, 0.048], [0.75, 0.022], [1, 0.003]), mid: flow([0, -0.02], [0.3, -0.022], [0.5, -0.016], [0.7, 0], [0.84, 0.014], [1, 0.115]),
    long: 0.965, blunt: 0.06, jaw: 0.1, gill: N, open: 0, raise: 0, roof: 0.4, rows: 50, round: 24, edge: 0, bare: true, sway: (t) => 0.002 + 0.1 * smooth(0.46, 1.08, t) ** 1.4, skin: () => top,
  };
  const boxy = (a: number, t: number): [number, number] => { const q = a * TAU, s = Math.sin(q), c = Math.cos(q), p = lerp(1, c < 0 ? 0.32 : 0.72, smooth(S + 0.05, S - 0.08, t)); return [Math.sign(s) * Math.abs(s) ** p, Math.sign(c) * Math.abs(c) ** (c < 0 ? p : lerp(1, 1.15, smooth(S + 0.05, S - 0.08, t)))]; }, end = (x: number) => S + 0.02 * bump(x, 0.2) - 0.03 * bump(x - 0.45, 0.15);
  const seams = (t: number, x: number) => Math.max(bump(t - N, 0.004), bump(x - 0.17 - 0.12 * bump(t - 0.34, 0.05), 0.012) * between(t, N, S), bump(t - 0.345 + 0.04 * x, 0.0035) * between(x, 0, 0.52), bump(x - 0.52, 0.014) * between(t, N, S), bump(x - 0.23, 0.012) * between(t, 0.13, N), bump(t - 0.135, 0.0035) * between(x, 0, 0.32), bump(x - 0.8, 0.02) * between(t, 0.24, 0.42)), net = (t: number, a: number) => smooth(0.38, 0.66, studs(t * 95, a * 60));
  put(k, f, many(k, 120, 24), many(k, 64, 16), (u, v) => { const t = u ** 1.1, a = v > 0.5 ? v - 1 : v, x = Math.abs(a) * 2, r = tip(f, t), [s, c] = boxy(a, t), on = smooth(0.004, -0.002, t - end(x)), w = r * (1 + on * (0.03 - 0.03 * seams(t, x) + 0.007 * (net(t, a) - 0.5))); return [s * f.wide(t) * w, f.mid(t) + c * (c > 0 ? f.top(t) : f.bot(t)) * w, zAt(f, t)]; }, { color: (u, v) => {
    const t = u ** 1.1, a = v > 0.5 ? v - 1 : v, x = Math.abs(a) * 2, on = smooth(0.004, -0.002, t - end(x)); let c = mix3(mix3(top, side, smooth(0.2, 0.5, x)), belly, smooth(0.52, 0.62, x)); c = mix3(c, dark, 0.6 * smooth(0.5, 0.66, fbm(t * 14, a * 11, 3, 35)) * smooth(0.6, 0.45, x)); if (x > 0.8 && on > 0.5) c = mix3(c, [0.22, 0.1, 0.08], bump(t - 0.05, 0.008) * smooth(0.82, 0.88, x));
    return matt(times(c, on > 0.5 ? (0.8 + 0.36 * net(t, a)) * (1 - 0.6 * seams(t, x)) : 0.85 + 0.25 * fbm(t * 60, a * 40, 2, 36))); }, thin: 0.05 });
  // Both eyes look up out of one opening.
  const y = f.mid(0.105) + f.top(0.105), z = zAt(f, 0.105); k.surface(many(k, 5, 3), many(k, 24, 10), (u, v) => { const q = v * TAU, r = lerp(0.7, 1.25, u); return [Math.sin(q) * 0.031 * r, y + 0.004 * Math.sin(u * 3) - 0.006 * u - 0.1 * (Math.sin(q) * 0.031 * r) ** 2 / 0.05, z + Math.cos(q) * 0.0155 * r]; }, { color: (u) => mix3(dark, side, smooth(0.1, 0.8, u)) }); both((s) => k.ball([s * 0.0135, y + 0.0005, z], [0.0105, 0.0105, 0.011], { color: (u, v) => { const g = Math.acos(clamp(Math.sin(u * Math.PI) * Math.sin(v * TAU), -1, 1)); return g < 0.55 ? [0.014, 0.013, 0.013] : [0.6, 0.47, 0.2]; } }, 12, 16));
  // The arms: a bony tube, an elbow, and a second tube that ends in a point.
  both((s) => { const at: P3 = [s * 0.098, -0.028, zAt(f, N + 0.035)], el: P3 = [s * 0.15, -0.045, zAt(f, 0.36)], end: P3 = [s * 0.155, -0.058, zAt(f, 0.52)], o = { pivot: at, axis: [0.25, s, 0] as P3, swing: 0.2, lag: s > 0 ? 0 : 0.8 }, tint = (t: number, v: number) => matt(times(mix3(side, dark, 0.45 * smooth(0.4, 0.7, fbm(t * 9, v * 5, 2, 37))), 0.8 + 0.45 * smooth(0.4, 0.65, fbm(t * 40, v * 14, 1, 38)))); k.tube([at, [s * 0.128, -0.036, zAt(f, 0.28)], el], (t) => 0.0155 * lerp(0.85, 0.8, t) * (1 + 0.22 * bump(t, 0.12) + 0.1 * bump(t - 1, 0.1)), { color: tint, ...o }, 18, 14, 0.62); k.tube([[el[0] * 0.995, el[1], el[2] + 0.004], [s * 0.158, -0.052, zAt(f, 0.44)], end], (t) => 0.0125 * Math.sqrt(Math.max(0.01, 1 - t ** 1.7)), { color: (t, v) => mix3(tint(t + 2, v), HORN, 0.5 * smooth(0.6, 1, t)), ...o }, 16, 12, 0.55); });
  const fin: Web['tint'] = two([0.42, 0.35, 0.21], [0.2, 0.17, 0.11], [0.7, 0.62, 0.42]); k.guess(() => { sail(k, f, 0.58, 0.72, 1, leaf(0.085, 0.4, 0.55), [0.55, 1.05], 16, fin); fork(k, f, 0.8, 0.075, 28, fin); }); return k;
}

const crusher = (o: Crusher) => (k: Kit) => ptyctodont(k, o), hunter = (o: Hunter) => (k: Kit) => arthrodire(k, o), hide = { roughness: 0.4, coat: 0.55, grain: 0.4 };
export const armoured: Record<string, Make> = {
  austroptyctodus: { build: crusher(AUSTRO), habit: { wave: 5.6, ...hide, roughness: 0.32, coat: 0.7 }, beat: 4 }, austroptyctodusmale: { build: crusher({ ...AUSTRO, male: true }), habit: { wave: 5.6, ...hide, roughness: 0.32, coat: 0.7 }, beat: 4 }, materpiscis: { build: crusher(MATER), habit: { wave: 5.6, ...hide }, beat: 3.6 },
  eastmanosteus: { build: hunter(EASTMAN), habit: { wave: 4.2, ...hide, roughness: 0.42 }, beat: 2.6 }, kimberleyichthys: { build: hunter(KIMBER), habit: { wave: 4.2, ...hide, roughness: 0.42 }, beat: 2.8 }, mcnamaraspis: { build: hunter(MCNAMARA), habit: { wave: 4.3, ...hide }, beat: 3.4 }, compagopiscis: { build: hunter(COMPAGO), habit: { wave: 4.4, ...hide }, beat: 4 }, incisoscutum: { build: hunter(INCISO), habit: { wave: 4.6, ...hide, roughness: 0.28, coat: 0.8 }, beat: 4.4 },
  rolfosteus: { build: hunter(ROLFO), habit: { wave: 4.6, ...hide, roughness: 0.26, coat: 0.85 }, beat: 5 }, bothriolepis: { build: bothriolepis, habit: { wave: 4.4, ...hide, roughness: 0.5, grain: 0.6 }, beat: 3, act: 'still' },
};
