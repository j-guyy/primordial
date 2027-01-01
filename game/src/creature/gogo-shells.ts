import { clamp, lerp, smooth } from '../core/noise.ts';
import type { Make } from './gogo.ts';
import { both, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals without a backbone of the Gogo reef, each one unit long with its head towards +z. Beside each is what the fossils show and what is borrowed
 * or guessed. The nodules keep hard parts only, so nearly every limb, eye and arm here is a guess, and so is every colour. No trilobite is known from Gogo.
 */
const TAU = Math.PI * 2, X: P3 = [1, 0, 0], EYE: P3 = [0.03, 0.028, 0.03];
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add = (a: P3, b: P3, t = 1): P3 => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
const over = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cut = (k: Kit, n: number) => Math.max(5, Math.round(n * Math.max(0.45, k.detail)));
const taper = (r: number, tip = 0.12) => (t: number) => r * lerp(1, tip, t);
const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return 0; };
/** The same, but one flowing curve without flat steps, for outlines. */
const flow = (...p: [number, number][]) => { const m = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); return (t: number): number => { let i = 1; while (i < p.length - 1 && t > p[i][0]) i++; const [x0, y0] = p[i - 1], [x1, y1] = p[i], h = x1 - x0, u = clamp((t - x0) / h), v = 1 - u; return y0 * (1 + 2 * u) * v * v + y1 * (3 - 2 * u) * u * u + h * (m[i - 1] * u * v * v - m[i] * u * u * v); }; };
const ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));
/** How much of the finest pattern shows: a coarse model, seen from far off, leaves it out, as it would only flicker. */
const crisp = (k: Kit) => smooth(0.55, 1.2, k.detail);
/** An outline that is blunt at both ends: the higher `n`, the blunter. */
const oval = (t: number, n: number) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** n), 1 / n);

// ---- Arthropods in two-sided shells ----------------------------------------------------------------------------------------------------------------

interface Valve {
  /** Where the front and the back edge run, by the share of the way down (0 at the fold, 1 at the free edge). */ front: (d: number) => number; back: (d: number) => number;
  top: (t: number) => number; low: (t: number) => number; bulge: number; /** How thick it is from front to back. */ full: (t: number) => number; gape: number; /** How far the two sides stand apart in front. */ open?: number;
  lump?: (t: number, d: number) => number; paint: (t: number, d: number) => P3; thin?: Part['thin']; fine?: number; part?: (s: 1 | -1) => Partial<Part>;
}
/** A point of one side of a folded shield. */
const onValve = (o: Valve, s: 1 | -1, t: number, d: number): P3 => {
  const full = o.full(t), x = o.bulge * full * Math.pow(Math.sin(Math.PI * clamp(0.0001 + d * 0.93)), 0.66) + o.gape * full * d + (o.open ?? 0) * smooth(0.3, 0, t) * smooth(0, 0.3, d) + (o.lump?.(t, d) ?? 0) * full;
  return [s * (0.0015 + x), lerp(o.top(t), o.low(t), Math.pow(d, 1.15)), lerp(o.front(d), o.back(d), t)];
};
function valve(k: Kit, s: 1 | -1, o: Valve): void {
  const f = o.fine ?? 1, way = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * lerp(0.004, 0.996, v));
  k.surface(cut(k, 22 * f), cut(k, 48 * f), (u, v) => onValve(o, s, way(v), u), { color: (u, v) => o.paint(way(v), u), thin: typeof o.thin === 'function' ? (u, v) => (o.thin as (t: number, d: number) => number)(way(v), u) : o.thin ?? 0.2, ...o.part?.(s) });
}
/** Pairs of swimming limbs under the body, each a short stalk with two oars, one beside the other. */
function oars(k: Kit, n: number, z: [number, number], y: (t: number) => number, x: number, long: (t: number) => number, tint: P3, tip: P3, swing = 0.5, lag = 0.75, wide = 0.12): void {
  both((s) => { for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, L = long(t), at: P3 = [s * x, y(t), lerp(z[0], z[1], t)], o: Partial<Part> = { pivot: at, axis: X, swing, lag: i * lag }, half = L * 0.4;
    k.tube([at, [at[0] * 1.12, at[1] - half, at[2]]], taper(L * 0.095, 0.8), { color: tint, thin: 0.3, ...o }, 4, 5);
    both((q) => k.blade([[at[0] * 1.1 + q * 0.0015, at[1] - half * 0.9, at[2] + L * 0.05], [at[0] * 1.1 + q * 0.0015, at[1] - half * 0.9, at[2] - L * 0.05]], [[at[0] * 1.15 + q * L * 0.08, at[1] - L, at[2] + L * wide], [at[0] * 1.15 + q * L * 0.08, at[1] - L, at[2] - L * wide]], { color: (u, v) => mix3(mix3(tint, tip, 0.75 * u), tint, 0.5 * ridge(v - 0.5, 0.12) * (1 - u)), thin: (u) => 0.45 + 0.4 * u, ...o }, 0, 5, 4));
  } });
}

/**
 * Montecaris gogoensis, a phyllocarid. Over 600 specimens are known (Briggs and others 2011, eprints.gla.ac.uk/59022). Known: a smooth shield in two halves that ends in spines, a jointed tail,
 * three dagger-like blades at its end, and strong jaws, which suggest a hunter or scavenger; usually up to 24 cm, rarely 60 (en.wikipedia.org/wiki/Montecaris). No limb but the jaw is
 * known, so the eyes, feelers, legs and swimming limbs are borrowed from Nahecaris and living Nebalia. How many rings show, and the number of spines, are our guess. `act` snaps its tail under.
 */
