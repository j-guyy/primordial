import { fbm, lerp, smooth } from '../core/noise.ts';
import { fins, fork } from './gogo-armoured.ts';
import { add, bump, eye, flank, flow, keel, arms, leaf, many, matt, mix3, put, rudder, sail, taper, TAU, teeth, times, trunk, web, zAt, type Fish, type Fn, type Web } from './gogo-fish.ts';
import type { Make } from './gogo.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';
import { syllipsimopodi } from './syllipsimopodi.ts';
import { SOFTLINGS } from './typhloesus.ts';

/**
 * The animals of the bay at Bear Gulch, Montana, about 326 million years ago. The limestone there keeps whole fish, skin and all, pressed flat, so their outlines
 * are better known than those of most sharks of this age. We found no painted-out colour for any of them, so every colour is ours, and so are the fine
 * outlines of the fins. What is known, borrowed or guessed stands beside each model.
 */
const SPINE: P3 = [0.62, 0.52, 0.38], WORN: P3 = [0.88, 0.82, 0.68];
/** Five gill slits in a row on each side: where a shark breathes out. How dark and how deep the skin is there. */
export const slits = (from: number, to: number) => (t: number, x: number): number => { let m = 0; for (let i = 0; i < 5; i++) m = Math.max(m, bump(t - lerp(from, to, i / 4) - 0.012 * (x - 0.5), 0.0028)); return m * smooth(0.27, 0.34, x) * smooth(0.68, 0.6, x); };
/** A tail with two long lobes of nearly the same size, as fast swimmers of the open water have. */
export function crescent(k: Kit, f: Fish, from: number, up: number, down: number, notch: number, rays: number, tint: Web['tint']): void {
  web(k, f, { rays, tint, rows: 6, root: (s) => { const e = s * 2 - 1, t = lerp(0.995, from, Math.abs(e) ** 1.4); return [0, f.mid(t) - Math.sign(e) * (e < 0 ? f.top(t) : f.bot(t)) * 0.8 * Math.min(1, Math.abs(e) * 6), zAt(f, t)]; }, way: (s) => { const e = s * 2 - 1, g = Math.sign(e) * lerp(0.1, 0.8, Math.abs(e) ** 0.5); return [0, -Math.sin(g), -Math.cos(g)]; },
    reach: (s) => { const e = s * 2 - 1, b = Math.abs(e); return lerp(notch, lerp(up, down, smooth(-0.1, 0.1, e)), smooth(0.08, 0.8, b) ** 1.5) * Math.sqrt(Math.max(0.03, 1 - smooth(0.8, 1, b) ** 1.6)); } });
  /* Under smooth skin the body runs out into both lobes, so the tail is thick in front and thin behind. */
  if (f.silky && k.detail >= 0.6) for (const e of [-1, 1]) { const t = lerp(0.995, from, 0.74), a: P3 = [0, f.mid(t) - e * (e < 0 ? f.top(t) : f.bot(t)) * 0.3, zAt(f, t) + 0.02], g = 0.73, L = e < 0 ? up : down, w = (u: number) => lerp(0.016, 0.002, Math.sqrt(u)) * smooth(-0.05, 0.1, u) * Math.sqrt(Math.max(0.02, 1 - u ** 6)); put(k, f, 12, 14, (v, u) => { const q = v * TAU, r = w(u), y = -e * Math.sin(g) * L * 0.9 * u, z = -Math.cos(g) * L * 0.9 * u - 0.02 * (1 - u) * u; return [Math.cos(q) * r * 0.42, a[1] + y + Math.sin(q) * r, a[2] + z]; }, { color: (v, u) => mix3(times(tint(e < 0 ? 0.02 : 0.98, u * 0.7), 0.95), tint(0.5, 0), 0.25 * (1 - u)) }); }
}
export interface Coat { back: P3; side: P3; belly: P3; mark: P3; /** How strong the marks are at a place. */ pattern: (t: number, x: number, a: number) => number }
/** Dark above, pale below, with marks and small unevenness: skin set with tiny teeth. */
export const coat = (o: Coat, gills: (t: number, x: number) => number) => (t: number, a: number): P3 => {
  const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 13 + 3, b * 9 + 5, 3, 41), fine = fbm(t * 90, b * 46, 2, 43);
  let c = mix3(mix3(o.back, o.side, smooth(0.12, 0.5, x + 0.28 * (n - 0.5))), o.belly, smooth(0.5, 0.78, x + 0.1 * (n - 0.5))); c = mix3(c, o.mark, 0.8 * o.pattern(t, x, b)); return matt(times(c, (0.86 + 0.28 * fine) * (1 - 0.72 * gills(t, x))));
};
export const twoTone = (root: P3, edge: P3): Web['tint'] => (s, v) => mix3(times(root, 0.88 + 0.2 * fbm(s * 9, v * 5, 2, 31)), edge, 0.75 * smooth(0.55, 0.97, v));

// ---- Falcatus and its big relative ----------------------------------------------------------------------------------------------------------------

/**
 * Falcatus falcatus. Known: a slim shark with large eyes, usually given as 25 to 30 cm (en.wikipedia.org/wiki/Falcatus); only grown males have a spine that rises behind the head and bends
 * forward over it, with small teeth on it and on the head (Lund 1985), so the young and the females are drawn without. The outline of each fin and the two-lobed tail follow drawings of the fossils.
 */
