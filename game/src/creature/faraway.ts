import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/** Famous animals of the Ordovician that never lived in Ohio, for the cards in the database only. One unit long, head towards +z. Colours are guesses. */
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2;
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cut = (k: Kit, n: number) => Math.max(6, Math.round(n * k.detail)), bump = (t: number, a: number, b: number, p = 0.6) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(a + t * (b - a)))), p), point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
const EYE: P3 = [0.03, 0.025, 0.03];
/** Straight lines between points given as [share of the way back, value]. */
const line = (...at: [number, number][]) => (t: number) => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], t)); return at[at.length - 1][1]; };
function spindle(k: Kit, from: number, to: number, tall: (t: number) => number, wide: (t: number) => number, mid: (t: number) => number, o: Part, nu = 60, nv = 28): void { k.surface(cut(k, nu), cut(k, nv), (u, v) => { const a = v * TAU; return [Math.sin(a) * wide(u), mid(u) + Math.cos(a) * tall(u), lerp(from, to, u)]; }, o); }

/** Pentecopterus: a long head shield, a body with a narrow waist, a sword for a tail, two pairs of spiny grasping limbs and a pair of paddles. */
function pentecopterus(k: Kit): Kit {
  const top: P3 = [0.3, 0.19, 0.1], dark: P3 = [0.08, 0.05, 0.035], pale: P3 = [0.62, 0.42, 0.22], rings = 12, H = 0.24, T = -0.3;
  const wide = (z: number) => (z > H ? 0.105 * Math.pow(Math.max(0, 1 - ((z - H) / (0.5 - H)) ** 3.2), 0.5) : z > T ? line([0, 0.103], [0.28, 0.125], [0.55, 0.098], [0.64, 0.062], [1, 0.034])((H - z) / (H - T)) : 0.036 * bump((T - z) / (0.5 + T), 0.3, 1, 0.8));
  k.surface(cut(k, 130), cut(k, 40), (u, v) => {
    const z = 0.5 - u, w = Math.max(1e-4, wide(z)), a = v * TAU, x = Math.sin(a), up = Math.cos(a), q = ((H - z) / (H - T)) * rings, f = q - Math.floor(q), step = z < H && z > T ? 0.007 * f : 0, arch = (z > H ? 0.05 : z > T ? 0.046 : 0.018) * Math.pow(w / 0.12, 0.6); return [x * w * (1 + (step / 0.007) * 0.05), (up > 0 ? up * (arch + step) : up * arch * 0.6), z];
  }, { color: (u, v) => { const z = 0.5 - u, up = Math.cos(v * TAU), q = ((H - z) / (H - T)) * rings, f = q - Math.floor(q), edge = z < H && z > T ? smooth(0.8, 0.97, f) : 0, scale = Math.max(0, Math.sin(z * 260) * Math.sin(v * 90)); return mix3(mix3(pale, mix3(top, pale, scale * 0.4), smooth(-0.3, 0.2, up)), dark, edge * 0.8 + 0.25 * smooth(0.6, 1, Math.abs(Math.sin(v * TAU)))); } });
  both((s) => {
    k.ball([s * 0.07, 0.036, 0.385], [0.02, 0.017, 0.034], { color: (u, v) => mix3(EYE, [0.3, 0.16, 0.06], 0.5 * Math.abs(Math.sin(u * 40) * Math.sin(v * 40))) }, 10, 14);
    // Two pairs reach forwards, each with long spines in pairs. The second is the longest.
    for (const [n, long] of [[0, 0.23], [1, 0.4]] as [number, number][]) { const root: P3 = [s * (0.03 + n * 0.02), -0.02, 0.4 - n * 0.05], at = (t: number): P3 => [root[0] + s * (0.05 + n * 0.06) * Math.sin(t * 2.4), -0.02 + 0.03 * Math.sin(t * 3) - 0.05 * t, root[2] + long * t], hold = { pivot: root, axis: X, swing: 0.05, lag: n };
      k.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => lerp(0.017, 0.006, t) * (1 - 0.2 * Math.pow(Math.abs(Math.cos(t * Math.PI * 7)), 9)), { color: (t) => mix3(top, dark, 0.8 * Math.pow(Math.abs(Math.cos(t * Math.PI * 7)), 9)), ...hold }, 34, 9);
      for (let i = 1; i < 7; i++) both((q) => { const a = at(i / 7 + 0.02), L = (0.045 + 0.05 * n) * Math.sin(0.5 + i * 0.36); k.tube([a, [a[0] + q * L * 0.45, a[1] - L * 0.5, a[2] + L * 0.25], [a[0] + q * L * 0.55, a[1] - L * 0.95, a[2] + L * 0.6]], point(0.0055, 0.1), { color: dark, ...hold }, 5, 5); }); }
    for (let i = 0; i < 2; i++) { const hip: P3 = [s * 0.075, -0.015, 0.315 - i * 0.045]; k.tube([hip, [s * (0.17 + i * 0.01), 0.025, hip[2] + 0.02 - i * 0.05], [s * (0.25 + i * 0.01), -0.035, hip[2] + 0.03 - i * 0.09], [s * (0.285 + i * 0.015), -0.085, hip[2] + 0.03 - i * 0.11]], point(0.0135, 0.3), { color: (t) => mix3(top, pale, t * 0.6), pivot: hip, axis: Y, swing: s * 0.14, lag: i * 2.4 }, 14, 8); }
    const hip: P3 = [s * 0.085, -0.012, 0.225], row = { pivot: hip, axis: Y, swing: s * 0.3 }; k.tube([hip, [s * 0.16, 0.012, 0.19], [s * 0.225, 0.0, 0.12]], point(0.017, 0.8), { color: top, ...row }, 10, 8);
    k.surface(cut(k, 14), cut(k, 18), (u, v) => { const a = v * TAU, w = 0.034 * bump(u, 0.12, 0.93, 0.5), c: P3 = [s * (0.21 + 0.1 * u), -0.002 - 0.012 * u, 0.135 - 0.125 * u]; return [c[0] + s * Math.sin(a) * w * 0.78, c[1] + Math.cos(a) * 0.006, c[2] + Math.sin(a) * w * 0.62]; }, { color: (u) => mix3(top, pale, 0.4 + 0.4 * Math.sin(u * 26)), ...row });
  });
  return k;
}