export function montecaris(k: Kit): Kit {
  const back: P3 = [0.3, 0.105, 0.06], flank: P3 = [0.74, 0.39, 0.17], pale: P3 = [0.95, 0.8, 0.56], dark: P3 = [0.11, 0.04, 0.035], wine: P3 = [0.5, 0.09, 0.07], limb: P3 = [0.8, 0.42, 0.24], fine = crisp(k);
  const spots = (t: number, d: number) => smooth(0.45, 0.85, Math.sin(t * 41 + Math.sin(d * 13) * 1.7) * Math.sin(d * 29 + Math.sin(t * 17) * 1.9)) * smooth(0.16, 0.3, d) * smooth(0.9, 0.7, d);
  const shield: Valve = {
    front: (d) => 0.425 - 0.035 * ridge(d - 0.34, 0.2) - 0.03 * smooth(0.6, 1, d), back: (d) => -0.05 + 0.05 * ridge(d - 0.42, 0.26) - 0.012 * d, top: flow([0, 0.032], [0.14, 0.064], [0.45, 0.086], [0.8, 0.075], [1, 0.057]), low: flow([0, -0.026], [0.14, -0.074], [0.45, -0.119], [0.76, -0.103], [1, -0.046]),
    bulge: 0.062, full: (t) => lerp(0.5, 1, Math.sqrt(1 - (1 - clamp(t / 0.35)) ** 2)) * lerp(1, 0.84, smooth(0.6, 1, t)), gape: 0.026, open: 0.014, fine: 1.18, thin: (_, d) => 0.12 + 0.35 * smooth(0.5, 1, d),
    // A groove behind the head, the round mark where the closing muscle was fixed, and a rolled rim.
    lump: (t, d) => 0.0065 * ridge(d - 0.95, 0.035) - 0.004 * ridge(t - 0.27 - 0.22 * d, 0.028) * smooth(0.02, 0.2, d) * smooth(0.75, 0.5, d) + 0.0045 * ridge(Math.hypot((t - 0.24) * 1.6, d - 0.52), 0.1) + 0.004 * ridge(d - 0.3 - 0.06 * Math.sin(t * 3), 0.04) * smooth(0.35, 0.55, t),
    paint: (t, d) => {
      let c = mix3(mix3(back, flank, smooth(0.1, 0.5, d)), pale, 0.72 * smooth(0.55, 0.92, d)); c = mix3(c, back, 0.72 * smooth(0.15, 0.75, Math.sin(t * 19 - d * 3.4 + 0.6)) * smooth(0.72, 0.25, d));
      c = mix3(c, pale, 0.6 * spots(t, d) * lerp(0.4, 1, fine)); c = mix3(c, dark, 0.45 * ridge(t - 0.27 - 0.22 * d, 0.016) * smooth(0.75, 0.5, d) + 0.75 * smooth(0.06, 0, d)); return mix3(mix3(c, wine, 0.75 * smooth(0.93, 0.965, d)), pale, 0.7 * smooth(0.975, 1, d));
    } };
  both((s) => { valve(k, s, shield); for (const [d, L] of [[0.1, 0.034], [0.36, 0.026], [0.62, 0.038], [0.9, 0.055]]) { const a = onValve(shield, s, 0.985, d); k.tube([a, [a[0] * 1.04, a[1] + 0.001, a[2] - L * 0.55], [a[0] * 1.02, a[1] + 0.004, a[2] - L]], taper(0.0068, 0.06), { color: (t) => mix3(wine, pale, t) }, 5, 6); } });
  // The small loose plate that lies over the gap in front.
  k.surface(cut(k, 14), cut(k, 10), (u, v) => { const x = (v - 0.5) * 2, w = 0.02 * Math.sin(Math.PI * Math.pow(clamp(u, 0.001, 0.999), 0.75)), z = lerp(0.3, 0.474, u); return [x * w, 0.004 + shield.top(clamp((0.425 - z) / 0.475)) - 0.02 * smooth(0.55, 1, u) ** 1.5 - 0.011 * x * x + 0.004 * Math.sin(Math.PI * u), z]; }, { color: (u, v) => mix3(mix3(back, flank, Math.abs(v - 0.5) * 1.6), dark, 0.5 * ridge(v - 0.5, 0.07) + 0.35 * u + 0.5 * ridge(Math.abs(v - 0.5) - 0.5, 0.06)) });
  // The body in its shield, then the free rings of the tail, each slid a little into the one before.
  k.body(0.385, 0.0, line([0, 0.032], [0.3, 0.038], [1, 0.04]), line([0, 0.035], [0.35, 0.05], [1, 0.043]), line([0, 0.008], [1, 0.014]), { color: (t, v) => mix3(mix3(mix3(limb, pale, 0.45), flank, 0.8 * smooth(0.12, 0, t)), wine, smooth(0.16, 0, t) * (0.35 + 0.5 * smooth(0.1, 0.9, Math.cos(v * TAU)))), thin: 0.3 }, cut(k, 16), cut(k, 14), [1.1, 0.4]);
  const hinge: P3 = [0, 0.006, -0.11], joint: P3 = [0, 0.012, -0.262], first = (z: number) => -0.8 * smooth(-0.07, -0.17, z), second = (z: number) => smooth(-0.235, -0.285, z), rings = [0.05, 0.05, 0.05, 0.049, 0.048, 0.07]; let z = 0.03;
  const tail = (at: number | ((u: number) => number)): Partial<Part> => { const f = typeof at === 'number' ? () => at : at; return { pivot: hinge, axis: X, act: (u) => first(f(u)), knee: { at: joint, bend: (u) => second(f(u)), act: -0.75 } }; };
  rings.forEach((L, i) => {
    const a = z, r = lerp(0.052, 0.027, i / 5), hem = 0.011;
    k.surface(cut(k, 9), cut(k, 24), (u, v) => { const t = lerp(-0.2, 1.08, u), q = v * TAU, c = Math.cos(q), side = Math.abs(Math.sin(q)), w = r * (0.9 + 0.1 * smooth(-0.15, 0.35, t) + 0.045 * ridge(t - 1.0, 0.1)) * lerp(1, 0.93, clamp(t)); return [Math.sin(q) * w * 0.88, 0.012 + c * w * (c < 0 ? 0.86 : 1) - 0.01 * smooth(0.7, 1, side) * smooth(0.2, 0.9, t) , a - t * L - hem * smooth(0.55, 1, side) * smooth(0.5, 1, t)]; },
      { color: (u, v) => { const t = lerp(-0.2, 1.08, u), c = Math.cos(v * TAU); let o = mix3(mix3(pale, flank, smooth(-0.75, 0.05, c)), back, smooth(0.2, 0.85, c)); o = mix3(o, pale, 0.5 * smooth(0.4, 0.9, Math.sin(v * TAU * 7 + i) * Math.sin(t * 7)) * smooth(-0.2, 0.3, c) * fine); o = mix3(o, dark, 0.6 * smooth(0.12, -0.12, t) + 0.55 * ridge(t - 0.88, 0.05)); return mix3(o, wine, 0.75 * smooth(0.95, 1.03, t)); }, thin: 0.18, ...tail((u) => a - lerp(-0.2, 1.08, u) * L) });
    for (const q of [0.36, 1.05]) both((s) => { const x = Math.sin(q) * r * 0.9 * s, y = 0.012 + Math.cos(q) * r * 0.98, m = a - L * 1.02; k.tube([[x, y, m + 0.008], [x * 1.03, y * 1.02, m - 0.008], [x * 1.05, y * 1.05, m - 0.021]], taper(0.0048, 0.08), { color: (t) => mix3(q < 0.5 ? back : flank, pale, 0.7 * t), ...tail(m) }, 4, 5); });
    z -= L;
  });
  // Three daggers, each with a sharp keel. The two at the sides open a little as the tail comes round.
  const blade = (x: number, y: number, len: number, w: number, out: number): void => { k.surface(cut(k, 26), cut(k, 12), (u, v) => { const q = v * TAU, c = Math.cos(q), g = w * line([0, 0.62], [0.24, 1], [0.6, 0.66], [1, 0.03])(u), h = Math.abs(c) ** 1.6 * Math.sign(c); return [x + out * u ** 1.25 + Math.sin(q) * g, y - 0.006 * u + h * g * 0.62, z + 0.012 - u * len]; }, { color: (u, v) => mix3(mix3(mix3(back, flank, 0.85 * ridge(u - 0.3, 0.2)), dark, 0.9 * smooth(0.5, 0.95, u) + 0.4 * ridge(u - 0.05, 0.05)), pale, 0.6 * smooth(0.8, 1, Math.abs(Math.cos(v * TAU))) * smooth(0.95, 0.4, u)), thin: 0.1, ...tail(z) }); };
  blade(0, 0.017, 0.2, 0.0165, 0); both((s) => blade(s * 0.02, 0.007, 0.215, 0.0165, s * 0.07));
  k.guess(() => both((s) => {
    // Stiff hairs along the inner edge of the side daggers, as on living relatives.
    k.surface(cut(k, 26), 2, (u, v) => { const t = lerp(0.12, 0.9, u), g = 0.0165 * line([0, 0.62], [0.24, 1], [0.6, 0.66], [1, 0.03])(t); return [s * (0.02 + 0.07 * t ** 1.25 - g * 0.8 - v * 0.013 * Math.sin(Math.PI * u) ** 0.6 * (0.86 + 0.14 * Math.cos(u * 170))), 0.007 - 0.006 * t, z + 0.012 - t * 0.215 - v * 0.012]; }, { color: (u) => mix3(flank, wine, 0.5 + 0.4 * Math.cos(u * 118)), thin: 0.85, ...tail(z) });
    // Eyes on short stalks, two pairs of feelers.
    k.tube([[s * 0.018, 0.012, 0.37], [s * 0.036, 0.018, 0.412], [s * 0.044, 0.022, 0.43]], taper(0.0125, 0.95), { color: mix3(limb, pale, 0.3), thin: 0.2 }, 6, 9); k.ball([s * 0.049, 0.024, 0.439], [0.0215, 0.0225, 0.0235], { color: (u, v) => mix3(EYE, [0.2, 0.09, 0.05], 0.5 * Math.max(0, Math.sin(u * 70) * Math.sin(v * 90)) * fine) }, 16, 20);
    for (const [y, L, out, r] of [[0.0, 0.16, 0.5, 0.0058], [-0.018, 0.21, 0.95, 0.0068]]) { const at: P3 = [s * 0.02, y, 0.375], far = (t: number, d: number): P3 => [s * (0.02 + L * out * t ** 1.7), y + d, 0.375 + L * Math.sqrt(1 - (out * 0.7) ** 2) * t]; k.tube([at, far(0.28, 0.002), far(0.62, 0.012), far(1, -0.012)], (t) => r * lerp(1, 0.14, Math.sqrt(t)) * (1 + 0.12 * Math.cos(t * 120) * fine), { color: (t) => mix3(limb, wine, 0.5 + 0.5 * Math.sin(t * 36)), thin: 0.3, pivot: at, axis: [0, 1, 0], swing: 0.1, lag: y * 60, loose: 0.03 }, 20, 6); }
  }));
  k.guess(() => k.surface(cut(k, 10), cut(k, 10), (u, v) => { const q = (v - 0.5) * 2, w = 0.019 * Math.sqrt(1 - (u * 0.97) ** 2); return [q * w, -0.012 - 0.044 * u, 0.402 - 0.02 * u + 0.012 * (1 - q * q) * Math.cos(u * 1.4)]; }, { color: (u) => mix3(flank, wine, 0.35 + 0.5 * u), thin: 0.15 })); // the lip over the jaws
  // The jaws: a stout pair with a dark, toothed edge.
  both((s) => { const at: P3 = [s * 0.034, -0.012, 0.335], o: Partial<Part> = { pivot: at, axis: [0, 0, 1], swing: 0.1, lag: 1 }; k.tube([at, [s * 0.036, -0.045, 0.338], [s * 0.008, -0.066, 0.348]], (t) => 0.015 * line([0, 0.8], [0.45, 1.1], [1, 0.5])(t), { color: (t) => mix3(flank, dark, smooth(0.5, 0.9, t)), ...o }, 9, 9, 0.8); });
  k.guess(() => { oars(k, 8, [0.3, 0.115], () => -0.022, 0.016, (t) => 0.07 + 0.016 * Math.sin(Math.PI * t), mix3(limb, pale, 0.35), pale, 0.3, 0.55, 0.16); oars(k, 5, [0.07, -0.105], (t) => lerp(-0.024, -0.018, t), 0.018, (t) => lerp(0.145, 0.1, t), mix3(limb, wine, 0.25), pale, 0.55, 0.75, 0.13); }); return k;
}

