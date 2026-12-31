import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, Pose, Reach, Shape, type Build } from './rig.ts';

/**
 * The sea scorpions of the Bertie lagoon, and Diploaspis, a small cousin. One plan with different numbers makes them all: a head shield, a chain of
 * rings, a tail, four pairs of walking legs, a pair of paddles and, on some, long claws. What is known of each and what we chose is said beside its numbers.
 */
export const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const TAU = Math.PI * 2, EYE: P3 = [0.03, 0.026, 0.02];
export const taper = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
/** A smooth line through a few points, each a place and a value. */
export const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return p[0][1]; };
/** The same, for something that comes round again after 1. */
const beat = (p: [number, number][]) => { const f = line(...p, [1, p[0][1]]); return (t: number) => f(((t % 1) + 1) % 1); };
const ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));

interface LegPlan { /** Where it leaves the underside of the head: out from the middle, and forwards. */ hip: [number, number]; /** Where the foot stands. */ foot: [number, number]; long: number; thick: number; /** Length of its spines, as a share of a joint. */ spines: number; flat?: number }
interface OarPlan { hip: [number, number]; arm: [number, number]; blade: number; wide: number; tip: number }
interface ClawPlan { arm: [number, number]; hand: number; thick: number; /** The big tooth leans over instead of standing straight up. */ lean: boolean }
export interface Plan {
  /** The head shield: its length, its half width in front, at the widest place and behind, how high it is, and how square its front corners are. */
  head: { long: number; front: number; mid: number; back: number; tall: number; square: number };
  eye: { x: number; z: number; r: number; /** Long and narrow like a kidney, by this factor. */ long: number };
  /** Length, half width and pointed corners of each ring. The first `broad` of them are the wide front part. */
  rings: { long: number; wide: number; point: number }[]; broad: number; tall: number;
  tail: { long: number; wide: number; kind: 'spike' | 'lance' | 'blade' | 'ball'; keel?: boolean };
  legs: LegPlan[]; oar: OarPlan; claws?: ClawPlan;
  skin: { top: P3; side: P3; belly: P3; dark: P3; limb: P3; horn: P3 }; /** How strongly scales and knobs show. */ scales: number; knobs: number; /** Rings that have grown together into one plate, drawn on the first. */ fused?: number;
}
export type Scorpion = 'eurypterus' | 'acutiramus' | 'dolichopterus' | 'pterygotus' | 'buffalopterus' | 'diploaspis';

const rings = (long: number[], wide: number[], point: number[]) => long.map((l, i) => ({ long: l, wide: wide[i], point: point[i] ?? 0 }));
const scaled = (a: number[], total: number) => { const s = a.reduce((x, y) => x + y); return a.map((x) => (x / s) * total); };

/**
 * Eurypterus remipes. From fossils: the shield, crescent eyes, ring count with the widest at the fourth, two spines on each joint of legs two to four, the plain
 * and longer fifth leg, the oval paddles, small corners on the tail rings and the long spike. The young had a longer, narrower shield, eyes near its
 * edge, a longer front body, narrower paddles and a shorter, broader tail spike (en.wikipedia.org/wiki/Eurypterus). The colours are ours.
 */
const eurypterus = (y: number): Plan => {
  const tail = lerp(0.285, 0.2, y), head = lerp(0.165, 0.215, y), broad = lerp(0.31, 0.345, y), narrow = 1 - tail - head - broad;
  return {
    head: { long: head, front: lerp(0.079, 0.064, y), mid: lerp(0.104, 0.1, y), back: lerp(0.108, 0.103, y), tall: 0.034, square: lerp(3.4, 2.3, y) }, eye: { x: lerp(0.058, 0.074, y), z: lerp(0.56, 0.44, y), r: lerp(0.0165, 0.021, y), long: 1.75 },
    rings: rings([...scaled([0.7, 0.95, 1.05, 1.1, 1.08, 1.04, 1.08], broad), ...scaled([0.9, 0.92, 0.96, 1.04, 1.2], narrow)], [0.112, 0.121, 0.128, 0.13, 0.125, 0.112, 0.093, 0.067, 0.06, 0.053, 0.047, 0.042], [0, 0, 0, 0.02, 0.03, 0.04, 0.06, 0.1, 0.12, 0.14, 0.16, 0.24]), broad: 7, tall: 0.034,
    tail: { long: tail, wide: lerp(0.02, 0.026, y), kind: 'spike' },
    legs: [{ hip: [0.026, 0.62], foot: [0.088, 1.72], long: 0.105, thick: 0.0108, spines: 1.15 }, { hip: [0.036, 0.5], foot: [0.17, 1.38], long: 0.128, thick: 0.0118, spines: 1.2 }, { hip: [0.043, 0.38], foot: [0.222, 0.72], long: 0.15, thick: 0.0122, spines: 1.05 }, { hip: [0.048, 0.25], foot: [0.252, -0.28], long: 0.21, thick: 0.0118, spines: 0.16 }],
    oar: { hip: [0.05, 0.14], arm: [0.092, 0.07], blade: 0.15, wide: lerp(0.041, 0.031, y), tip: 0.6 },
    skin: { top: [0.17, 0.125, 0.06], side: [0.33, 0.22, 0.095], belly: [0.55, 0.43, 0.26], dark: [0.055, 0.035, 0.022], limb: [0.34, 0.21, 0.09], horn: [0.12, 0.06, 0.035] }, scales: 0.9, knobs: 0.2,
  };
};
/**
 * Acutiramus macrophthalmus. From fossils: a slender body almost five times as long as wide, thin legs without spines, long claws of three joints that reach far beyond the
 * head, a big saw-edged tooth that leans, and a flat tail with a row of knobs. Its tail was narrower than that of its sister species; how narrow, sources do not agree. Seen
 * from the claws of its kin, the rest of the claw and the colours are ours.
 */
