import { lerp, smooth } from '../core/noise.ts';
import { type Coat } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import { BeastHide, row, type Leg, type Plan } from './redbed-beasts.ts';
import { oudenodon, theriodont } from './rift-plans.ts';

/** The animals of the drying valley at Nooitgedacht in South Africa, about 252 million years ago. What is known of each, and what we chose, is in data/karoo.ts. No skin of any of them has been found here, so bare hide and colours are ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const stout = (l: Leg, k: number, out = 1): Leg => ({ ...l, thick: l.thick.map((t) => t * k) as Leg['thick'], joint: [l.joint[0] * out, l.joint[1], l.joint[2]], end: [l.end[0] * out, l.end[1], l.end[2]], foot: { ...l.foot, wide: l.foot.wide * k, long: l.foot.long * (1 + (k - 1) * 0.4), claw: l.foot.claw * 1.15 } });
/** Inostrancevia africana. A long, deep snout, a massive chin, sabres with fine saw edges, and the stoutest forelegs of its kind. `y` is 1 for a small one: a larger eye, a shorter face and slimmer legs, our guess. */
const inostrancevia = (y: number): Plan => {
  const t = theriodont(), slim = lerp(1.26, 1, y), big = lerp(1, 1.1, y), H = t.neck, head = (z: number) => smooth(H - 0.04, H + 0.02, z), deep = (z: number) => lerp(1.07, 1, y) * (1 + (big - 1) * head(z)); return { ...t, low: t.low * lerp(1, 0.97, y),
    wide: (z) => t.wide(z) * lerp(1.06, 1, y) * (1 + (big - 1) * head(z)) * (1 + 0.12 * smooth(0.43, 0.47, z)), up: (z) => t.up(z) * deep(z) * (1 + 0.16 * smooth(0.4, 0.46, z) * smooth(0.5, 0.485, z)), down: (z) => t.down(z) * deep(z) * (1 + 0.24 * smooth(0.43, 0.462, z) * smooth(0.5, 0.484, z)),
    eye: { at: [0.0405 * big, 0.059 * lerp(1, 1.03, y), 0.386], r: lerp(0.0078, 0.0112, y), look: [0.88, 0.22, 0.42], iris: [0.72, 0.5, 0.1] }, nostril: [0.0125, 0.037, 0.4945],
    teeth: [...row(4, 0.4, 0.436, () => 0.0058, 0.3), [0.455, lerp(0.044, 0.026, y), lerp(0.0064, 0.0046, y)], ...row(4, 0.471, 0.496, () => lerp(0.0165, 0.012, y), 0.24)], arm: stout(t.arm, slim * lerp(1.1, 1, y)), leg: stout(t.leg, slim * 0.96),
    skin: y ? { back: [0.17, 0.115, 0.075], side: [0.33, 0.235, 0.15], belly: [0.5, 0.4, 0.28], dark: [0.05, 0.034, 0.025], bars: 0.75, scales: 0, skull: 0.1 } : { back: [0.085, 0.066, 0.054], side: [0.2, 0.148, 0.105], belly: [0.37, 0.29, 0.21], dark: [0.028, 0.021, 0.018], bars: 0.5, scales: 0, skull: 0.1 }, supple: 0.75, stride: 0.34 };
};
/** Moschorhinus kitchingi: the cat-like hunter of these rocks, with a short, broad and massive snout and round sabres. */
const moschorhinus = (): Plan => {
  const t = theriodont(), H = t.neck; return { ...t, hollow: 0.474,
    wide: (z) => t.wide(z) * (1 + 0.18 * smooth(H - 0.03, H + 0.04, z) + 0.34 * smooth(0.4, 0.46, z)), up: (z) => t.up(z) * (1 - 0.1 * smooth(0.38, 0.46, z)), down: (z) => t.down(z) * (1 + 0.1 * smooth(0.4, 0.46, z)),
    eye: { at: [0.045, 0.051, 0.405], r: 0.0098, look: [0.76, 0.26, 0.58], iris: [0.56, 0.6, 0.16] }, nostril: [0.017, 0.026, 0.4945], teeth: [...row(3, 0.415, 0.438, () => 0.006, 0.36), [0.458, 0.033, 0.0066], ...row(5, 0.472, 0.496, () => 0.0125, 0.3)],
    arm: stout(t.arm, 1.14), leg: stout(t.leg, 1.06), skin: { back: [0.24, 0.15, 0.07], side: [0.42, 0.29, 0.14], belly: [0.62, 0.5, 0.32], dark: [0.07, 0.04, 0.022], bars: 0.9, scales: 0, skull: 0.12 }, supple: 0.95, stride: 0.35 };
};
/** Lystrosaurus maccaigi: a barrel on short, strong legs, and a face that drops almost straight down to a beak with two tusks. `y` is 1 for a young one. */
const lystrosaurus = (y: number): Plan => {
  const t = oudenodon(), H = 0.246, J = 0.322, big = lerp(1, 1.13, y), fat = lerp(1, 0.9, y); return { ...t, neck: H, jaw: J, low: -0.212,
    wide: line([-0.5, 0.004], [-0.45, 0.02], [-0.37, 0.056], [-0.25, 0.098 * fat], [-0.08, 0.134 * fat], [0.05, 0.128 * fat], [0.14, 0.095], [0.2, 0.074 * big], [H, 0.09 * big], [0.3, 0.1 * big], [0.36, 0.085 * big], [0.42, 0.062 * big], [0.465, 0.05 * big], [0.488, 0.039 * big], [0.497, 0.024], [0.5, 0.012]),
    up: line([-0.5, 0.005], [-0.45, 0.02], [-0.37, 0.054], [-0.25, 0.09], [-0.06, 0.107], [0.1, 0.095], [0.19, 0.07], [H, 0.078 * big], [0.32, 0.098 * big], [0.38, 0.105 * big], [0.42, 0.096 * big], [0.455, 0.074 * big], [0.48, 0.052], [0.494, 0.03], [0.5, 0.012]), down: line([-0.5, 0.005], [-0.45, 0.02], [-0.37, 0.058], [-0.25, 0.105 * fat], [-0.06, 0.13 * fat], [0.08, 0.116 * fat], [0.17, 0.08], [H, 0.066], [0.34, 0.068], [0.41, 0.072], [0.455, 0.078], [0.48, 0.068], [0.494, 0.042], [0.5, 0.014]),
    mid: line([-0.5, -0.06], [-0.4, -0.026], [-0.25, 0], [0.08, 0], [0.2, 0.01], [0.3, 0.012], [0.38, -0.004], [0.44, -0.036], [0.48, -0.064], [0.5, -0.07]), box: line([-0.3, 2], [0, 2.2], [0.25, 2.35], [0.42, 2.6], [0.5, 2.5]), lip: (z) => lerp(-0.016, -0.074, smooth(J, 0.47, z)) - 0.022 * smooth(0.462, 0.492, z),
    eye: { at: [lerp(0.063, 0.068, y), 0.066 * big, 0.392], r: lerp(0.0138, 0.0165, y), look: [0.84, 0.3, 0.44], iris: [0.42, 0.25, 0.09] }, nostril: [0.041, 0.03, 0.438], beak: 0.447, hollow: 0.455, teeth: [],
    arm: { root: [0.094, -0.054, 0.12], joint: [0.17, -0.1, 0.082], end: [0.145, -0.185, 0.126], thick: [0.05, 0.04, 0.032], foot: { long: 0.038, wide: 0.032, toes: [0.76, 0.93, 1, 0.95, 0.78], way: 0.2, claw: 0.021 } }, leg: { root: [0.072, -0.05, -0.28], joint: [0.122, -0.11, -0.232], end: [0.105, -0.185, -0.292], thick: [0.052, 0.039, 0.03], foot: { long: 0.04, wide: 0.03, toes: [0.72, 0.9, 1, 0.98, 0.8], way: 0.2, claw: 0.018 } },
    skin: y ? { back: [0.3, 0.2, 0.125], side: [0.45, 0.33, 0.22], belly: [0.5, 0.38, 0.26], dark: [0.12, 0.075, 0.05], bars: 0.3, scales: 0, warts: 0.5, skull: 0.15 } : { back: [0.25, 0.135, 0.075], side: [0.42, 0.26, 0.15], belly: [0.47, 0.33, 0.21], dark: [0.085, 0.046, 0.03], bars: 0.16, scales: 0, warts: 0.5, skull: 0.18 }, supple: 0.5, stride: 0.27 };
};
/** Daptocephalus leoniceps: the big plant eater of this hill, with a tall, steep skull, two long tusks and the bulk of a cow. */
const daptocephalus = (): Plan => {
  const t = oudenodon(); return { ...t, low: -0.235, hollow: 0.45,
    wide: line([-0.5, 0.004], [-0.43, 0.018], [-0.34, 0.052], [-0.24, 0.09], [-0.08, 0.122], [0.06, 0.12], [0.15, 0.096], [0.2, 0.08], [0.25, 0.102], [0.3, 0.106], [0.36, 0.08], [0.42, 0.056], [0.465, 0.044], [0.488, 0.033], [0.497, 0.02], [0.5, 0.01]), up: line([-0.5, 0.006], [-0.43, 0.022], [-0.34, 0.056], [-0.22, 0.09], [-0.04, 0.108], [0.1, 0.108], [0.19, 0.092], [0.25, 0.108], [0.31, 0.114], [0.38, 0.09], [0.44, 0.066], [0.48, 0.044], [0.494, 0.027], [0.5, 0.01]),
    mid: line([-0.5, -0.07], [-0.4, -0.032], [-0.25, 0], [0.08, 0.004], [0.2, 0.014], [0.32, 0.012], [0.42, -0.012], [0.5, -0.036]), lip: (z) => lerp(-0.012, -0.043, smooth(t.jaw, 0.43, z)) - 0.022 * smooth(0.45, 0.49, z), eye: { at: [0.065, 0.052, 0.372], r: 0.0112, look: [0.86, 0.3, 0.42], iris: [0.36, 0.22, 0.08] }, nostril: [0.033, 0.006, 0.474],
    arm: stout(t.arm, 1.12), leg: stout(t.leg, 1.1), skin: { back: [0.12, 0.108, 0.098], side: [0.235, 0.205, 0.178], belly: [0.34, 0.295, 0.245], dark: [0.04, 0.035, 0.032], bars: 0.1, scales: 0, skull: 0.2 }, supple: 0.45, stride: 0.31 };
};
/** The Lystrosaurus of the time after the dying, L. murrayi and its like: smaller, with a shorter snout, larger eyes and short tusks. Most finds of it are young ones. */
const laterlystrosaurus = (): Plan => ({ ...lystrosaurus(0.45), skin: { back: [0.3, 0.235, 0.15], side: [0.46, 0.36, 0.235], belly: [0.5, 0.4, 0.27], dark: [0.13, 0.095, 0.06], bars: 0.34, scales: 0, warts: 0.5, skull: 0.16 } });
/** Proterosuchus: a long, low reptile with sprawling legs, a deep swimming tail and a snout that hangs over the lower jaw like a hook. */
const proterosuchus = (): Plan => {
  const H = 0.35, J = H + 0.004; return {
    neck: H, chest: 0.225, hip: -0.005, jaw: J, low: -0.094,
    wide: line([-0.5, 0.0015], [-0.34, 0.007], [-0.14, 0.018], [-0.03, 0.033], [0.08, 0.046], [0.19, 0.046], [0.27, 0.031], [0.32, 0.027], [H, 0.034], [0.372, 0.037], [0.405, 0.027], [0.44, 0.0155], [0.475, 0.0118], [0.49, 0.0112], [0.497, 0.007], [0.5, 0.003]), up: line([-0.5, 0.003], [-0.36, 0.019], [-0.16, 0.033], [-0.02, 0.036], [0.1, 0.04], [0.22, 0.038], [0.29, 0.028], [H, 0.025], [0.38, 0.027], [0.415, 0.021], [0.45, 0.0155], [0.48, 0.0135], [0.493, 0.0115], [0.5, 0.004]), down: line([-0.5, 0.003], [-0.36, 0.015], [-0.16, 0.026], [-0.02, 0.034], [0.1, 0.047], [0.21, 0.042], [0.29, 0.027], [H, 0.023], [0.39, 0.021], [0.45, 0.0165], [0.475, 0.016], [0.49, 0.015], [0.5, 0.005]),
    mid: line([-0.5, -0.064], [-0.3, -0.034], [-0.1, -0.004], [0.2, 0], [0.3, 0.014], [0.38, 0.02], [0.44, 0.016], [0.47, 0.009], [0.49, -0.003], [0.5, -0.012]), box: line([-0.5, 2], [0.2, 2.1], [H, 2.5], [0.5, 2.4]), lip: (z) => 0.012 - 0.004 * smooth(J, 0.46, z) - 0.02 * smooth(0.464, 0.493, z),
    eye: { at: [0.0285, 0.033, 0.394], r: 0.0068, look: [0.84, 0.46, 0.28], iris: [0.66, 0.5, 0.1] }, nostril: [0.0082, 0.0155, 0.474], teeth: [...row(22, J + 0.02, 0.466, (t) => 0.0078 * (0.75 + 0.35 * Math.abs(Math.sin(t * 50))), 0.24), ...row(5, 0.472, 0.494, () => 0.0062, 0.26)], row: 0.86,
    arm: { root: [0.036, -0.016, 0.215], joint: [0.086, -0.03, 0.192], end: [0.092, -0.082, 0.218], thick: [0.019, 0.0145, 0.0105], foot: { long: 0.033, wide: 0.012, toes: [0.56, 0.8, 0.96, 1, 0.66], way: 0.3, claw: 0.0085 } }, leg: { root: [0.03, -0.014, -0.005], joint: [0.086, -0.028, 0.022], end: [0.094, -0.082, -0.016], thick: [0.0225, 0.016, 0.0108], foot: { long: 0.042, wide: 0.0125, toes: [0.5, 0.72, 0.92, 1.05, 0.7], way: 0.4, claw: 0.0085 } },
    skin: { back: [0.105, 0.1, 0.058], side: [0.25, 0.215, 0.125], belly: [0.55, 0.47, 0.31], dark: [0.04, 0.036, 0.022], bars: 0.7, scales: 0.85, skull: 0.25 }, supple: 1.35, stride: 0.24 };
};
export type KarooKind = 'inostrancevia' | 'younginostrancevia' | 'moschorhinus' | 'lystrosaurus' | 'younglystrosaurus' | 'daptocephalus' | 'laterlystrosaurus' | 'proterosuchus';
const PLAN: Record<KarooKind, () => Plan> = { inostrancevia: () => inostrancevia(0), younginostrancevia: () => inostrancevia(1), moschorhinus, lystrosaurus: () => lystrosaurus(0), younglystrosaurus: () => lystrosaurus(1), daptocephalus, laterlystrosaurus, proterosuchus };
export const KAROO_COAT: Record<KarooKind, Coat> = { inostrancevia: { hide: 0.9, wades: true, blotch: [17, 0.34], roughness: 0.62, rim: 0.16 }, younginostrancevia: { hide: 0.9, wades: true, blotch: [15, 0.34], roughness: 0.62, rim: 0.2 }, moschorhinus: { hide: 0.9, wades: true, blotch: [19, 0.36], roughness: 0.66, rim: 0.16 }, lystrosaurus: { hide: 0.9, wades: true, blotch: [12, 0.3], roughness: 0.74, rim: 0.12 }, younglystrosaurus: { hide: 0.9, wades: true, blotch: [11, 0.3], roughness: 0.72, rim: 0.14 }, daptocephalus: { hide: 0.9, wades: true, blotch: [11, 0.3], roughness: 0.74, rim: 0.12 }, laterlystrosaurus: { hide: 0.9, wades: true, blotch: [12, 0.36], roughness: 0.74, rim: 0.13 }, proterosuchus: { hide: 1, wades: true, blotch: [16, 0.34], roughness: 0.5, rim: 0.14 } };
/** The two tusks of each plant eater: where they come out, how long they are, how thick, and how far they lean outwards. */
const TUSK: Partial<Record<KarooKind, [z: number, long: number, thick: number, out: number]>> = { lystrosaurus: [0.442, 0.062, 0.0112, 0.1], younglystrosaurus: [0.442, 0.022, 0.0075, 0.1], daptocephalus: [0.425, 0.105, 0.0125, 0.16], laterlystrosaurus: [0.442, 0.044, 0.0095, 0.1] };
export class KarooHide extends BeastHide {
  constructor(kind: KarooKind, detail = 1) {
    super({ ...PLAN[kind](), paws: kind !== 'proterosuchus' }, detail); const T = TUSK[kind], P = this.plan, head = this.id('head'); if (!T) return; const [z, long, thick, out] = T, top: P3 = [P.wide(z) * 0.72, P.lip(z) + 0.022, z];
    both((q) => this.sheet(9, 10, (u, v) => { const a = v * TAU, r = thick * (u < 0.94 ? 1 - 0.42 * u : 0.6 * Math.sqrt(Math.max(0, (1 - u) / 0.06))), l = (long + 0.022) * u; return [q * (top[0] + out * l) + Math.cos(a) * r, top[1] - l, top[2] + 0.12 * l - 0.9 * l * l + Math.sin(a) * r * 1.15]; }, (u) => ({ color: mix3([0.36, 0.26, 0.16], [0.82, 0.75, 0.6], smooth(0.2, 0.5, u)), bone: 0.9 }), head));
    // The bone of the upper jaw runs down round the root of each tusk.
    both((q) => this.sheet(8, 12, (u, v) => { const a = v * TAU, r = thick * (1.5 - 0.34 * u) * (u < 0.9 ? 1 : Math.sqrt(Math.max(0.01, 1 - ((u - 0.9) / 0.1) ** 2 * 0.5))), l = 0.056 * u - 0.024; return [q * (top[0] - 0.03 * (1 - u) ** 1.4 + out * l) + Math.cos(a) * r, top[1] - l, top[2] + 0.12 * l + Math.sin(a) * r * 1.5]; }, (u) => ({ color: mix3(mix3(P.skin.side, P.skin.back, 0.3), P.skin.dark, 0.12 + 0.3 * u * u), scales: 0 }), head));
    if (kind === 'daptocephalus') return; both((q) => this.sheet(6, 8, (u, v) => { const a = v * TAU, r = 0.0135 * (1 - 0.55 * u), l = 0.03 * u; return [q * (P.wide(0.405) * 0.62 + l * 0.35) + Math.cos(a) * r, P.mid(0.405) + P.up(0.405) * 0.72 + l * 0.7, 0.405 + Math.sin(a) * r]; }, () => ({ color: mix3(P.skin.back, P.skin.dark, 0.4) }), head)); // the lump of bone over each eye
  }
}