/**
 * Concavicaris, a thylacocephalan: four species are named from Gogo (en.wikipedia.org/wiki/Gogo_Formation). Known here: the shield with its concave notch in front. The rest is borrowed from
 * C. submarinus of Morocco, 27 to 98 mm: a blunt rear, eyes a seventh of its length and eight pairs of rear paddles (doi.org/10.1038/s41598-020-61770-0). That one has lost its
 * grasping limbs, so ours follow later relatives, which have three pairs. `act` throws them forwards.
 */
export function concavicaris(k: Kit): Kit {
  const glass: P3 = [0.44, 0.44, 0.4], rose: P3 = [0.4, 0.11, 0.055], pale: P3 = [0.82, 0.78, 0.68], ink: P3 = [0.17, 0.05, 0.05], limb: P3 = [0.84, 0.52, 0.42];
  const shield: Valve = {
    // From the short beak above, the front edge curves back round the eye to a small point below it.
    front: (d) => 0.5 - 0.115 * Math.pow(Math.sin(Math.PI * clamp(d / 0.62)), 0.8) * (d < 0.62 ? 1 : 0) - 0.045 * smooth(0, 0.62, d) - 0.03 * smooth(0.62, 1, d), back: (d) => -0.385 + 0.035 * (2 * d - 1) ** 2 + 0.02 * d, top: flow([0, 0.105], [0.12, 0.135], [0.38, 0.172], [0.75, 0.13], [1, 0.062]), low: flow([0, -0.095], [0.1, -0.13], [0.36, -0.215], [0.7, -0.165], [1, -0.055]),
    bulge: 0.112, full: (t) => lerp(0.62, 1, Math.sin(clamp(t / 0.4) * Math.PI / 2)) * lerp(1, 0.52, smooth(0.5, 1, t)), gape: 0.02, fine: 0.9, thin: (t, d) => 0.5 + 0.2 * smooth(0.3, 1, d) - 0.2 * smooth(0.12, 0, d),
    lump: (t, d) => -0.006 * ridge(d - 0.86, 0.035) * smooth(0.2, 0.45, t) + 0.005 * ridge(d - 0.95, 0.03) + 0.004 * ridge(d - 0.34 - 0.05 * Math.sin(t * 4), 0.035),
    // The dark gut and liver show through a glassy shield, crossed by fine red spots.
    paint: (t, d) => { const gut = smooth(1, 0.35, Math.hypot((t - 0.36) / 0.27, (d - 0.42) / 0.22)), dots = smooth(0.55, 0.9, Math.sin(t * 47 + Math.sin(d * 11) * 2) * Math.sin(d * 25 + Math.sin(t * 19) * 2)) * smooth(0.6, 1, k.detail); let c = mix3(mix3(glass, pale, 0.55 * smooth(0.3, 1, d)), rose, 0.75 * smooth(0.3, 0, d)); c = mix3(c, ink, 0.72 * gut); c = mix3(c, rose, 0.7 * dots); return mix3(mix3(c, rose, 0.6 * ridge(t, 0.03) + 0.45 * ridge(d - 0.9, 0.03)), pale, 0.5 * smooth(0.96, 1, d)); } };
  both((s) => valve(k, s, shield));
  k.body(0.33, -0.36, (t) => lerp(0.062, 0.03, t), (t) => lerp(0.085, 0.036, t), (t) => lerp(0.02, 0.0, t), { color: (t, v) => mix3(mix3(limb, pale, 0.4), rose, 0.5 * smooth(0.3, 0.9, Math.cos(v * TAU))), thin: 0.3 }, cut(k, 12), cut(k, 12));
  k.guess(() => {
    both((s) => {
      k.ball([s * 0.043, 0.006, 0.428], [0.05, 0.066, 0.064], { color: (u, v) => mix3(EYE, [0.32, 0.13, 0.09], 0.4 * Math.max(0, Math.sin(u * 62) * Math.sin(v * 84)) * crisp(k)) }, 14, 18);
      for (let i = 0; i < 3; i++) {
        const L = [0.14, 0.19, 0.24][i], z = 0.27 - i * 0.075, x = s * (0.03 + i * 0.005), y = -0.125 - i * 0.014, at: P3 = [x, y, z], o: Partial<Part> = { pivot: at, axis: X, act: -0.42 - i * 0.05, swing: 0.06, lag: i * 0.8 }, r = 0.0115, knee: P3 = [x * 1.15, y - L * 0.56, z - L * 0.12], wrist: P3 = [x * 1.05, y - L * 0.46, z + L * 0.42], tip: P3 = [x * 0.9, y - L * 0.78, z + L * 0.55];
        k.tube([at, [x * 1.12, y - L * 0.3, z - L * 0.11], knee], taper(r, 0.85), { color: limb, thin: 0.15, ...o }, 7, 7); k.tube([knee, [x * 1.12, y - L * 0.56, z + L * 0.17], wrist], taper(r * 0.95, 0.65), { color: (t) => mix3(limb, rose, 0.7 * t), thin: 0.12, ...o }, 7, 7); k.tube([wrist, [x, y - L * 0.6, z + L * 0.54], tip], taper(r * 0.68, 0.08), { color: (t) => mix3(rose, ink, t), ...o }, 7, 6);
        if (k.detail > 0.6) for (let j = 0; j < 4; j++) { const t = 0.25 + j * 0.2, a: P3 = [lerp(knee[0], wrist[0], t), lerp(knee[1], wrist[1], t) - r * 0.5, lerp(knee[2], wrist[2], t)]; k.tube([a, [a[0], a[1] - L * 0.08, a[2] + L * 0.05]], taper(r * 0.3, 0.1), { color: ink, ...o }, 3, 4); }
      }
    });
    k.tube([[0, 0.0, -0.34], [0, -0.004, -0.42], [0, -0.012, -0.485]], (t) => 0.034 * lerp(1, 0.35, t) * (1 + 0.08 * Math.cos(t * 26)), { color: (t) => mix3(limb, rose, 0.4 + 0.4 * Math.cos(t * 26)), thin: 0.3 }, 12, 10);
    oars(k, 8, [-0.07, -0.44], (t) => lerp(-0.075, -0.026, t), 0.02, (t) => lerp(0.15, 0.07, t), limb, pale, 0.55, 0.7, 0.17);
  }); return k;
}

