import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { both, Kit, type P3, type Part } from './kit.ts';

/** Parts for the fish of the Gogo reef, each fish one unit long with its head towards +z: a body in one skin with a mouth that opens, teeth, eyes, pores and fins. `act` opens the jaws. */
export const X: P3 = [1, 0, 0], TAU = Math.PI * 2, IVORY: P3 = [0.85, 0.78, 0.6], GUMS: P3 = [0.5, 0.25, 0.22], THROAT: P3 = [0.17, 0.05, 0.045];
export type Fn = (t: number) => number;
export const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add = (a: P3, b: P3, n = 1): P3 => [a[0] + b[0] * n, a[1] + b[1] * n, a[2] + b[2] * n], times = (a: P3, n: number): P3 => [a[0] * n, a[1] * n, a[2] * n], unit = (a: P3): P3 => times(a, 1 / (Math.hypot(...a) || 1)), cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const bump = (x: number, w: number) => Math.exp(-((x / w) ** 2)), many = (k: Kit, n: number, least = 4) => Math.max(least, Math.round(n * k.detail));
/** The graphics card takes near black for eyes and horn and makes it shine, so skin stays above that. */
export const matt = (c: P3): P3 => { const m = (c[0] + c[1] + c[2]) / 3; return m < 0.08 ? add(c, [1, 1, 1], 0.08 - m) : c; };
/** A flowing outline through points: share of the way back, and the size there. */
export const flow = (...p: [number, number][]): Fn => {
  const n = p.length, slope = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (t) => { let i = 0; while (i < n - 2 && t > p[i + 1][0]) i++; const [a, b] = [p[i], p[i + 1]], w = b[0] - a[0], u = clamp((t - a[0]) / w), v = 1 - u; return a[1] * v * v * (1 + 2 * u) + b[1] * u * u * (3 - 2 * u) + slope[i] * w * u * v * v - slope[i + 1] * w * u * u * v; };
};

export interface Fish {
  /** 0 to 1: how far the rays of its fins are hidden under smooth skin. */ silky?: number;
  /** Heights above and below the line of the mouth, half the width, and the height of that line. */ top: Fn; bot: Fn; wide: Fn; mid: Fn; long: number; /** How far back the snout is rounded off. */ blunt: number;
  /** Where the jaw joint is, where the gill cover ends, how far the lower jaw drops, how far the snout rises, and how high the roof of the mouth is. */ jaw: number; gill: number; open: number; raise: number; roof: number; /** How far the snout reaches beyond the lower jaw. */ over?: number;
  /** Rows of scales from gill cover to tail, and scales around. */ rows: number; round: number; slant?: number; /** Diamond scales, not round ones. */ diamond?: boolean; edge: number; /** Points along and across one scale: 3 for an animal that fills the screen. */ mesh?: number; sway: Fn; /** A shark: no gill cover, so no edge behind the head. */ sleek?: boolean; /** No scales: smooth skin, or plates of bone that `skull` paints and `carve` shapes all the way back. */ bare?: boolean;
  /** Colour by the share of the way back, by the place around (0 on the back, 0.5 and -0.5 on the belly). */ skin: (t: number, a: number) => P3; /** Ditto for the bones of the head, laid over it. */ skull?: (t: number, a: number, c: P3) => P3; /** Height of the head's surface over its plain outline. */ carve?: (t: number, a: number) => number;
}
export const zAt = (f: Fish, t: number) => 0.5 - f.long * t, tAt = (f: Fish, z: number) => (0.5 - z) / f.long, tip = (f: Fish, t: number) => { const u = clamp(1 - t / f.blunt); return Math.sqrt(Math.max(0, 1 - u ** 2.3)); };
export const lift = (f: Fish, t: number) => -f.raise * (1 - smooth(f.jaw * 0.72, f.gill, t)), hinge = (f: Fish): P3 => [0, f.mid(f.jaw), zAt(f, f.jaw)];
/** Anything added through this bends with the body where it stands. */
export const put = (k: Kit, f: Fish, nu: number, nv: number, at: (u: number, v: number) => P3, o: Part) => k.surface(nu, nv, at, { ...o, side: (u, v) => f.sway(tAt(f, at(u, v)[2])) });
/** The rear edge of the gill cover bulges back half way down. */
export const flap = (f: Fish, t: number, a: number) => 0.02 * (f.sleek ? 0 : 1) * bump(Math.abs(a) * 2 - 0.5, 0.3) * smooth(f.jaw * 0.55, f.gill, t) * (1 - smooth(f.gill, f.gill + 0.14, t));
export const flank = (f: Fish, t: number, a: number): P3 => { const c = Math.cos(a * TAU), r = tip(f, t); return [Math.sin(a * TAU) * f.wide(t) * r, f.mid(t) + (c > 0 ? f.top(t) : f.bot(t)) * c * r, zAt(f, t) - flap(f, t, a)]; };
/** Keeps a pattern from running together at the point of the snout. */
export const taper = (t: number) => Math.sqrt(clamp(t / 0.09));
/** The scale that covers a point: each lies over the front of those behind it, a row half a scale out of step with the next. `d` is the way to its free rear edge. */
export const scale = (p: number, c: number, slant: number, diamond = false): { d: number; row: number; col: number } => { p += c * slant; for (let i = Math.floor(p) - 1; ; i++) { const x = c + i / 2, e = (x - Math.floor(x)) * 2 - 1, d = i + (diamond ? 0.62 - 0.5 * Math.abs(e) : 0.8 * Math.sqrt(1 - 0.92 * e * e)) - p; if (d > 0) return { d, row: i, col: Math.floor(x) + 0.5 - i / 2 }; } };

