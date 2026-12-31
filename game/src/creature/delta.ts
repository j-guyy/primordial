import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of Chengjiang, each one unit long with its head towards +z. Counts of plates, limbs, flaps and gills follow the
 * fossils; the sources are in data/chengjiang.ts. No fossil here keeps its colour, so every colour is ours.
 */
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2;
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
const cut = (k: Kit, n: number) => Math.max(6, Math.round(n * Math.max(0.55, k.detail)));
const EYE: P3 = [0.03, 0.025, 0.03];

/** A body given by its outline from nose to tail: half its height, half its width and the height of its middle, by the share of the way back. */
function spindle(k: Kit, from: number, to: number, tall: (t: number) => number, wide: (t: number) => number, mid: (t: number) => number, o: Part, nu = 40, nv = 18, ends: [number, number] = [0.5, 0.5]): Kit {
  return k.body(from, to, wide, tall, mid, o, cut(k, nu), cut(k, nv), ends);
}
const bump = (t: number, a: number, b: number, p = 0.6) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(a + t * (b - a)))), p);

/** Haikouichthys: a fish without jaws or bones, with bent muscle blocks, gill pouches, a sail of a fin with rays, and four eyes. */
function haikouichthys(k: Kit): Kit {
  const back: P3 = [0.2, 0.27, 0.2], flank: P3 = [0.6, 0.5, 0.36], belly: P3 = [0.8, 0.7, 0.56], tall = (t: number) => 0.003 + 0.098 * bump(t, 0.055, 0.995, 0.75), wide = (t: number) => 0.002 + 0.052 * bump(t, 0.09, 0.99, 0.85), mid = (t: number) => 0.012 * Math.sin(t * 3.1);
  spindle(k, 0.5, -0.47, tall, wide, mid, {
    color: (u, v) => { const up = Math.cos(v * TAU), chevron = Math.abs(up - 0.1) * 0.05, line = Math.pow(Math.abs(Math.cos((u + chevron) * Math.PI * 25)), 14) * smooth(0.22, 0.32, u); return mix3(mix3(mix3(belly, flank, smooth(-0.9, 0.1, up)), back, smooth(0.25, 0.95, up)), [0.34, 0.24, 0.2], 0.5 * line + 0.35 * Math.exp(-(((up + 0.62) / 0.12) ** 2)) * smooth(0.25, 0.4, u)); },
    thin: (u) => 0.35 + 0.4 * u, side: (u) => 0.012 + 0.085 * u * u,
  }, 64, 22, [0.95, 0.6]);
  // One thin fin: a sail that begins behind the gills, runs on round the tail and ends in a lower strip along the belly. Its rays lean forwards near the head and backwards near the tail.
  const root = (u: number): [number, number, 1 | -1] => (u < 0.52 ? [lerp(0.27, -0.462, u / 0.52), 0, 1] : u < 0.66 ? [-0.462, (u - 0.52) / 0.14, 1] : [lerp(-0.462, 0, (u - 0.66) / 0.34), 1, -1]), ago = (u: number) => (0.5 - root(u)[0]) / 0.97;
  const lean = (u: number) => (u < 0.52 ? lerp(-0.5, 0.75, u / 0.52) : u < 0.66 ? lerp(0.75, Math.PI - 0.75, (u - 0.52) / 0.14) : lerp(Math.PI - 0.75, Math.PI - 0.35, (u - 0.66) / 0.34));
  const high = (u: number) => (u < 0.52 ? 0.105 * bump(u / 0.52, 0.015, 0.8, 0.55) : u < 0.66 ? lerp(0.076, 0.062, (u - 0.52) / 0.14) : lerp(0.062, 0.03, smooth(0.66, 0.74, u)) + 0.02 * bump((u - 0.74) / 0.26, 0, 1, 0.8)) * smooth(1, 0.93, u);
  k.surface(cut(k, 84), 6, (u, v) => { const [z, round, up] = root(u), t = ago(u), q = lean(u), r = high(u) * v * (1 - 0.05 * Math.abs(Math.cos(u * 210)) * smooth(0.7, 1, v)), y = tall(t) * 0.9 * (up > 0 ? 1 - 2 * round : -1); return [0, mid(t) + y + Math.cos(q) * r, z - Math.sin(q) * r]; },
    { color: (u, v) => mix3(mix3([0.46, 0.4, 0.3], [0.82, 0.74, 0.58], 0.5 + 0.5 * Math.cos(u * 420)), [0.55, 0.3, 0.2], 0.35 * smooth(0.6, 1, v)), thin: (_, v) => 0.75 + 0.25 * v, side: (u) => 0.012 + 0.085 * ago(u) ** 2 });
  both((s) => {
    k.ball([s * 0.033, 0.025, 0.455], [0.02, 0.026, 0.026], { color: (u) => mix3(EYE, [0.5, 0.42, 0.25], 0.8 * smooth(0.5, 0.62, Math.abs(u - 0.5) + 0.32)), side: 0.012 }, 9, 12);
    k.guess(() => k.ball([s * 0.011, 0.044, 0.468], [0.009, 0.01, 0.011], { color: EYE, side: 0.012 }, 6, 8)); // the second, smaller pair
    for (let i = 0; i < 6; i++) { const z = 0.36 - i * 0.034, t = (0.5 - z) / 0.97; k.tube([[s * wide(t) * 0.86, 0.018, z + 0.012], [s * wide(t) * 0.99, -0.018, z], [s * wide(t) * 0.8, -0.055, z + 0.006]], (q) => 0.0062 * bump(q, 0.06, 0.94), { color: [0.5, 0.2, 0.16], thin: 0.6, side: 0.014 }, 7, 5); }
  });
  k.ball([0, -0.016, 0.508], [0.013, 0.008, 0.012], { color: [0.25, 0.12, 0.1], side: 0.012 }, 5, 7); return k;
}

/** Yunnanozoon: a flat-sided swimmer with seven pairs of gill arches and a back that is cut into segments. */
function yunnanozoon(k: Kit): Kit {
  const low: P3 = [0.66, 0.6, 0.47], up: P3 = [0.36, 0.4, 0.34], tall = (t: number) => 0.003 + 0.085 * bump(t, 0.06, 0.995, 0.75), wide = (t: number) => 0.002 + 0.034 * bump(t, 0.09, 0.99, 0.85);
  spindle(k, 0.5, -0.5, tall, wide, () => -0.03, { color: (u, v) => mix3(low, [0.42, 0.3, 0.2], 0.55 * Math.exp(-(((Math.cos(v * TAU) + 0.55) / 0.2) ** 2)) * smooth(0.4, 0.6, u)), thin: 0.55, side: (u) => 0.015 + 0.06 * u * u }, 40, 16, [1, 0.7]);
  // The segmented unit on its back: about two dozen upright blocks, the first one a triangle.
  k.surface(cut(k, 72), 5, (u, v) => { const z = lerp(0.36, -0.47, u), t = (0.5 - z), gap = Math.pow(Math.abs(Math.cos(u * Math.PI * 23)), 10), h = 0.085 * bump(u, 0.03, 0.93, 0.7); return [(1 - v) * wide(t) * 0.5 * (1 - gap * 0.5), -0.03 + tall(t) * 0.85 + v * h * (1 - gap * 0.35), z]; }, { color: (u) => mix3(up, [0.14, 0.13, 0.1], 0.75 * Math.pow(Math.abs(Math.cos(u * Math.PI * 23)), 10)), thin: 0.6, side: (u) => 0.015 + 0.06 * (0.14 + 0.83 * u) ** 2 });
  both((s) => { for (let i = 0; i < 7; i++) { const z = 0.4 - i * 0.045, t = 0.5 - z, w = s * wide(t), h = tall(t); k.tube([[w * 0.75, -0.03 + h * 0.6, z + 0.012], [w * 1.04, -0.035, z], [w * 0.75, -0.03 - h * 0.7, z + 0.012]], (q) => 0.0066 * bump(q, 0.08, 0.92), { color: [0.5, 0.22, 0.16], thin: 0.8, side: 0.016 }, 7, 5); } k.ball([s * 0.017, 0.006, 0.47], [0.009, 0.011, 0.011], { color: EYE, side: 0.015 }, 6, 7); });
  for (let i = 0; i < 4; i++) k.ball([0, -0.075, 0.03 - i * 0.05], [0.026, 0.015, 0.016], { color: [0.75, 0.5, 0.25], thin: 0.4, side: 0.03 }, 6, 8); return k;
}

