import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals the player meets but does not play. Each model is one unit long with its head towards +z.
 * Counts (segments, spines, limbs, eyes) follow the fossils; the sources are listed with each entry in the database.
 */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1];
/** A trunk along z with separate half width and half height; `rings` puts a groove between segments. */
const trunk = (k: Kit, from: number, to: number, w: (t: number) => number, h: (t: number) => number, y: (t: number) => number, o: Part, steps: number, sides = 14) =>
  k.body(from, to, w, h, y, o, Math.round(steps * Math.max(0.6, k.detail)), Math.max(8, Math.round(sides * k.detail)));
const ringed = (t: number, n: number, deep: number) => 1 - deep * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 6);
const round = (t: number, a = 0.5, b = 0.5) => Math.pow(Math.sin(Math.PI * clamp(t, 0.002, 0.998) ** (Math.log(0.5) / Math.log(a / (a + b)))), 0.6);
const point = (r: number, tip = 0.12) => (t: number) => r * lerp(1, tip, t);

/** Marrella splendens: a wedge head shield with sweeping spines, and up to 26 pairs of feathery limbs. */
function marrella(k: Kit): Kit {
  const shell: P3 = [0.13, 0.05, 0.09], pale: P3 = [0.46, 0.27, 0.2], gill: P3 = [0.5, 0.25, 0.24], horn = (t: number): P3 => mix3([0.17, 0.05, 0.11], [0.42, 0.22, 0.2], t);
  k.ball([0, 0.005, 0.39], [0.062, 0.048, 0.115], { color: shell });
  trunk(k, 0.32, -0.49, (t) => lerp(0.045, 0.008, t) * ringed(t, 26, 0.18), (t) => lerp(0.04, 0.007, t) * ringed(t, 26, 0.14), () => 0, { color: (t) => mix3([0.2, 0.08, 0.1], pale, t) }, 78, 8);
  k.ball([0, 0, -0.495], [0.008, 0.007, 0.012], { color: pale }, 5, 6); // the tiny button of a telson
  both((s) => {
    k.tube([[s * 0.04, 0.005, 0.42], [s * 0.15, 0.02, 0.37], [s * 0.245, 0.025, 0.17], [s * 0.25, 0.005, -0.1]], point(0.021), { color: horn }, 14, 7, 0.75);
    k.tube([[s * 0.025, 0.035, 0.38], [s * 0.075, 0.085, 0.27], [s * 0.105, 0.09, 0], [s * 0.06, 0.055, -0.36]], (t) => 0.021 * lerp(1, 0.12, t) * (1 + 0.12 * Math.sin(t * 90)), { color: horn }, 22, 7, 0.75); // keel with small teeth
    k.tube([[s * 0.04, -0.02, 0.34], [s * 0.065, -0.035, 0.27], [s * 0.075, -0.04, 0.19]], point(0.009), { color: horn }, 5, 5);
    k.tube([[s * 0.025, -0.005, 0.47], [s * 0.1, 0, 0.7], [s * 0.2, 0.01, 0.95], [s * 0.34, 0.03, 1.2]], point(0.0075, 0.25), { color: pale, pivot: [s * 0.025, 0, 0.47], axis: Y, swing: (t) => 0.1 * t * s, act: (t) => -0.3 * t * s }, 18, 5);
    k.blade([[s * 0.04, -0.02, 0.43], [s * 0.045, -0.025, 0.38]], [[s * 0.23, -0.03, 0.42], [s * 0.21, -0.05, 0.33]], { color: pale, thin: 0.7, pivot: [s * 0.04, -0.02, 0.4], axis: Y, swing: s * 0.7 }, 0.015);
    for (let i = 0; i < 26; i++) {
      const t = i / 25, z = 0.31 - i * 0.0305, L = 0.17 * lerp(1, 0.16, t ** 1.2), w = lerp(0.036, 0.007, t), o = { pivot: [s * w, -0.01, z] as P3, axis: X, swing: 0.5, lag: i * 0.5 };
      k.tube([[s * w, -0.012, z], [s * (w + L * 0.62), -0.02 - L * 0.18, z + 0.004], [s * (w + L * 0.95), -0.03 - L * 0.75, z - 0.01]], point(0.0075 * lerp(1, 0.5, t), 0.3), { color: pale, ...o }, 5, 4);
      k.blade([[s * w, 0, z + 0.012], [s * w, 0, z - 0.012]], [[s * (w + L * 1.05), -0.005 - L * 0.12, z - 0.012], [s * (w + L * 0.8), -0.01 - L * 0.2, z - 0.05]], { color: (u, v) => mix3(gill, [0.24, 0.1, 0.12], 0.6 * Math.abs(Math.sin(u * 16 + v * 3))), thin: 1, ...o, swing: 0.62 }, 0.012, 6, 2);
    }
  });
  return k;
}

/** Opabinia regalis: five stalked eyes, a flexible trunk with a claw, fifteen flapped segments and a tail of three pairs of blades. */
function opabinia(k: Kit): Kit {
  const back: P3 = [0.3, 0.12, 0.05], light: P3 = [0.55, 0.3, 0.14], nose: P3 = [0.52, 0.2, 0.11], w = (t: number) => 0.082 * round(clamp(0.1 + t * 0.9), 0.36, 0.64), z = (i: number) => 0.36 - i * 0.0495;
  trunk(k, 0.42, -0.42, (t) => w(t) * ringed(t, 16, 0.1), (t) => 0.7 * w(t) * ringed(t, 16, 0.12), () => 0, { color: (t, v) => mix3(mix3(back, [0.15, 0.05, 0.03], Math.pow(Math.abs(Math.cos(t * 16 * Math.PI)), 8) * 0.7), light, smooth(0.2, 0.5, Math.abs(v - 0.5) < 0.25 ? 0.5 - Math.abs(v - 0.5) : 0)), lift: 0.008 }, 80, 16);
  k.ball([0, 0.004, 0.42], [0.062, 0.05, 0.08], { color: back });
  const eye = (x: number, y: number, ez: number, r: number, fx: number, fz: number) => { k.tube([[fx, 0.03, fz], [(x + fx) / 2, (y + 0.035) / 2, (ez + fz) / 2], [x, y, ez]], () => r * 0.5, { color: light }, 4, 6); k.ball([x, y + r * 0.4, ez], [r, r, r], { color: [0.02, 0.02, 0.025] }, 8, 10); k.ball([x, y + r * 0.1, ez - r * 0.15], [r * 1.05, r * 0.85, r * 1.05], { color: [0.4, 0.26, 0.1] }, 7, 10); };
  both((s) => { eye(s * 0.03, 0.07, 0.475, 0.0145, s * 0.02, 0.465); eye(s * 0.072, 0.066, 0.425, 0.022, s * 0.04, 0.43); }); eye(0, 0.085, 0.425, 0.0145, 0, 0.42);
  const base: P3 = [0, -0.02, 0.48], hose = { pivot: base, axis: X }, tip = 1.15;
  k.tube([base, [0, -0.045, 0.56], [0, -0.055, 0.66], [0, -0.035, 0.75], [0, -0.01, 0.8]], (t) => lerp(0.021, 0.0125, t) * (0.9 + 0.13 * Math.sin(t * 100)), { color: (t) => mix3(nose, [0.34, 0.1, 0.06], 0.5 + 0.5 * Math.sin(t * 100)), ...hose, swing: (t) => 0.13 * t, act: (t) => tip * t * t }, 60, 8);
  both((s) => { // the claw: two halves with spines along the inside
    k.tube([[s * 0.007, -0.01, 0.795], [s * 0.026, -0.002, 0.825], [s * 0.017, 0.008, 0.865]], point(0.009, 0.25), { color: nose, ...hose, swing: 0.13, act: tip }, 7, 6);
    for (let i = 0; i < 4; i++) k.tube([[s * (0.024 - i * 0.002), 0, 0.822 + i * 0.011], [s * (0.013 - i * 0.002), 0.002, 0.829 + i * 0.011], [s * 0.004, 0.003, 0.833 + i * 0.011]], point(0.0028), { color: [0.2, 0.08, 0.05], ...hose, swing: 0.13, act: tip }, 3, 4);
    for (let i = 0; i < 15; i++) {
      const t = (0.42 - z(i)) / 0.84, a = w(t) * 0.86, L = 0.115 * lerp(1, 0.5, smooth(0.35, 1, i / 14)), o = { pivot: [s * a, -0.012, z(i)] as P3, axis: Z, swing: s * 0.42, lag: i * 0.48 };
      k.blade([[s * a, -0.012, z(i) + 0.03], [s * a, -0.012, z(i) - 0.032]], [[s * (a + L), -0.03, z(i) - 0.012], [s * (a + L * 0.72), -0.03, z(i) - 0.075]], { color: (u) => mix3(back, light, u), thin: 0.55, ...o }, 0.012, 6, 5);
      k.blade([[s * a, 0.004, z(i) + 0.02], [s * a, 0.004, z(i) - 0.03]], [[s * (a + L * 0.62), 0, z(i) - 0.002], [s * (a + L * 0.5), 0, z(i) - 0.055]], { color: (_, v) => mix3([0.62, 0.34, 0.24], [0.26, 0.1, 0.08], Math.round(v * 8) % 2), thin: 0.9, ...o }, 0.01, 3, 8); // gill blades
    }
    for (let i = 0; i < 3; i++) k.blade([[s * 0.018, 0.01, -0.35 - i * 0.022], [s * 0.012, 0.01, -0.385 - i * 0.022]], [[s * (0.13 - i * 0.022), 0.1 - i * 0.012, -0.43 - i * 0.03], [s * (0.09 - i * 0.02), 0.085 - i * 0.01, -0.485 - i * 0.03]], { color: (u) => mix3(back, light, u), thin: 0.5, pivot: [0, 0, -0.38], axis: X, swing: 0.06 }, 0.006, 5, 3);
  });
  return k;
}

