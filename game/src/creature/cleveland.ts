import { fbm, lerp, smooth } from '../core/noise.ts';
import { coat, crescent, GULCH, slits, twoTone } from './bear-gulch.ts';
import { arthrodire, fins, fork, slicer, two, type Hunter } from './gogo-armoured.ts';
import { add, bump, eye, flow, leaf, many, matt, mix3, put, sail, taper, TAU, teeth, times, trunk, zAt, type Fish } from './gogo-fish.ts';
import type { Make } from './gogo.ts';
import { iowagnathus } from './iowa.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';

/**
 * The animals of the open sea over Cleveland, Ohio, about 361 million years ago. The black shale there keeps the head and chest plates of the armoured fish, and of the sharks the
 * outline of the skin, muscle and last meals. No fossil there keeps its colour, so every colour is ours: dark above and pale below, as in hunters of the open sea today.
 */
const SPINE: P3 = [0.56, 0.47, 0.34], WORN: P3 = [0.88, 0.82, 0.68];

// ---- The armoured fish ----------------------------------------------------------------------------------------------------------------------------

/**
 * Dunkleosteus terrelli. Known: about 3.4 m in a usual grown one (doi.org/10.3390/d15030318), with a short, deep, rounded body; jaws that open at least 65 to 70 degrees and bear blades, not teeth,
 * with a pair of fangs in front (doi.org/10.1002/ar.70075); a neck joint that lifts the head. The smallest jaws are slim, like scissors, and have low fangs (dev.cmnh.org/dunkjaws). Its rear was never
 * found: the crescent of a tail is worked out from fast hunters of today (doi.org/10.7717/peerj.4081), and the back fin and hind fins are borrowed from relatives.
 */
const DUNK: Hunter = { neck: 0.185, shield: 0.37, jaw: 0.142, deep: 0.142, wide: 0.13, slim: 1.02, eye: 0.0135, eyeAt: [0.058, 0.158], open: 0.98, lift: 0.34, back: [0.085, 0.12, 0.155], flank: [0.27, 0.33, 0.37], belly: [0.82, 0.81, 0.75], bone: [0.21, 0.225, 0.22], iris: [0.66, 0.52, 0.2], knobs: 0.3,
  upper: slicer(0.041, 0.0135, 0.045), lower: slicer(0.034, 0.0125, 0.17), blade: 0.0105, fork: 0.15, dorsal: 0.105, back1: [0.44, 0.14], arm: [0.185, 0.085], sway: 0.095, rise: 0.25,
  tail: (k, f) => crescent(k, f, 0.92, 0.215, 0.17, 0.04, 46, two([0.2, 0.25, 0.29], [0.1, 0.135, 0.17], [0.4, 0.44, 0.45])),
  pattern: (t, x, a) => [mix3([0.06, 0.085, 0.11], [0.62, 0.64, 0.6], smooth(0.35, 0.5, x)), 0.5 * smooth(0.5, 0.64, fbm(t * 15 + 3, a * 9, 3, 91)) * smooth(0.66, 0.4, x) * smooth(0.3, 0.42, t) + 0.35 * bump(x - 0.5 - 0.05 * Math.sin(t * 17), 0.05) * smooth(0.34, 0.44, t)], fin: two([0.2, 0.25, 0.29], [0.1, 0.135, 0.17], [0.42, 0.46, 0.46]) };
/** A young one: a larger eye for its head, slim scissor jaws with low fangs, a slighter body, and bars that help it vanish among the branches, which are our guess. */
const YOUNG: Hunter = { ...DUNK, neck: 0.2, shield: 0.375, jaw: 0.15, deep: 0.112, wide: 0.1, slim: 1, eye: 0.0225, eyeAt: [0.066, 0.162], open: 0.9, back: [0.13, 0.19, 0.2], flank: [0.42, 0.5, 0.48], belly: [0.88, 0.87, 0.78], bone: [0.44, 0.46, 0.38], iris: [0.82, 0.66, 0.26], knobs: 0.25, upper: slicer(0.02, 0.0105), lower: slicer(0.0155, 0.01, 0.2), blade: 0.0056, dorsal: 0.115, arm: [0.17, 0.075], sway: 0.105,
  pattern: (t, x) => [[0.075, 0.115, 0.13], 0.7 * smooth(0.35, 0.8, Math.sin(t * 40 + 2.4 * x) * 0.5 + 0.5) * smooth(0.66, 0.42, x) * smooth(0.28, 0.4, t)] };