/**
 * A seed shrimp. Known: two bean-shaped halves of a shell that shut like a clam, here with the pitted surface and the round muscle mark that many have. Its feathery feelers, with which living ones
 * swim, and its legs are borrowed from living relatives. We found no kind named
 * from Gogo, so it is a general shape. Real ones are mostly about a millimetre long, so the game draws them far too large, and says so. `act` opens the shell.
 */
export function ostracod(k: Kit): Kit {
  const amber: P3 = [0.86, 0.5, 0.16], pale: P3 = [1, 0.86, 0.56], brown: P3 = [0.32, 0.13, 0.05], limb: P3 = [0.95, 0.72, 0.46], pit = (t: number, d: number) => Math.max(0, Math.sin(t * 62 + (Math.floor(d * 11) % 2) * Math.PI) * Math.sin(d * 11 * Math.PI)) ** 2 * smooth(0.06, 0.2, d) * smooth(0.95, 0.85, d) * crisp(k), eye = (t: number, d: number) => Math.hypot((t - 0.2) * 1.1, (d - 0.2) * 0.62), scar = (t: number, d: number) => Math.hypot((t - 0.44) * 1.1, (d - 0.5) * 0.6);
  const shell: Valve = { front: () => 0.45, back: () => -0.47, top: (t) => 0.03 + 0.225 * oval(t, 2.7) * lerp(0.9, 1.06, smooth(0.1, 0.6, t)), low: (t) => 0.03 - 0.3 * oval(t, 2.3) * (1 - 0.1 * ridge(t - 0.42, 0.14)), bulge: 0.17, full: (t) => oval(t, 2.2), gape: 0.03, open: 0.085, fine: 1.25, thin: 0.42,
    lump: (t, d) => 0.018 * ridge(eye(t, d), 0.042) - 0.007 * pit(t, d) - 0.012 * ridge(d - 0.9, 0.035) + 0.006 * ridge(d - 0.97, 0.025) - 0.006 * ridge(scar(t, d), 0.04), part: (s) => ({ pivot: [0, 0.24, 0], axis: [0, 0, 1], act: s * 0.17, swing: s * 0.012 }),
    paint: (t, d) => { const eggs = smooth(0.45, 0.8, Math.sin(t * 58) * Math.sin(d * 24 + 1)) * smooth(0.5, 0.62, t) * smooth(0.95, 0.85, t) * smooth(0.1, 0.24, d) * smooth(0.62, 0.45, d); let c = mix3(mix3(amber, pale, 0.65 * smooth(0.35, 0.95, d)), brown, 0.62 * smooth(0.2, 0, d)); c = mix3(c, brown, 0.5 * smooth(0.2, 0.85, Math.sin(t * 15 - d * 5 + 1.1)) * smooth(0.7, 0.3, d) + 0.4 * pit(t, d)); c = mix3(c, [0.98, 0.78, 0.42], 0.7 * eggs); c = mix3(c, brown, 0.5 * ridge(scar(t, d) - 0.045, 0.012)); return mix3(mix3(c, EYE, smooth(0.05, 0.034, eye(t, d))), brown, 0.7 * smooth(0.95, 1, d)); } };
  both((s) => valve(k, s, shell)); k.body(0.36, -0.34, (t) => lerp(0.06, 0.045, t), (t) => lerp(0.1, 0.08, t), () => 0, { color: (t) => mix3(mix3(limb, amber, 0.3), brown, 0.75 * smooth(0.2, 0, t)), thin: 0.3 }, cut(k, 10), cut(k, 12));
  k.guess(() => both((s) => {
    // Two pairs of feathered feelers row it along.
    for (const [y, L, lag, sw] of [[-0.02, 0.24, 0, 0.34], [-0.075, 0.3, 1.3, 0.5]]) { const at: P3 = [s * 0.026, y, 0.4], o: Partial<Part> = { pivot: at, axis: X, swing: sw, lag }, end: P3 = [s * (0.03 + L * 0.42), y - L * 0.5, 0.4 + L * 0.62], mid: P3 = [s * (0.03 + L * 0.1), y + L * 0.04, 0.4 + L * 0.42];
      k.tube([at, mid, end], taper(0.017, 0.3), { color: (t) => mix3(limb, amber, 0.5 + 0.5 * Math.sin(t * 24)), thin: 0.25, ...o }, 9, 7);
      for (let i = 0; i < 5; i++) { const t = 0.45 + i * 0.13, a: P3 = [lerp(mid[0], end[0], t * 1.6 - 0.65), lerp(mid[1], end[1], t * 1.6 - 0.65), lerp(mid[2], end[2], t * 1.6 - 0.65)]; k.tube([a, [a[0] + s * L * 0.22, a[1] - L * 0.24, a[2] + L * (0.2 + i * 0.035)], [a[0] + s * L * 0.34, a[1] - L * 0.52, a[2] + L * (0.24 + i * 0.05)]], taper(0.0048, 0.2), { color: pale, thin: 0.7, ...o }, 5, 4); } }
    for (let i = 0; i < 3; i++) { const z = 0.17 - i * 0.13, at: P3 = [s * 0.026, -0.17, z], o: Partial<Part> = { pivot: at, axis: X, swing: 0.32, lag: i * 1.1 + (s > 0 ? 0 : Math.PI) }; k.tube([at, [s * 0.032, -0.25, z + 0.03], [s * 0.04, -0.31, z + 0.015], [s * 0.045, -0.37, z + 0.055]], taper(0.015, 0.22), { color: (t) => mix3(limb, amber, t), thin: 0.3, ...o }, 8, 6); }
  })); k.guess(() => both((s) => k.tube([[s * 0.012, -0.15, -0.27], [s * 0.015, -0.24, -0.36], [s * 0.018, -0.27, -0.45]], taper(0.013, 0.12), { color: (t) => mix3(limb, brown, t), pivot: [s * 0.012, -0.15, -0.27], axis: X, swing: 0.12 }, 7, 6))); return k;
}