/** Waptia fieldensis: a thin two-sided carapace, stalked eyes, long antennules, and a limbless abdomen ending in a fan. */
function waptia(k: Kit): Kit {
  const amber: P3 = [0.5, 0.25, 0.08], pale: P3 = [0.56, 0.36, 0.2], red: P3 = [0.4, 0.1, 0.05], flick = (z: number) => 1.5 * smooth(0.02, -0.5, z), hip: P3 = [0, 0, 0.02];
  trunk(k, 0.42, 0, (t) => lerp(0.036, 0.034, t), (t) => lerp(0.034, 0.033, t), () => 0, { color: mix3(amber, red, 0.4) }, 16, 12);
  const n = (t: number) => lerp(0.034, 0.021, t) * ringed(t, 6, 0.2);
  trunk(k, 0.02, -0.4, n, (t) => n(t) * 0.92, () => 0, { color: (t) => mix3(amber, [0.24, 0.08, 0.03], Math.pow(Math.abs(Math.cos(t * 6 * Math.PI)), 7)), thin: 0.35, pivot: hip, axis: X, act: (t) => flick(lerp(0.02, -0.4, t)), lift: (t) => 0.03 * t * t, side: (t) => 0.022 * t * t }, 42, 12);
  // The carapace hangs over the front like a saddle, open below.
  k.surface(k.detail < 1 ? 10 : 18, k.detail < 1 ? 12 : 20, (u, v) => { const q = (v - 0.5) * 3.9, r = round(clamp(u, 0.04, 0.985), 0.45, 0.55); return [Math.sin(q) * 0.068 * r, 0.012 + Math.cos(q) * 0.075 * r - (1 - Math.cos(q)) * 0.012, lerp(0.42, 0.045, u) - Math.abs(Math.sin(q)) * 0.02]; }, { color: (u, v) => mix3(amber, red, 0.35 + 0.5 * Math.pow(Math.abs(v - 0.5) * 2, 6) + 0.2 * smooth(0.8, 1, u)), thin: 0.6 });
  both((s) => {
    k.tube([[s * 0.012, 0.008, 0.41], [s * 0.026, 0.012, 0.435], [s * 0.036, 0.014, 0.448]], () => 0.007, { color: pale }, 4, 6); k.ball([s * 0.041, 0.016, 0.455], [0.013, 0.016, 0.019], { color: [0.025, 0.018, 0.02] }, 8, 10);
    k.tube([[s * 0.01, 0.012, 0.42], [s * 0.06, 0.03, 0.55], [s * 0.115, 0.03, 0.66], [s * 0.18, 0.012, 0.77]], (t) => lerp(0.006, 0.0018, t) * (0.9 + 0.14 * Math.sin(t * 70)), { color: pale, pivot: [0, 0, 0.42], axis: Y, swing: (t) => s * 0.09 * t, act: (t) => -s * 0.35 * t }, 30, 5);
    for (let i = 0; i < 4; i++) { const z = 0.35 - i * 0.028; k.tube([[s * 0.02, -0.02, z], [s * 0.055, -0.055, z + 0.012], [s * 0.05, -0.1, z + 0.004], [s * 0.042, -0.125, z + 0.02]], point(0.0065, 0.2), { color: pale, pivot: [s * 0.02, -0.02, z], axis: X, swing: 0.18, lag: i * 0.9 }, 7, 5); }
    for (let i = 0; i < 6; i++) { const z = 0.225 - i * 0.034; k.blade([[s * 0.022, -0.02, z + 0.012], [s * 0.022, -0.02, z - 0.012]], [[s * 0.062, -0.115, z - 0.004], [s * 0.048, -0.105, z - 0.04]], { color: (_, v) => mix3(pale, red, 0.5 * (Math.round(v * 6) % 2)), thin: 1, pivot: [s * 0.02, -0.02, z], axis: X, swing: 0.55, lag: i * 0.62 }, 0, 4, 6); }
    k.surface(8, 4, (u, v) => [s * (0.008 + u * 0.05 * (0.5 + v)), 0.002, -0.39 - u * 0.11 + v * v * u * 0.02 - (1 - v) * u * 0.012], { color: (u) => mix3(amber, pale, 0.4 + 0.5 * Math.abs(Math.sin(u * 9.42))), thin: 0.7, pivot: hip, axis: X, act: flick(-0.42), lift: 0.03, side: 0.022 }); // each half of the fan is in three parts
  });
  return k;
}

/** Nectocaris pteryx: a flat, kite-shaped body with a wide fin down each side, two long tentacles, camera eyes on short stalks and a funnel under the head. Its colours are a guess. */
function nectocaris(k: Kit): Kit {
  const back: P3 = [0.34, 0.15, 0.17], pale: P3 = [0.66, 0.48, 0.42], bar: P3 = [0.2, 0.07, 0.1], cut = (n: number, least: number) => Math.max(least, Math.round(n * k.detail));
  const w = (t: number) => 0.07 * Math.pow(Math.sin(Math.PI * clamp(0.13 + t * 0.86, 0.01, 0.992)), 0.7), h = (t: number) => w(t) * 0.62, at = (t: number) => lerp(0.2, -0.48, t);
  trunk(k, at(0), at(1), w, h, () => 0, { color: (t, v) => { const up = Math.cos(v * Math.PI * 2); return mix3(mix3(pale, back, smooth(-0.3, 0.6, up)), bar, 0.45 * smooth(0.35, 0.9, Math.abs(Math.sin(t * 60 + up))) * smooth(0, 0.5, up)); }, thin: 0.45, lift: 0.006 }, 60, 18);
  k.ball([0, 0.004, 0.208], [0.05, 0.034, 0.05], { color: back, lift: 0.006 });
  // The funnel starts under the base of the head and widens towards its open end.
  k.tube([[0, -0.022, 0.155], [0, -0.047, 0.2], [0, -0.058, 0.25], [0, -0.06, 0.295]], (t) => lerp(0.013, 0.024, t * t), { color: (t) => mix3(pale, back, 0.3 + 0.3 * t), thin: 0.6, lift: 0.006 }, 12, 12); k.ball([0, -0.06, 0.293], [0.02, 0.02, 0.006], { color: [0.045, 0.015, 0.02], lift: 0.006 }, 6, 10);
  both((s) => {
    k.tube([[s * 0.03, 0.008, 0.215], [s * 0.055, 0.014, 0.228], [s * 0.07, 0.017, 0.236]], () => 0.013, { color: pale, thin: 0.4, lift: 0.006 }, 5, 8);
    k.ball([s * 0.08, 0.019, 0.24], [0.021, 0.022, 0.022], { color: [0.5, 0.42, 0.26], lift: 0.006 }, 10, 12); k.ball([s * 0.0875, 0.021, 0.2455], [0.0165, 0.017, 0.018], { color: [0.01, 0.01, 0.014], lift: 0.006 }, 9, 10);
    k.tube([[s * 0.02, 0, 0.235], [s * 0.038, -0.004, 0.31], [s * 0.05, -0.002, 0.4], [s * 0.058, -0.012, 0.5]], (t) => lerp(0.0135, 0.0045, t), { color: (t) => mix3(back, pale, t), thin: 0.45, pivot: [s * 0.02, 0, 0.235], axis: Y, swing: (t) => s * 0.09 * t, act: (t) => -s * 0.2 * t }, 20, 8);
    // Each fin runs from the head to the tail. A wave passes along it and grows towards the edge.
    const out = (u: number) => 0.15 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0.004, 0.996), 0.8)), 0.8) * lerp(1, 0.75, u);
    k.surface(cut(64, 30), cut(9, 5), (u, v) => { const t = lerp(0.03, 0.99, u); return [s * (w(t) * 0.82 + v * (out(u) + 0.004)), 0.004 - v * v * 0.012, at(t) - v * 0.055 * Math.sin(Math.PI * u) + 0.004 * v]; }, { color: (u, v) => mix3(mix3(back, pale, 0.25 + 0.6 * v), bar, 0.6 * smooth(0.2, 0.85, Math.sin(u * 210)) * (1 - 0.6 * v)), thin: (_, v) => 0.6 + 0.4 * v, lift: (_, v) => 0.006 + 0.04 * v ** 1.3 });
  });
  return k;
}

/** Metaspriggina walcotti: an early fish with big eyes that look ahead and to the sides, seven pairs of gill bars and W-shaped muscle blocks. */
function metaspriggina(k: Kit): Kit {
  const h = (t: number) => 0.073 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.985 + 0.012), 0.62)), 0.75), w = (t: number) => h(t) * lerp(0.62, 0.42, t), sway = (t: number) => 0.012 + 0.075 * t * t;
  const back: P3 = [0.085, 0.115, 0.1], flank: P3 = [0.36, 0.4, 0.36], belly: P3 = [0.6, 0.57, 0.5];
  trunk(k, 0.49, -0.5, w, h, () => 0, {
    color: (t, v) => {
      const up = Math.cos(v * Math.PI * 2), zig = Math.abs(((Math.abs(up) * 1.6 + 0.2) % 1) - 0.5) * 0.05, m = Math.abs((((t - zig) * 42) % 1) - 0.5) * 2, line = t > 0.2 ? smooth(0.55, 0.95, m) * 0.8 : 0;
      let c = mix3(mix3(belly, flank, smooth(-0.8, -0.2, up)), back, smooth(0.15, 0.75, up)); c = mix3(c, [0.12, 0.09, 0.08], line);
      const bar = t > 0.075 && t < 0.2 && up < 0.35 && up > -0.85 ? smooth(0.2, 0.75, Math.abs((((t - 0.075 + up * 0.012) / 0.125) * 7) % 1 - 0.5) * 2) : 0; return mix3(c, [0.36, 0.09, 0.07], bar * 0.85); // gill bars
    }, thin: 0.4, side: sway }, 190, 26);
  both((s) => {
    k.ball([s * 0.0215, 0.032, 0.452], [0.0165, 0.0185, 0.02], { color: [0.44, 0.42, 0.3], side: 0.012 }, 10, 12); k.ball([s * 0.027, 0.036, 0.4585], [0.0125, 0.0145, 0.0145], { color: [0.01, 0.012, 0.016], side: 0.012 }, 9, 10);
    k.ball([s * 0.008, 0.04, 0.42], [0.004, 0.003, 0.004], { color: [0.04, 0.03, 0.03], side: 0.012 }, 5, 6); // nostril, behind the eyes
  });
  k.ball([0, -0.012, 0.488], [0.011, 0.005, 0.007], { color: [0.05, 0.03, 0.03], side: 0.012 }, 6, 8);
  return k;
}