/**
 * Gorgonichthys clarki: "very large", close in build to Dunkleosteus, with taller, sharper fangs in heavy jaws (en.wikipedia.org/wiki/Gorgonichthys). Its length was not found; body, tail and fins are borrowed.
 */
const GORGON: Hunter = { ...DUNK, neck: 0.18, deep: 0.128, wide: 0.124, back: [0.16, 0.085, 0.07], flank: [0.42, 0.25, 0.19], belly: [0.84, 0.76, 0.64], bone: [0.27, 0.15, 0.115], iris: [0.8, 0.72, 0.4], knobs: 0.45, upper: slicer(0.048, 0.008, 0.04), lower: slicer(0.041, 0.0075, 0.16), dorsal: 0.12,
  tail: (k, f) => crescent(k, f, 0.92, 0.2, 0.165, 0.045, 42, two([0.34, 0.19, 0.14], [0.17, 0.09, 0.075], [0.55, 0.38, 0.28])), fin: two([0.34, 0.19, 0.14], [0.17, 0.09, 0.075], [0.56, 0.4, 0.3]),
  pattern: (t, x) => [[0.075, 0.045, 0.045], 0.7 * smooth(0.4, 0.75, Math.sin(t * 27 + 4 * x) * 0.5 + 0.5) * smooth(0.72, 0.45, x) * smooth(0.28, 0.4, t)] };
/** Gymnotrachelus hydei: about 70 cm by a skull roof of 12.5 cm in doi.org/10.1002/ar.70075, which is our sum. Large eyes, light armour and a slimmer body, as suspected for its family; fins and tail are borrowed. */
const GYMNO: Hunter = { neck: 0.17, shield: 0.275, jaw: 0.128, deep: 0.082, wide: 0.066, slim: 1.12, eye: 0.0275, eyeAt: [0.066, 0.15], open: 0.72, lift: 0.3, back: [0.075, 0.14, 0.2], flank: [0.5, 0.6, 0.62], belly: [0.92, 0.92, 0.88], bone: [0.4, 0.46, 0.46], iris: [0.86, 0.8, 0.5], knobs: 0.15, /* no fangs, but rows of small knobs along both edges */ upper: (u) => 0.0035 + 0.0035 * Math.sin(u * 44) ** 2 * smooth(1, 0.85, u), lower: (u) => 0.0035 + 0.0032 * Math.sin(u * 44 + 0.8) ** 2 * smooth(1, 0.85, u), blade: 0.0045, fork: 0.15, dorsal: 0.095, back1: [0.38, 0.13], arm: [0.15, 0.055], sway: 0.095, rise: 0.3,
  tail: (k, f) => crescent(k, f, 0.92, 0.17, 0.145, 0.035, 32, twoTone([0.26, 0.34, 0.38], [0.6, 0.66, 0.64])), fin: twoTone([0.3, 0.38, 0.42], [0.66, 0.7, 0.68]),
  pattern: (t, x) => [[0.09, 0.2, 0.3], 0.75 * bump(x - 0.36, 0.05) * smooth(0.2, 0.32, t)] };

/**
 * Titanichthys. Known: a broad, low head shield, small eyes, and a long, slender jaw without teeth or blades, too weak to bite hard, so that it probably swam with an open mouth and sifted the water, perhaps the
 * first large animal with a backbone to live that way (doi.org/10.1098/rsos.200272). No sieve was ever found: the fringe inside the mouth is our guess, like the length, the body behind the armour and every fin.
 */
