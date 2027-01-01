import { lerp, smooth } from '../core/noise.ts';
import { type Coat } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import { lophorhinus, microwhaitsia, pareiasaurus, rhinesuchus, scyllacerta, tropidostoma } from './nuweveld-neighbours.ts';
import { BeastHide, row, type Leg, type Plan } from './redbed-beasts.ts';
import { oudenodon, theriodont } from './rift-plans.ts';

/** The animals of the burrow town on the Nuweveld in South Africa, about 258 to 257 million years ago. What is known of each, and what we chose, is in data/nuweveld.ts. Bare hide and colours are ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const stout = (l: Leg, k: number, hand = 1): Leg => ({ ...l, thick: l.thick.map((t) => t * k) as Leg['thick'], foot: { ...l.foot, wide: l.foot.wide * k * hand, long: l.foot.long * (1 + (k - 1) * 0.4), claw: l.foot.claw * hand } });
/**
 * Diictodon: long and low like a dachshund, with a head that is large for its body, a stub of a tail, and short, strong arms with broad hands for digging. In front of the spike of its upper jaw
 * the edge of the beak has a square notch, by which its kind is known. `y` is 1 for a newborn: a larger head and eye and a shorter trunk, which is our guess.
 */
const diictodon = (y: number): Plan => {
  const t = oudenodon(), H = lerp(0.268, 0.2, y), J = lerp(0.332, 0.28, y), b = (z: number) => lerp(z, -0.5 + (z + 0.5) * 0.94, y), big = lerp(1, 1.3, y), k = (z: number) => lerp(z, z - 0.045 * smooth(0.5, 0.3, z) * smooth(0, 0.25, z), y); void b;
  return { ...t, neck: H, jaw: J, chest: lerp(0.15, 0.11, y), hip: -0.3, low: lerp(-0.168, -0.19, y),
    wide: (z) => line([-0.5, 0.003], [-0.44, 0.013], [-0.38, 0.034], [-0.3, 0.064], [-0.16, 0.085], [0, 0.086], [0.12, 0.074], [0.2, 0.058], [0.255, 0.07], [0.3, 0.082], [0.36, 0.074], [0.41, 0.054], [0.455, 0.039], [0.482, 0.03], [0.496, 0.017], [0.5, 0.008])(k(z)) * lerp(1, big, smooth(H - 0.08, H + 0.03, z)),
    up: (z) => line([-0.5, 0.004], [-0.44, 0.014], [-0.38, 0.036], [-0.3, 0.062], [-0.12, 0.074], [0.06, 0.07], [0.19, 0.053], [0.26, 0.056], [0.33, 0.063], [0.4, 0.06], [0.45, 0.049], [0.48, 0.034], [0.494, 0.019], [0.5, 0.008])(k(z)) * lerp(1, big, smooth(H - 0.08, H + 0.03, z)),
    down: (z) => line([-0.5, 0.004], [-0.44, 0.014], [-0.38, 0.038], [-0.3, 0.068], [-0.1, 0.088], [0.06, 0.08], [0.18, 0.058], [0.26, 0.052], [0.34, 0.055], [0.42, 0.055], [0.465, 0.053], [0.485, 0.042], [0.495, 0.026], [0.5, 0.01])(k(z)) * lerp(1, lerp(1, big, 0.7), smooth(H - 0.08, H + 0.03, z)),
    mid: line([-0.5, -0.058], [-0.42, -0.024], [-0.3, 0], [0.1, 0], [0.22, 0.014], [0.34, 0.022], [0.44, 0.008], [0.5, -0.008]),
    // The spike of the upper jaw that carries the tusk, the notch in front of it, and the tip of the beak.
    lip: (z) => lerp(0.002, -0.014, smooth(J, 0.42, z)) - 0.017 * smooth(0.402, 0.42, z) * smooth(0.44, 0.434, z) - 0.014 * smooth(0.462, 0.474, z),
    eye: { at: [0.0545 * lerp(1, 1.16, y), 0.05 * lerp(1, 1.22, y), 0.386], r: lerp(0.0138, 0.023, y), look: [0.82, 0.4, 0.4], iris: [0.44, 0.27, 0.08] }, nostril: [0.026, 0.02, 0.474], beak: 0.43,
    arm: { ...stout(t.arm, 0.8, 1.16), root: [0.058, -0.032, lerp(0.145, 0.105, y)], joint: [0.118, -0.07, lerp(0.108, 0.07, y)], end: [0.1, lerp(-0.148, -0.168, y), lerp(0.152, 0.11, y)] }, leg: { ...stout(t.leg, 0.74), root: [0.048, -0.03, -0.3], joint: [0.09, -0.082, -0.258], end: [0.076, lerp(-0.148, -0.168, y), -0.312] },
    skin: y ? { back: [0.34, 0.25, 0.165], side: [0.5, 0.39, 0.275], belly: [0.6, 0.48, 0.36], dark: [0.16, 0.11, 0.075], bars: 0.25, scales: 0, skull: 0.12 } : { back: [0.19, 0.135, 0.085], side: [0.37, 0.275, 0.175], belly: [0.56, 0.45, 0.31], dark: [0.115, 0.08, 0.055], bars: 0.6, scales: 0, skull: 0.15 }, supple: 0.95, stride: 0.27 };
};
/** Gorgonops: the best known hunter of its time here, about the weight of a lioness's smaller sister, with long sabres, slim legs and a narrow, deep snout. */
/** `y` is 1 for a cub: a big head with large eyes, a short snout, small teeth and thick paws. */
const gorgonops = (y = 0): Plan => {
  const t = theriodont(), big = (z: number) => 1 + 0.2 * y * smooth(0.28, 0.36, z) * lerp(1, 0.72, smooth(0.42, 0.49, z)); return { ...t, low: -0.212 + 0.014 * y,
    wide: (z) => t.wide(z) * 0.98 * big(z), up: (z) => t.up(z) * big(z) * (1 + 0.08 * smooth(0.4, 0.46, z) * smooth(0.5, 0.485, z)), down: (z) => t.down(z) * lerp(1, 1.06, y * smooth(0.3, 0.36, z)) * (1 + 0.16 * smooth(0.43, 0.462, z) * smooth(0.5, 0.484, z)),
    eye: { at: [lerp(0.0385, 0.0445, y), lerp(0.0555, 0.0625, y), 0.385], r: lerp(0.0089, 0.0138, y), look: [0.88, 0.22, 0.42], iris: [0.78, 0.5, 0.08] }, teeth: [...row(3, 0.405, 0.436, () => 0.0036, 0.5), [0.455, lerp(0.041, 0.018, y), 0.0062], ...row(4, 0.469, 0.494, () => lerp(0.0098, 0.0052, y), 0.34)],
    arm: { ...stout(t.arm, 1.06, 1.05), joint: [0.07, -0.094, 0.15], end: [0.06, -0.192, 0.19] }, leg: { ...stout(t.leg, 1), joint: [0.06, -0.098, -0.076], end: [0.052, -0.192, -0.128] },
    skin: { back: [0.21, 0.135, 0.07], side: [0.4, 0.265, 0.13], belly: [0.62, 0.5, 0.33], dark: [0.115, 0.078, 0.052], bars: 1 + 0.5 * y, scales: 0, skull: 0.1 }, supple: 0.85, stride: 0.37 };
};
/** Charassognathus: one of the oldest known cynodonts, the branch that mammals belong to. Only a small skull and scraps of one have been found, so its body is that of later relatives. */
const charassognathus = (): Plan => {
  const t = theriodont(), H = t.neck, all = (z: number) => lerp(0.72, 0.9, smooth(H - 0.04, H + 0.03, z)) * lerp(1.3, 1, smooth(-0.42, -0.14, z)); return { ...t, low: -0.15,
    wide: (z) => t.wide(z) * all(z) * (1 + 0.16 * smooth(H - 0.01, H + 0.025, z) * smooth(0.43, 0.385, z)) * lerp(1, 0.78, smooth(0.4, 0.45, z)), up: (z) => t.up(z) * all(z) * 0.94, down: (z) => t.down(z) * all(z) * lerp(1, 0.8, smooth(0.4, 0.45, z)),
    eye: { at: [0.0355, 0.047, 0.398], r: 0.0125, look: [0.84, 0.3, 0.45], iris: [0.5, 0.3, 0.07] }, nostril: [0.008, 0.0235, 0.4935], teeth: [...row(8, 0.398, 0.447, () => 0.0042, 0.4), [0.4565, 0.0135, 0.0034], ...row(5, 0.468, 0.492, () => 0.0042, 0.34)],
    arm: { ...stout(t.arm, 0.8), joint: [0.07, -0.066, 0.15], end: [0.06, -0.131, 0.188] }, leg: { ...stout(t.leg, 0.84), joint: [0.064, -0.07, -0.074], end: [0.056, -0.131, -0.128] },
    skin: { back: [0.16, 0.12, 0.092], side: [0.3, 0.222, 0.16], belly: [0.54, 0.44, 0.34], dark: [0.11, 0.082, 0.064], bars: 0.6, scales: 0, skull: 0.1 }, supple: 1.25, stride: 0.33 };
};
/** Endothiodon: a heavy plant eater with a long, high skull, a pointed, upturned chin and rows of teeth far back in its mouth. */
const endothiodon = (): Plan => {
  const t = oudenodon(), H = 0.226, J = 0.31, head = (z: number) => smooth(H - 0.02, H + 0.05, z); return { ...t, neck: H, jaw: J, low: -0.226,
    wide: (z) => t.wide(z) * lerp(1.06, 0.98, head(z)) * (1 - 0.34 * smooth(0.36, 0.45, z)), up: (z) => t.up(z) * lerp(1.04, 1.16, head(z)) * (1 + 0.1 * smooth(0.36, 0.43, z) * smooth(0.49, 0.45, z)), down: (z) => t.down(z) * lerp(1.06, 1.1, head(z)),
    eye: { at: [0.061, 0.07, 0.356], r: 0.0118, look: [0.88, 0.32, 0.34], iris: [0.36, 0.22, 0.07] }, nostril: [0.022, 0.03, 0.47], beak: 0.44, arm: stout(t.arm, 1.06), leg: stout(t.leg, 1.04),
    skin: { back: [0.13, 0.115, 0.095], side: [0.26, 0.232, 0.19], belly: [0.4, 0.36, 0.29], dark: [0.095, 0.085, 0.07], bars: 0.25, scales: 0, skull: 0.2 }, supple: 0.45, stride: 0.29 };
};
export type NuweveldKind = 'diictodon' | 'youngDiictodon' | 'newbornDiictodon' | 'gorgonops' | 'younggorgonops' | 'charassognathus' | 'endothiodon' | 'scyllacerta' | 'youngscyllacerta' | 'tropidostoma' | 'microwhaitsia' | 'lophorhinus' | 'pareiasaurus' | 'rhinesuchus';
const PLAN: Record<NuweveldKind, () => Plan> = { diictodon: () => diictodon(0), youngDiictodon: () => diictodon(0.5), newbornDiictodon: () => diictodon(1), gorgonops: () => gorgonops(0), younggorgonops: () => gorgonops(1), charassognathus, endothiodon, scyllacerta: () => scyllacerta(0), youngscyllacerta: () => scyllacerta(1), tropidostoma, microwhaitsia, lophorhinus, pareiasaurus, rhinesuchus };
export const NUWEVELD_COAT: Record<NuweveldKind, Coat> = { diictodon: { leather: 7, dust: 0.35, blotch: [13, 0.3], roughness: 0.72, rim: 0.16 }, youngDiictodon: { leather: 6, dust: 0.3, blotch: [11, 0.26], roughness: 0.68, rim: 0.2 }, newbornDiictodon: { leather: 5, dust: 0.2, blotch: [9, 0.2], roughness: 0.62, rim: 0.24 }, younggorgonops: { leather: 7, wades: true, blotch: [14, 0.36], roughness: 0.64, rim: 0.22 }, gorgonops: { leather: 9, wades: true, blotch: [17, 0.34], roughness: 0.62, rim: 0.18 }, charassognathus: { leather: 6, blotch: [18, 0.34], roughness: 0.66, rim: 0.2 }, endothiodon: { leather: 10, wades: true, blotch: [12, 0.26], roughness: 0.76, rim: 0.12 }, scyllacerta: { scales: 170, plates: 15, blotch: [24, 0.34], roughness: 0.56, rim: 0.2 }, youngscyllacerta: { scales: 130, plates: 12, blotch: [20, 0.34], roughness: 0.56, rim: 0.22 }, tropidostoma: { leather: 8, wades: true, blotch: [12, 0.3], roughness: 0.74, rim: 0.13 }, microwhaitsia: { leather: 8, wades: true, blotch: [18, 0.34], roughness: 0.66, rim: 0.17 }, lophorhinus: { leather: 8, wades: true, blotch: [17, 0.34], roughness: 0.66, rim: 0.17 }, pareiasaurus: { leather: 11, dust: 0.45, wades: true, blotch: [10, 0.24], roughness: 0.78, rim: 0.1 }, rhinesuchus: { leather: 8, wades: true, blotch: [14, 0.4], roughness: 0.34, rim: 0.14 } };
/** Who walks on soles with pads, like the relatives of mammals, and not on the long toes of a reptile or an amphibian. */
const PAWS = (k: NuweveldKind): boolean => !/scyllacerta|rhinesuchus/.test(k);
export class NuweveldHide extends BeastHide {
  constructor(kind: NuweveldKind, detail = 1, /** Only grown males of Diictodon are known to have large tusks; some had none. */ tusks = true) {
    super({ ...PLAN[kind](), paws: PAWS(kind) }, detail); if (!(kind === 'diictodon' || kind === 'tropidostoma') || !tusks) return; const big = kind === 'tropidostoma', P = this.plan, head = this.id('head'), z = big ? 0.43 : 0.424, long = big ? 0.05 : 0.03, thick = big ? 0.0098 : 0.0078, top: P3 = [P.wide(z) * 0.74, P.lip(z) + 0.02, z];
    both((q) => this.sheet(9, 10, (u, v) => { const a = v * TAU, r = thick * (u < 0.94 ? 1 - 0.42 * u : 0.6 * Math.sqrt(Math.max(0, (1 - u) / 0.06))), l = (long + 0.02) * u; return [q * (top[0] + 0.1 * l) + Math.cos(a) * r, top[1] - l, top[2] + 0.1 * l - 0.9 * l * l + Math.sin(a) * r * 1.15]; }, (u) => ({ color: mix3([0.36, 0.26, 0.16], [0.84, 0.78, 0.64], smooth(0.2, 0.5, u)), bone: 0.9 }), head));
    // The upper jaw runs down round the root of each tusk as a stout spike.
    both((q) => this.sheet(8, 12, (u, v) => { const a = v * TAU, r = thick * (1.75 - 0.5 * u) * (u < 0.9 ? 1 : Math.sqrt(Math.max(0.01, 1 - ((u - 0.9) / 0.1) ** 2 * 0.5))), l = 0.046 * u - 0.016; return [q * (top[0] - 0.02 * (1 - u) ** 1.4 + 0.1 * l) + Math.cos(a) * r, top[1] - l, top[2] + 0.1 * l + Math.sin(a) * r * 1.5]; }, (u) => ({ color: mix3(mix3(P.skin.side, P.skin.back, 0.4), P.skin.dark, 0.2 + 0.4 * u * u), scales: 0 }), head));
  }
}
