import { fbm, lerp, smooth } from '../core/noise.ts';
import { between, carveOn, fins, fork, paintOn, type Armour } from './gogo-armoured.ts';
import { add, bump, eye, flank, flow, leaf, many, matt, mix3, sail, taper, TAU, teeth, times, trunk, zAt, type Fish, type Web } from './gogo-fish.ts';
import type { Make } from './gogo.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';

/** The animals of the flooded wood at Cairo, New York, about 385 million years ago. What is known, borrowed or guessed stands beside each model. */
const twoTone = (root: P3, edge: P3): Web['tint'] => (s, v) => mix3(times(root, 0.88 + 0.2 * fbm(s * 9, v * 5, 2, 31)), edge, 0.7 * smooth(0.5, 0.97, v));

/**
 * Groenlandaspis. Known from Cairo by plates of its armour only. The body follows G. howittensis from Australia (doi.org/10.7717/peerj.18759): about 30 cm long, armour over the front half, a flat
 * belly, a tail of about 55% of the length, eyes high on the head, the mouth underneath, a short broad front fin, and a tall three-cornered plate on the back whose rear edge is set with knobs.
 * A report of 1997 on a relative from Antarctica found cells of colour, red and silver; we paint it red-brown above and silver below. The end of the tail fin and the back fin are borrowed from other arthrodires.
 */