/** Aegirocassis: a filter feeder with a long head shield, eleven body segments with an upper and a lower pair of flaps each, and combs in front. */
export function aegirocassis(k: Kit, combs = true): Kit {
  const top: P3 = [0.13, 0.2, 0.24], side: P3 = [0.38, 0.42, 0.4], under: P3 = [0.7, 0.66, 0.55], comb: P3 = [0.72, 0.38, 0.18], tall = line([0, 0.012], [0.12, 0.062], [0.4, 0.072], [0.7, 0.05], [1, 0.008]), wide = line([0, 0.012], [0.12, 0.066], [0.4, 0.085], [0.7, 0.058], [1, 0.008]);
  spindle(k, 0.42, -0.5, tall, wide, () => 0, { color: (u, v) => { const up = Math.cos(v * TAU), ring = Math.pow(Math.abs(Math.cos((u - 0.36) * Math.PI * 17)), 10) * smooth(0.34, 0.42, u); return mix3(mix3(mix3(under, side, smooth(-0.8, 0.1, up)), top, smooth(0.1, 0.8, up)), [0.05, 0.06, 0.06], 0.5 * ring); }, lift: (u) => 0.02 * u * u }, 70, 26);
  // The head shield: one long piece above and one on each side.
  k.surface(cut(k, 34), cut(k, 26), (u, v) => { const z = lerp(0.5, 0.1, u), w = 0.078 * bump(u, 0.02, 0.86, 0.55), q = (v - 0.5) * 2; return [q * w, 0.052 + 0.04 * (1 - q * q) * bump(u, 0.06, 0.9, 0.5) - 0.028 * q * q, z]; }, { color: (u, v) => mix3(mix3(top, [0.3, 0.4, 0.42], 0.5 * Math.abs(Math.sin(u * 60 + Math.cos(v * 20) * 2))), [0.05, 0.05, 0.05], smooth(0.4, 0.5, Math.abs(v - 0.5))), thin: 0.05 });
  both((s) => {
    k.surface(cut(k, 26), cut(k, 14), (u, v) => { const z = lerp(0.49, 0.13, u), h = 0.07 * bump(u, 0.03, 0.92, 0.6); return [s * (0.062 + 0.032 * Math.sin(v * Math.PI) * bump(u, 0.1, 0.9)), 0.045 - v * h * 1.45, z]; }, { color: (u) => mix3(side, top, 0.5 + 0.4 * Math.sin(u * 40)), thin: 0.05 });
    k.guess(() => k.ball([s * 0.088, 0.03, 0.17], [0.017, 0.017, 0.019], { color: EYE }, 9, 12)); // no fossil shows its eyes
    // Each limb in front carries five plates with rows of fine bristles, like a comb of combs.
    if (combs) for (let i = 0; i < 5; i++) { const root: P3 = [s * (0.022 + i * 0.007), -0.045, 0.44 - i * 0.03]; k.surface(cut(k, 9), cut(k, 30), (u, v) => { const q = v - 0.5; return [root[0] + s * (0.012 * Math.sin(u * 3) + 0.03 * q), root[1] - 0.085 * u * (1 - 0.5 * q * q), root[2] + 0.035 * u + q * 0.034 * (1 + 0.6 * u)]; }, { color: (u, v) => mix3(comb, [0.98, 0.8, 0.5], u * (0.4 + 0.6 * Math.abs(Math.sin(v * 75)))), thin: (u) => 0.3 + 0.7 * u, pivot: root, axis: X, swing: 0.22, lag: i * 0.35 }); }
    for (let i = 0; i < 11; i++) { const t = i / 10, z = 0.1 - i * 0.053, w = wide((0.42 - z) / 0.92) * 0.85, L = lerp(0.185, 0.05, t ** 1.4), gills = i < 10;
      for (const low of [0, 1]) { const y = low ? -0.03 * (1 - t * 0.6) : 0.024 * (1 - t * 0.6), long = L * (low ? 1 : 0.62), hip: P3 = [s * w, y, z]; k.surface(cut(k, 11), cut(k, 8), (u, v) => { const c = lerp(0.046, 0.022, u) * (1 - 0.6 * smooth(0.7, 1, u)); return [s * (w + u * long), y + (low ? -0.03 : 0.022) * u * u - 0.007 * Math.sin(v * Math.PI), z + (0.5 - v) * 2 * c - u * long * 0.5]; }, { color: (u, v) => mix3(mix3(side, low ? under : top, u * 0.7), [0.07, 0.08, 0.08], 0.55 * Math.pow(Math.abs(Math.cos(u * 26)), 7) * smooth(0.5, 0, v)), thin: (u) => 0.2 + 0.45 * u, pivot: hip, axis: Z, swing: s * (low ? 0.36 : 0.24), lag: i * 0.55 + (low ? 0 : 0.7) }); }
      if (gills) k.surface(3, cut(k, 26), (u, v) => [s * lerp(0.012, w * 0.95, v), tall((0.42 - z) / 0.92) * Math.sqrt(1 - (v * 0.8) ** 2) + 0.004 + 0.008 * u, z + 0.017 - 0.036 * u], { color: (_, v) => mix3([0.5, 0.17, 0.13], [0.24, 0.08, 0.08], 0.5 + 0.5 * Math.cos(v * 90)), thin: 0.4 }); }
  });
  return k;
}

