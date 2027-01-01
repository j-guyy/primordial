import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import type { Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Protacarus crani, a mite of 0.36 to 0.47 mm, among the oldest known. It is seen in crowds and never large, so it is made of very few triangles.
 *
 * From fossils (Klimov and others 2025, doi.org/10.1038/s41598-025-96115-2): a long body, not a round one, with a furrow between its front and its rear and rings on the rear; clear skin; a
 * large rounded knob over its mouth; wide jaws that end in pincers; palps of five joints; four pairs of legs, the last clearly longer than the others and probably good for a leap; on each
 * foot two long thread-like claws with a short peg between them; at least 15 pairs of short hairs on its back that widen to a cut-off tip, and a longer bent pair in front.
 * Ours: how high and how wide it is (the fossils are squashed or cut), the lengths of its legs, its amber colour and the dark food inside it. No eyes are described, so it has none.
 */
const C: Tone & { back: P3; side: P3; belly: P3; gut: P3 } = { back: [0.5, 0.29, 0.12], side: [0.58, 0.37, 0.17], belly: [0.6, 0.42, 0.22], gut: [0.16, 0.07, 0.03], limb: [0.6, 0.4, 0.21], pale: [0.72, 0.56, 0.36], dark: [0.32, 0.17, 0.08], horn: [0.26, 0.13, 0.06] };
const RIDE = 0.2;

/** A joint of a leg along z, the cheapest that still looks round. With four steps or more its ends are closed, with fewer they are open and hide in its neighbours. `bow` arches it, `tip` is its width at the end. */
export const rod = (k: BoneKit, C: Tone, L: number, r0: number, r1: number, o: { steps: [number, number]; sides: [number, number]; band?: number; rings?: number; bow?: number; swell?: number; thin?: number; tip?: number }): void => {
  const over = Math.min(0.25, (r0 * 0.6) / L), n = k.fine(...o.steps), e = n > 3 ? 1 / n : 0, along = (u: number) => (u < e ? lerp(-over, 0, u / e) : u > 1 - e ? lerp(1, 1 + over * 0.4, (u - 1 + e) / e) : e ? (u - e) / (1 - 2 * e) : lerp(-over, 1 + over * 0.4, u)), color = (w: number, v: number): P3 => { const u = clamp(along(w)), up = Math.cos(v * TAU); let c = mix(C.limb, C.pale, 0.45 * smooth(0.2, -0.9, up)); c = mix(c, C.dark, (o.band ?? 0) * smooth(0.45, 0.8, u) * smooth(1, 0.93, u)); if (o.rings) c = mix(c, C.dark, 0.5 * smooth(0.55, 0.95, Math.sin(u * o.rings * TAU))); return mix(c, C.pale, 0.55 * smooth(0.08, 0, u)); };
  k.surface(n, k.fine(...o.sides), (u, v) => { const t = along(u), a = v * TAU, shut = e ? Math.sqrt(clamp(Math.min(u, 1 - u) / e, 0.002, 1)) : 1, w = lerp(r0, r1, clamp(t)) * (1 + (o.swell ?? 0.12) * (Math.sin(clamp(t) * Math.PI) * 0.7 + 1.2 * bump(t - 0.94, 0.07))) * (0.78 + 0.22 * smooth(0, 0.12, t)) * lerp(1, o.tip ?? 0.86, smooth(0.9, 1, t)) * shut; return [Math.sin(a) * w, Math.cos(a) * w * 1.06 + (o.bow ?? 0) * L * Math.sin(Math.PI * clamp(t)), t * L]; }, { color, thin: o.thin ?? 0.12 });
};
/** A flat hair of two triangles. `flare` is its width at the tip as a share of that at its root. */
export const blade = (k: BoneKit, from: P3, way: P3, long: number, w: number, color: P3, flare = 0.1): void => { const l = Math.hypot(...way) || 1, d = way.map((q) => q / l) as P3, a: P3 = Math.abs(d[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0], s: P3 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], n = Math.hypot(...s); k.surface(1, 1, (u, v) => [0, 1, 2].map((c) => from[c] + d[c] * long * u + (s[c] / n) * (v - 0.5) * 2 * w * lerp(1, flare, u)) as P3, { color, thin: 0.5 }); };

const FURROW = 0.13, wide = curve([-0.5, 0.05], [-0.46, 0.115], [-0.34, 0.19], [-0.16, 0.226], [0.02, 0.212], [FURROW, 0.172], [0.21, 0.176], [0.32, 0.142], [0.42, 0.088], [0.48, 0.055], [0.5, 0.03]);
const tall = curve([-0.5, 0.045], [-0.44, 0.11], [-0.3, 0.172], [-0.12, 0.186], [0.04, 0.165], [FURROW, 0.128], [0.22, 0.128], [0.34, 0.094], [0.44, 0.066], [0.5, 0.028]);
/** Rings of the rear, parted by faint grooves. */ const groove = (z: number) => 0.045 * bump(z - FURROW, 0.02) + [-0.02, -0.14, -0.25, -0.35, -0.43].reduce((a, q) => a + 0.02 * bump(z - q, 0.014), 0);
const LEGS = [{ hip: [0.1, 0.27], way: 0.5, foot: [0.27, 0.62], free: 0.52, turn: 0 }, { hip: [0.13, 0.19], way: 1.15, foot: [0.42, 0.37], free: 0.46, turn: 0.5 }, { hip: [0.145, 0.06], way: 1.9, foot: [0.43, -0.07], free: 0.48, turn: 0 }, { hip: [0.14, -0.03], way: 2.35, foot: [0.42, -0.42], free: 0.74, turn: 0.5 }];

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const plump = lerp(1, 0.9, y), stout = lerp(1, 1.15, y); b.add(-1, [0, 0, 0]);
  const skin = (z: number, v: number): P3 => { const a = v * TAU, c = Math.cos(a), g = 1 - groove(z); return [Math.sin(a) * wide(z) * plump * g, c * tall(z) * plump * (c > 0 ? g : 0.82), z]; };
  const paint = (z: number, v: number): P3 => { const c = Math.cos(v * TAU), q = Math.abs(Math.sin(v * TAU)); let o = c > 0 ? mix(C.side, C.back, c) : mix(C.side, C.belly, -c); o = mix(o, C.gut, 0.9 * smooth(0.92, 0.5, q) * smooth(-0.46, -0.3, z) * smooth(0.12, 0, z) * smooth(-0.5, 0.2, c) * (0.8 + 0.2 * Math.sin(z * 40))); return mix(o, C.dark, clamp(groove(z) * 9)); };
  // Its rear and its front are two bones, with the furrow between them.
  const part = (bone: number, z0: number, z1: number, n: [number, number], pin: number) => { k.bone = bone; const at = (u: number) => lerp(z0, z1, 0.5 - Math.sin((0.5 - u) * 2.4) / Math.sin(1.2) / 2); k.surface(k.fine(...n), k.fine(24, 10), (u, v) => { const p = skin(at(u), v), shut = z0 < -0.4 ? Math.sqrt(clamp(u * 9, 0.0004, 1)) : Math.sqrt(clamp((1 - u) * 9, 0.0004, 1)); return [p[0] * shut, p[1] * shut, p[2] - pin]; }, { color: (u, v) => paint(at(u), v), thin: 0.3 }); };
  const front = b.add(0, [0, 0, FURROW]), rear = b.add(front, [0, 0, 0]); part(rear, -0.5, FURROW + 0.02, [18, 7], FURROW); part(front, FURROW - 0.03, 0.5, [14, 5], FURROW);
  // Hairs on its back, which widen to a cut-off tip.
  k.bone = rear; both((s) => { for (let i = 0; i < 13; i++) { const z = 0.09 - 0.047 * i, v = s * (i % 3 === 0 ? 0.035 : i % 3 === 1 ? 0.1 : 0.17), p = skin(z, v); blade(k, [p[0], p[1], p[2] - FURROW], [p[0] * 2.2, 0.5 + p[1], -0.35 - i * 0.05], lerp(0.045, 0.075, dice(i + 3)), 0.0035, C.dark, 2.4); } });
  k.bone = front; both((s) => { for (const [z, v, long, up] of [[0.4, 0.07, 0.06, 0.7], [0.3, 0.09, 0.034, 1], [0.24, 0.16, 0.034, 1]]) { const p = skin(z, s * v); blade(k, [p[0], p[1], p[2] - FURROW], [s * 0.5, up, 0.9], long, 0.0035, C.dark, 1.7); } });
  // Jaws under the knob, and palps beside them.
  both((s) => { k.bone = b.add(front, [s * 0.034, -0.052, 0.36 - FURROW]); rod(k, C, 0.17, 0.04 * stout, 0.016, { steps: [5, 2], sides: [8, 4], tip: 0.4, band: 0.6, thin: 0.3 }); });
  both((s) => { k.bone = b.add(front, [s * 0.075, -0.06, 0.33 - FURROW]); rod(k, C, 0.2, 0.024 * stout, 0.017, { steps: [5, 2], sides: [8, 4], tip: 0.6, bow: 0.12, thin: 0.35 }); });
  last = b.at.length - 1;
  LEGS.forEach((l, row) => both((s) => { const free = l.free * lerp(1, 0.86, y), r = [0.034, 0.027, 0.021, 0.0135].map((q) => q * stout * (row === 3 ? 1.12 : 1));
    limb(k, b, limbs, { side: s, row, on: row < 2 ? front : rear, rest: 0, way: l.way, turn: (l.turn + (s > 0 ? 0 : 0.5)) % 1, out: 0.9, most: 1.5, share: [0, 1.1, 0.75], hip: [s * l.hip[0] * plump, -0.075, l.hip[1] - FURROW], hold: 0.03, lengths: [0.37, 0.29, 0.34].map((q) => q * free), home: [s * l.foot[0] * lerp(1, 0.92, y), -RIDE, l.foot[1] * lerp(1, 0.95, y)], youth: y }, (j, L) => {
      if (j < 0) return; rod(k, C, L, r[j], r[j + 1], { steps: [5, 2], sides: [9, 4], tip: j === 2 ? 0.4 : 0.9, swell: 0.22, band: 0.25, thin: 0.35 }); const more = Math.round((k.detail - 0.5) * 6); for (let n = 0; n < more; n++) { const a = n * 2.4 + j, t = 0.25 + 0.6 * dice(n + j * 7); blade(k, [Math.sin(a) * r[j + 1], Math.cos(a) * r[j + 1], L * t], [Math.sin(a), Math.cos(a), 0.9], 0.04, 0.002, C.dark); }
      if (j === 2) for (const q of [-1, 1]) blade(k, [q * r[3] * 0.25, 0, L * 0.86], [q * 0.35, 0.05, 1], 0.05, 0.004, C.dark, 0.2); // two long, thin claws
    }); }));
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const protacarusPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [1, 2] };