/** A plate across the back with a curved front and rear edge. */
function plate(k: Kit, z: number, w: number, long: number, high: number, y: number, back: number, o: Part, nv = 16): void {
  k.surface(4, cut(k, nv), (u, v) => { const x = (v - 0.5) * 2, a = Math.abs(x); return [x * w, y + high * Math.sqrt(Math.max(0, 1 - a ** 2.4)) + 0.006 * Math.sin(u * Math.PI), z - (u - 0.5) * long - back * a ** 2.2]; }, o);
}
/** Fuxianhuia: a small eye plate, a wide head shield, seventeen narrowing plates over crowded legs, fourteen legless rings and a tail spine between two flukes. */
function fuxianhuia(k: Kit): Kit {
  const dark: P3 = [0.1, 0.05, 0.04], red: P3 = [0.33, 0.14, 0.07], sand: P3 = [0.62, 0.42, 0.2], leg: P3 = [0.62, 0.42, 0.26];
  const tint = (u: number, v: number): P3 => { const a = Math.abs(v - 0.5) * 2; const band = Math.exp(-(((a - 0.46) / 0.13) ** 2)); return mix3(mix3(red, dark, clamp(0.75 * smooth(0.62, 1, u) + 0.6 * smooth(0.3, 0.05, a) + 0.3 * smooth(0.6, 0.85, a))), sand, clamp(0.42 * band * (1 - 0.8 * smooth(0.6, 0.9, u)) + 0.75 * smooth(0.86, 1, a))); };
  // The head shield: rounded in front, where it curves down to its edge, with corners that point back.
  k.surface(cut(k, 14), cut(k, 30), (u, v) => { const x = (v - 0.5) * 2, a = Math.abs(x), full = Math.sin(Math.min(1, u * 1.5 + 0.02) * Math.PI / 2), long = lerp(0.475, 0.29, u); return [x * lerp(0.075, 0.166, full ** 1.2), 0.004 + 0.074 * full ** 0.75 * Math.sqrt(Math.max(0, 1 - a ** 2.5)) - 0.006 * a, long - lerp(0.05, 0.095, u) * a ** 2.4]; }, { color: tint, thin: 0.12 });
  plate(k, 0.482, 0.052, 0.05, 0.024, 0.006, 0.018, { color: mix3(red, sand, 0.3), thin: 0.15 });
  for (let i = 0; i < 17; i++) { const t = i / 16; plate(k, 0.275 - i * 0.0245, lerp(0.152, 0.052, t ** 1.25) * (i < 2 ? 0.9 : 1), 0.036, lerp(0.056, 0.03, t), 0.01, 0.022, { color: tint, thin: 0.12, lift: 0.006 * t }, 20); }
  for (let i = 0; i < 14; i++) { const t = i / 13, w = lerp(0.036, 0.024, t); k.surface(3, cut(k, 12), (u, v) => { const a = v * TAU, r = 1 + 0.12 * u; return [Math.sin(a) * w * r, 0.014 + Math.cos(a) * w * 0.7 * r, -0.142 - i * 0.0205 - u * 0.023]; }, { color: (u) => mix3(red, dark, u * 0.8), thin: 0.12, lift: 0.006 + 0.012 * t }); }
  k.tube([[0, 0.014, -0.42], [0, 0.016, -0.46], [0, 0.02, -0.5]], point(0.016, 0.1), { color: red, lift: 0.02 }, 6, 7, 0.6);
  k.tube([[0, -0.012, 0.42], [0, -0.012, 0.1], [0, 0, -0.13]], (t) => 0.05 * bump(t, 0.15, 0.85), { color: [0.5, 0.34, 0.22], thin: 0.2 }, 10, 8, 0.6);
  both((s) => {
    k.blade([[s * 0.01, 0.014, -0.415], [s * 0.02, 0.014, -0.425]], [[s * 0.03, 0.012, -0.485], [s * 0.068, 0.012, -0.462]], { color: red, thin: 0.4, lift: 0.02 }, 0.006, 5, 4);
    const eye: P3 = [s * 0.078, 0.026, 0.505]; k.tube([[s * 0.03, 0.018, 0.468], [s * 0.058, 0.024, 0.49], eye], point(0.011, 0.8), { color: sand, thin: 0.3 }, 5, 6); k.ball(eye, [0.022, 0.019, 0.019], { color: (u, v) => mix3(EYE, [0.2, 0.09, 0.05], 0.5 * Math.abs(Math.sin(u * 22) * Math.sin(v * 30))) }, 9, 12);
    const feel: P3 = [s * 0.03, -0.005, 0.47]; k.tube([feel, [s * 0.065, 0.0, 0.56], [s * 0.12, -0.008, 0.63], [s * 0.19, -0.03, 0.67]], (t) => lerp(0.0135, 0.005, t) * (1 + 0.16 * Math.sin(t * 90)), { color: (t) => mix3(red, sand, 0.4 + 0.3 * Math.sin(t * 90)), thin: 0.2, pivot: feel, axis: Y, swing: s * 0.14 }, 26, 7);
    // The limbs under the head that shovelled mud towards the mouth.
    const arm: P3 = [s * 0.045, -0.012, 0.4]; k.tube([arm, [s * 0.1, -0.05, 0.44], [s * 0.05, -0.07, 0.4], [s * 0.015, -0.055, 0.37]], (t) => 0.0145 * (1 - 0.45 * t), { color: leg, thin: 0.25, pivot: arm, axis: X, swing: 0.06, act: -0.75 }, 10, 6);
    for (let i = 0; i < 24; i++) { const t = i / 23, z = 0.29 - i * 0.0172, w = lerp(0.055, 0.022, t), L = lerp(0.115, 0.05, t), hip: P3 = [s * w, -0.008, z], o = { pivot: hip, axis: X, swing: 0.42, lag: i * 0.62 }; k.tube([hip, [s * (w + L * 0.45), -0.02 - L * 0.12, z + 0.006], [s * (w + L * 0.62), -0.018 - L * 0.55, z]], point(0.0085 * lerp(1, 0.6, t), 0.4), { color: leg, thin: 0.25, ...o }, 5, 5); k.blade([[s * w, -0.01, z + 0.008], [s * w, -0.01, z - 0.008]], [[s * (w + L * 0.72), -0.022, z + 0.006], [s * (w + L * 0.66), -0.026, z - 0.022]], { color: [0.7, 0.5, 0.36], thin: 0.7, ...o }, 0.004, 3, 3); }
  }); return k;
}

