import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import { claws, hair, joint, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Rhyniella praecursor, about 1.5 mm long, the oldest known springtail.
 *
 * From fossils (abdn.ac.uk/rhynie/collembolan.htm): a heart-shaped head with its point to the front, a small group of simple eyes on each side behind the feelers, feelers of
 * four joints, shorter than the head; a small first ring, two larger ones and six behind them, none of them fused; one plain claw on each foot; a tube under the first
 * ring of the rear. The jumping fork has been seen only in part. How its leg joints were, its hairs, the length of the fork and its cream colour are taken from living springtails of the same build
 * (Isotomidae), many of which are pale and let light through.
 */
const C: Tone & { back: P3; side: P3; belly: P3; gut: P3 } = { back: [0.47, 0.35, 0.2], side: [0.58, 0.46, 0.29], belly: [0.64, 0.53, 0.36], gut: [0.2, 0.125, 0.06], limb: [0.56, 0.44, 0.275], pale: [0.68, 0.57, 0.4], dark: [0.34, 0.225, 0.12], horn: [0.2, 0.12, 0.06] };
const RIDE = 0.165;
/** The rings: front end, rear end and half the width of each. The first carries the head and the front legs, the next two the other legs. */
const RINGS: [number, number, number][] = [[0.29, 0.24, 0.074], [0.24, 0.132, 0.1], [0.132, 0.028, 0.108], [0.028, -0.058, 0.108], [-0.058, -0.148, 0.114], [-0.148, -0.243, 0.116], [-0.243, -0.345, 0.111], [-0.345, -0.43, 0.09], [-0.43, -0.5, 0.058]];
/** Bones: 1 is the third ring, 2 and 3 the two before it, 4 the head, 5 to 10 the rear, then the fork, then the feelers. */
const ring = (i: number) => (i <= 2 ? 3 - i : 2 + i), HEAD = 4, FORK = 11, FEEL = 14, JOINTS = 4, mid = (i: number) => (RINGS[i][0] + RINGS[i][1]) / 2;
const LEGS: { on: number; way: number; free: number }[] = [{ on: 0, way: 1.22, free: 0.27 }, { on: 1, way: 1.55, free: 0.28 }, { on: 2, way: 2.1, free: 0.31 }];

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const fine = (n: number, m = 5) => k.fine(n, m), big = lerp(1, 1.05, y), slim = lerp(1, 0.94, y); b.add(-1, [0, 0, 0]);
  const section = (i: number, at: number) => {
    // A soft barrel, a little drawn in where it meets the next, with the food it has eaten showing through its back.
    const [z0, z1, w] = RINGS[i], z = mid(i), W = w * slim, next = (RINGS[i + 1]?.[2] ?? 0) * slim, before = i ? RINGS[i - 1][2] * slim : W, end = i === RINGS.length - 1, over = 0.011, f = (u: number, v: number): P3 => { const a = v * TAU, c = Math.cos(a), edge = u < 0.5 ? lerp(W, Math.min(W, before), 0.5) : lerp(W, Math.min(W, next), 0.6), r = lerp(edge * 0.95, W, Math.min(1, Math.sin(Math.PI * u) * 1.35)) * (end ? Math.sqrt(Math.max(0.0008, 1 - smooth(0.25, 1, u) ** 2)) : 1) * (1 - 0.1 * smooth(0.12, 0, u) - (end ? 0 : 0.1 * smooth(0.88, 1, u))); return [Math.sin(a) * r, c * r * (c > 0 ? 0.92 : 0.8), lerp(z0 + over, z1 - over, u) - z]; };
    k.bone = at; k.surface(fine(14, 6), fine(34, 14), f, { color: (u, v) => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)), rim = Math.max(smooth(0.13, 0.02, u), smooth(0.87, 0.98, u)); let o = c > 0 ? mix(C.side, C.back, smooth(0.15, 0.8, c)) : mix(C.side, C.belly, -c); o = mix(o, C.gut, (i > 1 && i < 8 ? 0.62 : 0.2) * smooth(0.62, 0.1, q) * (c > 0 ? 1 : 0) * (0.75 + 0.25 * Math.sin(u * 5 + i * 1.7))); o = mix(o, C.dark, 0.55 * Math.max(0, Math.sin(v * 71 + i) * Math.sin(u * 17 + i * 2.1)) * smooth(-0.1, 0.5, c)); return mix(o, C.pale, 0.55 * rim); }, thin: (u) => 0.5 + 0.3 * Math.max(smooth(0.13, 0, u), smooth(0.87, 1, u)) });
    // Its hairs are guessed from living ones: short all over, longer towards the rear.
    k.guess(() => { const n = i ? 44 : 14; for (let m = 0; m < n; m++) { const u = 0.2 + 0.62 * dice(i * 37 + m), v = ((m + 0.6 * dice(m + i * 7)) / n) * 0.78 - 0.39, p = f(u, v), a = v * TAU, stiff = m % 5 === 0; hair(k, p, [Math.sin(a), Math.cos(a) * 0.9, -1.1], (0.026 + 0.004 * i) * (stiff ? 1.9 : 1) * (0.8 + 0.4 * dice(m * 3 + i)), C.dark, stiff ? 0.0018 : 0.0011); } });
  };
  let from = b.add(0, [0, 0, mid(2)]); section(2, from); from = b.add(from, [0, 0, mid(1) - mid(2)]); section(1, from); from = b.add(from, [0, -0.006, mid(0) - mid(1)]); section(0, from);
  // The head: two rounded cheeks behind, and a point with the mouth in front, held a little down.
  const head = (k.bone = b.add(from, [0, 0.004, 0.022])), H = 0.215 * big, wide = curve([0, 0.05], [0.16, 0.093], [0.4, 0.106], [0.68, 0.082], [0.88, 0.05], [1, 0.026]), skull = (u: number, v: number): P3 => { const t = 1 - (1 - u) ** 1.25, a = v * TAU, c = Math.cos(a), s = Math.sin(a), w = wide(t) * big * Math.sqrt(Math.max(0.0006, 1 - smooth(0.88, 1, t) ** 2)) * Math.sqrt(Math.max(0.02, smooth(-0.09, 0.1, t))); return [s * w, c * w * (c > 0 ? 0.84 : 0.72) - 0.03 * t * t - 0.012 * bump(s, 0.24) * smooth(0.45, 0.05, t) * (c > 0 ? 1 : 0), lerp(-0.012, H, t) - 0.024 * (1 - Math.abs(s)) * smooth(0.25, 0, t)]; };
  k.surface(fine(30, 12), fine(40, 16), skull, { color: (u, v) => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); let o = c > 0 ? mix(C.side, C.back, 0.75 * smooth(0.1, 0.8, c)) : mix(C.side, C.belly, -c); o = mix(o, C.dark, 0.45 * bump(q - 0.3 - 0.35 * u, 0.09) * smooth(0, 0.3, c) * smooth(0.95, 0.5, u)); return mix(o, C.dark, 0.35 * smooth(0.85, 1, u)); }, thin: 0.42 });
  both((s) => {
    // The eyes: a small group of single lenses on a dark spot.
    const at = skull(0.5, s * 0.118), n: P3 = [s * 0.66, 0.72, 0.2]; k.ball([at[0] - n[0] * 0.009, at[1] - n[1] * 0.009, at[2]], [0.0175, 0.0135, 0.022], { color: [0.15, 0.085, 0.045], thin: 0.1 }, 10, 14);
    for (let m = 0; m < 7; m++) { const a = m * 1.05, r = m ? 0.62 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; k.ball([at[0] + n[0] * 0.0005 + s * x * 0.0125, at[1] + n[1] * 0.0005 - x * 0.011, at[2] + z * 0.021], [0.0052, 0.0052, 0.0056], { color: LENS }, 7, 9); }
    k.tube([[s * 0.022, -0.05 * big, H * 0.62], [s * 0.021, -0.062 * big, H * 0.86], [s * 0.007, -0.056 * big, H * 1.03]], (t) => 0.0125 * (1 - 0.6 * t), { color: mix(C.limb, C.dark, 0.3), thin: 0.3 }, 9, 9); // the mouthparts, mostly inside the head
  });
  k.guess(() => { for (let m = 0; m < 54; m++) { const v = ((m + 0.5 * dice(m)) / 54) * 0.8 - 0.4, u = 0.16 + 0.68 * dice(m * 5.3), p = skull(u, v); hair(k, p, [Math.sin(v * TAU), Math.cos(v * TAU), 0.5], 0.021 + 0.013 * dice(m * 9), C.dark, 0.0011); } });
  from = 1; for (let i = 3; i < RINGS.length; i++) { from = b.add(from, [0, 0, mid(i) - mid(i - 1)]); section(i, from); }
  // The tube under the first ring of the rear, that living springtails drink and hold on with.
  k.bone = ring(3); k.surface(fine(14, 7), fine(18, 9), (u, v) => { const a = v * TAU, r = (0.029 - 0.006 * Math.sin(u * Math.PI) + 0.004 * smooth(0.6, 0.85, u)) * Math.sqrt(Math.max(0.0008, 1 - smooth(0.8, 1, u) ** 2)); return [Math.sin(a) * r, -0.066 * slim - 0.052 * u, Math.cos(a) * r * 0.85]; }, { color: (u) => mix(C.belly, C.pale, u), thin: 0.6 });
  // The fork: one thick piece and two thin ones, folded forwards under the belly. Its size is a guess.
  k.guess(() => {
    k.bone = b.add(ring(6), [0, -0.074 * slim, -0.03]); k.surface(fine(14, 7), fine(18, 9), (u, v) => { const a = v * TAU, r = lerp(0.03, 0.02, u) * Math.sqrt(Math.max(0.001, 1 - Math.abs(u * 2 - 1) ** 8)); return [Math.sin(a) * r * 1.15, Math.cos(a) * r * 0.75, 0.115 * u - 0.008]; }, { color: (u) => mix(C.limb, C.dark, 0.35 * smooth(0.7, 1, u)), thin: 0.35 }); const root = k.bone;
    both((s) => { k.bone = b.add(root, [s * 0.0125, 0, 0.103]); k.surface(fine(26, 10), fine(12, 7), (u, v) => { const a = v * TAU, r = lerp(0.0125, 0.0045, u) * (1 + 0.07 * Math.sin(u * 60)) * Math.sqrt(Math.max(0.001, 1 - u ** 10)); return [Math.sin(a) * r + s * 0.012 * Math.sin(u * 2), Math.cos(a) * r, 0.135 * u - 0.004]; }, { color: (u) => mix(C.limb, C.dark, 0.2 + 0.5 * smooth(0.85, 1, u)), thin: 0.4 }); for (let m = 0; m < 6; m++) hair(k, [s * 0.012 * Math.sin(0.3 + m * 0.3), -0.008, 0.018 * m + 0.012], [s * 0.4, -1, 0.9], 0.017, C.dark, 0.0013); });
  });
  // The feelers: four joints, each a little club, the last the longest.
  both((s) => { let on = head; const long = [0.026, 0.038, 0.038, 0.062], thick = [0.0145, 0.0155, 0.015, 0.0145]; long.forEach((l, j) => { on = k.bone = b.add(on, j ? [0, 0, long[j - 1]] : [s * 0.043 * big, 0.026 * big, H * 0.72]); k.surface(fine(14, 7), fine(16, 8), (u, v) => { const a = v * TAU, r = thick[j] * (0.62 + 0.42 * smooth(0, 0.6, u)) * Math.sqrt(Math.max(0.0008, 1 - smooth(j === 3 ? 0.45 : 0.78, 1, u) ** 2 * (j === 3 ? 1 : 0.7))); return [Math.sin(a) * r, Math.cos(a) * r, lerp(-0.004, l, u)]; }, { color: (u) => mix(mix(C.limb, C.dark, 0.12 + 0.16 * j), C.pale, 0.6 * smooth(0.12, 0, u)), thin: 0.42 }); for (let m = 0; m < 9; m++) { const a = m * 2.4, r = thick[j] * 0.95; hair(k, [Math.sin(a) * r, Math.cos(a) * r, l * (0.3 + 0.07 * m)], [Math.sin(a), Math.cos(a), 0.9], 0.014, C.dark, 0.0011); } }); });
  last = b.at.length - 1;
  LEGS.forEach((g, i) => both((s) => {
    const free = g.free * lerp(1, 0.94, y), out = free * (i ? 0.62 : 0.7), w = RINGS[g.on][2] * slim * [1.2, 0.9, 0.9][i], r = [0.021, 0.0185, 0.015, 0.0095];
    limb(k, b, limbs, { side: s, row: i, on: ring(g.on), rest: 0, way: g.way, turn: (i % 2 === 0) === s > 0 ? 0.02 * i : 0.5 + 0.02 * i, out: 1, most: 1.35, share: [0, 1.05, 0.85], hip: [s * w, -0.056 * slim, 0], hold: 0.024, lengths: [0.32, 0.33, 0.35].map((q) => q * free), home: [s * (w + Math.sin(g.way) * out), -RIDE, mid(g.on) + Math.cos(g.way) * out + 0.01], youth: y }, (j, L) => {
      if (j < 0) { k.ball([0, 0, L * 0.4], [0.0225, 0.0225, 0.0215], { color: C.limb, thin: 0.35 }, 9, 12); return; }
      k.guess(() => { joint(k, C, L, r[j], r[j + 1], { sides: 14, steps: 12, band: 0.12, swell: 0.3 }); for (let m = 0; m < 9; m++) { const a = m * 2.4, t = 0.2 + 0.08 * m, R = lerp(r[j], r[j + 1], t); hair(k, [Math.sin(a) * R, Math.cos(a) * R, L * t], [Math.sin(a), Math.cos(a), 0.9], 0.018, C.dark, 0.0013); } }); if (j === 2) claws(k, L, 0.0098, C, 0.026, false); // one plain claw
    });
  }));
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const rhyniellaPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [HEAD, ...RINGS.map((_, i) => ring(i))] };

