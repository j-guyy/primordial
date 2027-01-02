import { LandGait, STAND } from './land-gait.ts';
import { SwimGait, spread } from './swim-glide.ts';
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { egg, Hide, loft, rod, Solid, Stance, type Hold, type Paint } from './flesh.ts';
import { EYE, line } from './greenland-limbed.ts';
import { dimetrodon, TIP } from './sailback.ts';

/**
 * The four-legged animals of the Texas red beds, about 280 million years ago: Dimetrodon, Edaphosaurus and Varanosaurus on land, Eryops between land and water,
 * and Diplocaulus and Trimerorhachis in it. One plan with different numbers makes all six. What is known of each, and what we chose, is in data/texas.ts.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2)), unit = (v: P3): P3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export type BeastKind = 'dimetrodon' | 'youngdimetrodon' | 'edaphosaurus' | 'varanosaurus' | 'eryops' | 'diplocaulus' | 'youngdiplocaulus' | 'trimerorhachis';
type Line = (z: number) => number;
export interface Leg { root: P3; joint: P3; end: P3; thick: [number, number, number]; /** The foot: its length, half its width, how far its toes reach and which way they point, 0 for straight ahead. */ foot: { long: number; wide: number; toes: number[]; way: number; claw: number } }
interface Sail { from: number; to: number; high: Line; spines: number; /** How far the spines fan out at their tips. */ fan: number; bars?: boolean; /** Short knobs on both sides of each spine, as wide as this from tip to tip, on a sail of skin. */ knobs?: number; /** Skin with folds on both sides, and bent, bare tips. */ skinned?: boolean; tint: P3; band: P3; rim: P3 }
export interface Plan {
  /** Along z: the back of the skull, the shoulder, the hip and the joint of the jaw. */ neck: number; chest: number; hip: number; jaw: number;
  wide: Line; up: Line; down: Line; mid: Line; box: Line; lip: Line;
  eye: { at: P3; r: number; look: P3; iris: P3 }; nostril: P3; teeth: [z: number, long: number, thick: number][]; low: number; /** Share of the width of the jaw at which its teeth stand. */ row: number;
  arm: Leg; leg: Leg; sail?: Sail; horns?: number; gills?: boolean; /** A beak of horn, from here to the tip. */ beak?: number; /** How far forward the mouth is hollow. */ hollow?: number; /** Broad feet with a heel and thick toes, for who walks upright. */ paws?: boolean; /** More muscles under the skin, its own colors, and what is laid on the skin. */ brawn?: (h: BeastHide, body: Solid, along: Hold) => void; mark?: (p: P3, n: P3, was: Paint, head: number, limb: number) => Paint; dress?: (h: BeastHide, detail: number) => void;
  /** Toes that stay down while the heel comes up. */ rolls?: boolean; /** Its arms end in hands that never touch the ground; what they look like is laid on by `dress`. */ hands?: boolean; /** How it walks: how long after a hind foot the fore foot of its side steps, how much the back bends and the shoulders roll, and how steeply the heel comes up. */ gait?: { lag: number; sway: number; roll: number; toes: number }; fin?: { from: number; top: Line; low: Line };
  skin: { back: P3; side: P3; belly: P3; dark: P3; bars: number; scales: number; /** Bumps instead of scales. */ warts?: number; skull: number };
  /** How much it can bend from side to side, and how far it goes in one round of its four feet. */ supple: number; stride: number;
}
/** A row of teeth between two places, as long as `f` says for 0 behind and 1 in front. */
export const row = (n: number, from: number, to: number, f: (t: number) => number, thick = 0.2): Plan['teeth'] => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, l = f(t); return [lerp(from, to, t), l, l * thick] as [number, number, number]; }).filter((t) => t[1] > 0.0004);
const wiggle = (i: number) => 0.8 + 0.3 * Math.abs(Math.sin(i * 2.4));


