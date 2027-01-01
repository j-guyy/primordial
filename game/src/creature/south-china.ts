import { fbm, lerp, smooth } from '../core/noise.ts';
import { twoTone } from './bear-gulch.ts';
import { carved, foil } from './carved.ts';
import { amorphognathus, SWIM } from './conodonts.ts';
import { PROETID_CURL, pseudophillipsia } from './proetid.ts';
import { fins, fork } from './gogo-armoured.ts';
import { add, arms, bump, eye, flow, hinge, keel, leaf, many, matt, mix3, put, rudder, sail, sheer, taper, TAU, teeth, times, tip, trunk, unit, X, zAt, type Fish } from './gogo-fish.ts';
import { squid } from './gogo-shells.ts';
import type { Make } from './gogo.ts';
import { only } from './known.ts';
import { both, Flock, Kit, type P3, type Part } from './kit.ts';

/**
 * The animals of a sponge reef in South China, about 252 million years ago, in the last clear sea before the end of the Permian. What is known, borrowed or guessed stands beside each. No colour is
 * known for any of them, so every colour is ours.
 */
const ENAMEL: P3 = [0.93, 0.89, 0.78], ROOT: P3 = [0.5, 0.4, 0.3], SPINE: P3 = [0.5, 0.45, 0.37];

/** Steel blue above and white below, parted by an uneven line, with faint bars that break up towards the belly, small flecks, and a few healed scratches. */
const pelagic = (t: number, a: number): P3 => {
  const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 11 + 3, b * 8 + 5, 3, 41), fine = fbm(t * 120, b * 60, 2, 43), w = x + 0.13 * (n - 0.5), line = 0.53 + 0.05 * Math.sin(t * 9);
  let c = mix3([0.045, 0.085, 0.15], [0.16, 0.25, 0.33], smooth(0.05, 0.42, w)); const bar = smooth(0.2, 0.75, Math.sin(t * 66 - x * 9 + 2.4 * fbm(t * 9, b * 6, 2, 7)) * (0.7 + 0.6 * n)) * smooth(0.56, 0.3, x) * smooth(0.22, 0.34, t) * smooth(0.98, 0.84, t); c = mix3(c, [0.025, 0.05, 0.095], 0.62 * bar);
  c = mix3(c, [0.5, 0.56, 0.57], smooth(line - 0.11, line, w) * 0.85); c = mix3(c, [0.86, 0.86, 0.83], smooth(line - 0.01, line + 0.08, w)); c = mix3(c, [0.42, 0.5, 0.53], 0.3 * smooth(0.62, 0.8, fbm(t * 90 + 9, b * 80, 2, 77)) * smooth(0.5, 0.3, x));
  const cut = bump(t - 0.43 - 0.35 * (b - 0.1), 0.0016) * smooth(0.06, 0.08, b) * smooth(0.17, 0.14, b) + bump(t - 0.6 + 0.5 * (b + 0.12), 0.0014) * smooth(-0.18, -0.15, b) * smooth(-0.07, -0.1, b); c = mix3(c, [0.62, 0.66, 0.66], 0.55 * cut); c = mix3(c, [0.05, 0.09, 0.15], 0.85 * smooth(0.84, 0.96, t)); return times(c, 0.84 + 0.32 * fine);
};
/** A hunter of the reef's edge: brown saddles with pale rims over sand, and dark flecks that gather on the back. */
const bottom = (t: number, a: number): P3 => {
  const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 12 + 3, b * 9 + 5, 3, 51), fine = fbm(t * 110, b * 56, 2, 53), w = x + 0.2 * (n - 0.5), s = Math.sin(t * 33 + 0.8 + 1.3 * (fbm(t * 6, b * 5, 2, 9) - 0.5) * 2) - 1.1 * smooth(0.25, 0.62, x);
  let c = mix3([0.2, 0.155, 0.11], [0.38, 0.31, 0.215], smooth(0.1, 0.5, w)); c = mix3(c, [0.52, 0.44, 0.31], 0.55 * bump(s - 0.12, 0.16) * smooth(0.6, 0.4, x)); c = mix3(c, [0.085, 0.064, 0.05], 0.78 * smooth(0.18, 0.5, s)); c = mix3(c, [0.07, 0.055, 0.045], 0.7 * smooth(0.64, 0.72, fbm(t * 52, b * 32, 2, 57)) * smooth(0.66, 0.35, x));
  c = mix3(c, [0.8, 0.74, 0.62], smooth(0.52, 0.7, w)); c = mix3(c, [0.2, 0.155, 0.11], smooth(0.8, 0.93, t)); return times(c, 0.82 + 0.34 * fine);
};
/**
 * Sinohelicoprion, "the cutter". Known: only teeth, from Changxing and its neighbours: a curved row of them, each edge cut like a saw. Everything else is borrowed from relatives whose bodies are known, such as
 * Fadenia and Caseodus: a body built like a tuna's, a tail with two lobes of nearly the same size, one large back fin without a spine, and no fins on the belly (en.wikipedia.org/wiki/Helicoprion). Whether the row
 * stood in the lower or the upper jaw is not certain (doi.org/10.1002/ar.24046); we put it in the lower one. `act` opens the jaws.
 */
