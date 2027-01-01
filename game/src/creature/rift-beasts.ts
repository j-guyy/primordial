import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorld, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { SUNLIT } from '../world/air.ts';
import { Herd, type Coat } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import { stays } from './known.ts';
import { Beast, BeastHide, row, type Plan } from './redbed-beasts.ts';

/** The animals of the rift lake in Madagascar, about 256 million years ago. What is known of each, and what we chose, is in data/madagascar.ts. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], wiggle = (i: number) => 0.8 + 0.3 * Math.abs(Math.sin(i * 2.4));
/** Coelurosauravus elivensis. A grown one is 18 cm long without its tail, which we make a little longer than that: it is broken off in the fossils. `y` is 1 for a hatchling, with a larger head and eye, our guess. */
const coelurosauravus = (y: number): Plan => {
  const H = lerp(0.412, 0.385, y), J = H + 0.01, big = lerp(1, 1.24, y); return {
    neck: H, chest: 0.325, hip: 0.085, jaw: J, low: -0.05,
    wide: line([-0.5, 0.0014], [-0.3, 0.0034], [-0.1, 0.0068], [0.02, 0.0125], [0.1, 0.021], [0.2, 0.0265], [0.3, 0.0245], [0.36, 0.0135 * big], [H, 0.0185 * big], [H + 0.02, 0.0205 * big], [0.455, 0.0145 * big], [0.48, 0.0085 * big], [0.494, 0.0056], [0.5, 0.002]),
    up: line([-0.5, 0.0016], [-0.3, 0.0036], [-0.1, 0.0074], [0.03, 0.0135], [0.12, 0.018], [0.24, 0.0195], [0.32, 0.017], [0.37, 0.0125 * big], [H, 0.019 * big], [H + 0.022, 0.0208 * big], [0.452, 0.0165 * big], [0.478, 0.0088 * big], [0.494, 0.0054], [0.5, 0.002]),
    down: line([-0.5, 0.0016], [-0.3, 0.0036], [-0.1, 0.0074], [0.03, 0.014], [0.12, 0.0205], [0.24, 0.0215], [0.32, 0.0175], [0.37, 0.0115 * big], [H, 0.0125 * big], [0.44, 0.0118 * big], [0.48, 0.0068], [0.5, 0.002]),
    mid: line([-0.5, -0.012], [-0.2, -0.008], [0.08, 0], [0.3, 0], [0.37, 0.006], [0.45, 0.008], [0.5, 0.002]), box: line([-0.2, 2], [0.2, 2.15], [H, 2.3], [0.5, 2.3]), lip: (z) => 0.003 - 0.002 * smooth(J, 0.5, z),
    eye: { at: [0.0158 * big, 0.0165 * lerp(1, 1.1, y), 0.446], r: lerp(0.0078, 0.0106, y), look: [0.94, 0.24, 0.22], iris: [0.72, 0.5, 0.12] }, nostril: [0.0048, 0.0058, 0.4915], teeth: row(13, J + 0.014, 0.496, (t) => 0.0019 * (0.7 + 0.6 * t) * wiggle(t * 13), 0.3), row: 0.86,
    arm: { root: [0.0205, -0.004, 0.318], joint: [0.062, -0.014, 0.3], end: [0.078, -0.043, 0.336], thick: [0.0082, 0.0062, 0.0046], foot: { long: 0.03, wide: 0.0056, toes: [0.56, 0.8, 1, 1.06, 0.86], way: 0.3, claw: 0.0085 } },
    leg: { root: [0.0165, -0.004, 0.085], joint: [0.06, -0.012, 0.108], end: [0.076, -0.043, 0.07], thick: [0.0094, 0.0068, 0.0048], foot: { long: 0.032, wide: 0.0058, toes: [0.5, 0.74, 0.96, 1.1, 0.84], way: 0.42, claw: 0.0085 } },
    skin: { back: [0.2, 0.19, 0.1], side: [0.36, 0.32, 0.17], belly: [0.74, 0.66, 0.46], dark: [0.055, 0.05, 0.03], bars: 0.85, scales: 0.7, skull: 0.3 }, supple: 1.35, stride: 0.19,
  };
};
/** A meat eater related to the ancestors of mammals. In these rocks there is one lower jaw and some scraps of its kind, so its shape is that of relatives from South Africa, such as Aelurognathus. */
const theriodont = (): Plan => {
  const H = 0.318, J = H + 0.022; return {
    neck: H, chest: 0.185, hip: -0.115, jaw: J, low: -0.2,
    wide: line([-0.5, 0.0025], [-0.4, 0.009], [-0.26, 0.02], [-0.14, 0.042], [0, 0.058], [0.14, 0.063], [0.22, 0.05], [0.28, 0.037], [H, 0.043], [H + 0.04, 0.046], [0.41, 0.034], [0.45, 0.0255], [0.485, 0.021], [0.496, 0.014], [0.5, 0.005]), up: line([-0.5, 0.003], [-0.4, 0.01], [-0.26, 0.022], [-0.14, 0.046], [0, 0.056], [0.16, 0.06], [0.25, 0.046], [H, 0.042], [0.37, 0.042], [0.42, 0.034], [0.47, 0.027], [0.49, 0.019], [0.5, 0.006]), down: line([-0.5, 0.003], [-0.4, 0.01], [-0.26, 0.022], [-0.13, 0.05], [0.02, 0.066], [0.16, 0.074], [0.24, 0.056], [0.29, 0.042], [H, 0.04], [0.38, 0.035], [0.45, 0.03], [0.48, 0.029], [0.495, 0.016], [0.5, 0.005]),
    mid: line([-0.5, -0.09], [-0.34, -0.045], [-0.15, -0.006], [0.18, 0], [0.27, 0.018], [0.35, 0.034], [0.5, 0.018]), box: line([-0.2, 2], [0.1, 2.2], [H, 2.4], [0.5, 2.7]), lip: (z) => 0.004 - 0.004 * smooth(J, 0.5, z),
    eye: { at: [0.0385, 0.0545, 0.385], r: 0.0088, look: [0.9, 0.24, 0.36], iris: [0.62, 0.46, 0.12] }, nostril: [0.011, 0.03, 0.4945], teeth: [...row(5, 0.395, 0.438, () => 0.0062, 0.3), [0.4565, 0.0335, 0.0052], ...row(4, 0.472, 0.496, () => 0.0125, 0.24)], row: 0.84,
    arm: { root: [0.046, -0.03, 0.185], joint: [0.072, -0.088, 0.15], end: [0.062, -0.18, 0.188], thick: [0.027, 0.02, 0.0135], foot: { long: 0.036, wide: 0.0165, toes: [0.66, 0.86, 1, 0.98, 0.72], way: 0.1, claw: 0.012 } }, leg: { root: [0.036, -0.026, -0.115], joint: [0.062, -0.092, -0.078], end: [0.054, -0.18, -0.128], thick: [0.03, 0.021, 0.0135], foot: { long: 0.038, wide: 0.0165, toes: [0.62, 0.84, 1, 1, 0.74], way: 0.12, claw: 0.012 } },
    skin: { back: [0.1, 0.082, 0.062], side: [0.215, 0.17, 0.115], belly: [0.42, 0.35, 0.25], dark: [0.03, 0.025, 0.02], bars: 0.4, scales: 0, skull: 0.1 }, supple: 0.7, stride: 0.34,
  };
};
/**
 * Hovasaurus boulei, up to about 90 cm long, and Thadeosaurus colcanapi, about 60: two close relatives. Hovasaurus had a tail more than twice as long as the rest of it, as deep as an oar with its tall spines above and below,
 * heavy, swollen ribs and a small head; Thadeosaurus kept a slim body, long toes and a rounder tail. Good skulls are missing in both, so their faces follow relatives. `y` is 1 for a young one.
 */
