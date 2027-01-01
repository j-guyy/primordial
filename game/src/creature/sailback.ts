import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { egg, rod, type Hold, type Paint, type Solid } from './flesh.ts';
import { line } from './greenland-limbed.ts';
import { row, type BeastHide, type Leg, type Plan } from './redbed-beasts.ts';

/**
 * Dimetrodon, drawn closer than the others of its time. What its shape and walk rest on:
 * - Legs: the chest was far wider than the hips and the arms longer than the legs, and in the walking model of Bishop and others (2026, doi.org/10.1126/sciadv.aeg4662) the arms stood steeper than
 *   the legs, the feet went down in near diagonal pairs, and the back bent from side to side more than in any later relative. Their tracks show hands and feet on lines of about the same width.
 * - Feet: prints of early relatives (Dimetropus: Logghe and others 2026, doi.org/10.4202/app.01338.2026) have a long heel pad, a pad behind the toes, short toes that grow longer up to the fourth, and claws.
 * - Skin: prints of its closest kin (Marchetti and others 2025, doi.org/10.1016/j.cub.2025.04.077) show rectangular scales in rows on the belly and under the tail, and smaller six-sided ones on the limbs. Those of its back are our guess.
 * - Sail: its spines stand in muscle at their foot, and in some their tips are bent in a way that skin to the very end would not allow (Huttenlocker and others 2010, doi.org/10.1002/jmor.10876; Rega and others 2012).
 */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2)), wiggle = (i: number) => 0.8 + 0.3 * Math.abs(Math.sin(i * 2.4));
/** Soft noise from -1 to 1, the same every time. */
const cloud = (x: number, y: number, z: number) => (Math.sin(x * 1.7 + 1.9 * Math.sin(z * 1.1 + y * 0.6)) * Math.sin(z * 1.3 + 1.6 * Math.sin(y * 1.5 + 2)) + 0.55 * Math.sin(y * 3.1 + x * 2.3 + 1.4 * Math.sin(z * 2.7)) * Math.sin(z * 3.7 - x * 1.9)) / 1.55;

