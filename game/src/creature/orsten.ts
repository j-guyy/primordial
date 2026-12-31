import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of the Swedish Orsten, each one unit long with its head towards +z. Their real length is a millimetre or so.
 * Counts of limbs, rings and spines follow the fossils; the sources are in data/orsten.ts. Their colours are not known: they are
 * drawn pale and glassy, like many swimmers of that size today.
 */
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2;
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
const GLASS: P3 = [0.6, 0.41, 0.2], AMBER: P3 = [0.46, 0.21, 0.065], PALE: P3 = [0.72, 0.58, 0.37], EYE: P3 = [0.05, 0.025, 0.03], GUT: P3 = [0.2, 0.24, 0.07];

/** Blotches of pigment that match left and right, as on the shields of many small crustaceans alive today. A guess, like all colour here. */
const DUSK: P3 = [0.2, 0.085, 0.035], spots = (base: P3, u: number, v: number, much = 0.7): P3 => {
  const s = Math.abs(v - 0.5) * 2, a = Math.sin(u * 8.5 + 0.6) * Math.sin(s * 13 + u * 3.5) + 0.55 * Math.sin(u * 17 + s * 7) * Math.sin(s * 25 + 1); return mix3(base, DUSK, much * Math.max(smooth(0.25, 0.75, a), 0.7 * smooth(0.075, 0.02, Math.min(s, 1 - s)) * smooth(0.1, 0.3, u)));
};
/** The back edge of a shield, lifted where the body comes out from under it. */
const arch = (wide: number, high: number, from: number, back: number) => (x: number, z: number): number => high * Math.exp(-((x / wide) ** 4)) * smooth(from, back, z);

/** A dome that is open below: a shield. It is widest at its rim, where it curls under a little. `out` gives the rim, by angle from straight ahead. */
function dome(k: Kit, out: (a: number) => [number, number], high: number, y: number, middle: number, o: Part, extra: (x: number, z: number, u: number) => number = () => 0, nu = 12, nv = 36): Kit {
  return k.surface(Math.round(nu * Math.max(0.6, k.detail)), Math.round(nv * Math.max(0.6, k.detail)), (u, v) => {
    const [x, z] = out(v * TAU), r = 0.002 + 0.998 * u, X = x * r, Q = middle + (z - middle) * r; return [X, y + high * (1 - r ** 2.4) + extra(X, Q, r), Q];
  }, o);
}
/** A body of rings along the back. */
const rings = (k: Kit, from: number, to: number, n: number, w: (t: number) => number, y: (t: number) => number, o: Part, flat = 0.8) =>
{ const g = (u: number) => 1 - 0.16 * Math.pow(Math.abs(Math.cos(u * n * Math.PI)), 6); return k.body(from, to, (u) => w(u) * g(u), (u) => w(u) * flat * g(u), y, o, Math.max(10, Math.round(n * 7 * Math.max(0.6, k.detail))), Math.max(8, Math.round(12 * k.detail))); };
/** A limb with two branches: a stout inner one and a feathery outer one with bristles. */
function limb(k: Kit, s: 1 | -1, z: number, y: number, w: number, long: number, lag: number, swing: number, bristles = 5, thick = 0.011): void {
  const hip: P3 = [s * w, y, z], o = { pivot: hip, axis: X, swing, lag }, tip: P3 = [s * (w + long * 0.52), y - long * 0.82, z + long * 0.12];
  k.tube([hip, [s * (w + long * 0.3), y - long * 0.4, z + long * 0.12], tip], point(thick, 0.35), { color: PALE, thin: 0.45, ...o }, 6, 5);
  const out: P3 = [s * (w + long * 0.95), y - long * 0.42, z - long * 0.2]; k.tube([[s * (w + long * 0.12), y - long * 0.14, z], [s * (w + long * 0.6), y - long * 0.24, z - long * 0.06], out], point(thick * 0.8, 0.35), { color: GLASS, thin: 0.6, ...o }, 6, 5);
  for (let i = 0; i < bristles; i++) { const t = 0.45 + (0.55 * i) / Math.max(1, bristles - 1), a: P3 = [s * (w + long * lerp(0.2, 0.95, t)), y - long * lerp(0.16, 0.42, t), z - long * lerp(0, 0.2, t)]; k.tube([a, [a[0] + s * long * 0.18, a[1] - long * 0.16, a[2] - long * 0.24], [a[0] + s * long * 0.26, a[1] - long * 0.34, a[2] - long * 0.42]], point(thick * 0.28, 0.4), { color: PALE, thin: 1, ...o }, 4, 3); }
}