/** `jump` kicks its long hind legs back, and `tumble` turns it over in the air. `feed` works its jaws in turn. `tuck` draws the legs in, as it does when it is caught, and `crouch` presses it down. */
export class Protacarus extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.44, stride: [0.22, 0.46], grow: 0.07, lift: 0.06, slack: 0.06, bow: 0.04 }; private bend0 = 0;
  protected override carry() { const n = this.now, s = clamp(this.speed); return { rise: -0.04 * n.crouch - 0.03 * n.tuck + 0.004 * s * Math.sin(this.beat * TAU * 2), on: 0.012 * n.feed * Math.sin(this.clock * 3), rear: this.tumble - 0.1 * n.feed, roll: 0.02 * s * Math.sin(this.beat * TAU) }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock; this.bend0 += (clamp(this.turning * 0.04, -0.16, 0.16) - this.bend0) * (1 - Math.exp(-8 * dt)); P.set(1, 0.06 * n.feed * (1 + Math.sin(c * 5)) + 0.02 * Math.sin(c * 1.3), this.bend0); P.set(2, -0.08 * n.feed + 0.014 * Math.sin(c * 1.9), -this.bend0 * 1.6);
    [1, -1].forEach((q, i) => { P.set(3 + i, 0.16 + 0.3 * n.feed * Math.sin(c * 9 + i * Math.PI), -q * 0.06); P.set(5 + i, 0.3 + 0.16 * Math.sin(c * 5.3 + i * 2.1), q * (0.2 + 0.12 * Math.sin(c * 3.1 + i))); });
  }
  protected override hang(l: Limb, home: P3): P3 { const j = this.now.jump, w = 0.03 * Math.sin(this.clock * 17 + l.base); return l.row === 3 ? [home[0] * lerp(0.85, 0.55, j), lerp(-0.2, -0.22, j) + w, home[2] - 0.22 * j] : [home[0] * 0.85, -0.2 + w, home[2] + 0.02]; }
  protected lead(l: Limb): { to: P3; w: number } | null {
    const n = this.now, s = l.side, m = l.home[0], over = Math.abs(Math.atan2(Math.sin(this.tumble), Math.cos(this.tumble))), fly = Math.max(smooth(0.1, 0.35, n.jump), smooth(0.12, 0.4, over));
    if (n.tuck > 0.01) return { to: [s * (0.17 + 0.03 * l.row), -0.21 + 0.012 * Math.sin(this.clock * 13 + l.base), [0.42, 0.3, 0.0, -0.18][l.row]], w: n.tuck };
    return fly > 0.01 ? { to: this.hang(l, m), w: fly } : null;
  }
}
