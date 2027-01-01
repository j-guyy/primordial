import { lerp, smooth } from '../core/noise.ts';
import { add, banded, bump, cut, joints, knee, line, mix3, point, STAND, TAU, valves, X, Y } from './herefordshire-parts.ts';
import { both, Kit, type P3, type Part } from './kit.ts';

/** The rarer animals of the Silurian ash of Herefordshire. What is known of each body is in data/herefordshire.ts. */

/** One ring of armour: arched from side to side, its corners drawn back. */
export function plate(k: Kit, z0: number, z1: number, w: number, h: number, back: number, y: number, color: Part['color'], flat = 2.4, nv = 20): void {
  k.surface(4, cut(k, nv), (u, v) => { const a = (v - 0.5) * 2, m = Math.abs(a); return [a * w * (1 - 0.04 * u), y + h * Math.sqrt(Math.max(0, 1 - m ** flat)) + 0.004 * Math.sin(u * Math.PI) - 0.004 * u, lerp(z0, z1, u) - back * m ** 1.7]; }, { color });
}
/** Carimersa neptuni: a swimmer with a half-moon head, eyes on stalks, a whip of three lashes on each side, and a tail end that is held up. */
export function carimersa(k: Kit, fed = false): Kit {
  const shell: P3 = [0.2, 0.34, 0.5], dark: P3 = [0.05, 0.09, 0.17], pale: P3 = [0.72, 0.84, 0.86], gold: P3 = [0.88, 0.66, 0.36];
  k.surface(cut(k, 22), cut(k, 30), (u, v) => { const a = (v - 0.5) * 2, z = lerp(0.5, 0.19, u), w = 0.21 * Math.sqrt(Math.max(1e-4, 1 - ((z - 0.19) / 0.311) ** 2.1)), m = Math.abs(a); return [a * w, 0.075 * Math.sqrt(Math.max(0, 1 - m ** 2.2)) * Math.sqrt(smooth(0.51, 0.24, z)) + 0.014 * bump(a, 0.28) * smooth(0.48, 0.34, z), z - 0.02 * m ** 3 * u]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.45 * smooth(0.88, 1, Math.abs(v - 0.5) * 2) + 0.4 * smooth(0.1, 0, u)), dark, 0.5 * bump(Math.abs(v - 0.5) - 0.15, 0.03) + 0.5 * smooth(0.93, 1, u)) });
  k.ball([0, -0.015, 0.31], [0.1, 0.035, 0.13], { color: mix3(shell, pale, 0.4) }, 8, 10);
  k.body(0.22, -0.24, line([0, 0.075], [1, 0.045]), line([0, 0.035], [1, 0.03]), () => 0.005, { color: mix3(shell, pale, 0.45) }, 14, 10);
  for (let i = 0; i < 10; i++) { const z = 0.2 - i * 0.044, w = lerp(0.19, 0.085, (i / 9) ** 1.2), sharp = i < 7 ? 0.045 : 0.012; plate(k, z, z - 0.05, w, lerp(0.075, 0.05, i / 9), 0.018, 0.0, (u, v) => mix3(mix3(shell, gold, 0.5 * bump(v - 0.5, 0.05)), dark, 0.7 * smooth(0.7, 1, u))); both((s) => k.tube([[s * w * 0.9, 0.012, z - 0.03], [s * (w + 0.008), 0.004, z - 0.045], [s * (w + 0.012), 0.0, z - 0.05 - sharp]], point(0.013, 0.1), { color: (t) => mix3(shell, pale, t) }, 6, 6)); }
  // Four rings without limbs, held up, and a long spine that points nearly straight up.
  k.tube([[0, 0.012, -0.22], [0, 0.035, -0.28], [0, 0.07, -0.345], [0, 0.112, -0.41]], joints(line([0, 0.066], [1, 0.04]), 4, 0.24), { color: banded(shell, mix3(shell, gold, 0.4), 4, 0.6) }, 30, 14, 0.85);
  k.tube([[0, 0.108, -0.405], [0, 0.24, -0.475], [0, 0.42, -0.51]], point(0.02, 0.06), { color: (t) => mix3(gold, pale, t) }, 14, 8);
  both((s) => {
    k.tube([[s * 0.195, 0.006, 0.2], [s * 0.212, 0.0, 0.15], [s * 0.208, -0.004, 0.09]], point(0.012, 0.1), { color: pale }, 6, 6);
    const e: P3 = [s * 0.215, 0.022, 0.435]; k.tube([[s * 0.1, -0.014, 0.39], [s * 0.16, 0.0, 0.42], e], line([0, 0.014], [1, 0.019]), { color: mix3(shell, pale, 0.5) }, 8, 8); k.ball(e, [0.032, 0.032, 0.036], { color: (u, v) => mix3([0.028, 0.02, 0.03], [0.3, 0.12, 0.06], 0.5 * Math.abs(Math.sin(u * 26) * Math.sin(v * 38))) }, 12, 14);
    // Its first limb: a short stem that carries three long lashes.
    const a: P3 = [s * 0.045, -0.03, 0.4], stem: P3[] = [a, [s * 0.065, -0.05, 0.47], [s * 0.075, -0.045, 0.53]], o = { pivot: a, axis: [0.5, s, 0] as P3, swing: 0.22, act: -0.3 }; k.tube(stem, joints(() => 0.017, 4), { color: banded(shell, pale, 4), ...o }, 12, 8);
    for (let i = 0; i < 3; i++) { const r = stem[2], q = i - 1; k.tube([r, add(r, [s * (0.05 + i * 0.03), 0.01 - q * 0.02, 0.12]), add(r, [s * (0.1 + i * 0.06), -0.01 - q * 0.05, 0.25]), add(r, [s * (0.13 + i * 0.1), -0.07 - q * 0.08, 0.38])], joints(point(0.0075, 0.2), 30, 0.18), { color: (t) => mix3(gold, pale, t), thin: 0.3, ...o, lag: i * 0.25, loose: 0.05 }, 44, 5); }
    for (let i = 0; i < 13; i++) {
      const z = i < 3 ? 0.36 - i * 0.055 : 0.18 - (i - 3) * 0.043, L = i < 3 ? 0.8 : lerp(1, 0.5, (i - 3) / 9), h: P3 = [s * 0.05 * L, -0.02, z], leg: P3[] = [h, [s * (0.05 + 0.06 * L), -0.05, z + 0.012], [s * (0.05 + 0.075 * L), -0.02 - 0.12 * L, z + 0.03]], w = { pivot: h, axis: X, swing: 0.46, lag: i * 0.55 };
      k.tube(leg, joints(point(0.0105, 0.3), 5), { color: banded(shell, pale, 5), thin: 0.2, ...w, knee: knee(leg, 1, 0.5) }, 13, 6);
      // A broad flap for swimming, fringed with fine threads.
      k.blade([[s * 0.06 * L, -0.012, z + 0.012], [s * 0.06 * L, -0.012, z - 0.022]], [[s * (0.08 + 0.12 * L), -0.045, z - 0.03], [s * (0.07 + 0.11 * L), -0.055, z - 0.1 * L - 0.01]], { color: (u) => mix3(gold, [0.98, 0.9, 0.76], u), thin: 0.75, ...w, swing: 0.55 }, 0.008, 6, 6, 0.7);
      if (k.detail > 0.8) for (let b = 0; b < 6; b++) { const t = b / 5, f: P3 = [s * lerp(0.08, 0.075 + 0.1 * L, t), -0.05, z - lerp(0.03, 0.085 * L, t)]; k.tube([f, add(f, [s * 0.01, -0.012, -0.02]), add(f, [s * 0.012, -0.016, -0.045])], point(0.0018, 0.4), { color: pale, thin: 0.9, ...w, swing: 0.55 }, 3, 3); }
    }
  });
  // What it had caught, still between its limbs: about fifteen round radiolarians and two small snails. They are drawn larger than they were.
  if (fed) { for (let i = 0; i < 15; i++) k.ball([0.05 * Math.sin(i * 2.4), -0.085 - 0.028 * Math.sin(i * 1.7) ** 2, 0.17 - i * 0.0135], [0.014, 0.014, 0.014], { color: [0.98, 0.86, 0.5] }, 7, 9); for (const [z, r] of [[0.12, 0.03], [0.0, 0.021]]) k.surface(18, 10, (u, v) => { const t = u * 9, q = r * (0.16 + 0.84 * u) * 0.5, R = r * u * 0.62, g = v * TAU; return [Math.cos(t) * (R + Math.cos(g) * q), -0.13 + (1 - u) * r * 0.8 + Math.sin(g) * q, z + Math.sin(t) * (R + Math.cos(g) * q)]; }, { color: [0.9, 0.6, 0.4] }); }
  return k;
}
/** A small snail of the cap-shaped kind that is often found on sea lilies: an open horn that widens fast, over a broad foot. One unit long, standing on y = 0. */
export function platyceras(k: Kit): Kit {
  const shell: P3 = [0.62, 0.46, 0.32], dark: P3 = [0.24, 0.13, 0.1], flesh: P3 = [0.66, 0.42, 0.36];
  // One tube that widens fast as it coils down from a small tip, so that the last turn is nearly the whole shell.
  k.surface(cut(k, 64), cut(k, 30), (u, v) => { const t = 0.03 + 0.97 * u, f = (1 - t) * 1.55 * TAU, q = v * TAU, far = 0.15 * t ** 1.5, r = 0.35 * t ** 1.75 * (1 + 0.035 * Math.sin(u * 70) * t + 0.03 * Math.cos(q * 5) * t), out = far + Math.cos(q) * r; return [0.2 * (1 - t) ** 0.8 * t ** 0.3 + Math.sin(q) * r * 0.95, Math.max(0.05, 0.08 + 0.36 * (1 - t) + Math.sin(f) * out * 1.05), -0.1 - 0.16 * (1 - t) + Math.cos(f) * out * 1.15]; }, { color: (u, v) => mix3(mix3(dark, shell, 0.45 + 0.55 * u), dark, 0.4 * Math.max(0, Math.sin(u * 70)) * u + 0.3 * bump(Math.sin(v * TAU * 3), 0.25)) });
  k.ball([0, 0.06, 0.02], [0.3, 0.065, 0.42], { color: flesh, thin: 0.3, pivot: [0, 0.05, 0], axis: X, lift: 0.02 }, 12, 18); k.ball([0, 0.1, 0.4], [0.1, 0.07, 0.12], { color: flesh, thin: 0.3 }, 8, 12);
  both((s) => { const r: P3 = [s * 0.05, 0.12, 0.47]; k.tube([r, [s * 0.1, 0.17, 0.57], [s * 0.14, 0.15, 0.68]], point(0.022, 0.3), { color: flesh, thin: 0.5, pivot: r, axis: Y, swing: s * 0.3 }, 7, 6); }); return k;
}
/** Xylokorys chledophilia: a blind animal under one big domed shield with a flat brim, some 35 pairs of limbs below it, and one pair of very long, trailing branches. */
export function xylokorys(k: Kit): Kit {
  const shell: P3 = [0.44, 0.36, 0.2], dark: P3 = [0.13, 0.1, 0.07], pale: P3 = [0.86, 0.78, 0.54], H = 0.24;
  const rim = (a: number) => { const m = Math.abs(a > Math.PI ? a - TAU : a), x = Math.sin(m) / 0.4, z = Math.cos(m) / (m < Math.PI / 2 ? 0.44 : 0.5); return ((1 / Math.sqrt(x * x + z * z)) * (1 - 0.1 * bump(m, 0.13) - 0.09 * bump(m - 2.3, 0.22))); };
  k.surface(cut(k, 34), cut(k, 80), (u, v) => { const a = v * TAU, r = 0.004 + 0.996 * u, w = rim(a) * r, x = Math.sin(a) * w, z = Math.cos(a) * w; return [x, H * Math.pow(Math.max(0, 1 - (r / 0.84) ** 2.4), 0.62) + 0.013 * bump(x, 0.018) * smooth(0.95, 0.8, r) + 0.008 * smooth(0.95, 1, r), z]; }, { color: (u, v) => { const x = Math.sin(v * TAU) * u; return mix3(mix3(shell, pale, 0.45 * smooth(0.82, 0.9, u) + 0.35 * bump(x, 0.035)), dark, 0.6 * bump(u - 0.84, 0.03) + 0.25 * Math.max(0, Math.sin(u * 30 + Math.cos(v * TAU * 3) * 2))); } });
  k.surface(cut(k, 8), cut(k, 40), (u, v) => { const a = v * TAU, w = rim(a) * (0.004 + 0.976 * u); return [Math.sin(a) * w, -0.008 - 0.012 * (1 - u), Math.cos(a) * w]; }, { color: (u) => mix3(dark, shell, u) });
  k.body(0.3, -0.42, line([0, 0.06], [0.3, 0.075], [1, 0.02]), line([0, 0.035], [1, 0.015]), () => -0.02, { color: mix3(shell, pale, 0.4) }, 20, 10);
  both((s) => {
    for (let i = 0; i < 3; i++) { const h: P3 = [s * 0.045, -0.03, 0.3 - i * 0.05], p: P3[] = [h, [s * (0.14 + i * 0.03), -0.035, 0.33 - i * 0.07], [s * (0.2 + i * 0.03), -STAND.xylokorys + 0.015, 0.4 - i * 0.1]]; k.tube(p, joints(point(0.0135, 0.3), 6), { color: banded(shell, pale, 6), pivot: h, axis: Y, swing: s * 0.34, lag: i * 1.4 + (s > 0 ? 0 : Math.PI), knee: knee(p, 1, 0.4) }, 16, 6); }
    // The long branch of the fourth limb sweeps out from under the brim and trails far behind.
    const f: P3 = [s * 0.055, -0.03, 0.14], sweep: P3[] = [f, [s * 0.24, -0.045, 0.1], [s * 0.44, -0.05, -0.14], [s * 0.45, -0.06, -0.5], [s * 0.37, -0.075, -0.82]]; k.tube(sweep, joints(point(0.0125, 0.2), 26, 0.2), { color: banded(shell, pale, 26, 0.35), thin: 0.2, pivot: f, axis: [0.25, s, 0], swing: 0.13, loose: 0.05, lag: s }, 60, 7);
    for (let i = 0; i < 32; i++) { const t = i / 31, z = lerp(0.1, -0.41, t), L = lerp(1, 0.3, t ** 1.4), h: P3 = [s * 0.05 * L, -0.03, z], p: P3[] = [h, [s * (0.05 + 0.05 * L), -0.045, z + 0.004], [s * (0.05 + 0.06 * L), -0.03 - 0.105 * L, z + 0.012]], w = { pivot: h, axis: X, swing: 0.44, lag: i * 0.5 }; k.tube(p, point(0.0068, 0.3), { color: pale, thin: 0.3, ...w }, 6, 4); k.blade([[s * 0.055 * L, -0.028, z + 0.006], [s * 0.055 * L, -0.028, z - 0.006]], [[s * (0.06 + 0.12 * L), -0.055, z - 0.014], [s * (0.06 + 0.11 * L), -0.06, z - 0.035]], { color: [0.92, 0.62, 0.42], thin: 0.75, ...w }, 0.004, 4, 3); }
  }); return k;
}
/** Rhamphoverritor reduncus as a swimming larva, with two great brushes in front and paddles behind. `act` shuts it. */
export function rhamphoverritorLarva(k: Kit): Kit {
  const shell: P3 = [0.66, 0.68, 0.48], pale: P3 = [0.97, 0.93, 0.76], flesh: P3 = [0.88, 0.6, 0.42];
  k.tube([[0, 0.06, 0.4], [0, 0.08, 0.15], [0, 0.05, -0.15], [0, -0.01, -0.36]], line([0, 0.004], [0.1, 0.045], [0.4, 0.068], [0.93, 0.034], [1, 0.004]), { color: flesh, thin: 0.25 }, 26, 12);
  both((s) => {
    const a: P3 = [s * 0.03, 0.0, 0.42], p: P3[] = [a, [s * 0.1, -0.03, 0.56], [s * 0.16, -0.1, 0.66], [s * 0.17, -0.2, 0.68]], o = { pivot: a, axis: [0.45, s, 0] as P3, swing: 0.55, act: -0.4 }, kn = knee(p, 1, -0.4);
    k.tube(p, joints(point(0.027, 0.45), 5), { color: banded(flesh, pale, 5), thin: 0.2, ...o, knee: kn }, 20, 8);
    for (let i = 0; i < 26; i++) { const t = 0.35 + (i / 25) * 0.65, m = Math.min(2, Math.floor(t * 3)), q = mix3(p[m], p[m + 1], t * 3 - m), l = 0.13 * (0.7 + 0.4 * Math.sin(i * 2.1) ** 2), w = i % 2 ? 1 : -1; k.tube([q, add(q, [s * w * 0.02, -l * 0.35, l * 0.45]), add(q, [s * w * 0.045, -l * 0.85, l * 0.6])], point(0.0034, 0.3), { color: pale, thin: 0.9, ...o, knee: { ...kn!, bend: () => smooth(0.3, 0.4, t) } }, 4, 3); }
    for (let i = 0; i < 6; i++) { const z = 0.02 - i * 0.062, h: P3 = [s * 0.03, 0.0, z]; for (const q of [0, 1]) { const leg: P3[] = [h, [s * (0.045 + q * 0.03), -0.1, z - 0.01], [s * (0.045 + q * 0.045), -0.19, z - 0.05]], w = { pivot: h, axis: X, swing: 0.55, lag: i * 0.4, knee: knee(leg, 1, 0.3) }; k.tube(leg, joints(point(0.0125, 0.35), 3), { color: banded(flesh, pale, 3), thin: 0.3, ...w }, 9, 6); for (let b = 0; b < 3; b++) k.tube([leg[2], add(leg[2], [s * (b - 1) * 0.008, -0.045, -0.02]), add(leg[2], [s * (b - 1) * 0.022, -0.085, -0.05])], point(0.0026, 0.3), { color: pale, thin: 0.9, ...w, knee: { ...w.knee!, bend: () => 1 } }, 3, 3); } }
    k.tube([[s * 0.012, -0.02, -0.37], [s * 0.025, -0.07, -0.43], [s * 0.03, -0.1, -0.5]], point(0.012, 0.15), { color: pale, pivot: [0, -0.02, -0.36], axis: X, swing: 0.2 }, 6, 6);
  });
  valves(k, { top: 0.2, deep: 0.4, gape: 0.3, thin: 0.93, wide: (z, d) => 0.13 * (1 - 0.5 * Math.abs(z)) * (1 - 0.25 * d), pull: (z, d) => [0.05 * d, -0.05 * smooth(0, 0.5, -z) * (1 - d) - 0.05 * smooth(0.1, 0.5, z)], paint: (z, d) => mix3(mix3(shell, pale, 0.5 * d), [0.4, 0.32, 0.18], 0.5 * bump(d - 0.95, 0.03) + 0.2 * Math.max(0, Math.sin(z * 26 + d * 7))) }); return k; // last, so that what is inside shows through
}
/** The same animal settled for life: a barnacle relative on a stalk, with five plates and a net of feathery limbs. One unit high, on y = 0. `act` draws the net in. */
export function rhamphoverritorSettled(k: Kit): Kit {
  const white: P3 = [0.9, 0.86, 0.74], line2: P3 = [0.42, 0.34, 0.26], skin: P3 = [0.5, 0.32, 0.26];
  k.tube([[0, 0, 0], [0.012, 0.13, 0.01], [0.0, 0.27, 0.02], [0, 0.4, 0.02]], line([0, 0.1], [0.12, 0.066], [0.7, 0.07], [1, 0.105]), { color: (t) => mix3(skin, line2, 0.6 * Math.max(0, Math.sin(t * 60))) }, 40, 16, 0.85);
  // Two plates on each side, a large one below and a smaller one at the top, and one along the back.
  both((s) => { for (const [y0, y1, w, z0] of [[0.36, 0.74, 0.17, 0.02], [0.62, 0.95, 0.12, -0.035]] as const) k.surface(cut(k, 14), cut(k, 16), (u, v) => { const a = (v - 0.5) * 2, h = Math.sin(Math.PI * Math.min(0.97, 0.12 + u * 0.88)) ** 0.6; return [s * (0.018 + (y0 < 0.5 ? 0.09 : 0.075) * h * Math.sqrt(Math.max(0, 1 - (a * 0.96) ** 2))), lerp(y0, y1, u) + 0.05 * a * u, z0 + a * w * h]; }, { color: (u, v) => mix3(white, line2, 0.45 * Math.max(0, Math.sin(Math.hypot(u, v - 0.5) * 46)) + 0.4 * smooth(0.9, 1, Math.abs(v - 0.5) * 2)) }); });
  k.tube([[0, 0.4, -0.13], [0, 0.6, -0.185], [0, 0.8, -0.16], [0, 0.95, -0.09]], line([0, 0.03], [0.4, 0.035], [1, 0.012]), { color: (t) => mix3(white, line2, 0.4 * Math.max(0, Math.sin(t * 40))) }, 20, 10);
  both((s) => { for (let i = 0; i < 6; i++) { const r: P3 = [s * 0.012, 0.6, 0.06], q = i / 5, p: P3[] = [r, [s * (0.03 + 0.02 * q), 0.72 + 0.05 * q, 0.2], [s * (0.05 + 0.05 * q), 0.84 + 0.1 * q, 0.31 - 0.05 * q], [s * (0.06 + 0.08 * q), 0.98 + 0.12 * q, 0.31 - 0.13 * q]], o: Part = { color: (t) => mix3(skin, white, t), thin: 0.4, pivot: r, axis: X, swing: 0.42, lag: i * 0.14, act: 0.5, knee: knee(p, 2, 0.6, 0.6) }; k.tube(p, joints(point(0.0095, 0.3), 12, 0.2), o, 22, 5); for (let b = 0; b < 8; b++) { const t = 0.35 + b * 0.085, m = Math.min(2, Math.floor(t * 3)), c = mix3(p[m], p[m + 1], t * 3 - m); k.tube([c, add(c, [s * 0.012, 0.012, 0.03]), add(c, [s * 0.026, 0.028, 0.055])], point(0.002, 0.4), { ...o, color: white, thin: 0.9, knee: { ...o.knee!, bend: () => smooth(0.6, 0.73, t) } }, 3, 3); } } }); return k;
}
/** Thanahita distos: a soft-legged worm, kin of Hallucigenia, with tufts all along its back. */
export function thanahita(k: Kit): Kit {
  const skin: P3 = [0.66, 0.5, 0.62], dark: P3 = [0.26, 0.14, 0.28], pale: P3 = [0.96, 0.84, 0.86], horn: P3 = [0.12, 0.07, 0.08], R = 0.034, bow = (z: number) => 0.02 * Math.cos(z * 6) - 0.01, side = 0.028;
  k.tube([0.5, 0.38, 0.2, 0, -0.2, -0.38, -0.5].map((z) => [0, bow(z) + (z > 0.45 ? -0.02 : 0), z] as P3), (t) => line([0, 0.018], [0.05, 0.034], [0.93, R], [1, 0.014])(t) * (1 - 0.1 * Math.abs(Math.cos(t * 46 * Math.PI)) ** 4), { color: (t, v) => mix3(mix3(skin, pale, 0.5 * bump(Math.abs(v - 0.75), 0.12)), dark, 0.35 * Math.abs(Math.cos(t * 46 * Math.PI)) ** 6 + 0.35 * bump(v - 0.25, 0.1)), thin: 0.3, side }, 150, 14);
  both((s) => {
    for (let i = 0; i < 9; i++) {
      const z = 0.4 - i * 0.096, L = [0.75, 0.8, 0.86, 0.94, 1, 1, 1, 0.92, 0.85][i], y = bow(z), hip: P3 = [s * 0.02, y - 0.012, z], thinner = i < 3 ? 0.6 : 1, p: P3[] = [hip, [s * 0.075 * L, y - 0.04, z + 0.008], [s * 0.098 * L, -0.11, z + 0.004], [s * 0.1 * L, -STAND.thanahita, z + 0.012]], o = { pivot: hip, axis: X, swing: 0.36, lag: i * 0.9 + (s > 0 ? 0 : Math.PI), side, knee: knee(p, 2, 0.35) };
      k.tube(p, (t) => lerp(0.0165, 0.0075, t) * thinner * (1 - 0.14 * Math.abs(Math.cos(t * 16 * Math.PI)) ** 3), { color: (t) => mix3(skin, pale, 0.5 * t), thin: 0.35, ...o }, 34, 8);
      for (let c = 0; c < (i === 3 || i === 4 ? 2 : i > 4 ? 1 : 0); c++) k.tube([p[3], add(p[3], [s * 0.004, 0.001, 0.014 + c * 0.004]), add(p[3], [s * 0.006, -0.004 + c * 0.012, 0.026])], point(0.0042, 0.1), { color: horn, ...o, knee: { ...o.knee!, bend: () => 1 } }, 5, 4);
    }
    for (let i = 0; i < 40; i++) { // 23 pairs of tufts above, and 17 lower on the flanks
      const top = i < 23, n = top ? i / 22 : (i - 23) / 16, z = lerp(0.43, -0.45, n), a = top ? 0.55 : 1.35, e: P3 = [s * Math.sin(a), Math.cos(a), 0], b = add([0, bow(z), z], e, R * 0.85), H = top ? 0.034 : 0.02, tip = add(b, e, H), o = { pivot: b, axis: X, loose: 0.22, lag: i * 0.9 + s, side }, m = top ? 5 : 3;
      k.tube([b, add(b, e, H * 0.5), tip], point(0.0085, 0.6), { color: mix3(skin, dark, 0.3), thin: 0.3, ...o }, 4, 6);
      for (let q = 0; q < m; q++) { const w = (q / m) * TAU + i, out: P3 = [e[0] * 0.022 + Math.cos(w) * 0.017, e[1] * 0.026 + Math.sin(w) * 0.006, Math.sin(w) * 0.017]; k.tube([add(tip, e, -0.004), add(tip, out, 0.5), add(tip, out, 1.2)], point(0.0032, 0.35), { color: pale, thin: 0.7, ...o }, 4, 4); }
    }
  }); return k;
}
/** Punk ferox: a mollusc like a worm, with long spines that stand up and curl to the middle, and gills on the rear half below. It ripples along on a narrow foot. */
export function punk(k: Kit): Kit {
  const skin: P3 = [0.6, 0.44, 0.24], dark: P3 = [0.22, 0.13, 0.09], pale: P3 = [0.97, 0.9, 0.7], move = { side: 0.034, lift: 0.014 }, wide = line([0, 0.045], [0.12, 0.072], [0.75, 0.068], [1, 0.026]);
  k.body(0.47, -0.47, wide, (t) => wide(t) * 0.8, () => 0, { color: (t, v) => mix3(mix3(skin, dark, 0.45 * smooth(0.2, 0.45, Math.abs(v - 0.5))), pale, 0.35 * bump(v - 0.5, 0.1) + 0.2 * Math.max(0, Math.sin(t * 90) * Math.sin(v * 40))), ...move }, 60, 20);
  k.tube([[0, 0.045, 0.4], [0, 0.066, 0.15], [0, 0.064, -0.2], [0, 0.035, -0.43]], line([0, 0.008], [0.2, 0.015], [1, 0.008]), { color: mix3(skin, pale, 0.45), ...move }, 40, 7); k.tube([[0, -0.034, 0.43], [0, -0.058, 0.15], [0, -0.056, -0.2], [0, -0.026, -0.45]], line([0, 0.012], [0.2, 0.026], [1, 0.012]), { color: [0.92, 0.66, 0.5], ...move, thin: 0.2 }, 40, 8);
  const many = cut(k, 44, 28); both((s) => {
    for (let i = 0; i < many; i++) { const t = (i + 0.5) / many, z = lerp(0.43, -0.44, t), w = wide((0.47 - z) / 0.94), H = 0.17 * (0.7 + 0.3 * Math.sin(t * Math.PI)) * (0.88 + 0.12 * Math.sin(i * 2.3)), b: P3 = [s * w * 0.62, w * 0.58, z]; k.tube([b, add(b, [s * 0.034, H * 0.5, -0.008]), add(b, [s * 0.018, H * 0.88, -0.022]), add(b, [-s * 0.022, H, -0.036])], point(0.0066, 0.12), { color: (q) => mix3(skin, pale, 0.3 + 0.7 * q), thin: 0.15, pivot: b, axis: X, loose: 0.05, lag: t * 9, ...move }, 12, 5); if (i % 2) { const f: P3 = [s * w * 0.9, w * 0.2, z]; k.tube([f, add(f, [s * 0.03, 0.01, -0.014]), add(f, [s * 0.044, 0.03, -0.034])], point(0.005, 0.12), { color: pale, pivot: f, axis: X, loose: 0.05, lag: t * 9, ...move }, 6, 4); } }
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.36, b: P3 = [s * 0.03, 0.012 + 0.02 * Math.sin(a), 0.475]; k.tube([b, add(b, [s * 0.03 * Math.cos(a), 0.035 * Math.sin(a) + 0.008, 0.04]), add(b, [s * 0.045 * Math.cos(a), 0.075 * Math.sin(a) + 0.02, 0.068])], point(0.0055, 0.12), { color: pale, ...move }, 7, 5); }
    for (let i = 0; i < 25; i++) { const z = lerp(0.02, -0.42, i / 24), w = wide((0.47 - z) / 0.94), b: P3 = [s * 0.022, -w * 0.72, z]; k.blade([[b[0], b[1], z + 0.006], [b[0], b[1], z - 0.006]], [[s * (w + 0.006), -w * 0.72, z - 0.004], [s * (w + 0.004), -w * 0.74, z - 0.018]], { color: [0.96, 0.42, 0.34], thin: 0.7, pivot: b, axis: X, swing: 0.35, lag: i * 0.5, ...move }, 0.006, 4, 3); }
  }); return k;
}
/** Emo vorticaudum: Punk's relative, with two small shells at the front, spines that cross over its back like a fringe, and a twisted brush at the tail. It is drawn inching along like a caterpillar. */
export function emo(k: Kit): Kit {
  const skin: P3 = [0.27, 0.26, 0.36], dark: P3 = [0.08, 0.07, 0.13], pale: P3 = [0.9, 0.84, 0.92], shell: P3 = [0.78, 0.68, 0.6], move = { side: 0.008, lift: 0.036 }, wide = line([0, 0.04], [0.14, 0.066], [0.7, 0.07], [1, 0.034]), hump = (z: number) => 0.026 * bump(z - 0.27, 0.06);
  k.body(0.44, -0.42, wide, (t) => wide(t) * 0.78, (t) => hump(lerp(0.44, -0.42, t)), { color: (t, v) => mix3(skin, dark, 0.5 * Math.max(0, Math.sin(t * 70)) * smooth(0.5, 0.2, Math.abs(v - 0.5)) + 0.3 * smooth(0.3, 0.5, Math.abs(v - 0.5))), ...move }, 60, 20);
  k.tube([[0, -0.036, 0.4], [0, -0.055, 0.1], [0, -0.055, -0.2], [0, -0.03, -0.4]], line([0, 0.012], [0.2, 0.026], [1, 0.012]), { color: [0.84, 0.6, 0.62], ...move, thin: 0.2 }, 40, 8);
  for (const [z, w, l] of [[0.445, 0.05, 0.06], [0.375, 0.062, 0.066]]) k.surface(cut(k, 9), cut(k, 16), (u, v) => { const a = (v - 0.5) * 2, h = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.3)); return [a * w * Math.sqrt(Math.sin(Math.PI * (0.18 + 0.7 * u))), 0.012 + 0.05 * h + hump(z) * h + 0.006 * Math.sin(u * 3), z + l * (0.5 - u) + 0.012 * (1 - h)]; }, { color: (u) => mix3(shell, dark, 0.35 * Math.max(0, Math.sin(u * 28))), ...move });
  const many = cut(k, 46, 28); both((s) => {
    k.tube([[s * 0.05, 0.005, 0.33], [s * 0.074, 0.006, 0.1], [s * 0.076, 0.004, -0.2], [s * 0.045, 0.0, -0.4]], (t) => 0.017 * (1 - 0.2 * Math.abs(Math.cos(t * 20 * Math.PI)) ** 4), { color: mix3(skin, pale, 0.2), ...move }, 70, 8);
    for (let i = 0; i < many; i++) { const t = (i + 0.5) / many, z = lerp(0.31, -0.39, t), w = wide((0.44 - z) / 0.86), y = hump(z) + w * 0.52, b: P3 = [s * w * 0.72, y, z], d = i % 2; k.tube([b, add(b, [s * 0.012, 0.045 + d * 0.012, -0.012]), add(b, [-s * 0.045, 0.068 + d * 0.014, -0.03]), add(b, [-s * 0.115, 0.05 + d * 0.012, -0.05])], point(0.0052, 0.1), { color: (q) => mix3(skin, pale, 0.25 + 0.75 * q), thin: 0.15, pivot: b, axis: X, loose: 0.05, lag: t * 9, ...move }, 11, 5); const f: P3 = [s * (w + 0.008), 0.01, z]; k.tube([f, add(f, [s * 0.034, 0.012, -0.012]), add(f, [s * 0.052, 0.0, -0.034])], point(0.0045, 0.1), { color: pale, pivot: f, axis: X, loose: 0.05, lag: t * 9, ...move }, 6, 4); }
  });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU * 1.5, b: P3 = [Math.cos(a) * 0.026, 0.004 + Math.sin(a) * 0.022, -0.4 - 0.012 * (i % 3)]; k.tube([b, add(b, [Math.cos(a + 0.6) * 0.035, Math.sin(a + 0.6) * 0.03, -0.05]), add(b, [Math.cos(a + 1.5) * 0.038, Math.sin(a + 1.5) * 0.032, -0.1]), add(b, [Math.cos(a + 2.4) * 0.024, Math.sin(a + 2.4) * 0.02, -0.14])], point(0.005, 0.1), { color: pale, thin: 0.15, ...move }, 10, 5); } return k;
}
/** Dalmanites: a trilobite with towering eyes of big, separate lenses and a spine on its tail. */
export function dalmanites(k: Kit): Kit {
  const shell: P3 = [0.34, 0.24, 0.16], dark: P3 = [0.1, 0.065, 0.05], pale: P3 = [0.78, 0.6, 0.38], N = 11, lobe = (a: number, w: number) => smooth(w + 0.05, w - 0.03, Math.abs(a));
  k.surface(cut(k, 30), cut(k, 48), (u, v) => {
    const a = (v - 0.5) * 2, z = lerp(0.5, 0.2, u), w = 0.27 * Math.sqrt(Math.max(1e-4, 1 - ((z - 0.17) / 0.331) ** 2)), m = Math.abs(a), g = lerp(0.52, 0.3, smooth(0.45, 0.24, z)), fur = 1 - 0.3 * (bump(z - 0.36, 0.008) + bump(z - 0.31, 0.008) + bump(z - 0.26, 0.008)) * smooth(0.1, 0.25, m);
    return [a * w, 0.045 * Math.sqrt(Math.max(0, 1 - m ** 2.5)) * Math.sqrt(smooth(0.51, 0.35, z)) + 0.052 * lobe(a, g) * fur * smooth(0.495, 0.43, z) * Math.sqrt(Math.max(0, 1 - (a / (g + 0.05)) ** 2)), z - 0.05 * m ** 2.5 * u];
  }, { color: (u, v) => { const a = Math.abs(v - 0.5) * 2; return mix3(mix3(shell, pale, 0.4 * smooth(0.86, 0.95, a) + 0.12 * Math.sin(u * 40) * Math.sin(v * 60)), dark, 0.55 * bump(a - lerp(0.55, 0.33, smooth(0.2, 0.85, u)), 0.03)); } });
  for (let i = 0; i < N; i++) { const z = 0.2 - i * 0.033, w = lerp(0.235, 0.17, (i / (N - 1)) ** 1.4), axle = 0.3; k.surface(4, cut(k, 34), (u, v) => { const a = (v - 0.5) * 2, m = Math.abs(a); return [a * w, 0.012 + 0.03 * Math.sqrt(Math.max(0, 1 - m ** 3)) - 0.022 * smooth(0.6, 1, m) + 0.036 * Math.sqrt(Math.max(0, 1 - (a / axle) ** 2)) - 0.005 * u, z - 0.038 * u - 0.028 * smooth(0.55, 1, m) - 0.02 * m]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.3 * bump(Math.abs(v - 0.5) * 2 - 0.3, 0.05) + 0.3 * smooth(0.85, 1, Math.abs(v - 0.5) * 2)), dark, 0.65 * smooth(0.65, 1, u) + 0.35 * bump(u - 0.4, 0.12) * smooth(0.3, 0.4, Math.abs(v - 0.5) * 2)) }); }
  k.surface(cut(k, 26), cut(k, 34), (u, v) => { const a = (v - 0.5) * 2, m = Math.abs(a), z = lerp(-0.165, -0.42, u), w = 0.175 * Math.pow(1 - u * 0.985, 0.75), ribs = 0.006 * Math.sin(u * 60) * (1 - u); return [a * w, 0.01 + (0.03 * Math.sqrt(Math.max(0, 1 - m ** 2.8)) + 0.032 * Math.sqrt(Math.max(0, 1 - (a / 0.3) ** 2))) * (1 - 0.75 * u) + ribs * (1 - m) - 0.02 * smooth(0.6, 1, m) * (1 - u), z - 0.045 * m * (1 - u)]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.4 * smooth(0.88, 1, Math.abs(v - 0.5) * 2)), dark, 0.5 * Math.max(0, Math.sin(u * 60)) * (1 - u)) });
  k.tube([[0, 0.012, -0.39], [0, 0.02, -0.46], [0, 0.034, -0.56]], point(0.0165, 0.08), { color: (t) => mix3(shell, pale, t) }, 10, 8);
  k.body(0.42, -0.36, line([0, 0.05], [0.3, 0.065], [1, 0.02]), () => 0.018, () => 0.0, { color: mix3(shell, pale, 0.4) }, 16, 8);
  both((s) => {
    k.tube([[s * 0.245, 0.006, 0.18], [s * 0.272, 0.004, 0.08], [s * 0.268, 0.002, -0.05]], point(0.017, 0.08), { color: (t) => mix3(shell, pale, t) }, 14, 8);
    // The eye: a high curved wall set with rows of lenses, under a small lid.
    const wall = (u: number, v: number): P3 => { const q = -2.05 + v * 3.6, r = 0.05 - 0.008 * u; return [s * (0.135 + Math.cos(q) * r * 0.85), 0.05 + 0.042 * u, 0.29 + Math.sin(q) * r * 1.15 + 0.0]; }, rows = 6, cols = 15;
    k.surface(cut(k, 8), cut(k, 20), wall, { color: [0.16, 0.09, 0.07] }); k.ball([s * 0.133, 0.09, 0.288], [0.038, 0.014, 0.051], { color: mix3(shell, pale, 0.25) }, 8, 12); k.ball([s * 0.128, 0.046, 0.288], [0.062, 0.024, 0.075], { color: shell }, 7, 12);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const p = wall(0.16 + r * 0.15, (c + 0.5 + (r % 2) * 0.5) / (cols + 0.6)); k.ball(p, [0.0052, 0.0052, 0.0052], { color: [0.03, 0.026, 0.035] }, 4, 5); }
    const f: P3 = [s * 0.03, -0.008, 0.44]; k.tube([f, [s * 0.1, 0.0, 0.58], [s * 0.19, -0.015, 0.7], [s * 0.26, -0.05, 0.8]], joints(point(0.0085, 0.25), 26, 0.18), { color: banded(shell, pale, 26, 0.3), thin: 0.2, pivot: f, axis: [0.3, s, 0], swing: 0.2, loose: 0.06, lag: s }, 48, 6);
    for (let i = 0; i < 16; i++) { const t = i / 15, z = lerp(0.36, -0.33, t), L = i < 3 ? 0.85 : lerp(1, 0.35, smooth(0.45, 1, t)), h: P3 = [s * 0.045 * L, -0.008, z], p: P3[] = [h, [s * (0.05 + 0.08 * L), 0.0, z + 0.012], [s * (0.05 + 0.125 * L), -0.03, z + 0.02], [s * (0.05 + 0.15 * L), -STAND.dalmanites * lerp(0.7, 1, L), z + 0.028]], w = { pivot: h, axis: Y, swing: s * 0.3, lag: i * 0.55 + (s > 0 ? 0 : Math.PI) }; k.tube(p, joints(point(0.0125, 0.25), 7), { color: banded(shell, pale, 7), ...w, knee: knee(p, 2, 0.4) }, 20, 6); k.blade([[s * 0.05 * L, -0.002, z + 0.008], [s * 0.05 * L, -0.002, z - 0.012]], [[s * (0.05 + 0.1 * L), -0.006, z - 0.02], [s * (0.05 + 0.09 * L), -0.008, z - 0.05]], { color: [0.86, 0.5, 0.36], thin: 0.7, ...w, axis: X, swing: 0.2 }, 0.002, 4, 4); }
  }); return k;
}
/** Bdellacoma: a starfish that walks on rows of long tube feet without suckers. One unit across, with no front: `bend` is the way it goes. */
export function bdellacoma(k: Kit): Kit {
  const skin: P3 = [0.8, 0.44, 0.2], dark: P3 = [0.3, 0.12, 0.08], pale: P3 = [0.99, 0.84, 0.6], half = line([0, 0.105], [0.25, 0.066], [0.7, 0.045], [1, 0.02]);
  for (let n = 0; n < 5; n++) {
    const c = (n / 5) * TAU, e: P3 = [Math.sin(c), 0, Math.cos(c)], q: P3 = [Math.cos(c), 0, -Math.sin(c)], at = (r: number, side: number, y: number): P3 => [e[0] * r + q[0] * side, y, e[2] * r + q[2] * side];
    k.surface(cut(k, 34), cut(k, 16), (u, v) => { const a = v * TAU, w = half(u) * (u > 0.96 ? Math.sqrt(Math.max(0.02, 1 - ((u - 0.96) / 0.04) ** 2)) : 1), bend = 0.03 * Math.sin(n * 2.4 + 1) * u * u, up = Math.sin(a); return at(0.01 + 0.48 * u, Math.cos(a) * w + bend, up > 0 ? up * w * 0.72 + 0.004 * Math.abs(Math.sin(u * 60) * Math.sin(a * 6)) : up * w * 0.3 + 0.012 * bump(Math.cos(a), 0.25)); }, { color: (u, v) => { const up = Math.sin(v * TAU), studs = Math.abs(Math.sin(u * 60) * Math.sin(v * TAU * 6)); return up > 0 ? mix3(mix3(skin, dark, 0.35 * (1 - studs) + 0.3 * bump(Math.cos(v * TAU), 0.2)), pale, 0.45 * studs ** 3) : mix3(pale, dark, 0.7 * bump(Math.cos(v * TAU), 0.2)); } });
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) {
      const t = 0.12 + i * 0.053, w = half(t), r = 0.01 + 0.48 * t, L = lerp(1, 0.55, t), b = at(r, s * w * 0.35 + 0.03 * Math.sin(n * 2.4 + 1) * t * t, -0.012), o = { pivot: b, axis: [q[0] * s, 0, q[2] * s] as P3, swing: 0.5, lag: i * 2.4 + (s > 0 ? 0 : 1.2) + n };
      k.tube([b, add(b, [q[0] * s * 0.045 * L, -0.012, q[2] * s * 0.045 * L]), add(b, [q[0] * s * 0.085 * L, -STAND.bdellacoma + 0.02, q[2] * s * 0.085 * L])], (z) => 0.0092 * lerp(1, 0.6, z) * L, { color: (z) => mix3([0.98, 0.76, 0.5], pale, z), thin: 0.6, ...o }, 9, 6);
      const m = at(r, s * w * 0.95, 0.006); k.tube([m, add(m, [q[0] * s * 0.016, 0.004, q[2] * s * 0.016]), add(m, [q[0] * s * 0.03, 0.004, q[2] * s * 0.03])], point(0.0048, 0.2), { color: pale }, 4, 4);
      if (i % 3 === 1) { const f = at(r, s * w * 0.5, w * 0.6); k.tube([f, add(f, [0, 0.014, 0])], () => 0.0036, { color: skin }, 3, 5); for (const g of [-1, 1]) k.tube([add(f, [0, 0.012, 0]), add(f, [e[0] * g * 0.009, 0.022, e[2] * g * 0.009]), add(f, [e[0] * g * 0.002, 0.034, e[2] * g * 0.002])], point(0.004, 0.3), { color: pale }, 5, 4); }
    }
  } return k;
}
/** A small early relative of brittle stars: a disc and five thin arms that row it along. One unit across, with no front: `bend` is the way it goes. */
export function protaster(k: Kit): Kit {
  const skin: P3 = [0.52, 0.42, 0.6], dark: P3 = [0.2, 0.13, 0.26], pale: P3 = [0.94, 0.86, 0.9];
  k.ball([0, 0.012, 0], [0.115, 0.034, 0.115], { color: (u, v) => mix3(mix3(skin, pale, 0.5 * Math.abs(Math.sin(u * 22) * Math.sin(v * 25)) ** 2), dark, 0.25) }, 18, 30);
  for (let n = 0; n < 5; n++) {
    const c = (n / 5) * TAU, e: P3 = [Math.sin(c), 0, Math.cos(c)], q: P3 = [Math.cos(c), 0, -Math.sin(c)], path = [0.05, 0.16, 0.3, 0.44, 0.56].map((r, i): P3 => { const w = [0, 0.012, -0.022, 0.03, -0.01][i] * (n % 2 ? 1 : -1); return [e[0] * r + q[0] * w, [0.008, 0.02, 0.0, -0.016, -0.02][i], e[2] * r + q[2] * w]; }), o = { pivot: path[0], axis: e, swing: 0.34, lag: ((n * 2) % 5) * (TAU / 5) };
    k.tube(path, joints(point(0.021, 0.22), 24, 0.24), { color: banded(skin, pale, 24, 0.5), ...o }, 72, 8, 0.8);
    for (let i = 0; i < 30; i++) { const t = 0.2 + (i / 30) * 0.77, x = t * 4, m = Math.min(3, Math.floor(x)), p = mix3(path[m], path[m + 1], x - m), l = lerp(0.036, 0.014, t); for (const s of [-1, 1]) k.tube([p, add(p, [q[0] * s * l * 0.7 + e[0] * l * 0.2, 0.002, q[2] * s * l * 0.7 + e[2] * l * 0.2]), add(p, [q[0] * s * l * 1.15 + e[0] * l * 0.6, -0.002, q[2] * s * l * 1.15 + e[2] * l * 0.6])], point(0.0036, 0.2), { color: pale, thin: 0.2, ...o }, 4, 4); }
  } return k;
}