/** A small head on a barrel of a body, a deep tail, and a lower sail whose spines have crossbars. */
const edaphosaurus = (): Plan => {
  const H = 0.405, J = H + 0.01; return {
    neck: H, chest: 0.27, hip: -0.03, jaw: J, low: -0.142,
    wide: line([-0.5, 0.003], [-0.34, 0.012], [-0.16, 0.026], [-0.06, 0.046], [0.05, 0.083], [0.16, 0.092], [0.26, 0.068], [0.34, 0.036], [H, 0.026], [H + 0.03, 0.0275], [0.465, 0.021], [0.488, 0.0145], [0.5, 0.005]), up: line([-0.5, 0.004], [-0.34, 0.02], [-0.16, 0.04], [-0.05, 0.05], [0.1, 0.058], [0.26, 0.052], [0.34, 0.034], [H, 0.025], [H + 0.03, 0.026], [0.47, 0.02], [0.49, 0.013], [0.5, 0.005]), down: line([-0.5, 0.004], [-0.34, 0.02], [-0.16, 0.038], [-0.05, 0.053], [0.08, 0.079], [0.18, 0.08], [0.28, 0.058], [0.35, 0.032], [H, 0.023], [0.45, 0.023], [0.485, 0.016], [0.5, 0.005]),
    mid: line([-0.5, -0.06], [-0.3, -0.03], [-0.1, 0], [0.25, -0.004], [0.37, 0.006], [0.45, 0.006], [0.5, -0.002]), box: line([-0.2, 2], [0.15, 2.3], [H, 2.3], [0.5, 2.4]), lip: (z) => -0.0035 + 0.001 * smooth(J, 0.5, z),
    eye: { at: [0.0238, 0.0155, 0.45], r: 0.0068, look: [0.93, 0.3, 0.2], iris: [0.45, 0.28, 0.12] }, nostril: [0.011, 0.006, 0.4905], teeth: row(13, J + 0.01, 0.494, () => 0.0032, 0.36), row: 0.86,
    arm: { root: [0.056, -0.03, 0.262], joint: [0.118, -0.056, 0.232], end: [0.116, -0.126, 0.256], thick: [0.027, 0.0205, 0.0155], foot: { long: 0.03, wide: 0.0175, toes: [0.66, 0.88, 1, 0.96, 0.72], way: 0.2, claw: 0.009 } }, leg: { root: [0.042, -0.024, -0.03], joint: [0.103, -0.054, -0.002], end: [0.104, -0.126, -0.04], thick: [0.027, 0.0205, 0.015], foot: { long: 0.034, wide: 0.018, toes: [0.6, 0.82, 0.98, 1.02, 0.78], way: 0.34, claw: 0.009 } },
    sail: { from: 0.37, to: -0.05, spines: 20, fan: 0.26, bars: true, high: (t) => 0.215 * Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.85 * t ** 0.9)), 0.62), tint: [0.2, 0.25, 0.12], band: [0.46, 0.44, 0.2], rim: [0.075, 0.085, 0.045] },
    skin: { back: [0.16, 0.17, 0.085], side: [0.33, 0.33, 0.17], belly: [0.62, 0.57, 0.38], dark: [0.05, 0.055, 0.03], bars: 0.3, scales: 0.6, skull: 0.2 }, supple: 0.6, stride: 0.2,
  };
};
/** Long and low, with a flat pointed head, like a monitor lizard, to which it is no relation. */
const varanosaurus = (): Plan => {
  const H = 0.372, J = H + 0.012; return {
    neck: H, chest: 0.235, hip: 0.01, jaw: J, low: -0.092,
    wide: line([-0.5, 0.0015], [-0.3, 0.006], [-0.1, 0.0175], [-0.01, 0.026], [0.08, 0.036], [0.2, 0.036], [0.29, 0.024], [H, 0.0235], [H + 0.025, 0.025], [0.435, 0.017], [0.48, 0.0095], [0.495, 0.0065], [0.5, 0.0025]), up: line([-0.5, 0.002], [-0.3, 0.007], [-0.1, 0.019], [0, 0.026], [0.12, 0.031], [0.24, 0.029], [0.31, 0.022], [H, 0.02], [0.405, 0.021], [0.44, 0.0145], [0.485, 0.009], [0.5, 0.003]), down: line([-0.5, 0.002], [-0.3, 0.007], [-0.1, 0.019], [0, 0.028], [0.12, 0.037], [0.24, 0.032], [0.32, 0.021], [H, 0.019], [0.42, 0.017], [0.485, 0.009], [0.5, 0.003]),
    mid: line([-0.5, -0.05], [-0.3, -0.032], [-0.1, -0.006], [0.2, 0], [0.34, 0.012], [0.42, 0.012], [0.5, 0.003]), box: line([-0.2, 2], [0.2, 2.1], [H, 2.4], [0.5, 2.3]), lip: (z) => 0.006 - 0.004 * smooth(J, 0.5, z),
    eye: { at: [0.0205, 0.0245, 0.414], r: 0.0072, look: [0.88, 0.42, 0.24], iris: [0.56, 0.4, 0.14] }, nostril: [0.0062, 0.0065, 0.489], teeth: [...row(20, J + 0.01, 0.495, (t) => 0.0034 * wiggle(t * 20), 0.24), [0.442, 0.0072, 0.0015], [0.447, 0.007, 0.0015]], row: 0.86,
    arm: { root: [0.028, -0.014, 0.23], joint: [0.072, -0.028, 0.208], end: [0.082, -0.08, 0.232], thick: [0.0145, 0.0108, 0.008], foot: { long: 0.034, wide: 0.0095, toes: [0.5, 0.74, 0.94, 1.06, 0.66], way: 0.3, claw: 0.008 } }, leg: { root: [0.022, -0.012, 0.01], joint: [0.072, -0.026, 0.034], end: [0.084, -0.08, 0], thick: [0.0155, 0.0115, 0.008], foot: { long: 0.041, wide: 0.01, toes: [0.44, 0.66, 0.88, 1.08, 0.7], way: 0.44, claw: 0.008 } },
    skin: { back: [0.24, 0.15, 0.075], side: [0.45, 0.31, 0.15], belly: [0.72, 0.6, 0.4], dark: [0.06, 0.035, 0.025], bars: 0.95, scales: 0.8, skull: 0.15 }, supple: 1.5, stride: 0.24,
  };
};
/** Wide flat skull with the eyes far back on top, stout limbs, short tail, and bumps of bone in its skin. */
const eryops = (): Plan => {
  const H = 0.262, J = H + 0.002; return {
    neck: H, chest: 0.165, hip: -0.14, jaw: J, low: -0.118,
    wide: line([-0.5, 0.004], [-0.4, 0.016], [-0.26, 0.036], [-0.14, 0.066], [0, 0.103], [0.12, 0.108], [0.2, 0.095], [H, 0.1], [H + 0.05, 0.103], [0.38, 0.089], [0.44, 0.073], [0.474, 0.054], [0.492, 0.032], [0.5, 0.01]), up: line([-0.5, 0.005], [-0.4, 0.02], [-0.26, 0.041], [-0.13, 0.059], [0.02, 0.07], [0.16, 0.068], [H, 0.049], [0.33, 0.041], [0.42, 0.027], [0.475, 0.02], [0.492, 0.0125], [0.5, 0.005]), down: line([-0.5, 0.005], [-0.4, 0.019], [-0.26, 0.039], [-0.12, 0.062], [0.05, 0.08], [0.18, 0.07], [H, 0.05], [0.35, 0.04], [0.44, 0.027], [0.48, 0.018], [0.5, 0.005]),
    mid: line([-0.5, -0.045], [-0.3, -0.012], [-0.1, 0], [0.15, 0], [H, 0], [0.4, -0.004], [0.5, -0.008]), box: line([-0.25, 2], [0.1, 2.3], [H, 2.9], [0.5, 2.6]), lip: (z) => -0.012 + 0.004 * smooth(J, 0.46, z) + 0.003 * Math.sin((z - J) * 32),
    eye: { at: [0.0385, 0.0415, 0.325], r: 0.0125, look: [0.5, 0.84, 0.2], iris: [0.5, 0.36, 0.12] }, nostril: [0.033, 0.0115, 0.472], teeth: [...row(26, J + 0.02, 0.494, (t) => 0.0062 * wiggle(t * 26)), [0.42, 0.0125, 0.0026], [0.478, 0.0125, 0.0026]], row: 0.91,
    arm: { root: [0.076, -0.024, 0.165], joint: [0.135, -0.042, 0.142], end: [0.142, -0.1, 0.172], thick: [0.034, 0.0265, 0.021], foot: { long: 0.035, wide: 0.024, toes: [0.74, 0.94, 1, 0.82], way: 0.32, claw: 0 } }, leg: { root: [0.048, -0.02, -0.14], joint: [0.112, -0.038, -0.112], end: [0.12, -0.1, -0.15], thick: [0.033, 0.025, 0.02], foot: { long: 0.04, wide: 0.024, toes: [0.62, 0.82, 1, 0.98, 0.78], way: 0.42, claw: 0 } },
    skin: { back: [0.17, 0.145, 0.085], side: [0.33, 0.27, 0.15], belly: [0.66, 0.56, 0.38], dark: [0.055, 0.045, 0.03], bars: 0.45, scales: 0, warts: 1, skull: 1 }, supple: 0.55, stride: 0.2,
  };
};
/** A head like a boomerang, a long flat body and small limbs. Flaps of skin join its horns to its sides, as prints of a resting relative show. */
const diplocaulus = (y: number): Plan => {
  const H = 0.395, J = 0.437, s = lerp(1, 1.15, y); return {
    neck: H, chest: 0.27, hip: -0.06, jaw: J, low: -0.046, horns: lerp(1, 0.42, y),
    wide: line([-0.5, 0.002], [-0.4, 0.009], [-0.26, 0.02], [-0.12, 0.036], [0, 0.056], [0.16, 0.066], [0.28, 0.058], [0.36, 0.058], [H + 0.02, 0.064 * s], [0.45, 0.053 * s], [0.48, 0.036 * s], [0.493, 0.022], [0.5, 0.006]), up: line([-0.5, 0.003], [-0.4, 0.013], [-0.26, 0.022], [-0.1, 0.026], [0.1, 0.029], [0.28, 0.028], [H, 0.026], [0.44, 0.022], [0.48, 0.015], [0.494, 0.0095], [0.5, 0.004]), down: line([-0.5, 0.003], [-0.4, 0.012], [-0.26, 0.02], [-0.1, 0.025], [0.1, 0.028], [0.3, 0.024], [H, 0.02], [0.45, 0.0165], [0.485, 0.011], [0.5, 0.004]),
    mid: line([-0.5, 0], [0.5, -0.003]), box: line([-0.3, 2], [0, 2.3], [0.5, 2.5]), lip: (z) => -0.0075 + 0.002 * smooth(J, 0.49, z),
    eye: { at: [0.0265, 0.0165, 0.4595], r: lerp(0.0078, 0.0105, y), look: [0.34, 0.92, 0.2], iris: [0.58, 0.45, 0.16] }, nostril: [0.0155, 0.003, 0.4905], teeth: row(12, J + 0.012, 0.495, () => 0.0026, 0.3), row: 0.86,
    arm: { root: [0.052, -0.009, 0.25], joint: [0.082, -0.016, 0.236], end: [0.1, -0.034, 0.252], thick: [0.0115, 0.0088, 0.007], foot: { long: 0.021, wide: 0.0078, toes: [0.6, 0.86, 1, 0.8], way: 0.66, claw: 0 } }, leg: { root: [0.036, -0.008, -0.06], joint: [0.068, -0.015, -0.052], end: [0.086, -0.034, -0.074], thick: [0.0118, 0.009, 0.0072], foot: { long: 0.024, wide: 0.008, toes: [0.5, 0.74, 0.96, 1, 0.7], way: 1.1, claw: 0 } },
    fin: { from: -0.13, top: (t) => 0.021 * smooth(0, 0.35, t) * Math.sqrt(clamp((1 - t) / 0.3)), low: (t) => 0.013 * smooth(0.1, 0.4, t) * Math.sqrt(clamp((1 - t) / 0.3)) },
    skin: { back: [0.14, 0.115, 0.06], side: [0.3, 0.24, 0.12], belly: [0.72, 0.62, 0.42], dark: [0.045, 0.036, 0.022], bars: 0.25, scales: 0, skull: 0.9 }, supple: 1.3, stride: 0.12,
  };
};
/** A triangular head with the eyes far forward, gills like an axolotl, a long body, and thin overlapping plates in its skin. */
const trimerorhachis = (): Plan => {
  const H = 0.315, J = H + 0.006; return {
    neck: H, chest: 0.235, hip: -0.09, jaw: J, low: -0.06, gills: true,
    wide: line([-0.5, 0.0025], [-0.38, 0.011], [-0.22, 0.026], [-0.08, 0.044], [0.06, 0.061], [0.2, 0.063], [H, 0.076], [H + 0.04, 0.078], [0.41, 0.064], [0.46, 0.046], [0.488, 0.029], [0.5, 0.008]), up: line([-0.5, 0.004], [-0.38, 0.016], [-0.22, 0.031], [-0.06, 0.038], [0.1, 0.041], [0.24, 0.037], [H, 0.031], [0.38, 0.025], [0.46, 0.015], [0.49, 0.009], [0.5, 0.004]), down: line([-0.5, 0.004], [-0.38, 0.015], [-0.22, 0.028], [-0.06, 0.036], [0.1, 0.039], [0.24, 0.034], [H, 0.029], [0.4, 0.022], [0.47, 0.014], [0.5, 0.004]),
    mid: line([-0.5, 0], [0.3, 0], [0.5, -0.006]), box: line([-0.2, 2], [0.1, 2.2], [H, 2.7], [0.5, 2.5]), lip: (z) => -0.009 + 0.002 * smooth(J, 0.48, z),
    eye: { at: [0.0305, 0.0185, 0.425], r: 0.0102, look: [0.38, 0.9, 0.2], iris: [0.5, 0.42, 0.18] }, nostril: [0.019, 0.005, 0.481], teeth: row(22, J + 0.015, 0.494, (t) => 0.004 * wiggle(t * 22)), row: 0.9,
    arm: { root: [0.05, -0.014, 0.235], joint: [0.082, -0.02, 0.216], end: [0.102, -0.043, 0.234], thick: [0.0148, 0.0112, 0.009], foot: { long: 0.026, wide: 0.011, toes: [0.66, 0.9, 1, 0.8], way: 0.6, claw: 0 } }, leg: { root: [0.034, -0.012, -0.09], joint: [0.068, -0.019, -0.084], end: [0.088, -0.043, -0.106], thick: [0.0148, 0.0112, 0.009], foot: { long: 0.029, wide: 0.011, toes: [0.54, 0.78, 0.98, 1, 0.74], way: 1, claw: 0 } },
    fin: { from: -0.16, top: (t) => 0.03 * smooth(0, 0.35, t) * Math.sqrt(clamp((1 - t) / 0.25)), low: (t) => 0.02 * smooth(0.1, 0.4, t) * Math.sqrt(clamp((1 - t) / 0.25)) },
    skin: { back: [0.11, 0.125, 0.075], side: [0.29, 0.29, 0.17], belly: [0.64, 0.6, 0.43], dark: [0.04, 0.046, 0.03], bars: 0.5, scales: 0.5, skull: 0.95 }, supple: 1.2, stride: 0.13,
  };
};
const PLAN: Record<BeastKind, () => Plan> = { dimetrodon: () => dimetrodon(0), youngdimetrodon: () => dimetrodon(1), edaphosaurus, varanosaurus, eryops, diplocaulus: () => diplocaulus(0), youngdiplocaulus: () => diplocaulus(1), trimerorhachis };