/** Amplectobelua: eleven pairs of long flaps, two trailing streamers, and front limbs whose great fourth spine closes against the tip like a pincer. */
function amplectobelua(k: Kit): Kit {
  const top: P3 = [0.075, 0.115, 0.125], side: P3 = [0.36, 0.23, 0.13], under: P3 = [0.62, 0.48, 0.33], claw: P3 = [0.5, 0.21, 0.09], horn: P3 = [0.14, 0.08, 0.06];
  const wide = (t: number) => 0.012 + 0.105 * bump(t, 0.16, 0.985, 0.8), tall = (t: number) => 0.008 + 0.062 * bump(t, 0.18, 0.985, 0.8);
  spindle(k, 0.5, -0.5, tall, wide, () => 0, { color: (u, v) => { const up = Math.cos(v * TAU), ring = Math.pow(Math.abs(Math.cos(u * Math.PI * 15)), 12) * smooth(0.18, 0.26, u); return mix3(mix3(mix3(under, side, smooth(-0.8, 0, up)), top, smooth(0, 0.7, up)), horn, 0.55 * ring); }, thin: 0.15, lift: (u) => 0.022 * u * u }, 60, 20);
  k.surface(10, cut(k, 20), (u, v) => { const a = v * TAU, r = 0.05 + 0.95 * u; return [Math.sin(a) * 0.066 * r, 0.052 + 0.024 * (1 - r * r) - 0.018 * r * r * Math.abs(Math.sin(a)), 0.42 + Math.cos(a) * 0.082 * r]; }, { color: (u) => mix3(claw, horn, 0.8 * smooth(0.75, 1, u)), thin: 0.08 }); // head plate
  k.ball([0, 0.004, 0.452], [0.082, 0.058, 0.052], { color: (_, v) => mix3(side, under, 0.5 + 0.5 * Math.cos(v * TAU)), thin: 0.1 }, 12, 20); // the front of the head, between the claws
  k.guess(() => k.surface(6, cut(k, 26), (u, v) => { const a = v * TAU, r = lerp(0.012, 0.034, u) * (1 + 0.12 * Math.abs(Math.sin(a * 9))); return [Math.sin(a) * r, -0.05 - 0.012 * u, 0.41 + Math.cos(a) * r]; }, { color: (u) => mix3([0.06, 0.02, 0.02], horn, u) })); // its mouth: only loose plates are known
  both((s) => {
    k.blade([[s * 0.095, 0.02, 0.44], [s * 0.1, -0.03, 0.42]], [[s * 0.078, 0.03, 0.33], [s * 0.092, -0.03, 0.33]], { color: claw, thin: 0.1 }, 0.004, 4, 4);
    k.tube([[s * 0.07, 0.03, 0.43], [s * 0.105, 0.045, 0.44], [s * 0.128, 0.05, 0.445]], point(0.016, 0.9), { color: side }, 5, 7); k.ball([s * 0.146, 0.052, 0.447], [0.028, 0.027, 0.032], { color: (u, v) => mix3(EYE, [0.25, 0.1, 0.04], 0.55 * Math.abs(Math.sin(u * 30) * Math.sin(v * 44))) }, 12, 16);
    // The front limb: a stout shaft, then twelve narrowing joints that curl down and in.
    const root: P3 = [s * 0.042, -0.02, 0.485], hold = { pivot: root, axis: X, swing: 0.035, act: 0.42 }, at: P3[] = [root, [s * 0.06, -0.012, 0.56], [s * 0.075, 0.0, 0.64], [s * 0.078, -0.004, 0.72], [s * 0.068, -0.03, 0.79], [s * 0.052, -0.072, 0.825], [s * 0.04, -0.112, 0.82]];
    k.tube(at, (t) => lerp(0.034, 0.009, t ** 0.85) * (1 - 0.18 * Math.pow(Math.abs(Math.cos(t * Math.PI * 15)), 8)), { color: (t) => mix3(claw, horn, 0.75 * Math.pow(Math.abs(Math.cos(t * Math.PI * 15)), 8) + 0.2 * t), thin: 0.08, ...hold }, 46, 10);
    k.tube([[s * 0.072, -0.012, 0.635], [s * 0.066, -0.075, 0.68], [s * 0.052, -0.118, 0.74], [s * 0.042, -0.128, 0.79]], point(0.0165, 0.12), { color: (t) => mix3(claw, horn, t), pivot: root, axis: X, swing: 0.035, act: 0.33 }, 12, 7); // the pincer spine
    for (let i = 0; i < 6; i++) { const t = i / 5, a: P3 = [s * lerp(0.076, 0.048, t), lerp(-0.02, -0.095, t), lerp(0.71, 0.815, t)]; k.tube([a, [a[0] * 0.96, a[1] - 0.018, a[2] - 0.012], [a[0] * 0.92, a[1] - lerp(0.036, 0.018, t), a[2] - 0.02]], point(0.0048, 0.15), { color: horn, ...hold }, 4, 4); }
    for (let i = 0; i < 3; i++) { const z = 0.335 - i * 0.032; k.blade([[s * 0.085, -0.02, z + 0.012], [s * 0.085, -0.02, z - 0.012]], [[s * (0.14 + i * 0.012), -0.035, z - 0.004], [s * (0.135 + i * 0.012), -0.035, z - 0.026]], { color: side, thin: 0.45, pivot: [s * 0.085, -0.02, z], axis: Z, swing: s * 0.35, lag: -1.2 + i * 0.4 }, 0.004, 4, 3); }
    for (let i = 0; i < 11; i++) {
      const t = i / 10, z = 0.24 - i * 0.063, w = wide(0.5 - z) * 0.86, L = lerp(0.29, 0.1, t ** 1.15), hip: P3 = [s * w, -0.012, z];
      k.surface(cut(k, 9), cut(k, 7), (u, v) => { const c = lerp(0.043, 0.026, u) * (1 - 0.55 * smooth(0.75, 1, u)), sweep = u * L * 0.42; return [s * (w + u * L), -0.012 - 0.035 * u * u - 0.008 * Math.sin(v * Math.PI), z + (0.5 - v) * 2 * c - sweep]; }, { color: (u, v) => mix3(mix3(mix3(top, side, smooth(0, 0.35, u)), [0.62, 0.36, 0.16], smooth(0.35, 0.8, u)), horn, clamp(0.6 * Math.pow(Math.abs(Math.cos(u * 34)), 6) * smooth(0.6, 0, v) + 0.7 * smooth(0.82, 1, u))), thin: (u) => 0.25 + 0.5 * u, pivot: hip, axis: Z, swing: s * lerp(0.5, 0.38, t), lag: i * 0.55 });
      for (let g = 0; g < 1; g++) k.blade([[s * 0.012, tall(0.5 - z) + 0.004, z + 0.016], [s * w * 0.75, tall(0.5 - z) * 0.72 + 0.006, z + 0.016]], [[s * 0.012, tall(0.5 - z) + 0.012, z - 0.022], [s * w * 0.75, tall(0.5 - z) * 0.72 + 0.014, z - 0.022]], { color: (u, v) => mix3([0.55, 0.2, 0.16], [0.3, 0.1, 0.09], 0.5 + 0.5 * Math.cos(v * 60)), thin: 0.4 }, 0.005, 2, 12, 0); // gills
    }
    k.tube([[s * 0.012, 0, -0.48], [s * 0.045, 0.012, -0.62], [s * 0.075, 0.005, -0.82], [s * 0.09, 0.012, -1.05]], point(0.0095, 0.15), { color: (t) => mix3(claw, under, t), thin: 0.3, lift: 0.045 }, 18, 6);
  }); return k;
}