/**
 * `jump` lets the fork snap down and back: set it to 1 as it takes off, and to 0 to fold it again. In the air the legs trail, and `tumble` turns it head over heels by so many
 * radians, which the level counts up while it flies: living springtails cannot steer either. `feed` nibbles at the ground, `crouch` and `tuck` press it down, and `search` feels about.
 */
export class Rhyniella extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.44, stride: [0.18, 0.36], grow: 0.07, lift: 0.05, slack: 0.05, bow: 0.04 }; private bow = 0;
  /** How far it is from upright, whatever number of turns it has made. */ private get over(): number { return Math.abs(Math.atan2(Math.sin(this.tumble), Math.cos(this.tumble))); }
  protected override carry() { const n = this.now, s = clamp(this.speed), kick = Math.sin(Math.PI * clamp(n.jump)); return { rise: 0.17 * kick - 0.028 * n.crouch - 0.04 * n.tuck - 0.012 * n.feed + 0.003 * s * Math.sin(this.beat * TAU * 2), on: 0.008 * n.feed * Math.sin(this.clock * 2.6), rear: this.tumble - 0.07 * n.feed - 0.12 * kick, roll: 0.012 * s * Math.sin(this.beat * TAU) }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock, s = clamp(this.speed), ease = 1 - Math.exp(-8 * dt), curl = 0.9 * n.tuck; this.bow += (clamp(this.turning * 0.05, -0.12, 0.12) - this.bow) * ease; const [front, rear] = this.gaps(0.3, dt), breathe = 0.008 * Math.sin(c * 2.3);
    P.set(1, 0, 0); for (let i = 1; i >= 0; i--) P.set(ring(i), front * 0.9 + 0.06 * n.feed + 0.1 * curl, this.bow * 0.8 + 0.02 * s * Math.sin(this.beat * TAU + i)); P.set(HEAD, 0.24 + front * 0.6 + n.feed * (0.34 + 0.09 * Math.sin(c * 7.3)) + 0.25 * curl - 0.1 * n.search + 0.03 * Math.sin(c * 0.9), this.bow + 0.05 * Math.sin(c * 0.63) + 0.2 * n.search * Math.sin(c * 1.7));
    const kicked = Math.sin(Math.PI * clamp(n.jump)); for (let i = 3; i < RINGS.length; i++) P.set(ring(i), -rear * 0.4 - 0.02 - 0.11 * curl - 0.05 * kicked + breathe * (i - 4), -this.bow * 0.5 - 0.014 * s * Math.sin(this.beat * TAU - i * 0.5));
    // Folded it lies along the belly. It swings right round to the back, and the two thin ends lag behind.
    P.set(FORK, 0.02 + 2.93 * n.jump); for (const i of [0, 1]) P.set(FORK + 1 + i, -0.06 - 0.5 * kicked, (i ? -1 : 1) * 0.08 * n.jump);
    [1, -1].forEach((q, i) => { for (let j = 0; j < JOINTS; j++) { const t = c * (2.2 + 2.2 * n.search) + i * 2 - j * 0.6, a = 0.07 + 0.08 * n.search; P.set(FEEL + i * JOINTS + j, (j ? 0.12 : -0.42) + a * Math.sin(t) + 0.12 * n.feed, q * ((j ? -0.05 : 0.62) + a * Math.sin(t * 0.83 + 1))); } });
  }
  protected override spread(): number { return 1 + 0.12 * this.now.crouch; }
  protected override hang(l: Limb, home: P3): P3 { const j = this.now.jump; return [home[0] * lerp(0.92, 0.8, j), lerp(-0.175, -0.15, j), home[2] - lerp(0.01, 0.07, j)]; }
  protected lead(l: Limb, i: number): { to: P3; w: number } | null {
    const n = this.now, m = l.home[0], fly = Math.max(smooth(0.12, 0.4, this.over), smooth(0.1, 0.35, n.jump) * (n.jump < 0.97 ? 1 : 0)); if (fly > 0.01) { const h = this.hang(l, m); return { to: [h[0], h[1], h[2] + 0.012 * Math.sin(this.clock * 19 + i * 2)], w: fly }; } return null;
  }
}