function titanichthys(k: Kit): Kit {
  const N = 0.17, S = 0.31, back: P3 = [0.1, 0.15, 0.19], side: P3 = [0.3, 0.38, 0.41], pale: P3 = [0.86, 0.85, 0.78], f: Fish = {
    top: flow([0, 0.022], [0.03, 0.045], [0.09, 0.075], [N, 0.1], [0.26, 0.116], [0.4, 0.108], [0.6, 0.066], [0.8, 0.032], [1, 0.006]), bot: flow([0, 0.022], [0.03, 0.042], [0.09, 0.068], [N, 0.094], [0.28, 0.112], [0.42, 0.098], [0.62, 0.055], [0.8, 0.027], [1, 0.006]),
    wide: flow([0, 0.07], [0.03, 0.105], [0.09, 0.132], [N, 0.142], [0.28, 0.135], [0.42, 0.102], [0.62, 0.05], [0.82, 0.02], [1, 0.004]), mid: flow([0, -0.012], [0.12, -0.02], [0.3, 0], [0.8, 0.004], [1, 0.03]),
    long: 0.95, silky: 0.9, blunt: 0.05, jaw: 0.15, gill: N + 0.01, open: 0.62, raise: 0.2, roof: 0.72, rows: 56, round: 28, edge: 0, bare: true, sway: (t) => 0.003 + 0.07 * smooth(0.25, 1.08, t) ** 1.45,
    skin: (t, a) => { const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 11, b * 9, 3, 12), fine = fbm(t * 64, b * 40, 2, 14), spot = smooth(0.5, 0.72, fbm(t * 17 + 5, b * 12, 2, 15)) * smooth(0.62, 0.42, x); const low = 0.2 * smooth(N + 0.08, N - 0.06, t); let c = mix3(mix3(back, side, smooth(0.1, 0.5 + low, x + (0.35 - low) * (n - 0.5))), pale, smooth(0.52 + low, 0.74 + low, x + (0.12 - low * 0.4) * (n - 0.5))); c = mix3(c, [0.68, 0.74, 0.72], 0.34 * spot); return times(c, 0.84 + 0.3 * fine); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, on = smooth(0.006, -0.004, t - S - 0.03 * bump(x, 0.2) + 0.04 * bump(x - 0.5, 0.2)), seam = Math.max(bump(t - N, 0.0035), bump(x - 0.2 - 0.1 * Math.sin(t * 22), 0.011) * smooth(0.05, 0.08, t), bump(x - 0.45, 0.011) * smooth(0.07, 0.1, t), bump(t - 0.1 - 0.05 * x, 0.003) * smooth(0.5, 0.4, x), bump(t - 0.25 + 0.03 * Math.sin(x * 9), 0.003)); return mix3(c, times(mix3(c, [0.4, 0.42, 0.38], 0.3), (0.78 + 0.45 * fbm(t * 60, a * 44, 2, 16)) * (1 - 0.5 * seam)), on); },
    carve: (t, a) => { const x = Math.abs(a) * 2, on = smooth(0.005, -0.003, t - S - 0.03 * bump(x, 0.2) + 0.04 * bump(x - 0.5, 0.2)); return on * (0.03 * smooth(0, 0.05, t) - 0.022 * Math.max(bump(x - 0.2 - 0.1 * Math.sin(t * 22), 0.012), bump(t - 0.25 + 0.03 * Math.sin(x * 9), 0.004)) + 0.01 * (fbm(t * 60, a * 44, 2, 16) - 0.5)) - 0.05 * bump(t - N - 0.005, 0.006); },
  };
  trunk(k, f, 46); eye(k, f, 0.05, 0.2, 0.0105, [0.5, 0.46, 0.28], 0.14, 0.42);
  // The fringe that sifts: thin, pale plates in a row along the inside of both cheeks, seen when the mouth is open.
  if (k.detail >= 0.6) both((s) => { const n = Math.round(22 * Math.min(1.4, k.detail)); for (let i = 0; i < n; i++) { const t = lerp(0.045, 0.142, i / (n - 1)), w = f.wide(t) * 0.86, h = f.top(t) * 0.5, z = zAt(f, t), at: P3 = [s * w, f.mid(t) + h * 0.55, z]; k.blade([[at[0], at[1], z + 0.0014], [at[0], at[1], z - 0.0014]], [[s * w * 0.9, at[1] - h * 1.05, z - 0.002], [s * w * 0.9, at[1] - h * 1.05, z - 0.0045]], { color: (u) => mix3([0.62, 0.36, 0.32], [0.86, 0.72, 0.62], u), thin: 0.5 }, 0, 3, 2); } });
  const tint = two([0.24, 0.31, 0.34], [0.11, 0.16, 0.2], [0.5, 0.56, 0.56]); k.guess(() => {
    sail(k, f, 0.44, 0.58, 1, leaf(0.075, 0.35, 0.35), [0.65, 1.12], 22, tint); crescent(k, f, 0.91, 0.2, 0.17, 0.05, 46, tint);
    fins(k, f, 0.27, 0.37, { long: 0.25, wide: 0.1, rays: 34, tint, droop: 0.2, rear: 0.34, swing: 0.14 }); fins(k, f, 0.6, 0.42, { long: 0.075, wide: 0.05, rays: 14, tint, droop: 0.55, rear: 0.45, swing: 0.1, lag: 1.4 });
  }); return k;
}