const acutiramus = (y: number): Plan => ({
  head: { long: lerp(0.142, 0.16, y), front: 0.064, mid: 0.082, back: 0.085, tall: 0.03, square: 4.2 }, eye: { x: 0.0625, z: 0.8, r: lerp(0.0165, 0.021, y), long: 1.45 },
  rings: rings([...scaled([0.62, 0.9, 1, 1.06, 1.08, 1.08, 1.05], lerp(0.385, 0.37, y)), ...scaled([0.9, 0.95, 1, 1.05, 1.1], 0.283)], [0.09, 0.097, 0.101, 0.102, 0.1, 0.094, 0.086, 0.075, 0.066, 0.057, 0.049, 0.042], [0, 0, 0, 0, 0, 0, 0.02, 0.03, 0.03, 0.03, 0.03, 0.05]), broad: 7, tall: 0.03,
  tail: { long: 0.19, wide: lerp(0.043, 0.038, y), kind: 'blade', keel: true },
  legs: [{ hip: [0.03, 0.6], foot: [0.108, 1.36], long: 0.085, thick: 0.0066, spines: 0 }, { hip: [0.034, 0.5], foot: [0.155, 0.98], long: 0.1, thick: 0.007, spines: 0 }, { hip: [0.038, 0.39], foot: [0.18, 0.4], long: 0.112, thick: 0.0072, spines: 0 }, { hip: [0.04, 0.28], foot: [0.186, -0.35], long: 0.125, thick: 0.0072, spines: 0 }],
  oar: { hip: [0.042, 0.16], arm: [0.085, 0.062], blade: 0.135, wide: 0.029, tip: 0.66 }, claws: { arm: [0.125, 0.05], hand: 0.155, thick: 0.0165, lean: true },
  skin: { top: [0.2, 0.17, 0.14], side: [0.36, 0.29, 0.21], belly: [0.62, 0.53, 0.41], dark: [0.07, 0.055, 0.05], limb: [0.33, 0.25, 0.17], horn: [0.3, 0.12, 0.07] }, scales: 0.95, knobs: 0,
});
/** Pterygotus cobbi. Only the moving finger of a claw has been found (en.wikipedia.org/wiki/Pterygotus); all the rest follows its kin: teeth that stand upright, and a broad tail with a keel that ends in a short spike. */
const pterygotus = (y: number): Plan => { const a = acutiramus(y); return { ...a, eye: { ...a.eye, r: a.eye.r * 1.12 }, tail: { long: 0.17, wide: 0.066, kind: 'blade', keel: true }, claws: { arm: [0.11, 0.048], hand: 0.13, thick: 0.0175, lean: false }, skin: { top: [0.2, 0.24, 0.2], side: [0.42, 0.42, 0.31], belly: [0.7, 0.65, 0.52], dark: [0.06, 0.075, 0.065], limb: [0.38, 0.35, 0.24], horn: [0.5, 0.2, 0.09] }, scales: 0.8 }; };
/** Dolichopterus. From fossils of the genus: a nearly square, smooth shield, eyes far forwards, three pairs of stout legs with strong spines, extra lobes on the fourth, saw-edged paddles with a large last joint, and a tail like the head of a lance (en.wikipedia.org/wiki/Dolichopterus). */
const dolichopterus = (y: number): Plan => ({
  head: { long: lerp(0.17, 0.2, y), front: 0.089, mid: 0.101, back: 0.1, tall: 0.033, square: 6 }, eye: { x: 0.066, z: 0.72, r: lerp(0.0165, 0.02, y), long: 1.9 },
  rings: rings([...scaled([0.7, 0.95, 1.02, 1.05, 1.05, 1.02, 1.02], 0.29), ...scaled([0.92, 0.95, 1, 1.06, 1.16], 0.24)], [0.106, 0.116, 0.121, 0.121, 0.116, 0.106, 0.093, 0.07, 0.061, 0.053, 0.046, 0.04], [0, 0.03, 0.06, 0.09, 0.11, 0.13, 0.15, 0.18, 0.2, 0.22, 0.24, 0.3]), broad: 7, tall: 0.033, tail: { long: lerp(0.3, 0.27, y), wide: 0.024, kind: 'lance' },
  legs: [{ hip: [0.028, 0.62], foot: [0.1, 1.76], long: 0.12, thick: 0.0148, spines: 1.75 }, { hip: [0.036, 0.5], foot: [0.19, 1.4], long: 0.145, thick: 0.0158, spines: 1.8 }, { hip: [0.044, 0.38], foot: [0.245, 0.74], long: 0.165, thick: 0.0158, spines: 1.5 }, { hip: [0.048, 0.25], foot: [0.25, -0.3], long: 0.215, thick: 0.013, spines: 0.12, flat: 0.55 }],
  oar: { hip: [0.05, 0.14], arm: [0.09, 0.07], blade: 0.17, wide: 0.036, tip: 0.8 }, skin: { top: [0.34, 0.17, 0.1], side: [0.54, 0.31, 0.17], belly: [0.76, 0.58, 0.4], dark: [0.12, 0.05, 0.035], limb: [0.47, 0.23, 0.12], horn: [0.1, 0.045, 0.035] }, scales: 0.25, knobs: 0.1,
});
/** Buffalopterus. Its round, ball-like tail and its size, about 30 cm in a later study, come from fossils (en.wikipedia.org/wiki/Buffalopterus); the knobs follow its name, pustulosus. The broad body and the legs follow its close relative Strobilopterus. */
const buffalopterus = (y: number): Plan => ({
  head: { long: lerp(0.225, 0.25, y), front: 0.1, mid: 0.158, back: 0.163, tall: 0.05, square: 2.1 }, eye: { x: 0.082, z: 0.56, r: 0.017, long: 1.6 },
  rings: rings([...scaled([0.62, 0.95, 1.02, 1.04, 1.02, 1, 1], 0.385), ...scaled([0.95, 0.96, 1, 1.02, 1.06], 0.265)], [0.167, 0.176, 0.18, 0.177, 0.167, 0.15, 0.129, 0.099, 0.084, 0.071, 0.06, 0.051], [0, 0.03, 0.05, 0.06, 0.07, 0.08, 0.1, 0.1, 0.1, 0.1, 0.1, 0.12]), broad: 7, tall: 0.05, tail: { long: 0.125, wide: 0.043, kind: 'ball' },
  legs: [{ hip: [0.04, 0.6], foot: [0.12, 1.42], long: 0.1, thick: 0.0145, spines: 1 }, { hip: [0.055, 0.48], foot: [0.225, 1.18], long: 0.118, thick: 0.0155, spines: 1 }, { hip: [0.065, 0.35], foot: [0.285, 0.55], long: 0.135, thick: 0.016, spines: 0.9 }, { hip: [0.07, 0.22], foot: [0.3, -0.12], long: 0.17, thick: 0.0155, spines: 0.4 }],
  oar: { hip: [0.075, 0.1], arm: [0.112, 0.06], blade: 0.12, wide: 0.027, tip: 0.6 }, skin: { top: [0.3, 0.29, 0.22], side: [0.45, 0.42, 0.31], belly: [0.66, 0.6, 0.46], dark: [0.1, 0.095, 0.075], limb: [0.42, 0.36, 0.25], horn: [0.15, 0.12, 0.09] }, scales: 0.1, knobs: 1,
});
/** Diploaspis, under 3 cm. From fossils of its family: rings grown together into one curved plate with drawn-out corners, a tapering tail of nine rings, slim paddles and a short tail spine. Its eyes are a guess. */
const diploaspis = (y: number): Plan => ({
  head: { long: lerp(0.24, 0.27, y), front: 0.09, mid: 0.142, back: 0.146, tall: 0.052, square: 2 }, eye: { x: 0.066, z: 0.58, r: 0.0175, long: 1.3 },
  rings: rings([0.265, ...scaled([0.95, 0.95, 0.97, 1, 1, 1, 1, 1, 1], lerp(0.4, 0.37, y))], [0.146, 0.094, 0.086, 0.078, 0.07, 0.063, 0.056, 0.05, 0.044, 0.039], [0.2, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03]), broad: 1, tall: 0.052, fused: 3, tail: { long: lerp(0.095, 0.1, y), wide: 0.02, kind: 'spike' },
  legs: [{ hip: [0.04, 0.6], foot: [0.13, 1.3], long: 0.1, thick: 0.012, spines: 0.4 }, { hip: [0.05, 0.48], foot: [0.21, 1.02], long: 0.12, thick: 0.0125, spines: 0.4 }, { hip: [0.055, 0.36], foot: [0.26, 0.55], long: 0.135, thick: 0.013, spines: 0.3 }, { hip: [0.06, 0.24], foot: [0.28, -0.05], long: 0.16, thick: 0.013, spines: 0 }],
  oar: { hip: [0.066, 0.12], arm: [0.108, 0.07], blade: 0.125, wide: 0.02, tip: 0.7 }, skin: { top: [0.42, 0.25, 0.17], side: [0.6, 0.41, 0.28], belly: [0.8, 0.65, 0.5], dark: [0.15, 0.075, 0.055], limb: [0.58, 0.38, 0.26], horn: [0.28, 0.14, 0.09] }, scales: 0.15, knobs: 0.45,
});
export const PLANS: Record<Scorpion, (youth: number) => Plan> = { eurypterus, acutiramus, dolichopterus, pterygotus, buffalopterus, diploaspis };