const bony = (u: number, v: number, n: number, m: number): number => { const a = u * n, row = Math.floor(a), b = v * m + (row % 2) * 0.5; return clamp(Math.min(Math.abs(Math.sin(a * Math.PI)), Math.abs(Math.sin(b * Math.PI))) * 2.4); };

/** Astraspis: a jawless fish in armour of many small plates, with large eyes on its sides and eight gill openings in a row. */
function astraspis(k: Kit): Kit {
  const bone: P3 = [0.56, 0.42, 0.25], seam: P3 = [0.17, 0.11, 0.07], back: P3 = [0.2, 0.22, 0.18], belly: P3 = [0.82, 0.74, 0.58], H = 0.4, tall = line([0, 0.02], [0.1, 0.075], [0.32, 0.105], [0.6, 0.07], [0.88, 0.028], [1, 0.012]), wide = line([0, 0.025], [0.1, 0.09], [0.32, 0.112], [0.6, 0.058], [0.88, 0.014], [1, 0.004]), sway = (u: number) => 0.09 * smooth(0.35, 1, u) ** 1.5;
  spindle(k, 0.5, -0.4, (t) => tall(t), wide, () => 0, { color: (u, v) => { const up = Math.cos(v * TAU), p = u < H ? bony(u / H, v, 15, 34) : bony((u - H) / (1 - H), v, 32, 28); return mix3(seam, mix3(mix3(belly, bone, smooth(-0.8, 0, up)), back, 0.75 * smooth(0.15, 0.95, up)), 0.25 + 0.75 * p); }, side: sway }, 110, 56);
  // Ridges run along the back of the shield.
  for (const x of [-0.6, 0, 0.6]) k.tube([0.1, 0.18, 0.26, 0.34, 0.4].map((t): P3 => [Math.sin(x) * wide(t) * 0.99, Math.cos(x) * tall(t) * 0.99, lerp(0.5, -0.4, t)]), (t) => 0.007 * bump(t, 0.05, 0.95), { color: (t) => mix3(bone, [0.85, 0.72, 0.48], 0.5 + 0.5 * Math.sin(t * 60)), side: 0.004 }, 22, 6);
  both((s) => {
    k.ball([s * 0.082, 0.022, 0.41], [0.017, 0.027, 0.027], { color: (_, v) => mix3(EYE, [0.35, 0.3, 0.2], 0.25 + 0.25 * Math.cos(v * TAU)) }, 10, 16);
    for (let i = 0; i < 8; i++) { const z = 0.335 - i * 0.026, t = (0.5 - z) / 0.9; k.ball([s * wide(t) * 0.985, 0.004 - i * 0.0015, z], [0.0045, 0.0085, 0.0085], { color: [0.05, 0.02, 0.02], side: 0.003 }, 6, 10); }
  });
  k.surface(cut(k, 18), 9, (u, v) => { const q = (v - 0.5) * 2, h = lerp(0.014, 0.085, smooth(0, 0.85, u)) * (1 - 0.35 * smooth(0.8, 1, u)); return [0, q * h, lerp(-0.36, -0.5, u) - 0.02 * Math.abs(q) * u]; }, { color: (u, v) => mix3(back, bone, 0.5 + 0.5 * Math.cos(v * 70)), thin: 0.6, side: (u) => 0.08 + 0.05 * u });
  k.surface(6, cut(k, 22), (u, v) => { const a = v * TAU, r = 1 - 0.8 * u; return [Math.sin(a) * 0.026 * r, -0.026 + Math.cos(a) * 0.009 * r, 0.489 - 0.01 * u]; }, { color: [0.07, 0.03, 0.03] }); return k;
}