function sinohelicoprion(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.011], [0.03, 0.026], [0.08, 0.046], [0.18, 0.073], [0.32, 0.087], [0.5, 0.074], [0.7, 0.041], [0.88, 0.016], [1, 0.009]), bot: flow([0, 0.009], [0.03, 0.02], [0.09, 0.041], [0.2, 0.067], [0.34, 0.08], [0.52, 0.066], [0.72, 0.034], [0.89, 0.014], [1, 0.008]),
    wide: flow([0, 0.011], [0.03, 0.022], [0.08, 0.038], [0.18, 0.057], [0.32, 0.066], [0.5, 0.054], [0.72, 0.027], [0.88, 0.0145], [1, 0.007]), mid: flow([0, -0.006], [0.12, -0.012], [0.32, 0], [0.7, 0.002], [1, 0.006]),
    long: 0.86, blunt: 0.035, jaw: 0.108, gill: 0.196, open: 0.6, raise: 0.13, roof: 0.44, over: 0.026, rows: 52, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.003 + 0.075 * smooth(0.35, 1.12, t) ** 1.9,
skin: pelagic, 
  };
  k.guess(() => { // all but the teeth in the middle is borrowed or made up
  carved(k, f, { eye: [0.086, 0.42, 0.0125], iris: [0.3, 0.36, 0.34], gills: [0.17, 0.222], reach: [0.5, 0.62] });
  const top: P3 = [0.085, 0.15, 0.235], low: P3 = [0.74, 0.77, 0.77], dark = (v: number, c: number): P3 => mix3(mix3(mix3(top, [0.16, 0.25, 0.34], 0.55 * smooth(0.15, 0.5, c) * smooth(0.5, 0.05, v)), [0.035, 0.06, 0.1], 0.75 * Math.max(smooth(0.6, 1, v), smooth(0.14, 0.02, c) * 0.7, smooth(0.72, 0.9, c))), [0.34, 0.42, 0.48], 0.6 * smooth(0.95, 1, c));
  const back = (t: number, up: 1 | -1, sink = 0.5): P3 => [0, f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * sink, zAt(f, t)];
  foil(k, f, { at: back(0.33, 1, 0.9), out: [0, 1, 0], back: [0, 0, -1], long: 0.15, thick: 0.1, front: flow([0, 0], [0.4, 0.062], [0.8, 0.132], [1, 0.178]), rear: flow([0, 0.165], [0.1, 0.136], [0.4, 0.142], [0.8, 0.176], [1, 0.196]), color: dark });
  both((s) => { const p = back(0.27, -1, 0.34), at: P3 = [s * f.wide(0.27) * 0.86, p[1], p[2]]; foil(k, f, { at, out: unit([s * 0.86, -0.42, -0.1]), back: unit([s * -0.06, 0.06, -1]), long: 0.19, thick: 0.13, front: flow([0, 0], [0.35, 0.05], [0.75, 0.128], [1, 0.19]), rear: flow([0, 0.085], [0.12, 0.088], [0.4, 0.108], [0.75, 0.156], [1, 0.204]), cup: -0.1 * s, color: (v, c, side) => (side * s > 0 ? dark(v, c) : mix3(low, [0.1, 0.13, 0.18], 0.9 * Math.max(smooth(0.78, 0.98, v), smooth(0.86, 1, c)))), o: { pivot: at, axis: [0.35, s, 0], swing: 0.09, lag: s > 0 ? 0 : 0.5 } }); });
  // A tail like a new moon: two stiff blades of nearly one length, as lasting fast swimmers have.
  for (const up of [1, -1] as const) foil(k, f, { at: [0, f.mid(0.96), zAt(f, 0.955)], out: [0, up, 0], back: [0, 0, -1], long: up > 0 ? 0.175 : 0.158, thick: 0.11, front: flow([0, -0.03], [0.12, 0.012], [0.45, 0.056], [0.8, 0.098], [1, 0.135]), rear: flow([0, 0.052], [0.15, 0.062], [0.45, 0.088], [0.8, 0.12], [1, 0.15]), color: dark, cuts: [24, 28] });
  // A flat ridge on each side of the root of the tail, as all lasting fast swimmers have.
  both((s) => put(k, f, many(k, 12, 6), 5, (u, v) => { const t = lerp(0.84, 0.99, u), h = 0.011 * Math.sin(u * Math.PI); return [s * (f.wide(t) * 0.95 + h * Math.sin(v * Math.PI)), f.mid(t) + (v - 0.5) * 0.007, zAt(f, t)]; }, { color: [0.09, 0.15, 0.24] }));
  });
  // The cutter: an arc of teeth on edge along the middle of the lower jaw. The newest and largest stand at the back, and older ones are pushed forwards and down over the chin.
  const H = hinge(f), zc = zAt(f, 0.072), yc = f.mid(0.066) - 0.013, R = 0.026, n = k.detail >= 0.6 ? 13 : 7, o: Partial<Part> = { pivot: H, axis: X, act: f.open }, at = (q: number, r: number): [number, number] => [yc + Math.sin(q) * r, zc + Math.cos(q) * r];
  k.surface(many(k, 60, 10), many(k, 9, 6), (u, v) => { const q = lerp(2.5, -0.3, u), a = v * TAU, r = R * lerp(0.94, 0.75, u), [y, z] = at(q, r + Math.cos(a) * 0.0042); const joint = 1 - 0.16 * Math.abs(Math.cos(u * n * Math.PI)) ** 6; return [Math.sin(a) * 0.0046 * joint, y, z]; }, { color: (u) => mix3(ROOT, [0.4, 0.2, 0.17], 0.75 * Math.abs(Math.cos(u * n * Math.PI)) ** 5), ...o });
  for (let i = 0; i < n; i++) { const e = i / (n - 1), q = lerp(2.3, -0.2, e), size = lerp(1.18, 0.5, e ** 1.3) * (13 / n) ** 0.5, half = 0.18 * size, h = 0.0138 * size, r0 = R * lerp(0.92, 0.74, e) + 0.003;
    k.surface(many(k, 44, 5), many(k, 14, 8), (u, v) => { const a = v * TAU, w = Math.cos(a), saw = 1 + 0.17 * Math.sin(u * 62) * smooth(0.55, 0.97, Math.abs(w)) * (1 - 0.5 * u), L = half * (1 - u) ** 0.92 * saw, [y, z] = at(q + w * L + 0.03 * u * u, r0 + u * h); return [Math.sin(a) * 0.0042 * size * (1 - u * 0.85) * Math.sqrt(Math.max(0.05, 1 - w * w * 0.9)), y, z]; }, { color: (u, v) => mix3(mix3(ROOT, ENAMEL, smooth(0.02, 0.22, u)), [0.72, 0.64, 0.5], 0.4 * smooth(0.6, 1, Math.abs(Math.cos(v * TAU)))), ...o }); }
  // Small flat teeth along the sides held what the cutter cut.
  if (k.detail >= 0.6) k.guess(() => both((s) => { for (let i = 0; i < 12; i++) { const t = lerp(0.045, 0.1, i / 11), x = s * f.wide(t) * tip(f, t) * 0.8; for (const low of [0, 1]) k.ball([x, f.mid(t) + (low ? 0.001 : -0.002), zAt(f, t)], [0.0034, 0.0013, 0.0023], { color: [0.78, 0.72, 0.6], pivot: H, axis: X, act: low ? f.open : -f.raise }, 5, 6); } }));
  return k;
}