/** Hallucigenia sparsa: seven pairs of stiff spines on the back, soft clawed legs below, and a small head on a long neck. */
function hallucigenia(k: Kit): Kit {
  const skin: P3 = [0.52, 0.27, 0.22], dark: P3 = [0.3, 0.12, 0.11], horn = (t: number): P3 => mix3([0.1, 0.075, 0.07], [0.42, 0.33, 0.2], t * t), sway = 0.012;
  const line = (t: number) => (t < 0.28 ? 0.045 * Math.sin((1 - t / 0.28) * 1.7) : 0), r = (t: number) => (t < 0.28 ? 0.02 : lerp(0.034, 0.02, (t - 0.28) / 0.72)) * ringed(t, 44, 0.12) * Math.min(1, Math.sqrt((1.004 - t) * 24));
  trunk(k, 0.4, -0.5, r, (t) => r(t) * 1.05, line, { color: (t) => mix3(skin, dark, 0.45 * Math.pow(Math.abs(Math.cos(t * 44 * Math.PI)), 6)), thin: 0.45, side: sway }, 130, 12);
  k.ball([0, 0.047, 0.44], [0.024, 0.026, 0.062], { color: skin, thin: 0.4, side: sway }, 12, 12); k.ball([0, 0.035, 0.5], [0.01, 0.008, 0.006], { color: [0.09, 0.03, 0.03], side: sway }, 5, 8);
  both((s) => {
    k.ball([s * 0.017, 0.062, 0.462], [0.006, 0.006, 0.007], { color: [0.015, 0.012, 0.015], side: sway }, 6, 8);
    for (let i = 0; i < 3; i++) { const z = 0.34 - i * 0.06, y = line((0.4 - z) / 0.9); k.tube([[s * 0.014, y - 0.01, z], [s * 0.075, y - 0.03, z + 0.025], [s * 0.11, y - 0.1, z + 0.035], [s * 0.1, y - 0.16, z + 0.07]], point(0.0085, 0.3), { color: skin, thin: 0.5, pivot: [s * 0.014, y, z], axis: Z, swing: s * 0.2, lag: i * 1.4 }, 10, 6); }
    for (let i = 0; i < 7; i++) {
      const z = 0.205 - i * 0.095;
      k.tube([[s * 0.014, 0.02, z], [s * 0.05, 0.15, z - 0.01], [s * 0.085, 0.345 - Math.abs(i - 3) * 0.018, z - 0.035]], (t) => lerp(0.0165, 0.0015, Math.pow(t, 0.8)) + (t < 0.06 ? 0.005 : 0), { color: horn, side: sway }, 9, 8);
      const q = z - 0.05, L = i === 6 ? 0.75 : 1, o = { pivot: [s * 0.018, -0.01, q] as P3, axis: X, swing: 0.24, lag: i * 1.05 + (s > 0 ? 0 : 2.2) };
      k.tube([[s * 0.018, -0.015, q], [s * 0.06 * L, -0.07 * L, q + 0.008], [s * 0.078 * L, -0.15 * L, q - 0.004], [s * 0.082 * L, -0.205 * L, q + 0.004]], (t) => lerp(0.0165, 0.0095, t) * (0.94 + 0.08 * Math.sin(t * 60)), { color: skin, thin: 0.45, ...o }, 14, 7);
      for (const e of [-0.007, 0.007]) k.tube([[s * 0.082 * L, -0.2 * L, q + e], [s * 0.084 * L, -0.216 * L, q + e + 0.012], [s * 0.082 * L, -0.228 * L, q + e + 0.006]], point(0.0045), { color: [0.1, 0.06, 0.05], ...o }, 4, 5); // paired claws
    }
  });
  return k;
}

/** The middle line of the trunk of Ovatiovermis, from its rear end (0) to its mouth (1): it rises from its back legs and leans forward at the top. The middle of the trunk is at 0, 0. */
const STAND = (() => {
  const slope = (t: number) => lerp(lerp(0.3, 1.2, smooth(0, 0.45, t)), 0.7, smooth(0.6, 1, t)), N = 60, line: [number, number][] = [[0, 0]]; for (let i = 0; i < N; i++) { const a = slope((i + 0.5) / N), [y, z] = line[i]; line.push([y + (Math.sin(a) * 0.6) / N, z + (Math.cos(a) * 0.6) / N]); }
  const [my, mz] = line[N / 2], at = (t: number): P3 => { const i = Math.min(N - 1, Math.floor(clamp(t) * N)), f = clamp(t) * N - i; return [0, lerp(line[i][0], line[i + 1][0], f) - my, lerp(line[i][1], line[i + 1][1], f) - mz]; }; return { slope, at };
})();
/** Where Ovatiovermis holds on, in its own frame, and how steeply its body rises above whatever it stands on. */
export const GRIP = { y: STAND.at(0.12)[1] - 0.125, z: STAND.at(0.12)[2] + 0.02, rise: 0.95 };
/** Ovatiovermis cribratus: a naked trunk held upright by three stout pairs of clawed back legs, and six pairs of limbs with bristles, of which the first two are by far the longest. */
function ovatiovermis(k: Kit): Kit {
  const skin: P3 = [0.62, 0.4, 0.13], band: P3 = [0.24, 0.07, 0.12], pale: P3 = [0.68, 0.5, 0.26], horn: P3 = [0.1, 0.06, 0.05], sway = (t: number) => 0.045 * t * t;
  const r = (t: number) => (t > 0.9 ? lerp(0.027, 0.017, (t - 0.9) / 0.1) : lerp(0.058, 0.026, smooth(0.12, 0.88, t))) * Math.min(1, Math.sqrt(t * 14 + 0.02)) * Math.min(1, Math.sqrt((1.002 - t) * 40));
  // How far along the trunk each pair sits, counted from the head as in the description of the fossil, and its length.
  const PAIRS: [number, number][] = [[0.11, 0.323], [0.215, 0.3], [0.32, 0.19], [0.425, 0.187], [0.53, 0.187], [0.62, 0.183], [0.78, 0.177], [0.87, 0.147], [0.95, 0.117]];
  const stripe = (t: number) => PAIRS.reduce((n, [p]) => n + Math.exp(-(((1 - t - p) / 0.018) ** 2)), 0);
  k.tube(Array.from({ length: 13 }, (_, i) => STAND.at(i / 12)), (t) => r(t) * ringed(t, 60, 0.045), { color: (t) => mix3(mix3(skin, band, 0.7 * clamp(stripe(t))), band, 0.12 * Math.pow(Math.abs(Math.cos(t * 60 * Math.PI)), 6)), thin: 0.45, side: sway }, 150, 12);
  const mouth = STAND.at(1), out = sway(1); k.ball([0, mouth[1] + 0.004, mouth[2] + 0.005], [0.014, 0.014, 0.017], { color: mix3(skin, band, 0.35), thin: 0.3, side: out }, 7, 9); k.ball([0, mouth[1] + 0.013, mouth[2] + 0.017], [0.005, 0.004, 0.004], { color: [0.2, 0.07, 0.08], side: out }, 5, 6);
  both((s) => {
    const e = STAND.at(0.95); k.ball([s * 0.011, e[1] + 0.015, e[2] - 0.011], [0.005, 0.005, 0.006], { color: [0.012, 0.01, 0.012], side: sway(0.95) }, 5, 6);
    PAIRS.forEach(([p, L], i) => {
      const t = 1 - p, c = STAND.at(t), a = STAND.slope(t), w = r(t), rear = i > 5, front = i < 2;
      // Steps along the trunk, sideways, and away from the back.
      const go = (from: P3, ahead: number, side: number, belly: number, d: number): P3 => { const l = Math.hypot(ahead, side, belly) / d; return [from[0] + (s * side) / l, from[1] + (ahead * Math.sin(a) - belly * Math.cos(a)) / l, from[2] + (ahead * Math.cos(a) + belly * Math.sin(a)) / l]; };
      if (rear) { // short, thick and spread, each with one strong claw that hooks forwards
        const hip: P3 = [s * w * 0.45, c[1] - w * 0.3, c[2]], z = c[2] + 0.055 - (i - 7) * 0.012, foot: P3 = [s * (0.07 + 0.012 * (8 - i)), GRIP.y + 0.012, z], knee: P3 = [s * (0.08 + 0.02 * (8 - i)), (hip[1] + foot[1]) / 2 + 0.02, (hip[2] + z) / 2], thick = lerp(0.028, 0.021, (i - 6) / 2);
        k.tube([hip, knee, foot], (u) => lerp(thick, thick * 0.6, u) * (0.96 + 0.05 * Math.sin(u * 50)) * Math.min(1, Math.sqrt((1.02 - u) * 9)), { color: (u) => mix3(skin, band, 0.75 * smooth(0.45, 1, u)), thin: 0.35 }, 12, 8);
        k.tube([[foot[0], foot[1] + 0.012, z + 0.008], [foot[0], foot[1] + 0.014, z + 0.03], [foot[0], foot[1] - 0.004, z + 0.038], [foot[0], foot[1] - 0.014, z + 0.028]], point(0.0075, 0.15), { color: horn }, 7, 6); return;
      }
      const root = go(c, 0, 0.8, 0.5, w * 0.7), o = { pivot: root, axis: X, swing: front ? 0.24 : 0.2, act: front ? 1.25 : 0.75, lag: i * 0.8 + (s > 0 ? 0 : 0.5), side: sway(t) };
      const bend: [number, number, number][] = front ? [[0.4, 0.9, 0.15], [1, 0.75, 0.05], [1, 0.4, 0.1], [0.9, 0, 0.45]] : [[0.1, 0.9, 0.5], [0.45, 0.7, 0.6], [0.7, 0.35, 0.6], [0.8, 0, 0.6]], line: P3[] = [root]; for (const b of bend) line.push(go(line[line.length - 1], ...b, L / 4));
      k.tube(line, (u) => lerp(front ? 0.0135 : 0.013, 0.006, u) * (0.95 + 0.06 * Math.sin(u * 90)), { color: (u) => mix3(mix3(band, pale, smooth(0, 0.18, u)), band, 0.7 * smooth(0.8, 1, u)), thin: 0.6, ...o }, front ? 18 : 12, 6);
      const along = (u: number): [P3, P3] => { const n = Math.min(3, Math.floor(u * 4)), f = u * 4 - n, x = line[n], y = line[n + 1]; return [mix3(x, y, f), [y[0] - x[0], y[1] - x[1], y[2] - x[2]]]; };
      // Bristles in two rows that spread into a V of about 100 degrees, longest in the middle of the limb.
      const many = front ? 25 : 14, tall = front ? 0.034 : 0.019; for (let j = 0; j < many; j++) {
        const u = 0.12 + (0.84 * j) / (many - 1), [q, d] = along(u), l = Math.hypot(...d), h = tall * (0.55 + 0.45 * Math.sin(Math.PI * u)), g = 0.0024;
        // One way out from the limb faces the middle of the body, the other the belly.
        for (const m of [-1, 1]) { const y = 0.77 * m, inward: P3 = [-s * 0.64, 0, 0], belly = go([0, 0, 0], 0, 0, 1, 1), v: P3 = [inward[0] - s * y * 0.5, inward[1] + belly[1] * (0.35 + y), inward[2] + belly[2] * (0.35 + y)], dot = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (l * l), f: P3 = [v[0] - dot * d[0] + (d[0] / l) * 0.3, v[1] - dot * d[1] + (d[1] / l) * 0.3, v[2] - dot * d[2] + (d[2] / l) * 0.3], n = Math.hypot(...f) / h;
          const tip: P3 = [q[0] + f[0] / n, q[1] + f[1] / n, q[2] + f[2] / n], e: P3 = [(d[0] / l) * g, (d[1] / l) * g, (d[2] / l) * g];
          k.blade([[q[0] - e[0], q[1] - e[1], q[2] - e[2]], [q[0] + e[0], q[1] + e[1], q[2] + e[2]]], [[tip[0] - e[0] * 0.2, tip[1] - e[1] * 0.2, tip[2] - e[2] * 0.2], [tip[0] + e[0] * 0.2, tip[1] + e[1] * 0.2, tip[2] + e[2] * 0.2]], { color: pale, thin: 0.9, ...o }, 0, 2, 2, 0); }
      }
      const [tip, d] = along(0.999), l = Math.hypot(...d) / 0.03; for (const m of [-1, 1]) k.tube([tip, [tip[0] + d[0] / l / 2 + m * 0.004, tip[1] + d[1] / l / 2, tip[2] + d[2] / l / 2], [tip[0] + d[0] / l + m * 0.007, tip[1] + d[1] / l - 0.004, tip[2] + d[2] / l + 0.004]], point(0.0035), { color: horn, ...o }, 3, 4); // a pair of slender claws
    });
  });
  return k;
}

