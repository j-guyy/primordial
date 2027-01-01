import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import { hair, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Heterocrania rhyniensis, about 15 mm long, a euthycarcinoid of the pools: from the line that led to centipedes and millipedes.
 *
 * From fossils (abdn.ac.uk/rhynie/euthy.htm; Edgecombe and others 2020, doi.org/10.1073/pnas.1920733117): a head domed above and flat below, with jaws under it; round eyes of
 * some 90 to 150 lenses on short stalks (120 here); a front trunk under probably five wide arched plates, each over two smaller belly plates, with a shelf along each side; ten pairs of legs, shorter
 * towards the rear, of some sixteen box-shaped joints that shrink to a sharp spine, each with a short spur below; then five narrow rings without legs, and a pointed tail spine.
 * How long the tail spine was is not known, nor whether it had feelers: ours are short, like those of other euthycarcinoids. Its colours are a guess too.
 */
const C: Tone & { top: P3; side: P3; belly: P3 } = { top: [0.21, 0.135, 0.07], side: [0.34, 0.225, 0.115], belly: [0.5, 0.385, 0.23], limb: [0.41, 0.285, 0.155], pale: [0.6, 0.47, 0.29], dark: [0.12, 0.075, 0.055], horn: [0.085, 0.05, 0.03] };
const RIDE = 0.088, PLATES = 5, REAR = 5, LEGS = 10, P0 = 0.36, PLONG = 0.098, RLONG = 0.046;
const halfWide = curve([0, 0.098], [1.5, 0.128], [3, 0.12], [4.3, 0.096], [5, 0.068]), narrow = (i: number) => lerp(0.047, 0.033, i / REAR);
/** Bones: 1 is the third plate, 2 and 3 the two before it, 4 the head, 5 and 6 the plates behind, then the narrow rings, the tail spine, and the feelers. */
const plate = (i: number) => (i <= 2 ? 3 - i : 2 + i), HEAD = 4, RINGS = 7, SPINE = RINGS + REAR, FEEL = SPINE + 1, FEELERS = 3, zP = (i: number) => P0 - PLONG * (i + 0.5);

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const fine = (n: number, m = 5) => k.fine(n, m), big = lerp(1, 1.12, y); b.add(-1, [0, 0, 0]);
  const section = (i: number, at: number) => {
    const wd = (t: number) => halfWide(i + t) * lerp(1, 0.95, y); k.bone = at;
    // The arched plate: smooth in front, where it slides under the one before, a row of low knobs across it, a raised hind edge, and the shelf at each side.
    const long = PLONG * 1.2, top = (u: number, v: number): P3 => { const x = (v - 0.5) * 2, q = Math.abs(x), t = u * 1.2 - 0.1, w = wd(clamp(t)) * (1 - 0.1 * smooth(0.18, 0, u) - 0.05 * smooth(0.93, 1, u)), shelf = smooth(0.7, 0.8, q), arch = 0.05 * Math.sqrt(Math.max(0, 1 - Math.min(1, q / 0.84) ** 2.2)); return [x * w * (1 + 0.05 * shelf * smooth(0.2, 1, u)), arch + 0.004 * shelf - 0.011 * smooth(0.84, 1, q) + 0.0085 * u + 0.0022 * smooth(0.86, 0.95, u) - 0.004 * smooth(0.97, 1, u) + 0.0012 * Math.sin(u * 44) * smooth(0.28, 0.1, u) - 0.003, 0.5 * PLONG + 0.1 * PLONG - u * long - 0.03 * shelf * u * (q - 0.7)]; };
    k.surface(fine(26, 9), fine(54, 18), top, { color: (u, v) => { const q = Math.abs(v - 0.5) * 2; let o = mix(C.top, C.side, 0.65 * smooth(0.25, 0.75, q)); o = mix(o, C.dark, 0.55 * bump(q, 0.07) + 0.55 * bump(q - 0.76, 0.05) + 0.3 * smooth(0.22, 0.02, u)); o = mix(o, C.pale, 0.38 * Math.max(0, Math.sin(q * 23 + i * 2 + Math.sin(u * 9))) * Math.max(0, Math.sin(u * 13 + q * 7 + i)) * smooth(0.1, 0.25, q)); return mix(mix(o, C.pale, 0.45 * smooth(0.9, 0.99, q)), C.pale, 0.4 * smooth(0.93, 0.99, u)); }, thin: (_, v) => 0.05 + 0.3 * smooth(0.85, 1, Math.abs(v - 0.5) * 2) });
    for (let m = 0; m < 13; m++) { const v = 0.16 + (0.68 * m) / 12, p = top(0.62 + 0.1 * dice(m + i * 9), v); k.ball([p[0], p[1] - 0.0006, p[2]], [0.0036, 0.0028, 0.0042], { color: mix(C.side, C.pale, 0.3) }, 5, 7); }
    // Below it the soft body, and two narrower belly plates for each plate above.
    k.surface(fine(8, 5), fine(26, 12), (u, v) => { const a = v * TAU, w = wd(1 - u) * 0.72, c = Math.cos(a); return [Math.sin(a) * w, c * (c > 0 ? 0.035 : 0.036) + 0.002, lerp(-0.62, 0.62, u) * PLONG]; }, { color: (_, v) => mix(C.belly, C.side, 0.5 * smooth(0, 0.6, Math.cos(v * TAU))), thin: 0.2 });
    for (const h of [0, 1]) k.surface(fine(8, 5), fine(18, 9), (u, v) => { const x = (v - 0.5) * 2, w = wd(0.5) * 0.52; return [-x * w, -0.0355 - 0.0035 * Math.sin(u * Math.PI) ** 0.5 + 0.012 * x * x, (0.46 - h * 0.5 - u * 0.44) * PLONG]; }, { color: (u) => mix(C.side, C.belly, 0.6 + 0.3 * Math.sin(u * Math.PI)), thin: 0.1 });
  };
  let from = b.add(0, [0, 0, zP(2)]); section(2, from); for (const i of [1, 0]) { from = b.add(from, [0, 0, PLONG]); section(i, from); }
  // The head: a round shield, domed above and flat below.
  const head = (k.bone = b.add(from, [0, 0.001, PLONG * 0.42])), H = 0.138 * big, wide = curve([0, 0.09], [0.3, 0.096], [0.65, 0.083], [0.88, 0.055], [1, 0.03]), dome = (u: number, v: number): P3 => { const t = 1 - (1 - u) ** 1.4, a = v * TAU, c = Math.cos(a), s = Math.sin(a), end = Math.sqrt(Math.max(0.0006, 1 - smooth(0.82, 1, t) ** 2.4)); return [Math.sign(s) * Math.abs(s) ** 0.85 * wide(t) * big * end, c > 0 ? c * 0.051 * end * Math.sqrt(Math.max(0.02, 1 - t ** 2.6 * 0.75)) - 0.004 - 0.006 * t : c * 0.026 * end - 0.004 - 0.006 * t, lerp(-0.02, H, t)]; };
  k.surface(fine(34, 12), fine(48, 18), dome, { color: (u, v) => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); if (c < -0.05) return mix(C.belly, C.side, 0.4 * u); let o = mix(C.top, C.side, 0.6 * smooth(0.5, 1, q)); o = mix(o, C.dark, 0.5 * bump(q, 0.06) * smooth(0.9, 0.3, u) + 0.45 * bump(q - 0.45 + 0.3 * u, 0.07)); o = mix(o, C.pale, 0.35 * Math.max(0, Math.sin(q * 21 + u * 5)) * Math.max(0, Math.sin(u * 19 + q * 4))); return mix(o, C.pale, 0.45 * smooth(0.1, -0.05, c)); }, thin: 0.06 });
  both((s) => {
    // Round eyes of many lenses, on short stalks at the front corners.
    const e: P3 = [s * 0.066 * big, 0.018, H * 0.8]; k.tube([[s * 0.045 * big, 0.008, H * 0.66], [s * 0.056 * big, 0.013, H * 0.73], e], (t) => 0.0135 * (1 - 0.12 * Math.sin(t * Math.PI)) * big, { color: (t) => mix(C.side, C.pale, 0.6 * Math.sin(t * Math.PI)), thin: 0.15 }, 9, 12); k.ball(e, [0.0195 * big, 0.0195 * big, 0.0195 * big], { color: LENS }, 16, 20);
    for (let m = 0; m < 120; m++) { const h = 1 - (2 * (m + 0.5)) / 120, a = m * 2.39996, r = Math.sqrt(1 - h * h), n: P3 = [Math.sin(a) * r, h, Math.cos(a) * r]; if (n[0] * s < -0.45 || n[2] < -0.75) { k.ball(e, [0.002, 0.002, 0.002], { color: LENS }, 3, 5); continue; } k.ball([e[0] + n[0] * 0.0178 * big, e[1] + n[1] * 0.0178 * big, e[2] + n[2] * 0.0178 * big], [0.0029, 0.0029, 0.0029], { color: LENS }, 5, 7); }
    k.tube([[s * 0.034, -0.026, H * 0.36], [s * 0.03, -0.036, H * 0.58], [s * 0.008, -0.034, H * 0.74]], (t) => 0.0115 * (1 - 0.6 * t), { color: (t) => mix(C.limb, C.horn, smooth(0.5, 1, t)) }, 9, 9); // a jaw
  });
  k.ball([0, -0.031, H * 0.8], [0.024, 0.0085, 0.019], { color: C.side }, 8, 12); // the lip
  from = 1; for (const i of [3, 4]) { from = b.add(from, [0, 0, -PLONG]); section(i, from); }
  // Five narrow rings without legs, and the spine.
  for (let i = 0; i < REAR; i++) {
    from = k.bone = b.add(from, [0, i ? 0 : 0.004, i ? -RLONG : -PLONG * 0.5 - RLONG * 0.45]); const w0 = narrow(i), w1 = narrow(i + 1) * 1.04;
    k.surface(fine(14, 7), fine(28, 12), (u, v) => { const a = v * TAU, c = Math.cos(a), w = lerp(w0 * 0.9, w1 * 1.1, u) * (1 + 0.05 * smooth(0.75, 0.92, u)) * (1 - 0.14 * smooth(0.12, 0, u) - 0.1 * smooth(0.95, 1, u)); return [Math.sin(a) * w, c * w * (c > 0 ? 0.82 : 0.72), RLONG * 0.62 - u * RLONG * 1.2]; }, { color: (u, v) => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); return mix(mix(c > 0 ? mix(C.top, C.side, 0.7 * q) : mix(C.side, C.belly, -c), C.dark, 0.35 * smooth(0.2, 0, u) + 0.4 * bump(q, 0.1) * (c > 0 ? 1 : 0)), C.pale, 0.55 * smooth(0.9, 0.98, u)); }, thin: 0.08 });
    both((s) => k.tube([[s * w1 * 0.98, 0.004, -RLONG * 0.36], [s * w1 * 1.32, 0.005, -RLONG * 0.72]], (t) => 0.0042 * (1 - 0.88 * t), { color: C.horn }, 4, 6));
  }
  k.bone = b.add(from, [0, 0.002, -RLONG * 0.5]); k.guess(() => { k.surface(fine(26, 10), fine(16, 8), (u, v) => { const a = v * TAU, r = 0.0235 * (1 - 0.95 * u) ** 0.8 * (1 + 0.09 * Math.cos(a * 3)); return [Math.sin(a) * r, Math.cos(a) * r * 0.85 + 0.012 * u * u, 0.008 - u * 0.158]; }, { color: (u) => mix(C.side, C.horn, smooth(0.1, 0.9, u)), thin: 0.05 }); for (let m = 0; m < 8; m++) hair(k, [0.012 * (m % 2 ? 1 : -1) * (1 - m * 0.1), 0.006, -0.014 * m - 0.01], [m % 2 ? 0.8 : -0.8, 0.5, -1.4], 0.012, C.pale, 0.0008); });
  // Short feelers: a guess.
  both((s) => { let on = head; for (let j = 0; j < FEELERS; j++) { on = k.bone = b.add(on, j ? [0, 0, 0.036] : [s * 0.03 * big, -0.012, H * 0.9]); k.guess(() => k.surface(fine(18, 8), fine(12, 7), (u, v) => { const a = v * TAU, r = lerp(0.0078 - j * 0.0019, 0.0062 - j * 0.0019, u) * (0.85 + 0.25 * Math.abs(Math.sin(u * 4 * Math.PI))) * (j === 2 ? Math.sqrt(Math.max(0.001, 1 - u ** 6)) : 1); return [Math.sin(a) * r, Math.cos(a) * r, lerp(-0.002, 0.037, u)]; }, { color: (u) => mix(C.limb, C.dark, 0.3 + 0.3 * Math.cos(u * 4 * TAU)), thin: 0.15 })); } });
  last = b.at.length - 1;
  // Ten pairs of legs. Four box-shaped joints are drawn on each bone, and each has its spur.
  for (let i = 0; i < LEGS; i++) both((s) => {
    const p = i >> 1, free = lerp(0.235, 0.15, i / (LEGS - 1)) * lerp(1, 0.92, y), w = halfWide(p + 0.5) * 0.7 * lerp(1, 0.95, y), way = lerp(1.2, 1.95, i / (LEGS - 1)), out = free * 0.66, r = [0.0148, 0.0122, 0.0094, 0.0064, 0.0014].map((q) => q * lerp(1, 0.8, i / 9)), z = (i % 2 ? -0.24 : 0.24) * PLONG;
    limb(k, b, limbs, { side: s, row: i, on: plate(p), rest: plate(p), way, turn: (i * 0.14 + (s > 0 ? 0 : 0.5)) % 1, out: 1, most: 1.35, share: [0, 0.75, 0.65, 0.5], hip: [s * w, -0.03, z], hold: 0.014, lengths: [0.3, 0.27, 0.24, 0.19].map((q) => q * free), home: [s * (w + Math.sin(way) * out), -RIDE, z + Math.cos(way) * out], youth: y }, (j, L) => {
      if (j < 0) { k.ball([0, 0, L * 0.4], [0.0165, 0.0158, 0.015], { color: C.side }, 7, 10); return; }
      const n = j === 3 ? 3 : 4; k.surface(k.fine(n * 6, n * 2), k.fine(12, 8), (u, v) => { const a = v * TAU, f = (u * n) % 1, base = lerp(r[j], r[j + 1], u), box = 1 + 0.13 * smooth(0.55, 0.9, f) - 0.2 * smooth(0.93, 1, f) - 0.17 * smooth(0.14, 0, f), sq = 1 + 0.09 * Math.cos(a * 4 + Math.PI); return [Math.sin(a) * base * box * sq * 0.9, Math.cos(a) * base * box * sq * 1.12, L * lerp(-0.03, 1, u)]; }, { color: (u, v) => { const f = (u * n) % 1; return mix(mix(mix(C.limb, C.pale, 0.35 * smooth(0, -0.9, Math.cos(v * TAU))), C.dark, 0.5 * smooth(0.55, 0.85, f) * smooth(1, 0.92, f)), j === 3 ? C.horn : C.pale, j === 3 ? smooth(0.35, 0.85, u) : 0.5 * smooth(0.12, 0, f)); }, thin: 0.12 });
      for (let m = 0; m < n; m++) { const t = (m + 0.85) / n, R = lerp(r[j], r[j + 1], t); if (j < 3 || m < 2) k.tube([[0, -R * 0.9, L * t], [0, -R * 1.2 - 0.0085, L * t + 0.005]], (q) => 0.0024 * (1 - 0.88 * q), { color: C.horn }, 3, 5); hair(k, [s * R, 0, L * t], [s, 0.3, 0.9], 0.009, C.pale, 0.0007); }
    });
  });
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const heterocraniaPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [HEAD, ...Array.from({ length: PLATES }, (_, i) => plate(i)), ...Array.from({ length: REAR }, (_, i) => RINGS + i)] };