/** The body in one skin, from the roof of the mouth to the root of the tail, then the lower jaw with its floor, the folds at the corners of the mouth, and the lips. */
export function trunk(k: Kit, f: Fish, head = 34): void {
  const ridge = (d: number) => Math.exp(-d * 2) * smooth(0, 0.3, d), M = f.mesh ?? 2, per = Math.round(M * k.detail), fine = per >= 2, nh = many(k, head, 9), nb = fine ? f.rows * per : Math.round(f.rows * 0.8), nv = 4 * Math.round((fine ? f.round * per : 16) / 4), n = nh + nb, J = f.jaw, G = f.gill, O = f.over ?? 0, H = hinge(f);
  const share = (u: number): [number, number] => { const i = u * n; if (i < nh) return [G * (i / nh) ** 1.35, -1]; const s = (i - nh) / nb; return [lerp(G, 1, 1 - (1 - s) ** 1.12), s * f.rows]; }, back = (row: number) => lerp(G, 1, 1 - (1 - clamp(row / f.rows)) ** 1.12), around = (v: number) => (v > 0.5 ? v - 1 : v);
  const open = (t: number) => 1 - smooth(J - 0.03, G + 0.004, t), cover = (t: number) => (f.sleek ? 1 : t < G ? 1 + 0.03 * smooth(G - 0.09, G - 0.014, t) - 0.03 * smooth(G - 0.012, G, t) : 1 - 0.02 * smooth(G, G + 0.004, t) * (1 - smooth(G, G + 0.04, t)));
  put(k, f, n, nv, (u, v) => {
    const [t, p] = share(u), a = around(v), c = Math.cos(a * TAU), q = flank(f, t, a), m = f.mid(t), o = open(t); let w = cover(t);
    if (p < 0 || f.bare) w += (f.carve?.(t, a) ?? 0) * (c > -0.1 || t > G ? 1 : 0); else if (fine) w += ((f.edge * ridge(scale(p, a * f.round, f.slant ?? 0, f.diamond).d)) / (f.wide(t) + 0.012)) * smooth(0, 1.5, p) * smooth(f.rows, f.rows - 3, p);
    if (c < -0.008) { /* a hair past the edge still counts as outside, so that the edge is lit as part of the cheek */ const x = q[0] / (f.wide(t) * tip(f, t) + 1e-6), under = 1 - 0.1 * (1 - smooth(G, G + 0.02, t)) * smooth(0, -0.3, c); return [q[0] * lerp(w * under, 0.965, o), m + lerp((q[1] - m) * w * (1 - 0.05 * (1 - smooth(G, G + 0.02, t))), f.roof * smooth(O - 0.001, O + 0.04, t + (O ? 0 : 1)) * (1 - smooth(J - 0.02, J, t)) * f.top(t) * tip(f, t) * Math.sqrt(1 - x * x), o), q[2]]; }
    return [q[0] * w, m + (q[1] - m) * w, q[2]];
  }, {
    color: (u, v) => {
      const [t, p] = share(u), a = around(v), c = Math.cos(a * TAU); if (c < -0.02 && t > O + 0.004 && open(t) > 0.12 && (t < J + 0.01 || c < -0.5)) return mix3(mix3(GUMS, [0.36, 0.16, 0.14], Math.sin(t * 700) ** 2 * 0.5), THROAT, smooth(J * 0.3, J * 0.95, t));
      if (p < 0) return matt(times(f.skull ? f.skull(t, a, f.skin(t, a)) : f.skin(t, a), (1 - (f.sleek ? 0 : fine ? 0.55 : 0.2) * smooth(G - 0.009, G, t)) * (c < -0.02 && open(t) > 0.05 ? 0.4 : 1))); if (f.bare) return matt(times(f.skull ? f.skull(t, a, f.skin(t, a)) : f.skin(t, a), lerp(f.sleek ? 1 : 0.45, 1, smooth(0, 1.6, p)))); if (!fine) return times(f.skin(t, a), ((Math.round(u * n) + Math.round(v * nv)) % 2 ? 1.02 : 0.84) * lerp(0.88, 1, smooth(0, 1.6, p)));
      const s = scale(p, a * f.round, f.slant ?? 0, f.diamond), own = fbm(s.row * 3.7, s.col * 5.3, 1, 3), line = Math.abs(Math.abs(s.col) - Math.round(f.round * 0.235)) < 0.51 ? bump(s.d - 0.55, 0.28) : 0, fade = smooth(0, 1.2, p);
      return matt(times(f.skin(back(s.row - (f.slant ?? 0) * s.col + 0.5), s.col / f.round), lerp(0.5, 1, smooth(0, 1.6, p)) * lerp(1, (0.8 + 0.4 * own) * (1.16 - 0.62 * smooth(0.45, 1.25, s.d) - 0.3 * bump(s.d, 0.12)), fade) * (1 - 0.6 * line)));
    }, thin: (u) => 0.02 + 0.12 * share(u)[0], pivot: H, axis: X, act: (u) => lift(f, share(u)[0]),
  });
  // The lower jaw: its outer half, and back again over the floor of the mouth. It turns about the joint, and its skin gives way behind that.
  const turn = (t: number, down: number) => f.open * (1 - smooth(J - 0.005 - 0.45 * J * down, G, t)), T = (u: number) => O + (G - 0.002 - O) * u ** 1.4, nj = many(k, 17 + 7 * M, 12), rim = Math.round(nj * 0.62) / nj, outer = (v: number) => v <= rim + 1.5e-3;
  put(k, f, many(k, 13 + 5 * M, 8), nj, (u, v) => {
    const t = T(u), r = tip(f, t - O), m = f.mid(t), w = f.wide(t) * r * cover(t), z = zAt(f, t); if (outer(v)) { const q = ((v / rim) - 0.5) * Math.PI; const low = Math.max(0, Math.cos(q)); return [Math.sin(q) * w * (1 - 0.05 * (1 - low) ** 4 * smooth(J, J + 0.015, t)), m - 0.0012 - (low ** 0.9 + Math.min(0, Math.cos(q))) * f.bot(t) * r * (cover(t) - (f.sleek ? 0 : 0.045) * smooth(G - 0.013, G - 0.002, t)), z - flap(f, t, 0.5 - low * 0.25)]; }
    const x = 1 - ((v - rim) / (1 - rim)) * 2, e = Math.sqrt(Math.max(0, 1 - x * x)); return [x * w * 0.985, m - 0.0012 - f.bot(t) * r * lerp(0.62 * Math.min(1, e * 1.5) - 0.2 * bump(x, 0.42) * smooth(0.02, 0.09, t), 0.8 * e, smooth(J + 0.005, G - 0.012, t)), z];
  }, { color: (u, v) => { const t = T(u); if (!outer(v)) return mix3(mix3(GUMS, [0.56, 0.3, 0.27], bump((v - rim) / (1 - rim) - 0.5, 0.2)), THROAT, smooth(J * 0.45, J * 1.02, t)); const a = 0.25 + (v / rim) * 0.5, b = a > 0.5 ? a - 1 : a, c = f.skin(t, b); return matt(times(f.skull ? f.skull(t, b, c) : c, 1 - (f.sleek ? 0 : 0.55) * smooth(G - 0.009, G, t))); }, thin: 0.05, pivot: H, axis: X, act: (u, v) => turn(T(u), outer(v) ? Math.max(0, Math.cos((v / rim - 0.5) * Math.PI)) : Math.sqrt(Math.max(0, 1 - (1 - ((v - rim) / (1 - rim)) * 2) ** 2))) });
  // Skin folded between the jaws at the corner of the mouth, and the lips.
  both((s) => put(k, f, many(k, 6, 3), many(k, 8, 4), (u, v) => { const t = lerp(J - 0.05, J + 0.006, u); return [s * f.wide(t) * (0.965 - 0.05 * Math.sin(v * Math.PI)), f.mid(t) + 0.005 - 0.011 * v, zAt(f, t)]; }, { color: (_, v) => mix3([0.34, 0.16, 0.14], [0.22, 0.09, 0.08], Math.sin(v * Math.PI)), thin: 0.3, pivot: H, axis: X, act: (u, v) => lerp(lift(f, lerp(J - 0.05, J + 0.006, u)), f.open, smooth(0.05, 0.95, v)) }));
  if (k.detail >= 0.6) for (const low of [0, 1]) { const run = (u: number): [number, number] => { const e = u * 2 - 1; const from = low ? O : 0; return [from + Math.max(0.0006, (J - from) * Math.abs(e) ** 1.7), Math.sign(e)]; }, thick = 0.03 * f.top(J * 0.5);
    put(k, f, many(k, 32, 12), many(k, 5, 4), (u, v) => { const [t, s] = run(u), q = v * TAU, r = thick * lerp(0.95, 0.5, t / J), b = tip(f, low ? t - O : t); return [s * (f.wide(t) * b * (low ? 0.97 : 0.985) + Math.cos(q) * r), f.mid(t) + (low ? -1 : 1) * r * 0.75 + Math.sin(q) * r, zAt(f, t) + Math.cos(q) * r * smooth(0.03, 0, t)]; }, { color: (u) => { const [t, s] = run(u); return mix3(times(f.skin(t, s * 0.25), 0.8), [0.3, 0.2, 0.15], 0.15); }, thin: 0.1, pivot: H, axis: X, act: (u) => (low ? f.open : lift(f, run(u)[0])) }); }
}
/** A tooth or tusk along a few points. */
export const tooth = (k: Kit, f: Fish, p: P3[], r: number, o: Partial<Part>, steps = 3, sides = 5, root: P3 = [0.62, 0.45, 0.33]) => k.tube(p, (t) => r * Math.max(0.05, 1 - t ** 1.6), { color: (t) => mix3(root, IVORY, smooth(0, 0.35, t)), side: f.sway(tAt(f, p[0][2])), ...o }, steps, sides);
/** A row of teeth along both jaws, larger and smaller in turn. */
export function teeth(k: Kit, f: Fish, n: number, long: number, from = 0.012): void {
  if (k.detail < 0.6) return; const H = hinge(f); both((s) => { for (const low of [0, 1]) for (let i = 0; i < n; i++) { const t = lerp(from + low * (f.over ?? 0), f.jaw - 0.03, ((i + low * 0.5) / n) ** 1.1), big = long * lerp(1.15, 0.55, i / n) * (0.75 + 0.45 * ((i * 7 + low * 3) % 5) / 4), up = low ? 1 : -1, x = s * f.wide(t) * tip(f, low ? t - (f.over ?? 0) : t) * 0.92, y = f.mid(t) - up * 0.003, z = zAt(f, t); tooth(k, f, [[x, y, z], [x * 0.97, y + up * big * 0.55, z], [x * 0.9, y + up * big, z - big * 0.25]], big * 0.17, { pivot: H, axis: X, act: low ? f.open : lift(f, t) }, 3, 4); } });
}
/** An eye in its socket: a wet black pupil, an iris with fine streaks, and a lid of skin round it. */
export function eye(k: Kit, f: Fish, t: number, a: number, r: number, iris: P3, forward = 0.12, deep = 0.4, pupil = 0.5, lid = 1): void {
  both((s) => {
    const p = flank(f, t, s * a), e = 0.004, u1 = flank(f, t, s * a + e), u0 = flank(f, t, s * a - e), n = unit([s * Math.abs(u1[1] - u0[1]), Math.abs(u1[0] - u0[0]) * (u1[1] + u0[1] > 2 * f.mid(t) ? 1 : -1), forward * Math.hypot(u1[0] - u0[0], u1[1] - u0[1])]), A = unit(cross(n, [0, 0, 1])), B = cross(n, A), c = add(p, n, -r * deep), o = { pivot: hinge(f), axis: X, act: lift(f, t) };
    const on = (w: number, h: number, q: number): P3 => add(add(add(c, n, h), A, Math.cos(q) * w), B, Math.sin(q) * w);
    put(k, f, many(k, 11, 5), many(k, 16, 8), (u, v) => { const g = 0.02 + u * 1.7; return on(Math.sin(g) * r, Math.cos(g) * r, v * TAU); }, { ...o, color: (u, v) => { const g = u * 1.7; return g < pupil ? [0.012, 0.012, 0.014] : g > 1.12 ? [0.02, 0.018, 0.016] : mix3(times(iris, 0.7 + 0.5 * Math.abs(Math.sin(v * 53) * Math.sin(v * 31 + 1))), times(iris, 0.35), smooth(0.8, 1.12, g)); } });
    // The lid grows out of the skin round the eye.
    const near = (w: number, q: number): [number, number, P3] => { const [, y, z] = on(w, 0, q), t2 = clamp(tAt(f, z)), a2 = (s * Math.acos(clamp((y - f.mid(t2)) / (f.top(t2) * tip(f, t2)), -0.1, 0.995))) / TAU; return [t2, a2, flank(f, t2, a2)]; };
    put(k, f, many(k, 6, 3), many(k, 18, 8), (u, v) => add(near(r * lerp(0.84, 1.65, u), v * TAU)[2], n, r * (0.1 + 0.3 * lid * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5) - (0.14 + 0.3 * lid) * smooth(0.3, 1, u))), { ...o, color: (u, v) => { const [t2, a2] = near(r * lerp(0.84, 1.65, u), v * TAU), c = f.skin(t2, a2); return matt(times(f.skull ? f.skull(t2, a2, c) : c, lerp(0.35, 1, smooth(0, 0.4, u)))); } });
  });
}