function falcatus(k: Kit, male: boolean): Kit {
  const g = slits(0.158, 0.212), dark: P3 = [0.13, 0.2, 0.25], f: Fish = {
    top: flow([0, 0.02], [0.03, 0.041], [0.08, 0.057], [0.16, 0.067], [0.28, 0.07], [0.45, 0.058], [0.65, 0.036], [0.84, 0.017], [1, 0.009]), bot: flow([0, 0.014], [0.03, 0.026], [0.09, 0.04], [0.2, 0.053], [0.32, 0.057], [0.48, 0.047], [0.68, 0.028], [0.86, 0.014], [1, 0.008]),
    wide: flow([0, 0.021], [0.03, 0.036], [0.08, 0.05], [0.17, 0.056], [0.3, 0.052], [0.48, 0.037], [0.7, 0.02], [0.88, 0.0105], [1, 0.005]), mid: flow([0, -0.012], [0.1, -0.014], [0.3, 0], [0.7, 0.003], [1, 0.012]),
    long: 0.87, blunt: 0.055, jaw: 0.118, gill: 0.222, open: 0.5, raise: 0.1, roof: 0.4, over: 0.012, rows: 44, round: 18, edge: 0, bare: true, sleek: true, sway: (t) => 0.005 + 0.085 * smooth(0.25, 1.1, t) ** 1.6,
    skin: coat({ back: dark, side: male ? [0.44, 0.5, 0.48] : [0.4, 0.48, 0.47], belly: [0.88, 0.88, 0.81], mark: male ? [0.72, 0.42, 0.16] : [0.1, 0.15, 0.18], pattern: (t, x) => (male ? 0.85 * bump(x - 0.44 - 0.03 * Math.sin(t * 30), 0.045) * smooth(0.22, 0.32, t) : 0.6 * smooth(0.35, 0.85, Math.sin(t * 46 + 1)) * smooth(0.6, 0.36, x) * smooth(0.2, 0.3, t)) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 34); eye(k, f, 0.071, 0.165, 0.0215, [0.55, 0.62, 0.36], 0.1, 0.5); teeth(k, f, 9, 0.006, 0.012);
  const fin = male ? twoTone([0.24, 0.3, 0.32], [0.78, 0.5, 0.24]) : twoTone([0.3, 0.37, 0.38], [0.66, 0.7, 0.64]);
  sail(k, f, 0.6, 0.71, 1, leaf(0.062, 0.32, 0.4), [0.55, 1.1], 14, fin); fins(k, f, 0.245, 0.37, { long: 0.15, wide: 0.06, rays: 22, tint: fin, droop: 0.34, rear: 0.36, swing: 0.2 }); fins(k, f, 0.53, 0.42, { long: 0.062, wide: 0.036, rays: 12, tint: fin, droop: 0.6, rear: 0.5, swing: 0.14, lag: 1.6 }); crescent(k, f, 0.925, 0.2, 0.175, 0.03, 34, fin);
  both((s) => put(k, f, 10, 5, (u, v) => { const t = lerp(0.82, 0.97, u), h = 0.007 * Math.sin(u * Math.PI); return [s * (f.wide(t) + h * Math.sin(v * Math.PI)), f.mid(t) + (v - 0.5) * 0.007, zAt(f, t)]; }, { color: dark })); // a small ridge on each side of the root of the tail
  if (!male) return k;
  // The spine: up from behind the head, then level forwards over it. It is a blade on edge, with rows of small teeth below and more on the crown.
  const y = f.mid(0.23) + f.top(0.23), z = zAt(f, 0.236), way: P3[] = [[0, y - 0.018, z - 0.012], [0, y + 0.03, z - 0.002], [0, y + 0.066, z + 0.03], [0, y + 0.075, z + 0.085], [0, y + 0.062, z + 0.15], [0, y + 0.044, z + 0.2]], stay = { side: f.sway(0.23) };
  k.tube(way, (t) => 0.0125 * lerp(1.15, 0.5, t) * Math.sqrt(Math.max(0.02, 1 - t ** 5)), { color: (t, v) => matt(times(mix3(dark, SPINE, smooth(0.05, 0.3, t)), 0.8 + 0.3 * Math.abs(Math.sin(t * 60 + v * 12)))), ...stay }, 30, 12, 0.72);
  const spike = (p: P3, h: number, up: number) => k.tube([p, add(p, [0, up * h * 0.6, 0.0008]), add(p, [0, up * h, -0.0026])], (t) => 0.0021 * (1.05 - t), { color: (t) => mix3(SPINE, WORN, t), ...stay }, 3, 4);
  if (k.detail >= 0.6) both((s) => { for (let i = 0; i < 9; i++) { const u = i / 8; spike([s * 0.005, lerp(y + 0.066, y + 0.04, u ** 1.4), lerp(z + 0.05, z + 0.19, u)], 0.008, -1); } for (let i = 0; i < 14; i++) { const t = 0.045 + 0.0085 * i, p = flank(f, t, s * (0.022 + 0.03 * (i % 3))); spike([p[0], p[1] - 0.001, p[2]], 0.0075, 1); } });
  both((s) => { const p = flank(f, 0.565, s * 0.45), at: P3 = [p[0] * 0.7, p[1] + 0.003, p[2]]; k.tube([at, add(at, [s * 0.006, -0.011, -0.03]), add(at, [s * 0.008, -0.008, -0.068])], (t) => 0.0055 * Math.sqrt(1.03 - t ** 6), { color: [0.62, 0.62, 0.56], side: f.sway(0.6) }, 9, 7); }); return k;
}
/**
 * Stethacanthus. Known: a shark whose males carried a tall structure on the back like a flat-topped brush, set with teeth, and more teeth on the head; long trailing whips on the front fins. We found
 * no length for it from this bay. Drawn as a male, with the brush; that every one of our hunters is a male is only for you to know them by.
 */
function stethacanthus(k: Kit): Kit {
  const g = slits(0.166, 0.218), f: Fish = {
    top: flow([0, 0.018], [0.03, 0.037], [0.09, 0.054], [0.2, 0.071], [0.32, 0.075], [0.5, 0.06], [0.7, 0.034], [0.88, 0.017], [1, 0.01]), bot: flow([0, 0.014], [0.03, 0.028], [0.1, 0.047], [0.22, 0.064], [0.36, 0.066], [0.52, 0.051], [0.72, 0.028], [0.88, 0.014], [1, 0.009]),
    wide: flow([0, 0.024], [0.03, 0.042], [0.09, 0.057], [0.19, 0.064], [0.32, 0.06], [0.5, 0.043], [0.72, 0.022], [0.9, 0.011], [1, 0.005]), mid: flow([0, -0.012], [0.1, -0.012], [0.3, 0], [0.7, 0.004], [1, 0.013]),
    long: 0.86, blunt: 0.05, jaw: 0.135, gill: 0.228, open: 0.62, raise: 0.14, roof: 0.42, over: 0.014, rows: 50, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.006 + 0.09 * smooth(0.25, 1.1, t) ** 1.6,
    skin: coat({ back: [0.17, 0.15, 0.1], side: [0.4, 0.35, 0.23], belly: [0.8, 0.76, 0.63], mark: [0.1, 0.085, 0.065], pattern: (t, x, a) => smooth(0.55, 0.66, fbm(t * 17 + 2, a * 13, 2, 71)) * smooth(0.62, 0.4, x) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 38); eye(k, f, 0.078, 0.17, 0.0145, [0.75, 0.6, 0.2], 0.12, 0.45); teeth(k, f, 13, 0.0105, 0.01);
  const fin = twoTone([0.25, 0.22, 0.14], [0.55, 0.47, 0.3]); sail(k, f, 0.62, 0.73, 1, leaf(0.075, 0.32, 0.4), [0.5, 1.1], 16, fin); fins(k, f, 0.25, 0.37, { long: 0.18, wide: 0.075, rays: 26, tint: fin, droop: 0.36, rear: 0.4, swing: 0.16 }); fins(k, f, 0.55, 0.42, { long: 0.07, wide: 0.042, rays: 13, tint: fin, droop: 0.6, rear: 0.5, swing: 0.12, lag: 1.6 }); crescent(k, f, 0.92, 0.23, 0.19, 0.032, 36, fin);
  // The whips: thin rods that trail from the rear of each front fin.
  both((s) => { const p = flank(f, 0.315, s * 0.37), at: P3 = [p[0] * 0.9, p[1], p[2]]; k.tube([at, add(at, [s * 0.045, -0.02, -0.08]), add(at, [s * 0.052, -0.03, -0.17]), add(at, [s * 0.04, -0.026, -0.27])], (t) => 0.0055 * (1.08 - t), { color: [0.25, 0.22, 0.14], pivot: at, axis: [0.35, s, 0], swing: 0.16, loose: (t) => 0.05 * t }, 14, 5); });
  // The brush: a stalk that widens into a flat top, thick with teeth that point forwards.
  const t0 = 0.27, y = f.mid(t0) + f.top(t0), z = zAt(f, t0), hold = { side: f.sway(t0) }, H = 0.105, rim = (v: number, w: number, l: number): [number, number] => { const q = v * TAU; return [Math.sin(q) * w, Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.8 * l]; };
  k.surface(many(k, 12, 6), many(k, 26, 12), (u, v) => { const h = u ** 0.9, [x, d] = rim(v, lerp(0.008, 0.031, smooth(0.35, 1, h)), lerp(0.05, 0.082, smooth(0.1, 1, h) ** 1.4)); return [x, y - 0.012 + h * (H + 0.012) + 0.012 * d / 0.08 * h, z - 0.02 - 0.02 * h + d]; }, { color: (u, v) => matt(times(mix3([0.2, 0.17, 0.11], [0.5, 0.36, 0.2], smooth(0.2, 1, u)), 0.8 + 0.3 * Math.abs(Math.sin(v * 80 + u * 9)))), ...hold });
  const top = (u: number, v: number): P3 => { const [x, d] = rim(v, 0.031 * u, 0.082 * u); return [x, y + H + 0.012 * d / 0.08 + 0.005 * (1 - u * u), z - 0.04 + d]; }; k.surface(many(k, 6, 3), many(k, 26, 12), top, { color: (u, v) => matt(times([0.44, 0.31, 0.18], 0.7 + 0.5 * fbm(u * 9, v * 30, 1, 5))), ...hold });
  if (k.detail >= 0.6) { const n = k.detail > 1 ? 90 : 40; for (let i = 0; i < n; i++) { const p = top(Math.sqrt((i + 0.5) / n) * 0.96, (i * 0.618) % 1); k.tube([p, add(p, [0, 0.008, 0.003]), add(p, [0, 0.012, 0.009])], (t) => 0.0032 * (1.05 - t), { color: (t) => mix3(SPINE, WORN, t), ...hold }, 3, 4); } both((s) => { for (let i = 0; i < 16; i++) { const t = 0.05 + 0.008 * i, p = flank(f, t, s * (0.02 + 0.028 * (i % 3))); k.tube([add(p, [0, -0.001, 0]), add(p, [0, 0.005, 0.001]), add(p, [0, 0.008, -0.003])], (u) => 0.0028 * (1.05 - u), { color: (u) => mix3(SPINE, WORN, u) }, 3, 4); } }); }
  return k;
}

// ---- Long, slender ones ---------------------------------------------------------------------------------------------------------------------------

interface Ribbon { deep: number; wide: number; snout: number; coat: Coat; eye: [number, number, number]; iris: P3; teeth: number; ridge?: [number, number, number]; fin: Web['tint']; tail: [number, number]; arm: number; jaw: number }
/** A shark drawn out like an eel, whose whole body takes part in each stroke. */
function ribbon(k: Kit, o: Ribbon): Kit {
  const G = 0.15, g = slits(0.108, 0.145), d = o.deep, w = o.wide, f: Fish = {
    top: flow([0, d * 0.22], [0.025, d * 0.5 * o.snout], [0.07, d * 0.86], [0.16, d], [0.4, d * 0.95], [0.7, d * 0.66], [0.9, d * 0.34], [1, d * 0.1]), bot: flow([0, d * 0.18], [0.025, d * 0.4 * o.snout], [0.07, d * 0.74], [0.17, d * 0.95], [0.4, d * 0.9], [0.7, d * 0.55], [0.9, d * 0.28], [1, d * 0.08]),
    wide: flow([0, w * 0.24], [0.025, w * 0.55 * o.snout], [0.07, w * 0.92], [0.15, w], [0.4, w * 0.86], [0.7, w * 0.5], [0.9, w * 0.22], [1, w * 0.06]), mid: flow([0, -d * 0.16], [0.1, -d * 0.14], [0.3, 0], [1, 0]),
    long: 0.97, blunt: 0.022, jaw: o.jaw, gill: G, open: 0.6, raise: 0.16, roof: 0.42, over: 0.01, rows: 64, round: 14, edge: 0, bare: true, sleek: true, sway: (t) => 0.012 + 0.062 * smooth(0.05, 1.1, t) ** 1.1, skin: coat(o.coat, g), carve: (t, a) => -0.06 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 32); eye(k, f, ...o.eye, o.iris, 0.12, 0.45); teeth(k, f, o.teeth, d * 0.17, 0.012); if (o.ridge) sail(k, f, o.ridge[0], o.ridge[1], 1, leaf(o.ridge[2], 0.2, 0.75), [0.8, 1.15], 60, o.fin); sail(k, f, 0.72, 0.985, -1, leaf(o.tail[1], 0.45, 0.35), [0.9, 1.25], 34, o.fin); rudder(k, f, 0.86, o.tail[0], o.tail[0], 0.55, 20, o.fin, 0.02, 0.1);
  fins(k, f, 0.175, 0.36, { long: o.arm, wide: o.arm * 0.5, rays: 14, tint: o.fin, droop: 0.4, rear: 0.45, swing: 0.24 }); fins(k, f, 0.47, 0.42, { long: o.arm * 0.5, wide: o.arm * 0.34, rays: 9, tint: o.fin, droop: 0.6, rear: 0.5, swing: 0.16, lag: 1.6 }); return k;
}
/** Thrinacodus gracia, about 1 m: very slender, with a pointed snout and no fins on its back. Shrimp-like animals and small relatives of sharks were found in its gut. Its marks and its small fins are our guess. */
const THRINA: Ribbon = { deep: 0.029, wide: 0.021, snout: 0.86, jaw: 0.088, teeth: 16, eye: [0.048, 0.17, 0.0062], iris: [0.7, 0.66, 0.28], fin: twoTone([0.26, 0.21, 0.16], [0.5, 0.4, 0.28]), tail: [0.03, 0.022], arm: 0.05,
  coat: { back: [0.16, 0.12, 0.1], side: [0.4, 0.31, 0.22], belly: [0.76, 0.68, 0.54], mark: [0.09, 0.07, 0.065], pattern: (t, x) => smooth(0.2, 0.8, Math.sin(t * 92 + 1.3 * Math.sin(x * 7))) * smooth(0.72, 0.45, x) } };
/** Harpagofututor, to about 17 cm: eel-shaped, a crusher of shells. Two mothers were found with unborn young of different ages. Drawn as a female; males had a pair of jointed rods on the head. Its long back fin is our reading, and its open gill slits are a guess. */
const HARPA: Ribbon = { deep: 0.045, wide: 0.034, snout: 1.15, jaw: 0.07, teeth: 5, eye: [0.05, 0.16, 0.0118], iris: [0.6, 0.42, 0.2], fin: twoTone([0.42, 0.26, 0.17], [0.86, 0.66, 0.38]), tail: [0.05, 0.028], arm: 0.075, ridge: [0.2, 0.9, 0.034],
  coat: { back: [0.36, 0.17, 0.12], side: [0.66, 0.4, 0.22], belly: [0.9, 0.78, 0.57], mark: [0.95, 0.83, 0.55], pattern: (t, x, a) => 0.8 * smooth(0.62, 0.7, fbm(t * 40, a * 15, 1, 63)) * smooth(0.7, 0.5, x) } };

// ---- Tall ones, a coelacanth and a small ray-fin --------------------------------------------------------------------------------------------------

/** Belantsea montana: tall and flat-sided like a leaf, with big front fins, two tall fins on its back, none below, hind fins set far back near a small tail, and a few large, ridged teeth; about 24 cm grown
 * (thesoundofevolution.com/en/post/belantsea-montana). Its gill slits and its bold bands are our guess. */
function belantsea(k: Kit): Kit {
  const g = slits(0.235, 0.285), f: Fish = {
    top: flow([0, 0.035], [0.04, 0.072], [0.12, 0.13], [0.28, 0.2], [0.46, 0.215], [0.66, 0.15], [0.84, 0.066], [1, 0.02]), bot: flow([0, 0.024], [0.04, 0.05], [0.14, 0.1], [0.3, 0.155], [0.48, 0.165], [0.68, 0.112], [0.85, 0.05], [1, 0.017]), wide: flow([0, 0.022], [0.05, 0.042], [0.15, 0.062], [0.3, 0.068], [0.5, 0.056], [0.75, 0.028], [1, 0.006]), mid: flow([0, -0.04], [0.15, -0.03], [0.45, 0], [1, 0.008]),
    long: 0.86, blunt: 0.05, jaw: 0.1, gill: 0.3, open: 0.4, raise: 0.1, roof: 0.35, rows: 36, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.003 + 0.06 * smooth(0.4, 1.1, t) ** 1.6,
    skin: coat({ back: [0.15, 0.26, 0.24], side: [0.36, 0.5, 0.4], belly: [0.76, 0.76, 0.56], mark: [0.86, 0.62, 0.2], pattern: (t, x, a) => 0.95 * smooth(0.35, 0.7, Math.sin(t * 21 - 1.1 + 1.8 * (fbm(t * 6, a * 5, 2, 8) - 0.5))) * smooth(0.95, 0.75, x) * smooth(0.1, 0.18, t) }, g), carve: (t, a) => -0.04 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 34); eye(k, f, 0.105, 0.165, 0.021, [0.8, 0.5, 0.18], 0.1, 0.45); teeth(k, f, 3, 0.017, 0.006);
  const fin = twoTone([0.2, 0.32, 0.28], [0.9, 0.68, 0.28]); sail(k, f, 0.2, 0.5, 1, leaf(0.19, 0.35, 0.55), [0.25, 0.95], 30, fin); sail(k, f, 0.54, 0.87, 1, leaf(0.16, 0.4, 0.5), [0.5, 1.1], 26, fin);
  fins(k, f, 0.31, 0.36, { long: 0.25, wide: 0.13, rays: 30, tint: fin, droop: 0.2, rear: 0.7, swing: 0.5 }); fins(k, f, 0.74, 0.43, { long: 0.12, wide: 0.07, rays: 14, tint: fin, droop: 0.75, rear: 0.5, swing: 0.28, lag: 1.6 }); crescent(k, f, 0.88, 0.1, 0.09, 0.05, 20, fin); return k;
}
/**
 * Echinochimaera meltoni, an early rat fish. Known: males to 15 cm, females to 7, large front fins, two fins on the back, a tail like a paddle, and on males four pairs of spikes
 * (en.wikipedia.org/wiki/Echinochimaera). Drawn as a male. Where exactly each spike stood, the spine before its first back fin and its colours are our guess.
 */
function echinochimaera(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.03], [0.04, 0.075], [0.12, 0.13], [0.24, 0.15], [0.42, 0.118], [0.65, 0.062], [0.85, 0.026], [1, 0.006]), bot: flow([0, 0.022], [0.04, 0.05], [0.13, 0.09], [0.26, 0.105], [0.44, 0.08], [0.66, 0.042], [0.86, 0.018], [1, 0.005]), wide: flow([0, 0.026], [0.05, 0.058], [0.14, 0.084], [0.26, 0.083], [0.46, 0.055], [0.7, 0.026], [1, 0.004]), mid: flow([0, -0.05], [0.14, -0.035], [0.4, 0], [1, 0.006]),
    long: 0.84, blunt: 0.06, jaw: 0.085, gill: 0.27, open: 0.35, raise: 0.06, roof: 0.3, rows: 34, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.003 + 0.07 * smooth(0.35, 1.1, t) ** 1.5,
    skin: coat({ back: [0.2, 0.13, 0.12], side: [0.56, 0.36, 0.24], belly: [0.9, 0.82, 0.68], mark: [0.93, 0.87, 0.74], pattern: (t, x, a) => 0.85 * smooth(0.62, 0.69, fbm(t * 19 + 4, a * 17, 1, 17)) * smooth(0.72, 0.5, x) }, () => 0), carve: (t, a) => -0.05 * bump(t - 0.255 - 0.05 * Math.abs(a), 0.006),
  };
  trunk(k, f, 32); eye(k, f, 0.11, 0.17, 0.027, [0.5, 0.66, 0.5], 0.1, 0.5); const fin = twoTone([0.34, 0.2, 0.15], [0.9, 0.66, 0.42]);
  sail(k, f, 0.28, 0.4, 1, leaf(0.15, 0.2, 0.3), [0.25, 0.9], 14, fin); sail(k, f, 0.5, 0.82, 1, leaf(0.065, 0.3, 0.6), [0.7, 1.1], 26, fin); rudder(k, f, 0.8, 0.13, 0.13, 0.85, 30, fin, 0.02, 0.06);
  fins(k, f, 0.3, 0.37, { long: 0.25, wide: 0.1, rays: 24, tint: fin, droop: 0.22, rear: 0.55, swing: 0.55 }); fins(k, f, 0.56, 0.44, { long: 0.1, wide: 0.05, rays: 12, tint: fin, droop: 0.7, rear: 0.5, swing: 0.2, lag: 1.6 });
  const thorn = (p: P3, way: P3, r: number, o = {}) => k.tube([add(p, way, -0.15), add(p, way, 0.5), add(p, [way[0], way[1] * 1.02, way[2] * 1.25])], (t) => r * (1.06 - t), { color: (t) => matt(mix3(SPINE, WORN, t)), ...o }, 8, 7);
  const y = f.mid(0.27) + f.top(0.27); thorn([0, y - 0.01, zAt(f, 0.27)], [0, 0.16, -0.075], 0.011, { side: f.sway(0.27) });
  both((s) => { for (const [t, a, h] of [[0.075, 0.09, 0.026], [0.115, 0.07, 0.034], [0.16, 0.055, 0.04], [0.21, 0.05, 0.044]] as const) { const p = flank(f, t, s * a); thorn(p, [s * h * 0.45, h, -h * 0.65], 0.0068); } }); return k;
}
/**
 * Squatinactis caudispinatus. Known: a flattened body with front fins as broad as the wings of a stingray or an angel shark that point forwards, about two feet across,
 * and a long tail like a whip with a spine on it (en.wikipedia.org/wiki/Squatinactis). How long it was, its eyes on top and its colours are our guess.
 */
function squatinactis(k: Kit): Kit {
  const g = slits(0.15, 0.2), f: Fish = {
    top: flow([0, 0.012], [0.04, 0.03], [0.12, 0.046], [0.24, 0.05], [0.4, 0.036], [0.6, 0.018], [0.8, 0.0095], [1, 0.003]), bot: flow([0, 0.01], [0.04, 0.02], [0.14, 0.03], [0.26, 0.033], [0.42, 0.025], [0.6, 0.014], [0.8, 0.008], [1, 0.003]), wide: flow([0, 0.036], [0.03, 0.066], [0.09, 0.088], [0.2, 0.1], [0.32, 0.084], [0.45, 0.05], [0.62, 0.022], [0.8, 0.01], [1, 0.003]), mid: flow([0, -0.008], [0.3, 0], [1, 0.012]),
    long: 0.97, blunt: 0.022, jaw: 0.08, gill: 0.21, open: 0.5, raise: 0.16, roof: 0.45, over: 0.006, rows: 46, round: 22, edge: 0, bare: true, sleek: true, sway: (t) => 0.002 + 0.075 * smooth(0.35, 1.1, t) ** 1.5,
    skin: coat({ back: [0.36, 0.3, 0.19], side: [0.47, 0.4, 0.27], belly: [0.88, 0.84, 0.72], mark: [0.16, 0.13, 0.09], pattern: (t, x, a) => 0.85 * smooth(0.58, 0.66, fbm(t * 26 + 7, a * 21, 2, 91)) * smooth(0.7, 0.5, x) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 32); eye(k, f, 0.072, 0.1, 0.0095, [0.72, 0.62, 0.3], 0.1, 0.45); teeth(k, f, 8, 0.008, 0.01);
  const spots = (s: number, v: number) => smooth(0.58, 0.66, fbm(s * 6 + 3, v * 4 + 1, 2, 93)), wing: Web['tint'] = (s, v) => mix3(mix3([0.4, 0.335, 0.215], [0.15, 0.12, 0.085], 0.8 * spots(s, v)), [0.66, 0.56, 0.38], 0.7 * smooth(0.86, 0.98, v));
  // The wings: rooted along the side, they reach forwards at their front corner.
  both((s) => { const at: P3 = [s * f.wide(0.24) * 0.8, f.mid(0.24), zAt(f, 0.24)]; web(k, f, { rays: 66, rows: 13, tint: wing, across: [0, 1, 0], cup: 0.05, root: (q) => { const t = lerp(0.125, 0.4, q); return [s * f.wide(t) * 0.82, f.mid(t) - 0.004, zAt(f, t)]; }, way: (q) => { const a = lerp(0.55, -1.15, q); return [s * Math.cos(a), -0.06, Math.sin(a)]; }, reach: (q) => 0.34 * Math.sqrt(Math.max(0.02, 1 - Math.abs(2 * (q - 0.34) / (q < 0.34 ? 0.78 : 1.36)) ** 2.4)), o: { pivot: at, axis: [0, 0, s], swing: 0.16, lag: 0.3 } }); });
  const fin = twoTone([0.34, 0.28, 0.18], [0.62, 0.52, 0.36]); fins(k, f, 0.43, 0.3, { long: 0.1, wide: 0.06, rays: 16, tint: fin, droop: 0.12, rear: 0.6, swing: 0.1, lag: 1.4 }); rudder(k, f, 0.84, 0.03, 0.022, 0.5, 20, fin, 0.02, 0.05);
  const t0 = 0.64, p: P3 = [0, f.mid(t0) + f.top(t0) * 0.6, zAt(f, t0)]; k.tube([p, add(p, [0, 0.035, -0.045]), add(p, [0, 0.05, -0.115])], (t) => 0.0058 * (1.06 - t), { color: (t) => matt(mix3(SPINE, WORN, t)), side: f.sway(t0) }, 9, 7, 0.6); return k;
}
/** Allenypterus montanus, to about 15 cm: a coelacanth with a steep forehead, a high back and a body that runs out into a long point, with a fin all along it above and only a stub of one below. Small soft prey was found in its gut, and it was probably slow. */
function allenypterus(k: Kit): Kit {
  const dark: P3 = [0.2, 0.17, 0.27], side: P3 = [0.5, 0.42, 0.5], pale: P3 = [0.88, 0.76, 0.6], f: Fish = {
    top: flow([0, 0.03], [0.03, 0.068], [0.09, 0.13], [0.2, 0.178], [0.32, 0.165], [0.52, 0.1], [0.75, 0.044], [1, 0.005]), bot: flow([0, 0.016], [0.04, 0.032], [0.14, 0.056], [0.28, 0.072], [0.45, 0.054], [0.72, 0.026], [1, 0.004]), wide: flow([0, 0.02], [0.04, 0.036], [0.14, 0.054], [0.28, 0.058], [0.5, 0.037], [0.75, 0.018], [1, 0.003]), mid: flow([0, -0.05], [0.2, -0.045], [0.5, -0.02], [1, 0]),
    long: 0.95, blunt: 0.03, jaw: 0.085, gill: 0.205, open: 0.42, raise: 0.08, roof: 0.3, rows: 30, round: 18, edge: 0.0024, sway: (t) => 0.004 + 0.085 * smooth(0.3, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 14, a * 9 * taper(t), 3, 51); let c = mix3(mix3(dark, side, smooth(0.1, 0.48, x + 0.4 * (n - 0.5))), pale, smooth(0.55, 0.85, x)); c = mix3(c, pale, 0.75 * bump(x - 0.4, 0.04) * smooth(0.2, 0.3, t)); return matt(times(c, 0.82 + 0.35 * n)); },
    skull: (t, a, c) => times(c, 1 - 0.4 * Math.max(bump(t - 0.13 - 0.05 * Math.abs(a), 0.004), bump(Math.abs(a) * 2 - 0.36, 0.012) * smooth(0.06, 0.1, t))), carve: (t, a) => -0.04 * bump(t - 0.13 - 0.05 * Math.abs(a), 0.006),
  };
  trunk(k, f, 26); eye(k, f, 0.075, 0.2, 0.0185, [0.76, 0.66, 0.32], 0.1, 0.45); const fin: Web['tint'] = (s, v) => mix3(mix3([0.3, 0.24, 0.34], [0.82, 0.62, 0.5], smooth(0.3, 0.95, v)), dark, 0.35 * smooth(0.4, 0.8, Math.sin(s * 44)));
  sail(k, f, 0.24, 0.32, 1, leaf(0.075, 0.35, 0.5), [0.45, 1.1], 9, fin); sail(k, f, 0.46, 0.985, 1, leaf(0.05, 0.25, 0.4), [0.8, 1.15], 60, fin); sail(k, f, 0.88, 0.985, -1, leaf(0.02, 0.4, 0.4), [0.9, 1.15], 14, fin);
  arms(k, f, 0.25, 0.36, { long: 0.055, wide: 0.016, thick: 0.01, rays: 14, reach: 0.058, out: [0.75, -0.3, -0.6], tint: fin, fan: [-0.55, 1.15], swing: 0.34 }); keel(k, f, 0.42, -1, { long: 0.03, wide: 0.012, thick: 0.008, rays: 10, reach: 0.045, lean: 0.8, fan: [-0.55, 1.2], tint: fin }); return k;
}
/** Kalops, a small ray-finned fish of an ordinary spindle shape with shining scales. That it kept in shoals and rested in the shade of weed is our guess, and so is its size here. */
function kalops(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.026], [0.04, 0.05], [0.12, 0.074], [0.28, 0.095], [0.45, 0.09], [0.68, 0.052], [0.84, 0.027], [1, 0.005]), bot: flow([0, 0.018], [0.04, 0.034], [0.13, 0.06], [0.28, 0.08], [0.45, 0.076], [0.68, 0.042], [0.84, 0.021], [1, 0.004]), wide: flow([0, 0.021], [0.04, 0.036], [0.13, 0.052], [0.28, 0.056], [0.48, 0.042], [0.72, 0.022], [1, 0.003]), mid: flow([0, -0.01], [0.14, -0.014], [0.4, 0], [0.8, 0.008], [1, 0.03]),
    long: 0.91, blunt: 0.04, jaw: 0.13, gill: 0.21, open: 0.5, raise: 0.1, roof: 0.4, rows: 24, round: 12, edge: 0.0016, diamond: true, sway: (t) => 0.005 + 0.09 * smooth(0.3, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 16, a * 9, 2, 33); return matt(times(mix3(mix3([0.17, 0.23, 0.17], [0.82, 0.73, 0.42], smooth(0.16, 0.36, x + 0.2 * (n - 0.5))), [0.93, 0.92, 0.84], smooth(0.5, 0.8, x)), 0.86 + 0.28 * n)); }, skull: (t, a, c) => mix3(c, [0.64, 0.48, 0.22], 0.45 * smooth(0.6, 0.2, Math.abs(a) * 2)),
  };
  trunk(k, f, 20); eye(k, f, 0.062, 0.17, 0.0215, [0.85, 0.72, 0.36], 0.1, 0.5); const fin = twoTone([0.62, 0.5, 0.26], [0.86, 0.46, 0.2]); sail(k, f, 0.5, 0.64, 1, leaf(0.1, 0.35, 0.35), [0.5, 1.1], 14, fin); sail(k, f, 0.58, 0.72, -1, leaf(0.085, 0.35, 0.35), [0.6, 1.1], 14, fin);
  fins(k, f, 0.23, 0.36, { long: 0.1, wide: 0.03, rays: 12, tint: fin, droop: 0.5, rear: 0.4, swing: 0.3 }); fins(k, f, 0.43, 0.44, { long: 0.055, wide: 0.026, rays: 8, tint: fin, droop: 0.8, rear: 0.5, swing: 0.15, lag: 1.6 }); fork(k, f, 0.82, 0.12, 24, fin, 0.03); return k;
}