/** The five free joints of a leg, as shares of its length, and how much of the bend each takes. */
const JOINTS = [0.27, 0.23, 0.2, 0.17, 0.13], SHARE = [0, 1.35, 1.15, 0.85, 0.65];
/** Where the bones of a sea scorpion are in the list. */
export interface Places { head: number; rings: number[]; tail: number; jaws: number[]; legs: { side: 1 | -1; pair: number; base: number; first: number }[]; oars: { side: 1 | -1; first: number }[]; claws: { side: 1 | -1; first: number }[] }

/** Half the width of the head shield, from its back edge (0) to its front (1). */
const brim = (h: Plan['head'], t: number) => lerp(lerp(h.back, h.mid, smooth(0, 0.45, t)), h.front, smooth(0.35, 1, t)) * Math.pow(Math.max(0, 1 - Math.pow(clamp((t - 0.5) / 0.5), h.square)), 0.5);

/** Half the width of the whole body, by how far it is in front of the back of the head. */
function width(p: Plan, z: number): number { if (z >= 0) return z > p.head.long ? 0 : brim(p.head, z / p.head.long); let at = 0; for (const [i, r] of p.rings.entries()) { if (-z < at + r.long) return lerp(r.wide, p.rings[i + 1]?.wide ?? r.wide, (-z - at) / r.long) * (1 + r.point * 0.5); at += r.long; } return 0; }
/** The heading of a leg at rest, out from straight ahead. */
const heading = (p: Plan, l: LegPlan) => Math.atan2(l.foot[0] - l.hip[0], (l.foot[1] - l.hip[1]) * p.head.long);
/** The first joint is hidden under the shield. It is just long enough to be clear of the edge wherever the leg turns, so that no knee can rise through the shell. */
const TURNS = 0.42;
export function base(p: Plan, l: LegPlan): number { let far = 0; for (let i = -4; i <= 4; i++) { const a = heading(p, l) + (i / 4) * TURNS; for (let d = 0.004; d < 0.3; d += 0.002) { const x = l.hip[0] + Math.sin(a) * d, z = l.hip[1] * p.head.long + Math.cos(a) * d; if (x > width(p, z)) { far = Math.max(far, d); break; } } } return far + l.thick * 0.9; }

/** One joint of a limb, along z, a little swollen where it meets the next. */
export const limbJoint = (k: BoneKit, S: Plan['skin'], L: number, r0: number, r1: number, flat: number, tint: number) => k.surface(k.fine(9, 5), k.fine(10, 6), (u, v) => { const t = lerp(-0.05, 1.03, u), a = v * TAU, r = lerp(r0, r1, clamp(t)) * (1 + 0.16 * smooth(0.72, 0.95, t)) * Math.sqrt(Math.max(0.02, 1 - ((u - 0.5) * 2) ** 12)); return [Math.sin(a) * r, Math.cos(a) * r * flat, t * L]; }, { color: (u, v) => mix3(mix3(S.limb, S.belly, 0.4 * smooth(0.2, -0.9, Math.cos(v * TAU)) + tint), S.dark, 0.6 * smooth(0.86, 1, u) + 0.35 * smooth(0.14, 0, u)), thin: 0.12 });