/** Pits and pores of the skin, each a small dark bowl with a rim: place, half length, half width, and how proud the rim stands. */
export function pore(k: Kit, f: Fish, t: number, a: number, long: number, wide: number, rim: number, ink: P3 = [0.1, 0.075, 0.06], nu = 3, nv = 7): void {
  if (k.detail < 0.6) return; const round = TAU * Math.max(0.01, (f.wide(t) + f.top(t)) * 0.5 * tip(f, t)), low = a > 0.25 || a < -0.25, place = (u: number, v: number): [number, number] => [clamp(t + (Math.cos(v * TAU) * long * u) / f.long, 0.001), a + (Math.sin(v * TAU) * wide * u) / round];
  put(k, f, many(k, nu, 2), many(k, nv, 5), (u, v) => { const [t2, a2] = place(u, v), p = flank(f, t2, a2), g = 1 + (f.carve?.(t2, a2) ?? 0) + (t2 < f.gill ? 0.03 * smooth(f.gill - 0.09, f.gill - 0.014, t2) : 0), m = f.mid(t2), h = 0.0008 + rim * bump(u - 0.68, 0.24) - 0.0012 * smooth(0.8, 1, u), n = unit([p[0], p[1] - m, 0.0001]); return [p[0] * g + n[0] * h, m + (p[1] - m) * g + n[1] * h, p[2]]; },
    { color: (u, v) => { const [t2, a2] = place(u, v), c = f.skin(t2, a2); return mix3(ink, matt(times(f.skull ? f.skull(t2, a2, c) : c, 0.9)), smooth(0.4, 0.75, u)); }, pivot: hinge(f), axis: X, act: low ? f.open : lift(f, t) });
}