/**
 * A large shark with fin spines. Known from South China near this time: teeth and spines of ctenacanth-like sharks. Its body follows whole fossils of older relatives: two back fins, each behind a ribbed spine, and a
 * tail with a longer upper lobe. That such a one hunted here, and its size, is our guess.
 */
function ctenacanth(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.022], [0.03, 0.042], [0.09, 0.06], [0.2, 0.079], [0.32, 0.085], [0.52, 0.066], [0.72, 0.038], [0.88, 0.02], [1, 0.006]), bot: flow([0, 0.016], [0.03, 0.03], [0.1, 0.052], [0.22, 0.072], [0.36, 0.076], [0.54, 0.056], [0.74, 0.03], [0.88, 0.016], [1, 0.005]),
    wide: flow([0, 0.03], [0.03, 0.052], [0.09, 0.07], [0.19, 0.078], [0.32, 0.072], [0.52, 0.049], [0.74, 0.025], [0.9, 0.012], [1, 0.004]), mid: flow([0, -0.014], [0.1, -0.014], [0.3, 0], [0.74, 0.006], [0.88, 0.022], [1, 0.07]),
    long: 0.97, blunt: 0.045, jaw: 0.14, gill: 0.236, open: 0.66, raise: 0.14, roof: 0.42, over: 0.014, rows: 52, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.006 + 0.09 * smooth(0.25, 1.1, t) ** 1.6,
    skin: bottom,
  };
  carved(k, f, { eye: [0.082, 0.5, 0.0115], iris: [0.5, 0.42, 0.2], gills: [0.165, 0.228], reach: [0.55, 0.6], box: () => 2.15 }); teeth(k, f, 14, 0.011, 0.01);
  const brown: P3 = [0.17, 0.13, 0.095], under: P3 = [0.66, 0.58, 0.46], tone = (v: number, c: number): P3 => mix3(mix3(brown, [0.36, 0.29, 0.2], 0.5 * smooth(0.1, 0.5, c)), [0.07, 0.055, 0.045], 0.75 * Math.max(smooth(0.8, 1, v), smooth(0.86, 1, c)));
  // A ribbed spine stands in front of each back fin, clear of it from the middle up.
  for (const [a, h, long] of [[0.3, 0.125, 0.15], [0.6, 0.095, 0.115]]) { const at: P3 = [0, f.mid(a) + f.top(a) * 0.88, zAt(f, a)]; foil(k, f, { at, out: [0, 1, 0], back: [0, 0, -1], long: h, thick: 0.12, front: flow([0, 0], [0.5, 0.4 * h], [1, 0.95 * h]), rear: flow([0, long], [0.14, long * 0.8], [0.5, long * 0.82], [1, 0.95 * h + long * 0.3]), color: tone });
    k.tube([add(at, [0, -0.02, 0.012]), add(at, [0, h * 0.5, 0.012 - h * 0.3]), add(at, [0, h * 1.0, 0.014 - h * 0.7])], (t) => 0.0098 * (1.03 - t) ** 0.8 * (1 + 0.05 * Math.sin(t * 70)), { color: (t, v) => mix3(mix3(SPINE, ENAMEL, 0.55 * t), [0.2, 0.155, 0.12], 0.55 * Math.abs(Math.sin(v * 25)) * (1 - 0.6 * t)), side: f.sway(a) }, 18, 14, 1); }
  const pair = (t: number, low: number, long: number, wide: number, swing: number, lag: number) => both((s) => { const at: P3 = [s * f.wide(t) * Math.sqrt(1 - low * low) * 0.9, f.mid(t) - f.bot(t) * low * 0.95, zAt(f, t)]; foil(k, f, { at, out: unit([s * 0.84, -0.5, -0.12]), back: unit([s * -0.08, 0.08, -1]), long, thick: 0.13, front: flow([0, 0], [0.4, 0.2 * long], [0.8, 0.52 * long], [1, 0.78 * long]), rear: flow([0, wide], [0.15, wide * 1.05], [0.5, wide * 0.6 + 0.5 * long], [1, 0.78 * long + wide * 0.22]), cup: -0.1 * s, color: (v, c, side) => (side * s > 0 ? tone(v, c) : mix3(under, brown, 0.8 * Math.max(smooth(0.85, 1, v), smooth(0.88, 1, c)))), o: { pivot: at, axis: [0.35, s, 0], swing, lag: lag + (s > 0 ? 0 : 0.5) } }); });
  pair(0.255, 0.55, 0.17, 0.1, 0.1, 0); pair(0.545, 0.8, 0.08, 0.06, 0.08, 1.6);
  { const t = 0.74, at: P3 = [0, f.mid(t) - f.bot(t) * 0.85, zAt(f, t)]; foil(k, f, { at, out: [0, -1, 0], back: [0, 0, -1], long: 0.055, thick: 0.12, front: flow([0, 0], [1, 0.06]), rear: flow([0, 0.06], [0.2, 0.052], [1, 0.08]), color: tone, cuts: [14, 20] }); }
  // The body runs up into the longer upper lobe of the tail.
  foil(k, f, { at: [0, f.mid(0.9), zAt(f, 0.9)], out: unit([0, 0.62, -0.78]), back: unit([0, -0.78, -0.62]), long: 0.2, thick: 0.1, front: flow([0, -0.022], [0.5, -0.018], [1, 0.004]), rear: flow([0, 0.075], [0.4, 0.05], [0.8, 0.042], [1, 0.03]), color: tone, cuts: [24, 28] });
  foil(k, f, { at: [0, f.mid(0.88), zAt(f, 0.88)], out: unit([0, -0.8, -0.6]), back: unit([0, 0.6, -0.8]), long: 0.15, thick: 0.1, front: flow([0, -0.03], [0.5, 0.0], [1, 0.03]), rear: flow([0, 0.1], [0.4, 0.085], [1, 0.06]), color: tone, cuts: [22, 28] }); return k;
}

