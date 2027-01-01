import { clamp, lerp, smooth } from '../core/noise.ts';
import type { Coat } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { BeastHide, row, type Plan } from './redbed-beasts.ts';

/**
 * Ianthasaurus hardestiorum, a slim insect hunter about 75 cm long with a sail on its back, from near Garnett in Kansas, about 304 million years ago. Known: the slender body, a skull of 8 cm, small cone-shaped teeth
 * that bend back a little, and tall spines with small knobs on both sides. Ours: how high the whole sail stood, its skin, and all colours. `y` is 1 for a hatchling: a larger head and eye, and hardly any sail yet.
 */
export const ianthasaurus = (y: number): Plan => {
  const H = 0.39, J = H + 0.013, big = lerp(1, 1.3, y), slim = lerp(1, 0.9, y), h = (z: number) => smooth(0.35, H + 0.01, z), k = (z: number) => lerp(slim, big, h(z)), grown = lerp(1, 0.05, y); return {
    neck: H, chest: 0.262, hip: 0.03, jaw: J, low: -0.104,
    wide: ((w) => (z: number) => w(z) * k(z))(line([-0.5, 0.0013], [-0.3, 0.0058], [-0.12, 0.0155], [-0.02, 0.025], [0.07, 0.0345], [0.17, 0.0375], [0.26, 0.031], [0.33, 0.0205], [H, 0.0205], [H + 0.025, 0.022], [0.445, 0.0155], [0.48, 0.0092], [0.495, 0.006], [0.5, 0.0024])),
    up: ((w) => (z: number) => w(z) * k(z))(line([-0.5, 0.0018], [-0.3, 0.0068], [-0.12, 0.018], [0, 0.0265], [0.12, 0.032], [0.24, 0.031], [0.32, 0.0225], [H, 0.0195], [0.42, 0.0215], [0.45, 0.016], [0.485, 0.0098], [0.5, 0.0032])), down: ((w) => (z: number) => w(z) * k(z))(line([-0.5, 0.0018], [-0.3, 0.0068], [-0.12, 0.018], [0, 0.029], [0.12, 0.0385], [0.24, 0.0345], [0.32, 0.0225], [H, 0.0185], [0.43, 0.0175], [0.485, 0.0095], [0.5, 0.003])),
    mid: line([-0.5, -0.064], [-0.3, -0.042], [-0.1, -0.008], [0.2, 0], [0.32, 0.01], [0.42, 0.016], [0.5, 0.006]), box: line([-0.2, 2], [0.2, 2.15], [H, 2.3], [0.5, 2.3]), lip: (z) => 0.0085 - 0.004 * smooth(J, 0.5, z),
    eye: { at: [lerp(0.019, 0.0245, y), lerp(0.0275, 0.0305, y), 0.43], r: lerp(0.0074, 0.0108, y), look: [0.9, 0.36, 0.26], iris: [0.62, 0.36, 0.1] }, nostril: [0.006 * big, 0.0095, 0.49], teeth: [...row(22, J + 0.01, 0.495, (t) => 0.0036 * (0.85 + 0.25 * Math.abs(Math.sin(t * 50))), 0.24), [0.459, 0.0058, 0.0014], [0.4635, 0.0056, 0.0014]], row: 0.86,
    arm: { root: [0.0265 * slim, -0.013, 0.258], joint: [0.069, -0.031, 0.236], end: [0.077, -0.091, 0.262], thick: [0.0138, 0.01, 0.0072], foot: { long: 0.036, wide: 0.0088, toes: [0.5, 0.74, 0.96, 1.08, 0.66], way: 0.26, claw: 0.0078 } }, leg: { root: [0.0215 * slim, -0.011, 0.03], joint: [0.07, -0.028, 0.055], end: [0.079, -0.091, 0.018], thick: [0.0152, 0.0108, 0.0074], foot: { long: 0.043, wide: 0.0094, toes: [0.44, 0.66, 0.9, 1.1, 0.72], way: 0.4, claw: 0.0078 } },
    sail: { from: 0.362, to: -0.03, spines: 24, fan: 0.16, skinned: true, knobs: 0.0135 * lerp(1, 0.4, y), high: (t) => 0.158 * grown * Math.pow(Math.sin(Math.PI * clamp(0.07 + 0.87 * t ** 0.86)), 0.72), tint: [0.33, 0.14, 0.055], band: [0.75, 0.47, 0.15], rim: [0.085, 0.045, 0.035] },
    skin: y > 0.8 ? { back: [0.25, 0.175, 0.095], side: [0.45, 0.35, 0.2], belly: [0.72, 0.63, 0.45], dark: [0.07, 0.045, 0.03], bars: 1, scales: 0.7, skull: 0.12 } : { back: [0.19, 0.125, 0.07], side: [0.4, 0.29, 0.16], belly: [0.73, 0.62, 0.43], dark: [0.055, 0.036, 0.027], bars: 0.8, scales: 0.8, skull: 0.14 }, supple: 1.35, stride: 0.25,
  };
};
export class SailHide extends BeastHide { constructor(y: number, detail = 1) { super(ianthasaurus(y), detail); } }
export const SAIL_COAT: Coat = { scales: 88, roughness: 0.6, blotch: [7, 0.3], lift: 0.06 };