// ---- Molluscs --------------------------------------------------------------------------------------------------------------------------------------

/** The head and arms of a squid-like animal that looks out of a shell: `at` is the middle of the opening, `T` the way it faces, `N` the way down (the side of its funnel). */
export function squid(k: Kit, at: P3, T: P3, N: P3, r: { x: number; n: number }, arms: number, long: number, skin: P3, light: P3, dark: P3, droop: number, inwards = 1.1): void {
  const S = over(N, T), p = (x: number, n: number, t: number): P3 => [at[0] + S[0] * x + N[0] * n + T[0] * t, at[1] + S[1] * x + N[1] * n + T[1] * t, at[2] + S[2] * x + N[2] * n + T[2] * t], fine = crisp(k), blot = (a: number, b: number) => smooth(0.25, 0.8, Math.sin(a * 21 + Math.sin(b * 9) * 1.6) * Math.sin(b * 23 + Math.sin(a * 13)));
  const H = r.n * 1.15;
  k.surface(cut(k, 22), cut(k, 28), (u, v) => { const q = v * TAU, t = lerp(-inwards, 0.8, u), g = lerp(0.82, 1, smooth(-1, 0.2, t)) * (u > 0.7 ? Math.sqrt(1 - ((u - 0.7) / 0.302) ** 2) : 1); return p(Math.sin(q) * r.x * g, Math.cos(q) * r.n * g, t * H); }, { color: (u, v) => mix3(mix3(mix3(skin, light, smooth(-0.2, 0.9, Math.cos(v * TAU))), dark, 0.7 * blot(u * 2, v * 3) * smooth(0.6, -0.4, Math.cos(v * TAU))), dark, 0.75 * smooth(0.35, 0.1, u)), thin: 0.2 });
  // Eyes with a level pupil, as living relatives have.
  for (const s of [1, -1]) { const c = p(s * r.x * 0.84, -r.n * 0.12, H * 0.3), e = Math.min(r.x, r.n) * 0.36; k.ball(c, [e * 0.66, e, e], { color: (u, v) => { const z = Math.cos(u * Math.PI), y = Math.sin(u * Math.PI) * Math.sin(v * TAU); return mix3(mix3([0.82, 0.62, 0.26], EYE, smooth(1, 0.7, Math.hypot(z * 1.35, y * 2.9))), EYE, smooth(0.72, 0.84, Math.hypot(z, y))); } }, 16, 20);
    k.surface(4, cut(k, 20), (u, v) => { const a = v * TAU, R = e * lerp(0.92, 1.4, u); return [c[0] + s * e * (0.32 - 0.95 * u ** 1.5), c[1] + Math.sin(a) * R, c[2] + Math.cos(a) * R]; }, { color: (u) => mix3(dark, skin, 0.35 + 0.65 * u), thin: 0.2 }); }
  // The mouth in the middle of the arms, with a dark beak.
  k.surface(cut(k, 7), cut(k, 14), (u, v) => { const q = v * TAU, w = 0.62 * Math.sqrt(Math.max(0.0002, 1 - u * u)); return p(Math.sin(q) * r.x * w, Math.cos(q) * r.n * w, H * (0.62 + 0.14 * Math.sqrt(u) - 0.1 * smooth(0.8, 1, u))); }, { color: (u, v) => mix3(mix3(skin, light, 0.3 + 0.35 * Math.sin(v * TAU * 9) * u), [0.17, 0.1, 0.075], smooth(0.84, 0.95, u)) });
  for (let i = 0; i < arms; i++) {
    const a = ((i + 0.5) / arms) * TAU, x = Math.sin(a), n = Math.cos(a), root = p(x * r.x * 0.55, n * r.n * 0.55, H * 0.55), L = long * (0.86 + 0.14 * Math.cos(i * 2.4)), out: P3 = [S[0] * x + N[0] * n, S[1] * x + N[1] * n, S[2] * x + N[2] * n], line3 = over(T, out);
    const go = (t: number, w: number): P3 => { const b = p(x * (r.x * 0.55 + w * L), n * (r.n * 0.55 + w * L), H * 0.55 + t * L); b[1] -= droop * L * t * t; return b; }, pts = [root, go(0.3, 0.13), go(0.66, 0.2 + 0.03 * Math.sin(i * 5)), go(1, 0.13 + 0.05 * Math.cos(i * 3))];
    k.tube(pts, (t) => r.x * 0.2 * lerp(1, 0.1, t ** 0.8) * (1 + 0.07 * Math.cos(t * 90) * fine), { color: (t, v) => mix3(mix3(skin, light, 0.65 * smooth(0.1, 0.9, Math.cos(v * TAU + Math.PI))), dark, 0.55 * smooth(0.2, 0.9, Math.sin(t * 26 + i)) * (1 - 0.5 * t)), thin: (t) => 0.2 + 0.4 * t, pivot: root, axis: line3, act: 0.5, swing: 0.09, lag: i * 1.3, loose: 0.06 }, 14, 6);
  }
  k.tube([p(0, r.n * 0.55, -H * 0.2), p(0, r.n * 0.98, H * 0.25), p(0, r.n * 1.12, H * 0.72)], (t) => r.n * lerp(0.42, 0.24, t) * (1 + 0.12 * ridge(t - 1, 0.1)), { color: (t) => mix3(light, skin, 0.5 * t), thin: 0.45 }, 9, 12, 0.85);
}

