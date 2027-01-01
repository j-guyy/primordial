import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import { claws, hair, joint, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Crussolum, about 35 mm long, the hunter of the Rhynie chert: a centipede of the house centipede's line.
 *
 * From fossils (abdn.ac.uk/rhynie/centipede.htm): a plate under the head in two halves with spines along its front edge; stout poison claws with one strong spine on the
 * thick joint; feelers of many short rings, thick with hairs; leg joints that are five-sided, with rows of spines on the ridges and stronger spines at the ends. The rest of
 * the animal has never been found whole. The 15 pairs of long legs, the last pair the longest, the many-ringed feet, the eight large plates of the back, the big
 * eyes and the long feelers are taken from the living house centipede, Scutigera. So are the three dark stripes; the colours are ours.
 */
const C: Tone & { top: P3; side: P3; cream: P3; belly: P3 } = { top: [0.25, 0.165, 0.09], side: [0.36, 0.25, 0.135], cream: [0.72, 0.58, 0.36], belly: [0.55, 0.42, 0.25], limb: [0.4, 0.265, 0.13], pale: [0.62, 0.47, 0.28], dark: [0.135, 0.075, 0.07], horn: [0.055, 0.03, 0.025] };
const N = 15, MID = 7, PITCH = 0.0585, NECK = 0.4, RIDE = 0.1, zOf = (i: number) => NECK - PITCH * (i + 0.5);
const wide = curve([0, 0.05], [0.25, 0.061], [0.6, 0.06], [0.85, 0.05], [1, 0.034]);
/** Bones: 1 is the middle ring, 2 to 8 the rings before it, 9 the head, 10 to 16 the rings behind it, 17 the end. */
const ring = (i: number) => (i === MID ? 1 : i < MID ? 1 + MID - i : 2 + i), HEAD = 9, END = 17, FANGS = 18, FEEL = 22, FEELERS = 8;
const SHARE = [0.2, 0.21, 0.23, 0.18, 0.18], BEND = [0, 1.2, 0.9, 0.72, 0.55], THICK = [0.0128, 0.0125, 0.0105, 0.0078, 0.0058, 0.003];
const legLong = (i: number) => (i === N - 1 ? 0.86 : lerp(0.42, 0.62, i / (N - 2))), way = (i: number) => lerp(1.08, 1.95, i / (N - 1));

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const fine = (n: number, m = 5) => k.fine(n, m), young = lerp(1, 1.16, y), legs = lerp(1, 0.86, y); b.add(-1, [0, 0, 0]);
  // The whole trunk, the head shield and the eyes are borrowed from the house centipede.
  const section = (i: number, at: number) => k.guess(() => {
    // One ring: soft at the sides, harder below.
    const z0 = PITCH * 0.62, W = (t: number) => wide((i + t) / N) * young;
    k.bone = at; k.surface(fine(9, 5), fine(26, 12), (u, v) => { const a = v * TAU, w = W(u) * (0.9 + 0.07 * Math.sin(u * Math.PI)), c = Math.cos(a); return [Math.sin(a) * w, c * (c > 0 ? 0.034 : 0.036) * young * (0.95 + 0.05 * Math.sin(u * Math.PI)), lerp(z0, -z0, u)]; }, { color: (u, v) => { const c = Math.cos(v * TAU); return mix(mix(C.belly, C.cream, 0.4 * smooth(-0.2, 0.3, c)), C.side, 0.5 * smooth(-0.5, -0.8, c) * Math.sin(u * Math.PI)); }, thin: 0.22 });
    if (i % 2 === 0) {
      // A large plate over this ring and the one behind, with a slit in the middle of its hind edge where the animal breathes, as in the living house centipede.
      const long = i === N - 1 ? PITCH * 0.95 : PITCH * 1.96, from = PITCH * 0.6, f = (u: number, v: number): P3 => { const x = (v - 0.5) * 2, q = Math.abs(x), t = u * long, notch = 0.012 * bump(x, 0.13) * smooth(0.75, 1, u), w = wide((i + 0.5 - 0.1 + t / PITCH) / N) * young * 1.13 * Math.sqrt(1 - 0.32 * smooth(0.86, 1, u) - 0.25 * smooth(0.1, 0, u)), rim = smooth(0, 0.05, u) * smooth(1, 0.96, u); return [x * w, (0.0395 * Math.sqrt(Math.max(0, 1 - q ** 2.3 * 0.93)) + 0.0035 * u + 0.004 * bump(q, 0.16) * rim - 0.0045 * (1 - rim)) * young, from - t + notch - 0.004 * q * q]; };
      k.surface(fine(20, 7), fine(40, 14), f, { color: (u, v) => { const q = Math.abs(v - 0.5) * 2; let o = mix(C.top, C.side, 0.7 * smooth(0.2, 0.9, q)); o = mix(o, C.dark, 0.85 * bump(q, 0.1) + 0.8 * bump(q - 0.62, 0.12) + 0.25 * smooth(0.12, 0, u)); o = mix(o, C.dark, 0.25 * Math.max(0, Math.sin(q * 31 + u * 9) * Math.sin(u * 23 + i))); return mix(mix(o, C.cream, 0.6 * smooth(0.88, 0.99, q)), C.cream, 0.5 * smooth(0.93, 0.98, u)); }, thin: 0.08 });
      k.tube([[0, 0.0432 * young, from - long * 0.8], [0, 0.0425 * young, from - long * 0.93]], () => 0.0022, { color: C.horn }, 4, 5, 0.5);
      for (let m = 0; m < 16; m++) { const p = f(0.1 + 0.85 * dice(i * 31 + m), 0.06 + 0.88 * dice(i * 17 + m * 3)); hair(k, p, [p[0] * 9, 1, -0.9], 0.011, C.pale, 0.0007); }
    }
    k.ball([0, -0.034 * young, 0], [W(0.5) * 0.55, 0.0052, PITCH * 0.4], { color: C.side, thin: 0.1 }, 6, 10); // the belly plate
  });
  let from = b.add(0, [0, 0, zOf(MID)]); section(MID, from); for (let i = MID - 1; i >= 0; i--) { from = b.add(from, [0, 0, PITCH]); section(i, from); }
  // The head: a rounded shield, large eyes at the sides, mouthparts below.
  const head = (k.bone = b.add(from, [0, 0.002, PITCH * 0.45])), H = 0.098 * young;
  k.guess(() => k.surface(fine(26, 10), fine(36, 14), (u, v) => { const t = 1 - (1 - u) ** 1.3, a = v * TAU, c = Math.cos(a), w = curve([0, 0.04], [0.25, 0.053], [0.6, 0.051], [0.85, 0.036], [1, 0.012])(t) * young * Math.sqrt(Math.max(0.0005, 1 - smooth(0.9, 1, t) ** 2)); return [Math.sin(a) * w, c * (c > 0 ? 0.037 : 0.027) * young * Math.sqrt(Math.max(0.0004, 1 - t ** 3.2)) - 0.0022 * bump(Math.abs(Math.sin(a)) - 0.42, 0.08) * (c > 0 ? 1 : 0), lerp(-0.012, H, t)]; }, { color: (u, v) => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); return c < 0 ? C.belly : mix(mix(C.top, C.side, 0.5 * q), C.dark, 0.8 * bump(q - 0.42 + 0.2 * u, 0.1) + 0.6 * bump(q, 0.07) * (1 - u)); }, thin: 0.06 }));
  both((s) => {
    k.guess(() => k.ball([s * 0.0425 * young, 0.008, H * 0.6], [0.0165 * young, 0.0185 * young, 0.0265 * young], { color: (u, v) => mix(LENS, [0.2, 0.08, 0.07], 0.55 * Math.abs(Math.sin(u * 40) * Math.sin(v * 46))) }, 16, 22)); // made of many facets
    k.tube([[s * 0.026, -0.022, H * 0.3], [s * 0.03, -0.03, H * 0.75], [s * 0.012, -0.03, H * 1.06]], (t) => 0.0068 * (1 - 0.5 * t) * Math.sqrt(Math.max(0, 1 - t ** 9)), { color: mix(C.limb, C.dark, 0.3) }, 9, 8); k.ball([s * 0.0125, -0.024, H * 0.78], [0.011, 0.01, 0.02], { color: C.side }, 7, 10);
    k.ball([s * 0.024, 0.006, H * 0.93], [0.0085, 0.0085, 0.009], { color: C.limb }, 6, 9); // where a feeler is fixed
  });
  from = 1; for (let i = MID + 1; i < N; i++) { from = b.add(from, [0, 0, -PITCH]); section(i, from); }
  k.bone = b.add(from, [0, 0, -PITCH * 0.5]); k.surface(fine(10, 6), fine(18, 9), (u, v) => { const a = v * TAU, w = 0.031 * young * Math.sqrt(Math.max(0.0005, 1 - u ** 2.4)); return [Math.sin(a) * w, Math.cos(a) * w * 0.85, 0.01 - u * 0.034]; }, { color: (u) => mix(C.side, C.dark, 0.5 * u), thin: 0.1 }); both((s) => k.tube([[s * 0.012, 0, -0.012], [s * 0.017, -0.002, -0.03]], (t) => 0.005 * (1 - 0.6 * t), { color: C.limb }, 4, 7));
  // The poison claws: the first legs, turned into fangs, under the head. The plate they stand on has a row of spines in front.
  both((s) => {
    k.bone = ring(0); k.ball([s * 0.0205, -0.034 * young, 0.028], [0.0195, 0.009, 0.026], { color: C.limb }, 8, 12); for (let i = 0; i < 4; i++) k.tube([[s * (0.006 + i * 0.0085), -0.036 * young, 0.05], [s * (0.006 + i * 0.009), -0.037 * young, 0.064 - i * 0.002]], (t) => 0.0019 * (1 - 0.85 * t), { color: C.horn }, 4, 5);
    const arm = (k.bone = b.add(ring(0), [s * 0.037, -0.034 * young, 0.036])); joint(k, C, 0.046, 0.0145, 0.0125, { sides: 14, steps: 12, band: 0.35 }); k.tube([[-s * 0.009, 0, 0.022], [-s * 0.019, 0.001, 0.03]], (t) => 0.0026 * (1 - 0.85 * t), { color: C.horn }, 4, 6); // its one strong spine
    k.bone = b.add(arm, [0, 0, 0.046]); joint(k, C, 0.02, 0.0112, 0.0098, { sides: 12, steps: 8 }); k.tube([[0, 0, 0.018], [-s * 0.001, 0, 0.032], [-s * 0.0085, -0.001, 0.047], [-s * 0.02, -0.002, 0.056]], (t) => 0.0088 * Math.pow(1 - 0.95 * t, 0.75), { color: (t) => mix(C.limb, C.horn, smooth(0.05, 0.45, t)) }, 16, 9);
  });
  // Feelers of very many rings.
  both((s) => { let on = head; const L = 0.128; for (let j = 0; j < FEELERS; j++) { on = k.bone = b.add(on, j ? [0, 0, L] : [s * 0.025, 0.008, H * 0.95]); const r0 = 0.0062 * Math.pow(1 - j / (FEELERS + 1.2), 0.9), r1 = 0.0062 * Math.pow(1 - (j + 1) / (FEELERS + 1.2), 0.9), n = 11; k.surface(k.fine(n * 2, n), fine(8, 5), (u, v) => { const a = v * TAU, w = lerp(r0, r1, u) * (0.86 + 0.24 * Math.abs(Math.sin(u * n * Math.PI))) * (j === FEELERS - 1 ? Math.sqrt(Math.max(0.001, 1 - u ** 8)) : 1); return [Math.sin(a) * w, Math.cos(a) * w, lerp(-0.002, L + 0.001, u)]; }, { color: (u) => mix(mix(C.limb, C.pale, 0.35), C.dark, 0.35 + 0.35 * Math.cos(u * n * TAU)), thin: 0.15 }); for (let m = 0; m < 9; m++) { const a = m * 2.4; hair(k, [Math.sin(a) * r1, Math.cos(a) * r1, L * (m + 0.4) / 9], [Math.sin(a), Math.cos(a), 1], 0.0085, C.pale, 0.0006); } } });
  last = b.at.length - 1;
  // The legs. Five-sided joints with spines on the ridges, and feet of many rings.
  for (let i = 0; i < N; i++) both((s) => {
    const free = legLong(i) * legs, tail = i === N - 1, w = wide((i + 0.5) / N) * young, st = lerp(1, 1.08, y) * (tail ? 0.92 : 1), a = way(i), out = free * 0.66;
    limb(k, b, limbs, { side: s, row: i, on: ring(i), rest: ring(i), way: tail ? 2.75 : a, turn: (i * 0.135 + (s > 0 ? 0 : 0.5)) % 1, out: 1, most: 1.2, share: tail ? [0, 0.35, 0.3, 0.3, 0.3] : BEND, arm: tail, hip: [s * w * 1.0, -0.02 * young, 0], hold: 0.014, lengths: SHARE.map((q) => q * free), home: [s * (w * 1.0 + Math.sin(a) * out), -RIDE - 0.03, Math.cos(a) * out], youth: y }, (j, L) => {
      if (j < 0) { k.ball([0, 0, L * 0.4], [0.0142 * st, 0.0142 * st, 0.0145], { color: mix(C.limb, C.dark, 0.25) }, 6, 9); return; } const r0 = THICK[j] * st, r1 = THICK[j + 1] * st;
      if (j < 3) { joint(k, C, L, r0, r1, { edges: 5, sides: 15, steps: 11, band: 0.85, tall: 1 }); for (let m = 0; m < 10; m++) { const e = ((m % 5) / 5) * TAU, t = 0.24 + 0.13 * m * 0.5 + 0.05 * (m % 2), r = lerp(r0, r1, t) * 1.12; hair(k, [Math.sin(e) * r, Math.cos(e) * r, t * L], [Math.sin(e), Math.cos(e), 1.7], 0.0085, C.dark, 0.0009); } both((q) => k.tube([[q * r1 * 0.8, 0, L * 0.93], [q * r1 * 1.9, r1 * 0.3, L * 1.04]], (t) => 0.0016 * (1 - 0.85 * t), { color: C.horn }, 3, 4)); }
      else { const n = j === 3 ? 7 : 9; k.surface(k.fine(n * 2, n), fine(8, 5), (u, v) => { const q = v * TAU, r = lerp(r0, r1, u) * (0.9 + 0.17 * Math.abs(Math.sin(u * n * Math.PI))) * (j === 4 ? Math.sqrt(Math.max(0.0004, 1 - u ** 14)) : 1); return [Math.sin(q) * r, Math.cos(q) * r, L * lerp(-0.02, j === 4 ? 0.965 : 0.99, u)]; }, { color: (u) => mix(mix(C.pale, C.limb, 0.4), C.dark, 0.35 * Math.max(0, Math.cos(u * n * TAU)) + 0.5 * bump(u - 0.8, 0.1) * (j === 3 ? 1 : 0)), thin: 0.18 }); for (let m = 0; m < 6; m++) hair(k, [0, -r1, L * (0.15 + 0.14 * m)], [0.5 * (m % 2 ? 1 : -1), -1, 1.2], 0.008, C.pale, 0.0006); if (j === 4) claws(k, L, r1 * 1.25, C, 0.02, false); }
    });
  });
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const crussolumPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [...Array.from({ length: N }, (_, i) => ring(i)), HEAD, END] };