// ---- The shark-like ones ---------------------------------------------------------------------------------------------------------------------------

/** A stout spine of dentine before a back fin: along its length run ridges. */
const spur = (k: Kit, f: Fish, t: number, h: number, r: number, lean: number, hook = 0) => { const p: P3 = [0, f.mid(t) + f.top(t) * 0.7, zAt(f, t)]; k.tube([p, add(p, [0, h * 0.5, -h * 0.5 * lean]), add(p, [0, h, -h * (lean + hook)])], (u) => r * Math.sqrt(Math.max(0.02, 1 - u ** 1.5)), { color: (u, v) => matt(times(mix3(SPINE, WORN, u), 0.72 + 0.4 * Math.abs(Math.sin(v * TAU * 6)))), side: f.sway(t) }, 14, 14, 0.62); };
/**
 * Cladoselache. Known from many bodies: up to about 2 m, a mouth right at the front, a large eye close to the snout, wide stiff front fins, two back fins with a stout spine before the first, a tall crescent
 * of a tail with a keel on each side, nearly no scales, and no claspers in any fossil (en.wikipedia.org/wiki/Cladoselache). A second spine is uncertain and left out.
 */
function cladoselache(k: Kit): Kit {
  const g = slits(0.168, 0.232), dark: P3 = [0.075, 0.16, 0.27], f: Fish = {
    top: flow([0, 0.026], [0.02, 0.04], [0.07, 0.054], [0.16, 0.066], [0.3, 0.072], [0.5, 0.058], [0.7, 0.034], [0.87, 0.016], [1, 0.01]), bot: flow([0, 0.024], [0.02, 0.036], [0.08, 0.048], [0.2, 0.062], [0.34, 0.066], [0.52, 0.052], [0.72, 0.029], [0.88, 0.014], [1, 0.009]),
    wide: flow([0, 0.036], [0.02, 0.049], [0.07, 0.06], [0.17, 0.066], [0.32, 0.062], [0.52, 0.044], [0.72, 0.025], [0.88, 0.014], [1, 0.006]), mid: flow([0, -0.002], [0.1, -0.006], [0.3, 0], [0.7, 0.002], [1, 0.008]),
    long: 0.88, silky: 0.9, blunt: 0.04, jaw: 0.14, gill: 0.24, open: 0.62, raise: 0.12, roof: 0.45, rows: 52, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.004 + 0.085 * smooth(0.3, 1.1, t) ** 1.7,
    skin: coat({ back: dark, side: [0.26, 0.42, 0.54], belly: [0.92, 0.93, 0.9], mark: [0.62, 0.74, 0.78], pattern: (t, x) => 0.6 * bump(x - 0.43 - 0.02 * Math.sin(t * 24), 0.035) * smooth(0.2, 0.3, t) + 0.5 * bump(x - 0.3 - 0.2 * (t - 0.05), 0.03) * smooth(0.16, 0.08, t) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 38); eye(k, f, 0.048, 0.178, 0.0195, [0.42, 0.56, 0.56], 0.12, 0.48); teeth(k, f, 12, 0.0085, 0.008);
  const fin = twoTone([0.12, 0.21, 0.31], [0.34, 0.46, 0.54]);
  sail(k, f, 0.3, 0.42, 1, leaf(0.095, 0.4, 0.3), [0.55, 1.1], 18, fin); spur(k, f, 0.285, 0.075, 0.0125, 0.75, 0.25); sail(k, f, 0.62, 0.72, 1, leaf(0.075, 0.35, 0.35), [0.6, 1.1], 16, fin);
  fins(k, f, 0.275, 0.345, { long: 0.255, wide: 0.115, rays: 34, tint: fin, droop: 0.16, rear: 0.28, swing: 0.1 }); fins(k, f, 0.58, 0.42, { long: 0.085, wide: 0.06, rays: 16, tint: fin, droop: 0.45, rear: 0.5, swing: 0.1, lag: 1.6 }); crescent(k, f, 0.93, 0.225, 0.205, 0.028, 42, fin);
  both((s) => put(k, f, many(k, 12, 6), many(k, 6, 4), (u, v) => { const t = lerp(0.8, 0.975, u), h = 0.018 * Math.sin(u * Math.PI) ** 0.7; return [s * (f.wide(t) * 0.8 + h * Math.sin(v * Math.PI)), f.mid(t) + (v - 0.5) * 0.007, zAt(f, t)]; }, { color: dark })); return k;
}
/**
 * Ctenacanthus. Known: a body fossil from this shale, two back fins each behind a long spine set with fine ridges like a comb, and worn teeth with one tall point, used on large prey with a shake of the head
 * (uky.edu/KGS/fossils/fossil-month-cten.php; doi.org/10.1098/rsos.240936). Its group is usually placed nearer to living sharks than to rat fish. Its length, the fin below its tail root and its marks are our guess.
 */
function ctenacanthus(k: Kit): Kit {
  const g = slits(0.178, 0.242), f: Fish = {
    top: flow([0, 0.014], [0.03, 0.034], [0.09, 0.056], [0.18, 0.074], [0.3, 0.088], [0.46, 0.074], [0.66, 0.044], [0.85, 0.021], [1, 0.006]), bot: flow([0, 0.012], [0.04, 0.03], [0.1, 0.05], [0.2, 0.07], [0.34, 0.077], [0.5, 0.062], [0.68, 0.035], [0.86, 0.017], [1, 0.005]),
    wide: flow([0, 0.022], [0.03, 0.045], [0.09, 0.066], [0.19, 0.078], [0.33, 0.072], [0.5, 0.052], [0.7, 0.028], [0.87, 0.0135], [1, 0.004]), mid: flow([0, 0], [0.1, -0.014], [0.3, 0], [0.76, 0.004], [0.88, 0.026], [1, 0.11]),
    long: 0.945, silky: 0.9, blunt: 0.045, jaw: 0.14, gill: 0.252, open: 0.72, raise: 0.16, roof: 0.45, over: 0.028, rows: 56, round: 22, edge: 0, bare: true, sleek: true, sway: (t) => 0.005 + 0.09 * smooth(0.25, 1.1, t) ** 1.6,
    skin: coat({ back: [0.17, 0.165, 0.14], side: [0.42, 0.4, 0.33], belly: [0.88, 0.86, 0.77], mark: [0.09, 0.085, 0.075], pattern: (t, x, a) => smooth(0.3, 0.8, Math.sin(t * 34 + 1.6 * fbm(t * 6, a * 6, 2, 5) + 1)) * smooth(0.64, 0.34, x) * smooth(0.14, 0.22, t) + 0.4 * smooth(0.56, 0.66, fbm(t * 30, a * 22, 2, 7)) * smooth(0.6, 0.4, x) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 42); eye(k, f, 0.072, 0.172, 0.0125, [0.78, 0.7, 0.34], 0.12, 0.45); teeth(k, f, 14, 0.0125, 0.01);
  const fin = twoTone([0.25, 0.235, 0.19], [0.13, 0.12, 0.105]); for (const [a, b, h] of [[0.325, 0.45, 0.115], [0.63, 0.74, 0.095]] as const) { sail(k, f, a, b, 1, leaf(h, 0.32, 0.36), [0.55, 1.15], 20, fin); spur(k, f, a - 0.012, h * 1.04, 0.0092, 0.95, 0.2); }
  fins(k, f, 0.285, 0.38, { long: 0.19, wide: 0.1, rays: 30, tint: fin, droop: 0.36, rear: 0.42, swing: 0.14 }); fins(k, f, 0.58, 0.43, { long: 0.085, wide: 0.06, rays: 16, tint: fin, droop: 0.6, rear: 0.5, swing: 0.12, lag: 1.6 });
  k.guess(() => sail(k, f, 0.72, 0.79, -1, leaf(0.06, 0.35, 0.4), [0.6, 1.1], 12, fin)); fork(k, f, 0.83, 0.16, 38, fin, 0.03); return k;
}

// ---- The small ones --------------------------------------------------------------------------------------------------------------------------------

/** Kentuckia hlavini, a small ray-finned fish with shining diamond scales. Its length was not found, and that it kept in shoals is our guess. */
function kentuckia(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.024], [0.04, 0.046], [0.12, 0.066], [0.28, 0.08], [0.46, 0.074], [0.7, 0.042], [0.85, 0.022], [1, 0.004]), bot: flow([0, 0.018], [0.04, 0.034], [0.13, 0.056], [0.3, 0.07], [0.46, 0.064], [0.7, 0.035], [0.85, 0.018], [1, 0.004]), wide: flow([0, 0.022], [0.04, 0.036], [0.13, 0.049], [0.28, 0.051], [0.48, 0.038], [0.72, 0.02], [1, 0.003]), mid: flow([0, -0.006], [0.14, -0.012], [0.4, 0], [0.8, 0.008], [1, 0.05]),
    long: 0.92, blunt: 0.035, jaw: 0.15, gill: 0.22, open: 0.5, raise: 0.1, roof: 0.4, rows: 26, round: 12, edge: 0.0015, diamond: true, sway: (t) => 0.005 + 0.095 * smooth(0.3, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 16, a * 9, 2, 33); return matt(times(mix3(mix3([0.1, 0.2, 0.28], [0.66, 0.76, 0.8], smooth(0.18, 0.36, x + 0.16 * (n - 0.5))), [0.96, 0.97, 0.95], smooth(0.46, 0.74, x)), 0.88 + 0.26 * n)); }, skull: (t, a, c) => mix3(c, [0.5, 0.52, 0.46], 0.4 * smooth(0.6, 0.2, Math.abs(a) * 2)),
  };
  trunk(k, f, 20); eye(k, f, 0.05, 0.172, 0.0205, [0.86, 0.84, 0.66], 0.1, 0.5); const fin = twoTone([0.5, 0.56, 0.54], [0.3, 0.36, 0.38]); sail(k, f, 0.55, 0.68, 1, leaf(0.085, 0.35, 0.35), [0.5, 1.1], 14, fin); sail(k, f, 0.62, 0.75, -1, leaf(0.07, 0.35, 0.35), [0.6, 1.1], 14, fin);
  fins(k, f, 0.24, 0.38, { long: 0.09, wide: 0.03, rays: 12, tint: fin, droop: 0.5, rear: 0.4, swing: 0.3 }); fins(k, f, 0.46, 0.44, { long: 0.05, wide: 0.026, rays: 8, tint: fin, droop: 0.8, rear: 0.5, swing: 0.15, lag: 1.6 }); fork(k, f, 0.83, 0.12, 24, fin, 0.025); return k;
}
/**
 * Tegeolepis clarki, a ray-finned fish of 60 cm to 1 m, unusually large for its time. Known: a swollen bone at the tip of the snout, two rows of teeth with long, curved fangs among them, strong front fins with
 * branching rays, and a body shaped like that of a pike, built to swim fast in open water (par.nsf.gov/servlets/purl/10183356, which cites Dunkle and Schaeffer 1973). Where the back fin stood and every colour are our guess.
 */