/** `swim` lifts its feet off the bottom and rows: a wave of strokes runs from the last legs to the first, spread wide on the way back and folded on the way forwards. The level sets how fast it moves. `feed` works its jaws in the mud, `search` feels about, and `crouch` and `tuck` press it down under its plates. */
export class Heterocrania extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.38, stride: [0.13, 0.26], grow: 0.08, lift: 0.026, slack: 0.045, bow: 0.02 }; private bow = 0; private row = Math.random() * TAU;
  protected override carry() { const n = this.now, s = clamp(this.speed); return { rise: -0.024 * n.crouch - 0.032 * n.tuck - 0.006 * n.feed + 0.006 * n.swim * Math.sin(this.row), on: 0.01 * n.feed * Math.sin(this.clock * 1.6), rear: -0.05 * n.feed + 0.02 * n.swim * Math.sin(this.row * 0.5), roll: 0.02 * n.swim * Math.sin(this.clock * 1.1) + 0.006 * s * Math.sin(this.beat * TAU) }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock, s = clamp(this.speed / 1.2), ease = 1 - Math.exp(-6 * dt); this.bow += (clamp(this.turning * 0.07, -0.13, 0.13) - this.bow) * ease; this.row += dt * lerp(7, 15, clamp(this.speed / 2)) * (n.swim > 0.01 ? 1 : 0); const [front, rear] = this.gaps(0.3, dt), dry = 1 - n.swim;
    P.set(1, 0, 0); for (const i of [1, 0]) P.set(plate(i), front * 0.8 * dry + 0.03 * n.feed + 0.012 * n.swim * Math.sin(this.row - i), this.bow + 0.012 * s * Math.sin(this.beat * Math.PI)); P.set(HEAD, 0.03 + front * 0.5 * dry + n.feed * (0.13 + 0.05 * Math.sin(c * 5.1)) - 0.05 * n.swim + 0.015 * Math.sin(c * 0.8), this.bow + 0.05 * Math.sin(c * 0.5) + 0.1 * n.search * Math.sin(c * 1.4));
    for (const i of [3, 4]) P.set(plate(i), -rear * 0.7 * dry + 0.02 * n.swim * Math.sin(this.row - i), -this.bow * 0.9);
    // The narrow rear is carried a little up, sways as it walks, and beats up and down when it swims.
    for (let i = 0; i < REAR; i++) P.set(RINGS + i, (i ? 0.018 : 0.03) - rear * 0.1 * dry + 0.085 * n.swim * Math.sin(this.row * 0.5 - i * 0.55), -this.bow * 0.8 + 0.035 * (0.3 + s) * Math.sin(c * 1.2 + this.beat * TAU * 0.5 - i * 0.5)); P.set(SPINE, 0.05 + 0.1 * n.swim * Math.sin(this.row * 0.5 - 3), -this.bow * 0.7 + 0.05 * Math.sin(c * 1.2 - 2.6));
    [1, -1].forEach((q, i) => { for (let j = 0; j < FEELERS; j++) { const t = c * (1.8 + 2 * n.search) + i * 2.2 - j * 0.7, a = 0.1 + 0.08 * n.search; P.set(FEEL + i * FEELERS + j, (j ? 0.1 : -0.06) + a * Math.sin(t) + 0.06 * n.feed, q * ((j ? 0.1 : 0.4) + a * Math.sin(t * 0.8 + 1) + 0.12 * n.swim)); } });
  }
  protected override hang(l: Limb, home: P3): P3 { return [home[0] * 0.96, -0.105, home[2] - 0.02]; }
  protected lead(l: Limb): { to: P3; w: number } | null {
    const n = this.now; if (n.swim < 0.01) return null;
    // Back with the leg stretched wide, forwards folded close and low.
    const p = (((this.row / TAU + l.row * 0.11) % 1) + 1) % 1, push = p < 0.45, t = push ? p / 0.45 : (p - 0.45) / 0.55, e = 0.5 - 0.5 * Math.cos(Math.PI * t), reach = 1 - 0.2 * Math.sin(Math.PI * t) * (push ? 0 : 1), m = l.home[0], dz = lerp(0.075, -0.085, push ? e : 1 - e) * (1 - l.row * 0.035), P = this.pose;
    return { to: P.into(0, P.out(l.rest, [m[0] * 0.98 * reach, -0.05 - (push ? 0.028 : 0.004) * Math.sin(Math.PI * t), m[2] + dz])), w: n.swim };
  }
}
