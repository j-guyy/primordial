import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import type { Make } from './gogo.ts';
import { both, Kit, type P3, type Part } from './kit.ts';
import { mix3 } from './qujing.ts';

/** The lobe-finned and ray-finned fish of the Gogo reef, each one unit long with its head towards +z. `act` opens the jaws. No fossil here keeps its colour, so every colour is ours. */
const X: P3 = [1, 0, 0], TAU = Math.PI * 2, IVORY: P3 = [0.85, 0.78, 0.6], GUMS: P3 = [0.5, 0.25, 0.22], THROAT: P3 = [0.17, 0.05, 0.045];
type Fn = (t: number) => number;
const add = (a: P3, b: P3, n = 1): P3 => [a[0] + b[0] * n, a[1] + b[1] * n, a[2] + b[2] * n], times = (a: P3, n: number): P3 => [a[0] * n, a[1] * n, a[2] * n], unit = (a: P3): P3 => times(a, 1 / (Math.hypot(...a) || 1)), cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const bump = (x: number, w: number) => Math.exp(-((x / w) ** 2)), many = (k: Kit, n: number, least = 4) => Math.max(least, Math.round(n * k.detail));
/** The graphics card takes near black for eyes and horn and makes it shine, so skin stays above that. */
const matt = (c: P3): P3 => { const m = (c[0] + c[1] + c[2]) / 3; return m < 0.08 ? add(c, [1, 1, 1], 0.08 - m) : c; };
/** A flowing outline through points: share of the way back, and the size there. */
const flow = (...p: [number, number][]): Fn => {
  const n = p.length, slope = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (t) => { let i = 0; while (i < n - 2 && t > p[i + 1][0]) i++; const [a, b] = [p[i], p[i + 1]], w = b[0] - a[0], u = clamp((t - a[0]) / w), v = 1 - u; return a[1] * v * v * (1 + 2 * u) + b[1] * u * u * (3 - 2 * u) + slope[i] * w * u * v * v - slope[i + 1] * w * u * u * v; };
};

interface Fish {
  /** Heights above and below the line of the mouth, half the width, and the height of that line. */ top: Fn; bot: Fn; wide: Fn; mid: Fn; long: number; /** How far back the snout is rounded off. */ blunt: number;
  /** Where the jaw joint is, where the gill cover ends, how far the lower jaw drops, how far the snout rises, and how high the roof of the mouth is. */ jaw: number; gill: number; open: number; raise: number; roof: number; /** How far the snout reaches beyond the lower jaw. */ over?: number;
  /** Rows of scales from gill cover to tail, and scales around. */ rows: number; round: number; slant?: number; /** Diamond scales, not round ones. */ diamond?: boolean; edge: number; /** Points along and across one scale: 3 for an animal that fills the screen. */ mesh?: number; sway: Fn;
  /** Colour by the share of the way back, by the place around (0 on the back, 0.5 and -0.5 on the belly). */ skin: (t: number, a: number) => P3; /** Ditto for the bones of the head, laid over it. */ skull?: (t: number, a: number, c: P3) => P3; /** Height of the head's surface over its plain outline. */ carve?: (t: number, a: number) => number;
}
const zAt = (f: Fish, t: number) => 0.5 - f.long * t, tAt = (f: Fish, z: number) => (0.5 - z) / f.long, tip = (f: Fish, t: number) => { const u = clamp(1 - t / f.blunt); return Math.sqrt(Math.max(0, 1 - u ** 2.3)); };
const lift = (f: Fish, t: number) => -f.raise * (1 - smooth(f.jaw * 0.72, f.gill, t)), hinge = (f: Fish): P3 => [0, f.mid(f.jaw), zAt(f, f.jaw)];
/** Anything added through this bends with the body where it stands. */
const put = (k: Kit, f: Fish, nu: number, nv: number, at: (u: number, v: number) => P3, o: Part) => k.surface(nu, nv, at, { ...o, side: (u, v) => f.sway(tAt(f, at(u, v)[2])) });
/** The rear edge of the gill cover bulges back half way down. */
const flap = (f: Fish, t: number, a: number) => 0.02 * bump(Math.abs(a) * 2 - 0.5, 0.3) * smooth(f.jaw * 0.55, f.gill, t) * (1 - smooth(f.gill, f.gill + 0.14, t));
const flank = (f: Fish, t: number, a: number): P3 => { const c = Math.cos(a * TAU), r = tip(f, t); return [Math.sin(a * TAU) * f.wide(t) * r, f.mid(t) + (c > 0 ? f.top(t) : f.bot(t)) * c * r, zAt(f, t) - flap(f, t, a)]; };
/** Keeps a pattern from running together at the point of the snout. */
const taper = (t: number) => Math.sqrt(clamp(t / 0.09));
/** The scale that covers a point: each lies over the front of those behind it, a row half a scale out of step with the next. `d` is the way to its free rear edge. */
const scale = (p: number, c: number, slant: number, diamond = false): { d: number; row: number; col: number } => { p += c * slant; for (let i = Math.floor(p) - 1; ; i++) { const x = c + i / 2, e = (x - Math.floor(x)) * 2 - 1, d = i + (diamond ? 0.62 - 0.5 * Math.abs(e) : 0.8 * Math.sqrt(1 - 0.92 * e * e)) - p; if (d > 0) return { d, row: i, col: Math.floor(x) + 0.5 - i / 2 }; } };