/** Changxingia, a coelacanth named after Changxing, known since 1981. Its outline follows that description at second hand and its living relative; about 40 cm is our guess. The white flecks are borrowed from the living one. */
function changxingia(k: Kit): Kit {
  const deep: P3 = [0.085, 0.11, 0.16], side: P3 = [0.2, 0.255, 0.33], pale: P3 = [0.9, 0.88, 0.82], f: Fish = {
    top: flow([0, 0.03], [0.04, 0.056], [0.12, 0.085], [0.28, 0.115], [0.48, 0.108], [0.7, 0.068], [0.88, 0.034], [1, 0.006]), bot: flow([0, 0.018], [0.04, 0.036], [0.13, 0.066], [0.28, 0.096], [0.48, 0.09], [0.7, 0.054], [0.88, 0.028], [1, 0.005]), wide: flow([0, 0.026], [0.05, 0.05], [0.14, 0.068], [0.3, 0.07], [0.5, 0.054], [0.75, 0.028], [1, 0.004]), mid: flow([0, -0.022], [0.16, -0.018], [0.45, 0], [1, 0.002]),
    long: 0.97, blunt: 0.04, jaw: 0.12, gill: 0.255, open: 0.5, raise: 0.14, roof: 0.38, rows: 30, round: 17, edge: 0.0034, sway: (t) => 0.003 + 0.055 * smooth(0.45, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 14, a * 9 * taper(t), 3, 51); let c = mix3(mix3(deep, side, smooth(0.12, 0.6, x + 0.3 * (n - 0.5))), pale, 0.5 * smooth(0.72, 1, x)); { const q = t * 34 + 1.3 * Math.sin(a * 41 + 2 * n), w = a * 26 + 1.1 * Math.sin(t * 47 + 3 * n); c = mix3(c, pale, 0.62 * smooth(0.6, 0.78, fbm(q, w, 2, 29))); } return matt(times(c, 0.84 + 0.32 * n)); },
    skull: (t, a, c) => times(c, 1 - 0.45 * Math.max(bump(t - 0.15 - 0.06 * Math.abs(a), 0.005), bump(Math.abs(a) * 2 - 0.4, 0.013) * smooth(0.06, 0.1, t))), carve: (t, a) => -0.04 * bump(t - 0.15 - 0.06 * Math.abs(a), 0.007),
  };
  trunk(k, f, 28); eye(k, f, 0.086, 0.18, 0.017, [0.4, 0.55, 0.42], 0.1, 0.55, 0.78, 0.35); const fin = sheer((s, v) => mix3(mix3([0.1, 0.13, 0.19], [0.3, 0.35, 0.42], smooth(0.3, 0.95, v)), pale, 0.45 * smooth(0.62, 0.78, fbm(s * 13, v * 6, 2, 71))));
  sail(k, f, 0.31, 0.39, 1, leaf(0.13, 0.35, 0.5), [0.3, 1.0], 9, fin); keel(k, f, 0.57, 1, { long: 0.06, wide: 0.02, thick: 0.012, rays: 16, reach: 0.075, lean: 0.7, fan: [-0.5, 1.2], tint: fin }); keel(k, f, 0.64, -1, { long: 0.055, wide: 0.019, thick: 0.011, rays: 15, reach: 0.07, lean: 0.8, fan: [-0.5, 1.2], tint: fin });
  arms(k, f, 0.27, 0.35, { long: 0.075, wide: 0.022, thick: 0.013, rays: 18, reach: 0.078, out: [0.75, -0.35, -0.6], tint: fin, fan: [-0.55, 1.15], swing: 0.4 }); arms(k, f, 0.48, 0.44, { long: 0.055, wide: 0.018, thick: 0.011, rays: 14, reach: 0.06, out: [0.5, -0.65, -0.6], tint: fin, fan: [-0.55, 1.15], swing: 0.3, lag: 3.1 }); rudder(k, f, 0.73, 0.13, 0.13, 1.0, 44, fin, 0.07, 0.3); return k;
}