/** Wiwaxia corrugata: a slug-like foot under overlapping ribbed scales, with two rows of tall ribbed spines. */
function wiwaxia(k: Kit): Kit {
  const rand = rng(41), gold: P3 = [0.42, 0.28, 0.09], deep: P3 = [0.12, 0.1, 0.05], green: P3 = [0.16, 0.2, 0.1];
  const W = 0.27, H = 0.23, dome = (a: number, s: number, out = 1): P3 => { const r = Math.pow(Math.max(0, Math.sin(Math.PI * clamp(s, 0.0008, 0.9992))), 0.55); return [Math.sin(a) * W * r * out, 0.03 + Math.cos(a) * H * r * out, lerp(0.46, -0.46, s)]; };
  k.surface(18, 16, (u, v) => { const p = dome((v - 0.5) * 3.3, u, 0.95); p[1] = Math.max(p[1], 0.012); return p; }, { color: deep, lift: 0.004 });
  k.surface(18, 10, (u, v) => { const r = Math.pow(Math.sin(Math.PI * clamp(u, 0.0008, 0.9992)), 0.5), x = (v - 0.5) * 2; return [x * W * 1.02 * r, 0.004 + 0.012 * (1 - x * x) + 0.008 * Math.abs(x), lerp(0.445, -0.46, u)]; }, { color: [0.34, 0.19, 0.13], thin: 0.4, lift: 0.004 }); // the foot
  both((side) => {
    for (let row = 0; row < 5; row++) for (let i = 0; i < 13; i++) { // four main rows a side, and small crescents along the bottom edge
      const low = row === 4, a = side * (low ? 1.52 : 0.17 + row * 0.34 + rand() * 0.05), s = 0.075 + (i + (row % 2) * 0.5) / 14.2, base = dome(a, s, 0.96), L = (low ? 0.075 : 0.13) * (0.75 + 0.5 * Math.sin(Math.PI * s)), wide = (low ? 0.036 : 0.05) * (0.7 + 0.5 * Math.sin(Math.PI * s));
      const out: P3 = [Math.sin(a), Math.cos(a), 0], across: P3 = [Math.cos(a), -Math.sin(a), 0], lift = 0.022 + rand() * 0.016, tone = rand();
      k.surface(k.detail < 1 ? 3 : 5, k.detail < 1 ? 4 : 6, (u, v) => { const e = (v - 0.5) * 2, half = wide * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u * 0.93 + 0.04), 0.8)))), r = 0.012 + lift * u - 0.012 * e * e + 0.004 * Math.cos(e * 9.4), down = low ? -0.012 * u : 0; return [base[0] + across[0] * e * half + out[0] * r, Math.max(0.006, base[1] + across[1] * e * half + out[1] * r + down), base[2] - u * L]; },
        { color: (u, v) => mix3(mix3(gold, green, tone * 0.8), deep, 0.55 * (1 - u) + 0.35 * (Math.round(v * 6) % 2)), lift: 0.004 });
    }
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { // small sclerites close over the front
      const a = side * (0.2 + i * 0.4 + row * 0.18), b = dome(a, 0.012 + row * 0.03, 0.98), L = 0.06 + 0.02 * row, tone = rand();
      k.surface(5, 6, (u, v) => { const e = (v - 0.5) * 2, half = (0.036 + 0.008 * row) * Math.sqrt(Math.max(0, Math.sin(Math.PI * (u * 0.9 + 0.06)))), r = 0.006 + u * L * 0.34; return [b[0] + Math.cos(a) * e * half + Math.sin(a) * r, Math.max(0.006, b[1] - Math.sin(a) * e * half + Math.cos(a) * r), b[2] + 0.008 - u * L * 0.8]; }, { color: (u) => mix3(mix3(gold, green, tone * 0.8), deep, 0.55 * (1 - u)), lift: 0.004 });
    }
    for (let i = 0; i < 8; i++) { // spines: tall in the middle, shorter at both ends
      const s = 0.17 + i * 0.094, b = dome(side * 0.52, s, 0.98), L = 0.54 * (0.42 + 0.58 * Math.sin(Math.PI * clamp(s + 0.03))) * (0.9 + rand() * 0.18);
      k.tube([b, [b[0] + side * L * 0.22, b[1] + L * 0.42, b[2] - L * 0.05], [b[0] + side * L * 0.3, b[1] + L * 0.8, b[2] - L * 0.2], [b[0] + side * L * 0.26, b[1] + L, b[2] - L * 0.34]], (t) => 0.021 * Math.sqrt(1 - t * 0.985) * (t < 0.1 ? 0.75 + t * 2.5 : 1), { color: (t, v) => mix3(mix3(deep, gold, 0.35 + t * 0.6), [0.05, 0.04, 0.03], 0.4 * (Math.round(v * 8) % 2)) }, 12, 8, 0.42);
    }
  });
  return k;
}

/**
 * Banffia: a stiff front of two shells grown together and a soft back of 45 rings, about equally long. Everything turns about the long axis,
 * clockwise as seen from the front: how far it turns is not given in what we read, so nearly half a turn is our guess.
 */