const tangasaur = (y: number, diver: boolean): Plan => {
  const H = diver ? 0.428 : 0.405, chest = diver ? 0.375 : 0.34, hip = diver ? 0.2 : 0.14, J = H + 0.008, big = lerp(1, 1.3, y), fat = diver ? 1 : 0.84, slim = diver ? 1 : 1.12; return {
    neck: H, chest, hip, jaw: J, low: diver ? -0.045 : -0.064,
    wide: line([-0.5, 0.001], [-0.3, 0.0045], [-0.1, 0.0085], [hip - 0.05, 0.0135], [hip, 0.0215 * fat], [lerp(hip, chest, 0.5), 0.0345 * fat], [chest - 0.01, 0.0285 * fat], [chest + 0.025, 0.0145 * big * fat], [H, 0.0155 * big], [H + 0.02, 0.0158 * big], [0.462, 0.0108 * big], [0.486, 0.0066 * big], [0.496, 0.0042], [0.5, 0.0016]),
    up: line(...(diver ? [[-0.5, 0.0015], [-0.47, 0.013], [-0.38, 0.026], [-0.2, 0.0375], [-0.02, 0.0405], [0.07, 0.031]] : [[-0.5, 0.0015], [-0.3, 0.01], [-0.1, 0.0155]]) as [number, number][], [hip - 0.05, diver ? 0.019 : 0.0165], [hip, 0.019], [lerp(hip, chest, 0.5), 0.024 * fat], [chest, 0.0195 * fat], [chest + 0.03, 0.0128 * big], [H, 0.0138 * big], [H + 0.022, 0.0148 * big], [0.462, 0.011 * big], [0.486, 0.0062 * big], [0.496, 0.0042], [0.5, 0.0016]),
    down: line(...(diver ? [[-0.5, 0.0015], [-0.47, 0.011], [-0.38, 0.021], [-0.2, 0.031], [-0.02, 0.034], [0.07, 0.027]] : [[-0.5, 0.0015], [-0.3, 0.009], [-0.1, 0.0145]]) as [number, number][], [hip - 0.05, diver ? 0.018 : 0.0165], [hip, 0.02], [lerp(hip, chest, 0.5), 0.027 * fat], [chest, 0.021 * fat], [chest + 0.03, 0.0125 * big], [H, 0.0116 * big], [0.45, 0.0102 * big], [0.486, 0.0058 * big], [0.5, 0.0015]),
    mid: line([-0.5, diver ? 0 : -0.03], [-0.2, diver ? 0 : -0.016], [hip, 0], [chest, 0.002], [H, 0.009], [0.5, 0.003]), box: line([-0.2, diver ? 1.25 : 2], [0.05, diver ? 1.3 : 2], [0.2, 2.15], [H, 2.2], [0.5, 2.3]), lip: (z) => 0.003 - 0.002 * smooth(J, 0.5, z),
    eye: { at: [0.0118 * big, 0.0168 * lerp(1, 1.18, y), 0.455], r: lerp(0.0052, 0.0078, y), look: [0.92, 0.3, 0.22], iris: [0.66, 0.5, 0.16] }, nostril: [0.0042, 0.0085, 0.492], teeth: row(16, J + 0.008, 0.496, (t) => 0.0017 * wiggle(t * 16), 0.3), row: 0.86,
    arm: { root: [0.0255 * fat, -0.006, chest - 0.006], joint: [0.052 * slim, -0.016, chest - 0.022], end: [0.064 * slim, diver ? -0.038 : -0.055, chest + 0.008], thick: [0.0112, 0.0086, 0.0064], foot: { long: 0.022 * slim, wide: 0.0082, toes: [0.55, 0.78, 0.96, 1.05, 0.72], way: 0.35, claw: 0.0052 } },
    leg: { root: [0.0185 * fat, -0.006, hip], joint: [0.055 * slim, -0.014, hip + 0.022], end: [0.066 * slim, diver ? -0.038 : -0.055, hip - 0.012], thick: [0.0135, 0.0098, 0.0068], foot: { long: 0.034 * slim, wide: diver ? 0.0125 : 0.0088, toes: [0.46, 0.7, 0.92, 1.12, 0.84], way: 0.5, claw: 0.0055 } },
    skin: diver ? { back: [0.13, 0.125, 0.06], side: [0.34, 0.31, 0.15], belly: [0.78, 0.7, 0.44], dark: [0.04, 0.04, 0.022], bars: 0.85, scales: 0.75, skull: 0.4 } : { back: [0.24, 0.16, 0.085], side: [0.42, 0.3, 0.16], belly: [0.76, 0.66, 0.46], dark: [0.075, 0.045, 0.025], bars: 0.8, scales: 0.85, skull: 0.35 }, supple: diver ? 1.15 : 1.3, stride: diver ? 0.1 : 0.21,
  };
};
/** Claudiosaurus germaini, about 64 cm: a small head on a neck longer than that of its neighbours, short hands and a long, plain tail. Much of its skeleton stayed gristle, as in animals that are carried by water. */
const claudiosaurus = (): Plan => {
  const H = 0.442, J = H + 0.008; return {
    neck: H, chest: 0.272, hip: 0.085, jaw: J, low: -0.052,
    wide: line([-0.5, 0.001], [-0.3, 0.0062], [-0.1, 0.0125], [0.03, 0.0185], [0.085, 0.026], [0.17, 0.0375], [0.255, 0.0315], [0.3, 0.0175], [0.37, 0.0125], [H - 0.012, 0.0118], [H + 0.014, 0.0142], [0.472, 0.0098], [0.49, 0.0062], [0.5, 0.0016]), up: line([-0.5, 0.0015], [-0.35, 0.0115], [-0.12, 0.019], [0.04, 0.0195], [0.17, 0.0235], [0.27, 0.0195], [0.32, 0.0135], [0.4, 0.0108], [H + 0.012, 0.0128], [0.472, 0.0098], [0.49, 0.0058], [0.5, 0.0015]), down: line([-0.5, 0.0015], [-0.35, 0.0105], [-0.12, 0.0175], [0.04, 0.02], [0.17, 0.0275], [0.26, 0.0225], [0.31, 0.014], [0.4, 0.0105], [H + 0.012, 0.0102], [0.475, 0.0076], [0.492, 0.0046], [0.5, 0.0014]),
    mid: line([-0.5, -0.014], [-0.2, -0.007], [0.1, 0], [0.28, 0.002], [0.36, 0.014], [H, 0.024], [0.5, 0.018]), box: line([-0.3, 1.7], [0.05, 2], [0.2, 2.15], [H, 2.2], [0.5, 2.3]), lip: (z) => 0.021 - 0.003 * smooth(J, 0.5, z),
    eye: { at: [0.0108, 0.0305, 0.4655], r: 0.0046, look: [0.92, 0.3, 0.24], iris: [0.5, 0.42, 0.18] }, nostril: [0.0036, 0.0232, 0.4925], teeth: row(16, J + 0.006, 0.496, (t) => 0.0015 * wiggle(t * 16), 0.3), row: 0.86,
    arm: { root: [0.027, -0.006, 0.266], joint: [0.055, -0.016, 0.25], end: [0.066, -0.044, 0.276], thick: [0.0112, 0.0084, 0.0064], foot: { long: 0.02, wide: 0.0088, toes: [0.62, 0.84, 1, 0.98, 0.72], way: 0.35, claw: 0.0038 } }, leg: { root: [0.021, -0.006, 0.085], joint: [0.056, -0.014, 0.105], end: [0.068, -0.044, 0.07], thick: [0.013, 0.0095, 0.007], foot: { long: 0.031, wide: 0.0118, toes: [0.5, 0.74, 0.94, 1.08, 0.84], way: 0.5, claw: 0.0042 } },
    skin: { back: [0.085, 0.12, 0.11], side: [0.2, 0.25, 0.2], belly: [0.66, 0.66, 0.5], dark: [0.03, 0.045, 0.045], bars: 0.45, scales: 0.7, skull: 0.3 }, supple: 1.2, stride: 0.13,
  };
};
/** Barasaurus besairiei, about 24 cm: a broad, blunt head, a long low body on short legs, and a fin along the tail like a newt's. */
const barasaurus = (): Plan => {
  const H = 0.372, J = H + 0.016; return {
    neck: H, chest: 0.275, hip: 0.0, jaw: J, low: -0.05,
    wide: line([-0.5, 0.0014], [-0.3, 0.0062], [-0.1, 0.0155], [0, 0.0285], [0.1, 0.0425], [0.22, 0.0405], [0.3, 0.0295], [H - 0.014, 0.0305], [H + 0.01, 0.0395], [0.42, 0.0345], [0.455, 0.0235], [0.48, 0.0155], [0.494, 0.0095], [0.5, 0.0026]), up: line([-0.5, 0.0014], [-0.3, 0.0085], [-0.1, 0.0165], [0.02, 0.0225], [0.15, 0.026], [0.28, 0.021], [H, 0.0215], [0.42, 0.022], [0.455, 0.0165], [0.485, 0.0095], [0.5, 0.0022]), down: line([-0.5, 0.0014], [-0.3, 0.0085], [-0.1, 0.0165], [0.02, 0.0235], [0.15, 0.0275], [0.27, 0.022], [H, 0.0165], [0.43, 0.0145], [0.48, 0.0085], [0.5, 0.002]),
    mid: line([-0.5, -0.016], [-0.2, -0.008], [0.1, 0], [0.3, 0.003], [0.42, 0.006], [0.5, 0]), box: line([-0.3, 1.8], [0.05, 2.1], [H, 2.3], [0.5, 2.3]), lip: (z) => 0.0005 - 0.001 * smooth(J, 0.5, z),
    eye: { at: [0.0245, 0.0195, 0.436], r: 0.0084, look: [0.76, 0.58, 0.26], iris: [0.62, 0.4, 0.1] }, nostril: [0.008, 0.0075, 0.4885], teeth: row(13, J + 0.01, 0.494, () => 0.0022, 0.34), row: 0.86, fin: { from: -0.03, top: line([-0.5, 0.004], [-0.4, 0.016], [-0.2, 0.019], [-0.03, 0]), low: line([-0.5, 0.004], [-0.4, 0.011], [-0.2, 0.012], [-0.06, 0]) },
    arm: { root: [0.0335, -0.006, 0.268], joint: [0.062, -0.014, 0.25], end: [0.074, -0.041, 0.277], thick: [0.0125, 0.0098, 0.0078], foot: { long: 0.025, wide: 0.0108, toes: [0.62, 0.84, 1, 0.96, 0.7], way: 0.3, claw: 0.005 } }, leg: { root: [0.023, -0.006, 0], joint: [0.058, -0.014, 0.02], end: [0.071, -0.041, -0.014], thick: [0.0135, 0.0102, 0.0078], foot: { long: 0.03, wide: 0.0112, toes: [0.54, 0.76, 0.96, 1.04, 0.78], way: 0.45, claw: 0.005 } },
    skin: { back: [0.19, 0.12, 0.05], side: [0.36, 0.24, 0.1], belly: [0.78, 0.58, 0.26], dark: [0.05, 0.03, 0.018], bars: 0.35, scales: 0.35, skull: 0.4 }, supple: 1.1, stride: 0.16,
  };
};
/** Acerosodontosaurus piveteaui, about 65 cm: a heavier relative of the other two. Only its skull, front half and some limbs are known, so its tail and much of its face are ours. */
const acerosodontosaurus = (): Plan => { const t = tangasaur(0.25, false), more = (f: (z: number) => number) => (z: number) => f(z) * lerp(1.1, 1.3, smooth(0.46, 0.3, z)); return { ...t, wide: more(t.wide), up: more(t.up), down: more(t.down), skin: { back: [0.15, 0.085, 0.07], side: [0.34, 0.21, 0.15], belly: [0.72, 0.56, 0.42], dark: [0.055, 0.03, 0.03], bars: 0.6, scales: 0.8, skull: 0.3 }, stride: 0.17 }; };
/** Oudenodon, a plant eater without tusks from the same large branch as our own ancestors: a horny beak, a big, broad skull and a barrel of a body with a stub of a tail. */
const oudenodon = (): Plan => {
  const H = 0.252, J = H + 0.07; return {
    neck: H, chest: 0.13, hip: -0.27, jaw: J, low: -0.225,
    wide: line([-0.5, 0.005], [-0.43, 0.018], [-0.35, 0.05], [-0.25, 0.088], [-0.1, 0.122], [0.04, 0.12], [0.14, 0.092], [0.2, 0.072], [H, 0.088], [0.3, 0.102], [0.37, 0.084], [0.42, 0.06], [0.465, 0.046], [0.488, 0.034], [0.497, 0.02], [0.5, 0.01]), up: line([-0.5, 0.006], [-0.43, 0.02], [-0.35, 0.052], [-0.24, 0.085], [-0.06, 0.1], [0.1, 0.09], [0.19, 0.066], [H, 0.068], [0.33, 0.078], [0.4, 0.073], [0.45, 0.062], [0.48, 0.045], [0.494, 0.027], [0.5, 0.01]), down: line([-0.5, 0.006], [-0.43, 0.02], [-0.35, 0.055], [-0.24, 0.1], [-0.06, 0.125], [0.08, 0.112], [0.17, 0.076], [H, 0.066], [0.34, 0.07], [0.42, 0.07], [0.465, 0.068], [0.485, 0.054], [0.495, 0.034], [0.5, 0.012]),
    mid: line([-0.5, -0.07], [-0.4, -0.032], [-0.25, 0], [0.08, 0], [0.2, 0.012], [0.32, 0.018], [0.5, -0.012]), box: line([-0.3, 2], [0, 2.2], [0.25, 2.3], [0.42, 2.4], [0.5, 2.4]), lip: (z) => lerp(-0.004, -0.02, smooth(J, 0.42, z)) - 0.02 * smooth(0.45, 0.49, z),
    eye: { at: [0.06, 0.054, 0.392], r: 0.0152, look: [0.86, 0.34, 0.38], iris: [0.4, 0.26, 0.1] }, nostril: [0.033, 0.022, 0.474], teeth: [], row: 0.86, beak: 0.435,
    arm: { root: [0.088, -0.05, 0.125], joint: [0.148, -0.105, 0.085], end: [0.126, -0.198, 0.13], thick: [0.046, 0.035, 0.0275], foot: { long: 0.036, wide: 0.0285, toes: [0.74, 0.92, 1, 0.94, 0.76], way: 0.16, claw: 0.018 } }, leg: { root: [0.066, -0.05, -0.27], joint: [0.112, -0.115, -0.225], end: [0.098, -0.198, -0.285], thick: [0.049, 0.036, 0.027], foot: { long: 0.038, wide: 0.028, toes: [0.7, 0.9, 1, 0.98, 0.78], way: 0.18, claw: 0.017 } },
    skin: { back: [0.16, 0.125, 0.09], side: [0.3, 0.24, 0.17], belly: [0.44, 0.37, 0.27], dark: [0.055, 0.045, 0.035], bars: 0.12, scales: 0, skull: 0.2 }, supple: 0.4, stride: 0.3,
  };
};
export type FolkKind = 'claudiosaurus' | 'barasaurus' | 'acerosodontosaurus' | 'oudenodon';
export type RiftKind = FolkKind | 'coelurosauravus' | 'youngcoelurosauravus' | 'theriodont' | 'hovasaurus' | 'younghovasaurus' | 'thadeosaurus' | 'youngthadeosaurus';
const PLAN: Record<RiftKind, () => Plan> = { claudiosaurus, barasaurus, acerosodontosaurus, oudenodon, coelurosauravus: () => coelurosauravus(0), youngcoelurosauravus: () => coelurosauravus(1), theriodont, hovasaurus: () => tangasaur(0, true), younghovasaurus: () => tangasaur(1, true), thadeosaurus: () => tangasaur(0, false), youngthadeosaurus: () => tangasaur(1, false) };
export const RIFT_COAT: Record<RiftKind, Coat> = { claudiosaurus: { scales: 200, blotch: [26, 0.4], roughness: 0.42, rim: 0.2 }, barasaurus: { scales: 110, blotch: [20, 0.5], roughness: 0.4, rim: 0.2 }, acerosodontosaurus: { scales: 190, blotch: [20, 0.4], roughness: 0.55, rim: 0.16 }, oudenodon: { blotch: [11, 0.3], roughness: 0.72, rim: 0.1 }, coelurosauravus: { scales: 170, blotch: [26, 0.34], roughness: 0.58, rim: 0.2 }, youngcoelurosauravus: { scales: 120, blotch: [22, 0.34], roughness: 0.56, rim: 0.2 }, theriodont: { blotch: [15, 0.3], roughness: 0.66, rim: 0.12 }, hovasaurus: { scales: 190, blotch: [24, 0.36], roughness: 0.44, rim: 0.2 }, younghovasaurus: { scales: 130, blotch: [18, 0.36], roughness: 0.42, rim: 0.2 }, thadeosaurus: { scales: 200, blotch: [26, 0.34], roughness: 0.6, rim: 0.16 }, youngthadeosaurus: { scales: 140, blotch: [20, 0.34], roughness: 0.58, rim: 0.16 } };
/** The one you play stands out a little more than the others, also in the shade and against dark bark. */
export const played = (k: RiftKind): Coat => ({ ...RIFT_COAT[k], rim: 0.5, lift: 0.14 });
export class RiftHide extends BeastHide {
  constructor(kind: RiftKind, detail = 1) {
    super(PLAN[kind](), detail); if (!kind.endsWith('coelurosauravus')) return; const P = this.plan, head = this.id('head'), y = kind === 'coelurosauravus' ? 1 : 0.55, H = P.neck, W = P.wide(H + 0.02), C = P.skin;
    // The crest: a wing of bone behind each cheek, with five hollow horns along its edge. Its parietal, in the middle, is rough but bears none.
    const edge = (u: number): P3 => [W * lerp(0.62, 1.22, Math.sin(u * 1.9)) * lerp(0.9, 1, y), P.mid(H) + lerp(0.021, -0.012, u) * lerp(1.1, 1, y), H + 0.008 - 0.026 * y * Math.sin(0.5 + u * 2.1)]; both((q) => {
      this.sheet(10, 4, (u, v) => { const e = edge(u), z = H + 0.022; return [q * lerp(W * 0.8 * (0.6 + 0.4 * Math.sin(0.4 + u * 2)), e[0], v), lerp(P.mid(H) + lerp(0.017, -0.006, u), e[1], v), lerp(z, e[2], v)]; }, (u, v) => ({ color: mix3(mix3(C.back, C.dark, 0.4), [0.56, 0.27, 0.1], 0.75 * smooth(0.35, 0.95, v) * (0.65 + 0.35 * Math.sin(u * 30))), thin: 0.1, bone: 0.5 }), head);
      for (let i = 0; i < 5; i++) { const u = (i + 0.35) / 4.8, e = edge(u), long = (0.0125 + 0.005 * Math.sin(u * 2.6)) * y, out: P3 = [q * (e[0] + long * 0.5 * Math.sin(0.3 + u * 1.5)), e[1] + long * lerp(0.75, -0.25, u), e[2] - long * 0.85], r0 = 0.0033 * lerp(0.8, 1, y); this.sheet(6, 8, (a, b) => { const r = r0 * (1 - a) ** 0.8, w = b * TAU; return [lerp(q * e[0], out[0], a) + Math.cos(w) * r, lerp(e[1], out[1], a) + Math.sin(w) * r, lerp(e[2] + 0.002, out[2], a)]; }, (a) => ({ color: mix3([0.4, 0.22, 0.1], [0.74, 0.62, 0.42], a) }), head); }
    });
  }
}

