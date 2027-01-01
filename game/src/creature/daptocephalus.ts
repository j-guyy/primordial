import { clamp, lerp, smooth } from '../core/noise.ts';
import { egg, rod, type Hold, type Paint, type Solid } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { both, type P3 } from './kit.ts';
import type { BeastHide, Leg, Plan } from './redbed-beasts.ts';

/**
 * Daptocephalus, the big plant eater of the dying valley. What its shape and walk rest on:
 * - Skull: a tall snout that drops steeply, tusks that point straight down, and a very narrow bar of bone along the top between two large openings, which the jaw muscles filled (Kammerer 2019, doi.org/10.7717/peerj.7420).
 * - Legs: arms that sprawl (Brocklehurst and others 2025, journal.pbio.3003188) and hind legs that stand steeper. Tracks of a large relative in older Karoo rocks show the same: hands farther apart than feet, steps in
 *   diagonal pairs, a pad behind the claws, and deeper prints in front (de Klerk 2002, core.ac.uk/download/39674948.pdf).
 * - Skin: none of its own is known. The low bumps are those of a later relative, Lystrosaurus (Smith and others 2022, doi.org/10.1016/j.palaeo.2022.111207). Its colors are a guess.
 */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2)), at = (p: P3, q: number): P3 => [q * p[0], p[1], p[2]];