function banffia(k: Kit): Kit {
  const shell: P3 = [0.42, 0.23, 0.1], pale: P3 = [0.66, 0.43, 0.22], soft: P3 = [0.62, 0.34, 0.27], groove: P3 = [0.26, 0.11, 0.09], TAU = Math.PI * 2, cut = (n: number) => Math.max(6, Math.round(n * Math.max(0.6, k.detail)));
  const turned = (x: number, y: number, z: number): P3 => { const a = (0.5 - z) * TAU * 0.44 + 0.75, /* so that a seam crosses the back in full view */ c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, y * c - x * s, z]; };
  // The front: a tube, narrow at the mouth, with a seam down each side where the two shells meet.
  const seam = (v: number) => Math.exp(-(((Math.abs(Math.cos(v * Math.PI * 2)) - 0) / 0.13) ** 2));
  k.surface(cut(38), cut(32), (u, v) => { const q = v * TAU, r = u < 0.9 ? lerp(0.052, 0.112, Math.sin(Math.min(1, u / 0.72) * Math.PI / 2) ** 1.2) * (1 - 0.16 * smooth(0.6, 0.9, u)) : lerp(0.094, 0.05, (u - 0.9) / 0.1), d = 1 - 0.17 * seam(v) * smooth(0, 0.12, u); return turned(Math.sin(q) * r * 1.06 * d, Math.cos(q) * r * 0.68 * d, lerp(0.47, -0.03, Math.min(1, u / 0.94))); },
    { color: (u, v) => mix3(mix3(shell, pale, 0.5 * smooth(0.5, 0, u) + 0.35 * smooth(0.6, -0.8, Math.cos(v * Math.PI * 2))), groove, 0.92 * seam(v) + 0.4 * smooth(0.86, 0.95, u) * (1 - seam(v))), thin: 0.12 });
  // The back: rings that narrow to a tail with a notch. Only this part bends, more and more towards its end.
  const RINGS = 45, back = (u: number) => lerp(0.062, 0.098, smooth(0, 0.2, u)) * lerp(1, 0.2, smooth(0.25, 1, u) ** 1.15), sway = (u: number) => 0.055 * u ** 1.6;
  k.surface(cut(180), cut(20), (u, v) => { const q = v * TAU, r = back(u) * (1 - 0.09 * Math.pow(Math.abs(Math.cos(u * RINGS * Math.PI)), 5)) * (u > 0.985 ? 0.55 : 1) * (1 - 0.13 * seam(v)); return turned(Math.sin(q) * r * 1.08, Math.cos(q) * r * 0.64, lerp(-0.005, -0.49, u) - 0.012 * smooth(0.97, 1, u) * Math.abs(Math.sin(q))); },
    { color: (u, v) => mix3(mix3(soft, pale, 0.45 * smooth(0.3, -0.9, Math.cos(v * Math.PI * 2))), groove, Math.max(0.7 * Math.pow(Math.abs(Math.cos(u * RINGS * Math.PI)), 6), 0.6 * seam(v))), thin: (u) => 0.3 + 0.25 * u, side: sway, lift: (u) => 0.012 * u });
  // The crown: three rings, one inside the other, around the mouth.
  for (let r = 0; r < 3; r++) { const R = 0.052 - r * 0.0125, z = 0.472 + r * 0.007; k.surface(cut(6), cut(30), (u, v) => { const a = u * TAU, q = v * TAU, m = 0.0085 * (1 + 0.28 * Math.cos(v * TAU * (16 - r * 3))), out = R + Math.cos(a) * m; return turned(Math.sin(q) * out, Math.cos(q) * out * 0.82, z + Math.sin(a) * m * 1.25); }, { color: (_, v) => mix3(pale, groove, 0.45 + 0.45 * Math.cos(v * TAU * (16 - r * 3) + Math.PI)), thin: 0.25 }); }
  k.ball([0, 0, 0.476], [0.024, 0.02, 0.008], { color: [0.1, 0.035, 0.03] }, 6, 12);
  const root: P3 = [0.004, 0.05, 0.43]; k.tube([root, [0.008, 0.085, 0.47], [0.018, 0.1, 0.53], [0.032, 0.088, 0.59]], point(0.0085, 0.25), { color: pale, thin: 0.35, pivot: root, axis: Y, swing: 0.22 }, 12, 6); // the single feeler behind the mouth
  return k;
}

/** Haplophrentis: a cone-shaped shell with a lid, held up on two curved struts called helens, and a crown of tentacles. */
function haplophrentis(k: Kit): Kit {
  const shell = (t: number): P3 => mix3([0.44, 0.36, 0.25], [0.2, 0.13, 0.09], 0.75 * Math.pow(Math.abs(Math.sin(t * 34)), 5) + 0.15 * t), lip = 0.3, r = (t: number) => lerp(0.118, 0.006, Math.pow(t, 0.92)) * (1 + 0.018 * Math.sin(t * 160));
  const cone = (grow: number) => k.surface(k.detail < 1 ? 22 : 44, 16, (u, v) => { const q = v * Math.PI * 2, c = Math.cos(q), w = r(u) * grow; return [Math.sin(q) * w * (1 - 0.18 * Math.max(0, c)), (c > 0 ? c * w * 0.95 : c * w * 0.55) + 0.02 * u * u, lerp(lip - 0.03 * Math.max(0, c), -0.5, u)]; }, { color: grow < 1 ? [0.12, 0.05, 0.045] : (u) => shell(u) });
  cone(1); cone(0.93);
  const hinge: P3 = [0, 0.1, lip - 0.02], OPEN = 0.8;
  k.surface(8, 16, (u, v) => { const q = v * Math.PI * 2, c = Math.cos(q); const x = Math.sin(q) * 0.114 * u * (1 - 0.18 * Math.max(0, c)), y = (c > 0 ? c * 0.107 : c * 0.066) * u - hinge[1], z = 0.03 + 0.018 * (1 - u * u); return [x, hinge[1] + y * Math.cos(OPEN) + z * Math.sin(OPEN), hinge[2] - y * Math.sin(OPEN) + z * Math.cos(OPEN)]; }, { color: (u) => mix3([0.46, 0.38, 0.27], [0.22, 0.14, 0.1], 0.6 * Math.pow(Math.abs(Math.sin(u * 11)), 4)), pivot: hinge, axis: X, swing: 0.03, act: OPEN }); // built open; the special movement shuts it
  both((s) => k.tube([[s * 0.085, -0.02, lip - 0.01], [s * 0.21, -0.055, lip + 0.03], [s * 0.33, -0.085, lip - 0.05], [s * 0.38, -0.1, lip - 0.2]], (t) => lerp(0.0165, 0.006, t), { color: (t) => mix3([0.42, 0.34, 0.24], [0.2, 0.13, 0.09], 0.5 * Math.pow(Math.abs(Math.sin(t * 26)), 4)), pivot: [s * 0.085, -0.02, lip], axis: Y, swing: s * 0.03 }, 18, 7, 0.6));
  for (let i = 0; i < 12; i++) { const q = (i / 11 - 0.5) * 2.6, x = Math.sin(q), y = Math.cos(q) * 0.55 - 0.42; k.tube([[x * 0.03, y * 0.06 - 0.01, lip - 0.02], [x * 0.07, y * 0.12, lip + 0.05], [x * 0.115, y * 0.17 + 0.005, lip + 0.085], [x * 0.15, y * 0.17 - 0.012, lip + 0.1]], point(0.0062, 0.35), { color: [0.62, 0.36, 0.3], thin: 1, pivot: [0, -0.015, lip - 0.06], axis: X, swing: (t) => 0.16 * t, lag: i * 0.55, act: 2.9 }, 10, 5); }
  return k;
}

/** Sanctacaris uncata: a broad head shield over five pairs of spiny grasping limbs and a sixth pair like feelers, eleven trunk segments and a paddle tail. */
function sanctacaris(k: Kit): Kit {
  const back: P3 = [0.34, 0.1, 0.05], edge: P3 = [0.55, 0.3, 0.13], leg: P3 = [0.52, 0.27, 0.15], z0 = 0.2, step = 0.05, w = (i: number) => lerp(0.15, 0.072, Math.pow(i / 10, 1.25));
  k.surface(18, 24, (u, v) => { const q = (v - 0.5) * Math.PI, a = lerp(0.03, 1, u) * Math.PI, r = Math.sin(a * 0.5); return [Math.sin(q) * 0.172 * r * (1 - 0.1 * u), 0.012 + 0.06 * Math.cos(a * 0.5) * 1 + 0.012 * Math.cos(q), lerp(0.33, v < 0 ? 0 : 0.33 + 0.165 * Math.cos(q) * 1, r) - 0.09 * r * Math.sin(Math.abs(q)) ** 6]; }, { color: (u) => mix3(back, edge, smooth(0.75, 1, u) * 0.8) }); // front of the shield
  k.surface(8, 20, (u, v) => { const x = (v - 0.5) * 2, e = Math.sqrt(1 - Math.min(0.999, x * x)); return [x * lerp(0.155, 0.15, u), 0.012 + 0.06 * e * lerp(1, 0.8, u), lerp(0.335, 0.2, u) - 0.045 * Math.abs(x) ** 3]; }, { color: (u) => mix3(back, edge, smooth(0.8, 1, u) * 0.6) });
  for (let i = 0; i < 11; i++) { const a = w(i), z = z0 - i * step; k.surface(5, 18, (u, v) => { const x = (v - 0.5) * 2, e = Math.sqrt(1 - Math.min(0.999, x * x)); return [x * a * (1 + 0.05 * u), 0.004 + 0.052 * lerp(1, 0.6, i / 10) * e * (0.9 + 0.16 * u), z + 0.012 - u * 0.062 - 0.028 * Math.abs(x) ** 3]; }, { color: (u, v) => mix3(back, edge, clamp(smooth(0.75, 1, u) * 0.6 + smooth(0.3, 0.5, Math.abs(v - 0.5)) * 0.5)), lift: 0.006 }); }
  trunk(k, 0.3, -0.36, (t) => lerp(0.1, 0.045, t), (t) => lerp(0.028, 0.014, t), () => -0.008, { color: [0.42, 0.24, 0.15], lift: 0.006 }, 24, 12);
  k.surface(10, 12, (u, v) => { const x = (v - 0.5) * 2, half = 0.045 + 0.062 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62); return [x * half * Math.sqrt(1 - Math.pow(u, 7)), 0.012 * (1 - x * x) + 0.004, -0.34 - u * 0.16]; }, { color: (u, v) => mix3(back, edge, clamp(u * 0.5 + Math.abs(v - 0.5))), pivot: [0, 0, -0.34], axis: X, swing: 0.16, act: 0.4 });
  both((s) => {
    { // the sixth pair: a long outer branch like a feeler, and a short inner one
      const a: P3 = [s * 0.118, -0.012, 0.31], o = { pivot: a, axis: Y, lag: 2.6 };
      k.tube([a, [s * 0.2, 0, 0.4], [s * 0.255, 0.012, 0.53], [s * 0.285, 0, 0.68]], (t) => lerp(0.0075, 0.0018, t) * (0.92 + 0.12 * Math.sin(t * 60)), { color: edge, ...o, swing: (t) => s * 0.16 * t }, 22, 5);
      k.tube([a, [s * 0.15, -0.045, 0.345], [s * 0.162, -0.072, 0.4]], point(0.0075, 0.25), { color: leg, ...o, swing: s * 0.08 }, 6, 5);
    }
    k.ball([s * 0.142, 0.022, 0.37], [0.016, 0.018, 0.024], { color: [0.02, 0.018, 0.022] }, 8, 10);
    for (let i = 0; i < 5; i++) {
      const x = 0.026 + i * 0.021, L = 0.15 + i * 0.012, z = 0.42 - i * 0.022, a: P3 = [s * x, -0.02, z], o = { pivot: a, axis: X, act: 0.75, swing: 0.1, lag: i * 0.5 };
      k.tube([a, [s * (x + 0.02 + i * 0.008), -0.06, z + L * 0.45], [s * (x + 0.012 + i * 0.01), -0.05, z + L * 0.85], [s * (x + 0.002 + i * 0.008), -0.075, z + L]], point(0.0115, 0.25), { color: leg, ...o }, 10, 6);
      for (let j = 0; j < 5; j++) { const f = 0.3 + j * 0.15, zz = z + L * f; k.tube([[s * (x + 0.018 + i * 0.009), -0.058, zz], [s * (x + 0.008 + i * 0.008), -0.078, zz + 0.01], [s * (x + i * 0.007), -0.094, zz + 0.022]], point(0.0042), { color: [0.2, 0.08, 0.05], ...o }, 3, 4); }
      k.tube([a, [s * (x + 0.05 + i * 0.012), -0.02, z + L * 0.5], [s * (x + 0.085 + i * 0.022), -0.01, z + L * 1.05]], point(0.0042, 0.3), { color: edge, ...o, axis: Y, act: 0, swing: (t) => s * 0.13 * t }, 8, 4); // antenna-like outer branch
    }
    for (let i = 0; i < 10; i++) { const a = w(i) * 0.5, z = z0 - i * step, L = 0.115 * lerp(1, 0.6, i / 9); k.blade([[s * a, -0.012, z + 0.018], [s * a, -0.012, z - 0.022]], [[s * (a + L), -0.055, z - 0.01], [s * (a + L * 0.85), -0.05, z - 0.062]], { color: (u, v) => mix3(leg, edge, 0.5 * (Math.round(v * 6) % 2) * u), thin: 0.75, pivot: [s * a, -0.012, z], axis: X, swing: 0.5, lag: i * 0.55 }, -0.012, 5, 6); }
  });
  return k;
}

