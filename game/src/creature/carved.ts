import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { egg, Hide, loft, Solid } from './flesh.ts';
import { add, bump, cross, hinge, lift, many, matt, mix3, put, tAt, TAU, times, tip, unit, X, zAt, type Fish, type Fn } from './gogo-fish.ts';
import { both, type Kit, type P3, type Part } from './kit.ts';

/**
 * Sharks carved from a solid, where `trunk` bends one sheet into a fish: gill openings are flaps of skin that lie over each other, eyes sit in sockets under a brow, and the lower jaw is a part of its own with a hollow mouth.
 * It takes the same outlines as `trunk` and moves in the same way, so whatever fits one fits the other.
 */
export interface Carving {
  /** Where the eye is: share of the way back, how high (0 the line of the mouth, 1 the top) and how large. */ eye: [number, number, number]; iris: P3;
  /** First and last gill opening, and how high and how low they reach, as shares of the height above and below the line of the mouth. */ gills: [number, number]; reach: [number, number];
  /** Lining of the mouth. */ lining?: P3; /** How boxy the body is across: 2 is round. */ box?: Fn;
}
const GILLS = 5;
export function carved(k: Kit, f: Fish, o: Carving): void {
  const J = f.jaw, H = hinge(f), zJ = H[2], [e0, eh, er] = o.eye, E: P3 = [f.wide(e0) * tip(f, e0) * Math.sqrt(1 - eh * eh), f.mid(e0) + f.top(e0) * tip(f, e0) * eh, zAt(f, e0)], lip = (z: number) => f.mid(clamp(tAt(f, z)));
  const end = zAt(f, 1), hull = loft(end + 0.002, 0.4992, (z) => { const t = clamp(tAt(f, z)), r = Math.max(0.05, tip(f, t)); return { w: Math.max(0.0016, f.wide(t) * r), up: Math.max(0.0016, f.top(t) * r), down: Math.max(0.0016, f.bot(t) * r), mid: f.mid(t), n: o.box?.(t) }; });
  // Each gill opening is the free rear edge of a flap: the skin swells slowly towards it and then drops.
  const span = (o.gills[1] - o.gills[0]) / (GILLS - 1), gill = (y: number, z: number): [number, number] => { const t = tAt(f, z), h = y - f.mid(clamp(t)), up = h > 0 ? h / f.top(clamp(t)) : h / f.bot(clamp(t)), s = (t - o.gills[0]) / span + 1 - 1.1 * (up - 0.1) ** 2 * (up > 0.1 ? 1 : 0.5), i = Math.floor(s); if (i < 0 || i > GILLS) return [0, 0]; const tall = smooth(o.reach[0], o.reach[0] - 0.22, up) * smooth(-o.reach[1], -o.reach[1] + 0.25, up) * lerp(1, 0.86, i / GILLS); return i === GILLS ? [s - i + 2, tall] : [i ? s - i : Math.max(0.2, s - i), tall]; };
  const skin = (x: number, y: number, z: number) => { const d = hull(x, y, z); if (d > 0.03 || d < -0.03) return d; const [s, tall] = gill(y, z); return d - tall * (s >= 2 ? -0.0034 * bump(s - 2.06, 0.13) : 0.0036 * s ** 2.2 - 0.0034 * bump(s - 0.06, 0.13)); };
  const body = new Solid().add(skin, 0); both((s) => { const x = s * E[0]; body.add(egg([x * 0.95, E[1] + er * 0.5, E[2]], [er * 1.0, er * 0.85, er * 1.9]), 0, 0.02).carve(egg([x + s * er * 0.32, E[1] - er * 0.02, E[2]], [er * 1.02, er * 0.9, er * 1.08]), 0.0035); const n = J * 0.16; body.carve(egg([s * f.wide(n) * tip(f, n) * 0.9, f.mid(n) + f.top(n) * tip(f, n) * 0.28, zAt(f, n)], [0.0034, 0.0022, 0.005]), 0.003); });
  // The hollow of the mouth, and the cut that frees the lower jaw.
  const O = f.over ?? 0, front = zAt(f, O), cave = (dy: number, deep: number) => (x: number, y: number, z: number) => { const c = clamp(z, zJ - 0.012, front - 0.012), t = tAt(f, c), a = x / (f.wide(t) * tip(f, t) * 0.8), b = (y - lip(c) - dy) / (f.bot(t) * deep); return (Math.hypot(a, b) - 1) * f.bot(t) * deep * 0.8 + Math.abs(z - c); };
  const upper = new Solid(); upper.lumps.push(...body.lumps); upper.carve((_x, y, z) => Math.max(y - lip(z), zJ - z), 0.0014).carve(cave(0.001, 0.6 * f.roof + 0.2), 0.003);
  const under = (z: number) => smooth(zJ, zJ - 0.05, z), low = new Solid().add((x, y, z) => skin(x, y, z) - 0.0007 + 0.0067 * under(z), 0).carve((_x, y, z) => lip(z) - 0.0012 - 0.05 * under(z) ** 1.5 - y, 0.003).carve((_x, _y, z) => z - zJ + 0.055, 0.01).carve(cave(-0.002, 0.52), 0.003); if (O) low.carve((_x, _y, z) => front - z, 0.014);
  const lining = o.lining ?? [0.42, 0.2, 0.18], deepest: P3 = [0.13, 0.05, 0.048];
  const paint = (p: P3, n: P3, s: Solid): P3 => {
    const [x, y, z] = p, t = clamp(tAt(f, z)), h = y - f.mid(t), r = Math.max(0.05, tip(f, t)), a = Math.atan2(x / (f.wide(t) * r), h / ((h > 0 ? f.top(t) : f.bot(t)) * r)) / TAU, q = hull(x, y, z), eye = Math.hypot(Math.abs(x) - E[0], y - E[1], z - E[2]) / er, [g, tall] = gill(y, z);
    const inside = t < J + 0.07 && eye > 1.5 ? smooth(-0.0026, -0.006, q) * smooth(0.9, 0.5, Math.abs(h) / f.top(t)) : 0, hide = f.skin(t, a), air = 0.007, open = clamp(s.at(x + n[0] * air, y + n[1] * air, z + n[2] * air) / air); let c = times(hide, lerp(0.45, 1, smooth(0.2, 0.95, open)));
    c = times(c, 1 - 0.78 * tall * bump((g >= 2 ? g - 2 : g) - 0.03, 0.12)); c = mix3(c, times(c, 0.45), smooth(1.35, 1.0, eye) * 0.9); if (t < J) c = mix3(c, times(c, 0.55), 0.8 * bump(h, 0.0024)); return inside > 0 ? mix3(matt(c), mix3(lining, deepest, smooth(J * 0.35, J, t)), inside) : matt(c);
  };
  const cut = (s: Solid, lo: P3, hi: P3, cell: number, act: (t: number, y: number) => number) => {
    const h = new Hide(); h.skin(s, lo, hi, cell, () => ({ color: [1, 1, 1] })); const { data, wide, index } = h.raw, points: P3[] = [], normals: P3[] = []; for (let i = 0; i < data.length; i += wide) { points.push([data[i], data[i + 1], data[i + 2]]); normals.push([data[i + 3], data[i + 4], data[i + 5]]); }
    k.skin(points, normals, index, (i) => { const p = points[i], t = tAt(f, p[2]), c = clamp(t), round = Math.abs(Math.atan2(p[0], p[1] - f.mid(c))) * (f.wide(c) + f.top(c)) * 0.5; return { color: paint(p, normals[i], s), thin: 0.02 + 0.05 * c, pivot: H, axis: X, act: act(t, p[1]), side: f.sway(t), at: [0.5 - p[2], round] }; });
  };
  const fine = 0.0031 / Math.sqrt(k.detail), cell = 0.0056 / Math.sqrt(k.detail), W = Math.max(...[0.1, 0.2, 0.3, 0.4].map(f.wide)) + 0.02, T = Math.max(...[0.1, 0.2, 0.3, 0.4, 0.9, 1].map((t) => f.top(t) + f.mid(t))) + 0.02, B = Math.min(...[0.1, 0.2, 0.3, 0.4].map((t) => f.mid(t) - f.bot(t))) - 0.02;
  const seam = -0.5 + Math.round((zAt(f, o.gills[1] + 0.03) + 0.5) / cell) * cell, rise = (t: number) => lift(f, t);
  cut(upper, [-W, B, seam], [W, T, 0.506], fine, (t) => rise(t)); cut(upper, [-W, B, -0.5], [W, T, seam + cell], cell, (t) => rise(t)); cut(low, [-W, B, zJ - 0.07], [W, T, 0.506], fine, () => f.open);
  // A large wet pupil in a narrow iris, level with the skin round it.
  both((s) => { const out = unit([s * 0.95, 0.22, 0.16]), A = unit(cross(out, [0, 0, 1])), U = cross(out, A), c: P3 = [s * (E[0] - er * 0.34), E[1], E[2]];
    put(k, f, many(k, 12, 5), many(k, 20, 8), (u, v) => { const g = 0.02 + u * 1.5, w = Math.sin(g) * er, h = Math.cos(g) * er; return add(add(add(c, out, h), A, Math.cos(v * TAU) * w), U, Math.sin(v * TAU) * w); }, { color: (u, v) => { const g = u * 1.5; return g < 0.62 ? [0.01, 0.01, 0.012] : mix3(times(o.iris, 0.75 + 0.35 * Math.abs(Math.sin(v * 41) * Math.sin(v * 23 + 1))), times(o.iris, 0.25), smooth(0.68, 1.05, g)); }, pivot: H, axis: X, act: rise(e0) }); });
  // Skin folded between the jaws at the corner of the mouth.
  both((s) => put(k, f, many(k, 8, 3), many(k, 8, 4), (u, v) => { const t = lerp(J - 0.034, J + 0.004, u), w = f.wide(t) * tip(f, t); return [s * w * (0.95 - 0.1 * Math.sin(v * Math.PI) * (1 - u)), f.mid(t) + 0.004 - 0.009 * v, zAt(f, t)]; }, { color: (_, v) => mix3([0.3, 0.14, 0.125], [0.2, 0.08, 0.07], Math.sin(v * Math.PI)), thin: 0.3, pivot: H, axis: X, act: (u, v) => lerp(lift(f, lerp(J - 0.034, J + 0.004, u)), f.open, smooth(0.05, 0.95, v)) }));
}