/** Marks the colour of a fin as belonging to one of clear skin over fine, loose rays with a worn edge, where the usual fin is ribbed like a fan. */
export const sheer = (tint: Web['tint']): Web['tint'] => Object.assign((s: number, v: number) => tint(s, v), { sheer: true });
export interface Web { rays: number; root: (s: number) => P3; way: (s: number) => P3; reach: Fn; tint: (s: number, v: number) => P3; across?: P3; cup?: number; o?: Partial<Part>; rows?: number }
/** The rayed part of a fin: thin skin over fine jointed rays that fork half way out. */
export function web(k: Kit, f: Fish, w: Web): void {
  if ((w.tint as { sheer?: boolean }).sheer) { veil(k, f, w); return; }
  const per = Math.round(2 * k.detail), n = per >= 2 ? w.rays * per : Math.max(8, Math.round(w.rays * 0.6)), N = w.across ?? X, q = f.silky ?? 0, ray = (s: number, v: number) => (per < 2 ? 0.5 : 0.5 + 0.5 * Math.cos(s * w.rays * TAU) * (1 - 0.35 * smooth(0.5, 0.8, v)));
  put(k, f, n, many(k, w.rows ?? 4, 3), (s, v) => { const L = w.reach(s) * v; return add(add(w.root(s), w.way(s), L * (1 + 0.035 * (1 - 0.85 * q) * (ray(s, 0) - 1) * v + q * 0.03 * Math.sin(s * 23 + 1.3) * Math.sin(s * 9.7) * v)), N, (w.cup ?? 0) * Math.sin(v * 2.2) * w.reach(s) + 0.0011 * (1 - 0.6 * q) * (ray(s, v) - 0.5) * (1 - 0.7 * v)); },
    { color: (s, v) => { const c = w.tint(s, v), r = ray(s, v), joint = 1 - 0.14 * Math.pow(Math.abs(Math.sin(v * 24)), 6); return mix3(times(c, lerp(0.52, 0.8 + 0.1 * Math.sin(s * 31) * Math.sin(s * 13.7), q)), times(c, lerp(1.18, 1.03, q) * (1 - (1 - joint) * (1 - q))), r); }, thin: (_, v) => 0.25 + 0.55 * v, ...w.o });
}
/** A fin of clear skin: each ray splits twice on its way out and ends a little before or beyond its neighbours, and the skin between them is nicked and wavy at the edge. */
function veil(k: Kit, f: Fish, w: Web): void {
  const N = w.across ?? X, near = k.detail >= 0.6, n = near ? many(k, w.rays * 5) : Math.max(8, Math.round(w.rays * 0.8)), own = (i: number, j: number) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
  const rays = (s: number, v: number): number => { let m = 0; for (const [fold, from] of [[1, 0], [2, 0.38], [4, 0.72]] as const) { const x = s * w.rays * fold, d = Math.abs(x - Math.round(x)) / fold; m = Math.max(m, bump(d, 0.13 / fold ** 0.55) * smooth(from - 0.12, from + 0.12, v) * (1 - 0.45 * v)); } return m; };
  const edge = (s: number) => { const x = s * w.rays, i = Math.floor(x), q = x - i, a = own(i, 1), b = own(i + 1, 1); return 1 - 0.07 * lerp(a, b, smooth(0, 1, q)) - 0.05 * Math.sin(q * Math.PI) ** 2 - 0.09 * smooth(0.86, 0.95, own(i, 7)) * Math.sin(q * Math.PI); };
  put(k, f, n, many(k, (w.rows ?? 4) * 2, 3), (s, v) => { const L = w.reach(s) * v * lerp(1, edge(s), v ** 2), wave = near ? 0.035 * v * v * Math.sin(s * 15 + 1.7 * Math.sin(s * 7)) * w.reach(s) : 0; return add(add(w.root(s), w.way(s), L), N, (w.cup ?? 0) * Math.sin(v * 2.2) * w.reach(s) + wave + (near ? 0.0012 * rays(s, v) * (1 - 0.7 * v) : 0)); },
    { color: (s, v) => { const c = w.tint(s, v), r = near ? rays(s, v) : 0.4; return mix3(c, times(c, 0.5), r * 0.8); }, thin: (s, v) => 0.35 + 0.6 * v * (1 - 0.5 * (near ? rays(s, v) : 0)), ...w.o });
}
export interface Limb { at: P3; out: P3; back: P3; /** Length, half width and half thickness of the fleshy part. */ long: number; wide: number; thick: number; rays: number; /** Angles of the first and last ray from the way out. */ fan: [number, number]; reach: Fn; flesh: (u: number, q: number) => P3; tint: (s: number, v: number) => P3; swing?: number; lag?: number; cup?: number; rough?: number }
/** A fleshy fin: a scaly arm of muscle, and rays round its edge. */
export function limb(k: Kit, f: Fish, w: Limb): void {
  const N = unit(cross(w.out, w.back)), o: Partial<Part> = w.swing ? { pivot: w.at, axis: [0.35 * w.back[0], 1, 0.5], swing: w.swing, lag: w.lag ?? 0 } : {}, half = (u: number) => w.wide * (0.72 + 0.5 * Math.sin(u * 2.3)) * Math.sqrt(Math.max(0, 1 - clamp(u) ** 3.2)), bent = (u: number): P3 => add(add(w.at, w.out, u * w.long), w.back, w.long * 0.16 * u * u);
  put(k, f, many(k, 9, 5), many(k, 10, 6), (u, v) => { const x = lerp(-0.25, 1, u), q = v * TAU, r = 1 + (w.rough ?? 0.03) * Math.sin(u * 40 + Math.cos(q * 5) * 1.4) * smooth(1, 0.7, u); return add(add(bent(x), w.back, Math.cos(q) * half(x) * r), N, Math.sin(q) * w.thick * (half(x) / w.wide) * r); }, { color: (u, v) => w.flesh(u, v), thin: 0.05, ...o });
  web(k, f, { rays: w.rays, across: N, cup: w.cup, o, reach: w.reach, tint: w.tint, root: (s) => { const e = s * 2 - 1, x = lerp(0.12, 0.95, 1 - Math.abs(e) ** 1.7); return add(bent(x), w.back, Math.sign(e) * half(x) * 0.82 * Math.min(1, Math.abs(e) * 2.2)); }, way: (s) => { const g = lerp(w.fan[0], w.fan[1], s); return add(times(w.out, Math.cos(g)), w.back, Math.sin(g)); } });
}
/** A fin along the back (`up` 1) or belly (-1), from share `a` to `b` of the way back. `lean` is how far the first and the last ray lie back, in radians. */
export function sail(k: Kit, f: Fish, a: number, b: number, up: 1 | -1, reach: Fn, lean: [number, number], rays: number, tint: Web['tint']): void {
  web(k, f, { rays, reach, tint, root: (s) => { const t = lerp(a, b, s); return [0, f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * 0.9, zAt(f, t)]; }, way: (s) => { const g = lerp(lean[0], lean[1], s); return [0, up * Math.cos(g), -Math.sin(g)]; } });
}