/** Canadaspis perfecta: a two-sided shield over the front half, short bristly feelers, eight pairs of two-branched legs and a spiny, limbless rear. */
function canadaspis(k: Kit): Kit {
  const shell: P3 = [0.17, 0.15, 0.065], dark: P3 = [0.06, 0.05, 0.03], pale: P3 = [0.36, 0.27, 0.15], hip: P3 = [0, 0, -0.06];
  trunk(k, 0.42, -0.04, (t) => lerp(0.045, 0.05, t), (t) => lerp(0.05, 0.05, t), () => 0, { color: mix3(shell, dark, 0.4) }, 16, 12);
  const n = (t: number) => lerp(0.052, 0.026, t) * ringed(t, 7, 0.2);
  trunk(k, -0.02, -0.47, n, (t) => n(t) * 0.95, () => 0, { color: (t) => mix3(pale, dark, 0.25 + 0.6 * Math.pow(Math.abs(Math.cos(t * 7 * Math.PI)), 7)), pivot: hip, axis: X, act: (t) => 0.7 * t, lift: (t) => 0.026 * t, side: (t) => 0.018 * t }, 48, 12);
  const wide = (u: number) => round(clamp(u, 0.03, 0.985), 0.6, 0.4);
  k.surface(k.detail < 1 ? 12 : 20, k.detail < 1 ? 14 : 22, (u, v) => { const q = (v - 0.5) * 4.1, r = wide(u); return [Math.sin(q) * 0.088 * r, 0.014 + Math.cos(q) * 0.094 * r - (1 - Math.cos(q)) * 0.028 * r, lerp(0.45, -0.05, u) - Math.abs(Math.sin(q)) * 0.012]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.35 * smooth(0.55, 1, u) + 0.3 * smooth(0.1, 0.9, Math.sin(u * 26 + Math.sin(v * 19) * 1.5) * Math.sin(v * 31 + u * 7))), dark, 0.75 * smooth(0.06, 0, Math.abs(v - 0.5)) + 0.5 * smooth(0.44, 0.5, Math.abs(v - 0.5))), thin: 0.25 }); // the dark line is the hinge
  both((s) => {
    k.tube([[s * 0.012, 0.03, 0.42], [s * 0.026, 0.044, 0.455], [s * 0.034, 0.05, 0.475]], () => 0.008, { color: pale }, 4, 6); k.ball([s * 0.037, 0.053, 0.482], [0.013, 0.012, 0.018], { color: [0.02, 0.018, 0.02] }, 8, 10);
    const root: P3 = [s * 0.02, 0.005, 0.43], sway = { pivot: root, axis: Y, swing: s * 0.14, act: -s * 0.5 };
    k.tube([root, [s * 0.045, 0.004, 0.5], [s * 0.085, -0.004, 0.555]], (t) => lerp(0.0125, 0.006, t) * (0.92 + 0.1 * Math.sin(t * 75)), { color: pale, ...sway }, 16, 6);
    for (let i = 0; i < 7; i++) { const t = 0.25 + i * 0.125, x = lerp(0.02, 0.085, t), z = lerp(0.43, 0.555, t); k.tube([[s * x, 0, z], [s * (x + 0.02), -0.012, z + 0.03], [s * (x + 0.03), -0.022, z + 0.055]], point(0.0028), { color: dark, ...sway }, 3, 4); }
    for (let i = 0; i < 8; i++) {
      const z = 0.31 - i * 0.042, o = { pivot: [s * 0.03, -0.03, z] as P3, axis: X, swing: 0.42, lag: i * 0.75 };
      k.tube([[s * 0.03, -0.03, z], [s * 0.066, -0.085, z + 0.012], [s * 0.072, -0.135, z + 0.004], [s * 0.066, -0.168, z + 0.018]], (t) => lerp(0.0085, 0.0035, t) * (0.92 + 0.1 * Math.sin(t * 44)), { color: pale, ...o }, 14, 5);
      k.blade([[s * 0.034, -0.03, z + 0.018], [s * 0.034, -0.03, z - 0.018]], [[s * 0.096, -0.115, z + 0.002], [s * 0.084, -0.115, z - 0.045]], { color: (u, v) => mix3([0.46, 0.22, 0.17], pale, 0.6 * (Math.round(v * 7) % 2) + 0.2 * u), thin: 0.9, ...o, swing: 0.5 }, 0.008, 4, 7);
    }
    for (let i = 0; i < 7; i++) { const t = (i + 0.92) / 7, z = lerp(-0.02, -0.47, t), w = n(0.93 * t) * 0.95; k.tube([[s * w * 0.9, 0.006, z + 0.012], [s * (w + 0.012), 0.008, z - 0.008], [s * (w + 0.016), 0.008, z - 0.026]], point(0.0045), { color: dark, pivot: hip, axis: X, act: 0.7 * t, lift: 0.026 * t, side: 0.018 * t }, 3, 4); }
    k.tube([[s * 0.017, 0, -0.455], [s * 0.034, 0.002, -0.5], [s * 0.038, 0.004, -0.545]], point(0.011), { color: mix3(pale, dark, 0.3), pivot: hip, axis: X, act: 0.7, lift: 0.026, side: 0.018 }, 6, 6);
    for (let i = 0; i < 3; i++) k.tube([[s * (0.026 + i * 0.005), 0, -0.475 - i * 0.018], [s * (0.042 + i * 0.004), 0.002, -0.49 - i * 0.019], [s * (0.049 + i * 0.003), 0.003, -0.508 - i * 0.019]], point(0.0035), { color: dark, pivot: hip, axis: X, act: 0.7, lift: 0.026, side: 0.018 }, 3, 4);
  });
  return k;
}