/** Henningsmoenicaris scutula: a deep bowl of a shield, two long stalked eyes, five pairs of head limbs, three limbed rings and a tail with five spines. */
function henningsmoenicaris(k: Kit): Kit {
  const rim = (a: number): [number, number] => [Math.sin(a) * 0.3 * (1 - 0.1 * Math.cos(a)), 0.1 + Math.cos(a) * 0.33];
  const lift = arch(0.09, 0.07, -0.1, -0.23); dome(k, rim, 0.25, -0.02, 0.06, { color: (u, v) => spots(mix3(AMBER, GLASS, u), u, v), thin: (u) => 0.35 + 0.45 * u }, (x, z, u) => -0.03 * smooth(0.86, 1, u) + lift(x, z), 18, 56);
  k.surface(6, Math.round(26 * Math.max(0.6, k.detail)), (u, v) => { const [x, z] = rim(v * TAU), t = lerp(0.62, 0.985, u); const Z = 0.06 + (z - 0.06) * t; return [x * t, -0.055 + 0.09 * (1 - u) + lift(x * t, Z), Z]; }, { color: [0.4, 0.27, 0.16], thin: 0.5 }); // its lining
  k.tube([[0, -0.02, 0.33], [0, 0.02, 0.15], [0, -0.02, -0.1]], (t) => 0.085 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.8)), 0.6), { color: mix3(PALE, GUT, 0.4), thin: 0.3 }, 10, 10, 0.8);
  rings(k, -0.08, -0.34, 3, (t) => lerp(0.075, 0.045, t), (t) => lerp(-0.02, -0.025, t), { color: (t) => mix3(AMBER, PALE, t), thin: 0.25, lift: 0.01 });
  both((s) => {
    const root: P3 = [s * 0.035, -0.06, 0.32], eye: P3 = [s * 0.15, 0.02, 0.6], sway = { pivot: root, axis: Y, swing: s * 0.05, act: s * -0.22 }; // the stalks swing together when it stares
    k.guess(() => { // found loose, and only thought to be its own
    k.tube([root, [s * 0.075, -0.082, 0.435], eye], (t) => lerp(0.017, 0.028, t), { color: PALE, thin: 0.4, ...sway }, 9, 7);
    k.ball(eye, [0.066, 0.062, 0.075], { color: (u, v) => mix3(EYE, [0.3, 0.12, 0.05], 0.5 * Math.pow(Math.abs(Math.sin(u * 26) * Math.sin(v * 38)), 0.5)), ...sway }, 14, 18); });
    k.tube([[s * 0.05, -0.05, 0.3], [s * 0.13, -0.09, 0.42], [s * 0.17, -0.17, 0.5]], point(0.014, 0.3), { color: PALE, thin: 0.4, pivot: [s * 0.05, -0.05, 0.3], axis: X, swing: 0.25, act: -0.2 }, 8, 6);
    for (let i = 0; i < 4; i++) limb(k, s, 0.22 - i * 0.085, -0.045, 0.06, 0.2 - Math.abs(i - 1.2) * 0.012, i * 0.7, 0.5);
    for (let i = 0; i < 3; i++) limb(k, s, -0.11 - i * 0.075, -0.03, 0.045, 0.14 - i * 0.03, 3 + i * 0.7, 0.42, 3, 0.008);
    k.tube([[s * 0.03, -0.01, -0.35], [s * 0.06, 0.01, -0.42], [s * 0.1, 0.03, -0.5]], point(0.011, 0.1), { color: AMBER }, 5, 5); k.tube([[s * 0.036, -0.02, -0.33], [s * 0.09, -0.02, -0.38], [s * 0.15, -0.01, -0.43]], point(0.01, 0.1), { color: AMBER }, 5, 5);
  });
  k.tube([[0, 0, -0.33], [0, 0.02, -0.42], [0, 0.05, -0.52]], point(0.016, 0.1), { color: AMBER }, 6, 6); return k;
}