const BACK = ['tail6', 'tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hip', 'loin', 'ribs', 'chest', 'neck', 'head'] as const;
export class BeastHide extends Hide {
  readonly plan: Plan; readonly spots: number[];
  constructor(kind: BeastKind | Plan, detail = 1) {
    super(); const P = (this.plan = typeof kind === 'string' ? PLAN[kind]() : kind), T = (t: number) => lerp(P.hip - 0.03, -0.46, t), spots = (this.spots = [T(1), T(0.8), T(0.6), T(0.4), T(0.2), T(0.02), P.hip, lerp(P.hip, P.chest, 0.36), lerp(P.hip, P.chest, 0.7), P.chest, lerp(P.chest, P.neck, 0.55), P.neck]);
    const ids: number[] = []; ids[9] = this.bone('chest', -1, [0, P.mid(P.chest), P.chest]); for (const i of [10, 11, 8, 7, 6, 5, 4, 3, 2, 1, 0]) ids[i] = this.bone(BACK[i], ids[i > 9 ? i - 1 : i + 1], [0, P.mid(spots[i]), spots[i]]);
    const head = ids[11], jaw = this.bone('jaw', head, [0, P.lip(P.jaw) - 0.002, P.jaw]);
    both((s) => { for (const [n, l, on] of [['arm', P.arm, ids[9]], ['leg', P.leg, ids[6]]] as [string, Leg, number][]) { const q = (p: P3): P3 => [s * p[0], p[1], p[2]], side = s > 0 ? 'L' : 'R'; let b = this.bone(`${n}${side}0`, on, q(l.root)); b = this.bone(`${n}${side}1`, b, q(l.joint)); b = this.bone(`${n}${side}2`, b, q(l.end)); if (P.rolls) this.bone(`${n}${side}3`, b, sole(l, s)[0]); } });
    const spine = (z: number): [number, number][] => { if (z >= spots[11] + 0.006) return [[head, 1]]; if (z <= spots[0]) return [[ids[0], 1]]; let i = 0; while (i < 10 && z > spots[i + 1]) i++; const t = smooth(0, 1, clamp((z - spots[i]) / (spots[i + 1] - spots[i]))); return [[ids[i], 1 - t], [ids[i + 1], t]]; }, lip0 = P.lip, along: Hold = (p) => { const t = P.rolls && p[2] > P.jaw - 0.04 && p[2] < P.jaw && p[1] < lip0(p[2]) + 0.002 ? gape(p) : 0; return t ? [[jaw, t], ...spine(p[2]).map(([b, w]) => [b, w * (1 - t)] as [number, number])] : spine(p[2]); };
    const trunk = loft(-0.5, 0.5, (z) => ({ w: P.wide(z), up: P.up(z), down: P.down(z), mid: P.mid(z), n: P.box(z) })), E = P.eye, C = P.skin, lip = P.lip;
    // The skin of the throat goes with the jaw, the more the closer to it, so that nothing tears when the mouth opens.
    const gape = (p: P3) => smooth(P.jaw - 0.04, P.jaw + 0.022, p[2]) * lerp(smooth(lip(p[2]) + 0.002, lip(p[2]) - 0.012, p[1]), 1, smooth(P.jaw, P.jaw + 0.02, p[2]));
    const body = new Solid().add(trunk, along);
    if (P.horns) { const h = P.horns, tip: P3 = [lerp(0.072, 0.136, h), -0.004, lerp(0.368, 0.312, h)], root: P3 = [0.03, 0, 0.43], far = lerp(0.3, 0.13, h); both((q) => { const m = (p: P3): P3 => [q * p[0], p[1], p[2]], half = mix3(root, tip, 0.5); half[0] += 0.006 * h; half[2] += 0.007 * h;
      body.add(rod(m(root), m(half), 0.042, 0.029, [0, 1, 0], 0.52), head, 0.016).add(rod(m(half), m(tip), 0.029, 0.0095, [0, 1, 0], 0.55), head, 0.01);
      // The flap of skin between the horn and the side of the body.
      body.add((x, y, z) => { const t = clamp((z - far) / (tip[2] - far)), edge = lerp(P.wide(far) * 0.94, tip[0] - 0.016, t ** 2.3), over = Math.max(q * x - edge, far - z, z - tip[2] - 0.03), d = Math.abs(y + 0.0125) - 0.0036; return Math.max(d, over * 0.8, -q * x); }, (p) => { const t = smooth(0.15, 1, clamp((p[2] - far) / (tip[2] - far))); return [[head, t], ...spine(Math.min(p[2], P.neck)).map(([b, w]) => [b, w * (1 - t)] as [number, number])]; }, 0.005); }); }
    P.brawn?.(this, body, along);
    // Sockets, nostrils, and for gills a fold behind the cheek.
    both((q) => { const at: P3 = [q * E.at[0], E.at[1], E.at[2]], l = unit(E.look), r = E.r; body.add(egg([at[0] - q * l[0] * r * 0.35, at[1] - l[1] * r * 0.35, at[2]], [r * 1.36, r * 1.3, r * 1.56]), head, 0.011); body.carve(egg([at[0] + q * l[0] * r * 0.34, at[1] + l[1] * r * 0.34, at[2] + l[2] * r * 0.2], [r * 1.04, r, r * 1.08]), 0.0028); const n = P.nostril, s = P.wide(0.47) * 0.07 + 0.0012; body.carve(egg([q * n[0], n[1], n[2]], [s, s, s * 1.5]), 0.003); if (P.gills) body.carve(rod([q * P.wide(P.neck) * 0.7, 0.016, P.neck - 0.012], [q * P.wide(P.neck) * 0.86, -0.014, P.neck - 0.004], 0.003, 0.003), 0.007); });
    // The skull is hollow where the jaw closes, and the jaw is cut from the same shape, so that they fit.
    const cave = (dy: number, deep: number) => (x: number, y: number, z: number) => { const c = clamp(z, P.jaw + 0.012, P.hollow ?? 0.486), a = x / (P.wide(c) * 0.72), h = P.down(c) * deep, b = (y - lip(c) - dy) / h; return (Math.hypot(a, b) - 1) * h + Math.abs(z - c); }, reach = (x: number, z: number) => (P.horns ? Math.abs(x) - P.wide(clamp(z, P.jaw, 0.5)) * 1.02 : -1);
    const skull = new Solid(); skull.lumps.push(...body.lumps); skull.carve((x, y, z) => Math.max(y - lip(z), P.jaw - 0.004 - z, reach(x, z)), 0.0016).carve(cave(0.002, 0.5), 0.002);
    const chin = new Solid().add(trunk, P.rolls ? (p) => { const t = gape(p); return [[jaw, t], [head, 1 - t]]; } : jaw).carve((_x, y, z) => lip(z) - 0.0006 - y, 0.0016).carve((_x, _y, z) => z - P.jaw + 0.016, 0.01).carve(cave(-0.001, 0.26), 0.002);
    both((q) => { for (const [n, l] of [['arm', P.arm], ['leg', P.leg]] as [string, Leg][]) {
      const m = (p: P3): P3 => [q * p[0], p[1], p[2]], side = q > 0 ? 'L' : 'R', b = [0, 1, 2].map((i) => this.id(`${n}${side}${i}`)), [a, c, e] = [m(l.root), m(l.joint), m(l.end)], [f] = sole(l, q), R = l.thick, belly = mix3(c, e, 0.3); belly[2] += (n === 'arm' ? 1 : -1) * R[1] * 0.28;
      body.add(rod([a[0] * 0.55, a[1] + R[0] * 0.5, a[2] + (n === 'arm' ? 0.006 : -0.004)], a, R[0] * 1.2, R[0] * 1.08), along, R[0] * 1.3).add(rod(a, c, R[0], R[1]), b[0], R[0] * 0.9).add(egg(belly, [R[1] * 0.96, R[1] * 1.3, R[1] * 1.0]), b[1], R[1] * 0.8).add(rod(c, e, R[1] * 0.94, R[2]), b[1], R[1] * 0.6); if (!P.rolls) body.add(rod(e, f, R[2] * 1.02, l.foot.wide * 0.86, [0, 1, 0], 0.52), b[2], R[2] * 0.9); if (P.paws) { const w = l.foot.wide, [, way] = sole(l, q), y = P.low + w * 0.36; body.add(egg([f[0], y, f[2]], [w * 1.12, w * 0.46, l.foot.long * 0.62]), b[2], w * 0.5).add(egg([e[0] - way[0] * w * 0.55, y + w * 0.1, e[2] - way[2] * w * 0.55], [w * 0.8, w * 0.56, w * 0.85]), b[2], w * 0.5); }
    } });
    const gill = P.neck - 0.005, paint = (p: P3, n: P3): Paint => {
      const [x, y, z] = p, isHead = smooth(P.neck - 0.014, P.neck + 0.012, z), up = clamp((y - P.mid(z)) / (y > P.mid(z) ? P.up(z) : P.down(z)), -1.15, 1.15), skin = trunk(x, y, z), limb = smooth(0.004, 0.018, skin) * (P.horns && z > 0.14 ? 0 : 1), wave = 0.13 * Math.sin(z * 43 + 1.3 * Math.sin(x * 70 + z * 20)), flat = P.horns && z > 0.14 ? n[1] : up;
      let c = mix3(mix3(C.belly, C.side, smooth(-0.8, -0.1, flat + wave)), C.back, smooth(0, 0.75, flat + wave)); const bar = smooth(0.3, 0.75, 0.5 + 0.5 * Math.sin(z * (P.sail ? 78 : 64) + 1.5 * Math.sin(y * 50 + z * 13))) * C.bars * (1 - 0.8 * isHead); c = mix3(c, C.dark, 0.72 * bar * smooth(-0.5, 0.25, flat)); c = mix3(c, mix3(C.side, C.back, smooth(-0.3, 0.8, n[1])), limb * 0.85); c = mix3(c, C.dark, limb * 0.4 * C.bars * smooth(0.55, 0.85, 0.5 + 0.5 * Math.sin(y * 230 + z * 90))); if (P.paws) c = mix3(c, mix3(C.back, C.dark, 0.5), 0.75 * limb * smooth(P.low + 0.085, P.low + 0.02, y));
      c = mix3(c, mix3(C.back, C.dark, 0.3), isHead * 0.45 * smooth(0.1, 0.8, flat)); if (z > P.jaw) c = mix3(c, mix3(C.belly, C.side, 0.3), 0.55 * ridge(y - lip(z), 0.0035));
      c = mix3(c, C.dark, 0.5 * isHead * ridge(Math.hypot(Math.abs(x) - E.at[0], y - E.at[1], z - E.at[2]) - E.r * 1.5, E.r * 0.42)); // a dark ring round the eye
      if (P.sail && y > P.mid(z)) c = mix3(c, mix3(C.dark, P.sail.tint, 0.3), 0.55 * smooth(0.78, 1, up) * (1 - isHead)); if (P.horns && z > 0.14) { const hornAt = Math.min(segment(Math.abs(x), z, 0.03, 0.43, lerp(0.072, 0.136, P.horns), lerp(0.368, 0.312, P.horns)), z > 0.4 ? 0 : 1); c = mix3(c, mix3(C.side, C.belly, 0.1), 0.45 * smooth(0.04, 0.02, hornAt) * smooth(-0.2, 0.5, n[1])); c = mix3(c, C.dark, 0.5 * ridge(hornAt - 0.034, 0.007) * (z < 0.39 ? 1 : 0)); } const wart = C.warts ? smooth(0.62, 0.85, Math.sin(x * 210) * Math.sin(z * 190 + Math.floor(x * 67) * 1.7)) * (1 - isHead) * smooth(-0.1, 0.4, up) : 0; c = mix3(c, mix3(C.side, C.belly, 0.45), wart * 0.55);
      const inside = z > P.jaw - 0.006 && skin < -0.002 && Math.hypot(Math.abs(x) - E.at[0], y - E.at[1], z - E.at[2]) > E.r * 1.7 ? smooth(-0.002, -0.0048, skin) : 0; c = mix3(c, mix3([0.52, 0.24, 0.2], [0.17, 0.065, 0.055], smooth(0.47, P.jaw, z)), inside); { const o = P.nostril, s = P.wide(0.47) * 0.07 + 0.0012; c = mix3(c, mix3(C.dark, [0.05, 0.025, 0.02], 0.6), smooth(1.25, 0.9, Math.hypot(Math.abs(x) - o[0], y - o[1], (z - o[2]) / 1.5) / s)); } if (P.beak) c = mix3(c, mix3([0.05, 0.043, 0.036], [0.13, 0.108, 0.08], clamp(0.5 + 0.5 * Math.sin(x * 120 + y * 60))), 0.94 * smooth(P.beak - 0.01, P.beak + 0.012, z - 0.5 * Math.max(0, y - lip(z) - 0.02))); if (P.gills) c = mix3(c, C.dark, 0.5 * ridge(z - gill, 0.006) * smooth(0.4, 0.8, Math.abs(x) / P.wide(z)));
      const all: Paint = { color: c, thin: 0.05 + 0.1 * limb + (P.horns && z > 0.14 && z < 0.4 ? 0.28 * smooth(0.5, 1, Math.abs(x) / P.wide(z) - 0.45) : 0), scales: C.scales * (1 - isHead * 0.85) * (1 - inside) * (1 - 0.3 * limb), bone: inside > 0.3 ? -inside : C.skull * isHead * smooth(-0.95, -0.4, flat) * 0.85 }; return P.mark ? P.mark(p, n, all, isHead, limb) : all;
    };
    const k = Math.sqrt(detail), fine = (P.sail || P.horns ? 0.0028 : 0.0031) / k, rough = (P.horns ? 0.0048 : 0.0056) / k, split = Math.min(P.jaw - 0.02, P.neck + 0.03) - 0.004, cut = -0.506 + Math.round((split + 0.506) / rough) * rough, hw = (P.horns ? 0.16 : Math.max(P.wide(P.neck + 0.03), P.wide(P.jaw)) + 0.02), ends = Array.from({ length: 41 }, (_, i) => lerp(-0.5, 0.5, i / 40)), skullZ = ends.filter((z) => z > cut - 0.02), most = (q: number[], f: (z: number) => number) => Math.max(...q.map(f)), lo = Math.min(P.mid(0.45) - 0.07, -most(skullZ, (z) => P.down(z) - P.mid(z)) - 0.008), hi = Math.max(P.mid(0.45) + 0.075, most(skullZ, (z) => P.mid(z) + P.up(z)) + 0.008), limbX = Math.max(P.arm.end[0] + 0.05, P.leg.end[0] + 0.05, P.arm.joint[0] + P.arm.thick[1] + 0.012, P.leg.joint[0] + P.leg.thick[1] + 0.012), roof = Math.max(0.1, most(ends, (z) => P.mid(z) + P.up(z)) + 0.012);
    this.skin(skull, [-hw, lo, cut], [hw, hi, 0.506], fine, paint, 0.008, P.mid); this.skin(chin, [-hw, lo, P.jaw - 0.04], [hw, hi, 0.506], fine, paint, 0.008, P.mid); this.skin(body, [-limbX, P.low - 0.03, -0.506], [limbX, roof, cut + rough], rough, paint, 0.011, P.mid);
    both((q) => this.face(q, head, jaw, detail)); both((q) => { for (const [n, l] of (P.hands ? [['leg', P.leg]] : [['arm', P.arm], ['leg', P.leg]]) as [string, Leg][]) this.toes(l, q, this.id(`${n}${q > 0 ? 'L' : 'R'}${P.rolls ? 3 : 2}`), detail); }); P.dress?.(this, detail);
    if (P.sail) this.sail(P.sail, spine, detail); if (P.gills) both((q) => this.gills(q, head)); if (P.fin) this.fin(P.fin, along);
  }
  private face(q: 1 | -1, head: number, jaw: number, detail: number): void {
    const P = this.plan, E = P.eye, at: P3 = [q * E.at[0], E.at[1], E.at[2]], look = new THREE.Vector3(q * E.look[0], E.look[1], E.look[2]).normalize(), a = new THREE.Vector3(0, 0, 1).cross(look).normalize(), b = look.clone().cross(a), r = E.r;
    // One closed surface, with more rings at the pupil and iris than behind the eye.
    // Keep the low setting within the former sphere + iris triangle budget.
    const angle = (u: number) => u < 0.625 ? u * 2 : lerp(1.25, Math.PI, (u - 0.625) / 0.375);
    this.sheet(detail < 0.5 ? 16 : 24, detail < 0.5 ? 24 : 36, (u, v) => {
      const t = angle(u), w = v * TAU, s = Math.sin(t) * r, k = r * (Math.cos(t) + 0.045 * smooth(0.95, 0, t));
      const x = s * Math.cos(w), y = s * Math.sin(w);
      return [at[0] + a.x * x + b.x * y + look.x * k, at[1] + a.y * x + b.y * y + look.y * k, at[2] + a.z * x + b.z * y + look.z * k];
    }, (u, v) => {
      const t = angle(u), w = v * TAU;
      const fibre = 0.5 + 0.3 * Math.sin(9 * w + 2 * t) + 0.2 * Math.sin(5 * w - 4 * t);
      const iris = mix3(E.iris, P.skin.dark, 0.35 * fibre + 0.4 * smooth(0.7, 1.2, t));
      return { color: mix3(EYE, iris, smooth(0.4, 0.52, t) * smooth(1.25, 0.96, t)) };
    }, head);
    P.teeth.forEach(([z, long, thick], i) => { const x = P.wide(z) * P.row, big = long > 0.01; this.tooth([q * x, P.lip(z) + 0.002, z], [q * x * 0.98, P.lip(z) - long, z - long * 0.24], thick, head); if (i % 2 === 0 || big) { const low = big ? long * 0.62 : long * 0.8, zz = z + (big ? 0.0085 : 0.003); if (zz < 0.4965) this.tooth([q * P.wide(zz) * P.row * 0.9, P.lip(zz) - 0.002, zz], [q * P.wide(zz) * P.row * 0.9, P.lip(zz) + low, zz - low * 0.15], thick * 0.9, jaw); } });
  }
  private toes(l: Leg, q: 1 | -1, bone: number, detail: number): void { if (this.plan.rolls) return this.pads(l, q, bone, detail);
    const [f, way, across] = sole(l, q), n = l.foot.toes.length, C = this.plan.skin; l.foot.toes.forEach((long, i) => {
      const t = i / (n - 1) - 0.5, spread = t * 0.95, W = l.foot.wide * 1.5, r: P3 = [f[0] + across[0] * t * W, f[1] - 0.0008, f[2] + across[2] * t * W], d: P3 = [way[0] * Math.cos(spread) + across[0] * Math.sin(spread), 0, way[2] * Math.cos(spread) + across[2] * Math.sin(spread)], L = l.foot.long * long, thick = (l.foot.wide * 2) / (n + 1.6) * (this.plan.paws ? 0.98 : 0.62), drop = f[1] - (l.end[1] - (l.end[1] - this.plan.low)) - thick * 0.75;
      this.sheet(11, 9, (u, v) => { const a = v * TAU, s = u * L, w = thick * (u < 0.84 ? 1.06 - 0.3 * u + 0.1 * Math.max(0, Math.sin(u * 14)) : 0.85 * Math.sqrt(clamp(1 - ((u - 0.84) / 0.16) ** 2))), arch = L * 0.16 * Math.sin(Math.PI * clamp(u * 1.05)); return [r[0] + d[0] * s - d[2] * Math.cos(a) * w, r[1] + Math.sin(a) * w * 0.85 + arch - drop * smooth(0, 0.7, u), r[2] + d[2] * s + d[0] * Math.cos(a) * w]; }, (u, v) => ({ color: mix3(mix3(C.side, C.back, 0.5 + 0.5 * Math.sin(v * TAU)), C.dark, (this.plan.paws ? 0.12 : 0.25) * Math.abs(Math.sin(u * 14))), thin: 0.12 }), bone);
      if (l.foot.claw) this.sheet(6, 7, (u, v) => { const a = v * TAU, K = l.foot.claw, w = thick * 0.72 * (1 - u) ** 0.8, s = L * 0.93 + K * u; return [r[0] + d[0] * s - d[2] * Math.cos(a) * w, r[1] - drop + Math.sin(a) * w + K * (0.16 * Math.sin(u * 2.6) - 0.16 * u * u), r[2] + d[2] * s + d[0] * Math.cos(a) * w]; }, (u) => ({ color: mix3([0.2, 0.15, 0.1], [0.1, 0.075, 0.055], u) }), bone);
    });
  }
  /** Short toes on a pad each, ringed by broad scales, with blunt claws that touch the ground. */
  private pads(l: Leg, q: 1 | -1, bone: number, detail: number): void {
    const [f, way, across] = sole(l, q), n = l.foot.toes.length, C = this.plan.skin, W = l.foot.wide, y0 = this.plan.low, fine = detail < 0.5 ? [7, 7] : detail > 0.9 ? [22, 12] : [12, 9]; l.foot.toes.forEach((long, i) => {
      const t = i / (n - 1) - 0.5, spread = t * 1.02, r: P3 = [f[0] + across[0] * t * W * 1.72 + way[0] * W * (0.62 - 0.9 * t * t), 0, f[2] + across[2] * t * W * 1.72 + way[2] * W * (0.62 - 0.9 * t * t)], d: P3 = [way[0] * Math.cos(spread) + across[0] * Math.sin(spread), 0, way[2] * Math.cos(spread) + across[2] * Math.sin(spread)], L = W * 1.34 * long, back = W * 0.5, T = W * 0.235 * (0.9 + 0.12 * long), ring = (u: number) => Math.abs(Math.sin(u * 15)) ** 0.6, high = (u: number) => y0 + T * 0.96 + W * 0.3 * (1 - u) ** 1.6 + W * 0.1 * Math.exp(-(((u - 0.52) / 0.15) ** 2));
      this.sheet(fine[0], fine[1], (u, v) => { const a = v * TAU, s = lerp(-back, L, u), w = T * (u < 0.86 ? 1.14 - 0.2 * u + 0.09 * Math.exp(-(((u - 0.55) / 0.12) ** 2)) + 0.045 * ring(u) : 0.99 * Math.sqrt(clamp(1 - ((u - 0.86) / 0.14) ** 2))), up = Math.sin(a); return [r[0] + d[0] * s - d[2] * Math.cos(a) * w, high(u) + up * w * (up < 0 ? 0.92 : 1.05), r[2] + d[2] * s + d[0] * Math.cos(a) * w]; }, (u, v) => ({ color: mix3(mix3(C.side, mix3(C.back, C.dark, 0.35), 0.5 + 0.5 * Math.sin(v * TAU)), C.dark, 0.5 * (1 - ring(u)) * smooth(-0.2, 0.5, Math.sin(v * TAU)) + 0.12), thin: 0.06, scales: 0.3 }), bone);
      this.sheet(fine[0] > 8 ? 9 : 5, fine[1] > 7 ? 9 : 6, (u, v) => { const a = v * TAU, K = l.foot.claw * (0.85 + 0.2 * long), w = T * 0.78 * (1 - u) ** 0.62, s = L * 0.93 + K * u, up = Math.sin(a); return [r[0] + d[0] * s - d[2] * Math.cos(a) * w * 0.72, high(0.97) + up * w * 1.06 + K * (0.16 * Math.sin(u * 2.3) - 0.26 * u * u), r[2] + d[2] * s + d[0] * Math.cos(a) * w * 0.72]; }, (u, v) => ({ color: mix3(mix3([0.2, 0.15, 0.1], [0.34, 0.27, 0.18], 0.5 + 0.5 * Math.sin(v * TAU * 3)), [0.09, 0.065, 0.05], u ** 0.7), bone: -0.6 }), bone);
    });
  }
  /** Spines of bone with skin between them. Their tips stand a little free of it: in some Dimetrodon they are bent in a way that skin to the very end would not allow. */
  private sail(S: Sail, spine: (z: number) => [number, number][], detail: number): void {
    const P = this.plan, n = S.spines, mid = (S.from + S.to) / 2, top = (z: number) => P.mid(z) + P.up(z) * 0.86, peak = Math.max(...Array.from({ length: 20 }, (_, i) => S.high(i / 19))), fan = (z: number, h: number) => mid + (z - mid) * (1 + (S.fan * h) / peak) - 0.014 * (h / peak) ** 2, foot = (p: P3) => { let z = p[2]; for (let i = 0; i < 3; i++) { const h = clamp((p[1] - top(z)) / peak); z = mid + (p[2] + 0.014 * h * h - mid) / (1 + S.fan * h); } return z; }, hold: Hold = (p) => spine(clamp(foot(p), S.to, S.from)), Z = (t: number) => lerp(S.from, S.to, t);
    if (S.skinned) { this.sailed(S, hold, top, fan, Z, detail); if (S.knobs) this.knobs(S, S.knobs, hold, top, fan, Z, detail); return; }
    const sway = (t: number, v: number) => 0.0035 * Math.sin(t * 19 + v * 2) * v + 0.002 * Math.sin(t * 47 + 1) * v;
    const web = (t: number) => { const c = (t * (n - 1)) % 1; return S.high(t) * (0.93 - 0.085 * Math.sin(Math.PI * c)); };
    this.sheet(Math.round((n - 1) * (detail < 0.5 ? 2 : 5)), detail < 0.5 ? 7 : 12, (t, v) => { const z = Z(t), h = web(t) * v, belly = Math.sin(Math.PI * ((t * (n - 1)) % 1)); return [sway(t, v) + 0.0012 * belly * Math.sin(t * 31), top(z) + h, fan(z, h)]; }, (t, v) => { const c = Math.abs(((t * (n - 1)) % 1) - 0.5) * 2, band = smooth(0.25, 0.75, 0.5 + 0.5 * Math.sin(v * 13 - 1.2 + 0.9 * Math.sin(t * 9))) * smooth(0.1, 0.35, v); let k = mix3(mix3(P.skin.back, S.tint, smooth(0, 0.3, v)), S.band, 0.75 * band * smooth(1, 0.8, v)); k = mix3(k, S.rim, 0.85 * smooth(0.8, 0.98, v)); return { color: mix3(k, S.rim, 0.3 * c ** 6), thin: 0.3 + 0.5 * smooth(0.05, 0.5, v) }; }, hold);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), z = Z(t), H = S.high(t), R = lerp(0.0021, 0.0027, Math.sin(Math.PI * t)); if (H < 0.006) continue; const bend = 0.012 * Math.sin(i * 7.3) * (peak / 0.3);
      this.sheet(detail < 0.5 ? 4 : 9, 6, (u, v) => { const a = v * TAU, r = R * (1 - 0.72 * u) * (u > 0.97 ? 0.5 : 1), h = H * u; return [sway(t, u) + Math.cos(a) * r * 1.15, top(z) + h, fan(z, h) + Math.sin(a) * r - bend * smooth(0.86, 1, u) * 0.6]; }, (u) => ({ color: mix3(mix3(P.skin.side, S.tint, 0.5), S.rim, smooth(0.5, 1, u) * 0.8), thin: 0.1 }), hold);
      if (S.bars) for (let j = 0; j < 4; j++) { const u = 0.2 + 0.17 * j + 0.03 * Math.sin(i * 3 + j), h = H * u, w = 0.011 * (1 - 0.45 * u); this.sheet(4, 5, (s, v) => { const a = v * TAU, r = 0.0021 * Math.sqrt(1 - (2 * s - 1) ** 2 * 0.96); return [sway(t, u) + (s * 2 - 1) * w, top(z) + h + Math.cos(a) * r + 0.002 * Math.abs(s * 2 - 1), fan(z, h) + Math.sin(a) * r]; }, () => ({ color: mix3(P.skin.side, P.skin.belly, 0.35) }), hold); } }
  }
  /** Knobs of bone, in pairs, one above the other up each spine, and smaller towards its tip. */
  private knobs(S: Sail, wide: number, hold: Hold, top: Line, fan: (z: number, h: number) => number, Z: Line, detail: number): void {
    for (let i = 1; i < S.spines - 1; i++) { const t = i / (S.spines - 1), H = S.high(t), n = detail < 0.5 ? 2 : 4; for (let j = 0; j < n; j++) { const v = (0.2 + 0.56 * (j / n)) + 0.035 * Math.sin(i * 2.7 + j), h = H * v, w = wide * 0.5 * (1 - 0.5 * v) * (1 + 0.15 * Math.sin(i * 5 + j * 3)), r0 = 0.0024 * (1 - 0.35 * v), lean = (0.0038 * Math.sin(t * 19 + v * 2) + 0.0022 * Math.sin(t * 47 + 1)) * v;
      both((q) => this.sheet(4, 6, (s, u) => { const a = u * TAU, r = r0 * (1 + 0.25 * Math.sin(s * 3)) * Math.sqrt(Math.max(0, 1 - s ** 5)); return [lean + q * (0.0006 + s * w), top(Z(t)) + h + Math.cos(a) * r + 0.0016 * s, fan(Z(t), h) + Math.sin(a) * r]; }, (s) => ({ color: mix3(S.rim, mix3(this.plan.skin.side, this.plan.skin.belly, 0.45), 0.35 + 0.55 * s) }), hold)); } }
  }
  /** A sail seen close: skin drawn tight over each spine and slack in between, thick at its foot where the muscles of the back reach up, worn at its edge, with the tips of the spines bare and bent. */
  private sailed(S: Sail, hold: Hold, top: Line, fan: (z: number, h: number) => number, Z: Line, detail: number): void {
    const P = this.plan, n = S.spines, k = detail < 0.5 ? 0 : detail < 0.9 ? 1 : 2, lean = (t: number, v: number) => (0.0038 * Math.sin(t * 19 + v * 2) + 0.0022 * Math.sin(t * 47 + 1)) * v, tip = (i: number) => TIP(clamp(Math.round(i), 0, n - 1)), noise = (t: number, v: number) => Math.sin(t * 61 + 2.2 * Math.sin(v * 9 + t * 17)) * Math.sin(v * 23 + 1.7 * Math.sin(t * 43)), stem = (v: number) => 0.0011 + 0.0031 * (1 - v) ** 1.6 + 0.0042 * smooth(0.14, 0, v);
    const web = (t: number) => { const x = t * (n - 1), i = Math.floor(Math.min(x, n - 1.001)), c = x - i, a = S.high(i / (n - 1)) * (1 - tip(i).free), b = S.high((i + 1) / (n - 1)) * (1 - tip(i + 1).free); return lerp(a, b, c) - S.high(t) * (0.07 + 0.03 * Math.sin(i * 2.9)) * Math.sin(Math.PI * c) ** 0.8; };
    const shade = (t: number, v: number, on: number): Paint => { const r = noise(t, v), eye = smooth(0.1, 0.75, Math.sin(v * 11.5 - 1.5 + 0.8 * Math.sin(t * 9) + 0.35 * r)) * smooth(0.12, 0.34, v) * smooth(1, 0.84, v); let c = mix3(mix3(mix3(P.skin.back, P.skin.dark, 0.35), S.tint, smooth(0.02, 0.32, v + 0.04 * r)), S.band, 0.82 * eye); c = mix3(c, S.rim, 0.88 * smooth(0.8, 0.98, v + 0.05 * r)); c = mix3(c, mix3(S.rim, S.tint, 0.25), 0.5 * on * (0.6 + 0.4 * v)); c = mix3(c, S.rim, 0.3 * smooth(0.25, 0.7, r) * (1 - eye)); return { color: c, thin: Math.max(0.056, lerp(0.06, 0.62, smooth(0.08, 0.5, v)) * (1 - 0.75 * on)), scales: 0.5 * smooth(0.5, 0.05, v) + 0.12 }; };
    // Both faces of the skin in one sheet: up the left side and down the right.
    for (const q of [1, -1] as const) this.sheet((n - 1) * [3, 5, 8][k], [7, 12, 20][k], (t, v) => { const x = (t * (n - 1)) % 1, near = Math.min(x, 1 - x), on = Math.exp(-((near / 0.13) ** 2)), h = web(t) * v, z = Z(t), fold = 0.0011 * Math.sin(Math.PI * x) * Math.sin(v * 17 + Math.floor(t * (n - 1)) * 2.1) * smooth(0.1, 0.4, v); return [lean(t, v) + fold + q * lerp(0.00035, stem(v), on) + q * 0.0125 * smooth(0.042, 0.002, h) ** 1.4 * (v > 0.995 ? 0.3 : 1), top(z) - 0.002 + h, fan(z, h)]; }, (t, v) => { const x = (t * (n - 1)) % 1, near = Math.min(x, 1 - x); return shade(t, v, Math.exp(-((near / 0.1) ** 2))); }, hold);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), z = Z(t), H = S.high(t), T = tip(i), from = (1 - T.free) * 0.96; if (H < 0.012) continue;
      this.sheet([3, 6, 10][k], [5, 6, 8][k], (u, v) => { const a = v * TAU, w = lerp(from, 1, u), bent = smooth(0.1, 1, u) ** 1.3, r = 0.00185 * (1 - 0.55 * u) * (u > 0.96 ? 0.35 : 1) * (1 + 0.16 * Math.sin(u * 9 + i)), h = H * w; return [lean(t, w) + Math.cos(a) * r + T.side * bent * (H / 0.3), top(z) - 0.002 + h - 0.3 * Math.abs(T.back) * bent, fan(z, h) + Math.sin(a) * r * 1.2 - T.back * bent * (H / 0.3)]; }, (u) => ({ color: mix3(S.rim, [0.42, 0.33, 0.22], smooth(0.1, 0.7, u) * 0.75), thin: 0.056, scales: 0.1 }), hold); }
  }
  private gills(q: 1 | -1, head: number): void {
    const P = this.plan; for (let i = 0; i < 3; i++) { const x = P.wide(P.neck - 0.01) * (0.72 + 0.1 * i), y = 0.019 - 0.015 * i, d = unit([q * 0.75, 0.35 - 0.3 * i, -0.72]), L = 0.07 - 0.006 * i, w = (u: number) => 0.0035 * (1 - 0.7 * u);
      this.sheet(7, 6, (u, v) => { const a = v * TAU, r = w(u); return [q * x + d[0] * L * u + Math.cos(a) * r, y + d[1] * L * u + Math.sin(a) * r - 0.012 * u * u, P.neck - 0.006 + d[2] * L * u]; }, () => ({ color: [0.42, 0.13, 0.11], thin: 0.4 }), head);
      this.sheet(26, 4, (u, v) => { const s = (v - 0.5) * 2, r = 0.0155 * Math.sin(Math.PI * clamp(0.14 + 0.86 * u)) * (0.45 + 0.55 * Math.abs(Math.sin(u * 40))); return [q * x + d[0] * L * u - 0.3 * Math.abs(s) * r, y + d[1] * L * u + s * r - 0.012 * u * u, P.neck - 0.006 + d[2] * L * u - Math.abs(s) * r * 0.6]; }, (_, v) => ({ color: mix3([0.58, 0.15, 0.12], [0.74, 0.3, 0.22], Math.abs(v - 0.5) * 2), thin: 0.75 }), head); }
  }
  private fin(F: NonNullable<Plan['fin']>, along: Hold): void { const P = this.plan, C = P.skin, z = (t: number) => lerp(F.from, -0.498, t); for (const [s, high] of [[1, F.top], [-1, F.low]] as [1 | -1, Line][]) this.sheet(48, 6, (u, v) => { const zz = z(u), h = s > 0 ? P.up(zz) : P.down(zz); return [0, P.mid(zz) + s * (h * 0.7 * (1 - v) + (h + high(u)) * v), zz - high(u) * v * 0.5]; }, (u, v) => ({ color: mix3(mix3(C.side, C.back, 0.55), C.dark, 0.5 * C.bars * smooth(0.3, 0.7, Math.sin(z(u) * 64) * 0.5 + 0.5) + 0.2 * v), thin: 0.25 + 0.5 * v }), along); }
}
/** Where the palm ends, which way the toes point, and the line across them from the inner side. */
function sole(l: Leg, q: 1 | -1): [P3, P3, P3] { const a = l.foot.way, w: P3 = [q * Math.sin(a), 0, Math.cos(a)], c: P3 = [q * Math.cos(a), 0, -Math.sin(a)], L = l.foot.long * 0.5; return [[q * l.end[0] + w[0] * L, l.end[1] - l.thick[2] * 0.42, l.end[2] + w[2] * L], w, c]; }