/** Cambroraster falcatus: a horseshoe-shaped head shield as wide as a plate, eyes in notches at its back, rakes round the mouth, and a short body of 11 rings. The last eight carry flaps; the first three have only small gills (Moysiuk and Caron, 2019). */
function cambroraster(k: Kit): Kit {
  const top: P3 = [0.31, 0.2, 0.11], blot: P3 = [0.09, 0.075, 0.06], edge: P3 = [0.52, 0.36, 0.18], soft: P3 = [0.42, 0.23, 0.15], horn: P3 = [0.2, 0.09, 0.05], W = 0.36, d = k.detail;
  const front = (a: number) => 0.5 - 0.44 * (1 - Math.sqrt(Math.max(0, 1 - a ** 2.2)));
  // From the middle out: a two-lobed plate, a deep notch for the eye, then a wing swept back to a point.
  const back = (a: number) => { const lobe = -0.03 - 0.035 * Math.exp(-(((a - 0.11) / 0.08) ** 2)), notch = 0.13 * Math.exp(-(((a - 0.34) / 0.085) ** 2)), wing = -0.27 * smooth(0.36, 0.8, a) + 0.33 * smooth(0.86, 1, a); return Math.min(front(a) - 0.002, lobe + notch + wing); };
  const high = (a: number, u: number) => 0.088 * Math.pow(Math.max(0, 1 - a ** 2.4), 0.6) * Math.pow(Math.sin(Math.PI * clamp(0.04 + u * 0.8)), 0.55);
  const shield = (drop: number) => k.surface(d < 1 ? 14 : 22, d < 1 ? 60 : 104, (u, v) => { const s = (v - 0.5) * 2, a = Math.abs(s); return [s * W * (1 - drop * 0.6), high(a, u) * (1 - drop * 9) - drop * 0.9, lerp(front(a), back(a), u)]; }, { color: (u, v) => {
    const a = Math.abs(v - 0.5) * 2, spots = Math.sin(a * 21 + Math.sin(u * 9) * 1.7) * Math.sin(u * 17 + a * 5), rim = Math.max(smooth(0.93, 1, a), smooth(0.93, 1, u), smooth(0.06, 0, u)); return drop ? soft : mix3(mix3(top, blot, smooth(0.15, 0.75, spots) * 0.7), edge, rim * 0.85); } });
  shield(0); shield(0.02);
  k.surface(10, 18, (u, v) => { const q = v * Math.PI * 2, r = 0.012 + u * 0.05; return [Math.sin(q) * r, -0.026 - 0.012 * Math.sin(u * Math.PI) - 0.004 * Math.cos(q * 16), 0.29 + Math.cos(q) * r]; }, { color: (u) => mix3(blot, horn, u) }); // the round mouth
  const w = (t: number) => 0.105 * lerp(1, 0.3, Math.pow(t, 1.3));
  trunk(k, 0.1, -0.44, (t) => w(t) * ringed(t, 11, 0.1), (t) => 0.46 * w(t) * ringed(t, 11, 0.12), () => 0, { color: (t, v) => mix3(mix3(top, blot, 0.7 * Math.pow(Math.abs(Math.cos(t * 11 * Math.PI)), 6)), soft, smooth(0.2, 0.45, 0.5 - Math.abs(v - 0.5))), lift: 0.008 }, 60, 14);
  both((s) => {
    k.ball([s * 0.122, 0.052, 0.045], [0.03, 0.027, 0.043], { color: mix3(top, edge, 0.5) }, 10, 12); k.ball([s * 0.122, 0.062, 0.045], [0.026, 0.024, 0.038], { color: [0.02, 0.022, 0.025] }, 12, 14); // it looks up
    for (let i = 0; i < 9; i++) { const a = 0.5 + i * 0.054, z = back(a); k.tube([[s * a * W, 0.012, z + 0.006], [s * (a * W + 0.004), 0.008, z - 0.014], [s * (a * W + 0.004), 0.004, z - 0.026]], point(0.0055), { color: horn }, 3, 4); }
    const root: P3 = [s * 0.07, -0.02, 0.35], o = { pivot: root, axis: X, swing: 0.1, act: 0.5, lag: s > 0 ? 0 : 0.5 };
    k.tube([root, [s * 0.115, -0.038, 0.36], [s * 0.125, -0.052, 0.315], [s * 0.095, -0.06, 0.255]], (t) => lerp(0.017, 0.008, t) * (0.9 + 0.12 * Math.sin(t * 50)), { color: soft, ...o }, 20, 8);
    for (let i = 0; i < 5; i++) { // five long rakes a side, curving in to make a basket
      const t = i / 4, x = lerp(0.105, 0.108, t) + 0.018 * Math.sin(t * Math.PI), z = lerp(0.368, 0.268, t), y = lerp(-0.034, -0.06, t);
      k.tube([[s * x, y, z], [s * (x + 0.004), y - 0.045, z + 0.012], [s * (x - 0.026), -0.106, z + 0.008], [s * (x - 0.066), -0.118, z - 0.014]], point(0.0078, 0.2), { color: (q) => mix3(horn, edge, q * 0.7), ...o }, 12, 5, 0.6);
      for (let j = 0; j < 6; j++) { const q = 0.3 + j * 0.11; k.tube([[s * lerp(x + 0.004, x - 0.05, q), lerp(y - 0.03, -0.118, q), z + 0.008], [s * lerp(x - 0.004, x - 0.058, q), lerp(y - 0.026, -0.108, q), z - 0.004], [s * lerp(x - 0.01, x - 0.064, q), lerp(y - 0.02, -0.1, q), z - 0.014]], point(0.0022), { color: edge, ...o }, 2, 3); }
    }
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.5) / 11, z = lerp(0.08, -0.43, t), a = w(t) * 0.86, L = 0.125 * lerp(1, 0.42, (i - 3) / 7), bare = i < 3, wide = bare ? 0.72 : 0.94, q = { pivot: [s * a, -0.01, z] as P3, axis: Z, swing: s * 0.4, lag: i * 0.55 };
      if (!bare) k.blade([[s * a, -0.012, z + 0.032], [s * a, -0.012, z - 0.03]], [[s * (a + L), -0.02, z - 0.015], [s * (a + L * 0.7), -0.02, z - 0.07]], { color: (u) => mix3(top, edge, u * 0.8), thin: 0.5, ...q }, 0.01, 6, 5);
      k.surface(3, d < 1 ? 8 : 12, (u, v) => [s * lerp(0.1, wide, v) * a, 0.46 * w(t) * Math.sqrt(1 - (lerp(0.1, wide, v) * 0.86) ** 2) + 0.007 + 0.005 * (Math.round(v * 12) % 2), z + 0.018 - u * 0.036], { color: (_, v) => mix3([0.5, 0.25, 0.17], blot, 0.7 * (Math.round(v * 12) % 2)), thin: 0.6, lift: 0.008 }); // gills across the back
    }
    for (let i = 0; i < 2; i++) k.blade([[s * 0.012, 0.004, -0.42 - i * 0.012], [s * 0.006, 0.004, -0.445 - i * 0.012]], [[s * (0.085 - i * 0.03), 0.02 + i * 0.012, -0.47 - i * 0.02], [s * (0.05 - i * 0.022), 0.02 + i * 0.012, -0.505 - i * 0.012]], { color: (u) => mix3(top, edge, u), thin: 0.5, pivot: [0, 0, -0.42], axis: X, swing: 0.08 }, 0.004, 5, 3);
  });
  return k;
}

/** Burgessomedusa phasmiformis: a tall, clear bell, squarish across, with over 90 short tentacles. Its "head" is the top of the bell, so it hangs upright when pitched up. */
export const BELL = { mouth: -0.37, wide: 0.175 };
function burgessomedusa(k: Kit): Kit {
  const clear: P3 = [0.44, 0.5, 0.52], milk: P3 = [0.62, 0.55, 0.5], organ: P3 = [0.5, 0.2, 0.13], { mouth, wide } = BELL, TENTACLES = 92;
  const r = (u: number) => wide * Math.pow(Math.sin(Math.min(1, u * 1.7) * Math.PI / 2), 0.5) * (1 - 0.1 * smooth(0.7, 1, u)), square = (q: number) => 1 + 0.055 * Math.cos(q * 4 + Math.PI), at = (u: number, q: number): P3 => [Math.cos(q) * r(u) * square(q), Math.sin(q) * r(u) * square(q), lerp(0.5, mouth, u)];
  // The wall swings in and out around a ring high on the bell: a slow, rowing beat.
  const beat = (q: number) => ({ pivot: [Math.cos(q) * wide * 0.9, Math.sin(q) * wide * 0.9, 0.2] as P3, axis: [-Math.sin(q), Math.cos(q), 0] as P3 });
  k.tube([[0, 0, 0.44], [0.004, 0, 0.25], [0, 0.004, 0.05], [0, 0, -0.06]], (t) => lerp(0.034, 0.014, t) * (1 + 0.5 * smooth(0.9, 1, t)), { color: milk, thin: 0.5 }, 16, 10); // the stomach stalk
  for (let i = 0; i < 4; i++) { const q = (i + 0.5) * Math.PI / 2, x = Math.cos(q), y = Math.sin(q); k.tube([[x * 0.095, y * 0.095, 0.36], [x * 0.135, y * 0.135, 0.22], [x * 0.14, y * 0.14, 0.08], [x * 0.125, y * 0.125, -0.02]], (t) => 0.027 * Math.pow(Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0.6), { color: organ, thin: 0.35 }, 16, 8, 0.6); }
  for (let i = 0; i < TENTACLES; i++) {
    const q = (i / TENTACLES) * Math.PI * 2, a = at(1, q), x = Math.cos(q), y = Math.sin(q), L = 0.125 * (0.88 + 0.24 * ((i * 0.618) % 1));
    k.tube([a, [a[0] + x * 0.012, a[1] + y * 0.012, mouth - L * 0.35], [a[0] + x * 0.01, a[1] + y * 0.01, mouth - L * 0.7], [a[0] - x * 0.004, a[1] - y * 0.004, mouth - L]], point(0.0052, 0.3), { color: milk, thin: 0.55, ...beat(q), swing: (t) => 0.085 + 0.12 * t, lag: 0.5 }, 7, 4);
  }
  // Last, so that what is inside is already drawn when the clear wall goes over it.
  k.surface(k.detail < 1 ? 18 : 28, k.detail < 1 ? 32 : 56, (u, v) => at(0.002 + 0.998 * u * u ** 0.4, v * Math.PI * 2), { color: (u, v) => mix3(clear, milk, 0.35 * Math.pow(Math.abs(Math.cos(v * Math.PI * 4)), 24) + 0.5 * smooth(0.94, 1, u)), thin: (u) => 1 - 0.35 * smooth(0.95, 1, u), pivot: (_, v) => beat(v * Math.PI * 2).pivot, axis: (_, v) => beat(v * Math.PI * 2).axis, swing: (u) => 0.085 * smooth(0.35, 1, u) });
  return k;
}