/** The body in one skin, from the roof of the mouth to the root of the tail, then the lower jaw with its floor, the folds at the corners of the mouth, and the lips. */
function trunk(k: Kit, f: Fish, head = 34): void {
  const ridge = (d: number) => Math.exp(-d * 2) * smooth(0, 0.3, d), M = f.mesh ?? 2, per = Math.round(M * k.detail), fine = per >= 2, nh = many(k, head, 9), nb = fine ? f.rows * per : Math.round(f.rows * 0.8), nv = 4 * Math.round((fine ? f.round * per : 16) / 4), n = nh + nb, J = f.jaw, G = f.gill, O = f.over ?? 0, H = hinge(f);
  const share = (u: number): [number, number] => { const i = u * n; if (i < nh) return [G * (i / nh) ** 1.35, -1]; const s = (i - nh) / nb; return [lerp(G, 1, 1 - (1 - s) ** 1.12), s * f.rows]; }, back = (row: number) => lerp(G, 1, 1 - (1 - clamp(row / f.rows)) ** 1.12), around = (v: number) => (v > 0.5 ? v - 1 : v);
  const open = (t: number) => 1 - smooth(J - 0.03, G + 0.004, t), cover = (t: number) => (t < G ? 1 + 0.03 * smooth(G - 0.09, G - 0.014, t) - 0.03 * smooth(G - 0.012, G, t) : 1 - 0.02 * smooth(G, G + 0.004, t) * (1 - smooth(G, G + 0.04, t)));
  put(k, f, n, nv, (u, v) => {
    const [t, p] = share(u), a = around(v), c = Math.cos(a * TAU), q = flank(f, t, a), m = f.mid(t), o = open(t); let w = cover(t);
    if (p < 0) w += (f.carve?.(t, a) ?? 0) * (c > -0.1 ? 1 : 0); else if (fine) w += ((f.edge * ridge(scale(p, a * f.round, f.slant ?? 0, f.diamond).d)) / (f.wide(t) + 0.012)) * smooth(0, 1.5, p) * smooth(f.rows, f.rows - 3, p);
    if (c < -0.008) { /* a hair past the edge still counts as outside, so that the edge is lit as part of the cheek */ const x = q[0] / (f.wide(t) * tip(f, t) + 1e-6), under = 1 - 0.1 * (1 - smooth(G, G + 0.02, t)) * smooth(0, -0.3, c); return [q[0] * lerp(w * under, 0.965, o), m + lerp((q[1] - m) * w * (1 - 0.05 * (1 - smooth(G, G + 0.02, t))), f.roof * smooth(O - 0.001, O + 0.04, t + (O ? 0 : 1)) * (1 - smooth(J - 0.02, J, t)) * f.top(t) * tip(f, t) * Math.sqrt(1 - x * x), o), q[2]]; }
    return [q[0] * w, m + (q[1] - m) * w, q[2]];
  }, {
    color: (u, v) => {
      const [t, p] = share(u), a = around(v), c = Math.cos(a * TAU); if (c < -0.02 && t > O + 0.004 && open(t) > 0.12 && (t < J + 0.01 || c < -0.5)) return mix3(mix3(GUMS, [0.36, 0.16, 0.14], Math.sin(t * 700) ** 2 * 0.5), THROAT, smooth(J * 0.3, J * 0.95, t));
      if (p < 0) return matt(times(f.skull ? f.skull(t, a, f.skin(t, a)) : f.skin(t, a), (1 - (fine ? 0.55 : 0.2) * smooth(G - 0.009, G, t)) * (c < -0.02 && open(t) > 0.05 ? 0.4 : 1))); if (!fine) return times(f.skin(t, a), ((Math.round(u * n) + Math.round(v * nv)) % 2 ? 1.02 : 0.84) * lerp(0.88, 1, smooth(0, 1.6, p)));
      const s = scale(p, a * f.round, f.slant ?? 0, f.diamond), own = fbm(s.row * 3.7, s.col * 5.3, 1, 3), line = Math.abs(Math.abs(s.col) - Math.round(f.round * 0.235)) < 0.51 ? bump(s.d - 0.55, 0.28) : 0, fade = smooth(0, 1.2, p);
      return matt(times(f.skin(back(s.row - (f.slant ?? 0) * s.col + 0.5), s.col / f.round), lerp(0.5, 1, smooth(0, 1.6, p)) * lerp(1, (0.8 + 0.4 * own) * (1.16 - 0.62 * smooth(0.45, 1.25, s.d) - 0.3 * bump(s.d, 0.12)), fade) * (1 - 0.6 * line)));
    }, thin: (u) => 0.02 + 0.12 * share(u)[0], pivot: H, axis: X, act: (u) => lift(f, share(u)[0]),
  });
  // The lower jaw: its outer half, and back again over the floor of the mouth. It turns about the joint, and its skin gives way behind that.
  const turn = (t: number, down: number) => f.open * (1 - smooth(J - 0.005 - 0.45 * J * down, G, t)), T = (u: number) => O + (G - 0.002 - O) * u ** 1.4, nj = many(k, 17 + 7 * M, 12), rim = Math.round(nj * 0.62) / nj, outer = (v: number) => v <= rim + 1.5e-3;
  put(k, f, many(k, 13 + 5 * M, 8), nj, (u, v) => {
    const t = T(u), r = tip(f, t - O), m = f.mid(t), w = f.wide(t) * r * cover(t), z = zAt(f, t); if (outer(v)) { const q = ((v / rim) - 0.5) * Math.PI; const low = Math.max(0, Math.cos(q)); return [Math.sin(q) * w * (1 - 0.05 * (1 - low) ** 4 * smooth(J, J + 0.015, t)), m - 0.0012 - (low ** 0.9 + Math.min(0, Math.cos(q))) * f.bot(t) * r * (cover(t) - 0.045 * smooth(G - 0.013, G - 0.002, t)), z - flap(f, t, 0.5 - low * 0.25)]; }
    const x = 1 - ((v - rim) / (1 - rim)) * 2, e = Math.sqrt(Math.max(0, 1 - x * x)); return [x * w * 0.985, m - 0.0012 - f.bot(t) * r * lerp(0.62 * Math.min(1, e * 1.5) - 0.2 * bump(x, 0.42) * smooth(0.02, 0.09, t), 0.8 * e, smooth(J + 0.005, G - 0.012, t)), z];
  }, { color: (u, v) => { const t = T(u); if (!outer(v)) return mix3(mix3(GUMS, [0.56, 0.3, 0.27], bump((v - rim) / (1 - rim) - 0.5, 0.2)), THROAT, smooth(J * 0.45, J * 1.02, t)); const a = 0.25 + (v / rim) * 0.5, b = a > 0.5 ? a - 1 : a, c = f.skin(t, b); return matt(times(f.skull ? f.skull(t, b, c) : c, 1 - 0.55 * smooth(G - 0.009, G, t))); }, thin: 0.05, pivot: H, axis: X, act: (u, v) => turn(T(u), outer(v) ? Math.max(0, Math.cos((v / rim - 0.5) * Math.PI)) : Math.sqrt(Math.max(0, 1 - (1 - ((v - rim) / (1 - rim)) * 2) ** 2))) });
  // Skin folded between the jaws at the corner of the mouth, and the lips.
  both((s) => put(k, f, many(k, 6, 3), many(k, 8, 4), (u, v) => { const t = lerp(J - 0.05, J + 0.006, u); return [s * f.wide(t) * (0.965 - 0.05 * Math.sin(v * Math.PI)), f.mid(t) + 0.005 - 0.011 * v, zAt(f, t)]; }, { color: (_, v) => mix3([0.34, 0.16, 0.14], [0.22, 0.09, 0.08], Math.sin(v * Math.PI)), thin: 0.3, pivot: H, axis: X, act: (u, v) => lerp(lift(f, lerp(J - 0.05, J + 0.006, u)), f.open, smooth(0.05, 0.95, v)) }));
  if (k.detail >= 0.6) for (const low of [0, 1]) { const run = (u: number): [number, number] => { const e = u * 2 - 1; const from = low ? O : 0; return [from + Math.max(0.0006, (J - from) * Math.abs(e) ** 1.7), Math.sign(e)]; }, thick = 0.03 * f.top(J * 0.5);
    put(k, f, many(k, 32, 12), many(k, 5, 4), (u, v) => { const [t, s] = run(u), q = v * TAU, r = thick * lerp(0.95, 0.5, t / J), b = tip(f, low ? t - O : t); return [s * (f.wide(t) * b * (low ? 0.97 : 0.985) + Math.cos(q) * r), f.mid(t) + (low ? -1 : 1) * r * 0.75 + Math.sin(q) * r, zAt(f, t) + Math.cos(q) * r * smooth(0.03, 0, t)]; }, { color: (u) => { const [t, s] = run(u); return mix3(times(f.skin(t, s * 0.25), 0.8), [0.3, 0.2, 0.15], 0.15); }, thin: 0.1, pivot: H, axis: X, act: (u) => (low ? f.open : lift(f, run(u)[0])) }); }
}
/** A tooth or tusk along a few points. */
const tooth = (k: Kit, f: Fish, p: P3[], r: number, o: Partial<Part>, steps = 3, sides = 5, root: P3 = [0.62, 0.45, 0.33]) => k.tube(p, (t) => r * Math.max(0.05, 1 - t ** 1.6), { color: (t) => mix3(root, IVORY, smooth(0, 0.35, t)), side: f.sway(tAt(f, p[0][2])), ...o }, steps, sides);
/** A row of teeth along both jaws, larger and smaller in turn. */
function teeth(k: Kit, f: Fish, n: number, long: number, from = 0.012): void {
  if (k.detail < 0.6) return; const H = hinge(f); both((s) => { for (const low of [0, 1]) for (let i = 0; i < n; i++) { const t = lerp(from + low * (f.over ?? 0), f.jaw - 0.03, ((i + low * 0.5) / n) ** 1.1), big = long * lerp(1.15, 0.55, i / n) * (0.75 + 0.45 * ((i * 7 + low * 3) % 5) / 4), up = low ? 1 : -1, x = s * f.wide(t) * tip(f, low ? t - (f.over ?? 0) : t) * 0.92, y = f.mid(t) - up * 0.003, z = zAt(f, t); tooth(k, f, [[x, y, z], [x * 0.97, y + up * big * 0.55, z], [x * 0.9, y + up * big, z - big * 0.25]], big * 0.17, { pivot: H, axis: X, act: low ? f.open : lift(f, t) }, 3, 4); } });
}
/** An eye in its socket: a wet black pupil, an iris with fine streaks, and a lid of skin round it. */
function eye(k: Kit, f: Fish, t: number, a: number, r: number, iris: P3, forward = 0.12, deep = 0.4): void {
  both((s) => {
    const p = flank(f, t, s * a), e = 0.004, u1 = flank(f, t, s * a + e), u0 = flank(f, t, s * a - e), n = unit([s * Math.abs(u1[1] - u0[1]), Math.abs(u1[0] - u0[0]) * (u1[1] + u0[1] > 2 * f.mid(t) ? 1 : -1), forward * Math.hypot(u1[0] - u0[0], u1[1] - u0[1])]), A = unit(cross(n, [0, 0, 1])), B = cross(n, A), c = add(p, n, -r * deep), o = { pivot: hinge(f), axis: X, act: lift(f, t) };
    const on = (w: number, h: number, q: number): P3 => add(add(add(c, n, h), A, Math.cos(q) * w), B, Math.sin(q) * w);
    put(k, f, many(k, 11, 5), many(k, 16, 8), (u, v) => { const g = 0.02 + u * 1.7; return on(Math.sin(g) * r, Math.cos(g) * r, v * TAU); }, { ...o, color: (u, v) => { const g = u * 1.7; return g < 0.5 ? [0.012, 0.012, 0.014] : g > 1.12 ? [0.02, 0.018, 0.016] : mix3(times(iris, 0.7 + 0.5 * Math.abs(Math.sin(v * 53) * Math.sin(v * 31 + 1))), times(iris, 0.35), smooth(0.8, 1.12, g)); } });
    // The lid grows out of the skin round the eye.
    const near = (w: number, q: number): [number, number, P3] => { const [, y, z] = on(w, 0, q), t2 = clamp(tAt(f, z)), a2 = (s * Math.acos(clamp((y - f.mid(t2)) / (f.top(t2) * tip(f, t2)), -0.1, 0.995))) / TAU; return [t2, a2, flank(f, t2, a2)]; };
    put(k, f, many(k, 6, 3), many(k, 18, 8), (u, v) => add(near(r * lerp(0.84, 1.65, u), v * TAU)[2], n, r * (0.1 + 0.3 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5) - 0.44 * smooth(0.3, 1, u))), { ...o, color: (u, v) => { const [t2, a2] = near(r * lerp(0.84, 1.65, u), v * TAU), c = f.skin(t2, a2); return matt(times(f.skull ? f.skull(t2, a2, c) : c, lerp(0.35, 1, smooth(0, 0.4, u)))); } });
  });
}