/** How a Rehbachiella looks at each of the six sizes that are played: limbs, rings behind the head, how much of the body the shield covers, and the length of its tail fork. */
export const REHB: { limbs: number; rings: number; shield: number; fork: number }[] = [
  { limbs: 3, rings: 0, shield: 0.62, fork: 0.05 }, { limbs: 4, rings: 0, shield: 0.55, fork: 0.07 }, { limbs: 5, rings: 1, shield: 0.5, fork: 0.09 },
  { limbs: 8, rings: 6, shield: 0.44, fork: 0.12 }, { limbs: 12, rings: 10, shield: 0.38, fork: 0.14 }, { limbs: 17, rings: 13, shield: 0.34, fork: 0.15 },
];
/** Rehbachiella kinnekullensis at one of those stages. The first has three pairs of limbs and no rings; the last has 13 rings, twelve of them with limbs. */
function rehbachiella(k: Kit, stage: number): Kit {
  const S = REHB[stage], young = 1 - stage / 5, end = -0.5 + S.fork, front = 0.42, back = front - S.shield, wide = lerp(0.1, 0.24, young);
  dome(k, (a) => [Math.sin(a) * wide * (1 - 0.12 * Math.cos(a)), lerp(back, front, 0.5 + 0.5 * Math.cos(a))], lerp(0.09, 0.15, young), 0.01, (front + back) / 2, { color: (u, v) => spots(mix3(AMBER, GLASS, 0.3 + 0.7 * u), u, v, 0.55), thin: (u) => 0.4 + 0.5 * u }, arch(wide * 0.75, lerp(0.036, 0.105, young), lerp(front, back, 0.55), back), 13, 40);
  k.tube([[0, -0.02, front + 0.01], [0, -0.01, (front + back) / 2], [0, -0.012, back - 0.02], [0, -0.005, S.rings ? back - 0.05 : end]], (t) => wide * 0.62 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * (S.rings ? 0.62 : 0.86))), 0.7), { color: (t) => mix3(PALE, GUT, 0.55 * smooth(0.2, 0.6, t)), thin: 0.35 }, 14, 10, 0.85);
  if (S.rings) rings(k, back + 0.04, end, S.rings, (t) => lerp(wide * 0.52, wide * 0.24, t), (t) => -0.012 * (1 - t), { color: (t, v) => mix3(mix3(PALE, GLASS, t), GUT, 0.5 * Math.exp(-(((v - 0.5) / 0.12) ** 2))), thin: 0.45, lift: 0.012 }, 0.9);
  k.ball([0, -0.055 * lerp(0.8, 1.6, young), front - 0.12], [0.036 * lerp(1, 1.8, young), 0.03, 0.055 * lerp(1, 1.4, young)], { color: AMBER, thin: 0.3 }, 7, 8); // the large lip in front of the mouth
  if (stage >= 2) both((s) => k.ball([s * 0.034, 0.008, front + 0.026], [0.03, 0.026, 0.026], { color: EYE }, 9, 10)); else k.ball([0, 0.012, front + 0.005], [0.014, 0.012, 0.012], { color: EYE }, 7, 8);
  both((s) => {
    const row = lerp(0.2, 0.42, young); // the first three pairs row the young one along
    k.tube([[s * 0.03, -0.02, front - 0.03], [s * (0.05 + row * 0.35), 0, front + 0.05], [s * (0.05 + row * 0.6), -0.04, front + row * 0.35]], point(0.012 * lerp(1, 1.5, young), 0.25), { color: PALE, thin: 0.5, pivot: [s * 0.03, -0.02, front - 0.03], axis: Y, swing: s * 0.4 }, 8, 5);
    for (let i = 1; i < 3; i++) { const z = front - 0.08 - i * 0.05, hip: P3 = [s * wide * 0.4, -0.02, z], out: P3 = [s * (wide * 0.4 + row * (i === 1 ? 1 : 0.75)), -0.05, z + 0.02], o = { pivot: hip, axis: Y, swing: s * 0.55, lag: i * 0.35 };
      k.tube([hip, [(hip[0] + out[0]) / 2, 0.0, z + 0.02], out], point(0.018 * lerp(0.75, 1.5, young), 0.3), { color: PALE, thin: 0.45, ...o }, 7, 6);
      for (let b = 0; b < 6; b++) { const t = 0.4 + b * 0.12, a: P3 = [lerp(hip[0], out[0], t), -0.012 - 0.03 * t, z + 0.02]; k.tube([a, [a[0] + s * row * 0.12, a[1] - 0.02, a[2] - row * 0.28], [a[0] + s * row * 0.2, a[1] - 0.05, a[2] - row * 0.55]], point(0.004, 0.4), { color: PALE, thin: 1, ...o }, 4, 3); } }
    for (let i = 3; i < S.limbs; i++) { const t = (i - 3) / Math.max(1, S.limbs - 4), z = S.limbs > 5 ? lerp(front - 0.24, end + 0.06, t) : front - 0.24 - (i - 3) * 0.07, late = S.limbs > 5 ? smooth(1, 0.55, t) : 0.55; limb(k, s, z, -0.03, wide * 0.32, lerp(0.05, 0.17, late), i * 0.62, 0.55, late > 0.4 ? 4 : 2, 0.007 * lerp(0.7, 1.2, late)); }
    k.blade([[s * 0.008, 0, end + 0.02], [s * 0.03, 0, end + 0.005]], [[s * 0.02, 0, -0.5], [s * 0.06, 0, -0.485]], { color: PALE, thin: 0.8, lift: 0.012 }, 0.004, 5, 3);
  }); return k;
}