/** `kind` is one of ours, or the numbers of a sea scorpion from somewhere else, by its youth. */
export type Species = Scorpion | ((youth: number) => Plan);
const numbers = (kind: Species) => (typeof kind === 'function' ? kind : PLANS[kind]);
export function scorpion(kind: Species): { build: Build; places: Places } {
  const places: Places = { head: 0, rings: [], tail: 0, jaws: [], legs: [], oars: [], claws: [] };
  const build = (k: BoneKit, b: Bones, youth: number): void => {
    const p = numbers(kind)(youth), h = p.head, S = p.skin, start = 0.5 - h.long; places.rings = []; places.jaws = []; places.legs = []; places.oars = []; places.claws = [];
    const root = b.add(-1, [0, 0, 0]), scale = (a: number, z: number, row: number) => { const n = Math.floor(z * row), f = z * row - n, q = ((a * row + (n % 2) * 0.5) % 1 + 1) % 1; return ridge(f - 0.35 - 0.5 * (q - 0.5) ** 2 * 4, 0.16) * smooth(0.5, 0.3, Math.abs(q - 0.5)); };
    const knob = (a: number, z: number, row: number) => Math.max(0, Math.sin(a * row * TAU + Math.floor(z * row * 1.6) * 2.4) * Math.sin(z * row * 1.6 * Math.PI)) ** 2;
    /** Colour of the back: darker along the middle, paler at the edges. */
    const coat = (across: number, up: number): P3 => mix3(mix3(S.belly, mix3(S.side, S.belly, 0.3 * smooth(0.8, 1, across)), smooth(-0.35, 0.05, up)), S.top, smooth(0.1, 0.6, up) * (1 - 0.45 * smooth(0.5, 0.95, across)));

    // The head shield: a shallow dish, with a turned-down rim, two eyes on low swellings and a small mound with the simple eyes.
    const head = (places.head = k.bone = b.add(root, [0, 0, start])), nu = k.fine(34, 12), nv = k.fine(56, 18), ex = p.eye.x, ez = p.eye.z * h.long, er = p.eye.r;
    const dish = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(clamp((t - 0.35) / 0.66), 2.6)), 0.55);
    k.surface(nu, nv, (u, v) => {
      const t = clamp(lerp(-0.05, 1, 1 - (1 - u) ** 1.35), -0.05, 0.9999), a = v * TAU, s = Math.sin(a), c = Math.cos(a), w = Math.max(0.0008, brim(h, t)), x = s * w, z = t * h.long, y = c > 0 ? Math.pow(c, 0.85) * h.tall * (0.25 + 0.75 * dish(t)) * Math.min(1, w / (h.front * 0.5)) : c * h.tall * 0.5 * dish(t);
      const swell = c > 0 ? er * 0.5 * ridge(Math.hypot((Math.abs(x) - ex) / (er * 1.3), (z - ez) / (er * p.eye.long * 1.25)), 1) + h.tall * 0.12 * ridge(Math.hypot(x, z - h.long * 0.45) / (h.tall * 0.28), 1) : 0;
      return [x, y + swell, z];
    }, { color: (u, v) => {
      const t = clamp(lerp(-0.05, 1, 1 - (1 - u) ** 1.35)), a = v * TAU, c = Math.cos(a), q = Math.abs(Math.sin(a)), x = Math.sin(a) * brim(h, t), rim = smooth(0.9, 0.98, Math.max(q, t)); if (c < 0) return mix3(S.belly, S.limb, 0.35 * rim + 0.25 * Math.abs(Math.sin(t * 16 + q * 3)));
      let o = coat(q, c); o = mix3(o, S.dark, 0.28 * smooth(0.02, 0, Math.abs(q - 0.9)) + 0.22 * ridge(Math.abs(x) - ex + 0.02, 0.012) * smooth(0.95, 0.5, t)); o = mix3(o, S.dark, 0.75 * p.scales * scale(x * 9, t, 11) * smooth(0.5, 0.1, t)); o = mix3(o, S.belly, 0.7 * p.knobs * knob(x * 4, t, 5)); if (kind === 'eurypterus') for (const m of [0.018, 0.055]) o = mix3(o, S.dark, 0.95 * ridge(Math.hypot(Math.abs(x) - m, (t - 0.07) * h.long) / 0.0085, 1)); // the four raised scales along the back edge
      return mix3(o, mix3(S.side, S.belly, 0.55), 0.6 * rim * (1 - smooth(0.03, 0, t))); }, thin: (u, v) => (Math.cos(v * TAU) < 0 ? 0.2 : 0.04) });
    both((s) => {
      const ey = (x: number) => h.tall * (0.25 + 0.75 * dish(p.eye.z)) * Math.pow(Math.max(0, 1 - (x / brim(h, p.eye.z)) ** 2), 0.42);
      k.surface(k.fine(9), k.fine(16, 8), (u, v) => { const a = u * Math.PI, q = v * TAU, x = Math.sin(a) * Math.cos(q), y = Math.sin(a) * Math.sin(q), z = Math.cos(a); return [s * (ex + x * er * 0.62 - 0.5 * er * z * z), ey(ex) + er * 0.22 + y * er * 0.62, ez + z * er * p.eye.long]; }, { color: (u, v) => mix3(EYE, [0.17, 0.1, 0.05], 0.45 * Math.abs(Math.sin(u * 34) * Math.sin(v * 40))) });
      k.ball([s * 0.006, h.tall * 1.09, h.long * 0.45], [0.0032, 0.003, 0.0036], { color: EYE }, 4, 6);
      // The bases of the legs, side by side like petals round the mouth, each with a toothed inner edge.
      for (let i = 0; i < 5; i++) { const l = p.legs[i] ?? { hip: p.oar.hip, foot: [0.2, -0.5] as [number, number], thick: 0.018 }, x = l.hip[0], z = l.hip[1] * h.long, big = i === 4 ? 1.7 : 1; k.ball([s * x * 0.72, -h.tall * 0.52, z], [x * 0.62, h.tall * 0.2, 0.0125 * big], { color: mix3(S.belly, S.limb, 0.55), thin: 0.1 }, 6, 9); }
    });
    k.ball([0, -h.tall * 0.6, h.long * 0.12], [0.017, 0.007, 0.03], { color: mix3(S.belly, S.side, 0.4), thin: 0.1 }, 7, 10); // the plate behind the mouth
    // The small first pair, two pincers that tear food up. The clawed ones have huge ones instead: see below.
    if (!p.claws) both((s) => { places.jaws.push(k.bone = b.add(head, [s * 0.011, -h.tall * 0.42, h.long * 0.8])); const L = 0.034; k.tube([[0, 0, 0], [s * 0.002, 0.001, L * 0.5], [0, 0, L * 0.62]], (t) => 0.006 * (1 + 0.25 * Math.sin(t * 3)), { color: S.limb }, 5, 6); both((q) => k.tube([[q * 0.002, 0, L * 0.55], [q * 0.0052, 0, L * 0.8], [q * 0.0008, -0.001, L * 1.12]], taper(0.0032, 0.2), { color: S.horn }, 5, 5)); });

    // The rings of the body, each tucked under the one in front.
    let from = root, z = start; p.rings.forEach((r, i) => {
      const bone = (k.bone = b.add(from, i ? [0, 0, -p.rings[i - 1].long] : [0, 0, z])); places.rings.push(bone); from = bone; const next = p.rings[i + 1]?.wide ?? r.wide * 0.86, broad = i < p.broad, fused = i === 0 ? p.fused ?? 0 : 0, tall = (broad ? p.tall : Math.min(p.tall, r.wide * 0.56)), low = tall * (broad ? 0.62 : 0.85), last = i === p.rings.length - 1;
      k.surface(k.fine(fused ? 34 : 11, fused ? 12 : 6), k.fine(broad ? 54 : 40, 16), (u, v) => {
        const t = lerp(-0.16, 1.07, u), a = v * TAU, s = Math.sin(a), c = Math.cos(a), tuck = 0.93 + 0.07 * smooth(-0.1, 0.22, t), lip = u > 0.985 ? 0.93 : 1, w = lerp(r.wide, next, Math.max(0, t) * (broad ? 0.6 : 0.5)) * tuck * lip, arch = broad ? Math.sign(c) * Math.pow(Math.abs(c), 1.12) : c;
        const corner = r.point * Math.pow(Math.abs(s), 9) * smooth(0.35, 1, t), step = fused ? 0.0045 * ((t * fused) % 1) : 0; return [s * w * (1 + corner), arch * (c > 0 ? tall * tuck + tall * 0.1 * t + step : low * (0.95 + 0.05 * tuck)) * (0.86 + 0.14 * Math.min(1, w / r.wide)), -t * r.long - corner * r.long * 0.7];
      }, { color: (u, v) => {
        const t = lerp(-0.16, 1.07, u), a = v * TAU, c = Math.cos(a), q = Math.abs(Math.sin(a)), f = fused ? (Math.max(0, t) * fused) % 1 : t; if (c < -0.02) return mix3(mix3(S.belly, S.side, 0.35 * smooth(0.6, 1, q)), S.limb, 0.55 * smooth(0.82, 0.97, f) + (broad ? 0.3 * ridge(q, 0.05) : 0));
        let o = coat(q, c); o = mix3(o, S.dark, 0.5 * smooth(0.32, 0, f)); o = mix3(o, S.dark, p.scales * 0.8 * scale(Math.sin(a) * r.wide * 9 + i * 0.3, f * r.long, 95) * smooth(0, 0.3, f) * smooth(1, 0.75, f)); o = mix3(o, S.belly, 0.75 * p.knobs * knob(Math.sin(a) * r.wide * 4, f * r.long * 4, 5)); o = mix3(o, S.dark, 0.32 * ridge(Math.sin(a), 0.05));
        return mix3(mix3(o, mix3(S.side, S.belly, 0.45), 0.72 * smooth(0.8, 0.92, f)), S.dark, 0.55 * smooth(0.965, 0.995, f)); }, thin: (_, v) => (Math.cos(v * TAU) < 0 ? 0.22 : 0.05) });
      // The last ring is shut behind, with the root of the tail in the middle, so that nobody looks into an empty tube.
      if (last) k.surface(3, k.fine(40, 16), (u, v) => { const a = v * TAU, w = lerp(next * 0.965 + (r.wide - next) * 0.46, p.tail.wide * 0.5, u), y = lerp(1, 0.5, u) * tall * (Math.cos(a) > 0 ? 1.06 : 0.85); return [Math.sin(a) * w, Math.cos(a) * y, -r.long * (1.05 + 0.07 * Math.sin(u * 1.57))]; }, { color: (u, v) => mix3(Math.cos(v * TAU) < -0.02 ? mix3(S.belly, S.side, 0.4) : mix3(S.top, S.side, 0.5), S.dark, 0.25 * u), thin: 0.1 });
      z -= r.long; if (last) places.tail = b.add(bone, [0, 0, -r.long]);
    });
    // The tail.
    k.bone = places.tail; const T = p.tail, end = p.rings.at(-1)!.wide, tw = T.kind === 'spike' ? (t: number) => lerp(lerp(end * 0.62, T.wide * 0.62, smooth(0, 0.22, t)), 0.0012, Math.pow(t, 1.25)) : T.kind === 'lance' ? line([0, end * 0.6], [0.14, T.wide * 0.72], [0.5, T.wide], [1, 0.001]) : T.kind === 'ball' ? (t: number) => T.wide * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(0.12 + 0.88 * t))), 0.6) + 0.0005 : line([0, end * 0.62], [0.6, T.wide], [0.86, T.wide * 0.86], [1, 0.0015]);
    const th = (t: number) => (T.kind === 'ball' ? tw(t) * 0.86 : T.kind === 'blade' ? 0.0065 * (1 - t * 0.6) + end * 0.4 * ridge(t, 0.16) : tw(t) * (T.kind === 'lance' ? 0.42 : 0.62) + 0.0006);
    k.surface(k.fine(44, 14), k.fine(24, 12), (u, v) => { const t = lerp(-0.03, 1, u), q = Math.max(0, t), a = v * TAU, s = Math.sin(a), c = Math.cos(a), saw = T.kind === 'spike' || T.kind === 'lance' ? 1 + 0.07 * Math.pow(Math.abs(s), 10) * Math.abs(Math.sin(q * 60)) : 1, keel = T.keel && c > 0 ? 0.0075 * ridge(s, 0.16) * smooth(0, 0.15, q) * (1 - 0.8 * q) * (0.75 + 0.25 * Math.sin(q * 75)) : 0; return [s * tw(q) * saw, (T.kind === 'ball' ? c : Math.sign(c) * Math.pow(Math.abs(c), 0.8)) * th(q) + keel, -t * T.long]; },
      { color: (u, v) => { const a = v * TAU, c = Math.cos(a), q = Math.abs(Math.sin(a)); let o = coat(q, c); o = mix3(o, S.horn, T.kind === 'spike' ? 0.75 * smooth(0.25, 1, u) : 0.35 * u); if (c > 0) o = mix3(o, S.dark, 0.45 * ridge(Math.sin(a), 0.12) + 0.5 * p.scales * scale(Math.sin(a) * tw(u) * 9, u * T.long, 95) + 0.3 * smooth(0.9, 1, q)); return mix3(o, S.belly, 0.75 * p.knobs * knob(Math.sin(a) * 0.3, u, 5)); }, thin: (u) => (T.kind === 'blade' ? 0.12 + 0.25 * u : 0.05) });
    if (T.kind === 'blade') k.tube([[0, 0.003, -T.long * 0.93], [0, 0.003, -T.long * 1.06]], taper(0.004, 0.1), { color: S.horn }, 4, 5);

    const joint = (L: number, r0: number, r1: number, flat: number, tint: number) => limbJoint(k, S, L, r0, r1, flat, tint);
    both((s) => p.legs.forEach((l, pair) => {
      const hidden = base(p, l), under = (k.bone = b.add(head, [s * l.hip[0], -h.tall * 0.42, l.hip[1] * h.long])); joint(hidden, l.thick * 0.95, l.thick * 1.02, 0.8, 0); let on = under, was = hidden; const first = under + 1;
      JOINTS.forEach((share, j) => {
        const L = l.long * share, r = l.thick * lerp(1, 0.42, j / 5), r1 = l.thick * lerp(1, 0.42, (j + 1) / 5); on = k.bone = b.add(on, [0, 0, was]); was = L; if (l.flat && j > 1) k.surface(k.fine(8), k.fine(6), (u, v) => [s * (0.3 + (v - 0.5) * 2.1) * l.thick * l.flat! * 1.5 * Math.sin(Math.PI * clamp(0.1 + 0.8 * u)), -r * 0.2, u * L * 1.05], { color: mix3(S.limb, S.side, 0.5), thin: 0.35 });
        joint(L, r, r1, 0.85, 0.12 * (j / 5));
        if (l.spines && j < 4) both((q) => { const long = L * l.spines * (1 - 0.1 * j) * (q === s ? 1 : 0.72), z0 = L * 0.86; k.tube([[q * r * 0.5, -r * 0.45, z0], [q * (r * 0.9 + long * 0.22), -r * 0.5 - long * 0.42, z0 + long * 0.16], [q * (r + long * 0.3), -r * 0.5 - long * 0.74, z0 + long * 0.52]], taper(Math.min(0.0042, r * 0.36), 0.1), { color: (t) => mix3(S.limb, S.horn, smooth(0, 0.5, t)) }, 6, 5); });
        if (j === 4) k.tube([[0, 0, L * 0.92], [0, -r1 * 0.2, L * 1.12], [0, -r1 * 1.4, L * 1.3]], taper(r1 * 0.8, 0.1), { color: S.horn }, 5, 5);
      }); places.legs.push({ side: s, pair, base: under, first });
    }));
    // The paddles: two joints of an arm, and a blade of two flat plates that can be turned on edge.
    both((s) => {
      const o = p.oar, first = (k.bone = b.add(head, [s * o.hip[0], -h.tall * 0.4, o.hip[1] * h.long])), r = 0.0135 * Math.min(1.1, o.wide / 0.036 + 0.1); joint(o.arm[0], r * 1.05, r, 0.7, 0); k.bone = b.add(first, [0, 0, o.arm[0]]); joint(o.arm[1], r, r * 0.95, 0.65, 0.1); k.bone = b.add(first + 1, [0, 0, o.arm[1]]);
      const outline = (t: number) => o.wide * (t < 0.44 ? lerp(0.42, 0.86, smooth(0, 0.44, t)) : lerp(0.8, 1, Math.sin(clamp((t - 0.44) / 0.42) * Math.PI * 0.5)) * Math.pow(Math.max(0, 1 - clamp((t - o.tip) / (1.0001 - o.tip)) ** 2.4), 0.5));
      k.surface(k.fine(34, 12), k.fine(24, 10), (u, v) => { const t = lerp(-0.02, 1, u), a = v * TAU, x = Math.sin(a), w = outline(Math.max(0, t)) + 0.0004, edge = 1 + 0.035 * Math.pow(Math.abs(x), 8) * Math.sin(t * 95); return [x * w * edge - s * 0.004 * Math.sin(t * 3), Math.cos(a) * 0.0062 * (1 - 0.6 * t) * (1 + 0.7 * ridge(t, 0.1)), t * o.blade]; }, { color: (u, v) => { const x = Math.sin(v * TAU), q = Math.abs(x); return mix3(mix3(mix3(S.limb, S.side, 0.3 + 0.3 * u), S.dark, 0.75 * ridge(u - 0.44 - 0.05 * x * s, 0.018) + 0.3 * ridge(x, 0.1) * (1 - u) + 0.22 * Math.abs(Math.sin(u * 24 + x * 2)) * u), S.belly, 0.45 * smooth(0.86, 1, q)); }, thin: (u, v) => 0.18 + 0.3 * u * Math.abs(Math.sin(v * TAU)) });
      k.surface(k.fine(6), k.fine(5), (u, v) => [-s * (outline(0.4) * 0.8 + u * o.wide * 0.42 * (1 - Math.abs(v - 0.5) * 1.7)), 0.0015, o.blade * (0.34 + 0.2 * v + 0.05 * u)], { color: mix3(S.limb, S.side, 0.4), thin: 0.3 }); places.oars.push({ side: s, first }); // the small three-cornered lobe behind
    });
    // The long claws: an arm, a wrist, and a hand whose outer finger is fixed and whose inner one moves.
    const C = p.claws; if (C) both((s) => {
      const first = (k.bone = b.add(head, [s * 0.021, -h.tall * 0.3, h.long * 0.62])), r = C.thick; joint(C.arm[0], r * 0.72, r * 0.95, 0.78, 0); k.bone = b.add(first, [0, 0, C.arm[0]]); joint(C.arm[1], r * 0.95, r * 1.08, 0.78, 0.05); k.bone = b.add(first + 1, [0, 0, C.arm[1]]);
      const H = C.hand, palm = H * 0.36; k.surface(k.fine(14, 7), k.fine(16, 9), (u, v) => { const t = lerp(-0.04, 1, u), a = v * TAU, w = r * lerp(1.05, 1.42, smooth(0, 0.6, t)) * Math.sqrt(Math.max(0.03, 1 - ((u - 0.5) * 2) ** 10)); return [Math.sin(a) * w, Math.cos(a) * w * 0.62, t * palm]; }, { color: (u, v) => mix3(mix3(S.side, S.belly, 0.35 * smooth(0.2, -0.9, Math.cos(v * TAU))), S.dark, 0.35 * scale(Math.sin(v * TAU) * 0.18, u * 0.05, 95) + 0.4 * smooth(0.12, 0, u)), thin: 0.06 });
      const finger = (q: number, long: number, x0: number) => { // `q` is the side its teeth are on
        const at = (t: number): P3 => [x0 - q * r * 0.42 * Math.sin(t * 2.6) + q * r * 0.75 * t * t, 0, t * long], fr = (t: number) => r * lerp(0.62, 0.16, t); k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), fr, { color: (t) => mix3(mix3(S.side, S.horn, 0.35 + 0.5 * t), S.horn, smooth(0.7, 1, t)), thin: 0.05 }, 20, 9, 0.75);
        k.tube([at(0.97), [at(1)[0] + q * r * 0.3, 0, long * 1.03], [at(1)[0] + q * r * 0.85, 0, long * 1.02]], taper(r * 0.17, 0.1), { color: S.horn }, 6, 5); // the hooked tip
        const teeth: [number, number][] = [[0.16, 0.3], [0.27, 0.5], [0.37, 0.34], [0.56, C.lean ? 1.55 : 1.2], [0.7, 0.42], [0.8, 0.62], [0.9, 0.3]]; for (const [t, big] of teeth) { const g = at(t), tall = r * big * (q > 0 ? 1 : 0.86), lean = big > 1 && C.lean ? 0.75 : 0.08, foot = g[0] + q * fr(t) * 0.5; k.tube([[foot, 0, g[2]], [foot + q * tall * 0.55, 0, g[2] + tall * lean * 0.45], [foot + q * tall, 0, g[2] + tall * lean]], taper(r * (big > 1 ? 0.24 : 0.14), 0.12), { color: (u) => mix3(S.horn, [0.75, 0.6, 0.42], u * 0.5) }, 6, 6, 0.6); } };
      finger(-s, H - palm, s * r * 0.72); k.bone = b.add(first + 2, [-s * r * 0.7, 0, palm * 0.92]); finger(s, H - palm, 0); k.ball([0, 0, 0], [r * 0.62, r * 0.45, r * 0.7], { color: S.side }, 6, 8); places.claws.push({ side: s, first });
    });
  };
  // Run once, coarsely, so that the list of places is there before anybody asks for it.
  build(new BoneKit(0.05), new Bones(), 0); return { build, places };
}