/** Pits and pores of the skin, each a small dark bowl with a rim: place, half length, half width, and how proud the rim stands. */
function pore(k: Kit, f: Fish, t: number, a: number, long: number, wide: number, rim: number, ink: P3 = [0.1, 0.075, 0.06], nu = 3, nv = 7): void {
  if (k.detail < 0.6) return; const round = TAU * Math.max(0.01, (f.wide(t) + f.top(t)) * 0.5 * tip(f, t)), low = a > 0.25 || a < -0.25, place = (u: number, v: number): [number, number] => [clamp(t + (Math.cos(v * TAU) * long * u) / f.long, 0.001), a + (Math.sin(v * TAU) * wide * u) / round];
  put(k, f, many(k, nu, 2), many(k, nv, 5), (u, v) => { const [t2, a2] = place(u, v), p = flank(f, t2, a2), g = 1 + (f.carve?.(t2, a2) ?? 0) + (t2 < f.gill ? 0.03 * smooth(f.gill - 0.09, f.gill - 0.014, t2) : 0), m = f.mid(t2), h = 0.0008 + rim * bump(u - 0.68, 0.24) - 0.0012 * smooth(0.8, 1, u), n = unit([p[0], p[1] - m, 0.0001]); return [p[0] * g + n[0] * h, m + (p[1] - m) * g + n[1] * h, p[2]]; },
    { color: (u, v) => { const [t2, a2] = place(u, v), c = f.skin(t2, a2); return mix3(ink, matt(times(f.skull ? f.skull(t2, a2, c) : c, 0.9)), smooth(0.4, 0.75, u)); }, pivot: hinge(f), axis: X, act: low ? f.open : lift(f, t) });
}