/** Sinoplatysomus, a ray-finned fish with a tall, flat body, named from Meishan. Long fins above and below and a forked tail are usual in its family. Its silver, and the bars across it, are ours. */
function sinoplatysomus(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.03], [0.04, 0.07], [0.14, 0.15], [0.34, 0.255], [0.5, 0.235], [0.72, 0.115], [0.88, 0.042], [1, 0.006]), bot: flow([0, 0.02], [0.05, 0.05], [0.16, 0.115], [0.36, 0.2], [0.52, 0.19], [0.73, 0.09], [0.88, 0.034], [1, 0.005]), wide: flow([0, 0.018], [0.05, 0.034], [0.16, 0.054], [0.34, 0.058], [0.55, 0.042], [0.8, 0.018], [1, 0.003]), mid: flow([0, -0.07], [0.2, -0.045], [0.5, 0], [0.86, 0.01], [1, 0.045]),
    long: 0.88, blunt: 0.035, jaw: 0.085, gill: 0.24, open: 0.4, raise: 0.08, roof: 0.35, rows: 26, round: 22, edge: 0.0018, diamond: true, sway: (t) => 0.003 + 0.07 * smooth(0.45, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 14, a * 9, 3, 33), bar = smooth(0.35, 0.75, Math.sin(t * 20 + 0.4 + 0.7 * (n - 0.5) + 0.5 * x)) * smooth(0.95, 0.6, x); return matt(times(mix3(mix3(mix3([0.13, 0.2, 0.2], [0.62, 0.64, 0.56], smooth(0.06, 0.36, x + 0.25 * (n - 0.5))), [0.86, 0.85, 0.78], smooth(0.45, 0.85, x)), [0.07, 0.1, 0.12], 0.8 * bar), 0.84 + 0.32 * n)); },
    // Bones of the cheek and the gill cover, each grooved, with a rosy gold sheen.
    skull: (t, a, c) => { const x = Math.abs(a) * 2, seam = Math.max(bump(t - 0.165 - 0.05 * (x - 0.5) ** 2, 0.0035) * smooth(0.1, 0.2, x), bump(x - 0.34 - 0.5 * (t - 0.1), 0.012) * smooth(0.13, 0.15, t), bump(x - 0.62, 0.012) * smooth(0.16, 0.18, t)), groove = 0.5 + 0.5 * Math.sin(Math.atan2(x - 0.48, (t - 0.24) * 4) * 46); return times(mix3(c, [0.62, 0.46, 0.27], 0.38 * smooth(0.15, 0.5, x)), (1 - 0.6 * seam) * (1 - 0.2 * groove * smooth(0.168, 0.185, t))); }, carve: (t, a) => -0.03 * bump(t - 0.165 - 0.05 * (Math.abs(a) * 2 - 0.5) ** 2, 0.005),
  };
  trunk(k, f, 20); eye(k, f, 0.1, 0.17, 0.025, [0.72, 0.56, 0.25], 0.1, 0.6, 0.72, 0.35); const fin = sheer(twoTone([0.34, 0.28, 0.16], [0.74, 0.6, 0.34])); sail(k, f, 0.42, 0.86, 1, leaf(0.13, 0.14, 0.25), [0.4, 1.15], 34, fin); sail(k, f, 0.46, 0.86, -1, leaf(0.11, 0.14, 0.25), [0.4, 1.15], 30, fin);
  fins(k, f, 0.27, 0.34, { long: 0.12, wide: 0.035, rays: 12, tint: fin, droop: 0.4, rear: 0.45, swing: 0.5 }); fork(k, f, 0.86, 0.19, 24, fin, 0.03); return k;
}