/** Half of the outline of an Agnostus shield: straight at the hinge, round at the far end, and widest in the middle. */
const horseshoe = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), n = c > 0 ? 2.3 : 5.5; const r = 1 / Math.pow(Math.pow(Math.abs(s) / 0.215, n) + Math.pow(Math.abs(c) / (c > 0 ? 0.24 : 0.2), n), 1 / n); return [s * r, c * r]; };
/** One Agnostus shield, as `side` 1 for the head or -1 for the tail, with its raised middle and rolled rim. */
function agnostusShield(k: Kit, side: 1 | -1, o: Partial<Part> = {}, part = 1): void {
  const dark: P3 = [0.08, 0.045, 0.024], warm: P3 = [0.34, 0.18, 0.07], pale: P3 = [0.56, 0.38, 0.19], M = 0.262;
  const lobe = (x: number, z: number) => { const q = Math.hypot(x / 0.078, (z + 0.03) / (side > 0 ? 0.155 : 0.17)); return q; };
  k.surface(Math.round(22 * Math.max(0.6, k.detail)), Math.round(48 * Math.max(0.6, k.detail)), (u, v) => {
    const [x, z] = horseshoe((v * part + (1 - part) * 0.22) * TAU), r = 0.002 + 0.998 * u, px = x * r, pz = z * r, q = lobe(px, pz);
    const y = 0.115 * (1 - r ** 3) + 0.028 * Math.sqrt(Math.max(0, 1 - q * q)) - 0.01 * Math.exp(-(((q - 1.05) / 0.12) ** 2)) + 0.012 * Math.exp(-(((r - 0.93) / 0.045) ** 2)) + (side < 0 ? 0.02 * Math.exp(-((px / 0.018) ** 2 + ((pz - 0.03) / 0.018) ** 2)) : 0); return [px, y, side * (M + pz)];
  }, { color: (u, v) => { const [x, z] = horseshoe((v * part + (1 - part) * 0.22) * TAU), r = 0.002 + 0.998 * u, q = lobe(x * r, z * r); return mix3(mix3(warm, pale, 0.8 * smooth(0.9, 1, u) + 0.35 * smooth(1, 0.4, q)), dark, clamp(0.5 * smooth(0.2, 0.75, Math.sin(Math.abs(x * r) * 52 + 0.8) * Math.sin(z * r * 34 + Math.abs(x * r) * 18 + 1.4)) * smooth(1, 0.85, u) + 0.75 * Math.exp(-(((q - 1.06) / 0.1) ** 2)) + 0.6 * Math.exp(-(((r - 0.85) / 0.03) ** 2)))); }, thin: 0.12, ...o });
}
/** How far the tail shield turns under the head when Agnostus shuts itself. */
const SHUT = -2.86;
/** Agnostus pisiformis: two shields of nearly the same shape with two rings between them, nine pairs of limbs and no eyes. */
function agnostus(k: Kit): Kit {
  const hinge: P3 = [0, 0.015, -0.03], fold = { pivot: hinge, axis: X, act: SHUT }, half = { pivot: hinge, axis: X, act: SHUT * 0.5 }, soft: P3 = [0.6, 0.42, 0.27];
  agnostusShield(k, 1); agnostusShield(k, -1, fold);
  for (const [z, o] of [[0.022, {}], [-0.022, half]] as const) k.surface(6, 28, (u, v) => { const x = (v - 0.5) * 0.37, a = Math.abs(v - 0.5) * 2; return [x, 0.004 + 0.04 * Math.sqrt(Math.max(0, 1 - a ** 3)) + 0.012 * Math.sin(u * Math.PI) + 0.018 * smooth(0.5, 0.34, a), z + (0.5 - u) * 0.052]; }, { color: (_u, v) => mix3([0.42, 0.27, 0.13], [0.13, 0.085, 0.05], Math.abs(Math.abs(v - 0.5) - 0.21) < 0.04 ? 0.6 : 0), ...o });
  k.guess(() => { // the soft parts of a grown one, drawn after the young
  k.tube([[0, 0.02, 0.36], [0, 0.03, 0.15], [0, 0.025, 0.02]], (t) => 0.075 * Math.pow(Math.sin(Math.PI * clamp(0.15 + t * 0.8)), 0.6), { color: soft, thin: 0.3 }, 8, 9, 0.6);
  k.tube([[0, 0.02, -0.06], [0, 0.03, -0.2], [0, 0.02, -0.36]], (t) => 0.06 * Math.pow(Math.sin(Math.PI * clamp(0.15 + t * 0.8)), 0.6), { color: soft, thin: 0.3, ...fold }, 8, 9, 0.6);
  both((s) => {
    const feel: P3 = [s * 0.03, 0.0, 0.33]; k.tube([feel, [s * 0.06, -0.02, 0.44], [s * 0.05, -0.05, 0.53], [s * 0.015, -0.07, 0.56]], point(0.013, 0.25), { color: soft, thin: 0.4, pivot: feel, axis: X, swing: 0.26, act: 2.6 }, 9, 6);
    // The outer branches of the second and third head limbs do the swimming.
    for (let i = 0; i < 2; i++) { const hip: P3 = [s * 0.055, 0.0, 0.26 - i * 0.055], L = 0.27 - i * 0.03, o = { pivot: hip, axis: Y, swing: s * 0.5, act: s * -1.1, lag: i * 0.5 }; k.tube([hip, [s * 0.15, -0.045, hip[2] + 0.02], [s * (0.055 + L), -0.05, hip[2] - 0.03]], point(0.014, 0.3), { color: soft, thin: 0.4, ...o }, 8, 6); for (let b = 0; b < 5; b++) { const x = s * lerp(0.15, 0.05 + L, b / 4); k.tube([[x, -0.047, hip[2]], [x + s * 0.02, -0.06, hip[2] - 0.05], [x + s * 0.03, -0.08, hip[2] - 0.1]], point(0.0035, 0.4), { color: PALE, thin: 1, ...o }, 4, 3); } }
    for (let i = 0; i < 6; i++) { const z = i < 1 ? 0.14 : 0.07 - i * 0.062, hip: P3 = [s * 0.045, 0.0, z], L = 0.14 - i * 0.014, tail = i > 1, o = tail ? { ...fold } : { pivot: hip, axis: X, swing: 0.42, lag: 1 + i * 0.7 }; k.tube([hip, [s * 0.09, -0.035, z + 0.01], [s * 0.11, -0.03 - L * 0.55, z + 0.015]], point(0.0105, 0.3), { color: soft, thin: 0.35, ...o }, 6, 5); k.ball([s * 0.1, -0.03, z - 0.012], [0.02, 0.008, 0.016], { color: PALE, thin: 0.6, ...o }, 5, 6); }
  }); }); return k;
}