/**
 * A goniatite after Tornoceras, which is listed from Gogo (en.wikipedia.org/wiki/Gogo_Formation). Known: a smooth, flattened coil whose last turn hides the ones before
 * (en.wikipedia.org/wiki/Tornoceras), fine growth lines, and gently waved seams between its chambers. On a fossil the seams show where the shell has gone; we let them glimmer through. No soft
 * part is kept, so the body, its eyes, its ten arms and its funnel are borrowed from living squid and nautilus. `act` spreads the arms.
 */
export function goniatite(k: Kit): Kit {
  const cream: P3 = [0.86, 0.72, 0.46], chest: P3 = [0.34, 0.16, 0.08], olive: P3 = [0.46, 0.36, 0.17], dark: P3 = [0.13, 0.06, 0.05], R0 = 0.4, W = 2.15, C: P3 = [0, 0.03, -0.14], A0 = -1.0, wide = 0.172, fine = crisp(k), r = (th: number) => R0 * Math.pow(W, -th / TAU), LAST = TAU * 1.06;
  // The lines of growth bow forwards on the flank and dip back over the outer edge, and so does the lip.
  const bow = (p: number) => 0.1 * Math.sin(p * Math.PI * 1.15) - 0.13 * smooth(0.72, 1, p), prof = (v: number) => { const q = lerp(0.02, Math.PI - 0.02, v); return { p: Math.pow(Math.sin(q), 0.82), x: Math.cos(q) }; };
  const coil = (th: number, v: number): P3 => { const { p, x } = prof(v), R = r(th), a = A0 - th + bow(p) * 0.8, half = wide * lerp(0.78, R / R0, smooth(0, 0.42, p)) * (1 - 0.3 * ridge(p, 0.13)), grow = 1 + 0.0035 * Math.sin(th * 34) * fine + 0.012 * ridge(th, 0.025); return [x * half * grow, C[1] + Math.sin(a) * R * p * grow, C[2] + Math.cos(a) * R * p * grow]; };
  k.surface(cut(k, 72), cut(k, 32), (u, v) => coil(u * LAST, v), { color: (u, v) => {
    const th = u * LAST, { p } = prof(v), grow = 0.5 + 0.5 * Math.sin(th * 68), band = smooth(-0.75, -0.1, Math.sin(th * 13 + 1.1 * Math.sin(p * 7) + 1.2 * Math.sin(th * 3.1))) * smooth(0.18, 0.4, p); let c = mix3(cream, olive, 0.35 + 0.4 * smooth(0.5, 0, p)); c = mix3(c, chest, 0.82 * band * smooth(0.12, 0.5, th)); c = mix3(c, chest, 0.55 * smooth(0.9, 1, p) * smooth(0.1, 0.6, th));
    const seam = Math.abs(((th * 3.6 + 0.42 * Math.sin(p * 8.6 + 0.4) + 0.4 * smooth(0.75, 1, p)) % 1) - 0.5); c = mix3(c, cream, 0.4 * ridge(seam, 0.05) * smooth(2.4, 3.2, th) * fine); c = mix3(c, dark, 0.2 * grow * fine); return mix3(mix3(c, dark, 0.5 * ridge(p, 0.12)), dark, 0.75 * ridge(th, 0.03));
  }, thin: 0.03 });
  const N: P3 = [0, Math.sin(A0), Math.cos(A0)], T: P3 = [0, Math.cos(A0), -Math.sin(A0)], mid = R0 * 0.735;
  k.guess(() => squid(k, add(add(C, N, mid), T, 0.02), T, N, { x: 0.108, n: 0.095 }, 10, 0.36, [0.72, 0.36, 0.26], [0.95, 0.76, 0.6], [0.3, 0.09, 0.08], 0.45)); return k;
}

/**
 * A straight-shelled nautiloid: straight cones lie on the slope in front of the reef (sheet 2, from the Kentucky field guide), but no name was found for them. Known: the cone. Its bands and the
 * whole body are borrowed from other straight shells and from the living nautilus. `act` spreads the arms.
 */
