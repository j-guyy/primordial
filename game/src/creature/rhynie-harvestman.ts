import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import type { V3 } from '../world/footing.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import { rod } from './rhynie-mite.ts';
import { claws, hair, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Eophalangium sheari, the oldest known harvestman, up to 6 mm long without its legs.
 *
 * From fossils: a deep, compact body with hardly any step between front and rear, and extremely long, thin legs (Dunlop and others 2003, doi.org/10.1038/425916a; no lengths are given); a mound that leans
 * forwards and carries the middle eyes (Dunlop and Garwood 2018, doi.org/10.1098/rstb.2016.0493). Its nearest relative, Hastocularis, also had a small eye low on each side, seven ridges across its back and
 * feet of many short joints (Garwood and others 2014, doi.org/10.1016/j.cub.2014.03.039). Whether Eophalangium had them is not known, so the side eyes, ridges and rings on the feet are borrowed.
 * Ours: every length of leg, with the second pair longest and used to feel, as in living harvestmen; the jaws and palps; all colours; and the young, which no fossil shows.
 */
const C: Tone & { back: P3; side: P3; belly: P3; saddle: P3; cream: P3 } = { back: [0.42, 0.285, 0.15], side: [0.52, 0.37, 0.21], belly: [0.6, 0.47, 0.3], saddle: [0.17, 0.09, 0.05], cream: [0.72, 0.58, 0.38], limb: [0.44, 0.275, 0.135], pale: [0.7, 0.54, 0.33], dark: [0.16, 0.08, 0.042], horn: [0.09, 0.05, 0.035] };
const HAIR: P3 = [0.3, 0.18, 0.09], RIDE = 0.6, YOUNG = 0.5;

const wide = curve([-0.5, 0.07], [-0.44, 0.17], [-0.28, 0.27], [-0.06, 0.325], [0.12, 0.315], [0.28, 0.25], [0.41, 0.165], [0.48, 0.09], [0.5, 0.05]), top = curve([-0.5, 0.03], [-0.42, 0.13], [-0.24, 0.225], [-0.04, 0.262], [0.14, 0.25], [0.3, 0.2], [0.43, 0.115], [0.5, 0.03]), low = curve([-0.5, 0.05], [-0.4, 0.15], [-0.2, 0.205], [0.1, 0.19], [0.3, 0.14], [0.45, 0.09], [0.5, 0.045]);
/** Ridges across its back, and the edge where its head shield ends. */
const RIDGES = [0.085, 0.0, -0.085, -0.165, -0.24, -0.31, -0.375, -0.43], groove = (z: number) => RIDGES.reduce((a, q, i) => a + (i ? 0.6 : 1) * bump(z - q, 0.013), 0);
const LEGS = [{ hip: [0.215, 0.285], way: 0.62, foot: [1.02, 1.42], free: 2.55, turn: 0 }, { hip: [0.27, 0.17], way: 1.12, foot: [1.3, 2.2], free: 3.9, turn: 0 }, { hip: [0.285, 0.05], way: 1.85, foot: [1.62, -0.28], free: 2.5, turn: 0.5 }, { hip: [0.26, -0.07], way: 2.35, foot: [1.2, -1.62], free: 3.35, turn: 0 }];
/** Joints: thigh, knee, shin and the two of the foot, the last a whip of many rings. */ const SHARE = [0.31, 0.07, 0.22, 0.2, 0.2], BEND = [0, 0.8, 0.8, 0.7, 0.5];

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  // The young: larger eyes, a rounder and shorter rear, and shorter, stouter legs, as in living ones.
  const fine = (n: number, m = 5) => k.fine(n, m), rich = clamp(k.detail * 1.1, 0.3, 1), big = lerp(1, 1.42, y), st = lerp(1, 1.18, y), high = lerp(1, 1.06, y), W = (z: number) => wide(z) * lerp(1, 0.97, y), body = (z: number, v: number): P3 => { const a = v * TAU, c = Math.cos(a), s = Math.sin(a), g = c > -0.15 ? groove(z) * smooth(-0.15, 0.25, c) : 0, sq = Math.sign(s) * Math.pow(Math.abs(s), 0.86); return [sq * W(z) * (1 - 0.018 * g), c * (c > 0 ? top(z) * high : low(z)) * (1 - 0.055 * g), z]; };
  b.add(-1, [0, 0, 0]); const trunk = (k.bone = b.add(0, [0, 0, 0])), zed = (u: number) => 0.5 * Math.sin((u - 0.5) * 2.7) / Math.sin(1.35);
  k.surface(fine(58, 23), fine(40, 16), (u, v) => { const p = body(zed(u), v), e = Math.sqrt(clamp(Math.min(u, 1 - u) * 22, 0.0004, 1)); return [p[0] * e, p[1] * e, p[2]]; }, { color: (u, v) => {
    const z = zed(u), c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); if (c < -0.1) return mix(mix(C.side, C.belly, smooth(-0.1, -0.5, c)), C.dark, 0.2 * Math.max(0, Math.sin(z * 60)));
    // A dark saddle with a pale edge and a pale line down the middle.
    const edge = 0.5 + 0.13 * Math.sin(z * 15 + 1) - 0.25 * smooth(-0.1, -0.45, z); let o = mix(C.side, C.back, smooth(0, 0.7, c)); const nose = smooth(0.5, 0.36, z); o = mix(o, C.saddle, 0.85 * smooth(edge + 0.07, edge - 0.07, q) * nose); o = mix(o, C.cream, 0.65 * nose * bump(q - edge - 0.09, 0.045) + 0.4 * bump(q, 0.06) * smooth(0.12, 0, z)); o = mix(o, C.cream, 0.42 * Math.max(0, Math.sin(z * 57 + q * 9) * Math.sin(q * 31 + z * 13)) * smooth(0, 0.3, c) * nose); return mix(o, C.dark, 0.6 * clamp(groove(z)) * smooth(-0.1, 0.2, c));
  }, thin: (_, v) => (Math.cos(v * TAU) > 0 ? 0.1 : 0.25) });
  // Small knobs in rows on its ridges, and a few hairs.
  k.guess(() => { for (let i = 0; i < RIDGES.length; i++) { const n = Math.round((i > 5 ? 5 : 9) * rich ** 1.2), z = RIDGES[i] - 0.045; for (let m = 0; m < n; m++) { const p = body(z, ((m + 0.5) / n - 0.5) * 0.42), r = 0.009 * (0.8 + 0.4 * dice(m + i * 9)); k.surface(fine(5, 2), fine(7, 4), (u, w) => { const a = w * TAU, h = Math.sin((u * Math.PI) / 2), q = Math.cos((u * Math.PI) / 2) * r * 1.1 + 1e-5, o = Math.hypot(p[0], p[1]); return [p[0] * (1 + (h * r * 1.2) / o) + Math.cos(a) * q * (p[1] / o), p[1] * (1 + (h * r * 1.2) / o) - Math.cos(a) * q * (p[0] / o), p[2] + Math.sin(a) * q]; }, { color: mix(C.cream, C.side, 0.3) }); if (m % 2) hair(k, p, [p[0], 0.3, -0.35], 0.05, HAIR, 0.0028); } } });
  // The mound of the eyes: it leans forwards.
  const ey = body(0.3, 0)[1]; k.surface(fine(16, 7), fine(20, 9), (u, v) => { const a = v * TAU, r = curve([0, 1.9], [0.25, 1.2], [0.5, 0.94], [0.78, 0.92], [1, 0.66])(u) * Math.sqrt(Math.max(0.0005, 1 - smooth(0.72, 1, u) ** 2)); return [Math.sin(a) * r * 0.062 * big, ey - 0.085 + u * (0.055 + 0.115 * big) - Math.cos(a) * r * 0.03 * (1 - u), 0.27 + u * (0.02 + 0.06 * big) + Math.cos(a) * r * 0.075 * big]; }, { color: (u) => mix(C.back, C.saddle, 0.3 + 0.5 * u), thin: 0.05 });
  both((s) => { k.ball([s * 0.043 * big, ey + 0.043 * big, 0.337 + 0.012 * big], [0.037 * big, 0.041 * big, 0.041 * big], { color: LENS }, 14, 18); k.guess(() => { const p = body(0.27, s * 0.225); k.ball(p, [0.03, 0.026, 0.036], { color: C.side }, 8, 10); k.ball([p[0] + s * 0.019, p[1] + 0.006, p[2] + 0.012], [0.017, 0.017, 0.018], { color: LENS }, 7, 9); }); for (let i = 0; i < 3; i++) hair(k, [s * 0.02, ey + 0.08 * big, 0.31 + i * 0.025], [s * 0.4, 1, 0.5], 0.04, HAIR, 0.0028); });
  // Hips, spread like a fan over its belly.
  both((s) => LEGS.forEach((l) => { const x0 = 0.045, z0 = lerp(0.12, l.hip[1], 0.35), dx = l.hip[0] - x0, dz = l.hip[1] - z0, n = Math.hypot(dx, dz); k.surface(fine(9, 3), fine(13, 5), (u, v) => { const a = v * TAU, r = (0.05 + 0.012 * u) * st * Math.sqrt(Math.max(0.001, 1 - Math.abs(u * 2 - 1) ** 6)); return [s * (x0 + dx * u + Math.sin(a) * r * (-dz / n)), -0.165 + 0.055 * u + Math.cos(a) * r * 0.8, z0 + dz * u + Math.sin(a) * r * (dx / n)]; }, { color: (u, v) => mix(mix(C.belly, C.limb, 0.35 + 0.5 * u), C.dark, 0.35 * smooth(0.82, 1, u) + 0.15 * smooth(0.4, 0.9, Math.sin(v * TAU))), thin: 0.12 }); }));
  // Jaws of three pieces, tucked between the palps, each with a pincer.
  k.guess(() => both((s) => { k.bone = b.add(trunk, [s * 0.055, -0.03, 0.44]); rod(k, C, 0.13, 0.043, 0.04, { steps: [8, 4], sides: [12, 6], swell: 0.2 }); k.bone = b.add(k.bone, [0, 0, 0.13]); rod(k, C, 0.12, 0.04, 0.03, { steps: [8, 4], sides: [12, 6], swell: 0.35, band: 0.4 }); for (const q of [-1, 1]) k.tube([[q * 0.012, 0, 0.1], [q * 0.021, -0.004, 0.14], [q * 0.004, -0.01, 0.175]], (t) => 0.012 * (1 - 0.8 * t), { color: C.horn }, 7, 6); }));
  last = b.at.length - 1;
  k.guess(() => both((s) => { const P = [0.2, 0.1, 0.13, 0.17], r = [0.029, 0.029, 0.026, 0.02, 0.013].map((q) => q * st); limb(k, b, limbs, { side: s, row: -1, on: trunk, rest: 0, way: 0.3, turn: 0, out: 0.7, most: 1.4, share: [0, 0.9, 0.8, 0.5], arm: true, hip: [s * 0.125, -0.06, 0.4], hold: 0.04, lengths: P, home: [s * 0.2, -0.28, 0.8], youth: y }, (j, L) => { if (j < 0) { k.ball([0, 0, L * 0.4], [0.034 * st, 0.034 * st, 0.036], { color: C.limb }, 7, 9); return; } rod(k, C, L, r[j], r[j + 1], { steps: [10, 4], sides: [11, 5], band: 0.5, tip: j === 3 ? 0.5 : 0.9 }); for (let i = 0; i < Math.round(7 * rich ** 1.6); i++) { const a = i * 2.4, t = 0.2 + 0.1 * i; hair(k, [Math.sin(a) * r[j + 1], Math.cos(a) * r[j + 1], L * t], [Math.sin(a), Math.cos(a), 0.9], 0.04, HAIR, 0.0024); } if (j === 3) claws(k, L, 0.013, C, 0.03, false); }); }));
  LEGS.forEach((l, row) => both((s) => { const free = l.free * lerp(1, 0.86, y), r = [0.037, 0.034, 0.031, 0.022, 0.0165, 0.0075].map((q) => q * st);
    limb(k, b, limbs, { side: s, row, on: trunk, rest: 0, way: l.way, turn: (l.turn + (s > 0 ? 0 : 0.5)) % 1, out: 1, most: 1.53, share: BEND, arm: row === 1, hip: [s * l.hip[0], -0.1, l.hip[1]], hold: 0.055, lengths: SHARE.map((q) => q * free), home: [s * l.foot[0] * lerp(1, 0.88, y), -lerp(RIDE, YOUNG, y), l.foot[1] * lerp(1, 0.88, y)], youth: y }, (j, L) => {
      if (j < 0) { k.surface(fine(8, 3), fine(10, 5), (u, v) => { const a = v * TAU, q = Math.sin(u * Math.PI) * 0.047 * st + 1e-5; return [Math.sin(a) * q, Math.cos(a) * q, L * 0.45 - Math.cos(u * Math.PI) * 0.046]; }, { color: mix(C.limb, C.dark, 0.35) }); return; } const foot = j === 4, long = foot || j === 0;
      rod(k, C, L, r[j], r[j + 1], { steps: foot ? [20, 8] : long ? [13, 5] : [10, 3], sides: [11, 5], band: foot ? 0 : 0.85, rings: foot ? 9 : 0, bow: foot ? 0.055 : j === 0 ? 0.02 : 0, tip: foot ? 0.6 : 0.95, swell: 0.16 }); const n = Math.round([5, 1, 6, 8, 12][j] * rich ** 3); for (let i = 0; i < n; i++) { const t = 0.12 + (0.8 * (i + 0.6 * dice(i + row * 7))) / n, a = i * 2.4 + row, w = lerp(r[j], r[j + 1], t), arch = foot ? 0.055 * L * Math.sin(Math.PI * t) : 0; hair(k, [Math.sin(a) * w, Math.cos(a) * w + arch, L * t], [Math.sin(a), Math.cos(a), 1.1], foot ? 0.05 : 0.065, HAIR, 0.0027); }
      if (foot) k.surface(fine(8, 2), fine(6, 3), (u, v) => { const a = v * TAU, q = 0.0055 * (1 - 0.85 * u); return [Math.sin(a) * q, Math.cos(a) * q + 0.012 * Math.sin(u * Math.PI), L - 0.036 * (1 - u)]; }, { color: C.horn });
    }); }));
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const eophalangiumPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [1] };