function groenlandaspis(k: Kit, marked = false): Kit {
  const N = 0.235, END = 0.45, A: Armour = {
    neck: N, end: (x) => END + 0.018 * bump(x, 0.2) - 0.06 * bump(x - 0.5, 0.16) + 0.03 * smooth(0.72, 1, x), knobs: 0.34, step: 0.05,
    seams: (t, x) => Math.max(bump(x - 0.15 - 0.1 * Math.sin(t * 20), 0.012) * between(t, 0.09, N), bump(t - 0.135 - 0.06 * x, 0.003) * between(x, 0, 0.34), bump(x - 0.4 - 0.5 * (t - 0.14), 0.012) * between(t, 0.13, N), bump(x - 0.15 - 0.55 * (END - t), 0.012) * between(t, N, END), bump(t - 0.335 - 0.05 * Math.sin(x * 9), 0.0034) * between(x, 0.2, 0.62), bump(x - 0.62, 0.012) * smooth(N, N + 0.01, t)),
    grooves: (t, x) => Math.max(bump(x - 0.25 - 0.05 * Math.sin(t * 34), 0.009) * between(t, 0.07, N - 0.006, 0.006), bump(x - 0.33 - 0.04 * Math.sin(t * 26), 0.008) * between(t, N + 0.01, END - 0.06)),
  };
  const red: P3 = [0.27, 0.1, 0.055], dark: P3 = [0.085, 0.045, 0.034], silver: P3 = [0.74, 0.73, 0.67], rust: P3 = [0.46, 0.24, 0.14], f: Fish = {
    top: flow([0, 0.018], [0.025, 0.036], [0.08, 0.06], [0.16, 0.08], [0.25, 0.098], [0.36, 0.11], [0.44, 0.102], [0.54, 0.07], [0.68, 0.042], [0.84, 0.02], [1, 0.006]), bot: flow([0, 0.012], [0.04, 0.02], [0.14, 0.03], [0.3, 0.034], [0.44, 0.034], [0.56, 0.032], [0.7, 0.022], [0.86, 0.012], [1, 0.004]),
    wide: flow([0, 0.032], [0.025, 0.056], [0.08, 0.082], [0.17, 0.102], [0.3, 0.112], [0.4, 0.103], [0.48, 0.076], [0.6, 0.044], [0.76, 0.02], [1, 0.004]), mid: flow([0, -0.03], [0.1, -0.034], [0.42, -0.036], [0.6, -0.012], [0.8, 0.006], [1, 0.03]),
    long: 0.97, blunt: 0.05, jaw: 0.1, gill: N, open: 0.45, raise: 0.08, roof: 0.35, over: 0.03, rows: 52, round: 20, edge: 0, bare: true, sway: (t) => 0.003 + 0.15 * smooth(0.4, 1.1, t) ** 1.5,
    skin: (t, a) => {
      const x = Math.abs(a) * 2, b = a * taper(t), net = fbm(t * 15 + 2, b * 11 + 7, 3, 41), fine = fbm(t * 70, b * 44, 2, 44), tile = t > END ? 0.82 + 0.3 * Math.abs(Math.sin(t * 150 + x * 22) * Math.sin(t * 150 - x * 22)) : 1;
      let c = mix3(mix3(dark, red, smooth(0, 0.3, x + 0.35 * (net - 0.45))), silver, smooth(0.36, 0.62, x + 0.2 * (net - 0.5))); c = mix3(c, dark, 0.55 * smooth(0.56, 0.68, fbm(t * 24 + 5, b * 17, 2, 61)) * smooth(0.6, 0.35, x)); // Two pale bars behind the armour identify a single imagined fish in the flood.
      if (marked) {
        const u = t - 0.042 * x + 0.009 * (net - 0.5);
        const bars = Math.min(Math.abs(u - 0.52), Math.abs(u - 0.655));
        c = mix3(c, [0.95, 0.79, 0.45], smooth(0.048, 0.021, bars) * smooth(0.68, 0.42, x));
      }
      return matt(times(c, (0.84 + 0.32 * fine) * tile));
    },
  };
  f.skull = paintOn(A, [0.42, 0.27, 0.18]); f.carve = carveOn(A); trunk(k, f, 46); eye(k, f, 0.072, 0.135, 0.0175, [0.62, 0.44, 0.16], 0.16, 0.42);
  // The plate on the back: a steep roof that rises towards the rear, drops almost straight, and has a row of knobs down that edge.
  const from = 0.25, to = 0.452, H = 0.094, ridge = (u: number) => H * (0.1 + 0.9 * u ** 1.25) * smooth(0, 0.08, u), hold = { side: (u: number) => f.sway(lerp(from, to, u)) };
  k.surface(many(k, 26, 9), many(k, 20, 8), (u, v) => { const t = lerp(from, to, u) + 0.014 * (1 - Math.abs(v * 2 - 1)) * u, e = v * 2 - 1, h = 1 - Math.abs(e) ** 1.35, w = 0.056 * (0.35 + 0.65 * Math.sin(0.5 + u * 1.9)) * Math.abs(e) ** 1.15 + 0.0022, yes = f.mid(t) + f.top(t); return [Math.sign(e || 1) * (e === 0 ? 0 : w), yes - 0.016 * Math.abs(e) ** 1.5 - 0.002 + ridge(u) * h, zAt(f, t)]; },
    { color: (u, v) => { const e = Math.abs(v * 2 - 1), n = fbm(u * 15, v * 22, 2, 23), knob = smooth(0.42, 0.68, fbm(u * 34, v * 44, 2, 29)); return matt(times(mix3(mix3(dark, red, 0.35 + 0.6 * e), rust, 0.5 * smooth(0.25, 0, e) + 0.35 * knob), 0.8 + 0.42 * n)); }, thin: 0.02, ...hold });
  k.surface(many(k, 9, 4), many(k, 14, 6), (u, v) => { const e = v * 2 - 1, t = to + 0.014 * (1 - Math.abs(e)), h = 1 - Math.abs(e) ** 1.35, w = 0.056 * (0.35 + 0.65 * Math.sin(2.4)) * Math.abs(e) ** 1.15, y = f.mid(t) + f.top(t); return [Math.sign(e || 1) * (e === 0 ? 0 : w) * lerp(1, 0.9, u), lerp(y - 0.016 * Math.abs(e) ** 1.5 - 0.002 + H * h, y - 0.03, u), zAt(f, t) + 0.0005 - 0.006 * Math.sin(u * Math.PI)]; }, { color: (u) => matt(times(mix3(rust, dark, u), 0.9)), thin: 0.02, side: f.sway(to) });
  if (k.detail >= 0.6) for (let i = 0; i < 9; i++) { const q = i / 9, t = to + 0.014 * (1 - 0.2 * q), y = f.mid(t) + f.top(t); k.ball([0, y + H * (0.97 - 0.9 * q), zAt(f, t) - 0.001], [0.0036, 0.0042, 0.0046], { color: [0.66, 0.44, 0.27], side: f.sway(to) }, 5, 6); }
  // A short spine of bone on each side, before the front fin.
  both((s) => { const p = flank(f, 0.33, s * 0.33), o = { color: (t: number) => mix3(times(red, 0.8), [0.72, 0.56, 0.38], smooth(0.3, 1, t)), side: f.sway(0.36) }; k.tube([[p[0] * 0.9, p[1], p[2] + 0.03], [p[0] * 1.06, p[1] - 0.002, p[2] - 0.02], [p[0] * 1.2, p[1] - 0.004, p[2] - 0.066]], (t) => 0.0098 * Math.sqrt(1.02 - t ** 1.5), o, 9, 7, 0.7); });
  const fin = twoTone([0.3, 0.13, 0.075], [0.66, 0.4, 0.24]); fins(k, f, 0.405, 0.345, { long: 0.118, wide: 0.1, rays: 24, tint: fin, droop: 0.3, rear: 0.62, swing: 0.24 }); fins(k, f, 0.6, 0.42, { long: 0.055, wide: 0.036, rays: 12, tint: fin, droop: 0.7, rear: 0.5, swing: 0.16, lag: 1.6 });
  sail(k, f, 0.57, 0.68, 1, leaf(0.062, 0.34, 0.45), [0.5, 1.1], 14, fin); sail(k, f, 0.7, 0.775, -1, leaf(0.046, 0.34, 0.45), [0.5, 1.1], 10, fin); fork(k, f, 0.8, 0.105, 30, fin, 0.016); return k;
}