export function nautiloid(k: Kit): Kit {
  const bone: P3 = [0.86, 0.78, 0.6], rust: P3 = [0.45, 0.17, 0.08], moss: P3 = [0.32, 0.3, 0.16], dark: P3 = [0.12, 0.07, 0.05], fine = crisp(k), Z0 = 0.2, L = 0.7, R = (t: number) => lerp(0.088, 0.0035, t ** 0.94);
  k.surface(cut(k, 90), cut(k, 26), (u, v) => { const q = v * TAU, w = R(u) * (1 + (0.022 * Math.sin(u * 118) * smooth(1, 0.6, u) + 0.01) * fine + 0.04 * ridge(u, 0.012)), bow = 0.012 * Math.cos(q) * smooth(0.5, 0, u); return [Math.sin(q) * w, 0.03 + Math.cos(q) * w * 1.04 - 0.02 * u * u, Z0 + bow - u * L]; }, { color: (u, v) => {
    const c0 = Math.cos(v * TAU), zig = Math.sin(u * 34 + 1.1 * Math.sin(v * TAU * 5 + 2.2 * Math.sin(u * 5)) + 1.3 * Math.sin(u * 13)), top = smooth(-0.45, 0.25, c0); let c = mix3(bone, moss, 0.4 * smooth(0.2, 1, c0)); c = mix3(c, rust, 0.7 * smooth(-0.15, 0.4, zig) * top * lerp(1, 0.6, u)); c = mix3(c, moss, 0.6 * smooth(0.72, 1, u)); c = mix3(c, dark, 0.32 * (0.5 - 0.5 * Math.sin(u * 118)) * fine); return mix3(c, dark, 0.7 * ridge(u, 0.007)); }, thin: 0.03 });
  k.guess(() => squid(k, [0, 0.03, 0.2], [0, 0, 1], [0, -1, 0], { x: 0.073, n: 0.075 }, 12, 0.225, [0.66, 0.4, 0.24], [0.95, 0.82, 0.64], [0.26, 0.11, 0.07], 0.2)); return k;
}

/**
 * A plain coiled snail. Snails lived on every reef of this age, but none was found named for this one, so it is a general shape with rounded turns. The animal in it, with its foot, feelers and eyes,
 * is borrowed from living top snails. `act` pulls it in.
 */
export function snail(k: Kit): Kit {
  const sand: P3 = [0.84, 0.66, 0.42], brick: P3 = [0.46, 0.17, 0.1], green: P3 = [0.35, 0.36, 0.2], dark: P3 = [0.12, 0.06, 0.05], flesh: P3 = [0.78, 0.6, 0.4], fine = crisp(k);
  const A = unit([0.62, 0.72, -0.42]), T0: P3 = [0.15, -0.34, 0.93], dot = A[0] * T0[0] + A[1] * T0[1] + A[2] * T0[2], T = unit(add(T0, A, -dot)), B = over(T, [-A[0], -A[1], -A[2]]), W = 1.95, TURNS = 4.3, P0 = 0.15, RR = 0.17, LIP: P3 = [0, 0.165, 0.03], O = add(LIP, B, -P0);
  const g = (th: number) => Math.pow(W, -th / TAU), shell = (th: number, v: number): P3 => { const s = g(th), q = v * TAU, b: P3 = add([B[0] * Math.cos(th), B[1] * Math.cos(th), B[2] * Math.cos(th)], T, -Math.sin(th)), rib = 1 + 0.012 * Math.sin(th * 26) * fine + 0.05 * ridge(th, 0.05), w = RR * s * rib, up = 0.31 * (1 - s); return add(add(O, b, P0 * s + Math.cos(q) * w), A, up + Math.sin(q) * w * 1.04); };
  k.surface(cut(k, 120), cut(k, 22), (u, v) => shell((u * TURNS) * TAU, v), { color: (u, v) => { const th = u * TURNS * TAU, q = v * TAU, flame = smooth(0.05, 0.6, Math.sin(th * 7 + 1.2 * Math.sin(q * 2))); let c = mix3(sand, green, 0.35 * smooth(0.2, 1, Math.sin(q))); c = mix3(c, brick, 0.8 * flame * smooth(-0.9, 0.1, Math.sin(q))); c = mix3(c, brick, 0.6 * ridge(Math.sin(q) + 0.35, 0.09)); c = mix3(c, dark, 0.22 * (0.5 + 0.5 * Math.sin(th * 26)) * fine); return mix3(mix3(c, sand, 0.5 * smooth(0.6, 0.95, u)), [0.95, 0.86, 0.7], 0.8 * ridge(th, 0.09)); }, thin: 0.03 });
  k.guess(() => {
    const home = add(LIP, T, -0.12), o: Partial<Part> = { pivot: home, axis: X, swing: 0.0005 }, spot = (a: number, b: number) => smooth(0.3, 0.8, Math.sin(a * 31 + Math.sin(b * 7) * 2) * Math.sin(b * 27 + Math.sin(a * 11) * 2));
    const wide = line([0, 0.055], [0.12, 0.1], [0.45, 0.115], [0.8, 0.075], [1, 0.012]);
    k.surface(cut(k, 40), cut(k, 24), (u, v) => { const q = v * TAU, c = Math.cos(q), e = Math.sqrt(clamp(Math.min(u / 0.06, (1.001 - u) / 0.05))), w = wide(u) * e, h = line([0, 0.05], [0.2, 0.085], [0.5, 0.09], [1, 0.012])(u); return [Math.sin(q) * w * (c < 0 ? 1.06 : 1 - 0.25 * c * c) + 0.006 * Math.sin(u * 21) * smooth(0.7, 1, Math.abs(Math.sin(q))), 0.012 + (c > 0 ? c * h * e : 0.012 * c), lerp(0.4, -0.47, u)]; }, { color: (u, v) => { const c = Math.cos(v * TAU); return c < -0.05 ? mix3(flesh, [0.95, 0.8, 0.6], 0.5) : mix3(mix3(flesh, dark, 0.55 * spot(u, v)), dark, 0.25 * c); }, thin: 0.3, ...o });
    k.tube([home, [0, 0.12, 0.1], [0, 0.085, 0.25], [0, 0.1, 0.36], [0, 0.072, 0.44], [0, 0.035, 0.475]], (t) => line([0, 0.11], [0.35, 0.105], [0.62, 0.064], [0.8, 0.06], [1, 0.03])(t), { color: (t, v) => mix3(flesh, dark, 0.15 + 0.5 * spot(t * 2, v * 2)), thin: 0.22, ...o }, 26, 16);
    both((s) => { const at: P3 = [s * 0.034, 0.115, 0.38]; k.tube([at, [s * 0.075, 0.15, 0.45], [s * 0.115, 0.145, 0.52], [s * 0.15, 0.17, 0.575]], taper(0.0135, 0.18), { color: (t) => mix3(flesh, dark, 0.25 + 0.55 * smooth(0.1, 0.8, Math.sin(t * 34))), thin: 0.4, ...o, loose: 0.05 }, 14, 8); k.ball([s * 0.052, 0.122, 0.375], [0.0165, 0.0165, 0.0165], { color: EYE, ...o }, 10, 12); });
  }); return k;
}