const SEA: P3 = [0.13, 0.06, 0.05];
interface Coiled { /** How much wider the coil gets in one turn, and how many turns. */ grow: number; turns: number; /** Middle line, half height and half width of a turn, as shares of the radius there. */ line: number; tall: number; wide: number; ribs?: number; keel?: number; paint: (th: number, q: number, rib: number) => P3; arms: number; skin: P3; light: P3; hood?: P3; face: [number, number] }
/** A shell rolled up in one plane, its opening towards +z and a little down, with an animal that looks out. */
function coiled(k: Kit, o: Coiled): Kit {
  const R0 = 0.4, A0 = -0.95, C: P3 = [0, 0.03, -0.12], LAST = TAU * o.turns, r = (th: number) => R0 * Math.pow(o.grow, -th / TAU), turns = many(k, 54 * o.turns, 30), N: P3 = [0, Math.sin(A0), Math.cos(A0)], T: P3 = [0, Math.cos(A0), -Math.sin(A0)];
  // `q` runs round the tube: 0 on the outer edge, 0.5 on the inner. Ribs swell towards the edge into low knobs, and stop before it.
  const rib = (th: number, q: number): number => { if (!o.ribs) return 0; const c = Math.cos(q * TAU), w = 0.5 + 0.5 * Math.cos(th * o.ribs + 0.5 * c); return w ** 2.2 * smooth(-0.75, 0.1, c) * smooth(0.97, 0.7, c) * (1 + 0.9 * bump(c - 0.55, 0.22)); };
  k.surface(turns, many(k, 26, 12), (u, v) => { const th = u * LAST, R = r(th), c = Math.cos(v * TAU), s = Math.sin(v * TAU), b = 0.05 * rib(th, v) * smooth(0, 0.12, th), edge = (o.keel ?? 0) * bump(s, 0.16) * (c > 0 ? 1 : 0), lip = 1 + 0.03 * bump(th, 0.05), a = A0 - th + 0.05 * (1 - c), d = o.line + c * o.tall * lip * (1 + b * 0.5) + edge; return [Math.sign(s) * Math.abs(s) ** 0.85 * o.wide * R * (1 + b * 2.4) * lip, C[1] + Math.sin(a) * R * d, C[2] + Math.cos(a) * R * d]; },
    { color: (u, v) => { const th = u * LAST; return mix3(mix3(o.paint(th, v, rib(th, v)), SEA, 0.5 * bump(Math.cos(v * TAU) + 1, 0.22)), SEA, 0.7 * bump(th, 0.03)); }, thin: 0.03 });
  const at = add(add(C, N, R0 * o.line), T, 0.02), [x, n] = o.face; if (o.arms) k.guess(() => squid(k, at, T, N, { x, n }, o.arms, o.hood ? 0.22 : 0.34, o.skin, o.light, SEA, 0.3));
  // The leathery hood with which a living nautilus shuts its door. It lies over the head, on the side of the earlier turns.
  if (o.hood) k.guess(() => k.surface(many(k, 12, 6), many(k, 16, 8), (u, v) => { const a = (v - 0.5) * 2.5, t = lerp(-0.05, 0.16, u), w = 1 - 0.45 * u ** 2, p = add(add(at, N, -Math.cos(a) * n * 1.28 * w), T, t); return [Math.sin(a) * x * 1.28 * w, p[1], p[2]]; }, { color: (u, v) => mix3(o.hood!, [0.92, 0.82, 0.66], 0.7 * smooth(0.62, 0.7, fbm(u * 7, v * 9, 1, 3))), thin: 0.1 })); return k;
}
/**
 * Pseudotirolites, one of the last ammonoids of the Permian. Known: a flat coil whose older turns stay in view, strong ribs with knobs, and a low keel on its outer edge; it lived beside nautiloids in the sea of South China.
 * How large it grew is our guess, and the soft body with its ten arms is borrowed from living squid.
 */
