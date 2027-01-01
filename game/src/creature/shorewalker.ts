import type { Coat } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { row, type Plan } from './redbed-beasts.ts';
import { smooth } from '../core/noise.ts';

/**
 * Actiobates peabodyi, the "shore walker", from Garnett in Kansas, about 304 million years ago. One flattened fossil is known: part of a skull and bones behind it. Its group had a large, fairly tall head with a long nostril,
 * a deep notch behind the eye and stout limbs for walking. The rest, its length, its damp bumpy skin and all colours are ours.
 */
export const shorewalker = (): Plan => {
  const H = 0.285, J = H + 0.006; return {
    neck: H, chest: 0.19, hip: -0.085, jaw: J, low: -0.108,
    wide: line([-0.5, 0.0025], [-0.38, 0.0105], [-0.24, 0.0235], [-0.12, 0.044], [0, 0.066], [0.11, 0.069], [0.2, 0.06], [H, 0.066], [H + 0.045, 0.0705], [0.38, 0.066], [0.43, 0.056], [0.465, 0.0445], [0.488, 0.03], [0.5, 0.008]),
    up: line([-0.5, 0.003], [-0.38, 0.0125], [-0.24, 0.0275], [-0.11, 0.043], [0.03, 0.052], [0.16, 0.05], [H, 0.041], [0.33, 0.0405], [0.4, 0.034], [0.455, 0.0275], [0.486, 0.0195], [0.5, 0.005]), down: line([-0.5, 0.003], [-0.38, 0.0115], [-0.24, 0.026], [-0.1, 0.044], [0.06, 0.056], [0.18, 0.05], [H, 0.037], [0.36, 0.031], [0.44, 0.022], [0.485, 0.0135], [0.5, 0.004]),
    mid: line([-0.5, -0.058], [-0.34, -0.03], [-0.12, -0.002], [0.15, 0], [H, 0.008], [0.4, 0.007], [0.5, 0]), box: line([-0.25, 2], [0.1, 2.25], [H, 2.7], [0.5, 2.5]), lip: (z) => -0.004 + 0.003 * smooth(J, 0.47, z),
    eye: { at: [0.0435, 0.0385, 0.362], r: 0.0135, look: [0.76, 0.6, 0.22], iris: [0.62, 0.42, 0.12] }, nostril: [0.0325, 0.014, 0.466], teeth: [...row(24, J + 0.016, 0.494, (t) => 0.0042 * (0.85 + 0.3 * Math.abs(Math.sin(t * 57)))), [0.45, 0.0078, 0.0018]], row: 0.9,
    arm: { root: [0.05, -0.02, 0.19], joint: [0.102, -0.034, 0.166], end: [0.108, -0.092, 0.196], thick: [0.0235, 0.0175, 0.013], foot: { long: 0.034, wide: 0.0155, toes: [0.7, 0.95, 1.05, 0.8], way: 0.3, claw: 0 } }, leg: { root: [0.036, -0.016, -0.085], joint: [0.094, -0.03, -0.055], end: [0.1, -0.092, -0.096], thick: [0.0245, 0.018, 0.013], foot: { long: 0.04, wide: 0.016, toes: [0.56, 0.8, 1.02, 1.06, 0.74], way: 0.42, claw: 0 } },
    skin: { back: [0.13, 0.115, 0.06], side: [0.36, 0.25, 0.11], belly: [0.72, 0.6, 0.38], dark: [0.035, 0.032, 0.022], bars: 0.7, scales: 0, warts: 0.7, skull: 0.6 }, supple: 0.8, stride: 0.2,
  };
};
export const SHORE_COAT: Coat = { scales: 80, blotch: [13, 0.4], roughness: 0.36 };