/**
 * An atrypid lampshell. Atrypids are recorded on the slope of the reef (sheet 2, from the Kentucky field guide). Known: a rounded shell, usually 1 to 4 cm, with one half much deeper than the other, fine branching
 * ribs, steps of growth, and inside it two coils of lime that held a feeding fringe. The fringe itself and the pale rim of flesh are borrowed from living lampshells. Its opening is towards +z; `act` gapes it.
 */
export function lampshell(k: Kit): Kit {
  const tan: P3 = [0.56, 0.4, 0.27], cream: P3 = [0.82, 0.71, 0.54], brown: P3 = [0.25, 0.12, 0.07], Z0 = -0.47, RIBS = 27, fine = lerp(0.5, 1, crisp(k));
  // Rays run from the beak behind to the round front. `a` runs from one side (-1) to the other (1).
  const rim = (a: number): [number, number] => { const q = a * Math.PI, w = 0.5 * (1 - 0.06 * Math.cos(q)); return [Math.sin(q) * w, 0.02 + Math.cos(q) * 0.475]; }, rib = (a: number, u: number) => Math.cos(a * Math.PI * RIBS) * smooth(0.08, 0.35, u), fold = (a: number, u: number) => 0.055 * ridge(a, 0.24) * u ** 2.2;
  const grow = (u: number) => { const g = (u * 6.4) % 1; return smooth(0, 0.86, g) * smooth(1, 0.9, g); };
  const half = (s: 1 | -1, deep: number): void => { k.surface(cut(k, 20), cut(k, 108), (u, v) => { const a = lerp(-1, 1, v), t = Math.pow(u, 0.86), [x, z] = rim(a), X0 = x * t * lerp(0.72, 1, smooth(0, 0.35, t)), Z = Z0 + (z - Z0) * t, off = Math.hypot(X0 / 0.5, (Z - 0.02) / 0.476), body = deep * Math.sqrt(clamp((1 - t) / 0.06)) * Math.pow(Math.max(0, 1 - off ** 2.3), 0.6) * (1 - 0.16 * Z - 0.12 * ridge(X0, 0.1) * smooth(-0.1, 0.4, Z) * s), up = Math.max(0, body) + (0.011 * grow(t) * smooth(0.1, 0.4, t) + 0.011 * rib(a, t)) * smooth(1, 0.94, t) * fine; return [X0, 0.02 + fold(a, t) + 0.01 * rib(a, t) * t ** 3 + s * (up + 0.0015), Z]; },
    { color: (u, v) => { const a = lerp(-1, 1, v), t = Math.pow(u, 0.86), r = rib(a, t), g = grow(t); let c = mix3(tan, cream, 0.5 * smooth(-0.2, 1, r) + 0.3 * smooth(0.6, 1, t)); c = mix3(c, brown, 0.55 * smooth(0.1, -0.9, r) + 0.3 * smooth(0.25, 0, g) * smooth(0.12, 0.3, t)); return mix3(c, s > 0 ? [0.36, 0.33, 0.18] : brown, 0.5 * smooth(0.55, 0.05, t) + 0.3 * smooth(0.3, 0.9, Math.sin(t * 9 + a * 7) * Math.sin(a * 11 - t * 4))); }, thin: 0.06, pivot: [0, 0.02, Z0 + 0.05], axis: X, act: s > 0 ? -0.2 : 0.07 }); };
  half(1, 0.265); half(-1, 0.115);
  k.surface(6, cut(k, 10), (u, v) => { const q = v * TAU, w = 0.05 * Math.sqrt(1 - u * u * 0.98); return [Math.sin(q) * w, 0.028 + Math.cos(q) * w * 0.7 + 0.03 * u, Z0 + 0.03 - 0.045 * u]; }, { color: mix3(tan, brown, 0.4) }); // the beak
  // Two coils stand side by side in the deep half, with the fringe along them.
  both((s) => { const way = (t: number): P3 => { const q = t * TAU * 3.5, w = lerp(0.115, 0.012, t); return [s * (0.15 - Math.cos(q) * w), 0.02 + 0.125 * t, 0.06 + Math.sin(q) * w * 1.2]; }; k.surface(cut(k, 44), 2, (u, v) => { const p = way(u), m = lerp(0.115, 0.012, u), q = u * TAU * 3.5; return [p[0] + s * Math.cos(q) * m * 0.3 * v, p[1] - 0.012 * v, p[2] - Math.sin(q) * m * 0.36 * v]; }, { color: (u, v) => mix3([0.95, 0.72, 0.55], [0.8, 0.35, 0.28], v * (0.6 + 0.4 * Math.sin(u * 200))), thin: 0.5 }); });
  k.guess(() => both((s) => k.surface(cut(k, 64), 2, (u, v) => { const a = lerp(-0.8, 0.8, u), [x, z] = rim(a), t = lerp(0.84, 0.97 + 0.012 * Math.cos(u * 260), v); return [x * t, 0.02 + fold(a, t) + 0.01 * rib(a, t) * t ** 3 + s * lerp(0.012, 0.0005, v), Z0 + (z - Z0) * t]; }, { color: (_, v) => mix3([0.86, 0.46, 0.34], [0.98, 0.84, 0.68], v), thin: 0.5, pivot: [0, 0.02, Z0 + 0.05], axis: X, act: s > 0 ? -0.195 : 0.067 }))); return k;
}

const ROW: Habit = { gait: 'row', wave: 4, roughness: 0.28, coat: 0.9, grain: 0.35 }, SHELL: Habit = { gait: 'walk', wave: 4, roughness: 0.36, coat: 0.8, grain: 0.3 };
export const shells: Record<string, Make> = {
  montecaris: { build: montecaris, habit: ROW, beat: 5, effort: 0.7 }, concavicaris: { build: concavicaris, habit: { ...ROW, roughness: 0.2, grain: 0.15 }, beat: 6, long: 7 }, ostracod: { build: ostracod, habit: { ...ROW, grain: 0.3 }, beat: 7, long: 6 },
  goniatite: { build: goniatite, habit: { ...SHELL, roughness: 0.26 }, beat: 1.6, long: 7, pitch: 0 }, gogonautiloid: { build: nautiloid, habit: SHELL, beat: 1.6, pitch: 0 }, snail: { build: snail, habit: { ...SHELL, tuck: 0.96 }, beat: 1, long: 6.5, pitch: 0 }, lampshell: { build: lampshell, habit: { ...SHELL, roughness: 0.5, grain: 0.6 }, beat: 1, long: 6, pitch: 0 },
};