interface Web { rays: number; root: (s: number) => P3; way: (s: number) => P3; reach: Fn; tint: (s: number, v: number) => P3; across?: P3; cup?: number; o?: Partial<Part>; rows?: number }
/** The rayed part of a fin: thin skin over fine jointed rays that fork half way out. */
function web(k: Kit, f: Fish, w: Web): void {
  const per = Math.round(2 * k.detail), n = per >= 2 ? w.rays * per : Math.max(8, Math.round(w.rays * 0.6)), N = w.across ?? X, ray = (s: number, v: number) => (per < 2 ? 0.5 : 0.5 + 0.5 * Math.cos(s * w.rays * TAU) * (1 - 0.35 * smooth(0.5, 0.8, v)));
  put(k, f, n, many(k, w.rows ?? 4, 3), (s, v) => { const L = w.reach(s) * v; return add(add(w.root(s), w.way(s), L * (1 + 0.035 * (ray(s, 0) - 1) * v)), N, (w.cup ?? 0) * Math.sin(v * 2.2) * w.reach(s) + 0.0011 * (ray(s, v) - 0.5) * (1 - 0.7 * v)); },
    { color: (s, v) => { const c = w.tint(s, v), r = ray(s, v), joint = 1 - 0.14 * Math.pow(Math.abs(Math.sin(v * 24)), 6); return mix3(times(c, 0.52), times(c, 1.18 * joint), r); }, thin: (_, v) => 0.25 + 0.55 * v, ...w.o });
}
interface Limb { at: P3; out: P3; back: P3; /** Length, half width and half thickness of the fleshy part. */ long: number; wide: number; thick: number; rays: number; /** Angles of the first and last ray from the way out. */ fan: [number, number]; reach: Fn; flesh: (u: number, q: number) => P3; tint: (s: number, v: number) => P3; swing?: number; lag?: number; cup?: number; rough?: number }
/** A fleshy fin: a scaly arm of muscle, and rays round its edge. */
function limb(k: Kit, f: Fish, w: Limb): void {
  const N = unit(cross(w.out, w.back)), o: Partial<Part> = w.swing ? { pivot: w.at, axis: [0.35 * w.back[0], 1, 0.5], swing: w.swing, lag: w.lag ?? 0 } : {}, half = (u: number) => w.wide * (0.72 + 0.5 * Math.sin(u * 2.3)) * Math.sqrt(Math.max(0, 1 - clamp(u) ** 3.2)), bent = (u: number): P3 => add(add(w.at, w.out, u * w.long), w.back, w.long * 0.16 * u * u);
  put(k, f, many(k, 9, 5), many(k, 10, 6), (u, v) => { const x = lerp(-0.25, 1, u), q = v * TAU, r = 1 + (w.rough ?? 0.03) * Math.sin(u * 40 + Math.cos(q * 5) * 1.4) * smooth(1, 0.7, u); return add(add(bent(x), w.back, Math.cos(q) * half(x) * r), N, Math.sin(q) * w.thick * (half(x) / w.wide) * r); }, { color: (u, v) => w.flesh(u, v), thin: 0.05, ...o });
  web(k, f, { rays: w.rays, across: N, cup: w.cup, o, reach: w.reach, tint: w.tint, root: (s) => { const e = s * 2 - 1, x = lerp(0.12, 0.95, 1 - Math.abs(e) ** 1.7); return add(bent(x), w.back, Math.sign(e) * half(x) * 0.82 * Math.min(1, Math.abs(e) * 2.2)); }, way: (s) => { const g = lerp(w.fan[0], w.fan[1], s); return add(times(w.out, Math.cos(g)), w.back, Math.sin(g)); } });
}
/** A fin along the back (`up` 1) or belly (-1), from share `a` to `b` of the way back. `lean` is how far the first and the last ray lie back, in radians. */
function sail(k: Kit, f: Fish, a: number, b: number, up: 1 | -1, reach: Fn, lean: [number, number], rays: number, tint: Web['tint']): void {
  web(k, f, { rays, reach, tint, root: (s) => { const t = lerp(a, b, s); return [0, f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * 0.9, zAt(f, t)]; }, way: (s) => { const g = lerp(lean[0], lean[1], s); return [0, up * Math.cos(g), -Math.sin(g)]; } });
}

/** A tail fin that runs round the pointed end of the body, from share `from` of the way back. `spread` is how far its first rays stand off the line of the body, in radians. */
function rudder(k: Kit, f: Fish, from: number, up: number, down: number, spread: number, rays: number, tint: Web['tint'], tuft = 0.012, waist = 0.12, tilt = 0): void {
  web(k, f, { rays, tint, rows: 6, root: (s) => { const e = s * 2 - 1, t = lerp(0.995, from, Math.abs(e) ** 1.25); return [0, f.mid(t) - Math.sign(e) * (e < 0 ? f.top(t) : f.bot(t)) * 0.85 * Math.min(1, Math.abs(e) * 6), zAt(f, t)]; }, way: (s) => { const g = (s * 2 - 1) * spread - tilt; return [0, -Math.sin(g), -Math.cos(g)]; },
    reach: (s) => { const e = s * 2 - 1, b = Math.abs(e); return lerp(up, down, smooth(-0.15, 0.15, e)) * Math.sqrt(Math.max(0.02, 1 - b ** 3.4)) * (1 - waist * bump(e, 0.2)) + tuft * bump(e, 0.07); } });
}
/** The outline of a rayed fin: how high, where it is highest, and how much of that is left at its rear. */
const leaf = (high: number, front: number, rear: number): Fn => (s) => high * Math.pow(clamp(s / front), 0.6) * lerp(1, rear, smooth(front, 1, s)), oar = (high: number): Fn => (u) => high * Math.pow(Math.sin(Math.PI * clamp(0.12 + 0.8 * u)), 0.55);
/** Skin over the muscle of a fin, with small scales. */
const flesh = (f: Fish, t: number, a: number) => (u: number, v: number): P3 => matt(times(f.skin(t + u * 0.07, a + Math.sin(v * TAU) * 0.03), 0.82 + 0.22 * Math.abs(Math.sin(u * 24 + Math.floor(v * 10)))));
/** A pair of fleshy fins low on the sides. */
function arms(k: Kit, f: Fish, t: number, a: number, o: { long: number; wide: number; thick: number; rays: number; reach: number; out: P3; back?: P3; fan?: [number, number]; tint: Web['tint']; swing?: number; lag?: number; cup?: number }): void {
  both((s) => { const p = flank(f, t, s * a), b = o.back ?? [-0.45, -0.05, -0.88]; limb(k, f, { ...o, at: [p[0] * 0.86, p[1], p[2]], out: unit([s * o.out[0], o.out[1], o.out[2]]), back: unit([s * b[0], b[1], b[2]]), fan: o.fan ?? [-0.35, 1.25], reach: oar(o.reach), flesh: flesh(f, t, s * a * 0.95), swing: s * (o.swing ?? 0.18), lag: (o.lag ?? 0) + (s > 0 ? 0 : 0.6), cup: s * (o.cup ?? 0.06) }); });
}
/** A single fleshy fin on the back or belly. */
function keel(k: Kit, f: Fish, t: number, up: 1 | -1, o: { long: number; wide: number; thick: number; rays: number; reach: number; lean: number; fan?: [number, number]; tint: Web['tint'] }): void {
  limb(k, f, { ...o, at: [0, f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * 0.92, zAt(f, t)], out: [0, up * Math.cos(o.lean), -Math.sin(o.lean)], back: [0, -up * Math.sin(o.lean), -Math.cos(o.lean)], fan: o.fan ?? [-0.3, 1.2], reach: oar(o.reach), flesh: flesh(f, t, up > 0 ? 0.03 : 0.47) });
}

/**
 * Onychodus jandemarrai. Known: one fish of 47 cm with a head of 10 cm, another of at least 60 cm; an oval body, loosely joined skull bones, thin round overlapping scales, a tail fin almost the same
 * above and below, a long second back fin that reaches along half of it, a large anal fin (Andrews, Long, Ahlberg, Barwick and Campbell, Transactions of the Royal Society of Edinburgh: Earth Sciences 96, 197-307, as told on Wikipedia; we have not read the paper itself), and two whorls of tusks at the
 * front of the lower jaw that fit into pits in the snout. Not preserved whole: the first back fin, the paired fins and the rear edge of the tail, which follow relatives. How far the jaws and tusks turn is our guess.
 */