/** Five gill slits in a row on each side. */
const slits = (from: number, to: number) => (t: number, x: number): number => { let m = 0; for (let i = 0; i < 5; i++) m = Math.max(m, bump(t - lerp(from, to, i / 4) - 0.014 * (x - 0.5), 0.003)); return m * smooth(0.27, 0.34, x) * smooth(0.7, 0.62, x); };
/**
 * Portalodus. Known from teeth alone, so the whole body is borrowed from Doliodus, a shark-like fish of the Early Devonian of Canada with a broad head and spines before its front fins.
 * Size, skin and colour are ours.
 */
function portalodus(k: Kit): Kit {
  const g = slits(0.168, 0.226), back: P3 = [0.1, 0.1, 0.065], side: P3 = [0.34, 0.31, 0.19], belly: P3 = [0.76, 0.72, 0.56], mark: P3 = [0.06, 0.058, 0.04], f: Fish = {
    top: flow([0, 0.014], [0.03, 0.03], [0.09, 0.046], [0.2, 0.063], [0.32, 0.07], [0.5, 0.057], [0.7, 0.034], [0.88, 0.017], [1, 0.006]), bot: flow([0, 0.011], [0.03, 0.022], [0.1, 0.038], [0.22, 0.05], [0.36, 0.056], [0.52, 0.045], [0.72, 0.026], [0.88, 0.013], [1, 0.005]),
    wide: flow([0, 0.03], [0.03, 0.055], [0.09, 0.077], [0.18, 0.08], [0.3, 0.07], [0.5, 0.046], [0.72, 0.023], [0.9, 0.011], [1, 0.004]), mid: flow([0, -0.008], [0.1, -0.012], [0.3, 0], [0.7, 0.004], [0.88, 0.014], [1, 0.045]),
    long: 0.95, blunt: 0.06, jaw: 0.14, gill: 0.236, open: 0.7, raise: 0.16, roof: 0.42, over: 0.01, rows: 50, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.006 + 0.105 * smooth(0.25, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, b = a * taper(t), n = fbm(t * 12 + 3, b * 9 + 5, 3, 41), fine = fbm(t * 90, b * 46, 2, 43); let c = mix3(mix3(back, side, smooth(0.14, 0.5, x + 0.3 * (n - 0.5))), belly, smooth(0.54, 0.8, x + 0.1 * (n - 0.5))); c = mix3(c, mark, 0.8 * smooth(0.25, 0.8, Math.sin(t * 34 + 2.4 * n + 3 * Math.abs(x - 0.3))) * smooth(0.62, 0.36, x) * smooth(0.16, 0.26, t)); return matt(times(c, (0.84 + 0.3 * fine) * (1 - 0.74 * g(t, x)))); }, carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 40); eye(k, f, 0.072, 0.165, 0.0125, [0.78, 0.66, 0.24], 0.14, 0.45); teeth(k, f, 15, 0.0115, 0.008);
  const fin = twoTone([0.2, 0.18, 0.11], [0.5, 0.44, 0.28]), bone: P3 = [0.68, 0.6, 0.42]; fins(k, f, 0.275, 0.37, { long: 0.155, wide: 0.1, rays: 26, tint: fin, droop: 0.34, rear: 0.5, swing: 0.15 }); fins(k, f, 0.56, 0.42, { long: 0.075, wide: 0.05, rays: 14, tint: fin, droop: 0.6, rear: 0.55, swing: 0.12, lag: 1.6 });
  sail(k, f, 0.6, 0.72, 1, leaf(0.078, 0.32, 0.45), [0.5, 1.1], 16, fin); sail(k, f, 0.74, 0.81, -1, leaf(0.05, 0.34, 0.45), [0.5, 1.1], 12, fin); fork(k, f, 0.84, 0.125, 34, fin, 0.022);
  both((s) => { const p = flank(f, 0.265, s * 0.37); k.tube([[p[0] * 0.86, p[1], p[2] + 0.004], [p[0] + s * 0.046, p[1] - 0.022, p[2] - 0.016], [p[0] + s * 0.1, p[1] - 0.044, p[2] - 0.055]], (t) => 0.0056 * (1.06 - t), { color: (t) => mix3(times(side, 0.8), bone, smooth(0.1, 0.6, t)), side: f.sway(0.28) }, 8, 6); }); return k;
}
/** A spiny fish of the kind called acanthodians. Their spines and scales are found here; the slim body and the tail are those of better-known relatives. */
function acanthodian(k: Kit): Kit {
  const back: P3 = [0.13, 0.17, 0.12], side: P3 = [0.52, 0.54, 0.42], belly: P3 = [0.86, 0.85, 0.74], f: Fish = {
    top: flow([0, 0.022], [0.04, 0.046], [0.14, 0.07], [0.3, 0.078], [0.5, 0.062], [0.72, 0.034], [0.9, 0.016], [1, 0.006]), bot: flow([0, 0.018], [0.04, 0.034], [0.14, 0.055], [0.32, 0.066], [0.52, 0.05], [0.74, 0.026], [0.9, 0.012], [1, 0.005]), wide: flow([0, 0.022], [0.04, 0.038], [0.14, 0.05], [0.3, 0.05], [0.52, 0.036], [0.76, 0.017], [1, 0.004]), mid: flow([0, -0.006], [0.3, 0], [0.8, 0.006], [1, 0.04]),
    long: 0.94, blunt: 0.06, jaw: 0.1, gill: 0.21, open: 0.5, raise: 0.1, roof: 0.4, rows: 40, round: 16, edge: 0, bare: true, sway: (t) => 0.005 + 0.1 * smooth(0.25, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 15, a * 10, 2, 41), net = 0.9 + 0.2 * Math.abs(Math.sin(t * 130 + x * 30) * Math.sin(t * 130 - x * 30)); return matt(times(mix3(mix3(back, side, smooth(0.16, 0.42, x + 0.2 * (n - 0.5))), belly, smooth(0.5, 0.8, x)), net)); },
  };
  trunk(k, f, 24); eye(k, f, 0.055, 0.17, 0.02, [0.7, 0.62, 0.3], 0.1, 0.5); const fin = twoTone([0.3, 0.31, 0.22], [0.62, 0.58, 0.42]), bone: P3 = [0.72, 0.62, 0.42], spine = (t: number, up: 1 | -1, high: number, lean: number) => { const y = f.mid(t) + up * (up > 0 ? f.top(t) : f.bot(t)) * 0.9, z = zAt(f, t), q: P3 = [0, y, z]; k.tube([q, add(q, [0, up * high * 0.6, -lean * 0.5]), add(q, [0, up * high, -lean])], (u) => 0.0062 * (1.06 - u), { color: bone, side: f.sway(t) }, 5, 5); };
  for (const [t, up, h] of [[0.33, 1, 0.1], [0.64, 1, 0.095], [0.66, -1, 0.085]] as const) { spine(t, up, h, 0.055); sail(k, f, t + 0.006, t + 0.07, up, leaf(h * 0.78, 0.2, 0.3), [0.5, 1.1], 8, fin); }
  both((s) => { const p = flank(f, 0.24, s * 0.38); k.tube([[p[0] * 0.8, p[1], p[2]], [p[0] + s * 0.045, p[1] - 0.02, p[2] - 0.03], [p[0] + s * 0.07, p[1] - 0.035, p[2] - 0.085]], (t) => 0.0066 * (1.06 - t), { color: bone }, 6, 5); }); fins(k, f, 0.255, 0.38, { long: 0.085, wide: 0.045, rays: 10, tint: fin, droop: 0.4, rear: 0.4, swing: 0.2 }); fork(k, f, 0.82, 0.11, 22, fin, 0.016); return k;
}
/** A clam shrimp: a small shrimp between two thin, clear valves with rings of growth, rowing with its feelers. */
function clamshrimp(k: Kit): Kit {
  const amber: P3 = [0.78, 0.55, 0.28], brown: P3 = [0.4, 0.22, 0.1], pale: P3 = [0.96, 0.84, 0.6]; k.body(0.3, -0.3, (t) => 0.07 * Math.sin(0.5 + t * 2.3), (t) => 0.13 * Math.sin(0.5 + t * 2.3), () => 0, { color: [0.72, 0.3, 0.16], thin: 0.3 }, 8, 8);
  both((s) => k.half(s, 0.24, 0.5, 0.56, 0.15, 0.03, { color: (u, v) => mix3(mix3(amber, pale, 0.5 * v), brown, 0.75 * bump(((u * 7) % 1) - 0.5, 0.17) + 0.35 * smooth(0.25, 0, u)), thin: 0.55 }, 0.1, undefined, 20, 22));
  both((s) => { for (const up of [0, 1]) { const at: P3 = [s * 0.05, 0.05, 0.42]; k.tube([at, [s * 0.16, 0.12 + up * 0.13, 0.62], [s * 0.3, 0.1 + up * 0.26, 0.6]], (t) => 0.022 * (1.1 - t), { color: pale, thin: 0.5, pivot: at, axis: [0.3, 0, 1], swing: 0.55 * s, lag: up }, 6, 4); } }); return k;
}
/** A small crawler of the forest floor: land animals with many legs, drowned by the flood, were found in the same rock. Which kind this one is, is ours. */
function crawler(k: Kit): Kit {
  const dark: P3 = [0.11, 0.05, 0.03], rust: P3 = [0.38, 0.17, 0.07], n = 13; k.body(0.46, -0.46, (t) => 0.072 * Math.sin(0.5 + t * 2.3) ** 0.5 * (1 + 0.1 * Math.cos(t * TAU * n)), (t) => 0.062 * Math.sin(0.5 + t * 2.3) ** 0.5 * (1 + 0.14 * Math.cos(t * TAU * n)), () => 0, { color: (t, v) => mix3(mix3(dark, rust, 0.5 + 0.5 * Math.cos(t * TAU * n)), [0.6, 0.4, 0.2], 0.5 * smooth(-0.3, -0.9, Math.cos(v * TAU))), side: (t) => 0.13 * t }, many(k, 52, 20), 9);
  both((s) => { for (let i = 0; i < n; i++) { const z = 0.4 - 0.8 * (i / (n - 1)), at: P3 = [s * 0.05, -0.03, z]; k.tube([at, [s * 0.12, -0.03, z - 0.01], [s * 0.17, -0.1, z - 0.03]], (t) => 0.011 * (1.1 - t), { color: rust, pivot: at, axis: [0, 1, 0], swing: 0.5, lag: i * 0.8, side: 0.13 * (0.5 - z) }, 4, 4); } k.tube([[s * 0.03, 0.01, 0.46], [s * 0.09, 0.03, 0.56], [s * 0.13, 0.01, 0.66]], (t) => 0.01 * (1.1 - t), { color: rust }, 5, 4); }); return k;
}

const wet = { roughness: 0.36, coat: 0.6, grain: 0.35 };
export const CAIRO: Record<string, Make> = {
  groenlandaspis: { build: groenlandaspis, habit: { wave: 4.2, ...wet, roughness: 0.44, grain: 0.6 }, beat: 4 }, portalodus: { build: portalodus, habit: { wave: 4.6, ...wet, roughness: 0.42 }, beat: 3 }, 'cairo-acanthodian': { build: acanthodian, habit: { wave: 5, ...wet, roughness: 0.3 }, beat: 6 },
  'clam-shrimp': { build: clamshrimp, habit: { roughness: 0.24, coat: 0.9, grain: 0.2 }, beat: 9, act: 'still' }, 'cairo-crawler': { build: crawler, habit: { wave: 6, ...wet }, beat: 4, act: 'still' },
};
export function stripedFish(detail: number): Flock {
  return new Flock(1, groenlandaspis(new Kit(detail), true), CAIRO.groenlandaspis.habit);
}
export function cairoFlock(id: string, count: number, detail = 1): Flock { const m = CAIRO[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