export type Ground = (x: number, z: number) => number;
const POWER = 0.32;
/** One stroke of the paddles, from 0 to 1. They move together, on edge and quickly on the way back, then flat, folded and slower on the way forwards (after the rowing model for Eurypterus). */
const SWEEP = beat([[0, 1.02], [POWER, 2.52], [0.5, 2.62], [0.9, 1.0]]), EDGE = beat([[0, 1.45], [POWER * 0.85, 1.5], [0.44, 0.1], [0.84, 0], [0.96, 1.3]]), FOLD = beat([[0, 0.05], [POWER, 0.02], [0.46, 0.05], [0.68, 0.75], [0.92, 0.12]]), RISE = beat([[0, 0.05], [POWER * 0.6, 0.16], [POWER, 0.3], [0.5, 0.26], [0.66, 0.04], [0.9, -0.06]]);
/** How hard a stroke pushes at each moment, from 0 to 1. A level can let this drive the speed, so that each pull is followed by a glide. */
export const push = (stroke: number): number => { const t = ((stroke % 1) + 1) % 1; return t < POWER ? Math.sin((t / POWER) * Math.PI) : 0; };
interface Foot { x: number; y: number; z: number; fx: number; fy: number; fz: number; t: number; last: number }

/**
 * One living sea scorpion. Whoever steers it sets its place, heading and `swim`; it works out for itself how fast it is going, and steps, rows and bends to match.
 * All lengths inside are shares of its own length, so the small ones move by the same rules as the large.
 */