function onychodus(k: Kit): Kit {
  const ochre: P3 = [0.5, 0.37, 0.17], rust: P3 = [0.33, 0.16, 0.085], dark: P3 = [0.115, 0.085, 0.065], pale: P3 = [0.7, 0.6, 0.42], moss: P3 = [0.3, 0.29, 0.17];
  const f: Fish = {
    top: flow([0, 0.026], [0.03, 0.04], [0.1, 0.061], [0.21, 0.079], [0.4, 0.083], [0.6, 0.069], [0.8, 0.041], [1, 0.004]), bot: flow([0, 0.022], [0.04, 0.034], [0.14, 0.05], [0.23, 0.066], [0.4, 0.078], [0.6, 0.064], [0.8, 0.036], [1, 0.004]), wide: flow([0, 0.034], [0.04, 0.043], [0.12, 0.058], [0.22, 0.064], [0.4, 0.06], [0.6, 0.044], [0.8, 0.022], [1, 0.003]), mid: flow([0, -0.012], [0.17, -0.018], [0.35, -0.004], [1, 0.004]),
    long: 0.955, blunt: 0.04, jaw: 0.172, gill: 0.228, open: 0.86, raise: 0.2, roof: 0.42, rows: 35, round: 16, edge: 0.0024, mesh: 3, sway: (t) => 0.014 + 0.085 * smooth(0.12, 1.1, t) ** 1.35,
    skin: (t, a) => {
      const x = Math.abs(a) * 2; a *= taper(t); const big = fbm(t * 9 + 3, a * 5 + 9, 3, 5), small = fbm(t * 38, a * 24 + 4, 2, 8), sad = Math.sin(t * 25 + 2.4 * fbm(t * 5, a * 4, 2, 40) - 1.2 * x) * 0.5 + 0.5;
      let c = mix3(ochre, moss, 0.75 * smooth(0.4, 0.68, fbm(t * 6, a * 4 + 20, 2, 12))); c = mix3(c, rust, 0.8 * smooth(0.42, 0.68, big)); c = mix3(c, dark, 0.85 * smooth(0.42, 0.85, sad * 0.6 + big * 0.55 - 0.1) * smooth(0.95, 0.55, x)); c = mix3(c, pale, 0.6 * smooth(0.6, 0.74, small));
      return mix3(times(c, lerp(0.62, 1.02, smooth(0, 0.5, x))), mix3(pale, c, 0.2), 0.85 * smooth(0.62, 0.9, x));
    },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, b = a * taper(t), line = Math.max(bump(t - 0.105 - 0.02 * x, 0.0035) * smooth(0.45, 0.4, x), bump(x - 0.33 + 0.5 * (t - 0.1), 0.011) * smooth(0.075, 0.1, t), bump(t - 0.165 + 0.06 * (x - 0.3), 0.0035) * smooth(0.3, 0.33, x) * smooth(0.52, 0.48, x), bump(x - 0.72, 0.01) * smooth(0.04, 0.08, t), bump(x - 0.93, 0.02) * smooth(0.02, 0.06, t)), pit = smooth(0.66, 0.8, fbm(t * 190, b * 95, 1, 31)); return times(c, 1 - 0.5 * line - 0.42 * pit); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.09 * bump(x - 0.33, 0.1) * bump(t - 0.05, 0.03) - 0.045 * bump(t - 0.105 - 0.02 * x, 0.006) * smooth(0.45, 0.35, x) - 0.05 * bump(x - 0.33 + 0.5 * (t - 0.1), 0.02) * smooth(0.075, 0.1, t) + 0.018 * (fbm(t * 60, a * 40, 2, 4) - 0.5); },
  };
  trunk(k, f, 38); eye(k, f, 0.062, 0.165, 0.0125, [0.55, 0.36, 0.1], 0.2, 0.46); teeth(k, f, 15, 0.0085, 0.006); both((s) => { pore(k, f, 0.022, s * 0.115, 0.0022, 0.003, 0.0008); pore(k, f, 0.04, s * 0.155, 0.0026, 0.0019, 0.0005); });
  // The tusks: three on each whorl. With the mouth shut they lie back in the pits of the snout; as it opens the whorl turns them up and forwards.
  const H = hinge(f), y = f.mid(0.03), W: P3 = [0, y - 0.013, zAt(f, 0.034)];
  both((s) => {
    const x = s * 0.0082, hub: P3 = [x, W[1], W[2]], o = { pivot: H, axis: X, act: f.open, knee: { at: hub, bend: () => 1, act: -1.5 } }, on = (g: number, r: number): P3 => [x + s * r * 0.12, hub[1] + Math.cos(g) * r, hub[2] - Math.sin(g) * r];
    put(k, f, many(k, 14, 6), many(k, 9, 5), (u, v) => { const g = lerp(-1.5, 1.9, u), q = v * TAU, r = 0.0078 * Math.sqrt(Math.max(0.02, 1 - Math.abs(u * 2 - 1) ** 3)); return add(on(g, 0.0062 + Math.cos(q) * r * 0.75), X, Math.sin(q) * r * 0.62); }, { color: (u) => mix3([0.55, 0.28, 0.24], [0.68, 0.48, 0.34], 0.5 + 0.5 * Math.sin(u * 20)), ...o });
    for (const [g, long] of [[-0.62, 0.019], [0.28, 0.0265], [1.12, 0.018]]) tooth(k, f, [on(g, 0.006), on(g + 0.2, 0.006 + long * 0.4), on(g + 0.5, 0.006 + long * 0.75), on(g + 0.95, 0.006 + long * 0.98)], 0.0042, o, 9, 7);
  });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 5 + 2, v * 3.2, 2, 21), c = mix3(mix3([0.5, 0.36, 0.18], rust, smooth(0.42, 0.55, b)), dark, 0.8 * smooth(0.56, 0.66, b)); return mix3(c, pale, 0.45 * smooth(0.86, 1, v)); };
  sail(k, f, 0.645, 0.86, 1, leaf(0.072, 0.35, 0.8), [0.75, 1.15], 22, fin); sail(k, f, 0.655, 0.83, -1, leaf(0.07, 0.35, 0.75), [0.75, 1.15], 19, fin);
  k.guess(() => {
    sail(k, f, 0.45, 0.545, 1, leaf(0.056, 0.4, 0.6), [0.7, 1.2], 12, fin);
    rudder(k, f, 0.83, 0.085, 0.085, 1.02, 46, fin); // the outline of its rear edge
    arms(k, f, 0.262, 0.335, { long: 0.078, wide: 0.021, thick: 0.0125, rays: 22, reach: 0.074, out: [0.72, -0.42, -0.55], back: [-0.5, -0.12, -0.85], tint: fin, swing: 0.2 });
    arms(k, f, 0.6, 0.4, { long: 0.045, wide: 0.0125, thick: 0.0075, rays: 16, reach: 0.045, out: [0.5, -0.55, -0.67], back: [-0.35, 0.05, -0.93], tint: fin, swing: 0.16, lag: 1.4, cup: 0.05 });
  }); return k;
}