/** Kunmingella: two valves on a hinge, with the small lumps of its shell and legs that hang below. */
function kunmingella(k: Kit): Kit {
  const shell: P3 = [0.55, 0.38, 0.2], pale: P3 = [0.8, 0.65, 0.42], soft: P3 = [0.66, 0.47, 0.34];
  both((s) => {
    k.half(s, 0.26, 0.5, 0.62, 0.17, 0.07, { color: (u, v) => mix3(mix3(shell, pale, 0.6 * u), [0.22, 0.13, 0.08], 0.7 * smooth(0.88, 0.96, u) + 0.2 * Math.abs(Math.sin(v * 31) * Math.sin(u * 17))), thin: 0.3, pivot: [0, 0.26, 0], axis: Z, act: s * 0.1 }, 0.08, (z, d) => 0.045 * Math.exp(-(((z - 0.42) / 0.15) ** 2 + ((d - 0.22) / 0.13) ** 2)) + 0.014 * Math.exp(-(((z + 0.2) / 0.25) ** 2 + ((d - 0.25) / 0.2) ** 2)));
    k.ball([s * 0.03, 0.1, 0.42], [0.022, 0.026, 0.026], { color: EYE }, 6, 8); const f: P3 = [s * 0.03, 0.02, 0.4]; k.tube([f, [s * 0.09, 0.02, 0.56], [s * 0.15, -0.02, 0.68]], point(0.014, 0.3), { color: soft, thin: 0.4, pivot: f, axis: Y, swing: s * 0.25 }, 7, 5);
    for (let i = 0; i < 6; i++) { const hip: P3 = [s * 0.05, -0.02, 0.27 - i * 0.12]; k.tube([hip, [s * 0.15, -0.2, hip[2] + 0.03], [s * 0.19, -0.42, hip[2] + 0.01]], point(0.02, 0.3), { color: soft, thin: 0.4, pivot: hip, axis: X, swing: 0.5, lag: i * 0.9 }, 6, 5); }
    for (let i = 0; i < 9; i++) k.ball([s * (0.07 + 0.02 * (i % 3)), -0.05 - 0.035 * (i % 2), -0.12 - Math.floor(i / 3) * 0.07 - (i % 3) * 0.02], [0.018, 0.018, 0.018], { color: [0.9, 0.72, 0.4], thin: 0.5 }, 5, 6); // eggs on the last legs
  });
  k.tube([[0, 0.08, 0.42], [0, 0.12, 0], [0, 0.06, -0.42]], (t) => 0.1 * bump(t, 0.12, 0.9), { color: soft, thin: 0.3 }, 9, 9); return k;
}

/** Cricocosmia: a worm of many rings, with a row of small spined plates along each side and hooks at the end. */
function cricocosmia(k: Kit): Kit {
  const skin: P3 = [0.55, 0.3, 0.2], pale: P3 = [0.76, 0.52, 0.36], hard: P3 = [0.18, 0.1, 0.07], w = (t: number) => 0.021 * bump(t, 0.1, 0.95, 0.35) + 0.002;
  spindle(k, 0.44, -0.5, w, w, () => 0, { color: (u, v) => mix3(mix3(skin, pale, 0.6 * smooth(0.1, -0.8, Math.cos(v * TAU))), hard, 0.35 * Math.pow(Math.abs(Math.cos(u * Math.PI * 50)), 6)), thin: 0.25, side: 0.075 }, 110, 10);
  k.tube([[0, 0, 0.43], [0, 0, 0.47], [0, 0, 0.5]], (t) => lerp(0.02, 0.011, t), { color: pale, thin: 0.3, side: 0.075 }, 5, 9);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r * 0.35, z = 0.445 + r * 0.012, R = 0.0195 - r * 0.0022; k.tube([[Math.sin(a) * R, Math.cos(a) * R, z], [Math.sin(a) * (R + 0.006), Math.cos(a) * (R + 0.006), z - 0.004], [Math.sin(a) * (R + 0.008), Math.cos(a) * (R + 0.008), z - 0.011]], point(0.0018, 0.2), { color: hard, side: 0.075 }, 3, 3); }
  both((s) => { for (let i = 0; i < 42; i++) { const z = 0.4 - i * 0.0205, R = w((0.44 - z) / 0.94); k.ball([s * R * 0.88, R * 0.5, z], [0.0042, 0.0062, 0.0062], { color: hard, side: 0.075 }, 4, 6); k.tube([[s * R * 0.95, R * 0.55, z], [s * R * 1.25, R * 0.75, z - 0.003], [s * R * 1.45, R * 0.86, z - 0.007]], point(0.0022, 0.1), { color: hard, side: 0.075 }, 3, 3); } k.tube([[s * 0.006, 0, -0.495], [s * 0.014, -0.004, -0.508], [s * 0.012, -0.012, -0.516]], point(0.003, 0.2), { color: hard, side: 0.075 }, 4, 4); }); return k;
}

/** Diandongia: a lampshell. It stands on a stalk that is about twice as long as its shell; `act` opens the valves. Height counts as its length. */
function diandongia(k: Kit): Kit {
  const shell: P3 = [0.2, 0.17, 0.12], pale: P3 = [0.6, 0.47, 0.3];
  k.tube([[0, -0.5, 0], [0.02, -0.3, 0.02], [-0.02, -0.05, 0], [0, 0.14, 0]], (t) => lerp(0.018, 0.026, t), { color: (t) => mix3([0.66, 0.45, 0.34], pale, 0.4 + 0.4 * Math.sin(t * 90)), thin: 0.35 }, 26, 8);
  both((s) => {
    k.surface(cut(k, 12), cut(k, 28), (u, v) => { const a = v * TAU, r = 0.02 + 0.98 * u, x = Math.sin(a) * 0.2 * r, y = 0.12 + (Math.cos(a) * 0.17 + 0.17) * r; return [x, y, s * (0.004 + 0.055 * Math.sqrt(Math.max(0, 1 - r ** 2.4)))]; }, { color: (u) => mix3(mix3(shell, pale, 0.55 * u), [0.09, 0.07, 0.05], 0.6 * Math.pow(Math.abs(Math.cos(u * 26)), 8)), thin: 0.1, pivot: [0, 0.13, 0], axis: X, act: s * 0.3 });
    for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 2.5, x = Math.sin(a) * 0.17, y = 0.31 + Math.cos(a) * 0.12; k.tube([[x, y, s * 0.012], [x * 1.25, y + Math.cos(a) * 0.035, s * 0.016], [x * 1.5, y + Math.cos(a) * 0.08, s * 0.014]], point(0.0028, 0.3), { color: pale, thin: 0.8, pivot: [0, 0.13, 0], axis: X, act: s * 0.3 }, 4, 3); }
  }); return k;
}

/** One of Herpetogaster's tentacles from the corner of its head: two stems, each with side branches that branch again, mostly on the inner side. `act` folds them together. */
function tree(k: Kit, s: 1 | -1, root: P3, stem: P3, tip: P3): void {
  [[0.95, 0], [0.12, 1]].forEach(([wide, n]) => {
    const o = { pivot: root, axis: Z, swing: 0.13 * (n ? 1 : -1), lag: n * 1.7 + (s > 0 ? 0 : 2.6), act: s * (n ? 0.12 : 0.62) }, end: P3 = [root[0] + s * 0.24 * wide, root[1] + 0.33 - 0.05 * wide, root[2] + 0.05 + 0.09 * n], mid: P3 = [root[0] + s * 0.15 * wide, root[1] + 0.15, root[2] + 0.02 + 0.05 * n];
    const on = (t: number): P3 => mix3(mix3(root, mid, t), mix3(mid, end, t), t); k.tube([0, 0.25, 0.5, 0.75, 1].map(on), point(0.0125, 0.22), { color: (t) => mix3(stem, tip, t), thin: 0.5, ...o }, 14, 6);
    for (let i = 0; i < 15; i++) {
      const t = 0.16 + (i / 14) * 0.8, a = on(t), L = 0.1 * (1 - 0.6 * t), inner = i % 3 ? -s : s, turn = i * 2.1, dir: P3 = [inner * 0.75, 0.55, 0.55 * Math.sin(turn)], to = (f: number): P3 => [a[0] + dir[0] * L * f, a[1] + dir[1] * L * f + 0.02 * f * f, a[2] + dir[2] * L * f], hue = mix3(stem, tip, 0.35 + 0.65 * t);
      k.tube([a, to(0.5), to(1)], point(0.0052 * (1 - 0.4 * t), 0.35), { color: hue, thin: 0.7, ...o }, 4, 4);
      for (const [f, q] of [[0.45, 1], [0.75, -1]]) { const b = to(f), l = L * 0.5; k.tube([b, [b[0] + dir[0] * l * 0.4, b[1] + l * 0.5, b[2] + q * l * 0.4], [b[0] + dir[0] * l * 0.6, b[1] + l, b[2] + q * l * 0.7]], point(0.003, 0.4), { color: tip, thin: 0.85, ...o }, 3, 4); }
    }
  });
}
/**
 * Herpetogaster: a trunk of twelve rings that curls to its right, a stalk from its underside near the tenth ring, and two branching tentacles.
 * It stands on the stalk; height counts as its length.
 */