/** One valve of Liangshanella: a thin, nearly round sheet, cut straight along the hinge, with a low ridge along its side. `open` is how far it leans out from the middle, in radians. */
function valve(k: Kit, s: 1 | -1, open: number, top: number, o: Partial<Part> = {}): void {
  const pale: P3 = [0.5, 0.36, 0.22], dark: P3 = [0.25, 0.14, 0.09], HINGE = 0.24;
  // Cut into rows from the hinge down, so that the straight top edge stays clean.
  const place = (u: number, v: number) => { const z = Math.sin((v - 0.5) * 2.95) / Math.sin(1.475), edge = 0.43 * Math.sqrt(Math.max(0.0004, 1 - z * z)), y = lerp(Math.min(HINGE, edge), -edge, 0.5 - 0.5 * Math.cos(0.05 + u * 3.04)); return { z, y, r: Math.min(1, Math.hypot(z, y / 0.43)) }; };
  k.surface(k.detail < 1 ? 12 : 20, k.detail < 1 ? 14 : 24, (u, v) => {
    const { y, z, r } = place(u, v), down = HINGE - y, out = 0.13 * Math.pow(Math.max(0, 1 - r * r), 0.6) * smooth(0, 0.16, down) + 0.018 * Math.exp(-(((r - 0.74) / 0.07) ** 2)) * smooth(0.05, 0.2, down);
    return [s * (Math.sin(open) * down + Math.cos(open) * out), top - Math.cos(open) * down + Math.sin(open) * out, z * 0.5 * (1 - 0.1 * Math.max(0, z)) - 0.005];
  }, { color: (u, v) => { const { r } = place(u, v); return mix3(mix3(pale, dark, 0.55 * Math.exp(-(((r - 0.86) / 0.06) ** 2)) + 0.3 * smooth(0.25, 0.05, r)), dark, 0.18 * (0.5 + 0.5 * Math.sin(v * 44 + r * 9))); }, thin: 0.45, ...o });
}
/** Liangshanella burgessensis: two thin valves joined along the back like a tent, over a small body. The body and limbs are not known; these follow related bradoriids. */
function liangshanella(k: Kit): Kit {
  const soft: P3 = [0.5, 0.27, 0.18], TOP = 0.3;
  both((s) => valve(k, s, 0.5, TOP, { pivot: [0, TOP, 0], axis: Z, swing: s * 0.03 }));
  k.tube([[0, 0.12, 0.36], [0, 0.13, 0.1], [0, 0.12, -0.16], [0, 0.07, -0.38]], (t) => 0.085 * Math.pow(Math.sin(Math.PI * clamp(0.08 + t * 0.86)), 0.6), { color: soft, thin: 0.3 }, 10, 8, 0.8);
  both((s) => {
    k.tube([[s * 0.03, 0.1, 0.36], [s * 0.08, 0.08, 0.5], [s * 0.13, 0, 0.6]], point(0.016, 0.3), { color: soft, thin: 0.6, pivot: [s * 0.03, 0.1, 0.36], axis: Y, swing: s * 0.18 }, 6, 5);
    for (let i = 0; i < 7; i++) { const z = 0.27 - i * 0.09, hip: P3 = [s * 0.05, 0.08, z], L = 1 - 0.3 * Math.abs(i - 2.5) / 3.5; k.tube([hip, [s * 0.16, -0.03, z + 0.01], [s * (0.17 + 0.02 * L), -0.18 * L, z - 0.01], [s * 0.18, -0.29 * L, z + 0.02]], point(0.02, 0.25), { color: soft, thin: 0.5, pivot: hip, axis: X, swing: 0.42, lag: i * 0.95 + (s > 0 ? 0 : Math.PI) }, 7, 5); }
  });
  return k;
}

/** Elrathina cordillerae: a small, tapering trilobite with a half-round head a third of its length, 18 narrow segments (the fossils have 17 to 19) and a tiny tail. */
function elrathina(k: Kit): Kit {
  const top: P3 = [0.23, 0.17, 0.11], pale: P3 = [0.47, 0.36, 0.23], dark: P3 = [0.09, 0.07, 0.055], soft: P3 = [0.42, 0.24, 0.16], NECK = 0.17, TAIL = -0.455, RINGS = 18, d = k.detail;
  const along = (z: number) => clamp((NECK - z) / (NECK - TAIL)), rib = (z: number) => (z > NECK || z < TAIL ? 0 : Math.pow(Math.abs(Math.cos(along(z) * RINGS * Math.PI)), 5));
  const wide = (z: number) => (z > NECK ? 0.262 * Math.sqrt(Math.max(0, 1 - ((z - NECK) / 0.33) ** 2)) : z > TAIL ? lerp(0.246, 0.072, Math.pow(along(z), 1.35)) * (1 - 0.055 * rib(z)) : 0.072 * Math.sqrt(Math.max(0, 1 - ((TAIL - z) / 0.045) ** 2)));
  const lobe = (z: number) => (z > NECK ? 0.074 - 0.055 * (z - NECK) : lerp(0.068, 0.022, along(z))), swell = (z: number) => (z > NECK ? smooth(0.425, 0.375, z) : 1); // the raised middle; on the head it stops short of the rim
  const high = (z: number, x: number) => { const w = wide(z) || 1e-4, a = Math.min(1, Math.abs(x) / w), big = lerp(1, 0.42, along(z)), q = Math.abs(x) / lobe(z); return big * (0.052 * Math.pow(1 - a ** 3, 0.8) * (z > NECK ? smooth(0, 0.08, 0.5 - z) : 1) + 0.036 * swell(z) * Math.sqrt(Math.max(0, 1 - q * q))) - 0.007 * rib(z) * (1 - a * 0.4) + (z > NECK ? 0.007 * smooth(0.9, 0.97, a) : 0); };
  k.surface(d < 1 ? 84 : 150, d < 1 ? 18 : 28, (u, v) => { const z = u < 0.24 ? NECK + 0.33 * Math.cos((u / 0.24) * Math.PI / 2) : lerp(NECK, -0.5, (u - 0.24) / 0.76), s = (v - 0.5) * 2, x = (Math.sin(s * 1.5) / Math.sin(1.5)) * wide(z); return [x, high(z, x), z - 0.012 * Math.abs(s) * (z < NECK && z > TAIL ? 1 : 0)]; }, { color: (u, v) => {
    const z = u < 0.24 ? NECK + 0.33 * Math.cos((u / 0.24) * Math.PI / 2) : lerp(NECK, -0.5, (u - 0.24) / 0.76), s = Math.abs(Math.sin((v - 0.5) * 3) / Math.sin(1.5)), q = (s * wide(z)) / lobe(z), furrow = Math.exp(-(((q - 1.05) / 0.16) ** 2)) * swell(z), bars = z > NECK && q < 1 ? [0.23, 0.285, 0.335].reduce((n, b) => n + Math.exp(-(((z - b - 0.02 * q) / 0.007) ** 2)) * smooth(0.45, 0.75, q), 0) : 0;
    return mix3(mix3(top, pale, 0.7 * smooth(0.82, 1, s) + 0.25 * smooth(0.8, 0, q)), dark, clamp(0.75 * rib(z) + 0.5 * furrow + 0.6 * bars)); } });
  k.surface(d < 1 ? 20 : 30, 8, (u, v) => { const z = lerp(0.47, -0.47, u), s = (v - 0.5) * 2; return [s * wide(z) * 0.93, -0.006 - 0.01 * (1 - s * s), z]; }, { color: soft, thin: 0.2 }); // the underside
  both((s) => {
    k.ball([s * 0.128, 0.05, 0.35], [0.017, 0.016, 0.026], { color: dark }, 7, 8); // small eyes, a little forward of the middle of the head
    k.tube([[s * 0.094, 0.049, 0.366], [s * 0.112, 0.053, 0.358], [s * 0.128, 0.052, 0.352]], () => 0.005, { color: pale }, 3, 4);
    k.tube([[s * 0.03, -0.012, 0.43], [s * 0.07, 0, 0.55], [s * 0.14, 0.012, 0.68], [s * 0.23, 0, 0.78]], point(0.007, 0.25), { color: soft, thin: 0.5, pivot: [s * 0.03, -0.012, 0.43], axis: Y, swing: s * 0.12 }, 12, 5);
    for (let i = 0; i < 17; i++) { const z = 0.34 - i * 0.045, w = wide(z), hip: P3 = [s * w * 0.25, -0.012, z], L = lerp(1, 0.42, i / 16); k.tube([hip, [s * w * 0.62, 0.002, z], [s * (w * 0.9 + 0.012), -0.022 * L, z - 0.004], [s * (w + 0.026 * L), -0.078 * L - 0.004, z - 0.012]], point(0.0095 * lerp(1, 0.6, i / 16), 0.3), { color: soft, thin: 0.3, pivot: hip, axis: Y, swing: 0.28 * s, lag: i * 0.7 + (s > 0 ? 0 : Math.PI) }, 7, 5); }
  });
  return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = {
  marrella: { build: marrella, habit: { roughness: 0.3, coat: 0.9 } }, opabinia: { build: opabinia, habit: { wave: 5, roughness: 0.36, coat: 0.7 } }, waptia: { build: waptia, habit: { wave: 4, roughness: 0.28, coat: 0.9 } },
  nectocaris: { build: nectocaris, habit: { grain: 0.35, wave: 11, roughness: 0.27, coat: 0.95 } }, metaspriggina: { build: metaspriggina, habit: { grain: 0.35, wave: 7.6, roughness: 0.26, coat: 1 } }, hallucigenia: { build: hallucigenia, habit: { gait: 'walk', grain: 0.45, wave: 5, roughness: 0.5, coat: 0.35 } }, ovatiovermis: { build: ovatiovermis, habit: { grain: 0.35, wave: 1, roughness: 0.36, coat: 0.7 } }, wiwaxia: { build: wiwaxia, habit: { wave: 9, roughness: 0.34, coat: 0.8 } },
  banffia: { build: banffia, habit: { grain: 0.4, wave: 7, roughness: 0.34, coat: 0.7 } }, haplophrentis: { build: haplophrentis, habit: { roughness: 0.55, coat: 0.3 } }, sanctacaris: { build: sanctacaris, habit: { wave: 5, roughness: 0.3, coat: 0.9 } },
  canadaspis: { build: canadaspis, habit: { gait: 'walk', wave: 5, roughness: 0.4, coat: 0.6 } }, cambroraster: { build: cambroraster, habit: { wave: 5, roughness: 0.42, coat: 0.6 } }, burgessomedusa: { build: burgessomedusa, habit: { grain: 0.1, wave: 3, roughness: 0.2, coat: 0.8, clear: true } },
  liangshanella: { build: liangshanella, habit: { roughness: 0.36, coat: 0.7 } }, elrathina: { build: elrathina, habit: { gait: 'walk', roughness: 0.42, coat: 0.5 } },
};
export type Kind = keyof typeof MAKE; export const FAUNA = Object.keys(MAKE);
export const buildFauna = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const makeFlock = (id: string, count: number, detail = 1): Flock => new Flock(count, buildFauna(id, detail), MAKE[id].habit);
/** Empty shells of Liangshanella, lying open on the mud like a butterfly. */
export const makeShells = (count: number, detail = 1): Flock => { const k = new Kit(Math.min(detail, 0.9)); both((s) => valve(k, s, 1.38, 0.12)); return new Flock(count, k, { roughness: 0.5, coat: 0.4 }); };