/**
 * Griphognathus whitei. Known: a flattened head with a long, duck-like snout and the lower jaw tucked under it, a body that narrows from front to back, thick overlapping scales, the second back fin opposite the anal fin,
 * which sits close under the body (Campbell and Barwick 2002, museum.wa.gov.au). Pores and nerves of an electric sense filled the snout (overview of 2022, doi.org/10.1144/jgs2021-105). No length has been given in what we read, and the nearly whole body lacks its tail fin:
 * that, the first back fin and the outlines of the paired fins follow other early lungfish. The number and places of the pores drawn here are ours.
 */
function griphognathus(k: Kit): Kit {
  const slate: P3 = [0.3, 0.33, 0.31], sand: P3 = [0.55, 0.47, 0.33], ink: P3 = [0.13, 0.14, 0.14], pale: P3 = [0.78, 0.71, 0.56], O = 0.012;
  const f: Fish = {
    top: flow([0, 0.011], [0.04, 0.015], [0.1, 0.022], [0.16, 0.042], [0.24, 0.063], [0.38, 0.076], [0.6, 0.06], [0.8, 0.032], [1, 0.004]), bot: flow([0, 0.01], [0.04, 0.013], [0.1, 0.019], [0.16, 0.034], [0.25, 0.056], [0.4, 0.07], [0.6, 0.054], [0.8, 0.028], [1, 0.004]), wide: flow([0, 0.026], [0.035, 0.0385], [0.08, 0.036], [0.12, 0.04], [0.18, 0.055], [0.26, 0.061], [0.4, 0.056], [0.6, 0.04], [0.8, 0.02], [1, 0.003]), mid: flow([0, -0.022], [0.06, -0.019], [0.16, -0.02], [0.35, 0], [0.7, 0.004], [1, 0.034]),
    long: 0.95, blunt: 0.03, jaw: 0.163, gill: 0.248, open: 0.42, raise: 0, roof: 0.4, over: O, rows: 30, round: 14, edge: 0.0026, sway: (t) => 0.01 + 0.09 * smooth(0.2, 1.1, t) ** 1.4,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const net = fbm(t * 20 + 5, a * 12 + 2, 3, 51); let c = mix3(slate, sand, 0.85 * smooth(0.3, 0.62, x + 0.5 * (net - 0.5))); c = mix3(c, ink, 0.7 * smooth(0.52, 0.66, net) * smooth(0.85, 0.5, x)); c = mix3(c, [0.62, 0.53, 0.36], 0.5 * smooth(0.6, 0.72, fbm(t * 46, a * 26, 2, 55)) * smooth(0.2, 0.4, x)); return mix3(times(c, lerp(0.8, 1.04, smooth(0, 0.45, x))), pale, 0.85 * smooth(0.6, 0.85, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, bone = 0.5 + 0.5 * Math.sin(t * 160 + 3 * Math.sin(a * 40)); return times(c, 1 - 0.05 * bone - 0.45 * Math.max(bump(t - 0.205 - 0.03 * x, 0.004) * smooth(0.6, 0.5, x), bump(x - 0.2, 0.012) * smooth(0.13, 0.16, t), bump(x - 0.4 + 0.6 * (t - 0.17), 0.012) * smooth(0.165, 0.18, t))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.1 * bump(x - 0.36, 0.12) * bump(t - 0.15, 0.03) - 0.12 * bump(x, 0.18) * bump(t - 0.13, 0.04) - 0.05 * bump(t - 0.205 - 0.03 * x, 0.007) * smooth(0.6, 0.5, x); },
  };
  trunk(k, f, 26); eye(k, f, 0.153, 0.16, 0.0115, [0.5, 0.42, 0.22], 0.1, 0.42);
  both((s) => { for (let i = 0; i < 22; i++) { const row = i % 4, t = 0.007 + 0.006 * i + 0.001 * Math.sin(i * 5), a = 0.028 + row * 0.052 + 0.012 * Math.sin(i * 2.7), r = 0.0011 + 0.0006 * ((i * 5) % 3) / 2; if (t < 0.135) pore(k, f, t, s * a, r, r, 0.0003, [0.09, 0.075, 0.065], 2, 6); } });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 6 + 1, v * 3, 2, 61); return mix3(mix3([0.42, 0.37, 0.26], [0.17, 0.17, 0.15], 0.8 * smooth(0.45, 0.62, b + 0.12 * v)), pale, 0.35 * smooth(0.88, 1, v)); };
  keel(k, f, 0.67, 1, { long: 0.034, wide: 0.02, thick: 0.007, rays: 14, reach: 0.062, lean: 0.85, tint: fin }); keel(k, f, 0.68, -1, { long: 0.045, wide: 0.017, thick: 0.0075, rays: 14, reach: 0.058, lean: 0.95, fan: [-0.25, 0.9], tint: fin });
  k.guess(() => {
    sail(k, f, 0.47, 0.56, 1, leaf(0.045, 0.4, 0.6), [0.75, 1.2], 9, fin); rudder(k, f, 0.76, 0.05, 0.078, 0.85, 28, fin, 0.015, 0, 0.1);
    arms(k, f, 0.29, 0.345, { long: 0.115, wide: 0.0165, thick: 0.0095, rays: 20, reach: 0.036, out: [0.62, -0.42, -0.62], tint: fin, fan: [-0.75, 1.05] }); arms(k, f, 0.62, 0.4, { long: 0.085, wide: 0.0125, thick: 0.0075, rays: 16, reach: 0.03, out: [0.45, -0.5, -0.74], tint: fin, lag: 1.4, fan: [-0.75, 1.05] });
  }); return k;
}
/**
 * Gogonasus andrewsae, about 30 to 40 cm (Wikipedia). Known: several fairly complete fish, one nearly to the tip of the tail; large, deep breathing holes on top of the head; strong bones in the front fins (doi.org/10.1038/nature05243,
 * doi.org/10.1002/jmor.20078); a shiny coat over skull and scales. The front fins stand as known for their bones, but their outline, like every other fin and the tail, follows Osteolepis and its kin.
 */