function herpetogaster(k: Kit): Kit {
  const skin: P3 = [0.52, 0.24, 0.27], pale: P3 = [0.78, 0.52, 0.45], gut: P3 = [0.2, 0.08, 0.1], tip: P3 = [0.88, 0.74, 0.52], RINGS = 12;
  const line: P3[] = [[0.02, 0.17, 0.12], [0.055, 0.08, 0.05], [0.07, -0.01, -0.05], [0.02, -0.08, -0.125], [-0.075, -0.115, -0.1], [-0.115, -0.125, -0.005], [-0.08, -0.12, 0.07]];
  k.tube(line, (t) => (0.03 + 0.032 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.95)) ** 0.8) * (1 - 0.1 * Math.pow(Math.abs(Math.cos(t * RINGS * Math.PI)), 6)) * Math.sqrt(clamp(t / 0.03, 0.02, 1)) * Math.sqrt(clamp((1 - t) / 0.06, 0.02, 1)), { color: (t, v) => mix3(mix3(mix3(skin, pale, 0.45 + 0.4 * Math.cos(v * TAU)), gut, 0.55 * smooth(0.2, 0.32, t) * smooth(0.66, 0.54, t) + 0.25 * smooth(0.6, 0.7, t) * Math.pow(Math.abs(Math.sin(v * TAU)), 6)), gut, 0.4 * Math.pow(Math.abs(Math.cos(t * RINGS * Math.PI)), 7)), thin: 0.45 }, 84, 16, 0.94);
  k.tube([[-0.09, -0.14, -0.05], [-0.07, -0.22, -0.035], [-0.02, -0.34, -0.01], [0.01, -0.43, 0], [0, -0.5, 0]], (t) => lerp(0.026, 0.017, Math.min(1, t * 1.6)) * (1 + 0.05 * Math.sin(t * 95)) + 0.03 * smooth(0.9, 1, t), { color: (t) => mix3(skin, pale, 0.35 + 0.3 * Math.sin(t * 95)), thin: 0.4 }, 34, 10);
  k.ball([0.012, 0.185, 0.135], [0.017, 0.012, 0.015], { color: gut }, 6, 10); both((s) => tree(k, s, [0.015 + s * 0.03, 0.165, 0.12], skin, tip)); return k;
}

/** Eoredlichia: a trilobite with a wide head shield, long cheek spines, big crescent eyes, fifteen rings and a tiny tail. */
function eoredlichia(k: Kit): Kit {
  const dark: P3 = [0.12, 0.08, 0.05], brown: P3 = [0.42, 0.28, 0.16], pale: P3 = [0.62, 0.46, 0.28], RINGS = 15;
  const wide = (z: number) => (z > 0.18 ? 0.31 * Math.sqrt(Math.max(0, 1 - ((z - 0.18) / 0.32) ** 2)) : lerp(0.27, 0.035, Math.pow(clamp((0.18 - z) / 0.66), 1.35))), axis = (z: number) => lerp(0.085, 0.018, clamp((0.3 - z) / 0.78));
  const high = (x: number, z: number) => { const w = wide(z) + 1e-3, a = Math.abs(x) / w, m = Math.abs(x) / axis(z), ring = z < 0.18 ? Math.abs(Math.sin(((0.18 - z) / 0.6) * RINGS * Math.PI)) : 0.6; return 0.075 * Math.sqrt(Math.max(0, 1 - a ** 2.6)) * (0.55 + 0.9 * w) + 0.032 * Math.sqrt(Math.max(0, 1 - m * m)) + 0.008 * ring * (1 - a) + (z > 0.18 ? 0.02 * Math.exp(-(((Math.hypot(x, (z - 0.27) * 1.1) - 0.125) / 0.016) ** 2)) * smooth(0.04, 0.09, Math.abs(x)) : 0); };
  const ends = (z: number) => Math.sqrt(clamp((0.5 - z) / 0.13) * (2 - clamp((0.5 - z) / 0.13))) * smooth(-0.475, -0.43, z); // it curves down to its edge in front and behind
  k.surface(cut(k, 90), cut(k, 38), (u, v) => { const z = lerp(0.4995, -0.47, u), x = (v - 0.5) * 2 * wide(z); return [x * (z < 0.18 ? 1 + 0.05 * Math.sin(((0.18 - z) / 0.6) * RINGS * TAU) * Math.abs(v - 0.5) * 2 : 1), high(x, z) * ends(z), z - (z < 0.18 ? 0.05 * smooth(-0.47, -0.36, z) * (Math.abs(v - 0.5) * 2) ** 2 : 0)]; }, { color: (u, v) => { const z = lerp(0.499, -0.47, u), w = wide(z), x = (v - 0.5) * 2 * w, m = Math.abs(x) / axis(z), groove = Math.exp(-(((m - 1.05) / 0.16) ** 2)), ring = z < 0.18 ? Math.pow(Math.abs(Math.cos(((0.18 - z) / 0.6) * RINGS * Math.PI)), 7) : 0; return mix3(mix3(brown, pale, 0.65 * smooth(0.6, 1, Math.abs(v - 0.5) * 2)), dark, clamp(0.55 * groove + 0.6 * ring)); }, thin: 0.06 });
  k.surface(cut(k, 30), 8, (u, v) => { const z = lerp(0.49, -0.46, u); return [(v - 0.5) * 1.9 * wide(z), -0.004, z]; }, { color: [0.4, 0.28, 0.2] });
  both((s) => {
    k.tube([[s * 0.29, 0.012, 0.2], [s * 0.325, 0.008, 0.06], [s * 0.3, 0.0, -0.16], [s * 0.26, -0.004, -0.33]], point(0.019, 0.12), { color: (t) => mix3(pale, dark, t * 0.6) }, 14, 7, 0.7);
    // The eye: one smooth crescent on a ridge.
    k.tube(Array.from({ length: 9 }, (_, i): P3 => { const a = -1 + i * 0.25, x = 0.118 * Math.cos(a) + 0.018, z = 0.27 + 0.115 * Math.sin(a); return [s * x, high(x, z) * ends(z) + 0.004, z]; }), (t) => 0.0155 * bump(t, 0.06, 0.94, 0.5), { color: EYE }, 26, 9);
    const f: P3 = [s * 0.04, 0, 0.46]; k.tube([f, [s * 0.1, 0.0, 0.62], [s * 0.2, -0.01, 0.76], [s * 0.32, -0.02, 0.84]], point(0.0078, 0.25), { color: brown, pivot: f, axis: Y, swing: s * 0.18 }, 16, 5);
    for (let i = 0; i < 16; i++) { const t = i / 15, z = 0.32 - i * 0.047, w = lerp(0.07, 0.025, t), L = lerp(0.21, 0.07, t), hip: P3 = [s * w, -0.005, z]; k.tube([hip, [s * (w + L * 0.6), -0.012, z], [s * (w + L), -0.07 * lerp(1, 0.6, t), z - 0.01]], point(0.0095, 0.4), { color: [0.5, 0.34, 0.22], pivot: hip, axis: Y, swing: s * 0.3, lag: i * 0.7 + (s > 0 ? 0 : Math.PI) }, 6, 5); }
  }); return k;
}

