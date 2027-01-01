import { clamp, lerp, smooth } from '../core/noise.ts';
import { egg, rod, type Coat, type Hold, type Paint, type Solid } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import { row, type BeastHide, type Leg, type Plan } from './redbed-beasts.ts';

/**
 * Herrerasaurus, one of the oldest known dinosaurs, as its bones show it: a long, narrow, boxy skull with a joint in the middle of the lower jaw, a short neck, two strong hind legs with short thighs and long feet, arms less than
 * half as long with three clawed fingers, and a tail stiffened in its outer half (Sereno and Novas 1993, doi.org/10.1080/02724634.1994.10011525; Novas 1994). No skin of it is known: small scales and all colors are our guess.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2)), at = (p: P3, q: number): P3 => [q * p[0], p[1], p[2]];
const cloud = (x: number, y: number, z: number) => (Math.sin(x * 1.7 + 1.9 * Math.sin(z * 1.1 + y * 0.6)) * Math.sin(z * 1.3 + 1.6 * Math.sin(y * 1.5 + 2)) + 0.55 * Math.sin(y * 3.1 + x * 2.3 + 1.4 * Math.sin(z * 2.7)) * Math.sin(z * 3.7 - x * 1.9)) / 1.55;
/** `y` is 1 for a hatchling: a bigger head and eye, a shorter face, and thinner legs. None this young has been found, so that is our guess from other young dinosaurs. */
export const herrerasaurus = (y: number): Plan => {
  const H = lerp(0.358, 0.335, y), J = H + 0.016, B = lerp(1, 1.16, y), thin = lerp(1, 0.86, y), low = lerp(-0.236, -0.25, y), top = 0.088;
  const arm: Leg = { root: [0.036, -0.036, 0.196], joint: [0.048, -0.084, 0.172], end: [0.045, -0.106, 0.212], thick: [0.0155, 0.0115, 0.0082], foot: { long: 0.024, wide: 0.009, toes: [1, 1, 1], way: 0, claw: 0.014 } };
  const leg: Leg = { root: [0.03, -0.012, 0], joint: [0.045, -0.088, 0.064], end: [0.04, low + 0.058, -0.022], thick: [0.034 * thin, 0.022 * thin, 0.0112 * thin], foot: { long: 0.066, wide: 0.0185, toes: [1.85, 2.35, 1.95], way: 0.06, claw: 0.0135 } };
  const wide = line([-0.5, 0.0058], [-0.42, 0.0085], [-0.3, 0.0135], [-0.2, 0.0195], [-0.1, 0.029], [-0.03, 0.039], [0.04, 0.045], [0.12, 0.0475], [0.19, 0.04], [0.235, 0.0275], [0.29, 0.0215], [H - 0.012, 0.022 * B], [H + 0.012, 0.0285 * B], [0.4, 0.0275 * B], [0.435, 0.0205 * B], [0.47, 0.0165 * B], [0.49, 0.0125], [0.5, 0.006]);
  const up = line([-0.5, 0.0062], [-0.42, 0.01], [-0.3, 0.0165], [-0.2, 0.0235], [-0.1, 0.034], [-0.02, 0.046], [0.05, 0.048], [0.13, 0.046], [0.19, 0.041], [0.235, 0.034], [0.29, 0.0285], [H - 0.012, 0.025 * B], [H + 0.012, 0.026 * B], [0.4, 0.0262 * B], [0.44, 0.0225 * B], [0.475, 0.0182], [0.492, 0.0125], [0.5, 0.005]);
  const down = line([-0.5, 0.0062], [-0.42, 0.01], [-0.3, 0.018], [-0.2, 0.027], [-0.1, 0.04], [-0.02, 0.054], [0.05, 0.062], [0.13, 0.066], [0.19, 0.054], [0.235, 0.037], [0.29, 0.0275], [H - 0.012, 0.0265 * B], [H + 0.015, 0.03 * B], [0.4, 0.029 * B], [0.45, 0.0245 * B], [0.48, 0.0205], [0.493, 0.0145], [0.5, 0.005]);
  const mid = line([-0.5, 0.012], [-0.3, 0.006], [-0.12, 0.002], [0.04, 0], [0.15, 0.002], [0.2, 0.014], [0.26, 0.048], [0.32, top - 0.006], [H, top], [0.43, top - 0.005], [0.5, top - 0.014]), lip = (z: number) => top - 0.0145 - 0.006 * smooth(J, 0.5, z) + 0.0022 * Math.sin((z - J) * 46);
  const eye = { at: [0.0238 * B, top + lerp(0.0105, 0.0095, y), lerp(0.404, 0.398, y)] as P3, r: lerp(0.0072, 0.0118, y), look: [0.9, 0.16, 0.4] as P3, iris: [0.86, 0.5, 0.09] as P3 };
  const C = y ? { back: [0.27, 0.17, 0.08] as P3, side: [0.47, 0.34, 0.18] as P3, belly: [0.72, 0.62, 0.43] as P3, dark: [0.15, 0.092, 0.06] as P3 } : { back: [0.2, 0.088, 0.045] as P3, side: [0.4, 0.215, 0.105] as P3, belly: [0.7, 0.58, 0.4] as P3, dark: [0.125, 0.077, 0.062] as P3 };
  const brawn = (h: BeastHide, body: Solid, along: Hold): void => both((q) => {
    const s = q > 0 ? 'L' : 'R', id = (n: string) => h.id(`${n}${s}`.replace(/(arm|leg)(\d)(.)/, '$1$3$2')), [a, b, c] = [arm.root, arm.joint, arm.end], [f, g, k] = [leg.root, leg.joint, leg.end], R = arm.thick, S = leg.thick, ball: P3 = [k[0] + 0.002, low + 0.0075, k[2] + leg.foot.long * 0.5];
    body.add(egg(at(mix3(f, g, 0.4), q), [S[0] * 0.74, S[0] * 1.16, S[0] * 1.1]), id('leg0'), 0.03) // the thigh, with most of the muscle near the hip
      .add(rod(at([0.02, 0.006, 0.022], q), at(mix3(f, g, 0.55), q), 0.027 * thin, 0.025 * thin), id('leg0'), 0.036).add(rod(at([0.013, -0.008, -0.13], q), at(mix3(f, g, 0.5), q), 0.017, 0.027 * thin), along, 0.034) // and the long muscle that pulls it back, from the tail
      .add(egg(at([lerp(g[0], k[0], 0.22), lerp(g[1], k[1], 0.25), lerp(g[2], k[2], 0.25) - S[1] * 0.3], q), [S[1] * 0.86, S[1] * 1.55, S[1] * 1.12]), id('leg1'), 0.016) // calf
      .add(rod(at(k, q), at(ball, q), S[2] * 1.02, S[2] * 0.96, [1, 0, 0], 0.9), id('leg2'), S[2] * 0.9).add(egg(at([ball[0], low + 0.008, ball[2] + 0.004], q), [0.0195 * thin, 0.0075, 0.0165]), id('leg3'), 0.008)
      .add(rod(at([0.026, 0.026, 0.17], q), at([0.039, -0.03, 0.2], q), 0.016, 0.019), h.id('chest'), 0.024).add(egg(at(mix3(a, b, 0.4), q), [R[0] * 0.95, R[0] * 1.35, R[0] * 1.1]), id('arm0'), 0.012).add(egg(at(mix3(b, c, 0.28), q), [R[1] * 0.95, R[1] * 1.05, R[1] * 1.3]), id('arm1'), 0.01)
      .add(rod(at(c, q), at([c[0] - 0.003, c[1] - 0.005, c[2] + 0.017], q), R[2] * 0.92, R[2] * 0.95, [1, 0, 0], 0.62), id('arm2'), 0.007);
    const head = h.id('head'); // ridges over the eyes, full cheeks behind them, and a hollow in front, where the skull is open
    body.add(rod([q * eye.at[0] * 0.8, eye.at[1] + eye.r * 1.2, eye.at[2] - 0.014], [q * eye.at[0] * 0.66, eye.at[1] + eye.r * 0.95, eye.at[2] + 0.02], 0.0048, 0.0036), head, 0.006).add(egg([q * 0.0205 * B, top - 0.006, H + 0.014], [0.0105 * B, 0.018 * B, 0.016]), head, 0.012).carve(egg([q * 0.0245 * B, top - 0.001, lerp(0.434, 0.43, y)], [0.0042, 0.0085, 0.0135]), 0.009);
  });
  const mark = (p: P3, n: P3, was: Paint, head: number, limb: number): Paint => {
    const [x, yy, z] = p; if ((was.bone ?? 0) < 0 && head > 0.5 && yy < lip(z) + 0.02 && Math.abs(x) < wide(z) * 0.86) return was; const over = clamp((yy - mid(z)) / (yy > mid(z) ? up(z) : down(z)), -1.1, 1.1), q = cloud(x * 30, yy * 30, z * 24), r = cloud(x * 90 + 3, yy * 90, z * 80), lift = limb > 0.5 ? n[1] * 0.45 + 0.1 + 0.25 * smooth(-0.2, -0.05, yy) : over;
    let c = mix3(mix3(C.belly, C.side, smooth(-0.75, -0.12, lift + q * 0.16)), C.back, smooth(0.05, 0.85, lift + q * 0.2)); c = mix3(c, C.dark, 0.22 * smooth(0.25, 0.7, r));
    // Bars that come down from the back and fade on the side: on the tail they close to rings.
    const bar = smooth(0.25, 0.7, Math.sin(z * lerp(74, 58, y) + 1.1 * Math.sin(yy * 34) + 0.7 * q)) * (1 - head) * lerp(smooth(-0.35, 0.5, over), 1, smooth(-0.16, -0.3, z)); c = mix3(c, C.dark, lerp(0.78, 0.6, y) * bar * (1 - limb * 0.55)); c = mix3(c, mix3(C.back, C.dark, 0.55), 0.85 * limb * smooth(low + 0.085, low + 0.015, yy)); let scales = 0.72;
    if (head > 0) { const E = Math.hypot(Math.abs(x) - eye.at[0], yy - eye.at[1], z - eye.at[2]); c = mix3(c, mix3(C.back, C.dark, 0.25), 0.6 * head * smooth(-0.1, 0.5, over)); c = mix3(c, [0.62, 0.2, 0.07], 0.75 * head * (1 - y) * ridge(yy - eye.at[1] - eye.r * 1.3, 0.0062) * smooth(0.36, 0.385, z) * smooth(0.46, 0.43, z)); c = mix3(c, C.dark, 0.85 * head * ridge(yy - eye.at[1] + (z - eye.at[2]) * 0.16, 0.0048) * smooth(eye.at[2] - 0.05, eye.at[2] - 0.015, z) * smooth(eye.at[2] + 0.05, eye.at[2] + 0.012, z)); c = mix3(c, C.dark, 0.7 * head * smooth(eye.r * 1.75, eye.r * 1.05, E)); c = mix3(c, C.dark, 0.5 * head * ridge(yy - lip(z), 0.0016)); scales = lerp(scales, 0.35, head); }
    return { color: c, thin: 0.03 + 0.04 * limb, scales, bone: 0 };
  };
  /** Three clawed fingers on each hand, the stump of a fourth, and lids over the eyes. */
  const dress = (h: BeastHide, detail: number): void => both((q) => {
    const hand = h.id(`arm${q > 0 ? 'L' : 'R'}3`), c = arm.end, nu = detail < 0.6 ? 6 : 12; h.bones[hand].at = [q * (c[0] - 0.003), c[1] - 0.005, c[2] + 0.018];
    [0, 1, 2].forEach((i) => { const long = [0.028, 0.038, 0.035][i], root: P3 = [c[0] - 0.005 + 0.0055 * (i - 1) * 0.6, c[1] - 0.004 + 0.0062 * (1 - i), c[2] + 0.016], K = arm.foot.claw, curl = (u: number) => -0.011 * u * u - 0.16 * K * u; 
      h.sheet(nu, 7, (u, v) => { const a = v * TAU, w = 0.0037 * (1 - 0.3 * u + 0.12 * Math.abs(Math.sin(u * 9))) * (u > 0.93 ? 0.8 : 1); return [q * (root[0] + Math.cos(a) * w - 0.004 * u * (i === 0 ? 1.8 : 0.4)), root[1] + Math.sin(a) * w + curl(u) + (1 - i) * 0.005 * u, root[2] + long * u]; }, (u) => ({ color: mix3(mix3(C.back, C.dark, 0.5), C.dark, 0.3 * Math.abs(Math.sin(u * 9))), scales: 0.3 }), hand);
      h.sheet(nu, 6, (u, v) => { const a = v * TAU, w = 0.0032 * (1 - u) ** 0.7; return [q * (root[0] + Math.cos(a) * w * 0.7 - 0.004 * (i === 0 ? 1.8 : 0.4)), root[1] + Math.sin(a) * w * 1.15 + curl(1) + (1 - i) * 0.005 - K * 0.85 * u * u, root[2] + long + K * (0.9 * u - 0.22 * u * u)]; }, (u) => ({ color: mix3([0.16, 0.12, 0.09], [0.05, 0.04, 0.035], u), bone: -0.6 }), hand); });
    const head = h.id('head'), n = detail < 0.6 ? 6 : 14, E = eye.at, r = eye.r, k = Math.hypot(...eye.look), d = [q * eye.look[0] / k, eye.look[1] / k, eye.look[2] / k] as P3, m = Math.hypot(d[0], d[2]), f: P3 = [-d[2] / m, 0, d[0] / m], u: P3 = [-d[1] * f[2], d[0] * f[2] - d[2] * f[0], d[1] * f[0]]; if (u[1] < 0) { u[0] *= -1; u[1] *= -1; u[2] *= -1; }
    for (const s of [1, -1]) h.sheet(n, 4, (t, v) => { const w = lerp(-1.5, 1.5, t), close = (s > 0 ? 0.42 : 0.78) + 0.36 * (w / 1.5) ** 2, el = s * lerp(close, 1.5, v), R = r * (1.07 + 0.12 * v), cx = Math.sin(w * 0.98) * Math.cos(el), cy = Math.sin(el), cz = Math.cos(w * 0.98) * Math.cos(el); return [q * E[0] + (f[0] * cx + u[0] * cy + d[0] * cz) * R, E[1] + (u[1] * cy + d[1] * cz) * R, E[2] + (f[2] * cx + u[2] * cy + d[2] * cz) * R]; }, (_t, v) => ({ color: mix3(C.dark, mix3(C.back, C.side, 0.3), smooth(0.05, 0.8, v)), scales: 0.3 * v }), head);
  });
  const teeth = [...row(13, J + 0.026, 0.494, (t) => lerp(0.0055, 0.0068, Math.sin(Math.PI * clamp(t * 1.15))) * (0.72 + 0.42 * Math.abs(Math.sin(t * 31))) * lerp(1, 0.7, y), 0.26), [0.452, 0.0098 * lerp(1, 0.7, y), 0.0021]] as Plan['teeth'];
  return { neck: H, chest: 0.19, hip: 0, jaw: J, low, wide, up, down, mid, lip, box: line([-0.3, 2], [0.1, 2.15], [0.25, 2], [H, 2.2], [0.42, 2.7], [0.5, 2.5]), eye, nostril: [0.0095, top - 0.004, 0.489], row: 0.84, teeth, hollow: 0.484, arm, leg, brawn, mark, dress, skin: { ...C, bars: 0.5, scales: 0.7, skull: 0 }, supple: 0.8, stride: 0.5 };
};
export const HERRERASAURUS_COAT: Coat = { scales: 110, plates: 17, dust: 0.35, wades: true, blotch: [14, 0.2], roughness: 0.6, rim: 0.14 };