/** How long each rod of the wing is, as a share of the whole animal: the first is short, the eighth or ninth the longest, 16 cm in a grown one, and behind them they get shorter again. */
const RODS = 29, LONG = (i: number) => (i < 8.5 ? lerp(1.5, 16, Math.sin((Math.PI / 2) * (i / 8.5)) ** 0.9) : lerp(16, 3.6, ((i - 8.5) / (RODS - 9.5)) ** 1.15)) / 42;
/** The wing of one glider: 29 thin rods a side, jointed to the belly ribs low on the flank, with skin between them. It is drawn apart from the body, as it opens like a fan. */
export class Wings {
  readonly mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private readonly m: number; private v = new THREE.Vector3();
  /** `bare`: when it rises to 1, the skin between the rods thins out, and only they are left. */ constructor(low = false, bare?: any) {
    const M = (this.m = low ? 5 : 9), n = RODS * (M + 1) * 2, g = new THREE.BufferGeometry(), at = new Float32Array(n * 2), idx: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    for (let s = 0; s < 2; s++) for (let i = 0; i < RODS; i++) for (let j = 0; j <= M; j++) { const o = (s * RODS + i) * (M + 1) + j; at[o * 2] = i; at[o * 2 + 1] = j / M; if (i < RODS - 1 && j < M) { const a = o, b = o + 1, c = o + M + 1, d = c + 1; if (s) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } }
    g.setAttribute('position', this.pos); g.setAttribute('fan', new THREE.BufferAttribute(at, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.55 }), f = attribute('fan', 'vec2') as any, i = f.x, v = f.y, rod = smoothstep(0.2, 0.06, i.fract().sub(0.5).abs().oneMinus().sub(0.5)) as any;
    // Bars and a pale edge, like the wings of the flying dragon lizards of today: our guess, as no fossil keeps a colour.
    const arc = v.mul(3.1).add(i.mul(0.05)).add(i.mul(0.9).sin().mul(0.06)) as any, band = smoothstep(0.2, 0.55, arc.mul(6.283).sin()) as any, spots = smoothstep(0.72, 0.9, i.mul(1.9).sin().mul(v.mul(27).add(i).sin())) as any, warm = mix(vec3(0.5, 0.11, 0.02), vec3(0.72, 0.33, 0.06), v) as any, skin = mix(mix(warm, vec3(0.035, 0.018, 0.016), band.mul(0.92)), vec3(0.85, 0.62, 0.28), spots.mul(0.6).mul(band.oneMinus())), rim = smoothstep(0.9, 0.98, v), col = mix(mix(skin, vec3(0.78, 0.5, 0.2), rim.mul(0.7)), vec3(0.16, 0.07, 0.03), rod.mul(0.6)).mul(mix(float(0.55), float(1), smoothstep(0, 0.16, v))) as any;
    const N = normalWorld as any, V = cameraPosition.sub(positionWorld).normalize() as any, sunny = N.dot(SUNLIT.way) as any, behind = sunny.mul(N.dot(V)).lessThan(0).select(sunny.abs(), float(0)) as any; m.colorNode = vec4(col, 1); m.emissiveNode = col.mul(behind.mul(SUNLIT.on).mul(1.5).mul(rod.mul(0.6).oneMinus())); m.normalNode = (cameraViewMatrix as any).mul(vec4(N.add(vec3(0, 0, 0)), 0)).xyz.normalize();
    if (bare) { (m as any).maskNode = rod.greaterThan(0.35).or(stays(bare)); m.colorNode = vec4(mix(col, vec3(0.62, 0.56, 0.45).mul(0.9), bare), 1); }
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  /** `open`: 0 folded along the sides, 1 spread. `cup`: how far it is braced against the air. */
  pose(b: Beast, open: number, cup: number, flutter: number, t: number): void {
    const { m: M, v, pos } = this, s = b.stance, P = b.hide.plan, p = pos.array as Float32Array, ids = ['loin', 'ribs', 'chest'].map((n) => b.hide.id(n)), from = P.chest - 0.018, to = P.hip + 0.028, O = smooth(0, 1, open), D = new THREE.Vector3(), R = new THREE.Vector3();
    for (let k = 0; k < 2; k++) { const q = k ? -1 : 1; for (let i = 0; i < RODS; i++) {
      const u = i / (RODS - 1), z = lerp(from, to, u), w = P.wide(z) * 0.93, y = P.mid(z) - P.down(z) * 0.42, x = clamp((z - b.hide.spots[7]) / (P.chest - b.hide.spots[7])) * 2, one = Math.min(1, Math.floor(x)); s.on(ids[one], [q * w, y, z], R); s.on(ids[one + 1], [q * w, y, z], v); R.lerp(v, x - one);
      const fan = i < 8.5 ? lerp(0.62, 0.14, i / 8.5) : lerp(0.14, -0.9, (i - 8.5) / (RODS - 9.5)), way = lerp(-1.53 + 0.05 * u, fan, O), lift = lerp(0.1 - 0.16 * u, 0.13 - 0.1 * u, O), L = LONG(i) * lerp(0.94, 1, O), c = Math.cos(way), a = Math.sin(way); D.set(q * c * Math.cos(lift), Math.sin(lift), a * Math.cos(lift));
      for (let j = 0; j <= M; j++) { const f = j / M, r = L * f, bow = f * f * L, o = ((k * RODS + i) * (M + 1) + j) * 3, sag = Math.sin(Math.PI * f) * O; v.copy(R).addScaledVector(D, r); v.z -= bow * 0.16 * O; v.y += (0.05 * sag * L * 2 - 0.12 * bow) * (1 - cup) + cup * (0.34 * bow - 0.02 * sag) + O * 0.005 * flutter * f * f * Math.sin(t * 31 + i * 0.9 + f * 4); v.x += q * (1 - O) * (0.006 + 0.006 * f - 0.000 * i); v.y += (1 - O) * (0.0009 * (RODS - i) + 0.01 * Math.sin(Math.PI * f));
        v.applyQuaternion(s.aim).multiplyScalar(s.length).add(s.place); p[o] = v.x; p[o + 1] = v.y; p[o + 2] = v.z; } } }
    pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}

/** How one glider is held: on a stem, on the ground or in the air. */
export interface Hang { /** On a stem: the angle round it, how wide it is there, which way the head points (0 up), and how far it has come along it. */ stem?: { a: number; r: number; facing: number; ax: number; az: number; h: number }; x: number; y: number; z: number; yaw: number; pitch: number; bank: number; speed: number; open: number; flare: number; jaw: number; look?: number; nod?: number; down?: number; swim?: boolean; falls?: boolean }
export class GliderArt {
  readonly beast: Beast; readonly wings: Wings; private herd: Herd; private i: number; private t: number; private was = { x: 0, a: 0 }; private turn = new THREE.Quaternion(); private place = new THREE.Vector3(); private fresh = true; private gone = true; private edge = 0;
  constructor(hide: RiftHide, herd: Herd, i: number, low: boolean) { this.beast = new Beast(hide, i * 0.37); this.herd = herd; this.i = i; this.t = i * 3.1; this.wings = new Wings(low); this.wings.mesh.visible = false; }
  hide(): void { if (!this.gone) { this.herd.hide(this.i); this.wings.mesh.visible = false; this.gone = this.fresh = true; } }
  show(dt: number, L: number, o: Hang, ground: (x: number, z: number) => number): void {
    const b = this.beast, s = b.stance, M = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(); s.length = L; this.t += dt;
    if (o.stem) { // It walks on a sheet that is wrapped round the stem: along it is the way up, and across it the way round.
      const { a, r, facing, ax, az, h } = o.stem; if (this.fresh) this.was = { x: 0, a }; this.was.x -= Math.atan2(Math.sin(a - this.was.a), Math.cos(a - this.was.a)) * r; this.was.a = a; const vx = this.was.x, bark = (x: number) => Math.sqrt(Math.max(r * r - (x - vx) ** 2, r * r * 0.04)) - r; if (this.fresh) b.put(vx, 0, h, -facing); b.update(dt, { speed: o.speed / L, land: 1, jaw: o.jaw, nod: o.nod ?? 0, look: o.look ?? 0, crouch: 0.35, down: o.down ?? 0, at: { x: vx, y: 0, z: h, yaw: -facing } }, bark);
      const up = at.set(ax, 1, az).normalize().clone(), out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); out.addScaledVector(up, -out.dot(up)).normalize(); const side = new THREE.Vector3().crossVectors(out, up); q.setFromRotationMatrix(M.makeBasis(side, out, up)); at.set(b.x - vx, b.y, b.z - h).applyQuaternion(q).add(new THREE.Vector3(o.x, o.y, o.z)); s.aim.premultiply(q);
    } else { const air = o.open > 0.3 && !o.swim; if (this.fresh) b.put(o.x, o.y, o.z, o.yaw); b.update(dt, { speed: air ? 0.1 : o.speed / L, land: air || o.swim ? 0 : 1, soar: air ? 1 : 0, turn: air ? -o.bank * 0.7 : 0, jaw: o.jaw, nod: air ? clamp(-o.pitch * 0.9, -0.5, 0.9) : o.nod ?? 0, look: o.look ?? 0, down: o.down ?? 0, at: { x: o.x, y: o.y, z: o.z, yaw: o.yaw } }, ground); at.copy(s.place); if (air) { at.set(o.x, o.y, o.z); s.aim.setFromEuler(new THREE.Euler(-o.pitch - o.flare * 0.35, o.yaw, o.bank * 0.72 + (o.falls ? 0.9 * Math.sin(this.t * 13) : 0), 'YXZ')); } }
    b.prints.length = 0; // From air to stem and back it passes over in a moment instead of jumping there.
    const swap = !!o.stem !== this.edge > 0.5; if (swap && !this.fresh) this.mix = 1; this.edge = o.stem ? 1 : 0; this.mix = Math.max(0, this.mix - dt * 5); if (this.mix > 0) { const k = smooth(0, 1, this.mix); s.aim.slerp(this.turn, k); at.lerp(this.place, k * 0.5); } this.turn.copy(s.aim); this.place.copy(at); s.place.copy(at);
    this.herd.show(this.i, s, 1.35); this.wings.pose(b, o.open, o.flare, o.stem ? 0 : 1, this.t); this.wings.mesh.visible = true; this.fresh = this.gone = false;
  }
  private mix = 0;
}