/** Isoxys: a thin shield folded over the back with a long spine at each end, huge round eyes and a skirt of swimming limbs. */
function isoxys(k: Kit): Kit {
  const shell: P3 = [0.5, 0.42, 0.28], pale: P3 = [0.78, 0.7, 0.52], soft: P3 = [0.72, 0.5, 0.34];
  both((s) => {
    k.half(s, 0.11, 0.33, 0.24, 0.085, 0.035, { color: (u, v) => mix3(mix3(shell, pale, u), [0.24, 0.2, 0.14], 0.3 * Math.pow(Math.abs(Math.sin(u * 34 + v * 5) * Math.sin(v * 60)), 3) + 0.4 * smooth(0.92, 0.98, u)), thin: 0.62, pivot: [0, 0.11, 0], axis: Z, swing: s * 0.04 }, 0.05);
    k.tube([[s * 0.012, 0.03, 0.3], [s * 0.03, 0.02, 0.345], [s * 0.042, 0.015, 0.365]], point(0.012, 0.9), { color: soft }, 4, 6); k.ball([s * 0.047, 0.012, 0.378], [0.04, 0.042, 0.042], { color: (u, v) => mix3(EYE, [0.3, 0.14, 0.05], 0.55 * Math.abs(Math.sin(u * 26) * Math.sin(v * 36))) }, 12, 16);
    const arm: P3 = [s * 0.025, -0.03, 0.3]; k.tube([arm, [s * 0.045, -0.09, 0.38], [s * 0.04, -0.05, 0.47], [s * 0.028, 0.01, 0.49]], point(0.015, 0.25), { color: soft, thin: 0.2, pivot: arm, axis: X, swing: 0.1, act: -0.9 }, 10, 6);
    for (let i = 0; i < 11; i++) { const z = 0.21 - i * 0.045, hip: P3 = [s * 0.03, -0.03, z], L = 0.17 - Math.abs(i - 3.5) * 0.009; k.blade([[s * 0.03, -0.04, z + 0.014], [s * 0.03, -0.04, z - 0.014]], [[s * (0.05 + L * 0.35), -0.05 - L, z - 0.004], [s * (0.04 + L * 0.35), -0.05 - L, z - 0.05]], { color: soft, thin: 0.7, pivot: hip, axis: X, swing: 0.6, lag: i * 0.6 }, 0.008, 5, 3); }
    k.blade([[s * 0.004, -0.02, -0.29], [s * 0.01, -0.02, -0.3]], [[s * 0.03, -0.03, -0.42], [s * 0.075, -0.03, -0.38]], { color: soft, thin: 0.6, lift: 0.015 }, 0.004, 5, 4);
  });
  for (const e of [1, -1]) k.tube([[0, 0.108, e * 0.3], [0, 0.118, e * 0.41], [0, e > 0 ? 0.11 : 0.135, e * 0.5]], point(0.013, 0.08), { color: shell, thin: 0.3 }, 7, 6);
  k.tube([[0, 0.04, 0.3], [0, 0.06, 0], [0, 0, -0.32]], (t) => 0.045 * bump(t, 0.12, 0.92), { color: soft, thin: 0.3 }, 12, 9); return k;
}

/** Leanchoilia: a pointed head shield, eleven rings, a spiny triangle of a tail, and two great limbs that each end in three long whips. */
function leanchoilia(k: Kit): Kit {
  const back: P3 = [0.3, 0.25, 0.2], ring: P3 = [0.55, 0.42, 0.29], soft: P3 = [0.68, 0.49, 0.35];
  const tint = (u: number, v: number): P3 => mix3(mix3(ring, back, smooth(0.9, 0.2, Math.abs(v - 0.5) * 2)), [0.12, 0.08, 0.06], 0.7 * smooth(0.78, 1, u));
  k.surface(cut(k, 14), cut(k, 22), (u, v) => { const t = u, z = lerp(0.5, 0.2, t), w = 0.13 * Math.pow(t, 0.55) + 0.002, x = (v - 0.5) * 2; return [x * w, 0.02 + 0.095 * Math.pow(t, 0.5) * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.4)) + 0.02 * smooth(0.12, 0, t), z - 0.03 * x * x * t]; }, { color: tint, thin: 0.12 });
  for (let i = 0; i < 11; i++) { const t = i / 10; plate(k, 0.175 - i * 0.05, 0.135 * (1 - 0.62 * t ** 1.8), 0.064, 0.095 * (1 - 0.6 * t), 0.018, 0.03, { color: tint, thin: 0.12, lift: 0.02 * t }, 18); }
  k.surface(8, 10, (u, v) => { const x = (v - 0.5) * 2; return [x * lerp(0.055, 0.004, u ** 0.9), 0.03 + 0.03 * (1 - u) * (1 - x * x), lerp(-0.345, -0.5, u)]; }, { color: back, lift: 0.03 });
  both((s) => {
    for (let i = 0; i < 4; i++) k.tube([[s * (0.045 - i * 0.011), 0.034, -0.37 - i * 0.03], [s * (0.07 - i * 0.012), 0.034, -0.395 - i * 0.032], [s * (0.085 - i * 0.014), 0.034, -0.425 - i * 0.034]], point(0.005, 0.1), { color: back, lift: 0.03 }, 4, 4);
    for (const [x, y, z] of [[0.03, 0.03, 0.44], [0.052, 0.018, 0.42]]) k.ball([s * x, y, z], [0.013, 0.014, 0.014], { color: EYE }, 7, 8);
    // Each great limb: a bent base, three claws in a row, and a whip from each.
    const root: P3 = [s * 0.045, -0.02, 0.38], o = { pivot: root, axis: X, swing: 0.16, act: -0.55 }; k.tube([root, [s * 0.075, -0.075, 0.42], [s * 0.085, -0.07, 0.51]], point(0.021, 0.7), { color: soft, thin: 0.15, ...o }, 8, 7);
    for (let i = 0; i < 3; i++) { const a: P3 = [s * (0.085 + i * 0.004), -0.055 - i * 0.018, 0.5 + i * 0.008], e: P3 = [s * (0.15 + i * 0.05), 0.01 - i * 0.05, 0.62 + i * 0.01]; k.tube([a, [a[0] + s * 0.012, a[1], a[2] + 0.05], [e[0] * 0.9, e[1], e[2]], [s * (0.27 + i * 0.05), 0.01 - i * 0.045, 0.45 - i * 0.05], [s * (0.31 + i * 0.045), -0.005 - i * 0.035, 0.2 - i * 0.07]], (t) => lerp(0.0085, 0.0018, Math.min(1, t * 2.4)), { color: (t) => mix3(soft, [0.32, 0.2, 0.14], t), thin: 0.3, ...o, lag: i * 0.5 }, 24, 5); }
    for (let i = 0; i < 13; i++) { const z = 0.32 - i * 0.05, t = i / 12, w = 0.055 * (1 - 0.5 * t), L = 0.13 * (1 - 0.5 * t), hip: P3 = [s * w, -0.005, z], q = { pivot: hip, axis: X, swing: 0.5, lag: i * 0.65 }; k.tube([hip, [s * (w + L * 0.35), -L * 0.5, z + 0.01], [s * (w + L * 0.4), -L, z]], point(0.0085, 0.35), { color: soft, thin: 0.25, ...q }, 5, 5); k.blade([[s * w, -0.01, z + 0.018], [s * w, -0.01, z - 0.018]], [[s * (w + L * 0.75), -L * 0.55, z], [s * (w + L * 0.6), -L * 0.7, z - 0.055]], { color: [0.76, 0.58, 0.42], thin: 0.75, ...q }, 0.008, 4, 4); }
  });
  k.tube([[0, 0.01, 0.4], [0, 0.02, 0.1], [0, 0.02, -0.35]], (t) => 0.06 * bump(t, 0.12, 0.92), { color: soft, thin: 0.25, lift: 0.015 }, 12, 9, 0.7); return k;
}