function tegeolepis(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.016], [0.022, 0.026], [0.06, 0.026], [0.13, 0.039], [0.24, 0.052], [0.45, 0.055], [0.68, 0.043], [0.84, 0.021], [1, 0.004]), bot: flow([0, 0.009], [0.03, 0.017], [0.1, 0.029], [0.22, 0.046], [0.45, 0.052], [0.68, 0.039], [0.84, 0.019], [1, 0.004]), wide: flow([0, 0.017], [0.022, 0.0235], [0.06, 0.025], [0.14, 0.036], [0.28, 0.043], [0.5, 0.041], [0.72, 0.026], [0.87, 0.011], [1, 0.003]), mid: flow([0, 0], [0.14, -0.008], [0.4, 0], [0.82, 0.005], [1, 0.07]),
    long: 0.965, blunt: 0.03, jaw: 0.155, gill: 0.225, open: 0.68, raise: 0.1, roof: 0.45, rows: 44, round: 16, slant: 0.5, diamond: true, edge: 0.0013, sway: (t) => 0.005 + 0.085 * smooth(0.35, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 15, a * 9, 2, 61), bar = smooth(0.35, 0.8, Math.sin(t * 52 + 2.2 * fbm(t * 7, a * 5, 2, 62))) * smooth(0.62, 0.3, x) * smooth(0.2, 0.3, t); return matt(times(mix3(mix3(mix3([0.13, 0.2, 0.15], [0.56, 0.62, 0.44], smooth(0.16, 0.44, x + 0.2 * (n - 0.5))), [0.93, 0.93, 0.82], smooth(0.48, 0.74, x)), [0.08, 0.13, 0.1], 0.5 * bar), 0.86 + 0.28 * n)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(mix3(c, [0.44, 0.47, 0.34], 0.35 * smooth(0.6, 0.2, x)), 1 - 0.35 * Math.max(bump(t - 0.032, 0.0035) * smooth(0.5, 0.4, x), bump(x - 0.27, 0.013) * smooth(0.06, 0.08, t), bump(t - 0.15 + 0.05 * x, 0.0035))); },
  };
  trunk(k, f, 30); eye(k, f, 0.072, 0.17, 0.0125, [0.86, 0.72, 0.3], 0.1, 0.5); teeth(k, f, 13, 0.0135, 0.012); const fin = twoTone([0.42, 0.45, 0.3], [0.2, 0.25, 0.18]);
  sail(k, f, 0.63, 0.77, 1, leaf(0.085, 0.3, 0.3), [0.6, 1.12], 20, fin); sail(k, f, 0.68, 0.81, -1, leaf(0.08, 0.3, 0.3), [0.6, 1.12], 20, fin);
  fins(k, f, 0.24, 0.39, { long: 0.13, wide: 0.05, rays: 20, tint: fin, droop: 0.42, rear: 0.42, swing: 0.2 }); fins(k, f, 0.5, 0.44, { long: 0.065, wide: 0.05, rays: 12, tint: fin, droop: 0.75, rear: 0.5, swing: 0.14, lag: 1.6 }); fork(k, f, 0.84, 0.13, 32, fin, 0.03); return k;
}
/**
 * Concavicaris: a swimmer in a folded shield, kin of crabs and shrimps or close to them. Known: the shield with its point in front, compound eyes that fill its front, three pairs of grasping limbs, and a row of short
 * paddles behind (doi.org/10.1038/s41598-020-61770-0, on a species from Morocco). Most here are about 6 cm, and giants of over 23 cm of a related kind are reported from this shale. Its clear red skin is our guess.
 */