/** Hesslandona: two valves joined along the back, with a small spine at each end of the hinge, and paddles that keep the water moving between them. */
function hesslandona(k: Kit): Kit {
  const TOP = 0.34, soft: P3 = [0.66, 0.45, 0.28];
  both((s) => {
    k.half(s, TOP, 0.46, 0.64, 0.23, 0.08, { color: (u, v) => mix3(mix3([0.3, 0.17, 0.09], [0.58, 0.42, 0.25], u), [0.2, 0.1, 0.06], 0.4 * Math.pow(Math.abs(Math.sin(u * 15 + v * 3)), 8) + 0.5 * smooth(0.9, 0.97, u)), thin: 0.3, pivot: [0, TOP, 0], axis: Z, swing: s * 0.035, act: s * -0.12 }, -0.06);
    k.tube([[s * 0.035, 0.1, 0.36], [s * 0.08, 0.02, 0.5], [s * 0.11, -0.06, 0.58]], point(0.018, 0.3), { color: soft, thin: 0.5, pivot: [s * 0.035, 0.1, 0.36], axis: Y, swing: s * 0.25 }, 7, 6);
    for (let i = 0; i < 6; i++) { const z = 0.28 - i * 0.1, hip: P3 = [s * 0.04, 0.02, z], L = 0.3 - Math.abs(i - 1.5) * 0.035, o = { pivot: hip, axis: X, swing: 0.5, lag: i * 0.8 }; k.tube([hip, [s * 0.075, -0.12, z + 0.02], [s * 0.08, -0.08 - L, z + 0.04]], point(0.016, 0.3), { color: soft, thin: 0.4, ...o }, 6, 5); k.blade([[s * 0.055, -0.08, z + 0.02], [s * 0.055, -0.08, z - 0.02]], [[s * 0.15, -0.12 - L * 0.5, z - 0.03], [s * 0.13, -0.1 - L * 0.5, z - 0.1]], { color: PALE, thin: 0.9, ...o }, 0.01, 4, 3); }
  });
  for (const z of [1, -1]) k.tube([[0, TOP, z * 0.44], [0, TOP + 0.02, z * 0.5], [0, TOP + 0.05, z * 0.56]], point(0.016, 0.1), { color: [0.3, 0.17, 0.09] }, 4, 5); // where the hinge ends
  k.tube([[0, 0.12, 0.34], [0, 0.15, 0.05], [0, 0.1, -0.3]], (t) => 0.1 * Math.pow(Math.sin(Math.PI * clamp(0.1 + t * 0.82)), 0.6), { color: mix3(soft, GUT, 0.4), thin: 0.2 }, 9, 9); return k;
}