/** Vetulicola: a stiff box of four plates with a wide mouth, a groove down each side with five openings, a keel above and below, and a flat tail of seven parts set high on its back. */
function vetulicola(k: Kit): Kit {
  const plateau: P3 = [0.33, 0.3, 0.24], pale: P3 = [0.72, 0.62, 0.45], dark: P3 = [0.13, 0.09, 0.08], gill: P3 = [0.62, 0.27, 0.22], sway = (u: number) => 0.008 + 0.085 * u ** 1.5;
  const z = (u: number) => lerp(0.5, -0.04, u), close = (u: number) => Math.sqrt(clamp((1.002 - u) / 0.12, 0.002, 1)), H = (u: number) => lerp(0.1, 0.142, smooth(0, 0.55, u)) * close(u), W = (u: number) => lerp(0.07, 0.086, smooth(0, 0.5, u)) * close(u);
  const box = (a: number) => { const c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2, -1 / 3.2); return [s * r, c * r]; }, groove = (v: number) => Math.exp(-((Math.cos(v * TAU) / 0.13) ** 2)), seam = (v: number) => Math.exp(-((Math.sin(v * TAU) / 0.07) ** 2));
  // The mouth is cut back at the sides, so from the side its edge is a V.
  const rim = (u: number, v: number) => 0.075 * (1 - Math.abs(Math.cos(v * TAU))) * (1 - u) ** 5;
  k.surface(cut(k, 38), cut(k, 44), (u, v) => { const [x, y] = box(v * TAU), g = 1 - 0.13 * groove(v) * smooth(0.02, 0.12, u); return [x * W(u) * g, y * H(u), z(u) - rim(u, v)]; }, { color: (u, v) => mix3(mix3(mix3(plateau, pale, 0.6 * smooth(0.3, -0.9, Math.cos(v * TAU)) + 0.45 * smooth(0.1, 0, u)), dark, 0.75 * groove(v) * smooth(0.02, 0.1, u)), dark, 0.35 * seam(v)), thin: 0.14, side: 0.008 });
  k.surface(8, cut(k, 32), (u, v) => { const [x, y] = box(v * TAU), r = lerp(0.97, 0.12, u ** 1.4); return [x * W(0) * r, y * H(0) * r, 0.5 - rim(0, v) * (1 - u) - 0.16 * u]; }, { color: (u) => mix3([0.6, 0.34, 0.28], [0.03, 0.012, 0.012], smooth(0, 0.45, u)), side: 0.008 });
  for (const s of [1, -1]) k.blade([[0, s * 0.128, 0.2], [0, s * 0.098, -0.03]], [[0, s * 0.166, 0.07], [0, s * 0.158, -0.055]], { color: (u) => mix3(plateau, pale, u * 0.7), thin: 0.35, side: 0.008 }, 0, 6, 8, 0.4);
  both((s) => { for (let i = 0; i < 5; i++) { const u = 0.27 + i * 0.135, x = s * W(u) * 0.87, c = z(u); k.ball([x, 0, c], [0.006, 0.013, 0.019], { color: [0.05, 0.02, 0.02], side: 0.008 }, 6, 10); for (let j = 0; j < 4; j++) { const q = c + 0.012 - j * 0.008; k.tube([[x, 0.009, q], [x + s * 0.009, 0, q - 0.004], [x, -0.009, q - 0.002]], () => 0.0024, { color: gill, thin: 0.8, side: 0.008 }, 4, 4); } } });
  // The tail: flat from side to side, and the only part that bends.
  const up = (u: number) => 0.05 + 0.012 * Math.sin(u * 3), tall = (u: number) => lerp(0.042, 0.078, smooth(0, 0.5, u)) * lerp(1, 0.5, smooth(0.6, 1, u)) * Math.sqrt(clamp((1.002 - u) / 0.07, 0.002, 1)), ring = (u: number) => Math.pow(Math.abs(Math.cos(u * Math.PI * 7)), 9);
  k.surface(cut(k, 70), cut(k, 18), (u, v) => { const a = v * TAU, g = 1 - 0.13 * ring(u) * smooth(0, 0.08, u); return [Math.sin(a) * lerp(0.032, 0.009, u) * Math.sqrt(clamp((1.002 - u) / 0.04, 0.002, 1)) * g, up(u) + Math.cos(a) * tall(u) * g, lerp(0, -0.5, u)]; }, { color: (u, v) => mix3(mix3(plateau, pale, 0.35 + 0.35 * Math.abs(Math.cos(v * TAU))), dark, 0.7 * ring(u)), thin: (u) => 0.2 + 0.35 * u, side: sway }); return k;
}

/** Microdictyon: a thin worm on ten pairs of soft legs with two claws each, and nine pairs of domed plates like nets on its flanks. The last two pairs of legs share a pair of plates. */
function microdictyon(k: Kit): Kit {
  const skin: P3 = [0.6, 0.36, 0.27], dark: P3 = [0.32, 0.16, 0.13], net: P3 = [0.82, 0.72, 0.5], pit: P3 = [0.14, 0.09, 0.07], sway = 0.014, leg = (i: number) => 0.27 - i * 0.076;
  const y = (t: number) => 0.022 * smooth(0.24, 0, t), r = (t: number) => (t < 0.2 ? lerp(0.0165, 0.025, t / 0.2) : lerp(0.027, 0.02, (t - 0.2) / 0.8)) * (1 - 0.1 * Math.pow(Math.abs(Math.cos(t * 58 * Math.PI)), 6));
  spindle(k, 0.49, -0.49, r, r, y, { color: (t) => mix3(skin, dark, 0.45 * Math.pow(Math.abs(Math.cos(t * 58 * Math.PI)), 6)), thin: 0.45, side: sway }, 116, 11, [0.3, 0.8]);
  k.ball([0, 0.022, 0.497], [0.0085, 0.0085, 0.005], { color: [0.09, 0.03, 0.03], side: sway }, 5, 8);
  both((s) => {
    for (let i = 0; i < 10; i++) { const q = leg(i), L = i > 7 ? 0.9 : 1, o = { pivot: [s * 0.016, -0.008, q] as P3, axis: X, swing: 0.24, lag: i * 0.95 + (s > 0 ? 0 : 2.2) }, foot: P3 = [s * 0.068 * L, -0.118 * L, q + (i > 7 ? -0.012 : 0.006)]; k.tube([[s * 0.014, -0.01, q], [s * 0.045 * L, -0.035 * L, q + 0.006], [s * 0.064 * L, -0.08 * L, q], foot], (t) => lerp(0.0125, 0.0075, t) * (0.94 + 0.08 * Math.sin(t * 60)), { color: skin, thin: 0.45, ...o }, 9, 6); for (const e of [-0.005, 0.005]) k.tube([foot, [foot[0], foot[1] - 0.007, foot[2] + e + 0.007], [foot[0], foot[1] - 0.013, foot[2] + e + 0.003]], point(0.0034), { color: pit, ...o }, 3, 4); }
    for (let i = 0; i < 9; i++) { const c = i < 8 ? leg(i) : (leg(8) + leg(9)) / 2, R = 0.031 - Math.abs(i - 3.5) * 0.0011, mesh = (a: number, b: number) => (Math.cos(a) + Math.cos(-a / 2 + b * 0.866) + Math.cos(-a / 2 - b * 0.866) + 1.5) / 4.5;
      k.surface(cut(k, 9), cut(k, 20), (u, v) => { const a = v * TAU, q = (0.03 + 0.97 * u) * R, along = Math.cos(a) * q, over = Math.sin(a) * q, out = 0.019 + 0.013 * Math.sqrt(Math.max(0, 1 - (0.97 * u) ** 2.4)); return [s * (out * 0.86 - over * 0.45), 0.006 + out * 0.5 + over * 0.86, c + along]; }, { color: (u, v) => { const a = v * TAU, q = (0.03 + 0.97 * u) * 9; return mix3(net, pit, u > 0.93 ? 0.35 : 0.85 * smooth(0.42, 0.75, mesh(Math.cos(a) * q, Math.sin(a) * q))); }, thin: 0.05, side: sway }); }
  }); return k;
}