/** How far a place is from a line, both seen from above. */
function segment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number { const u = bx - ax, v = bz - az, t = clamp(((x - ax) * u + (z - az) * v) / (u * u + v * v)); return Math.hypot(x - ax - u * t, z - az - v * t); }

const V = THREE.Vector3, X = new V(1, 0, 0), Y = new V(0, 1, 0), Q = () => new THREE.Quaternion();
/** What an animal is asked to do in one moment. All acts run from 0 to 1. */
export interface Pacing { /** Lengths a second. */ speed: number; /** 1 on its feet, 0 afloat. */ land: number; /** Brace against the bed without raising the body to walking height. */ brace?: number; /** To the left above 0. */ turn?: number; climb?: number; jaw?: number; /** Head up above 0, down below. */ nod?: number; /** Head to the left above 0. */ look?: number; /** Belly to the ground. */ crouch?: number; /** Digs with its hands. */ dig?: number; /** Shakes what it holds. */ shake?: number; /** Falls on its side. */ down?: number; /** A long-legged one that is down lies flat, with its lower legs folded under it. */ flat?: boolean; /** Backwards. */ back?: boolean; /** Leans with a slope to its side, and sets its feet flat on it. */ hug?: boolean; /** Goes limp where it lies: it sags to one side, and its head rolls over. */ sag?: number; /** Afloat in the air: its limbs are spread to the sides. */ soar?: number; at?: { x: number; y: number; z: number; yaw: number } }
export interface Print { x: number; z: number; yaw: number; hind: boolean; left: boolean }
/**
 * A beast that walks: each foot is set down and stays where it is until its next step, while the body goes over it. Hind foot, then the fore foot of the same side,
 * with the back bending from side to side, as in living salamanders and lizards. In the water the limbs trail and a wave runs down to the tail.
 */