/** Skara: a shield like an upturned dinghy, stout front limbs with brushes, then eleven rings and a fork with spines. */
function skara(k: Kit): Kit {
  const front = 0.48, back = 0.1;
  dome(k, (a) => { const c = Math.cos(a); return [Math.sin(a) * 0.105 * (c > 0 ? 1 - 0.25 * c * c : 1), lerp(back, front, 0.5 + 0.5 * c)]; }, 0.095, 0.0, 0.28, { color: (u, v) => spots(mix3(AMBER, GLASS, u), u, v, 0.55), thin: (u) => 0.35 + 0.4 * u }, arch(0.08, 0.055, 0.2, 0.1));
  k.tube([[0, -0.012, 0.45], [0, 0.005, 0.28], [0, 0, 0.1]], (t) => 0.066 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.7)), 0.6), { color: mix3(PALE, GUT, 0.3), thin: 0.3 }, 9, 9, 0.9);
  rings(k, 0.12, -0.41, 11, (t) => lerp(0.05, 0.026, t), () => 0, { color: (t) => mix3(PALE, GLASS, t), thin: 0.4, lift: 0.025 }, 0.95); k.ball([0, -0.05, 0.36], [0.036, 0.024, 0.05], { color: AMBER, thin: 0.3 }, 6, 8);
  for (let i = 1; i < 11; i++) for (let b = 0; b < 5; b++) { const t = i / 11, w = lerp(0.05, 0.026, t), a = (b / 4 - 0.5) * 2.6, z = lerp(0.12, -0.41, t), p: P3 = [Math.sin(a) * w, Math.cos(a) * w * 0.95, z + 0.005]; k.tube([p, [p[0] * 1.12, p[1] * 1.12, z - 0.012], [p[0] * 1.2, p[1] * 1.2, z - 0.026]], point(0.003, 0.3), { color: PALE, thin: 0.8, lift: 0.025 }, 3, 3); }
  both((s) => {
    k.tube([[s * 0.03, -0.01, 0.44], [s * 0.08, 0.0, 0.54], [s * 0.1, -0.03, 0.62]], point(0.01, 0.3), { color: PALE, thin: 0.5, pivot: [s * 0.03, -0.01, 0.44], axis: Y, swing: s * 0.2 }, 6, 5);
    for (let i = 0; i < 2; i++) limb(k, s, 0.4 - i * 0.055, -0.02, 0.05, 0.21 - i * 0.03, i * 0.4, 0.65, 6, 0.014);
    for (let i = 0; i < 3; i++) limb(k, s, 0.29 - i * 0.07, -0.02, 0.04, 0.12, 1.5 + i * 0.6, 0.45, 3, 0.009);
    k.tube([[s * 0.014, 0, -0.4], [s * 0.026, -0.005, -0.47], [s * 0.045, -0.02, -0.56]], point(0.011, 0.3), { color: GLASS, thin: 0.5, lift: 0.025 }, 5, 5); for (let b = 0; b < 3; b++) k.tube([[s * (0.024 + b * 0.007), -0.006, -0.45 - b * 0.035], [s * (0.04 + b * 0.009), -0.01, -0.5 - b * 0.035], [s * (0.05 + b * 0.012), -0.012, -0.54 - b * 0.04]], point(0.0035, 0.3), { color: PALE, thin: 0.9, lift: 0.025 }, 3, 3);
  }); return k;
}

/** Oelandocaris: a shield with a short beak and side spines, paddle limbs that beat in a wave, a cone of a tail, and very long feelers with three branches. */
function oelandocaris(k: Kit): Kit {
  dome(k, (a) => { const c = Math.cos(a), spur = Math.pow(Math.max(0, -Math.cos(a * 2 + 0.6 * Math.sign(Math.sin(a)))), 6) * (c < 0 ? 0.06 : 0); return [Math.sin(a) * (0.2 + spur), 0.12 + c * 0.24 + (c > 0.93 ? (c - 0.93) * 0.8 : 0) - spur]; }, 0.11, 0.0, 0.12, { color: (u, v) => spots(mix3(AMBER, GLASS, u), u, v, 0.6), thin: (u) => 0.4 + 0.45 * u }, arch(0.1, 0.055, 0, -0.12), 12, 48);
  k.tube([[0, -0.01, 0.32], [0, 0.0, 0.12], [0, 0, -0.12]], (t) => 0.08 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.75)), 0.6), { color: mix3(PALE, GUT, 0.35), thin: 0.3 }, 9, 9, 0.8);
  rings(k, -0.08, -0.3, 5, (t) => lerp(0.075, 0.04, t), () => 0, { color: (t) => mix3(GLASS, PALE, t), thin: 0.4, lift: 0.01 }); k.tube([[0, 0, -0.29], [0, 0, -0.4], [0, 0.005, -0.52]], point(0.04, 0.08), { color: GLASS, thin: 0.4, lift: 0.01 }, 7, 8);
  both((s) => {
    const base: P3 = [s * 0.04, -0.02, 0.3], o = { pivot: base, axis: Y, swing: s * 0.16, act: s * 0.5 };
    k.tube([base, [s * 0.09, -0.02, 0.42], [s * 0.13, -0.03, 0.5]], point(0.014, 0.6), { color: PALE, thin: 0.4, ...o }, 6, 6); for (const [x, y, z] of [[0.36, 0.04, 0.72], [0.24, -0.06, 0.85], [0.1, -0.13, 0.74]]) k.tube([[s * 0.13, -0.03, 0.5], [s * lerp(0.13, x, 0.55), lerp(-0.03, y, 0.4), lerp(0.5, z, 0.55)], [s * x, y, z]], point(0.0085, 0.2), { color: PALE, thin: 0.6, ...o }, 9, 5);
    for (let i = 0; i < 6; i++) { const z = 0.2 - i * 0.075, hip: P3 = [s * 0.06, -0.02, z], L = 0.2 - i * 0.018, w = { pivot: hip, axis: X, swing: 0.6, lag: i * 0.65 }; k.blade([[s * 0.06, -0.02, z + 0.014], [s * 0.06, -0.02, z - 0.014]], [[s * (0.08 + L * 0.6), -L * 0.75, z + 0.012], [s * (0.05 + L * 0.6), -L * 0.85, z - 0.04]], { color: PALE, thin: 0.75, ...w }, 0.01, 5, 3); }
  }); return k;
}