export interface Foil {
  /** Middle of its root, which way it points, and which way its rear lies. */ at: P3; out: P3; back: P3; long: number;
  /** Where the front edge and the rear edge are along `back`, from root (0) to tip (1). */ front: Fn; rear: Fn; /** Thickness at the root, as a share of the width there. */ thick?: number;
  /** Colour by the share out, the share back from the front edge, and the side (1 is the upper or left one). */ color: (v: number, c: number, side: number) => P3; cup?: number; o?: Partial<Part>; cuts?: [number, number];
}
/** A shark's fin: a thick, smooth blade of muscle and stiff fibres under skin, round in front and sharp behind, that swells where it leaves the body. Its fibres only show as faint lines near the rear edge. */
export function foil(k: Kit, f: Fish, w: Foil): void {
  const N = unit(cross(w.out, w.back)), [nv, nc] = w.cuts ?? [26, 36], wing = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1015 * c ** 4) + 0.008;
  const place = (u: number, q: number) => { const v = -0.06 + 1.06 * (1 - (1 - u) ** 1.35), a = q * TAU, c = 0.5 + 0.5 * Math.cos(a), side = Math.sin(a) >= 0 ? 1 : -1; return { v, c, side }; };
  put(k, f, many(k, nv, 9), 2 * Math.round(many(k, nc, 12) / 2), (u, q) => {
    const { v, c, side } = place(u, q), V = clamp(v), a = w.front(V), b = w.rear(V), round = Math.sqrt(Math.max(0.0004, 1 - V ** 7)), m = lerp(a, b, 0.42), A = lerp(m, a, round), B = lerp(m, b, round), root = w.rear(0) - w.front(0), wear = 1 - 0.05 * smooth(0.55, 0.95, Math.sin(V * 43 + 2 * Math.sin(V * 17))), z = lerp(A, B * (c > 0.9 ? wear : 1), c);
    const swell = 1 + 1.5 * Math.exp(-Math.max(0, v) / 0.055), T = (w.thick ?? 0.1) * lerp(root, B - A, 0.55) * lerp(1, 0.5, V) * round * wing(c) * swell, p = add(add(w.at, w.out, v * w.long), w.back, z); return add(p, N, side * T + (w.cup ?? 0) * w.long * V * V);
  }, { color: (u, q) => { const { v, c, side } = place(u, q), V = clamp(v), fibre = 1 - 0.1 * smooth(0.45, 0.8, c) * (0.5 + 0.5 * Math.sin((V * 3 + c * 0.35) * 46)) * smooth(0.05, 0.2, V); return matt(times(w.color(V, c, side), fibre * (0.93 + 0.14 * fbm(V * 14, c * 11, 3, 17)))); }, thin: (u, q) => { const { v, c } = place(u, q); return 0.04 + 0.5 * smooth(0.55, 1, c) * smooth(0.05, 0.3, v) + 0.2 * smooth(0.7, 1, v); }, ...w.o });
}