function gogonasus(k: Kit): Kit {
  const bronze: P3 = [0.38, 0.27, 0.12], teal: P3 = [0.12, 0.2, 0.19], gold: P3 = [0.68, 0.52, 0.25], pale: P3 = [0.82, 0.74, 0.54];
  const f: Fish = {
    top: flow([0, 0.016], [0.04, 0.032], [0.1, 0.044], [0.2, 0.063], [0.36, 0.074], [0.6, 0.06], [0.82, 0.034], [1, 0.005]), bot: flow([0, 0.016], [0.04, 0.026], [0.14, 0.043], [0.24, 0.06], [0.4, 0.069], [0.6, 0.056], [0.82, 0.03], [1, 0.005]), wide: flow([0, 0.03], [0.04, 0.046], [0.12, 0.062], [0.21, 0.066], [0.4, 0.058], [0.6, 0.043], [0.82, 0.022], [1, 0.003]), mid: flow([0, -0.012], [0.15, -0.014], [0.35, 0], [0.75, 0.004], [1, 0.05]),
    long: 0.96, blunt: 0.04, jaw: 0.152, gill: 0.212, open: 0.6, raise: 0.1, roof: 0.4, rows: 29, round: 12, slant: 0.5, diamond: true, edge: 0.0016, sway: (t) => 0.01 + 0.088 * smooth(0.25, 1.1, t) ** 1.45,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const n = fbm(t * 12, a * 8 + 7, 3, 71), bar = Math.sin(t * 38 + 3 * n - 1.6 * x) * 0.5 + 0.5; let c = mix3(teal, bronze, smooth(0.12, 0.42, x + 0.3 * (n - 0.5))); c = mix3(c, gold, 0.8 * smooth(0.4, 0.62, x)); c = mix3(c, [0.12, 0.12, 0.09], 0.6 * smooth(0.55, 0.95, bar) * smooth(0.72, 0.45, x) * smooth(0.12, 0.25, t)); return mix3(c, pale, 0.85 * smooth(0.62, 0.86, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, b = a * taper(t); return times(c, 1 - 0.5 * Math.max(bump(t - 0.098, 0.003) * smooth(0.3, 0.26, x), bump(x - 0.3, 0.01) * smooth(0.1, 0.12, t), bump(t - 0.155 - 0.03 * x, 0.003) * smooth(0.3, 0.33, x) * smooth(0.56, 0.5, x), bump(x, 0.008) * smooth(0.1, 0.105, t), bump(t - 0.178, 0.003) * smooth(0.3, 0.26, x)) - 0.22 * smooth(0.6, 0.75, fbm(t * 230, b * 110, 1, 73))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.07 * bump(x - 0.34, 0.1) * bump(t - 0.055, 0.025) - 0.03 * bump(t - 0.098, 0.005) * smooth(0.3, 0.26, x); },
  };
  trunk(k, f, 26); eye(k, f, 0.06, 0.158, 0.0125, [0.6, 0.46, 0.16], 0.18, 0.4); teeth(k, f, 9, 0.0072, 0.006);
  both((s) => { pore(k, f, 0.117, s * 0.082, 0.0145, 0.0068, 0.0028, [0.13, 0.055, 0.05], 7, 16); pore(k, f, 0.017, s * 0.14, 0.0018, 0.0018, 0.0006); });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 5, v * 3, 2, 81); return mix3(mix3([0.52, 0.38, 0.18], [0.16, 0.16, 0.13], 0.75 * smooth(0.45, 0.6, b)), pale, 0.4 * smooth(0.88, 1, v)); };
  arms(k, f, 0.25, 0.33, { long: 0.075, wide: 0.0205, thick: 0.013, rays: 20, reach: 0.062, out: [0.7, -0.45, -0.55], tint: fin, swing: 0.22 });
  k.guess(() => {
    keel(k, f, 0.555, 1, { long: 0.026, wide: 0.014, thick: 0.007, rays: 12, reach: 0.058, lean: 0.8, tint: fin }); keel(k, f, 0.715, 1, { long: 0.028, wide: 0.015, thick: 0.007, rays: 12, reach: 0.062, lean: 0.8, tint: fin }); keel(k, f, 0.7, -1, { long: 0.028, wide: 0.014, thick: 0.007, rays: 12, reach: 0.058, lean: 0.8, tint: fin });
    arms(k, f, 0.55, 0.4, { long: 0.04, wide: 0.013, thick: 0.008, rays: 14, reach: 0.045, out: [0.5, -0.55, -0.67], tint: fin, lag: 1.4 }); rudder(k, f, 0.83, 0.06, 0.115, 1.0, 28, fin, 0.02, 0.1, -0.05);
  }); return k;
}
/**
 * Ngamugawi wirngarri, a coelacanth with a skull just over 2 cm long (doi.org/10.1038/s41467-024-51238-4). Known: the skull, the shoulder and the front of the body, scales like teardrops with spiny ridges, and large sensory pores.
 * The rear of the body, every fin and the tail have not been described: they are borrowed from other Devonian coelacanths. Its blue with pale spots nods to the living ones and is only a guess.
 */
