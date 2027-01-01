import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, type Curl, type Kit, type P3 } from './kit.ts';

/**
 * Pseudophillipsia, one of the last trilobites, 1 unit long with its head towards +z. Known (Mychko 2025, doi.org/10.26879/1399): a long, narrow body of nine segments; a swollen, smooth middle of the head with three small
 * lobes on each side at its back; large bean-shaped eyes; spines at the corners of the head; and a long tail shield of 20 to 27 rings. Its legs and feelers are borrowed from other trilobites, and its colours are a guess.
 */
const HEAD = 0.21, TAIL = -0.1, SEGMENTS = 9, WIDE = 0.2, TAU = Math.PI * 2;
export const PROETID_CURL: Curl = { hinge: 0.045, turn: 6.15, back: 0.13 };
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], bump = (d: number, w: number) => Math.exp(-((d / w) ** 2)), part = (t: number) => t - Math.floor(t);
const width = (z: number): number => z > HEAD ? WIDE * Math.max(0, 1 - ((z - HEAD) / (0.5 - HEAD)) ** 2.5) ** 0.5 : z > TAIL ? WIDE * lerp(0.86, 0.95, (z - TAIL) / (HEAD - TAIL)) : WIDE * 0.86 * Math.max(0, 1 - ((TAIL - z) / (0.5 + TAIL)) ** 2.3) ** 0.6;
export function pseudophillipsia(k: Kit): Kit {
  const shell: P3 = [0.3, 0.17, 0.12], dark: P3 = [0.07, 0.035, 0.035], pale: P3 = [0.86, 0.6, 0.36], limb: P3 = [0.55, 0.32, 0.2];
  const at = (z: number, x: number): { y: number; dark: number; light: number } => {
    const w = Math.max(1e-4, width(z)), ax = Math.abs(x), u = clamp(ax / w), full = (w / WIDE) ** 0.8; let y = 0.014 + 0.06 * full * Math.max(0, 1 - u ** 2.6) ** 0.7, deep = 0, light = 0;
    if (z > HEAD) {
      const t = (z - HEAD) / (0.5 - HEAD), a = lerp(0.07, 0.088, smooth(0.15, 0.6, t)) * Math.sqrt(Math.max(0.001, 1 - clamp((t - 0.55) / 0.37) ** 2.4)), q = clamp(ax / a);
      y += 0.062 * Math.max(0, 1 - q * q) ** 0.55 * smooth(0.94, 0.7, t); const g = bump(ax - a, 0.01) * smooth(0.96, 0.85, t); y -= 0.014 * g; deep += 0.75 * g;
      for (const [b, r, s] of [[0.17, 0.066, 0.024], [0.3, 0.068, 0.017], [0.4, 0.071, 0.013]]) { const l = Math.hypot(ax - r, z - HEAD - b * (0.5 - HEAD)) / s; y += 0.015 * bump(l, 0.8) * (s / 0.024); deep += 0.5 * bump(l - 1.15, 0.25); }
      const back = bump(t - 0.06, 0.03); y -= 0.014 * back; deep += 0.6 * back; const rim = bump(u - 0.9, 0.06) * smooth(0, 0.1, t); y += 0.012 * rim; light += 0.5 * rim; deep += 0.3 * bump(u - 0.78, 0.04);
    } else {
      const tail = z < TAIL, seg = tail ? 0.0165 : (HEAD - TAIL) / SEGMENTS, t = part((tail ? TAIL - z : HEAD - z) / seg), fade = tail ? smooth(-0.475, -0.4, z) : 1, a = tail ? 0.066 * Math.max(0.02, 1 - ((TAIL - z) / 0.375)) ** 0.55 : 0.07, rib = part((tail ? TAIL - z + ax * 0.55 : HEAD - z + ax * 0.12) / (tail ? 0.028 : seg));
      y += 0.05 * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)) * (tail ? smooth(-0.475, -0.36, z) * 0.75 + 0.25 : 1); const g = bump(ax - a, 0.009); y -= 0.012 * g; deep += 0.6 * g;
      const inner = ax < a, r = inner ? t : rib; y += (Math.sin(Math.PI * r) ** 0.7 * (tail ? 0.007 : 0.013) - 0.005) * fade * (inner ? 1 : smooth(1, 0.8, u)); deep += 0.65 * bump(Math.min(r, 1 - r), 0.15) * fade * (inner ? 1 : smooth(0.97, 0.85, u));
      if (tail) { const rim = bump(u - 0.93, 0.05); light += 0.55 * rim; } light += inner ? 0.25 * bump(t - 0.5, 0.16) : 0;
    }
    return { y, dark: clamp(deep), light };
  };
  const nu = Math.round(150 * k.detail), nv = Math.round((36 * k.detail) / 2) * 2, Z = (u: number) => 0.5 - 0.3 * (0.5 - 0.5 * Math.cos(Math.PI * u)) - 0.7 * u, X = (z: number, v: number) => (2 * v - 1) * width(z);
  k.surface(nu, nv, (u, v) => { const z = Z(u), x = X(z, v); return [x, at(z, x).y, z]; }, { color: (u, v) => { const z = Z(u), x = X(z, v), s = at(z, x), spots = Math.sin(z * 47 + 2 * Math.sin(x * 40)) * Math.sin(Math.abs(x) * 52 + z * 11); return mix3(mix3(shell, pale, clamp(s.y * 2.6 - 0.1 + 0.2 * spots) * 0.55 + s.light), dark, s.dark * 0.9); } });
  both((s) => {
    // The eye, a bean on the cheek, and the spine at the corner of the head.
    k.surface(8, 16, (u, v) => { const a = v * TAU, r = Math.sin(u * 1.5708), e = Math.cos(a) * r * 0.042; return [s * (0.113 + Math.sin(a) * r * 0.019 - 14 * e * e * 0.55), 0.05 + 0.046 * Math.max(0, Math.cos(u * 1.5708)) ** 0.7, 0.305 + e]; }, { color: (u, v) => mix3([0.05, 0.04, 0.05], [0.36, 0.24, 0.18], 0.5 + 0.5 * Math.sin(u * 30) * Math.sin(v * 90)) });
    k.tube([[s * 0.19, 0.016, 0.25], [s * 0.205, 0.014, 0.16], [s * 0.204, 0.012, 0.05], [s * 0.196, 0.01, -0.04]], (t) => 0.014 * (1 - 0.9 * t), { color: (t) => mix3(shell, pale, 0.3 + 0.6 * t) }, 12, 7);
    for (let i = 0; i < 20; i++) { const z = 0.34 - i * 0.037, w = width(z), L = lerp(1, 0.55, smooth(0.4, 1, i / 19)), hip: P3 = [s * 0.04, 0.035, z]; k.tube([hip, [s * w * 0.6, 0.05, z - 0.004], [s * (w * 0.95 + 0.01 * L), 0.02, z - 0.014], [s * (w + 0.035 * L), 0, z - 0.024]], (t) => 0.0085 * (1 - 0.65 * t), { color: limb, thin: 0.4, pivot: hip, axis: [0, 1, 0], swing: s * 0.3, lag: i * 0.7 }, 6, 5); }
    const root: P3 = [s * 0.025, 0.02, 0.45]; k.tube([root, [s * 0.06, 0.03, 0.56], [s * 0.13, 0.05, 0.68], [s * 0.17, 0.035, 0.8]], (t) => 0.0052 * (1 - 0.75 * t), { color: limb, thin: 0.5, pivot: root, axis: [0, 1, 0], swing: s * 0.12 }, 10, 4);
  });
  return k;
}