/** Sacabambaspis: a flat shield above, a deep one below, both eyes at the very front, and a tail with a long lobe behind it. */
function sacabambaspis(k: Kit): Kit {
  const bone: P3 = [0.6, 0.5, 0.34], seam: P3 = [0.2, 0.14, 0.09], back: P3 = [0.26, 0.27, 0.22], belly: P3 = [0.86, 0.79, 0.64], sway = (u: number) => 0.11 * smooth(0.35, 1, u) ** 1.5, H = 0.36;
  const wide = line([0, 0.052], [0.05, 0.085], [0.22, 0.125], [0.38, 0.11], [0.7, 0.05], [1, 0.006]), up = line([0, 0.045], [0.06, 0.06], [0.25, 0.066], [0.4, 0.068], [0.7, 0.05], [1, 0.01]), low = line([0, 0.045], [0.08, 0.09], [0.24, 0.125], [0.4, 0.1], [0.7, 0.05], [1, 0.012]);
  // Long, narrow scales lie in rows along the flanks behind the shields.
  k.surface(cut(k, 110), cut(k, 60), (u, v) => { const a = v * TAU, c = Math.cos(a), end = u < 0.02 ? Math.sqrt(u / 0.02) : 1; return [Math.sin(a) * wide(u) * end, (c > 0 ? c * up(u) : c * low(u)) * end, lerp(0.5, -0.34, u)]; }, { color: (u, v) => { const c = Math.cos(v * TAU), leaf = Math.max(0, Math.sin(u * 190) * Math.sin(v * 95)), base = mix3(mix3(belly, bone, smooth(-0.7, 0.1, c)), back, 0.7 * smooth(0.2, 0.95, c)); if (u < H) return mix3(mix3(base, [0.92, 0.85, 0.66], leaf * 0.35), seam, 0.85 * Math.exp(-(((c - 0.12) / 0.045) ** 2)) + 0.6 * smooth(H - 0.012, H, u)); const q = (u - H) * 42 + Math.abs(c) * 2.5; return mix3(base, seam, 0.65 * smooth(0.72, 0.98, q - Math.floor(q)) + 0.4 * Math.exp(-(((c - 0.05) / 0.05) ** 2))); }, side: sway });
  both((s) => {
    k.ball([s * 0.034, 0.02, 0.499], [0.021, 0.021, 0.011], { color: EYE }, 12, 16);
    k.surface(4, cut(k, 26), (u, v) => { const a = v * TAU, r = lerp(0.02, 0.027, u); return [s * 0.034 + Math.sin(a) * r, 0.02 + Math.cos(a) * r, 0.503 - 0.006 * u + 0.004 * Math.sin(u * 3)]; }, { color: (_, v) => mix3([0.9, 0.83, 0.64], seam, 0.6 * Math.pow(Math.abs(Math.cos(v * TAU * 2)), 14)) }); // the bony ring round the eye
    for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.024; k.ball([s * wide(t) * 0.99, 0.014, lerp(0.5, -0.34, t)], [0.0035, 0.007, 0.008], { color: seam, side: 0.002 }, 5, 8); }
  });
  // A mouth that cannot bite: a soft opening edged with rows of small plates.
  k.surface(7, cut(k, 40), (u, v) => { const a = v * TAU, r = 1 - 0.75 * u; return [Math.sin(a) * 0.052 * r, -0.038 + Math.cos(a) * 0.019 * r, 0.503 - 0.02 * u]; }, { color: (u, v) => mix3([0.06, 0.02, 0.02], [0.78, 0.66, 0.46], (1 - u) * (0.35 + 0.65 * Math.abs(Math.sin(v * 60)))) });
  const fin = (z0: number, z1: number, h: number, dir: number, y: (z: number) => number) => k.surface(cut(k, 18), 6, (u, v) => [0, y(lerp(z0, z1, u)) + dir * v * h * bump(u, 0.04, 0.8, 0.7), lerp(z0, z1, u) - v * 0.02], { color: (u, v) => mix3(bone, belly, 0.5 + 0.5 * Math.cos(u * 60) * (1 - v * 0.3)), thin: 0.75, side: (u) => 0.08 + 0.06 * u }), mid = (z: number) => -0.02 * smooth(-0.3, -0.5, z);
  fin(-0.25, -0.41, 0.07, 1, (z) => mid(z) + 0.01); fin(-0.28, -0.4, 0.042, -1, (z) => mid(z) - 0.01);
  k.tube([[0, 0, -0.32], [0, mid(-0.4), -0.4], [0, mid(-0.5), -0.5]], (t) => lerp(0.016, 0.003, t), { color: bone, side: (u) => 0.1 + 0.05 * u }, 16, 8); k.surface(8, 5, (u, v) => { const q = (v - 0.5) * 2; return [0, mid(-0.48) + q * 0.02 * bump(u, 0.1, 0.9), lerp(-0.45, -0.52, u)]; }, { color: belly, thin: 0.8, side: 0.15 });
  return k;
}