/** `search` sweeps the feelers over the ground before it. `reach` lifts its front, opens the poison claws and throws its first legs forwards; `grip` strikes: the front shoots ahead, and claws and legs close. `feed` chews. `crouch` lies low. */
export class Crussolum extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.42, stride: [0.24, 0.6], grow: 0.1, lift: 0.04, slack: 0.06, bow: 0.1 }; private bow = 0; private wave = 0;
  protected override carry() { const n = this.now, s = clamp(this.speed); return { rise: -0.035 * n.crouch - 0.045 * n.tuck + 0.002 * Math.sin(this.clock * 1.7) * (1 - s), on: 0.1 * n.grip * n.reach - 0.035 * n.reach * (1 - n.grip), rear: 0, roll: 0.01 * s * Math.sin(this.beat * TAU) }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock, ease = 1 - Math.exp(-6 * dt); this.bow += (clamp(this.turning * 0.07, -0.13, 0.13) - this.bow) * ease; this.wave += ((0.012 + 0.045 * clamp(this.speed / 2.5) + 0.02 * n.search) * (1 - 0.6 * n.reach) - this.wave) * ease;
    // Waves run back along the body, and it bends over humps in the ground.
    const [front, rear] = this.gaps(0.36, dt), g = this.beat * TAU * 0.5, sway = (i: number) => this.wave * Math.sin(g + c * 0.7 - i * 0.62), lift = -0.075 * n.reach * (1 - n.grip) + 0.03 * n.grip * n.reach; P.set(1, 0, 0);
    for (let i = MID - 1; i >= 0; i--) P.set(ring(i), front * 0.62 + (i < 4 ? lift : 0), this.bow + sway(i) + 0.05 * n.search * Math.sin(c * 1.1) * (i < 4 ? 1 : 0)); for (let i = MID + 1; i < N; i++) P.set(ring(i), -rear * 0.62, -this.bow * 0.9 - sway(i));
    P.set(HEAD, 0.05 + 0.12 * n.search + 0.16 * n.reach * (1 - n.grip) - 0.06 * n.feed * Math.sin(c * 6), this.bow - sway(-1) * 2.2 + 0.1 * n.search * Math.sin(c * 1.1 + 0.6)); P.set(END, -rear * 0.4, -this.bow);
    [1, -1].forEach((q, i) => {
      const open = n.reach * (1 - n.grip), shut = n.grip, chew = n.feed * Math.sin(c * 6.5 + i * Math.PI); P.set(FANGS + i * 2, 0.03 - 0.1 * open, q * (-0.1 + 0.55 * open - 0.12 * shut + 0.1 * chew)); P.set(FANGS + 1 + i * 2, 0, q * (-0.42 + 0.75 * open - 0.32 * shut + 0.16 * chew));
      // The feelers wave slowly, sweep low when it searches, and stream back when it runs.
      const run = clamp(this.speed / 4), h = n.search; for (let j = 0; j < FEELERS; j++) { const t = c * (1.5 + 1.7 * h) + i * 2.4 - j * 0.55, a = (0.06 + 0.07 * h) * (1 - 0.5 * run); P.set(FEEL + i * FEELERS + j, j ? lerp(0.075, 0.03, h) + a * 0.7 * Math.sin(t * 1.13 + 1) + 0.05 * run : lerp(-0.42, -0.02, h) - 0.1 * n.reach + a * Math.sin(t * 0.9), q * (j ? lerp(0.05, 0.02, h) + a * Math.sin(t) + 0.09 * run : lerp(0.42, 0.3, h) + 0.3 * run + 0.22 * h * Math.sin(c * 2.1 + i * 2.2))); }
    });
  }
  protected override spread() { return 1 + 0.14 * this.now.crouch; }
  /** Thrown forwards, its first legs keep their knees out to the sides. */ protected override knee(l: Limb) { return l.row < 4 && this.now.reach > 0.01 ? { way: [l.side * 0.92, 0.38, 0] as P3, w: this.now.reach } : null; }
  protected override hang(l: Limb, home: P3): P3 { return l.row === N - 1 ? home : [home[0] * 0.9, -0.12, home[2] - 0.03]; }
  protected lead(l: Limb, i: number): { to: P3; w: number } | null {
    const n = this.now, c = this.clock, s = l.side, P = this.pose, at = (p: P3): P3 => P.into(0, P.out(l.rest, p));
    if (l.arm) return { to: at([s * (0.2 + 0.03 * Math.sin(c * 0.9 + s)), 0.055 + 0.02 * Math.sin(c * 1.2 + i) - 0.05 * n.crouch, -0.72 + 0.03 * clamp(this.speed / 3)]), w: 1 }; // the last pair is carried behind, like a second pair of feelers
    if (l.row < 4 && n.reach > 0.01) { const open: P3 = [s * (0.2 - l.row * 0.015 + 0.01 * Math.sin(c * 11 + i)), 0.1 - 0.02 * l.row, 0.24 - 0.03 * l.row], shut: P3 = [s * 0.05, -0.075, 0.17 - 0.03 * l.row]; return { to: at(mix(open, shut, n.grip)), w: n.reach }; }
    if (l.row < 3 && n.grip > 0.01) return { to: at([s * 0.05, -0.08, 0.15 - 0.03 * l.row + 0.005 * Math.sin(c * 3 + i)]), w: n.grip };
    return null;
  }
}