function concavicaris(k: Kit): Kit {
  const clear: P3 = [0.9, 0.56, 0.42], red: P3 = [0.78, 0.2, 0.13], pale: P3 = [0.98, 0.84, 0.72], fine = k.detail >= 0.6;
  const up = flow([0, 0.006], [0.08, 0.028], [0.2, 0.09], [0.45, 0.13], [0.75, 0.115], [0.95, 0.06], [1, 0.035]), low = flow([0, 0.004], [0.1, 0.02], [0.2, 0.1], [0.45, 0.165], [0.75, 0.15], [0.95, 0.07], [1, 0.04]), wide = flow([0, 0.006], [0.1, 0.03], [0.25, 0.065], [0.5, 0.075], [0.8, 0.055], [1, 0.02]);
  k.surface(many(k, 26, 10), many(k, 20, 9), (u, v) => { const q = (v - 0.5) * TAU * 0.86, c = Math.cos(q), s = Math.sin(q); return [s * wide(u), (c > 0 ? up(u) : low(u)) * c, 0.46 - 0.8 * u]; }, { color: (u, v) => { const x = Math.abs(v - 0.5) * 2, rib = 0.5 + 0.5 * Math.sin((u * 22 + x * 5) * 2); return times(mix3(mix3(red, clear, smooth(0.1, 0.55, x)), pale, 0.55 * smooth(0.5, 0.95, x) + 0.18 * rib), 0.85 + 0.25 * fbm(u * 30, x * 18, 2, 4)); }, thin: 0.45 });
  both((s) => { k.ball([s * 0.044, 0.0, 0.335], [0.04, 0.062, 0.06], { color: (u, v) => mix3([0.03, 0.02, 0.025], [0.3, 0.12, 0.08], 0.5 * Math.max(0, Math.sin(u * 60) * Math.sin(v * 60))) }, 12, 12);
    for (let i = 0; i < 3; i++) { const z = 0.22 - i * 0.085, at: P3 = [s * 0.03, -0.1, z]; k.tube([at, [s * (0.06 + i * 0.01), -0.2 - 0.03 * i, z + 0.07], [s * 0.05, -0.2 - 0.05 * i, z + 0.2], [s * 0.03, -0.14 - 0.04 * i, z + 0.24]], (t) => 0.0125 * (1.12 - t), { color: mix3(red, pale, 0.35), pivot: at, axis: [1, 0, 0], act: -0.7, swing: 0.1, lag: i }, fine ? 10 : 5, 5); }
    for (let i = 0; i < (fine ? 8 : 5); i++) { const z = lerp(-0.05, -0.37, i / (fine ? 7 : 4)), at: P3 = [s * 0.022, -0.06 + 0.02 * i / 7, z]; k.blade([[at[0], at[1], z + 0.02], [at[0], at[1], z - 0.016]], [[at[0] * 2, at[1] - 0.12 + 0.05 * i / 7, z - 0.01], [at[0] * 2, at[1] - 0.12 + 0.05 * i / 7, z - 0.05]], { color: pale, thin: 0.6, pivot: at, axis: [1, 0, 0], swing: 0.6, lag: i * 0.75 }, 0, 3, 2); } });
  k.body(-0.3, -0.5, (t) => lerp(0.04, 0.008, t), (t) => lerp(0.05, 0.01, t), () => 0, { color: (t) => mix3(clear, red, Math.sin(t * 26) * 0.5 + 0.5), thin: 0.3 }, many(k, 10, 5), many(k, 10, 6)); return k;
}