export class Beast {
  private brace = 0;
  private readonly tailBend = new Float32Array(6);
  readonly hide: BeastHide; readonly stance: Stance; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; private land = -1; private pace = 0; private bend = 0; private jaw = 0; private nod = 0; private look = 0; private crouch = 0; private dig = 0; private shake = 0; private down = 0; private flat = false; private soar = 0; private roll = 0; private lean = 0; private sag = 0; private t: number; private fresh = true;
  constructor(hide: BeastHide, seed = 0) { this.hide = hide; this.stance = new Stance(hide); this.t = seed * 7.3;
    this.walking = new LandGait(hide.plan);
    this.phase = seed % 1;
  }
  private readonly walking: LandGait;
  private readonly swimming = new SwimGait();
  get prints(): Print[] { return this.walking.prints; }
  get phase(): number { return this.walking.phase; }
  set phase(value: number) { this.walking.phase = this.swimming.phase = value; }
  /** Puts it somewhere at once, with all feet under it. */ put(x: number, y: number, z: number, yaw: number): void { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.fresh = true; }
  get standing(): number { return -this.hide.plan.low * this.stance.length; }
  update(dt: number, go: Pacing, ground: (x: number, z: number) => number): void {
    const L = this.stance.length, P = this.hide.plan, turn = go.turn ?? 0, led = go.at; this.t += dt; if (this.land < 0) this.land = go.land; const land = (this.land = damp(this.land, go.land, 6, dt)), was = { x: this.x, z: this.z, yaw: this.yaw };
    this.pace = damp(this.pace, go.speed, 8, dt); this.bend = damp(this.bend, clamp(turn * 0.5, -0.8, 0.8), 5, dt); this.jaw = damp(this.jaw, go.jaw ?? 0, 18, dt); this.nod = damp(this.nod, go.nod ?? 0, 7, dt); this.look = damp(this.look, go.look ?? 0, 6, dt); this.crouch = damp(this.crouch, go.crouch ?? 0, 5, dt); this.dig = damp(this.dig, go.dig ?? 0, 5, dt); this.shake = damp(this.shake, go.shake ?? 0, 9, dt); this.down = damp(this.down, go.down ?? 0, 2.4, dt);
    // Blend all three supports at the same rate so taking off never adds a swim stroke.
    const support = clamp(go.brace ?? 0) * (1 - land);
    this.brace = this.fresh ? support : damp(this.brace, support, 20, dt);
    if (this.brace < 1e-6) this.brace = 0;
    const air = (1 - go.land) * (go.soar ?? 0);
    this.soar = this.fresh ? air : damp(this.soar, air, 6, dt); this.roll = damp(this.roll, (1 - land - this.brace) * turn * -0.2, 4, dt);
    if (led) { this.x = led.x; this.z = led.z; this.yaw = led.yaw; } else { this.yaw += turn * dt; const s = this.pace * L * dt * (go.back ? -1 : 1); this.x += Math.sin(this.yaw) * s; this.z += Math.cos(this.yaw) * s; }
    if (Math.hypot(this.x - was.x, this.z - was.z) > L * 1.5) this.fresh = true; const f = Math.sin(this.yaw), c = Math.cos(this.yaw), gz = (s: number) => ground(this.x + f * s * L, this.z + c * s * L), front = gz(P.chest), rear = gz(P.hip), slope = Math.atan2(front - rear, (P.chest - P.hip) * L), limb = -P.low - Math.max(P.down(P.chest), P.down(0.1)), tall = lerp(-P.low - limb * 0.82 * Math.max(this.crouch, this.down), Math.max(P.wide(P.chest), P.wide(0)) * 0.76, go.flat ? this.down : 0), fast = clamp(this.pace / 1.2);
    this.sag = go.sag ?? 0; if (go.hug) { const w = P.leg.end[0] * L, mid = (P.chest + P.hip) * 0.5, hx = this.x + f * mid * L, hz = this.z + c * mid * L; this.lean = damp(this.lean, land * (1 - this.down) * clamp(Math.atan2(ground(hx + c * w, hz - f * w) - ground(hx - c * w, hz + f * w), 2 * w) * 0.75, -0.5, 0.5), this.fresh ? 1e3 : 7, dt); }
    const bob = land * (P.gait ? 0.0052 : 0.0035) * fast * Math.sin(this.phase * TAU * 2), digging = this.dig * 0.05; this.pitch = damp(this.pitch, land * (slope - digging * 1.4) + (1 - land) * clamp((go.climb ?? 0) * 1.1, -0.9, 0.9), this.fresh ? 1e3 : 9, dt);
    const at = (front * (-P.hip) + rear * P.chest) / (P.chest - P.hip), stand = (P.hip < 0 && P.chest > 0 ? at : rear) + (tall + bob) * L; if (led && land < 0.02) this.y = this.fresh ? led.y : damp(this.y, led.y, 16, dt); else if (land > 0.02) this.y = damp(this.y, lerp(led ? led.y : this.y, stand, land), this.fresh ? 1e3 : 15, dt); else this.y += (go.climb ?? 0) * L * dt;
    const s = this.stance, e = new THREE.Euler(); s.place.set(this.x, this.y, this.z); s.aim.setFromEuler(e.set(-this.pitch, this.yaw, this.roll + this.lean + this.sag * 0.17 + this.down * 1.35, 'YXZ'));
    this.walking.update(dt, this, was, go, ground, this.fresh, land, this.crouch, fast);
    this.swimming.update(dt, this.pace, Math.max(0, 1 - land - this.soar - this.brace) * (1 - this.down), P.supple * (P.gait?.sway ?? 1));
    // The base follows the hips first. Water resists a sudden change of direction.
    for (let i = 0; i < this.tailBend.length; i++) {
      const rate = lerp(13, 21, land) / (1 + i * 0.65);
      this.tailBend[i] = this.fresh ? this.bend : damp(this.tailBend[i], this.bend, rate, dt);
    }
    this.fresh = false; this.flat = !!go.flat; this.pose(land, fast, e);
  }
  private pose(land: number, fast: number, e: THREE.Euler): void {
    const s = this.stance, h = this.hide, P = h.plan, id = (n: string) => h.id(n), swim = 1 - land, W = this.phase * TAU, go = clamp(this.pace * lerp(2.5, 7, land)), G = P.gait, k = P.supple * (G?.sway ?? 1), own = Q(), chest = id('chest'), set = (n: string, nod: number, side: number, roll = 0) => s.follow(id(n), own.setFromEuler(e.set(nod, side, roll, 'YXZ'))), limp = this.down, breathe = Math.sin(this.t * 1.35) * (1 - limp);
    const walk = (lag: number) => Math.sin(W - 0.9 - lag) * go * land * k, wave = (lag: number, a: number) => this.swimming.wave(lag, a); s.at[chest].set(...h.bones[chest].at);
    // The side of the body whose foot is in the air sinks a little, and the body leans over the feet that carry it. Shoulders and hips do so in turn, so that the back twists.
    const C0 = (1 - STAND) * Math.PI, heavy = G ? go * land : 0, tilt = heavy * (G?.roll ?? 0), front = -tilt * Math.cos(W - C0 - (G?.lag ?? 0) * TAU), twist = (-tilt * 1.15 * Math.cos(W - C0) - front) / 3; if (G) { s.at[chest].x += 0.1 * front; s.at[chest].y += 0.0016 * heavy * Math.cos(2 * (W - C0) - 0.6); }
    const air = (s.swell ??= new Float32Array(h.bones.length).fill(1));
    const breath = G ? 1 : 0.65;
    air[id('ribs')] = 1 + 0.022 * breath * breathe;
    air[id('loin')] = 1 + 0.03 * breath * Math.sin(this.t * 1.35 - 0.5) * (1 - limp);
    s.turn[chest].setFromEuler(e.set(0, 0.055 * walk(0) + this.bend * 0.12, G ? front : 0.02 * Math.sin(W) * go * land, 'YXZ'));
    const shake = this.shake * Math.sin(this.t * 21), nod = this.nod; set('neck', -nod * 0.42 + this.dig * 0.2 + limp * 0.1, -0.05 * walk(0.2) + this.bend * 0.14 + this.look * 0.4 + shake * 0.2, -front * 0.5); set('head', -nod * 0.5 + breathe * 0.008 + this.dig * 0.2 - 0.02 * fast * land * Math.sin(W * 2), -0.05 * walk(0.4) + this.bend * 0.12 + this.look * 0.45 + shake * 0.26 - wave(-0.6, 0.05), shake * 0.16 - front * 0.45 + this.sag * 0.42); set('jaw', this.jaw * 0.52 + 0.01 * (1 + breathe), 0);
    set('ribs', this.sag * 0.05, -0.07 * walk(0.3) - this.bend * 0.16 + wave(0.3, 0.05), twist); set('loin', this.sag * -0.09, -0.09 * walk(0.5) - this.bend * 0.18 + wave(0.9, 0.08), twist); set('hip', this.dig * 0.03 - this.sag * 0.07, -0.07 * walk(0.9) - this.bend * 0.16 + wave(1.5, 0.11), twist);
    ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'].forEach((n, i) => { const slow = 0.035 * Math.sin(this.t * 0.8 - i * 0.55) * (i + 1) * 0.5; set(n, land * (0.012 - 0.006 * i) * (1 - limp) - limp * 0.02, 0.11 * walk(1.4 + i * 0.5) + wave(2 + i * 0.55, 0.13 + 0.028 * i) - this.tailBend[i] * 0.16 + slow * (1 - limp) * (1 - this.brace)); });
    const inv = s.aim.clone().invert();
    for (const g of this.walking.feet) {
      const l = g.leg, q = g.q, arm = g.n === 'arm', side = q > 0 ? 'L' : 'R', b = [0, 1, 2].map((i) => id(`${g.n}${side}${i}`)), m = (p: P3) => new V(q * p[0], p[1], p[2]), root = s.on(arm ? chest : id('hip'), [q * l.root[0], l.root[1], l.root[2]]); s.at[b[0]].copy(root);
      const ankle = l.end[1] - P.low, lift = g.up >= 0 ? Math.sin(Math.PI * clamp(g.up)) : 0; const heel = G ? g.heel * land * (1 - limp) * (arm ? 1 - clamp(this.dig * 4) : 1) : 0, D0 = l.foot.long * 0.5, hb = l.thick[2] * 0.42, up = Math.max(heel, 0), rise = hb * Math.cos(up) + D0 * Math.sin(up) - hb, on = hb * Math.sin(up) + D0 * (1 - Math.cos(up)), fa = g.yaw + q * l.foot.way;
      const goal = new V(g.x - this.x + Math.sin(fa) * on * s.length, g.y + (ankle + rise) * s.length - this.y, g.z - this.z + Math.cos(fa) * on * s.length).applyQuaternion(inv).divideScalar(s.length);
      if (arm && this.dig > 0.02) { const d = Math.sin(this.t * 7 + (q > 0 ? 0 : Math.PI)); goal.z += this.dig * (0.05 + 0.045 * d); goal.y += this.dig * (0.012 + 0.03 * Math.max(0, Math.cos(this.t * 7 + (q > 0 ? 0 : Math.PI)))); goal.x *= 1 - 0.3 * this.dig; }
      const spanX = l.end[0] - l.root[0], reach = Math.hypot(spanX, l.end[1] - l.root[1]);
      let blade = 0.9;
      if (swim > 0) {
        const target = new V();
        const glide = clamp(this.soar / swim);
        if (glide < 1) blade = this.swimming.paddle(target, l, q, arm, reach, this.t);
        if (glide > 0) {
          target.lerp(spread(new V(), l, q, arm, reach), glide);
          blade = lerp(blade, 0.9, glide);
        }
        goal.lerp(target, swim);
      }
      // The bed can be above the animal in a burrow. Work relative to its
      // shoulder and hip joints so digging never pulls it back to the surface.
      if (this.brace > 0) {
        const phase = this.t * 7 + (q > 0 ? 0 : Math.PI);
        const dig = arm ? this.dig : 0;
        const stretch = Math.abs(l.end[0] - l.root[0]);
        const planted = root.clone();
        planted.x += q * stretch * (0.92 - 0.24 * dig);
        planted.y += l.end[1] - l.root[1] - 0.004 + dig * stretch * 0.35 * Math.cos(phase);
        planted.z += l.end[2] - l.root[2] + dig * stretch * (0.12 + 0.5 * Math.sin(phase));
        goal.lerp(planted, this.brace);
      }
      if (limp > 0.01) goal.lerp(new V(q * (l.root[0] + reach * (!this.flat ? 0.5 : q > 0 ? -0.12 : -0.05)), l.root[1] - reach * 0.75, l.end[2] + (arm ? 0.02 : -0.02)), limp);
      const A = Math.hypot(l.joint[0] - l.root[0], l.joint[1] - l.root[1], l.joint[2] - l.root[2]), B = Math.hypot(l.end[0] - l.joint[0], l.end[1] - l.joint[1], l.end[2] - l.joint[2]), to = goal.sub(root), D = clamp(to.length(), Math.abs(A - B) * 1.06 + 0.006, (A + B) * 0.992); to.normalize(); s.at[b[2]].copy(root).addScaledVector(to, D);
      // The elbow points out and back, the knee out and forwards.
      const r0 = m(l.root), r1 = m(l.joint), r2 = m(l.end), rest = r2.clone().sub(r0), want = r1.clone().sub(r0), line0 = rest.clone().normalize(), bow = want.clone().addScaledVector(line0, -want.dot(line0)).normalize(), pole = bow.addScaledVector(to, -bow.dot(to)).normalize(), ca = clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1), elbow = root.clone().addScaledVector(to, A * ca).addScaledVector(pole, A * Math.sqrt(1 - ca * ca)); s.at[b[1]].copy(elbow);
      aim(s.turn[b[0]], want, rest, elbow.clone().sub(root), to); aim(s.turn[b[1]], r2.clone().sub(r1), rest, s.at[b[2]].clone().sub(elbow), to);
      // Keep the foot at its landing angle while the trunk turns above it.
      const ground = inv.clone().multiply(g.lie).multiply(Q().setFromAxisAngle(Y, g.yaw));
      const oar = s.turn[b[1]].clone().multiply(Q().setFromEuler(e.set(blade, 0, q * -0.4, 'YXZ')));
      if (!G) {
        const flat = ground.multiply(Q().setFromAxisAngle(X, lift * 0.75 * smooth(1, 0.35, Math.max(0, g.up)) - 0.1 * lift));
        s.turn[b[2]].copy(oar).slerp(flat, (land + this.brace) * (1 - limp * 0.7));
        continue;
      }
      const axis = new V(Math.cos(l.foot.way), 0, -q * Math.sin(l.foot.way)), share = land * (1 - limp * 0.7), t3 = id(`${g.n}${side}3`), loose = g.up >= 0 ? 0.35 * heel + 0.3 * lift : Math.min(heel, 0);
      s.turn[b[2]].copy(oar).slerp(ground.clone().multiply(Q().setFromAxisAngle(axis, heel)), share); s.follow(t3, Q().setFromAxisAngle(axis, 0.35 * swim)); s.turn[t3].slerp(ground.multiply(Q().setFromAxisAngle(axis, loose)), share);
    }
  }
}
/** The turn that brings direction `a`, with `n` beside it, to `b` with `m` beside it. */
export function aim(out: THREE.Quaternion, a: THREE.Vector3, n: THREE.Vector3, b: THREE.Vector3, m: THREE.Vector3): void {
  const base = (d: THREE.Vector3, w: THREE.Vector3) => { const z = d.clone().normalize(), x = new V().crossVectors(d, w); if (x.lengthSq() < 1e-12) x.set(1, 0, 0); x.normalize(); return new THREE.Matrix4().makeBasis(x, new V().crossVectors(z, x), z); }; out.setFromRotationMatrix(base(b, m).multiply(base(a, n).transpose()));
}
