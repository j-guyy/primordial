import { clamp, lerp, smooth } from '../core/noise.ts';
import { unit } from '../world/footing.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, Shape, type Build } from './rig.ts';
import { bristles, claws, hair, joint, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * Palaeocharinus, the trigonotarbid that is played: an early cousin of the spiders, 4 mm long, without silk.
 *
 * From fossils: a high-domed shield that ends in a pointed beak, two ridges with knobs from the middle eyes to a pair of sharp points, the middle eyes on a mound of
 * their own, on each side a mound with about ten small lenses, one larger below and two larger above (abdn.ac.uk/rhynie/trig.htm); jaws that hang down, with fangs that fold back
 * like a clasp knife; leg-like palps with a tiny pincer; seven joints to a leg, a ring at the base of the thigh, a pair of claws, and hairs that get denser towards
 * the tip; a rear of twelve rings, the first tucked under the shield, the second and third grown together, the plates of 2 to 8 split into a middle and two side pieces, a
 * tiny ring at the end (en.wikipedia.org/wiki/Trigonotarbida); many-sided scales and pores on a thick skin (doi.org/10.1016/j.asd.2024.101392). In trigonotarbids the last joint of a leg
 * is as long as or longer than the one before, and all joints are about equally thick (doi.org/10.1098/rspb.2016.0125).
 * Ours: the colours, the exact lengths of the legs (nobody has published them: the fourth is longest, as in kin), the shape of the young, and where the sharp points stand.
 */
const C: Tone & { top: P3; mid: P3; cream: P3; belly: P3; skin: P3 } = { top: [0.2, 0.092, 0.05], mid: [0.35, 0.185, 0.095], cream: [0.72, 0.55, 0.36], belly: [0.55, 0.39, 0.26], skin: [0.66, 0.49, 0.35], limb: [0.35, 0.19, 0.093], pale: [0.66, 0.48, 0.3], dark: [0.125, 0.066, 0.045], horn: [0.06, 0.03, 0.022] };
const HAIR: P3 = [0.62, 0.42, 0.22], RIDE = 0.185;

interface Size { /** Where the shield ends and the rear begins. */ waist: number; shield: number; domed: number; wide: number; tall: number; leg: number; stout: number; eye: number }
/** The young: guessed from young spiders and other arachnids. A larger front, a smaller rear, larger eyes, shorter and stouter legs. */
const size = (y: number): Size => ({ waist: lerp(0.085, 0.035, y), shield: lerp(0.168, 0.196, y), domed: lerp(0.13, 0.15, y), wide: lerp(0.226, 0.212, y), tall: lerp(0.115, 0.122, y), leg: lerp(1, 0.88, y), stout: lerp(1, 1.14, y), eye: lerp(1, 1.3, y) });

// The shield. `t` runs from its back edge (0) to the tip of the beak (1), `q` from the middle (0) to the edge (1).
/** Rounds the beak off to a closed tip. */ const nib = (t: number) => Math.sqrt(Math.max(0, 1 - clamp((t - 0.93) / 0.07) ** 2));
const outline = curve([0, 0.86], [0.12, 0.965], [0.3, 1], [0.5, 0.9], [0.68, 0.68], [0.82, 0.44], [0.93, 0.21], [1, 0.09]), crest = curve([0, 0.5], [0.12, 0.66], [0.3, 0.8], [0.52, 0.98], [0.66, 1], [0.8, 0.72], [0.92, 0.38], [1, 0.2]);
const RIM = -0.004;
/** Shallow furrows that part the shield into a head and three pairs of lobes over the legs, with a pit in the middle. */
const furrow = (t: number, q: number): number => bump(t - 0.3, 0.045) * bump(q, 0.1) + 0.75 * bump(t - (0.34 + 0.3 * q), 0.035) * smooth(0.04, 0.2, q) * smooth(1, 0.8, q) + 0.6 * bump(t - (0.2 + 0.12 * q), 0.03) * smooth(0.12, 0.34, q) * smooth(1, 0.82, q) + 0.5 * bump(t - 0.085, 0.022) * smooth(0.95, 0.7, q);
const shield = (S: Size, t: number, x: number): P3 => { const w = outline(t) * S.shield * nib(t) + 0.0004, q = clamp(Math.abs(x)), z = lerp(S.waist, 0.5, t), arch = Math.pow(1 - Math.pow(q, 2.3), 0.62); return [Math.sign(x) * q * w, RIM + crest(t) * S.domed * arch * nib(t) - 0.0085 * furrow(t, q) + 0.004 * bump(q - 0.965, 0.03), z]; };

// The rear. `t` runs from its front (0) to its end (1), `q` from the middle to the side.
const long = (S: Size) => S.waist + 0.025 + 0.49, girth = (S: Size, t: number) => S.wide * Math.sqrt(Math.max(0.004, 1 - Math.pow(Math.abs((t - 0.46) / 0.555), 2.3))), roof = (S: Size, t: number) => S.tall * Math.sqrt(Math.max(0.01, 1 - Math.pow(Math.abs((t - 0.43) / 0.6), 2.5))), floor = (S: Size, t: number) => S.tall * 0.86 * Math.sqrt(Math.max(0.01, 1 - Math.pow(Math.abs((t - 0.45) / 0.585), 2.4)));
/** Height over the axis by the share of the way out: a rounded middle plate and flatter, slightly dished side plates, as in the W-shaped back of the group. */
const SPLIT = 0.52, back = (q: number) => (q < SPLIT ? 1 - 0.27 * (q / SPLIT) ** 2.1 : lerp(0.71, 0.2, Math.pow((q - SPLIT) / (1 - SPLIT), 1.18)) - 0.05 * Math.sin(((q - SPLIT) / (1 - SPLIT)) * Math.PI));
/** Where the rings part, as shares of the rear: 1, 2 and 3 grown together, then 4 to 9. */
const RINGS = [0, 0.075, 0.345, 0.485, 0.615, 0.735, 0.84, 0.925, 0.985];
/** Joints of a leg: thigh, knee, shin, and the two of the foot, as shares of its free length, and how much of the bend each takes. */
const SHARE = [0.3, 0.15, 0.2, 0.15, 0.2], BEND = [0, 1.25, 0.5, 0.75, 0.42], THICK = [0.0305, 0.0285, 0.0255, 0.021, 0.0175, 0.0115];
const LEGS = [
  { hip: [0.112, 0.335], way: 0.62, foot: [0.31, 0.625], long: 0.61, turn: 0 }, { hip: [0.146, 0.27], way: 1.22, foot: [0.45, 0.41], long: 0.61, turn: 0.5 },
  { hip: [0.158, 0.2], way: 1.82, foot: [0.465, 0.08], long: 0.64, turn: 0 }, { hip: [0.145, 0.13], way: 2.2, foot: [0.41, -0.3], long: 0.8, turn: 0.5 },
];
const BONES = { shield: 1, rear: 2, jaws: [0, 0], fangs: [0, 0] };

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const S = size(y), fine = (n: number, m = 5) => k.fine(n, m); b.add(-1, [0, 0, 0]);
  // ------------------------------------------------ 1: the shield, with everything that is fixed to it
  const front = (k.bone = b.add(0, [0, 0, S.waist])), Z = S.waist, at = (p: P3): P3 => [p[0], p[1], p[2] - Z], on = (t: number, x: number) => at(shield(S, t, x));
  const ease = (u: number) => clamp(1 - (1 - u) ** 1.25 * 1, 0, 0.9995);
  k.surface(fine(64, 20), fine(76, 26), (u, v) => {
    const t = ease(u), x = (v - 0.5) * 2, p = shield(S, t, Math.sign(x) * Math.pow(Math.abs(x), 0.9)); return at(p);
  }, { color: (u, v) => {
    const t = ease(u), x = Math.pow(Math.abs(v - 0.5) * 2, 0.9), f = furrow(t, x); let o = mix(C.top, C.mid, 0.9 * smooth(0.25, 0.9, x) + 0.25 * smooth(0.5, 1, t)); o = mix(o, C.cream, 0.5 * bump(x, 0.045) * smooth(0.62, 0.5, t) * smooth(0, 0.1, t)); o = mix(o, C.dark, clamp(0.75 * f + 0.45 * bump(x - 0.42 + 0.3 * t, 0.11) * smooth(0.95, 0.6, t)));
    o = mix(o, C.mid, 0.35 * Math.max(0, Math.sin(t * 41 + x * 9) * Math.sin(x * 23 + t * 7))); return mix(o, C.cream, 0.72 * smooth(0.9, 0.965, x) * smooth(1, 0.8, t)); }, thin: 0.05 });
  k.surface(fine(30, 10), fine(40, 14), (u, v) => { const t = ease(u), x = (v - 0.5) * 2, p = shield(S, t, Math.sign(x)), w = Math.abs(x); return at([p[0] * w, p[1] - (0.012 * Math.sqrt(Math.max(0, 1 - w ** 6)) + 0.01 * smooth(1, 0.3, w)) * nib(t), p[2]]); }, { color: mix(C.belly, C.mid, 0.45), thin: 0.15 });
  k.ball(at([0, -0.03, Z + 0.16]), [S.shield * 0.66, 0.036, 0.17], { color: mix(C.belly, C.mid, 0.25), thin: 0.12 }, 14, 20); // the flesh under it
  k.ball(at([0, -0.064, Z + 0.135]), [0.042, 0.011, 0.082], { color: C.mid }, 9, 14); // the breastplate
  // Middle eyes, on a mound of their own.
  const mound = shield(S, 0.655, 0), e = S.eye; k.ball(at([0, mound[1] - 0.004, mound[2]]), [0.031 * e, 0.024 * e, 0.034 * e], { color: (u, v) => mix(C.top, C.dark, 0.5 * Math.abs(Math.sin(u * 13) * Math.sin(v * 17))) }, 14, 20);
  both((s) => { k.ball(at([s * 0.0165 * e, mound[1] + 0.0095 * e, mound[2] + 0.011 * e]), [0.0135 * e, 0.0135 * e, 0.0135 * e], { color: LENS }, 12, 16); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; k.ball(at([s * (0.0165 + 0.013 * Math.cos(a)) * e, mound[1] + (0.0095 + 0.0105 * Math.sin(a)) * e, mound[2] + (0.0065 - 0.007 * Math.sin(a)) * e]), [0.0036, 0.0036, 0.0036], { color: C.mid }, 4, 6); } });
  both((s) => {
    // The side eyes: a mound with two rows of small lenses, a larger one below and two larger above.
    const c = shield(S, 0.735, s * 0.8), R = 0.0225 * e, m: P3 = [c[0] - s * 0.002, c[1] + 0.001, c[2]], put = (yaw: number, up: number, r: number) => { const d: P3 = [s * Math.cos(up) * Math.cos(yaw), Math.sin(up), Math.cos(up) * Math.sin(yaw)]; k.ball(at([m[0] + d[0] * R * 0.96, m[1] + d[1] * R * 0.96, m[2] + d[2] * R * 0.96 * 1.25]), [r, r, r], { color: LENS }, 7, 9); };
    k.ball(at(m), [R, R, R * 1.25], { color: (u, v) => mix(C.mid, C.dark, 0.35 + 0.3 * Math.sin(u * 11) * Math.sin(v * 13)) }, 13, 18); for (let i = 0; i < 10; i++) put(lerp(-0.75, 1.35, i / 9), 0.3 + (i % 2 ? 0.2 : -0.02), 0.0043 * e); put(0.45, -0.22, 0.0066 * e); put(-0.1, 0.93, 0.0074 * e); put(0.8, 0.95, 0.0074 * e);
    // The knobbed ridge from the middle eyes, and the sharp point it ends in. Which way it runs is not said in what we could read, so that is ours.
    k.guess(() => { const a = 0.7, z = 0.855; for (let i = 0; i < 8; i++) { const t = lerp(a, z, i / 7), p = on(t, s * lerp(0.36, 0.66, i / 7)), r = lerp(0.0036, 0.0062, dice(i)); k.ball([p[0], p[1] - 0.0004, p[2]], [r, r * 0.7, r * 1.15], { color: mix(C.mid, C.cream, 0.14) }, 5, 7); } const p = on(z + 0.012, s * 0.7); k.tube([[p[0], p[1] - 0.004, p[2] - 0.004], [p[0] + s * 0.005, p[1] + 0.006, p[2] + 0.014], [p[0] + s * 0.009, p[1] + 0.007, p[2] + 0.034]], (t) => 0.0085 * (1 - 0.86 * t), { color: (t) => mix(C.mid, C.horn, smooth(0.2, 1, t)) }, 8, 8); });
    // Knobs, scattered and along the edge.
    for (let i = 0; i < 34; i++) { const t = 0.05 + 0.68 * dice(i * 2 + 5), x = 0.16 + 0.7 * dice(i * 5 + 1); if (furrow(t, x) > 0.4) { k.ball(on(t, s * x), [0.0008, 0.0008, 0.0008], { color: C.mid }, 4, 6); continue; } const p = on(t, s * x), r = 0.003 + 0.0026 * dice(i + 40); k.ball(p, [r, r * 0.9, r], { color: mix(C.mid, C.cream, 0.4 * dice(i)) }, 4, 6); }
    for (let i = 0; i < 20; i++) { const t = 0.02 + i * 0.039, p = on(t, s * 0.985); k.ball(p, [0.0042, 0.0038, 0.0052], { color: mix(C.cream, C.mid, 0.3) }, 4, 6); }
    for (let i = 0; i < 12; i++) { const p = on(0.08 + 0.72 * dice(i * 3 + 2), s * (0.1 + 0.8 * dice(i * 7 + 3))); hair(k, p, [s * 0.3 * dice(i), 1, 0.8 - dice(i * 9)], 0.02 + 0.014 * dice(i + 9), HAIR); }
    // Hips, side by side round the breastplate, each reaching to where its leg comes out from under the shield.
    LEGS.forEach((l) => { const w = S.shield / 0.168, hx = l.hip[0] * w, hz = lerp(l.hip[1], l.hip[1] + 0.012, y) - Z; k.surface(fine(12, 6), fine(16, 8), (u, v) => { const a = v * TAU, r = (0.031 - 0.004 * u) * Math.sqrt(Math.max(0.001, 1 - Math.abs(u * 2 - 1) ** 7)), dx = Math.sin(l.way), dz = Math.cos(l.way) * 0.55, n = Math.hypot(dx, dz), x = lerp(0.036, hx, u), z = lerp(0.13 + (l.hip[1] - 0.235) * 0.8, hz, u); return [s * (x + Math.sin(a) * r * (-dz / n)), -0.04 + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * (dx / n)]; }, { color: (u, v) => mix(mix(C.limb, C.belly, 0.6 * smooth(0.3, -0.8, Math.cos(v * TAU))), C.dark, 0.4 * smooth(0.8, 1, u) + 0.2 * smooth(0.2, 0, u)), thin: 0.08 }); });
  });
  // The jaws: a thick base that hangs down from under the beak, and a fang that folds up behind it.
  both((s) => { const i = s > 0 ? 0 : 1, J = 0.096, base = (BONES.jaws[i] = k.bone = b.add(front, [s * 0.0305, -0.012, 0.425 - Z]));
    k.surface(fine(20, 9), fine(20, 10), (u, v) => { const a = v * TAU, r = curve([0, 0.018], [0.25, 0.0275], [0.6, 0.0285], [0.88, 0.0235], [1, 0.014])(u) * Math.sqrt(Math.max(0.0005, 1 - Math.abs(u * 2 - 1) ** 9)); return [Math.sin(a) * r, Math.cos(a) * r * 1.12, lerp(-0.012, J, u)]; }, { color: (u, v) => mix(mix(C.top, C.mid, 0.5 + 0.4 * Math.sin(v * TAU * 2 + 1)), C.dark, 0.65 * smooth(0.55, 1, u)), thin: 0.04 });
    for (let n = 0; n < 9; n++) hair(k, [(n % 3 - 1) * 0.013, -0.02, J * (0.45 + 0.055 * n)], [(n % 3 - 1) * 0.5, -1, 0.7], 0.02, HAIR); for (let n = 0; n < 4; n++) k.ball([-s * 0.014 + n * s * 0.007, -0.023, J * (0.72 + 0.05 * n)], [0.0036, 0.0056, 0.0036], { color: C.horn }, 5, 6); // small teeth beside the groove
    BONES.fangs[i] = k.bone = b.add(base, [0, 0.002, J * 0.96]); k.ball([0, 0, 0], [0.016, 0.0165, 0.0165], { color: C.dark }, 8, 10); k.tube([[0, 0, 0], [0, 0.0045, 0.026], [0, 0.0015, 0.054], [0, -0.0105, 0.077]], (t) => 0.0122 * Math.pow(1 - 0.94 * t, 0.8), { color: (t) => mix(C.dark, C.horn, smooth(0, 0.3, t)) }, 16, 11);
  });
  // ------------------------------------------------ the rear, one bone to a ring
  let from = 0, z0 = S.waist + 0.025, was = z0; const N = RINGS.length - 1, full = long(S); BONES.rear = 0;
  for (let i = 0; i < N; i++) {
    const a = RINGS[i], c = RINGS[i + 1], za = z0 - a * full, bone = (k.bone = b.add(i ? from : 0, [0, i ? 0 : 0.004, i ? za - was : za])); if (!i) BONES.rear = bone; from = bone; was = za;
    const zed = (t: number) => z0 - t * full - za, tight = i === 0 ? 0.86 : 1;
    // The soft skin between the plates goes all the way round, with the harder belly plates below.
    k.surface(fine(i === 1 ? 26 : 14, 7), fine(64, 22), (u, v) => {
      const t = lerp(a - (i ? 0.018 : 0), c + (i === N - 1 ? 0.012 : 0.03), u), ang = v * TAU, s = Math.sin(ang), cs = Math.cos(ang), w = girth(S, t) * tight * 0.985, edge = back(1) * roof(S, t) - 0.012, low = floor(S, t), lap = smooth(a, a + 0.018, t) * smooth(c + 0.03, c - 0.002, t), shut = i === N - 1 ? Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (u - 0.5) * 2) ** 4)) : 1;
      const yy = cs >= 0 ? back(Math.abs(s)) * roof(S, t) * tight - 0.012 : lerp(edge, -low, Math.pow(-cs, 0.72)) - (i > 1 || t > 0.1 ? 0.0055 * lap * smooth(0, 0.35, -cs) : 0); return [s * w * shut, yy * shut, zed(t)];
    }, { color: (u, v) => { const cs = Math.cos(v * TAU), t = lerp(a - 0.018, c + 0.03, u), lap = smooth(a, a + 0.02, t) * smooth(c + 0.012, c - 0.012, t); if (i === N - 1) return mix(C.mid, C.dark, 0.3 * smooth(-0.6, 0.2, cs)); return cs > -0.05 ? mix(C.skin, C.mid, 0.25) : mix(mix(C.skin, C.belly, lap), C.mid, 0.42 * lap * smooth(0.06, 0.4, -cs) * (0.75 + 0.25 * Math.sin(v * 60) * Math.sin(u * 9))); }, thin: (_, v) => (Math.cos(v * TAU) > 0 ? 0.4 : 0.22) });
    if (i === 1) both((s) => k.ball([s * 0.075, -floor(S, 0.22) * 0.93, zed(0.215)], [0.052, 0.012, 0.034], { color: C.mid, thin: 0.1 }, 8, 14)); // the lids over the first pair of book lungs
    if (i === 2) both((s) => k.ball([s * 0.08, -floor(S, 0.4) * 0.955, zed(0.395)], [0.055, 0.011, 0.028], { color: C.mid, thin: 0.1 }, 8, 14)); // and the second
    // The plates of the back: a middle one and two at the sides, each lying over the one behind like tiles.
    const plate = (x0: number, x1: number, seed: number) => {
      const whole = i === 0 || i === N - 1, span = c - a, f = (u: number, v: number): P3 => {
        const uu = 0.5 - Math.sin((0.5 - u) * 2.75) / Math.sin(1.375) / 2, vv = 0.5 - Math.sin((0.5 - v) * 2.75) / Math.sin(1.375) / 2, t = lerp(a - (i ? 0.012 : 0), c + 0.009, uu), x = lerp(x0, x1, vv), q = Math.abs(x), du = Math.min(uu * 1.1, 1 - uu) * span * full, dv = Math.min(vv, 1 - vv) * Math.abs(x1 - x0) * girth(S, t), rim = Math.sqrt(clamp(1 - (1 - clamp(Math.min(du, dv) / 0.0075)) ** 2, 0, 1));
        const groove = i === 1 && !whole ? 0.0045 * bump(t - 0.2, 0.011) : 0 /* where the second and third grew together */, rise = -0.0155 + rim * (0.0135 + 0.0085 * uu) - groove - 0.003 * bump(q - 0.23, 0.05) * bump(uu - 0.4, 0.14) * (whole ? 0 : 1); return [x * girth(S, t) * tight * (1 + (q > SPLIT ? 0.012 * rim : 0)), back(Math.min(1, q)) * roof(S, t) * tight + rise, zed(t)];
      };
      k.surface(fine(i === 1 ? 34 : 18, 8), fine(whole ? 48 : 30, 12), f, { color: (u, v) => {
        const uu = 0.5 - Math.sin((0.5 - u) * 2.75) / Math.sin(1.375) / 2, vv = 0.5 - Math.sin((0.5 - v) * 2.75) / Math.sin(1.375) / 2, x = lerp(x0, x1, vv), q = Math.abs(x), t = lerp(a, c, uu), mid = q < SPLIT || whole; let o = mid ? mix(C.top, C.mid, 0.55 * smooth(0.12, 0.5, q)) : mix(C.mid, C.cream, 0.12 + 0.45 * smooth(0.72, 1, q)); o = mix(o, C.dark, 0.6 * smooth(0.3, 0.02, uu));
        if (mid && !whole) { o = mix(o, C.cream, 0.5 * bump(q, 0.05) * smooth(0.95, 0.3, t)); o = mix(o, C.dark, 0.7 * bump(q - 0.23, 0.055) * bump(uu - 0.4, 0.17) + 0.4 * smooth(0.36, 0.5, q)); } else if (!whole) o = mix(o, C.dark, 0.55 * bump(q - 0.7, 0.07) * bump(uu - 0.45, 0.22));
        o = mix(o, C.mid, 0.3 * Math.max(0, Math.sin(x * 37 + i * 2) * Math.sin(t * 90 + x * 11))); return mix(o, C.cream, 0.6 * smooth(0.82, 0.95, uu)); }, thin: (u) => 0.05 + 0.12 * smooth(0.85, 1, u) });
      // Knobs in a row along the hind edge of each plate, smaller ones scattered before it, and a few hairs.
      if (i) { const wide = Math.abs(x1 - x0), n = Math.max(2, Math.round((wide * girth(size(0), c)) / 0.0235)); for (let m = 0; m < n * 2 + 2; m++) { const row = m < n, u = row ? 0.7 + 0.09 * (dice(seed + m * 11) - 0.5) : 0.26 + 0.34 * dice(seed + m * 3), v = row ? (m + 0.28 + 0.44 * dice(seed + m * 5)) / n : 0.08 + 0.84 * dice(seed + m * 7), p = f(u, v), r = (row ? 0.0052 : 0.0036) * (0.6 + 0.65 * dice(seed + m)) * (i > 5 ? 0.75 : 1); k.ball([p[0], p[1] + r * 0.2, p[2]], [r, r, r], { color: mix(C.mid, C.cream, row ? 0.36 : 0.16) }, 5, 7); if (row && m % 2 === 0) hair(k, p, [x0 + x1 + 0.2 * (dice(m) - 0.5), 0.9, -1.1], 0.024, HAIR); } }
    };
    if (i === 0 || i === N - 1) plate(-1, 1, i * 50); else { plate(-SPLIT + 0.012, SPLIT - 0.012, i * 50); plate(SPLIT + 0.012, 1.0, i * 50 + 17); plate(-1.0, -SPLIT - 0.012, i * 50 + 17); }
    if (i === N - 1) { k.tube([[0, -0.016, zed(0.965)], [0, -0.022, zed(0.995)], [0, -0.024, zed(1.018)]], (t) => 0.026 - 0.006 * t, { color: (t) => mix(C.mid, C.dark, smooth(0.5, 1, t)) }, 6, 14); k.ball([0, -0.024, zed(1.016)], [0.0165, 0.0165, 0.01], { color: C.skin }, 7, 10); } // the tiny ring at the end
  }
  last = b.at.length - 1;
  // ------------------------------------------------ palps and legs
  const w = S.shield / 0.168, st = S.stout;
  both((s) => { const P = [0.105, 0.062, 0.076, 0.088].map((l) => l * lerp(1, 0.95, y)), r = [0.0185, 0.0175, 0.0165, 0.0145, 0.0095].map((q) => q * st);
    limb(k, b, limbs, { side: s, row: -1, on: front, rest: 0, way: 0.42, turn: 0, out: 0.9, most: 1.15, share: [0, 1.2, 0.7, 0.5], arm: true, hip: [s * 0.068 * w, -0.034, 0.405 - Z], hold: 0.02, lengths: P, home: [s * 0.13, -RIDE * 0.8, 0.63], youth: y }, (j, L) => {
      if (j < 0) { k.ball([0, 0, L * 0.4], [0.0195 * st, 0.0195 * st, 0.021], { color: C.limb }, 8, 10); return; } joint(k, C, L, r[j], r[j + 1], { band: 0.35, steps: 12, sides: 12 }); bristles(k, L, r[j], r[j + 1], 5 + j * 4, 0.02, HAIR, 300 + j * 31);
      if (j === 3) both((q) => k.tube([[q * 0.003, 0, L * 0.9], [q * 0.0085, 0.002, L * 1.02], [q * 0.0015, 0, L * 1.13]], (t) => 0.0042 * (1 - 0.85 * t), { color: C.horn }, 8, 6)); // its tiny pincer
    }); });
  LEGS.forEach((l, row) => both((s) => { const r = THICK.map((q) => q * st * (row === 3 ? 1.06 : 1)), free = l.long * S.leg;
    limb(k, b, limbs, { side: s, row, on: front, rest: 0, way: l.way, turn: (l.turn + (s > 0 ? 0 : 0.5)) % 1, out: row === 3 ? 1.15 : 0.8, most: 1.35, share: BEND, hip: [s * l.hip[0] * w, -0.036, lerp(l.hip[1], l.hip[1] + 0.012, y) - Z], hold: 0.03, lengths: SHARE.map((q) => q * free), home: [s * l.foot[0] * lerp(1, 0.94, y), -RIDE - 0.07, l.foot[1] * lerp(1, 0.97, y)], youth: y }, (j, L) => {
      if (j < 0) { k.ball([0, 0, L * 0.35], [0.0295 * st, 0.029 * st, 0.03], { color: (u) => mix(C.limb, C.dark, 0.3 * u) }, 9, 14); k.ball([0, 0, L * 0.92], [0.0272 * st, 0.0268 * st, 0.0135], { color: mix(C.pale, C.limb, 0.35), thin: 0.2 }, 7, 14); return; } // the ring at the base of the thigh
      joint(k, C, L, r[j], r[j + 1], { tall: j ? 1.05 : 1.14, sides: 18, steps: 18, band: j === 1 ? 0.7 : 0.55 }); bristles(k, L, r[j], r[j + 1], [9, 8, 18, 26, 44][j], [0.024, 0.022, 0.025, 0.023, 0.018][j], HAIR, row * 90 + j * 37);
      if (j === 2 || j === 3) for (const q of [-1, 1]) hair(k, [q * r[j + 1], 0, L * 0.86], [q, 0.5, 0.35], 0.038, C.dark, 0.0026); // a pair of stronger ones near the ends
      if (j === 4) { claws(k, L, r[5], C, 0.036); }
    }); }));
};