/**
 * It walks on six legs and feels its way with the long second pair. `youth` 1 is a young one of 2 to 3 mm. `jump` is for a fall: all legs flail, and `tumble` turns it over. `tuck` is for
 * being held in fangs: the legs hang limp, trail behind it and only twitch, so it looks best held by its front, with its body away from the hunter, and `search` with it makes them kick. `search` alone has it feel about, `crouch` lets its body down
 * between its knees, `reach` lifts its front legs in alarm, `grip` and `feed` hold food to its jaws and chew. A leg that finds nothing to stand on flails by itself.
 */
export class Eophalangium extends Crawler {
  get ride(): number { return lerp(RIDE, YOUNG, clamp(this.youth)); } protected readonly walk: Gait = { swing: 0.42, stride: [0.75, 1.7], grow: 0.32, lift: 0.26, slack: 0.22, bow: 0.05, leggy: 3 }; private wrap = 0; private lag = 0; private settled = false;
  override place(p: V3, ahead?: V3, up?: V3): void { super.place(p, ahead, up); this.settled = false; }
  protected override carry() { const n = this.now, s = clamp(this.speed), g = this.beat * TAU, c = this.clock, up = 1 - Math.max(n.jump, n.tuck); return { rise: (-0.24 * n.crouch - 0.05 * n.feed + 0.05 * n.reach + 0.022 * Math.sin(c * 1.7) * (1 - s) + 0.035 * s * Math.sin(g * 2)) * up, on: 0.03 * Math.sin(c * 0.8) * (1 - s) * up, rear: this.tumble + 0.12 * n.reach - 0.12 * n.feed, roll: 0.035 * s * Math.sin(g) * up }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock; this.lag = damp(this.lag, clamp(this.turning * 0.03, -0.12, 0.12), 6, dt); P.set(1, 0.02 * Math.sin(c * 1.1), this.lag);
    // How much the ground falls away at its sides: nothing on level ground, most on a thin stem.
    const p = P.out(0, [0.9, -this.ride, 0]) as V3, q = this.ground?.(p) ?? p, d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / this.length; const w = d < 1.2 ? smooth(0.1, 0.8, d) : 0; this.wrap = this.settled ? damp(this.wrap, w, 9, dt) : w; this.settled = true;
    [1, -1].forEach((q, i) => { const chew = n.feed * Math.sin(c * 7 + i * Math.PI); P.set(2 + i * 2, 0.35 + 0.22 * chew + 0.03 * Math.sin(c * 1.3 + i), -q * 0.05); P.set(3 + i * 2, 1.15 - 0.25 * chew - 0.5 * n.reach, 0); });
  }
  /** Round a stem its feet reach up and down along it, instead of all closing in on its waist. */
  protected override stance(l: Limb, m: P3): P3 { const w = this.wrap; return l.row < 0 ? m : [m[0] * (1 - 0.45 * w), m[1], m[2] * (1 + [0.12, 0, 0, 0.2][l.row] * w) + [0, 0, -0.75, 0][l.row] * w]; }
  protected override spread(): number { return 1 + 0.12 * this.now.crouch; }
  /** Flailing: each leg swings its own way round, wide and quick. */
  protected override hang(l: Limb, home: P3): P3 { const c = this.clock, a = c * (9 + 1.7 * dice(l.base)) + l.base * 2.1, wild = Math.max(this.now.jump, this.loose); return l.row < 0 ? home : [l.side * ([1.15, 1.45, 1.5, 1.2][l.row] + 0.35 * wild * Math.sin(a * 0.8 + 1)), lerp(-0.45, 0.5, wild) + 0.65 * wild * Math.sin(a), [1.15, 1.25, -0.35, -1.35][l.row] + 0.4 * wild * Math.cos(a)]; }
  protected override knee(l: Limb) { const f = this.now.tuck, j = this.now.jump * (1 - f), z = [0.45, 0.2, -0.2, -0.55][l.row]; return f + j > 0.01 && l.row >= 0 ? { way: mix([l.side * 0.12, 1, z * 0.5], [l.side * 0.5, 1, z * 0.3], f / (f + j)), w: Math.min(1, f + j) } : null; }
  protected lead(l: Limb): { to: P3; w: number } | null {
    const n = this.now, c = this.clock, s = l.side, P = this.pose, L = this.length, over = Math.abs(Math.atan2(Math.sin(this.tumble), Math.cos(this.tumble))), fly = Math.max(smooth(0.05, 0.3, n.jump), smooth(0.15, 0.5, over)) * (1 - n.tuck);
    if (l.row < 0) { const f = 0.5 + 0.5 * Math.sin(c * 5 + s), rest: P3 = [s * (0.19 + 0.02 * Math.sin(c * 1.4 + s)), -0.24 + 0.05 * Math.sin(c * 3.1 + s * 2), 0.74]; return { to: mix(mix(rest, [s * (0.05 + 0.05 * f), -0.18 - 0.05 * f, 0.66], Math.max(n.feed, n.grip)), [s * 0.12, -0.2, 0.55], n.tuck), w: 1 }; }
    let fold: P3 | null = null; if (n.tuck > 0.01) { const q = c * (5 + 9 * n.search) + l.base * 1.7, kick = Math.max(0, Math.sin(q)) ** 3 * (0.12 + 0.6 * n.search); fold = [s * ([1.02, 1.42, 1.15, 0.72][l.row] - kick * 0.4), -0.4 + kick * 0.8, [-0.1, -0.6, -1.25, -1.85][l.row] - kick * 0.5]; if (l.row !== 1) return { to: fold, w: n.tuck }; }
    if (fly > 0.01 && l.row !== 1) return { to: this.hang(l, l.home[0]), w: fly };
    if (l.row === 1) {
      // The feelers: they sweep ahead in turn, and touch the ground at the end of each sweep.
      const y = clamp(this.youth), m = mix(l.home[0], l.home[1], y), q = c * (1.9 + 1.6 * n.search + 0.8 * clamp(this.speed)) + (s > 0 ? 0 : 2.6), at: P3 = [m[0] * (1 - 0.5 * this.wrap) * (1 + 0.24 * Math.sin(q * 0.5)), -this.ride, m[2] + 0.3 * Math.sin(q * 0.5 + 0.8)], w = P.out(0, at) as V3, g = this.ground?.(w) ?? w, off = smooth(0.9, 1.7, Math.hypot(g[0] - w[0], g[1] - w[1], g[2] - w[2]) / L), to = mix(P.into(0, g), at, off), tap = 0.05 + 0.34 * Math.sin(q) ** 2 + 0.7 * n.reach;
      const feel = mix([to[0], to[1] + tap + 0.25 * this.wrap * tap, to[2]], this.hang(l, m), Math.max(fly, 0.5 * off)); return { to: fold ? mix(feel, fold, n.tuck) : feel, w: 1 };
    }
    if (l.row === 0 && n.reach > 0.01) return { to: [s * (0.95 + 0.08 * Math.sin(c * 6 + s)), 0.75, 1.75], w: n.reach };
    return null;
  }
}