/** Promissum: an eel-shaped animal with large eyes, V-shaped blocks of muscle, and a set of bony teeth inside its mouth. */
function promissum(k: Kit): Kit {
  const back: P3 = [0.21, 0.25, 0.26], flank: P3 = [0.58, 0.55, 0.47], belly: P3 = [0.82, 0.76, 0.66], sway = (u: number) => 0.012 + 0.05 * u, tall = line([0, 0.012], [0.05, 0.026], [0.3, 0.034], [0.75, 0.024], [1, 0.004]), wide = line([0, 0.012], [0.05, 0.022], [0.3, 0.022], [0.75, 0.012], [1, 0.002]);
  spindle(k, 0.5, -0.5, tall, wide, () => 0, { color: (u, v) => { const up = Math.cos(v * TAU), line = Math.pow(Math.abs(Math.cos((u - Math.abs(up) * 0.012) * Math.PI * 58)), 12) * smooth(0.08, 0.13, u); return mix3(mix3(mix3(belly, flank, smooth(-0.9, 0, up)), back, smooth(0.2, 0.9, up)), [0.25, 0.13, 0.1], 0.5 * line); }, thin: 0.35, side: sway }, 150, 22);
  for (const d of [1, -1]) k.surface(cut(k, 40), 5, (u, v) => { const z = lerp(d > 0 ? -0.18 : -0.3, -0.52, u), t = 0.5 - z; return [0, d * (tall(Math.min(1, t)) * 0.9 + v * 0.026 * bump(u, 0.02, 0.88, 0.6)), z - v * 0.012]; }, { color: (u) => mix3(back, belly, 0.5 + 0.4 * Math.cos(u * 200)), thin: 0.9, side: (u) => sway(lerp(0.7, 1, u)) });
  both((s) => k.ball([s * 0.0175, 0.008, 0.468], [0.011, 0.0145, 0.0155], { color: (u, v) => mix3(EYE, [0.5, 0.45, 0.28], 0.5 * smooth(0.25, 0.4, Math.abs(u - 0.5)) * (0.6 + 0.4 * Math.cos(v * TAU))), side: 0.012 }, 10, 14));
  k.surface(6, cut(k, 18), (u, v) => { const a = v * TAU, r = 1 - 0.7 * u; return [Math.sin(a) * 0.0105 * r, -0.009 + Math.cos(a) * 0.0085 * r, 0.5 - 0.008 * u]; }, { color: [0.12, 0.04, 0.04], side: 0.012 });
  both((s) => { for (let i = 0; i < 5; i++) { const y = -0.003 - i * 0.003; k.tube([[s * 0.009, y, 0.496], [s * 0.004, y - 0.001, 0.504], [s * 0.001, y - 0.001, 0.501]], point(0.0013, 0.2), { color: [0.95, 0.8, 0.5], side: 0.012 }, 4, 4); } }); return k;
}

const MAKE: Record<string, { build(k: Kit): Kit; habit: Habit }> = { farPentecopterus: { build: pentecopterus, habit: { wave: 0, roughness: 0.42, coat: 0.5 } }, farAegirocassis: { build: aegirocassis, habit: { wave: 3, roughness: 0.4, coat: 0.5 } }, astraspis: { build: astraspis, habit: { wave: 5, roughness: 0.5, coat: 0.5 } }, sacabambaspis: { build: sacabambaspis, habit: { wave: 5, roughness: 0.5, coat: 0.5 } }, promissum: { build: promissum, habit: { wave: 11, roughness: 0.25, coat: 0.9 } } };
export const FARAWAY_MODELS = Object.keys(MAKE);
export const buildFaraway = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const farawayFlock = (id: string, detail = 1): Flock => new Flock(1, buildFaraway(id, detail), MAKE[id].habit);
