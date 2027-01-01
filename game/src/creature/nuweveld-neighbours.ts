import { lerp, smooth } from '../core/noise.ts';
import { egg, rod } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import { row, type Leg, type Plan } from './redbed-beasts.ts';
import { oudenodon, theriodont } from './rift-plans.ts';

/** The other neighbours of the burrow town. What is known of each, and what we chose, is in data/nuweveld.ts. Colours are ours. */
const wiggle = (i: number) => 0.8 + 0.3 * Math.abs(Math.sin(i * 2.4));
const stout = (l: Leg, k: number, hand = 1): Leg => ({ ...l, thick: l.thick.map((t) => t * k) as Leg['thick'], foot: { ...l.foot, wide: l.foot.wide * k * hand, long: l.foot.long * (1 + (k - 1) * 0.4), claw: l.foot.claw * hand } });
/**
 * Scyllacerta: a slim reptile, about 9 cm from its snout to its hip in the skeletons that were found, with a large, smooth head and large eyes. The length of its tail and toes follows relatives such as Youngina.
 * `y` is 1 for a young one, whose larger head and eye are our guess.
 */
export const scyllacerta = (y: number): Plan => {
  const H = lerp(0.372, 0.342, y), J = H + 0.012, big = lerp(1, 1.16, y), chest = lerp(0.292, 0.268, y), hip = lerp(0.062, 0.07, y); return {
    neck: H, chest, hip, jaw: J, low: -0.062,
    wide: line([-0.5, 0.0024], [-0.47, 0.0034], [-0.3, 0.0048], [-0.1, 0.0086], [hip - 0.055, 0.0135], [hip, 0.0205], [lerp(hip, chest, 0.5), 0.0325], [chest - 0.01, 0.0285], [chest + 0.032, 0.0172], [H - 0.008, 0.0205 * big], [H + 0.018, 0.0262 * big], [H + 0.045, 0.0235 * big], [0.452, 0.0148 * big], [0.48, 0.0086 * big], [0.494, 0.0054], [0.5, 0.0018]),
    up: line([-0.5, 0.0024], [-0.47, 0.0034], [-0.3, 0.0048], [-0.1, 0.0086], [hip - 0.055, 0.0135], [hip, 0.0175], [lerp(hip, chest, 0.5), 0.0205], [chest, 0.0188], [chest + 0.035, 0.0138], [H, 0.0172 * big], [H + 0.03, 0.0195 * big], [0.452, 0.0148 * big], [0.48, 0.0082 * big], [0.494, 0.005], [0.5, 0.0018]),
    down: line([-0.5, 0.0024], [-0.47, 0.0034], [-0.3, 0.0048], [-0.1, 0.0086], [hip - 0.055, 0.0138], [hip, 0.0188], [lerp(hip, chest, 0.5), 0.0245], [chest, 0.0205], [chest + 0.035, 0.0138], [H, 0.0142 * big], [0.44, 0.0112 * big], [0.482, 0.0064 * big], [0.5, 0.0018]),
    mid: line([-0.5, -0.05], [-0.25, -0.032], [hip - 0.06, -0.003], [hip, 0], [chest, 0.003], [H - 0.01, 0.013], [0.44, 0.0135], [0.5, 0.005]), box: line([-0.2, 2], [0.1, 2.1], [H, 2.35], [0.5, 2.3]), lip: (z) => 0.0062 - 0.0028 * smooth(J, 0.5, z) - 0.0007 * Math.sin((z - J) * 46),
    eye: { at: [0.0188 * big, 0.0222 * lerp(1, 1.06, y), 0.436], r: lerp(0.0094, 0.0118, y), look: [0.92, 0.3, 0.24], iris: [0.74, 0.48, 0.1] }, nostril: [0.0048, 0.0112, 0.4915], teeth: row(17, J + 0.012, 0.496, (t) => 0.0021 * wiggle(t * 17), 0.3), row: 0.86,
    arm: { root: [0.0235, -0.006, chest - 0.006], joint: [0.0575, -0.017, chest - 0.026], end: [0.066, -0.052, chest + 0.006], thick: [0.0102, 0.0078, 0.0055], foot: { long: 0.03, wide: 0.0068, toes: [0.52, 0.78, 0.98, 1.06, 0.66], way: 0.32, claw: 0.0068 } },
    leg: { root: [0.0185, -0.006, hip], joint: [0.063, -0.014, hip + 0.028], end: [0.07, -0.052, hip - 0.014], thick: [0.0128, 0.0092, 0.006], foot: { long: 0.042, wide: 0.0072, toes: [0.42, 0.66, 0.9, 1.12, 0.74], way: 0.46, claw: 0.0068 } },
    skin: { back: [0.26, 0.185, 0.1], side: [0.43, 0.315, 0.175], belly: [0.78, 0.69, 0.5], dark: [0.1, 0.062, 0.036], bars: 0.85, scales: 0.85, skull: 0.25 }, supple: 1.45, stride: 0.24,
    // A pale stripe down each side, so that the group can be told from the ground and its members from each other.
    mark: (p, n, was, head) => { const e = Math.abs(p[1] - lerp(0.0075, 0.019, smooth(0.25, H, p[2]))) < 0.0035 && p[2] > -0.3 && n[1] < 0.95 && Math.abs(p[0]) > 0.004 ? 0.7 * (1 - head * 0.5) : 0; return { ...was, color: [lerp(was.color[0], 0.8, e), lerp(was.color[1], 0.66, e), lerp(was.color[2], 0.4, e)] }; },
  };
};
/** Tropidostoma, which gives these rocks their name: a stout, tusked relative of Oudenodon, with a tall snout. */
export const tropidostoma = (): Plan => {
  const t = oudenodon(), H = t.neck, head = (z: number) => smooth(H - 0.02, H + 0.05, z); return { ...t, low: -0.208,
    wide: (z) => t.wide(z) * lerp(0.98, 0.94, head(z)), up: (z) => t.up(z) * lerp(0.98, 1.06, head(z)) * (1 + 0.14 * smooth(0.36, 0.43, z) * smooth(0.5, 0.47, z)), down: (z) => t.down(z) * lerp(0.98, 1, head(z)), lip: (z) => t.lip(z) - 0.012 * smooth(0.385, 0.42, z) * smooth(0.452, 0.44, z),
    eye: { at: [0.0575, 0.0555, 0.386], r: 0.0142, look: [0.86, 0.34, 0.38], iris: [0.5, 0.31, 0.09] }, arm: { ...stout(t.arm, 0.98), end: [0.126, -0.18, 0.13] }, leg: { ...stout(t.leg, 0.96), end: [0.098, -0.18, -0.285] },
    skin: { back: [0.2, 0.115, 0.07], side: [0.37, 0.235, 0.15], belly: [0.52, 0.39, 0.27], dark: [0.1, 0.066, 0.046], bars: 0.5, scales: 0, skull: 0.18 }, supple: 0.5, stride: 0.29 };
};
/** Microwhaitsia: a middle-sized hunter with an 18 cm skull, a broad snout and few teeth behind its stabbing ones. Only skulls are known, so its body is that of relatives. */
export const microwhaitsia = (): Plan => {
  const t = theriodont(), H = t.neck, all = (z: number) => lerp(0.86, 0.96, smooth(H - 0.04, H + 0.03, z)); return { ...t, low: -0.19, hollow: 0.478,
    wide: (z) => t.wide(z) * all(z) * (1 + 0.12 * smooth(H - 0.02, H + 0.03, z) + 0.16 * smooth(0.42, 0.47, z)), up: (z) => t.up(z) * all(z) * (1 - 0.12 * smooth(0.37, 0.46, z)), down: (z) => t.down(z) * all(z) * (1 - 0.08 * smooth(0.4, 0.47, z)),
    eye: { at: [0.0405, 0.0485, 0.396], r: 0.0094, look: [0.82, 0.28, 0.5], iris: [0.58, 0.56, 0.16] }, nostril: [0.0135, 0.0255, 0.4945], teeth: [...row(2, 0.428, 0.442, () => 0.0055, 0.36), [0.4575, 0.0235, 0.005], ...row(5, 0.472, 0.496, () => 0.0095, 0.28)],
    arm: { ...stout(t.arm, 0.9), joint: [0.07, -0.084, 0.15], end: [0.06, -0.17, 0.188] }, leg: { ...stout(t.leg, 0.92), joint: [0.06, -0.088, -0.076], end: [0.052, -0.17, -0.128] },
    skin: { back: [0.15, 0.13, 0.1], side: [0.29, 0.25, 0.19], belly: [0.54, 0.47, 0.35], dark: [0.095, 0.08, 0.065], bars: 0.8, scales: 0, skull: 0.1 }, supple: 1, stride: 0.34 };
};
/** Lophorhinus: a small burnetiamorph, known from the front half of one skull with a crest along the snout. The knobs over its eyes and behind are those of relatives such as Lobalopex, and so is its body. */
export const lophorhinus = (): Plan => {
  const t = theriodont(), H = t.neck, all = (z: number) => lerp(0.88, 1, smooth(H - 0.04, H + 0.03, z)); return { ...t, low: -0.196,
    wide: (z) => t.wide(z) * all(z), up: (z) => t.up(z) * all(z) * 0.98, down: (z) => t.down(z) * all(z), eye: { at: [0.0405, 0.049, 0.392], r: 0.0116, look: [0.9, 0.22, 0.36], iris: [0.7, 0.42, 0.1] }, nostril: [0.011, 0.0265, 0.4945], teeth: [...row(6, 0.392, 0.44, () => 0.0052, 0.34), [0.4565, 0.0225, 0.0044], ...row(5, 0.47, 0.496, () => 0.0085, 0.28)],
    arm: { ...stout(t.arm, 0.86), joint: [0.07, -0.09, 0.15], end: [0.06, -0.178, 0.188] }, leg: { ...stout(t.leg, 0.88), joint: [0.06, -0.094, -0.076], end: [0.052, -0.178, -0.128] },
    brawn: (h, body) => { const head = h.id('head'), y = (z: number) => t.mid(z) + t.up(z) * 0.98; // a low crest along the snout, a lump over each eye, and a pair of knobs at the back of the head
      body.add(rod([0, y(0.43) + 0.001, 0.415], [0, y(0.475) - 0.001, 0.476], 0.0085, 0.0065, [1, 0, 0], 0.5), head, 0.007).add(egg([0, y(0.4) + 0.003, 0.392], [0.011, 0.0105, 0.016]), head, 0.01);
      both((q) => { body.add(egg([q * 0.031, y(0.395) + 0.0005, 0.394], [0.0125, 0.0115, 0.0185]), head, 0.006).add(egg([q * 0.0345, y(0.34) - 0.008, 0.336], [0.0135, 0.0145, 0.0165]), head, 0.007); }); },
    skin: { back: [0.21, 0.125, 0.085], side: [0.38, 0.25, 0.17], belly: [0.6, 0.48, 0.35], dark: [0.11, 0.07, 0.05], bars: 0.7, scales: 0, skull: 0.25 }, supple: 0.9, stride: 0.35 };
};
/** Pareiasaurus nasicornis, about 2.5 m: a barrel on pillars, with broad flanges at its cheeks that point backwards, bosses on its jaw and snout, and lumps of bone in its skin. */
export const pareiasaurus = (): Plan => {
  const H = 0.308, J = 0.348; return {
    neck: H, chest: 0.17, hip: -0.212, jaw: J, low: -0.25, hollow: 0.47, cheeks: 0.04,
    wide: line([-0.5, 0.0035], [-0.44, 0.012], [-0.36, 0.03], [-0.29, 0.064], [-0.2, 0.108], [-0.05, 0.146], [0.08, 0.142], [0.18, 0.108], [0.25, 0.074], [H - 0.008, 0.072], [0.345, 0.088], [0.39, 0.08], [0.43, 0.067], [0.465, 0.056], [0.487, 0.042], [0.497, 0.024], [0.5, 0.008]), up: line([-0.5, 0.004], [-0.44, 0.013], [-0.36, 0.032], [-0.28, 0.072], [-0.16, 0.104], [0.02, 0.116], [0.15, 0.108], [0.23, 0.076], [H, 0.056], [0.36, 0.06], [0.42, 0.056], [0.46, 0.05], [0.485, 0.038], [0.496, 0.022], [0.5, 0.006]), down: line([-0.5, 0.004], [-0.44, 0.013], [-0.36, 0.034], [-0.28, 0.084], [-0.14, 0.13], [0.02, 0.142], [0.14, 0.124], [0.22, 0.086], [H, 0.06], [0.36, 0.06], [0.44, 0.054], [0.48, 0.042], [0.494, 0.023], [0.5, 0.006]),
    mid: line([-0.5, -0.085], [-0.4, -0.046], [-0.28, -0.008], [-0.1, 0], [0.1, 0], [0.2, -0.012], [0.3, -0.03], [0.4, -0.046], [0.5, -0.064]), box: line([-0.3, 2], [0, 2.15], [0.3, 2.3], [0.5, 2.5]), lip: (z) => lerp(-0.05, -0.0715, smooth(J, 0.5, z)),
    eye: { at: [0.0705, -0.0125, 0.404], r: 0.0098, look: [0.9, 0.3, 0.3], iris: [0.36, 0.23, 0.09] }, nostril: [0.033, -0.04, 0.487], teeth: row(13, J + 0.03, 0.494, () => 0.0066, 0.42), row: 0.84,
    arm: { root: [0.102, -0.05, 0.155], joint: [0.165, -0.115, 0.118], end: [0.138, -0.216, 0.158], thick: [0.053, 0.041, 0.033], foot: { long: 0.03, wide: 0.032, toes: [0.78, 0.94, 1, 0.94, 0.74], way: 0.22, claw: 0.017 } }, leg: { root: [0.083, -0.05, -0.205], joint: [0.132, -0.124, -0.166], end: [0.115, -0.216, -0.216], thick: [0.056, 0.042, 0.033], foot: { long: 0.032, wide: 0.031, toes: [0.76, 0.94, 1, 0.94, 0.74], way: 0.24, claw: 0.016 } },
    brawn: (h, body, along) => { const head = h.id('head'), at = (x: number, z: number): P3 => [x, -0.012, z]; void at;
      // The cheek flange, its knobbed hind edge, the boss under the jaw, and the two on the snout.
      both((q) => { body.add(rod([q * 0.06, -0.04, 0.385], [q * 0.1, -0.066, 0.335], 0.046, 0.04, [q, 0.1, 0.55], 0.42), head, 0.024); for (const [x, y, z, r] of [[0.102, -0.028, 0.316, 0.0115], [0.113, -0.05, 0.308, 0.0125], [0.114, -0.075, 0.309, 0.0125], [0.104, -0.098, 0.318, 0.0115]]) body.add(egg([q * x, y, z], [r, r, r * 1.3]), head, 0.006); body.add(egg([q * 0.052, -0.115, 0.39], [0.0125, 0.02, 0.0135]), head, 0.008).add(egg([q * 0.021, -0.016, 0.474], [0.0105, 0.0115, 0.0115]), head, 0.006).add(egg([q * 0.058, 0.0085, 0.402], [0.015, 0.0075, 0.018]), head, 0.008); });
      // Bony lumps down the back: a row along the middle and one on each side.
      for (let i = 0; i < 17; i++) { const z = 0.235 - i * 0.031, up = h.plan.mid(z) + h.plan.up(z), w = h.plan.wide(z); if (z > 0.27) continue; const s = 0.0105 * smooth(-0.44, -0.2, z) + 0.004; body.add(egg([0, up, z], [s, s * 0.62, s * 1.15]), along, 0.005); both((q) => body.add(egg([q * w * 0.56, h.plan.mid(z) + h.plan.up(z) * 0.86, z - 0.014], [s * 1.05, s * 0.66, s * 1.15]), along, 0.005)); } },
    skin: { back: [0.15, 0.125, 0.1], side: [0.27, 0.225, 0.175], belly: [0.4, 0.34, 0.26], dark: [0.095, 0.08, 0.064], bars: 0.1, scales: 0, skull: 0.5 }, supple: 0.35, stride: 0.24,
  };
};
/** Rhinesuchus: a big, flat-headed amphibian with its eyes on top of its head, about 2 m long as we draw it. */
export const rhinesuchus = (): Plan => {
  const H = 0.29, J = H + 0.004; return {
    neck: H, chest: 0.215, hip: -0.1, jaw: J, low: -0.078,
    wide: line([-0.5, 0.003], [-0.38, 0.011], [-0.24, 0.027], [-0.11, 0.05], [0.03, 0.079], [0.16, 0.082], [0.24, 0.074], [H, 0.082], [H + 0.03, 0.086], [0.38, 0.07], [0.44, 0.052], [0.474, 0.041], [0.49, 0.029], [0.5, 0.008]), up: line([-0.5, 0.005], [-0.38, 0.023], [-0.24, 0.037], [-0.1, 0.045], [0.05, 0.05], [0.18, 0.045], [H, 0.032], [0.35, 0.025], [0.43, 0.018], [0.475, 0.015], [0.492, 0.01], [0.5, 0.004]), down: line([-0.5, 0.005], [-0.38, 0.02], [-0.24, 0.033], [-0.1, 0.044], [0.05, 0.052], [0.19, 0.044], [H, 0.034], [0.37, 0.027], [0.45, 0.019], [0.485, 0.012], [0.5, 0.004]),
    mid: line([-0.5, -0.02], [-0.3, -0.006], [-0.1, 0], [0.2, 0], [0.4, -0.002], [0.5, -0.008]), box: line([-0.2, 2], [0.1, 2.3], [H, 2.9], [0.5, 2.6]), lip: (z) => -0.0095 + 0.003 * smooth(J, 0.48, z) + 0.002 * Math.sin((z - J) * 34),
    eye: { at: [0.0315, 0.0262, 0.366], r: 0.0094, look: [0.42, 0.88, 0.2], iris: [0.56, 0.44, 0.14] }, nostril: [0.0225, 0.0065, 0.478], teeth: [...row(30, J + 0.02, 0.494, (t) => 0.0046 * wiggle(t * 30)), [0.478, 0.0098, 0.0022]], row: 0.91, fin: { from: -0.16, top: (t) => 0.014 * smooth(0, 0.35, t) * Math.sqrt(Math.max(0, Math.min(1, (1 - t) / 0.25))), low: () => 0 },
    arm: { root: [0.062, -0.017, 0.21], joint: [0.104, -0.028, 0.19], end: [0.118, -0.064, 0.214], thick: [0.0225, 0.017, 0.0132], foot: { long: 0.029, wide: 0.0155, toes: [0.7, 0.92, 1, 0.8], way: 0.46, claw: 0 } }, leg: { root: [0.04, -0.015, -0.1], joint: [0.088, -0.026, -0.08], end: [0.102, -0.064, -0.108], thick: [0.0225, 0.017, 0.013], foot: { long: 0.034, wide: 0.0155, toes: [0.58, 0.8, 1, 1, 0.76], way: 0.7, claw: 0 } },
    skin: { back: [0.115, 0.12, 0.085], side: [0.25, 0.25, 0.17], belly: [0.6, 0.56, 0.42], dark: [0.085, 0.085, 0.06], bars: 0.35, scales: 0, skull: 1 }, supple: 0.9, stride: 0.16,
  };
};