/** Martinssonia: no eyes, a small head shield, ten rings in all, eight pairs of limbs and a pointed tail piece. */
function martinssonia(k: Kit): Kit {
  dome(k, (a) => [Math.sin(a) * 0.13 * (1 - 0.15 * Math.cos(a)), 0.3 + Math.cos(a) * 0.19], 0.075, 0.01, 0.3, { color: (u, v) => spots(mix3([0.36, 0.2, 0.1], GLASS, u), u, v, 0.5), thin: (u) => 0.2 + 0.4 * u }, arch(0.11, 0.045, 0.22, 0.11));
  k.tube([[0, -0.012, 0.44], [0, 0, 0.3], [0, 0, 0.1]], (t) => 0.075 * Math.pow(Math.sin(Math.PI * clamp(0.14 + t * 0.7)), 0.6), { color: mix3(PALE, GUT, 0.5), thin: 0.2 }, 9, 9, 0.75);
  rings(k, 0.16, -0.3, 8, (t) => lerp(0.085, 0.045, t), () => 0, { color: (t, v) => mix3(mix3([0.55, 0.37, 0.2], PALE, t), [0.28, 0.16, 0.09], v > 0.3 && v < 0.7 ? 0.4 : 0), thin: 0.25, side: 0.02 }, 0.7); k.tube([[0, 0, -0.29], [0, 0, -0.38], [0, 0.005, -0.5]], point(0.046, 0.12), { color: PALE, thin: 0.3, side: 0.02 }, 7, 8, 0.7);
  both((s) => { k.tube([[s * 0.03, -0.01, 0.45], [s * 0.09, -0.02, 0.56], [s * 0.12, -0.05, 0.65]], point(0.013, 0.3), { color: PALE, thin: 0.4, pivot: [s * 0.03, -0.01, 0.45], axis: Y, swing: s * 0.3 }, 7, 5); for (let i = 0; i < 7; i++) limb(k, s, 0.36 - i * 0.075, -0.02, 0.05, 0.15 - Math.max(0, i - 3) * 0.018, i * 0.75 + (s > 0 ? 0 : Math.PI), 0.42, 3, 0.0095); }); return k;
}

/** Cambropachycope clarksoni: a head drawn out into one enormous eye, five rings of which two carry big paddles, and a tail spine. */
function cambropachycope(k: Kit): Kit {
  const facets = (u: number, v: number) => Math.pow(Math.abs(Math.sin(u * 40) * Math.sin(v * 52)), 0.4);
  k.ball([0, 0.03, 0.4], [0.14, 0.125, 0.12], { color: (u, v) => mix3([0.03, 0.015, 0.025], [0.42, 0.15, 0.06], 0.55 * facets(u, v)) }, 30, 40);
  k.tube([[0, 0.03, 0.34], [0, 0.02, 0.22], [0, 0, 0.1]], (t) => lerp(0.1, 0.075, smooth(0, 0.6, t)), { color: (t) => mix3([0.35, 0.17, 0.09], PALE, t), thin: 0.3 }, 9, 12, 0.95);
  rings(k, 0.14, -0.26, 5, (t) => lerp(0.085, 0.045, t), (t) => -0.02 * Math.sin(t * Math.PI), { color: (t) => mix3(PALE, GLASS, t), thin: 0.35, lift: 0.012 }); k.tube([[0, 0, -0.25], [0, 0, -0.36], [0, 0.01, -0.5]], point(0.045, 0.1), { color: AMBER, thin: 0.3, lift: 0.012 }, 7, 8);
  both((s) => {
    for (let i = 0; i < 4; i++) limb(k, s, 0.22 - i * 0.045, -0.035, 0.05, 0.15 + (i === 1 ? 0.05 : 0), i * 0.5, 0.35, 2, 0.011);
    for (let i = 0; i < 2; i++) { const z = 0.05 - i * 0.09, hip: P3 = [s * 0.07, -0.01, z], L = 0.27 - i * 0.06, o = { pivot: hip, axis: Z, swing: s * 0.6, lag: i * 0.8 }; k.blade([[s * 0.07, -0.01, z + 0.018], [s * 0.07, -0.01, z - 0.018]], [[s * (0.07 + L), -0.05, z - 0.02], [s * (0.07 + L * 0.85), -0.05, z - 0.13]], { color: PALE, thin: 0.75, ...o }, 0.02, 7, 5); }
  }); return k;
}