const cloud = (x: number, y: number, z: number) => (Math.sin(x * 1.7 + 1.9 * Math.sin(z * 1.1 + y * 0.6)) * Math.sin(z * 1.3 + 1.6 * Math.sin(y * 1.5 + 2)) + 0.55 * Math.sin(y * 3.1 + x * 2.3 + 1.4 * Math.sin(z * 2.7)) * Math.sin(z * 3.7 - x * 1.9)) / 1.55;
/** `y` is 1 for a small one: a bigger head and eye, a shorter face, hardly a tusk, and a rounder belly. How its young looked is a guess. */
export const daptocephalus = (y: number): Plan => {
  const H = 0.246, J = 0.322, B = lerp(1, 1.1, y), fat = lerp(1, 0.93, y), e = lerp(0.384, 0.38, y), low = lerp(-0.236, -0.222, y);
  const arm: Leg = { root: [0.092, -0.05, 0.13], joint: [0.166, -0.096, 0.088], end: [0.136, low + 0.022, 0.132], thick: [0.049, 0.037, 0.031], foot: { long: 0.04, wide: 0.0335, toes: [0.76, 0.94, 1, 0.94, 0.76], way: 0.16, claw: 0.018 } };
  const leg: Leg = { root: [0.07, -0.042, -0.27], joint: [0.112, -0.118, -0.222], end: [0.094, low + 0.022, -0.286], thick: [0.056, 0.039, 0.029], foot: { long: 0.045, wide: 0.0305, toes: [0.7, 0.9, 1, 0.97, 0.78], way: 0.14, claw: 0.0165 } };
  const lip = (z: number) => lerp(-0.012, -0.056, smooth(J, 0.43, z)) - 0.026 * smooth(0.452, 0.49, z) + 0.006 * ridge(z - 0.448, 0.01);
  const wide = line([-0.5, 0.004], [-0.45, 0.014], [-0.38, 0.034], [-0.31, 0.066], [-0.22, 0.1 * fat], [-0.08, 0.13 * fat], [0.05, 0.126 * fat], [0.13, 0.102], [0.19, 0.08], [H, 0.088 * B], [0.285, 0.101 * B], [0.33, 0.094 * B], [e, 0.066 * B], [0.42, 0.05 * B], [0.46, 0.041 * B], [0.484, 0.032], [0.495, 0.021], [0.5, 0.009]);
  const up = line([-0.5, 0.005], [-0.45, 0.017], [-0.38, 0.044], [-0.3, 0.078], [-0.2, 0.1], [-0.04, 0.11], [0.09, 0.114], [0.17, 0.1], [0.21, 0.09], [H, 0.098 * B], [0.3, 0.112 * B], [0.35, 0.113 * B], [e, 0.106 * B], [0.415, 0.094 * B], [0.445, 0.075 * B], [0.47, 0.056], [0.486, 0.04], [0.495, 0.025], [0.5, 0.01]);
  const down = line([-0.5, 0.005], [-0.45, 0.017], [-0.38, 0.046], [-0.3, 0.084], [-0.2, 0.116 * fat], [-0.05, 0.136 * fat], [0.08, 0.122 * fat], [0.16, 0.088], [0.21, 0.072], [H, 0.068], [0.33, 0.068], [0.4, 0.069], [0.45, 0.072], [0.474, 0.068], [0.488, 0.052], [0.496, 0.034], [0.5, 0.013]);
  const mid = line([-0.5, -0.078], [-0.42, -0.044], [-0.32, -0.01], [-0.22, 0], [0.08, 0.002], [0.2, 0.012], [0.3, 0.008], [0.38, -0.008], [0.44, -0.032], [0.48, -0.05], [0.5, -0.056]);
  const eye = { at: [0.0605 * lerp(1, 1.07, y), 0.045 * lerp(1, 1.06, y), e + 0.004] as P3, r: lerp(0.0098, 0.0146, y), look: [0.88, 0.2, 0.42] as P3, iris: [0.36, 0.2, 0.07] as P3 };
  const C = y ? { back: [0.27, 0.17, 0.105] as P3, side: [0.43, 0.3, 0.19] as P3, belly: [0.54, 0.43, 0.3] as P3, dark: [0.085, 0.052, 0.036] as P3 } : { back: [0.125, 0.1, 0.082] as P3, side: [0.29, 0.228, 0.172] as P3, belly: [0.43, 0.36, 0.28] as P3, dark: [0.036, 0.029, 0.025] as P3 };
  const brawn = (h: BeastHide, body: Solid, along: Hold): void => both((q) => {
    const s = q > 0 ? 'L' : 'R', [a, b, c] = [arm.root, arm.joint, arm.end], [f, g, k] = [leg.root, leg.joint, leg.end], R = arm.thick, S = leg.thick, head = h.id('head');
    body.add(rod(at([0.05, 0.066, 0.1], q), at([0.1, -0.03, 0.134], q), 0.03, 0.036, [1, 0, 0], 0.6), h.id('chest'), 0.04) // the shoulder blade and what covers it
      .add(rod(at([0.03, -0.088, 0.128], q), at(mix3(a, b, 0.6), q), 0.036, R[1] * 0.85), along, 0.04) // from the breast to the upper arm
      .add(egg(at(mix3(a, b, 0.5), q), [R[0] * 1.02, R[0] * 0.98, R[0] * 1.12]), h.id(`arm${s}0`), 0.028)
      .add(egg(at(mix3(b, c, 0.22), q), [R[1] * 1.06, R[1] * 1.3, R[1] * 1.1]), h.id(`arm${s}1`), 0.02)
      .add(egg(at(mix3(f, g, 0.42), q), [S[0] * 1.0, S[0] * 1.22, S[0] * 1.3]), h.id(`leg${s}0`), 0.03) // thigh
      .add(rod(at([0.03, 0.012, -0.36], q), at(mix3(f, g, 0.5), q), 0.034, S[1] * 0.9), along, 0.04) // from the hip and the tail to the thigh
      .add(egg(at([lerp(g[0], k[0], 0.24), lerp(g[1], k[1], 0.26), lerp(g[2], k[2], 0.26) - S[1] * 0.25], q), [S[1] * 0.95, S[1] * 1.36, S[1] * 1.04]), h.id(`leg${s}1`), 0.018) // calf
      .add(rod(at([0.034, mid(0.2) + up(0.2) * 0.72, 0.2], q), at([0.03, mid(-0.24) + up(-0.24) * 0.78, -0.24], q), 0.032, 0.026), along, 0.032) // the long muscles of the back
      .add(rod(at([0.045, 0.06, H + 0.012], q), at([0.07, 0.03, 0.12], q), 0.036, 0.046), along, 0.036).add(rod(at([0.03, -0.045, H + 0.02], q), at([0.046, -0.07, 0.14], q), 0.024, 0.036), along, 0.034); // neck
    for (const [n, l] of [['arm', arm], ['leg', leg]] as [string, Leg][]) { const w = l.foot.wide, v: P3 = [Math.sin(l.foot.way), 0, Math.cos(l.foot.way)], put = (d: number, u: number): P3 => [q * (l.end[0] + v[0] * d), low + u, l.end[2] + v[2] * d], L = l.foot.long;
      body.add(egg(put(-w * 0.28, w * 0.46), [w * 0.95, w * 0.56, w * (n === 'leg' ? 1.15 : 0.95)]), h.id(`${n}${s}2`), w * 0.5).add(rod(put(0, w * 0.6), put(L * 0.76, w * 0.42), w * 0.86, w * 0.96, [0, 1, 0], 0.5), h.id(`${n}${s}2`), w * 0.5).add(egg(put(L * 0.8, w * 0.33), [w * 1.14, w * 0.42, w * 0.58]), h.id(`${n}${s}3`), w * 0.4); }
    // Skull: the jaw muscles swell in the openings on both sides of a narrow crest, an arch of bone runs under them, a brow stands over the eye, and the jaw bone is swollen round each tusk.
    body.add(rod([0, mid(0.262) + up(0.262) * 0.83, 0.262], [0, mid(0.35) + up(0.35) * 0.82, 0.35], 0.014, 0.0115), head, 0.032).add(egg([q * 0.05 * B, mid(0.3) + 0.056 * B, 0.302], [0.034, 0.044, 0.045]), head, 0.034)
      .add(rod([q * 0.096 * B, -0.008, 0.272], [q * 0.066 * B, 0.008, e - 0.006], 0.0155, 0.0105), head, 0.016).add(rod([q * 0.088 * B, 0.058, 0.266], [q * 0.097 * B, -0.016, 0.272], 0.014, 0.018), head, 0.018)
      .add(rod([q * 0.052, eye.at[1] + eye.r * 1.55, e - 0.016], [q * 0.047, eye.at[1] + eye.r * 1.1, e + 0.026], 0.0115, 0.0075), head, 0.014).add(rod([q * 0.043 * B, -0.008, 0.424], [q * 0.0415 * B, -0.066, 0.429], 0.0155, 0.015 - 0.003 * y), head, 0.016)
      .add(egg([q * 0.0215, 0.006, 0.47], [0.0125, 0.0165, 0.0125]), head, 0.012); // the two swellings over the nostrils
    body.carve(egg([q * 0.031 * B, mid(0.31) + up(0.31) * 0.86, 0.312], [0.011, 0.009, 0.034]), 0.022).carve(egg([q * 0.056, 0.014, e + 0.03], [0.007, 0.017, 0.016]), 0.016);
  });
  /** Weathered hide: dark along the back, dusty below, paler scars and creases, and horn on the beak. */
  const mark = (p: P3, n: P3, was: Paint, head: number, limb: number): Paint => {
    const [x, yy, z] = p; if ((was.bone ?? 0) < 0 && head > 0.5 && yy < lip(z) + 0.026 && Math.abs(x) < wide(z) * 0.86) return was; const top = clamp((yy - mid(z)) / (yy > mid(z) ? up(z) : down(z)), -1.1, 1.1), q = cloud(x * 21, yy * 21, z * 17), r = cloud(x * 66 + 3, yy * 66, z * 58), lift = limb > 0.5 ? n[1] * 0.4 + 0.02 : top;
    let c = mix3(mix3(C.belly, C.side, smooth(-0.85, -0.1, lift + q * 0.2)), C.back, smooth(-0.05, 0.9, lift + q * 0.24)); c = mix3(c, C.dark, (y ? 0.5 : 0.34) * smooth(0.12, 0.6, q + 0.3 * r) * smooth(-0.6, 0.2, lift)); c = mix3(c, C.belly, 0.22 * smooth(0.2, 0.7, r) * smooth(-0.9, -0.2, lift));
    if (y) c = mix3(c, C.belly, 0.55 * (1 - head) * (1 - limb) * smooth(0.35, 0.75, Math.sin(z * 46 + 0.8 * q)) * smooth(-0.1, 0.35, top) * smooth(0.95, 0.7, top)); // pale broken bars on a small one
    c = mix3(c, mix3(C.back, C.dark, 0.6), 0.7 * limb * smooth(low + 0.075, low + 0.01, yy)); let scales = 0.42 * (1 - 0.35 * limb), horn = 0;
    if (head > 0) { horn = head * smooth(0.441, 0.453, z + 0.012 * smooth(-0.02, -0.07, yy) + 0.003 * r); const E = Math.hypot(Math.abs(x) - eye.at[0], yy - eye.at[1], z - eye.at[2]); c = mix3(c, C.dark, 0.55 * head * smooth(eye.r * 2.3, eye.r * 1.2, E)); c = mix3(c, mix3([0.34, 0.15, 0.08], C.side, 0.35), 0.5 * head * (1 - y) * ridge(yy - 0.06 - (z - 0.33) * 0.2, 0.03) * smooth(0.42, 0.34, z) * (0.7 + 0.3 * r)); c = mix3(c, mix3([0.085, 0.066, 0.05], [0.27, 0.215, 0.15], clamp(0.35 + 0.4 * r + 0.5 * smooth(0.02, -0.07, yy))), horn); c = mix3(c, C.dark, 0.7 * head * ridge(yy - lip(z), 0.0024)); scales *= 1 - horn; }
    return { color: c, thin: 0.03 + 0.03 * limb, scales, bone: horn * 0.42 };
  };
  /** Eyelids, and a tongue. */
  const dress = (h: BeastHide, detail: number): void => {
    const head = h.id('head'), n = detail < 0.5 ? 6 : 14, E = eye.at, r = eye.r; both((q) => { const look = [q * eye.look[0], eye.look[1], eye.look[2]] as P3, l = Math.hypot(...look), d = look.map((v) => v / l) as P3, m = Math.hypot(d[0], d[2]), f: P3 = [-d[2] / m, 0, d[0] / m], u: P3 = [-d[1] * f[2], d[0] * f[2] - d[2] * f[0], d[1] * f[0]]; if (u[1] < 0) { u[0] *= -1; u[1] *= -1; u[2] *= -1; }
      for (const s of [1, -1]) h.sheet(n, 4, (t, v) => { const w = lerp(-1.5, 1.5, t), close = (s > 0 ? 0.36 : 0.7) + 0.38 * (w / 1.5) ** 2, el = s * lerp(close, 1.5, v), R = r * (1.07 + 0.12 * v), cx = Math.sin(w * 0.98) * Math.cos(el), cy = Math.sin(el), cz = Math.cos(w * 0.98) * Math.cos(el); return [q * E[0] + (f[0] * cx + u[0] * cy + d[0] * cz) * R, E[1] + (u[1] * cy + d[1] * cz) * R, E[2] + (f[2] * cx + u[2] * cy + d[2] * cz) * R]; }, (_t, v) => ({ color: mix3(C.dark, mix3(C.back, C.side, 0.3), smooth(0.05, 0.8, v)), scales: 0.4 * v }), head); });
  };
  return { neck: H, chest: 0.13, hip: -0.27, jaw: J, low, wide, up, down, mid, lip, box: line([-0.3, 2], [0, 2.2], [H, 2.15], [0.3, 2.1], [0.42, 2.5], [0.5, 2.5]), eye, nostril: [0.031 * B, 0.0, 0.469], row: 0.86, teeth: [], beak: 0.452, hollow: 0.45, arm, leg, brawn, mark, dress, rolls: true, gait: { lag: 0.47, sway: 0.75, roll: 0.045, toes: 0.5 }, skin: { ...C, bars: 0.1, scales: 0.7, skull: 0 }, supple: 0.45, stride: 0.31 };
};