/** `y` is 1 for a small one: a bigger head and eye, a lower sail and thinner limbs. How its young looked is only known from a few bones. */
export const dimetrodon = (y: number): Plan => {
  const H = lerp(0.355, 0.34, y), e = lerp(0.409, 0.4, y), sail = lerp(0.315, 0.11, y), thin = lerp(1, 0.84, y), J = H + 0.012, drop = lerp(1, 0.9, y), low = -0.15 * drop, T = (p: P3): P3 => [p[0] * lerp(1, 0.94, y), p[1] * drop, p[2]];
  const arm: Leg = { root: T([0.043, -0.024, 0.236]), joint: T([0.084, -0.066, 0.196]), end: T([0.08, -0.133, 0.232]), thick: [0.0245 * thin, 0.0185 * thin, 0.0118 * thin], foot: { long: 0.027, wide: 0.0165 * thin, toes: [0.66, 0.86, 1, 1.06, 0.74], way: 0.14, claw: 0.0115 } };
  const leg: Leg = { root: T([0.03, -0.018, -0.022]), joint: T([0.088, -0.046, 0.012]), end: T([0.084, -0.132, -0.034]), thick: [0.0255 * thin, 0.018 * thin, 0.0118 * thin], foot: { long: 0.034, wide: 0.0155 * thin, toes: [0.62, 0.78, 0.92, 1.08, 0.76], way: 0.26, claw: 0.0115 } };
  const lip = (z: number) => lerp(-0.0025, 0.0068, smooth(J, 0.408, z)) - 0.0115 * ridge(z - 0.449, 0.023) + 0.0072 * ridge(z - 0.4765, 0.0062) + 0.003 * smooth(0.487, 0.5, z);
  const wide = line([-0.5, 0.0025], [-0.42, 0.0062], [-0.3, 0.0125], [-0.16, 0.0225], [-0.08, 0.032], [-0.02, 0.0385], [0.04, 0.0445], [0.13, 0.0565], [0.2, 0.0575], [0.25, 0.051], [0.3, 0.0375], [H - 0.01, 0.0315], [H + 0.022, 0.0345], [e, 0.0295], [e + 0.022, 0.0215], [0.45, 0.018], [0.478, 0.0156], [0.491, 0.013], [0.5, 0.0055]);
  const up = line([-0.5, 0.003], [-0.42, 0.0075], [-0.3, 0.0145], [-0.16, 0.0275], [-0.05, 0.0435], [0.05, 0.05], [0.2, 0.053], [0.29, 0.0435], [H - 0.004, 0.0425], [H + 0.03, 0.0535], [e, 0.0565], [0.44, 0.0505], [0.465, 0.0425], [0.483, 0.0345], [0.494, 0.0235], [0.5, 0.008]);
  const down = line([-0.5, 0.003], [-0.42, 0.0075], [-0.3, 0.0145], [-0.16, 0.0275], [-0.07, 0.043], [0, 0.052], [0.08, 0.0655], [0.18, 0.068], [0.26, 0.055], [0.32, 0.0425], [H, 0.0475], [H + 0.03, 0.0505], [e, 0.0455], [0.445, 0.0345], [0.475, 0.032], [0.491, 0.0245], [0.5, 0.007]);
  const mid = line([-0.5, -0.056], [-0.35, -0.03], [-0.15, -0.006], [0, 0], [0.24, 0], [0.33, 0.021], [H + 0.03, 0.0275], [0.5, 0.012]);
  const eye = { at: [0.0268, 0.0575, e] as P3, r: lerp(0.0076, 0.011, y), look: [0.94, 0.22, 0.26] as P3, iris: [0.66, 0.4, 0.09] as P3 }, C = { back: [0.215, 0.13, 0.066] as P3, side: [0.52, 0.335, 0.155] as P3, belly: [0.76, 0.63, 0.43] as P3, dark: [0.055, 0.036, 0.028] as P3 };
  const at = (p: P3, q: number): P3 => [q * p[0], p[1], p[2]];

  /** The muscles under the skin. */
  const brawn = (h: BeastHide, body: Solid, along: Hold): void => both((q) => {
    const s = q > 0 ? 'L' : 'R', [a, b, c] = [arm.root, arm.joint, arm.end], [f, g, k] = [leg.root, leg.joint, leg.end], R = arm.thick, S = leg.thick;
    body.add(rod(at([0.026, 0.03, 0.222], q), at([0.045, -0.016, 0.238], q), 0.0165, 0.02, [1, 0, 0], 0.55), h.id('chest'), 0.022) // shoulder blade
      .add(rod(at([0.012, -0.056, 0.222], q), at(mix3(a, b, 0.55), q), 0.02, R[1] * 0.8), along, 0.024) // from the breast to the upper arm
      .add(egg(at(mix3(a, b, 0.42), q), [R[0] * 1.02, R[0] * 1.2, R[0] * 1.28]), h.id(`arm${s}0`), 0.016)
      .add(rod(at([a[0] + 0.01, a[1] - 0.006, a[2] - 0.022], q), at([b[0] - 0.002, b[1] + 0.005, b[2] - 0.006], q), R[1] * 0.86, R[1] * 0.66), h.id(`arm${s}0`), 0.014) // the back of the upper arm
      .add(egg(at(mix3(b, c, 0.24), q), [R[1] * 1.0, R[1] * 1.42, R[1] * 1.12]), h.id(`arm${s}1`), 0.012)
      .add(egg(at(mix3(f, g, 0.38), q), [S[0] * 1.15, S[0] * 1.08, S[0] * 1.32]), h.id(`leg${s}0`), 0.018) // thigh
      .add(rod(at([0.014, -0.012, -0.105], q), at(mix3(f, g, 0.5), q), 0.016, S[1] * 0.78), along, 0.026) // from the tail to the thigh: what pulls the leg back
      .add(egg(at([lerp(g[0], k[0], 0.24), lerp(g[1], k[1], 0.26), lerp(g[2], k[2], 0.26) - S[1] * 0.3], q), [S[1] * 0.92, S[1] * 1.5, S[1] * 1.06]), h.id(`leg${s}1`), 0.012); // calf
    body.add(rod([q * 0.0125, mid(0.29) + up(0.29) * 0.72, 0.292], [q * 0.0125, mid(-0.05) + up(-0.05) * 0.74, -0.05], 0.0185, 0.0155), along, 0.016); // the long muscles of the back, in which the sail stands
    body.add(rod([q * 0.019, mid(H) + 0.018, H + 0.006], [q * 0.027, 0.012, 0.272], 0.0165, 0.02), along, 0.02).add(rod([q * 0.011, mid(H) - 0.022, H - 0.022], [q * 0.016, -0.034, 0.275], 0.0095, 0.016), along, 0.018); // neck
    if (q > 0) for (let n = 0; n < 9; n++) { const z = (t: number) => lerp(0.335, -0.1, t), t0 = n / 9, t1 = (n + 1) / 9, P0 = (t: number): P3 => [0, mid(z(t)) + up(z(t)) * 0.86 + 0.001 * smooth(0, 0.12, t) * smooth(1, 0.85, t), z(t)]; body.add(rod(P0(t0), P0(t1), 0.0088, 0.0088), along, 0.017); } // and the crest they make where they rise into the sail
    // Feet: a heel pad, a pad behind the toes, and the hollow between them.
    for (const [n, l] of [['arm', arm], ['leg', leg]] as [string, Leg][]) { const w = l.foot.wide, v: P3 = [Math.sin(l.foot.way), 0, Math.cos(l.foot.way)], put = (d: number, y: number): P3 => [q * (l.end[0] + v[0] * d), low + y, l.end[2] + v[2] * d], L = l.foot.long;
      body.add(egg(put(-w * 0.35, w * 0.5), [w * 0.82, w * 0.58, w * (n === 'leg' ? 1.25 : 0.95)]), h.id(`${n}${s}2`), w * 0.55).add(rod(put(0, w * 0.62), put(L * 0.8, w * 0.44), w * 0.8, w * 0.95, [0, 1, 0], 0.5), h.id(`${n}${s}2`), w * 0.5).add(egg(put(L * 0.84, w * 0.34), [w * 1.14, w * 0.44, w * 0.62]), h.id(`${n}${s}3`), w * 0.4); }
    // Skull: a brow over the eye, the cheek with its jaw muscles behind it, the ridge below it, and the swelling over the roots of the long teeth, with a hollow in front of the eye.
    const head = h.id('head'); body.add(rod([q * 0.0205, eye.at[1] + eye.r * 1.12, e - 0.013], [q * 0.0185, eye.at[1] + eye.r * 0.72, e + 0.017], 0.0052, 0.0034), head, 0.008).add(egg([q * 0.0225, 0.036, H + 0.026], [0.0135, 0.026, 0.021]), head, 0.014)
      .add(rod([q * 0.0285, 0.027, H + 0.02], [q * 0.0198, 0.021, 0.446], 0.0052, 0.0042), head, 0.011).add(egg([q * 0.0145, 0.018, 0.4525], [0.0078, 0.0215, 0.0125]), head, 0.009);
    body.carve(egg([q * 0.0285, 0.042, e + 0.0235], [0.0062, 0.0085, 0.0135]), 0.011).carve(egg([q * 0.0345, 0.038, H + 0.0385], [0.0035, 0.0125, 0.0055]), 0.008);
  });

  /** Countershaded and mottled, with broken saddles over the back and a dark line through the eye. All of its colors are a guess. */
  const mark = (p: P3, n: P3, was: Paint, head: number, limb: number): Paint => {
    const [x, yy, z] = p; if ((was.bone ?? 0) < 0 && head > 0.5) return was; const top = clamp((yy - mid(z)) / (yy > mid(z) ? up(z) : down(z)), -1.1, 1.1), q = cloud(x * 42, yy * 42, z * 34), r = cloud(x * 120 + 3, yy * 120, z * 105), lift = limb > 0.5 ? n[1] * 0.45 + 0.05 : top;
    let c = mix3(mix3(C.belly, C.side, smooth(-0.86, -0.12, lift + q * 0.16)), C.back, smooth(-0.05, 0.85, lift + q * 0.2)); const saddle = smooth(0.1, 0.5, Math.sin(z * 66 + 1.1 * Math.sin(yy * 42 + 1) + q * 1.5) + 0.35 * q + 0.12 * r) * smooth(-0.5, 0.15, lift) * (1 - head) * (1 - limb * 0.75);
    c = mix3(c, mix3(C.dark, [0.13, 0.05, 0.028], smooth(-0.1, 0.5, r)), saddle * (0.72 - 0.34 * y)); c = mix3(c, mix3(C.belly, [0.62, 0.4, 0.17], 0.5), 0.4 * smooth(0.28, 0.6, r) * smooth(-0.7, -0.1, lift) * (1 - saddle)); c = mix3(c, C.dark, 0.34 * limb * smooth(0.1, 0.45, Math.sin(yy * 190 + z * 70 + q * 2) + r * 0.5)); c = mix3(c, mix3(C.back, C.dark, 0.55), 0.6 * limb * smooth(low + 0.05, low + 0.008, yy));
    if (head > 0) { const E = Math.hypot(Math.abs(x) - eye.at[0], yy - eye.at[1], z - e), bar = ridge(yy - (eye.at[1] + (z - e) * (z > e ? -0.62 : 0.24)) - 0.001 * q, 0.0062) * smooth(0.492, 0.455, z) * (1 - smooth(eye.r * 1.5, eye.r * 1.1, E) * 0.4); c = mix3(c, mix3(C.back, [0.24, 0.13, 0.07], 0.5), head * 0.4 * smooth(0.2, 0.9, top)); c = mix3(c, C.dark, 0.72 * head * bar); c = mix3(c, C.belly, 0.5 * head * ridge(yy - lip(z) - 0.004, 0.0048) * (0.7 + 0.3 * r)); c = mix3(c, C.dark, 0.6 * head * ridge(yy - lip(z), 0.0013)); }
    c = mix3(c, mix3([0.3, 0.1, 0.045], C.dark, 0.4), 0.6 * smooth(0.8, 1.05, top) * smooth(0.02, 0.006, Math.abs(x)) * smooth(-0.12, -0.07, z) * smooth(0.34, 0.31, z)); // the foot of the sail
    const below = (1 - limb) * (1 - head) * smooth(-0.35, -0.62, top + q * 0.05) * smooth(0.255, 0.2, z); return { color: c, thin: 0.03 + 0.05 * limb, scales: 0.9 * (1 - head * 0.45) * (1 - 0.25 * limb) + 2 * below, bone: 0 };
  };

  /** What is laid on the skin: eyelids, tongue, gums. */
  const dress = (h: BeastHide, detail: number): void => {
    const head = h.id('head'), jaw = h.id('jaw'), n = detail < 0.5 ? 6 : 14, E = eye.at, r = eye.r;
    both((q) => { const look = [q * eye.look[0], eye.look[1], eye.look[2]] as P3, l = Math.hypot(...look), d = look.map((v) => v / l) as P3, a: P3 = [-d[2] * q, 0, d[0] * q], m = Math.hypot(a[0], a[2]), f: P3 = [a[0] / m, 0, a[2] / m], u: P3 = [d[1] * f[2] * -q, (d[0] * f[2] - d[2] * f[0]) * q, d[1] * f[0] * q];
      if (u[1] < 0) { u[0] *= -1; u[1] *= -1; u[2] *= -1; }
      for (const s of [1, -1]) h.sheet(n, 4, (t, v) => { const w = lerp(-1.5, 1.5, t), close = (s > 0 ? 0.52 : 0.74) + 0.34 * (w / 1.5) ** 2, el = s * lerp(close, 1.5, v), R = r * (1.07 + 0.1 * v), cx = Math.sin(w * 0.98) * Math.cos(el), cy = Math.sin(el), cz = Math.cos(w * 0.98) * Math.cos(el); return [q * E[0] + (f[0] * cx + u[0] * cy + d[0] * cz) * R, E[1] + (f[1] * cx + u[1] * cy + d[1] * cz) * R, E[2] + (f[2] * cx + u[2] * cy + d[2] * cz) * R]; }, (_t, v) => ({ color: mix3(C.dark, mix3(C.back, C.side, 0.4), smooth(0.05, 0.7, v)), scales: 0.5 * v }), head); });
    h.sheet(n, 8, (t, v) => { const z = lerp(J + 0.012, 0.478, t), w = wide(z) * 0.5 * Math.sqrt(clamp(1 - ((t - 0.62) / 0.4) ** 2 * (t > 0.62 ? 1 : 0))), a = v * Math.PI; return [Math.cos(a) * w, lip(z) - 0.0105 + Math.sin(a) * 0.0042 * (1 - 0.3 * ridge(v - 0.5, 0.1)) + 0.003 * t, z]; }, () => ({ color: [0.5, 0.2, 0.17], bone: -0.8, thin: 0.3 }), jaw);
  };
  return {
    neck: H, chest: 0.235, hip: -0.022, jaw: J, low, wide, up, down, mid, lip, box: line([-0.1, 2], [0.1, 2.1], [H, 2.1], [H + 0.04, 2.5], [0.5, 2.35]),
    eye, nostril: [0.0122, 0.0305, 0.4885], row: 0.86,
    teeth: [...row(14, J + 0.014, 0.4425, (t) => 0.0082 * (0.5 + 0.65 * t) * wiggle(t * 14), 0.31), [0.4485, 0.0215, 0.0054], [0.4575, 0.0172, 0.0046], ...row(3, 0.483, 0.497, (t) => 0.0118 + 0.0032 * t, 0.32)],
    arm, leg, brawn, mark, dress, rolls: true, gait: { lag: 0.45, sway: 1.3, roll: 0.05, toes: 0.62 },
    sail: { from: 0.325, to: -0.075, spines: 28, fan: 0.2, skinned: true, high: (t) => sail * Math.pow(Math.sin(Math.PI * clamp(0.045 + 0.93 * t ** 0.86)), 0.72) * (1 - 0.42 * smooth(0.66, 1, t)), tint: [0.44, 0.15, 0.07], band: [0.8, 0.47, 0.16], rim: [0.13, 0.045, 0.035] },
    skin: { ...C, bars: 0.8, scales: 0.9, skull: 0 }, supple: 1, stride: 0.27,
  };
};
/** The webbed part of a sail, and how the free tips of its spines are bent: every animal the same. */
export const TIP = (i: number) => ({ free: 0.045 + 0.06 * Math.abs(Math.sin(i * 3.7 + 1)), side: 0.006 * Math.sin(i * 5.1 + 2), back: 0.014 * Math.sin(i * 7.3) * Math.abs(Math.sin(i * 7.3)) });