/** Which points of the grown model are made up, in the order in which they are drawn, for the last screen. */
export const palaeocharinusMade = (detail: number): number[] => { const k = new BoneKit(detail); build(k, new Bones(), 0); return k.geometry().userData.made as number[]; };
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const palaeocharinusPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [BONES.shield, ...RINGS.slice(1).map((_, i) => BONES.rear + i)] };

/**
 * `reach` rears up with the front legs raised and the fangs open, and `grip` shuts all of them on whatever is there: the two together are its pounce. `grip` alone holds a
 * catch. `feed` works the jaws in turn. `groom` draws a front leg through them. `crouch` presses it flat. `tuck` folds the legs close, to fit into an empty spore
 * case or a hollow stem about 0.85 lengths wide. `jump` spreads the legs for a leap.
 */
export class Palaeocharinus extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.46, stride: [0.3, 0.72], grow: 0.13, lift: 0.075, slack: 0.075, bow: 0.03 }; private sway = 0; private squeeze = 0;
  protected override carry() {
    const n = this.now, s = clamp(this.speed), g = this.beat * TAU, still = 1 - n.tuck; return { rise: (-0.078 * n.crouch - 0.05 * n.tuck + 0.03 * n.reach * (1 - n.grip) - 0.025 * n.grip * n.reach + 0.0035 * Math.sin(this.clock * 1.35) * (1 - s) + 0.005 * s * Math.sin(g * 2)) * still - 0.02 * n.tuck, on: 0.07 * n.reach * n.grip - 0.05 * n.reach * (1 - n.grip) + 0.012 * n.feed * Math.sin(this.clock * 2.1), rear: 0.3 * n.reach * (1 - n.grip) - 0.12 * n.grip * (1 - n.feed) * n.reach - 0.05 * n.feed + 0.006 * Math.sin(this.clock * 0.9) * (1 - s), roll: 0.016 * s * Math.sin(g) * still };
  }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock, s = clamp(this.speed), bendTo = clamp(this.turning * 0.035, -0.13, 0.13); this.sway += (bendTo - this.sway) * (1 - Math.exp(-7 * dt)); this.squeeze += (n.crouch - this.squeeze) * (1 - Math.exp(-9 * dt));
    P.set(BONES.shield, 0.02 * n.feed * Math.sin(c * 6.3), this.sway * 0.5 + 0.012 * s * Math.sin(this.beat * TAU));
    // The rear trails into a turn, breathes, and is carried a little higher when it rears up or runs.
    for (let i = 0; i < 8; i++) P.set(BONES.rear + i, (i === 0 ? -0.02 + 0.25 * n.reach * (1 - n.grip) - 0.05 * n.reach * n.grip + 0.02 * s : 0.006 * Math.sin(c * 1.35 - i * 0.4) + 0.02 * n.tuck) , -this.sway * (i === 0 ? 0.7 : 0.16) - (i === 0 ? 0.02 : 0.005) * s * Math.sin(this.beat * TAU - 0.6));
    [1, -1].forEach((q, i) => {
      const chew = n.feed * Math.sin(c * 7.4 + (i ? Math.PI : 0)), open = n.reach * (1 - n.grip), hold = n.grip * (1 - n.feed); P.set(BONES.jaws[i], 1.36 - 0.5 * open - 0.16 * hold - 0.2 * chew - 0.12 * n.feed - 0.1 * n.groom + 0.012 * Math.sin(c * 1.1 + i), q * (0.04 + 0.07 * open + 0.03 * chew));
      P.set(BONES.fangs[i], 2.5 - 1.95 * open - 0.95 * hold - 0.65 * n.feed - 0.5 * chew + 0.02 * Math.sin(c * 0.8 + i), 0);
    });
  }
  /** Pressed flat, it spreads its feet. */ protected override spread(): number { return 1 + 0.16 * this.now.crouch; }
  protected override hang(l: Limb, home: P3): P3 { const j = this.now.jump; return l.row < 0 ? home : [home[0] * lerp(0.9, 1.12, j), lerp(-0.2, l.row < 2 ? 0.02 : -0.13, j), home[2] * lerp(0.95, 1.05, j) + (l.row === 3 ? -0.04 : 0.02) * j]; }
  /** Folded in, the knees point up and back over the body. */
  protected override knee(l: Limb) { const w = this.now.tuck, open = this.now.reach * (1 - this.now.grip); if (l.row < 0) return w > 0.01 ? { way: [l.side * 0.25, 1, 0] as P3, w } : null; if (w > 0.01) return { way: unit([l.side * [0.75, 0.6, 0.3, 0.3][l.row], 1, [0.6, 0.35, -0.35, -0.6][l.row]]) as P3, w }; return open > 0.01 && l.row === 0 ? { way: unit([l.side * 0.55, 1, -0.25]) as P3, w: open } : null; }
  protected lead(l: Limb, i: number): { to: P3; w: number } | null {
    const n = this.now, c = this.clock, s = l.side, busy = clamp(n.feed);
    if (l.row < 0) {
      // The palps tap what lies ahead, and bring food to the jaws.
      const q = c * 4.1 + (s > 0 ? 0 : 2.3), tap = Math.max(0, Math.sin(q)) ** 2 * (1 - busy); let to: P3 = [s * (0.115 + 0.03 * Math.sin(c * 1.3 + s)), -RIDE * 0.86 + 0.045 * tap + 0.075 * n.crouch, 0.62 + 0.02 * Math.sin(q * 0.5)]; to = mix(to, [s * 0.16, 0.06, 0.66], n.reach * (1 - n.grip)); to = mix(to, [s * 0.052, -0.1, 0.565], n.grip * (1 - busy)); const f = 0.5 + 0.5 * Math.sin(c * 5.2 + (s > 0 ? 0 : Math.PI)); to = mix(to, mix([s * 0.07, -0.135, 0.56], [s * 0.04, -0.1, 0.505], f), busy); to = mix(to, [s * 0.085, -0.1, 0.5], n.tuck); return { to, w: 1 };
    }
    if (n.tuck > 0.01) return { to: ([[s * 0.105, -0.115, 0.43], [s * 0.2, -0.1, 0.36], [s * 0.235, -0.1, 0.02], [s * 0.225, -0.105, -0.23]] as P3[])[l.row], w: n.tuck };
    if (l.row === 0 && n.groom > 0.01 && (s > 0) === (Math.sin(c * 0.55) > 0)) { const f = 0.5 + 0.5 * Math.sin(c * 4.4); return { to: mix([s * 0.055, -0.125, 0.53], [s * 0.11, -0.05, 0.72], f), w: n.groom }; }
    if (l.row === 0 && n.reach > 0.01) { const up: P3 = [s * (0.24 + 0.015 * Math.sin(c * 9 + i)), 0.2, 0.83], shut: P3 = [s * 0.075, -0.13, 0.66]; return { to: mix(up, shut, n.grip), w: Math.max(n.reach, n.grip) }; }
    if (l.row === 1 && n.reach > 0.01) return { to: mix([s * 0.42, 0.03, 0.66], [s * 0.12, -0.14, 0.61], n.grip), w: n.reach * lerp(0.6, 1, n.grip) };
    if (l.row === 0 && n.grip > 0.01) return { to: [s * 0.085, -0.145, 0.63 + 0.012 * Math.sin(c * 2.3 + s) * busy], w: n.grip };
    return null;
  }
}
export const palaeocharinusShape = (detail: number): Shape => new Shape(build, detail);