export class ScorpionBody {
  readonly kind: Species; readonly pose: Pose; readonly places: Places;
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; length = 1; /** 1 for the youngest, 0 when grown. */ youth = 0;
  /** 1 off the bottom, 0 on its feet. */ swim = 0; /** Raking food to its mouth, 0 to 1. */ feed = 0; /** Claws stretched out, and claws shut, 0 to 1. */ reach = 0; grip = 0.35; /** Lies as an empty skin. */ dead = false;
  /** Where it is in a stroke of its paddles, and how fast it goes in lengths a second. */ stroke = Math.random(); speed = 0;
  protected plan: Plan; private aged = -1; private legs: Reach[] = []; private hidden: number[] = []; private ahead: number[] = []; private feet: Foot[] = []; private gait = Math.random(); private clock = Math.random() * 20; private was = { x: 0, y: 0, z: 0, yaw: 0 }; private vx = 0; private vz = 0; private turn = 0; private climb = 0; private wet = 0; private r = 0; private f = 0; private ready = false;
  constructor(kind: Species, shape: Shape, places: Places) { this.kind = kind; this.pose = new Pose(shape); this.places = places; this.plan = numbers(kind)(0); this.feet = places.legs.map(() => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: -1, last: 0 })); }
  get shell(): number[] { return [this.places.head, ...this.places.rings, this.places.tail]; }
  get limbs(): number[] { return this.places.oars.map((o) => o.first + 2); }
  readonly lively = 0.09; readonly swims = true;
  /** How high its middle is above the mud when it stands, in lengths. */
  get ride(): number { return this.plan.head.tall * 0.55 + 0.034; }
  /** Puts it somewhere new, without stepping there. */
  place(x: number, y: number, z: number, yaw: number): void { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.was = { x, y, z, yaw }; this.vx = this.vz = this.turn = this.climb = 0; this.ready = false; }

  update(dt: number, ground?: Ground): void {
    const L = this.length, P = this.pose, at = this.places, floor = ground ?? (() => this.y - this.ride * L); this.clock += dt;
    if (this.aged !== this.youth) { this.aged = this.youth; this.plan = numbers(this.kind)(this.youth); this.legs = this.plan.legs.map((l) => new Reach(JOINTS.map((s) => s * l.long), SHARE)); this.hidden = this.plan.legs.map((l) => base(this.plan, l)); this.ahead = this.plan.legs.map((l) => heading(this.plan, l)); }
    const k = Math.max(dt, 1e-3), far = Math.hypot(this.x - this.was.x, this.z - this.was.z) > L * 3; this.vx = damp(this.vx, far ? 0 : (this.x - this.was.x) / k / L, 10, dt); this.vz = damp(this.vz, far ? 0 : (this.z - this.was.z) / k / L, 10, dt); this.climb = damp(this.climb, far ? 0 : clamp((this.y - this.was.y) / k / L, -3, 3), 6, dt); this.turn = damp(this.turn, wrapAngle(this.yaw - this.was.yaw) / k, 5, dt); this.was = { x: this.x, y: this.y, z: this.z, yaw: this.yaw };
    const speed = (this.speed = Math.hypot(this.vx, this.vz)), W = (this.wet = damp(this.wet, this.swim, 5, dt)), still = this.dead ? 0 : 1; this.r = damp(this.r, this.reach, this.reach > this.r ? 14 : 5, dt); this.f = damp(this.f, this.feed, 7, dt);
    P.youth = this.youth;
    // Rowing: slow strokes to hang in the water, faster ones to get on. Small ones beat faster, as small swimmers do.
    const pace = clamp(0.55 + speed * 0.5 + Math.max(0, this.climb) * 0.3, 0.5, 2.6), hard = clamp(0.62 + speed * 0.3, 0.62, 1) * W * still; this.stroke += dt * pace * lerp(0.4, 1, W); const s = this.stroke, now = push(s) * hard;

    P.root(this.x, this.y, this.z, L); P.set(0, -this.pitch + (this.dead ? 0 : 0.035 * hard * Math.sin((s - 0.1) * TAU) + 0.012 * (1 - W) * Math.sin(this.clock * 1.3)), this.yaw, this.roll); P.set(at.head, (0.05 * hard * Math.sin((s + 0.12) * TAU) - 0.1 * this.f * (1 - W) * -0.5) * still, clamp(this.turn * 0.05, -0.12, 0.12) * still);
    // The body bends into a turn, and a wave runs back through the narrow rings to the tail with every stroke.
    const n = at.rings.length, broad = this.plan.broad; at.rings.forEach((b, i) => { const t = (i + 1) / n, loose = i < broad ? 0.45 : 1, wave = loose * (0.062 * hard * Math.sin((s - 0.16 - t * 0.42) * TAU) + 0.009 * Math.sin(this.clock * 1.1 - t * 3)), sag = i < broad ? 0 : lerp(0.012, -0.018, W); P.set(b, (wave + sag + clamp(this.climb * 0.02, -0.03, 0.03) * loose) * still, (-clamp(this.turn * 0.035, -0.085, 0.085) * loose + (1 - W) * loose * 0.02 * clamp(speed) * Math.sin(this.gait * TAU - t * 3)) * still); });
    P.set(at.tail, (0.12 * hard * Math.sin((s - 0.66) * TAU) - 0.02) * still, -clamp(this.turn * 0.06, -0.2, 0.2) * still);
    at.jaws.forEach((b, i) => P.set(b, 0.1 + 0.14 * this.f * Math.sin(this.clock * 9 + i * Math.PI), (i ? -1 : 1) * (0.05 + 0.1 * this.f * Math.sin(this.clock * 9 + i))));
    // Paddles: rowing, or laid back along the body while it walks, with a little steering in a turn.
    for (const { side, first } of at.oars) {
      const steer = clamp(this.turn * side * 0.3, -0.35, 0.35) * W, wide = lerp(0.75, 1, hard), mid = 1.85, a = mid + (SWEEP(s) - mid) * wide, rest = 2.36 + 0.05 * Math.sin(this.clock * 0.9 + side), limp = 2.2 + 0.2 * side; const y = this.dead ? limp : lerp(rest, Math.min(2.56, a - steer), W), up = lerp(0.1, RISE(s), W);
      P.set(first, this.dead ? 0.12 : up, side * Math.min(y, 1.62)); P.set(first + 1, this.dead ? 0.1 : -0.04 * W, side * (Math.max(0, y - 1.62) * 0.8 - (this.dead ? 0 : lerp(0, FOLD(s) * 0.9, W)))); P.set(first + 2, this.dead ? 0.06 : 0.05 - 0.1 * now, side * (Math.max(0, y - 1.62) * 0.2 - 0.1 * now + 0.05), this.dead ? 0.15 * side : side * EDGE(s) * W);
    }
    for (const { side, first } of at.claws) {
      // Folded, the arm points forwards and the hand is turned back beside it, ready to strike.
      const R = this.r, idle = 0.03 * Math.sin(this.clock * 0.8 + side), open = lerp(0.75, 0.02, this.dead ? 0.8 : this.grip); P.set(first, lerp(0.05, -0.02, R) + idle + 0.3 * this.f, side * (lerp(0.42, 0.13, R) + idle) - 0.0); P.set(first + 1, 0.04, side * lerp(-0.28, -0.05, R)); P.set(first + 2, 0.03 + 0.25 * this.f, side * lerp(-0.34, -0.1, R)); P.set(first + 3, 0, -side * open);
    }
    P.solve(0, at.head); if (this.dead) { this.limp(); P.solve(at.head + 1); return; }
    this.step(dt, floor, speed, W); P.solve(at.head + 1);
  }

  /** The legs of an empty skin lie loosely, half folded. */
  private limp(): void { for (const l of this.places.legs) { const p = this.plan.legs[l.pair], a = Math.atan2(p.foot[0] - p.hip[0], (p.foot[1] - p.hip[1]) * this.plan.head.long); this.pose.set(l.base, 0.12, l.side * (a + 0.12 * Math.sin(l.pair * 5 + l.side))); JOINTS.forEach((_, j) => this.pose.set(l.first + j, j ? 0.12 + 0.1 * Math.sin(j * 2 + l.pair) : -0.05, l.side * 0.05 * j)); } }

  /** Walking: each foot stays where it was put down until it is its turn, then swings forwards to where the body is going. */
  private step(dt: number, ground: Ground, speed: number, W: number): void {
    const L = this.length, P = this.pose, plan = this.plan, h = plan.head, moving = speed > 0.06 || Math.abs(this.turn) > 0.25, quick = Math.max(speed, Math.abs(this.turn) * 0.16), stride = clamp(0.1 + quick * 0.05, 0.1, 0.17), freq = moving ? clamp(quick / stride, 1, 6) : 0, SWING = 0.4; this.gait += dt * freq; const lead = moving ? ((1 - SWING) / Math.max(freq, 1)) * 0.5 : 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.places.legs.forEach((l, i) => {
      const p = plan.legs[l.pair], F = this.feet[i], swimming = W > 0.45, z0 = 0.5 - h.long + p.foot[1] * h.long, x0 = l.side * p.foot[0], phase = (((this.gait + l.pair * 0.27 + (l.side > 0 ? 0 : 0.5)) % 1) + 1) % 1, crossed = phase < F.last; F.last = phase;
      const goal = (x: number, z: number): P3 => { const gx = this.x + (cy * x + sy * z) * L, gz = this.z + (cy * z - sy * x) * L; return [gx, ground(gx, gz), gz]; };
      let foot: P3;
      if (swimming) {
        // Off the bottom the legs are folded in under the front of the body and trail a little with each stroke.
        const lag = 0.012 * Math.sin((this.stroke - 0.2 - l.pair * 0.07) * TAU), d = l.pair < 3 ? 0.84 : 0.78, t: P3 = [x0 * d * lerp(1, 0.86, clamp(speed / 3)), -h.tall * 0.42 - p.long * 0.42 + lag, p.foot[1] * h.long - 0.02 - 0.03 * clamp(speed / 3) + lag]; foot = P.out(this.places.head, t); F.x = foot[0]; F.y = foot[1]; F.z = foot[2]; F.t = -1;
      } else {
        const aim = goal(x0 + (cy * this.vx - sy * this.vz) * lead, z0 + (sy * this.vx + cy * this.vz) * lead); if (!this.ready) { [F.x, F.y, F.z] = aim; F.t = -1; }
        const off = Math.hypot(F.x - aim[0], F.z - aim[2]) / L; if (F.t < 0 && ((moving && crossed) || off > (moving ? 0.13 : 0.03))) { F.t = 0; F.fx = F.x; F.fy = F.y; F.fz = F.z; }
        if (F.t >= 0) { F.t += (dt * Math.max(freq, 1.6)) / SWING; const t = Math.min(1, F.t), e = t * t * (3 - 2 * t); F.x = lerp(F.fx, aim[0], e); F.z = lerp(F.fz, aim[2], e); F.y = lerp(F.fy, aim[1], e) + Math.sin(Math.PI * t) * 0.034 * L; if (F.t >= 1) F.t = -1; } else F.y = ground(F.x, F.z);
        foot = [F.x, F.y, F.z];
        // The spiny front pairs rake the mud and bring what they find to the mouth, one side after the other.
        if (this.f > 0.01 && l.pair < 3) { const t = this.clock * 5.5 + l.pair * 0.9 + (l.side > 0 ? 0 : Math.PI), q = 0.5 + 0.5 * Math.sin(t), g = goal(x0 * lerp(0.62, 0.95, q), z0 - 0.075 * (1 - q)); foot = [lerp(foot[0], g[0], this.f), lerp(foot[1], g[1] + (0.004 + 0.022 * Math.max(0, Math.cos(t))) * L, this.f), lerp(foot[2], g[2], this.f)]; }
      }
      // The first joint runs flat under the shield until it is clear of the edge; the rest reaches from there. So nothing can come up through the shell.
      const d = P.into(this.places.head, foot), hx = P.offset(l.base, 0), hy = P.offset(l.base, 1), hz = P.offset(l.base, 2), dx = d[0] - hx, dz = d[2] - hz, down = Math.max(hy - d[1], 0.012), dip = 0.05, out = Math.hypot(dx, dz) - Math.cos(dip) * this.hidden[l.pair], r = this.legs[l.pair].solve(Math.max(out, p.long * 0.3), down - Math.sin(dip) * this.hidden[l.pair]);
      const to = this.ahead[l.pair]; P.set(l.base, dip, l.side * (to + clamp(wrapAngle(Math.atan2(dx * l.side, dz) - to), -TURNS, TURNS))); JOINTS.forEach((_, j) => P.set(l.first + j, j ? r.bend * SHARE[j] : r.first - dip, 0));
    }); this.ready = W <= 0.45;
  }
}