const hide = { roughness: 0.4, coat: 0.55, grain: 0.4 }, sleek = { roughness: 0.32, coat: 0.65, grain: 0.3 }, armour = (o: Hunter) => (k: Kit) => arthrodire(k, { ...o, silky: 0.9 });
export const SHALE: Record<string, Make> = {
  dunkleosteus: { build: armour(DUNK), habit: { wave: 4, ...hide, roughness: 0.42 }, beat: 2.4 }, dunkyoung: { build: armour(YOUNG), habit: { wave: 4.3, ...hide, roughness: 0.36 }, beat: 3.6 }, gorgonichthys: { build: armour(GORGON), habit: { wave: 4, ...hide, roughness: 0.44 }, beat: 2.4 },
  gymnotrachelus: { build: armour(GYMNO), habit: { wave: 4.6, ...sleek }, beat: 4 }, titanichthys: { build: titanichthys, habit: { wave: 4, ...hide, roughness: 0.42 }, beat: 1.8 },
  cladoselache: { build: cladoselache, habit: { wave: 4.6, ...sleek }, beat: 3.6 }, ctenacanthus: { build: ctenacanthus, habit: { wave: 4.8, ...hide, roughness: 0.44 }, beat: 2.8 }, shalestethacanthus: { ...GULCH.stethacanthus },
  tegeolepis: { build: tegeolepis, habit: { wave: 5, roughness: 0.26, coat: 0.85, grain: 0.3 }, beat: 4 }, shaleconodont: { build: (k) => iowagnathus(k, 1), habit: { wave: 9.5, roughness: 0.24, coat: 0.95, grain: 0.12 }, beat: 5 },
  kentuckia: { build: kentuckia, habit: { wave: 5, roughness: 0.22, coat: 0.9, grain: 0.3 }, beat: 6 }, concavicaris: { build: concavicaris, habit: { wave: 3, roughness: 0.28, coat: 0.75, grain: 0.2 }, beat: 8, effort: 0.8, act: 'still' }, conodont: { ...GULCH.conodont },
};
export function shaleFlock(id: string, count: number, detail = 1): Flock { const m = SHALE[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