const pseudotirolites = (k: Kit, arms = 10): Kit => coiled(k, { grow: 1.95, turns: 3.3, line: 0.76, tall: 0.245, wide: 0.2, ribs: 15, keel: 0.03, arms, skin: [0.84, 0.35, 0.24], light: [1, 0.78, 0.58], face: [0.07, 0.085],
  paint: (th, v, rib) => { const c = Math.cos(v * TAU), n = fbm(th * 3, v * 7, 2, 61); return mix3(mix3(mix3([0.92, 0.5, 0.2], [0.44, 0.14, 0.07], 0.85 * smooth(0.35, 0.75, n + 0.25 * c)), [1, 0.93, 0.74], 0.85 * rib), [0.3, 0.12, 0.07], 0.55 * bump(c - 1, 0.12)); } });
/** A coiled nautiloid after Liroceras and its neighbours: a smooth, swollen shell. The stripes and the hood over its door are borrowed from the living nautilus. */
const nautilid = (k: Kit): Kit => coiled(k, { grow: 2.9, turns: 1.5, line: 0.64, tall: 0.36, wide: 0.36, arms: 14, skin: [0.72, 0.5, 0.34], light: [0.96, 0.85, 0.68], hood: [0.5, 0.2, 0.1], face: [0.125, 0.12],
  paint: (th, v) => { const c = Math.cos(v * TAU), s = Math.sin(th * 10 + 1.5 * c + 1.1 * Math.sin(th * 3)); return mix3(mix3([0.93, 0.84, 0.68], [0.7, 0.5, 0.33], 0.7 * smooth(-0.2, 1, c)), [0.55, 0.2, 0.1], 0.9 * smooth(0.1, 0.5, s) * smooth(-0.9, -0.2, c) * smooth(0.1, 0.5, th)); } });