/** The unknown hunter: only ever a long shape in the haze. It borrows the outline of an arrow worm, which is one suggestion among several. */
function shadow(k: Kit): Kit {
  const c: P3 = [0.17, 0.2, 0.17], wide = (t: number) => 0.034 * Math.pow(Math.sin(Math.PI * clamp(0.1 + t * 0.86)), 0.55);
  k.tube([[0, 0, 0.47], [0, 0, 0.15], [0, 0, -0.2], [0, 0, -0.46]], wide, { color: c, thin: 0.75, lift: 0.03 }, 40, 12); k.ball([0, 0, 0.465], [0.032, 0.026, 0.045], { color: c, thin: 0.4 }, 10, 12);
  both((s) => {
    k.blade([[s * 0.03, 0, 0.12], [s * 0.03, 0, -0.1]], [[s * 0.062, 0, 0.05], [s * 0.066, 0, -0.08]], { color: c, thin: 1, lift: 0.03 }, 0, 4, 10); k.blade([[s * 0.028, 0, -0.14], [s * 0.022, 0, -0.32]], [[s * 0.068, 0, -0.22], [s * 0.05, 0, -0.32]], { color: c, thin: 1, lift: 0.03 }, 0, 4, 8); k.blade([[s * 0.001, 0, -0.42], [s * 0.004, 0, -0.46]], [[s * 0.06, 0, -0.49], [s * 0.03, 0, -0.51]], { color: c, thin: 1, lift: 0.03 }, 0, 4, 4);
    for (let i = 0; i < 6; i++) k.tube([[s * 0.025, 0.012 - i * 0.004, 0.48], [s * (0.05 - i * 0.003), 0.014 - i * 0.007, 0.515], [s * (0.03 - i * 0.003), 0.01 - i * 0.006, 0.55]], point(0.0032, 0.3), { color: [0.3, 0.17, 0.08], pivot: [s * 0.025, 0, 0.48], axis: Y, swing: s * 0.06, act: s * 0.7 }, 6, 4);
  }); return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = {
  henningsmoenicaris: { build: henningsmoenicaris, habit: { wave: 4, roughness: 0.24, coat: 1, grain: 0.34 } }, agnostus: { build: agnostus, habit: { roughness: 0.36, coat: 0.7, grain: 0.5 } },
  ...Object.fromEntries(REHB.map((_, i) => [`rehbachiella${i}`, { build: (k: Kit) => rehbachiella(k, i), habit: { wave: 4, roughness: 0.22, coat: 1, grain: 0.34 } }])),
  hesslandona: { build: hesslandona, habit: { roughness: 0.28, coat: 0.9, grain: 0.45 } }, skara: { build: skara, habit: { wave: 4.5, roughness: 0.24, coat: 1, grain: 0.34 } }, oelandocaris: { build: oelandocaris, habit: { wave: 4, roughness: 0.24, coat: 1, grain: 0.34 } },
  martinssonia: { build: martinssonia, habit: { wave: 4.5, roughness: 0.3, coat: 0.85, grain: 0.4 } }, cambropachycope: { build: cambropachycope, habit: { wave: 4, roughness: 0.22, coat: 1, grain: 0.34 } }, shadow: { build: shadow, habit: { wave: 4.2, roughness: 0.2, coat: 0.8, clear: true } },
};
export const TINY = Object.keys(MAKE);
export const buildTiny = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const tinyFlock = (id: string, count: number, detail = 1, habit: Habit = {}): Flock => new Flock(count, buildTiny(id, detail), { ...MAKE[id].habit, ...habit });
/** Empty Agnostus shields for the sea floor, and a broken one for the microscope. */
export const emptyShield = (detail = 1): Kit => { const k = new Kit(detail); agnostusShield(k, 1); return k; };
export const brokenShield = (id: 'agnostus' | 'henningsmoenicaris'): Kit => {
  const k = new Kit(1); if (id === 'agnostus') agnostusShield(k, 1, {}, 0.56);
  else k.surface(16, 26, (u, v) => { const a = lerp(0.5, 3.1, v), r = lerp(0.3, 1 - 0.09 * Math.abs(Math.sin(v * 21)), u); return [Math.sin(a) * 0.3 * r, 0.25 * (1 - r ** 2.4), Math.cos(a) * 0.33 * r]; }, { color: GLASS }); return k;
};