function ngamugawi(k: Kit): Kit {
  const blue: P3 = [0.12, 0.17, 0.25], steel: P3 = [0.25, 0.32, 0.38], cream: P3 = [0.76, 0.74, 0.64], ink: P3 = [0.08, 0.1, 0.15];
  const f: Fish = {
    top: flow([0, 0.022], [0.04, 0.042], [0.11, 0.066], [0.22, 0.093], [0.38, 0.1], [0.6, 0.074], [0.8, 0.043], [1, 0.006]), bot: flow([0, 0.018], [0.04, 0.032], [0.13, 0.056], [0.24, 0.078], [0.4, 0.09], [0.6, 0.068], [0.8, 0.04], [1, 0.006]), wide: flow([0, 0.026], [0.04, 0.041], [0.13, 0.059], [0.23, 0.066], [0.4, 0.06], [0.6, 0.043], [0.8, 0.023], [1, 0.004]), mid: flow([0, -0.014], [0.14, -0.022], [0.38, 0], [1, 0.002]),
    long: 0.93, blunt: 0.045, jaw: 0.138, gill: 0.232, open: 0.5, raise: 0.14, roof: 0.4, rows: 26, round: 14, edge: 0.0026, sway: (t) => 0.008 + 0.08 * smooth(0.35, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const n = fbm(t * 14, a * 9 + 3, 3, 91), spot = fbm(t * 26 + 8, a * 17 + 1, 2, 93); let c = mix3(blue, steel, smooth(0.15, 0.6, x + 0.5 * (n - 0.5))); c = mix3(c, ink, 0.6 * smooth(0.52, 0.66, n)); c = mix3(c, cream, 0.85 * smooth(0.61, 0.68, spot)); return mix3(c, [0.5, 0.54, 0.54], 0.7 * smooth(0.7, 0.92, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(c, 1 - 0.45 * Math.max(bump(t - 0.108, 0.0035) * smooth(0.36, 0.3, x), bump(x - 0.34 + 0.3 * (t - 0.12), 0.01) * smooth(0.09, 0.11, t), bump(t - 0.165 + 0.05 * x, 0.0035) * smooth(0.34, 0.37, x)) - 0.12 * Math.abs(Math.sin(t * 260 + Math.sin(a * 60) * 2))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return -0.045 * bump(t - 0.108, 0.006) * smooth(0.36, 0.3, x) - 0.03 * bump(t - 0.165 + 0.05 * x, 0.006) * smooth(0.34, 0.37, x); },
  };
  trunk(k, f, 25); eye(k, f, 0.077, 0.16, 0.0172, [0.42, 0.5, 0.36], 0.12, 0.45); teeth(k, f, 9, 0.0055, 0.008);
  both((s) => { for (const [t, a] of [[0.02, 0.07], [0.034, 0.1], [0.052, 0.095], [0.075, 0.085], [0.1, 0.09], [0.128, 0.12], [0.15, 0.15], [0.03, 0.17], [0.05, 0.215], [0.08, 0.228], [0.108, 0.215], [0.13, 0.19]]) pore(k, f, t, s * a, 0.0026, 0.002, 0.0006, [0.09, 0.08, 0.085], 2, 6); });
  const fin = (s: number, v: number): P3 => mix3(mix3([0.2, 0.25, 0.31], ink, 0.6 * smooth(0.45, 0.62, fbm(s * 6, v * 3, 2, 95))), cream, 0.45 * smooth(0.62, 0.7, fbm(s * 9 + 4, v * 4, 2, 97)) + 0.25 * smooth(0.9, 1, v));
  k.guess(() => {
    sail(k, f, 0.4, 0.5, 1, leaf(0.1, 0.35, 0.5), [0.35, 1.15], 10, fin); keel(k, f, 0.645, 1, { long: 0.05, wide: 0.018, thick: 0.009, rays: 15, reach: 0.058, lean: 0.75, fan: [-0.55, 1.2], tint: fin }); keel(k, f, 0.68, -1, { long: 0.05, wide: 0.018, thick: 0.009, rays: 15, reach: 0.056, lean: 0.8, fan: [-0.55, 1.2], tint: fin });
    arms(k, f, 0.28, 0.32, { long: 0.075, wide: 0.0185, thick: 0.012, rays: 18, reach: 0.06, out: [0.75, -0.35, -0.55], tint: fin, fan: [-0.55, 1.15], swing: 0.24 }); arms(k, f, 0.53, 0.42, { long: 0.055, wide: 0.0155, thick: 0.0095, rays: 14, reach: 0.05, out: [0.45, -0.6, -0.65], tint: fin, fan: [-0.55, 1.15], lag: 1.6 });
    rudder(k, f, 0.8, 0.1, 0.1, 1.0, 30, fin, 0.055, 0.45);
  }); return k;
}
/**
 * Moythomasia durgaringa, about 9 cm (Wikipedia, for the genus). Known from many superb fossils with heavy, enamel-like scales in slanted rows (doi.org/10.1002/jmor.70120), large eyes far forward, a long jaw, one fin on the back and
 * an uneven tail. The exact outlines of its fins, and that it kept in schools, are our reading. It is drawn by the hundred, so it stays light.
 */
function moythomasia(k: Kit): Kit {
  const back: P3 = [0.16, 0.2, 0.15], gold: P3 = [0.74, 0.6, 0.31], silver: P3 = [0.84, 0.82, 0.7], bar: P3 = [0.2, 0.17, 0.1];
  const f: Fish = {
    top: flow([0, 0.026], [0.04, 0.046], [0.12, 0.062], [0.25, 0.076], [0.42, 0.078], [0.65, 0.054], [0.82, 0.03], [1, 0.004]), bot: flow([0, 0.018], [0.04, 0.03], [0.14, 0.047], [0.25, 0.06], [0.42, 0.065], [0.65, 0.046], [0.82, 0.026], [1, 0.004]), wide: flow([0, 0.022], [0.04, 0.035], [0.14, 0.047], [0.3, 0.052], [0.5, 0.043], [0.8, 0.017], [1, 0.003]), mid: flow([0, -0.012], [0.16, -0.022], [0.38, -0.002], [0.78, 0.004], [1, 0.105]),
    long: 0.985, blunt: 0.045, jaw: 0.15, gill: 0.2, open: 0.62, raise: 0.05, roof: 0.4, rows: 32, round: 12, slant: 0.5, diamond: true, edge: 0.0017, sway: (t) => 0.006 + 0.085 * smooth(0.32, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2; let c = mix3(back, gold, smooth(0.2, 0.46, x)); c = mix3(c, silver, smooth(0.45, 0.72, x)); return mix3(c, bar, 0.65 * bump(x - 0.33 - 0.015 * Math.sin(t * 60), 0.07) * smooth(0.03, 0.12, t) + 0.25 * smooth(0.6, 0.75, fbm(t * 30, a * 18, 2, 101)) * smooth(0.5, 0.2, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(c, 1 - 0.4 * Math.max(bump(t - 0.15 + 0.06 * (x - 0.3), 0.004) * smooth(0.3, 0.34, x), bump(x - 0.31, 0.014) * smooth(0.08, 0.1, t))); },
  };
  trunk(k, f, 24); eye(k, f, 0.064, 0.158, 0.0172, [0.78, 0.66, 0.34], 0.1, 0.5); teeth(k, f, 6, 0.004, 0.01);
  const fin = (_: number, v: number): P3 => mix3([0.6, 0.5, 0.28], [0.82, 0.76, 0.56], v);
  sail(k, f, 0.6, 0.73, 1, leaf(0.095, 0.3, 0.3), [0.65, 1.1], 14, fin); sail(k, f, 0.63, 0.78, -1, leaf(0.09, 0.3, 0.28), [0.6, 1.1], 14, fin);
  both((s) => { for (const [t, a, long, wide, rays, lag] of [[0.225, 0.36, 0.1, 0.028, 9, 0], [0.47, 0.42, 0.055, 0.045, 8, 1.5]]) { const p = flank(f, t, s * a), at: P3 = [p[0] * 0.88, p[1], p[2]]; web(k, f, { rays, rows: 4, tint: fin, across: [s * 0.4, 0.9, 0], root: (q) => add(at, [-s * 0.004 * q, 0.003 * q, -wide * q]), way: (q) => unit([s * lerp(0.72, 0.35, q), -0.45, -lerp(0.62, 1, q)]), reach: (q) => long * lerp(1, 0.35, q ** 0.8), o: { pivot: at, axis: [0.3, s, 0], swing: 0.16, lag: lag + (s > 0 ? 0 : 0.5) } }); } });
  // The body runs on into the upper lobe of the tail; most of the fin hangs below it.
  web(k, f, { rays: 26, rows: 5, tint: fin, root: (s) => { const t = lerp(0.835, 1, s ** 0.9); return [0, f.mid(t) - f.bot(t) * 0.85, zAt(f, t)]; }, way: (s) => { const g = lerp(-0.92, 0.42, s ** 0.8); return [0, Math.sin(g), -Math.cos(g)]; }, reach: (s) => 0.03 + 0.125 * bump(s - 0.13, 0.17) * smooth(-0.04, 0.12, s) + 0.02 * smooth(0.5, 1, s) }); return k;
}

export const lobefins: Record<string, Make> = {
  onychodus: { build: onychodus, habit: { wave: 6.2, roughness: 0.4, coat: 0.55, grain: 0.35 }, beat: 3 },
  griphognathus: { build: griphognathus, habit: { wave: 5.4, roughness: 0.46, coat: 0.45, grain: 0.35 }, beat: 2.6 },
  gogonasus: { build: gogonasus, habit: { wave: 5, roughness: 0.28, coat: 0.85, grain: 0.25 }, beat: 3.6 },
  ngamugawi: { build: ngamugawi, habit: { wave: 4.4, roughness: 0.38, coat: 0.6, grain: 0.3 }, beat: 3.6 },
  moythomasia: { build: moythomasia, habit: { wave: 4.8, roughness: 0.22, coat: 0.95, grain: 0.2 }, beat: 5 },
};