/** A small shrimp of the bay. Shrimps of several kinds are common there; this one is put together from what most of them share: a shield, a jointed tail with a fan, feelers, legs and oars. `act` snaps the tail under. */
function shrimp(k: Kit): Kit {
  const clear: P3 = [0.86, 0.62, 0.45], red: P3 = [0.74, 0.27, 0.16], pale: P3 = [0.97, 0.86, 0.7], fine = k.detail >= 0.6, joint: P3 = [0, 0.035, 0.04];
  const spine: Fn = flow([0, -0.012], [0.25, 0.03], [0.5, 0.045], [0.75, 0.025], [1, -0.035]), tall: Fn = flow([0, 0.012], [0.12, 0.048], [0.35, 0.068], [0.5, 0.056], [0.8, 0.035], [1, 0.014]), paint = (t: number, v: number): P3 => { const c = Math.cos(v * TAU), ring = t > 0.46 ? 0.5 * bump(((t * 13) % 1) - 0.5, 0.16) : 0; return mix3(mix3(clear, red, 0.75 * smooth(0.1, 0.9, c) + ring), pale, 0.6 * smooth(-0.2, -0.9, c)); };
  k.body(0.3, -0.38, (t) => tall(t) * 0.74, tall, spine, { color: paint, thin: 0.45, pivot: joint, axis: [1, 0, 0], act: (t) => 1.5 * smooth(0.45, 0.95, t) }, many(k, 26, 10), many(k, 14, 7), [0.8, 0.5]);
  k.tube([[0, 0.028, 0.28], [0, 0.04, 0.36], [0, 0.044, 0.42]], (t) => 0.011 * (1.05 - t), { color: red }, 4, 5); both((s) => k.ball([s * 0.032, 0.022, 0.31], [0.016, 0.017, 0.016], { color: [0.02, 0.017, 0.018] }, 7, 8));
  both((s) => { k.tube([[s * 0.015, 0, 0.3], [s * 0.07, 0.04, 0.42], [s * 0.15, 0.03, 0.4], [s * 0.21, 0, 0.18]], (t) => 0.0046 * (1.1 - t), { color: mix3(red, pale, 0.3), pivot: [0, 0, 0.3], axis: [0, 1, 0], loose: 0.12 }, fine ? 12 : 6, 3); for (let i = 0; i < (fine ? 5 : 3); i++) { const z = lerp(0.2, 0.0, i / (fine ? 4 : 2)), at: P3 = [s * 0.025, -0.03, z]; k.tube([at, [s * 0.07, -0.075, z + 0.03], [s * 0.075, -0.14, z - 0.01]], (t) => 0.0064 * (1.15 - t), { color: clear, thin: 0.3, pivot: at, axis: [1, 0, 0], swing: 0.3, lag: i * 0.8 }, 5, 4); }
    for (let i = 0; i < (fine ? 4 : 2); i++) { const z = lerp(-0.06, -0.25, i / (fine ? 3 : 1)), at: P3 = [s * 0.02, -0.005 - 0.02 * i, z]; k.blade([[at[0], at[1], z + 0.018], [at[0], at[1], z - 0.018]], [[at[0] * 1.6, at[1] - 0.075, z + 0.01], [at[0] * 1.6, at[1] - 0.075, z - 0.03]], { color: pale, thin: 0.6, pivot: at, axis: [1, 0, 0], swing: 0.55, lag: i * 0.7 }, 0, 3, 2); }
    k.blade([[s * 0.004, -0.03, -0.37], [s * 0.014, -0.035, -0.37]], [[s * 0.012, -0.05, -0.49], [s * 0.1, -0.05, -0.455]], { color: (u) => mix3(clear, red, u), thin: 0.5, pivot: joint, axis: [1, 0, 0], act: 1.5 }, 0, 4, 3); }); return k;
}