const hide = { roughness: 0.27, coat: 0.85, grain: 0.35 }, shell = { wave: 0, roughness: 0.3, coat: 0.6 };
export const REEF_FOLK: Record<string, Make> = {
  sinohelicoprion: { build: sinohelicoprion, habit: { wave: 4.4, ...hide }, beat: 4 }, ctenacanth: { build: ctenacanth, habit: { wave: 4.6, ...hide, roughness: 0.42 }, beat: 3 }, changxingia: { build: changxingia, habit: { wave: 4, ...hide, roughness: 0.4 }, beat: 2.4 },
  /* Of Clarkina only the teeth are known. The body is that of its relatives whose soft parts were kept. */ clarkina: { build: (k) => amorphognathus(k), habit: { ...SWIM, wave: 9 }, beat: 6 },
  sinoplatysomus: { build: sinoplatysomus, habit: { wave: 5, roughness: 0.26, coat: 0.8, grain: 0.2 }, beat: 6 }, pseudotirolites: { build: (k) => pseudotirolites(k), habit: shell, beat: 1.6, pitch: 0 }, nautilid: { build: nautilid, habit: { ...shell, roughness: 0.22 }, beat: 1.4, pitch: 0 },
  pseudophillipsia: { build: pseudophillipsia, habit: { wave: 0, roughness: 0.4, coat: 0.5, grain: 0.3, curl: PROETID_CURL }, beat: 7, pitch: 0 },
};
export const reefFlock = (id: string, count: number, detail = 1): Flock => { const m = REEF_FOLK[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); };

/** Shells of Pseudotirolites with nobody left in them. */
export const emptyShells = (count: number, detail = 1): Flock => new Flock(count, pseudotirolites(new Kit(detail), 0), shell);

/** Only the teeth in the middle of the jaw of Sinohelicoprion, or everything but them. */
export const toothRow = (f: Flock, row = true): Flock => { const made = f.mesh.geometry.userData.made as number[]; return only(f, (c) => c.every((i) => !made[i]) === row); };
/** Where that row lies on a body of length 1, its middle. */
export const ROW = { y: -0.0035, z: 0.436 };
/** Claraia, a clam as thin as a leaf that lay flat on the mud: a round valve with fine rings and rays, one unit wide. */
export const claraia = (count: number, detail = 1): Flock => new Flock(count, new Kit(detail).surface(18, detail > 1 ? 72 : 30, (u, v) => { const a = v * TAU, r = 0.5 * u * (1 - 0.13 * smooth(0.9, 1, Math.cos(a))), h = 0.13 * (1 - u * u) ** 0.8 + 0.004 * Math.sin(u * 44) * u; return [Math.sin(a) * r, h, Math.cos(a) * r + 0.06 * (1 - u)]; }, { color: (u, v) => mix3([0.3, 0.2, 0.14], [0.86, 0.74, 0.56], 0.35 + 0.3 * Math.sin(u * 44) + 0.18 * Math.sin(v * TAU * 20) * u) }), shell);