/** Omnidens: only its mouth and its clawed front limbs are known. The rest of this body is a guess, and most of it stays in the mud. */
function omnidens(k: Kit): Kit {
  const skin: P3 = [0.2, 0.17, 0.15], pale: P3 = [0.46, 0.34, 0.26], horn: P3 = [0.08, 0.05, 0.04];
  spindle(k, 0.43, -0.5, (t) => 0.012 + 0.1 * bump(t, 0.3, 0.97, 0.8), (t) => 0.012 + 0.115 * bump(t, 0.3, 0.97, 0.8), () => 0, { color: (u, v) => mix3(mix3(pale, skin, smooth(-0.7, 0.2, Math.cos(v * TAU))), horn, 0.5 * Math.pow(Math.abs(Math.cos(u * Math.PI * 34)), 5)), thin: 0.1, lift: 0.02 }, 100, 22, [-0.7, 0.8]);
  k.surface(8, cut(k, 26), (u, v) => { const a = v * TAU, r = lerp(0.085, 0.03, u); return [Math.sin(a) * r, Math.cos(a) * r * 0.92, 0.42 + 0.03 * Math.sin(u * Math.PI) - 0.05 * u]; }, { color: (u) => mix3(pale, [0.1, 0.02, 0.02], u) });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + r * 0.2, big = r === 0 && (i === 4 || i === 12) ? 1.9 : 1, R = 0.078 - r * 0.016, z = 0.435 - r * 0.012, c = Math.sin(a), s = Math.cos(a) * 0.92, axis: P3 = [-Math.cos(a), Math.sin(a), 0]; k.tube([[c * R, s * R, z - 0.01], [c * R * 0.92, s * R * 0.92, z + 0.022 * big], [c * R * (1 - 0.3 * big), s * R * (1 - 0.3 * big), z + 0.026 * big]], point(0.009 * big, 0.12), { color: horn, pivot: [c * R, s * R, z], axis, act: 0.55, swing: 0.05 }, 6, 5); }
  both((s) => { const root: P3 = [s * 0.075, 0.03, 0.36], o = { pivot: root, axis: Y, swing: s * 0.12, act: s * -0.7 }; k.tube([root, [s * 0.15, 0.055, 0.43], [s * 0.19, 0.03, 0.53], [s * 0.17, -0.01, 0.6]], (t) => lerp(0.042, 0.022, t) * (1 + 0.06 * Math.sin(t * 60)), { color: (t) => mix3(skin, pale, 0.4 + 0.3 * Math.sin(t * 60)), ...o }, 26, 11); for (let i = 0; i < 7; i++) { const t = i / 6, a: P3 = [s * lerp(0.19, 0.165, t), lerp(0.03, -0.01, t), lerp(0.5, 0.605, t)]; k.tube([a, [a[0] - s * 0.045, a[1] - 0.012, a[2] + 0.03], [a[0] - s * 0.095, a[1] - 0.03, a[2] + 0.028]], point(0.0085, 0.08), { color: horn, ...o }, 8, 5); } }); return k;
}

/** Leptomitus: a slim tube of a sponge, stiffened by long rods and open at the top. It stands one unit tall. */
export function leptomitus(k: Kit, bend = 0): Kit {
  const r = (t: number) => 0.022 + 0.045 * Math.pow(Math.sin(Math.min(1, 0.06 + t) * 1.75), 0.8), c = (t: number): P3 => [bend * t * t, t - 0.03, bend * 0.5 * Math.sin(t * 2.6)];
  const paint = (u: number, v: number): P3 => mix3(mix3([0.42, 0.36, 0.22], [0.8, 0.72, 0.5], smooth(0, 0.9, u)), [0.24, 0.2, 0.13], 0.55 * Math.pow(Math.abs(Math.cos(v * Math.PI * 17)), 5) + 0.2 * Math.pow(Math.abs(Math.cos(u * 70)), 8));
  k.surface(cut(k, 34), cut(k, 34), (u, v) => { const p = c(u), a = v * TAU, R = r(u) * (1 + 0.04 * Math.cos(v * Math.PI * 34)); return [p[0] + Math.sin(a) * R, p[1], p[2] + Math.cos(a) * R]; }, { color: paint, thin: 0.45 });
  k.surface(8, cut(k, 22), (u, v) => { const t = 1 - 0.3 * u, p = c(t), a = v * TAU, R = r(t) * lerp(0.97, 0.82, u); return [p[0] + Math.sin(a) * R, p[1], p[2] + Math.cos(a) * R]; }, { color: (u) => mix3([0.6, 0.52, 0.35], [0.05, 0.04, 0.03], u) });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, p = c(1), R = r(1); k.tube([[p[0] + Math.sin(a) * R, p[1] - 0.01, p[2] + Math.cos(a) * R], [p[0] + Math.sin(a) * R * 1.05, p[1] + 0.02, p[2] + Math.cos(a) * R * 1.05], [p[0] + Math.sin(a) * R * 1.12, p[1] + 0.04 + 0.02 * Math.sin(i * 7), p[2] + Math.cos(a) * R * 1.12]], point(0.0017, 0.3), { color: [0.85, 0.8, 0.62], thin: 0.9 }, 3, 3); } return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = {
  haikouichthys: { build: haikouichthys, habit: { wave: 5.2, roughness: 0.25, coat: 0.9 } }, yunnanozoon: { build: yunnanozoon, habit: { wave: 5, roughness: 0.3, coat: 0.7 } },
  fuxianhuia: { build: fuxianhuia, habit: { wave: 4, roughness: 0.38, coat: 0.6 } }, amplectobelua: { build: amplectobelua, habit: { wave: 4.5, roughness: 0.4, coat: 0.5 } },
  kunmingella: { build: kunmingella, habit: { roughness: 0.3, coat: 0.8 } }, cricocosmia: { build: cricocosmia, habit: { wave: 11, roughness: 0.35, coat: 0.7 } }, diandongia: { build: diandongia, habit: { roughness: 0.35, coat: 0.6 } }, vetulicola: { build: vetulicola, habit: { wave: 4, roughness: 0.3, coat: 0.8 } }, microdictyon: { build: microdictyon, habit: { gait: 'walk', grain: 0.45, wave: 5, roughness: 0.45, coat: 0.45 } }, herpetogaster: { build: herpetogaster, habit: { grain: 0.35, roughness: 0.34, coat: 0.7 } },
  eoredlichia: { build: eoredlichia, habit: { roughness: 0.5, coat: 0.35 } }, isoxys: { build: isoxys, habit: { wave: 4, roughness: 0.2, coat: 1 } }, leanchoilia: { build: leanchoilia, habit: { wave: 4, roughness: 0.35, coat: 0.6 } },
  omnidens: { build: omnidens, habit: { wave: 6, roughness: 0.55, coat: 0.4 } }, leptomitus: { build: (k) => leptomitus(k, 0.06), habit: { roughness: 0.6, coat: 0.2 } },
};
export const DELTA = Object.keys(MAKE);
export const buildDelta = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const deltaFlock = (id: string, count: number, detail = 1): Flock => new Flock(count, buildDelta(id, detail), MAKE[id].habit);