const hide = { roughness: 0.36, coat: 0.6, grain: 0.35 };
export const GULCH: Record<string, Make> = {
  falcatus: { build: (k) => falcatus(k, false), habit: { wave: 5, ...hide }, beat: 5 }, falcatusmale: { build: (k) => falcatus(k, true), habit: { wave: 5, ...hide }, beat: 5 }, stethacanthus: { build: stethacanthus, habit: { wave: 4.6, ...hide, roughness: 0.42 }, beat: 3 },
  thrinacodus: { build: (k) => ribbon(k, THRINA), habit: { wave: 11, ...hide }, beat: 3.4 }, harpagofututor: { build: (k) => ribbon(k, HARPA), habit: { wave: 9, ...hide }, beat: 4 }, belantsea: { build: belantsea, habit: { wave: 4, ...hide }, beat: 3 },
  echinochimaera: { build: echinochimaera, habit: { wave: 4, ...hide, roughness: 0.32 }, beat: 4 }, squatinactis: { build: squatinactis, habit: { wave: 4, ...hide, roughness: 0.44 }, beat: 2.2 },
  allenypterus: { build: allenypterus, habit: { wave: 5, roughness: 0.34, coat: 0.6, grain: 0.4 }, beat: 4 }, kalops: { build: kalops, habit: { wave: 5, roughness: 0.26, coat: 0.85, grain: 0.3 }, beat: 6 }, shrimp: { build: shrimp, habit: { wave: 3, roughness: 0.3, coat: 0.7, grain: 0.2 }, beat: 7, effort: 0.8, act: 'still' },
  syllipsimopodi: { build: syllipsimopodi, habit: { wave: 2, roughness: 0.22, coat: 1, grain: 0.12 }, beat: 2.6, effort: 0.5, act: 'still' },
  typhloesus: { ...SOFTLINGS.typhloesus, beat: 4 }, conodont: { ...SOFTLINGS.conodont, beat: 6 }, larva: { ...SOFTLINGS.larva, beat: 5 }, streak: { ...SOFTLINGS.streak, beat: 1 },
};
/** One Thrinacodus whose body lies along points in the sea. */
export const EELJOINTS = 30;
export function gulchEel(detail: number): Flock { const m = GULCH.thrinacodus; return new Flock(1, m.build(new Kit(detail)), { ...m.habit, spine: EELJOINTS }); }
export function gulchFlock(id: string, count: number, detail = 1): Flock { const m = GULCH[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