/** A tail fin that runs round the pointed end of the body, from share `from` of the way back. `spread` is how far its first rays stand off the line of the body, in radians. */
export function rudder(k: Kit, f: Fish, from: number, up: number, down: number, spread: number, rays: number, tint: Web['tint'], tuft = 0.012, waist = 0.12, tilt = 0): void {
  web(k, f, { rays, tint, rows: 6, root: (s) => { const e = s * 2 - 1, t = lerp(0.995, from, Math.abs(e) ** 1.25); return [0, f.mid(t) - Math.sign(e) * (e < 0 ? f.top(t) : f.bot(t)) * 0.85 * Math.min(1, Math.abs(e) * 6), zAt(f, t)]; }, way: (s) => { const g = (s * 2 - 1) * spread - tilt; return [0, -Math.sin(g), -Math.cos(g)]; },
    reach: (s) => { const e = s * 2 - 1, b = Math.abs(e); return lerp(up, down, smooth(-0.15, 0.15, e)) * Math.sqrt(Math.max(0.02, 1 - b ** 3.4)) * (1 - waist * bump(e, 0.2)) + tuft * bump(e, 0.07); } });
}
/** The outline of a rayed fin: how high, where it is highest, and how much of that is left at its rear. */
export const leaf = (high: number, front: number, rear: number): Fn => (s) => high * Math.pow(clamp(s / front), 0.6) * lerp(1, rear, smooth(front, 1, s)), oar = (high: number): Fn => (u) => high * Math.pow(Math.sin(Math.PI * clamp(0.12 + 0.8 * u)), 0.55);
/** Skin over the muscle of a fin, with small scales. */
export const flesh = (f: Fish, t: number, a: number) => (u: number, v: number): P3 => matt(times(f.skin(t + u * 0.07, a + Math.sin(v * TAU) * 0.03), 0.82 + 0.22 * Math.abs(Math.sin(u * 24 + Math.floor(v * 10)))));
/** A pair of fleshy fins low on the sides. */
export function arms(k: Kit, f: Fish, t: number, a: number, o: { long: number; wide: number; thick: number; rays: number; reach: number; out: P3; back?: P3; fan?: [number, number]; tint: Web['tint']; swing?: number; lag?: number; cup?: number }): void {
  both((s) => { const p = flank(f, t, s * a), b = o.back ?? [-0.45, -0.05, -0.88]; limb(k, f, { ...o, at: [p[0] * 0.86, p[1], p[2]], out: unit([s * o.out[0], o.out[1], o.out[2]]), back: unit([s * b[0], b[1], b[2]]), fan: o.fan ?? [-0.35, 1.25], reach: oar(o.reach), flesh: flesh(f, t, s * a * 0.95), swing: s * (o.swing ?? 0.18), lag: (o.lag ?? 0) + (s > 0 ? 0 : 0.6), cup: s * (o.cup ?? 0.06) }); });
}
/** A single fleshy fin on the back or belly. */
export function keel(k: Kit, f: Fish, t: number, up: 1 | -1, o: { long: number; wide: number; thick: number; rays: number; reach: number; lean: number; fan?: [number, number]; tint: Web['tint'] }): void {
  limb(k, f, { ...o, at: [0, f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * 0.92, zAt(f, t)], out: [0, up * Math.cos(o.lean), -Math.sin(o.lean)], back: [0, -up * Math.sin(o.lean), -Math.cos(o.lean)], fan: o.fan ?? [-0.3, 1.2], reach: oar(o.reach), flesh: flesh(f, t, up > 0 ? 0.03 : 0.47) });
}
