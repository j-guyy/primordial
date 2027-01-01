import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { both, Kit, type P3 } from './kit.ts';

/**
 * Syllipsimopodi bideni, from the bay at Bear Gulch: one fossil. Known from it (Whalen and Landman 2022, doi.org/10.1038/s41467-022-28333-5): a torpedo-shaped body of about 12 cm, ten arms with small round
 * suckers in two rows, two of the arms about twice as long as the rest, and a faint outline of a pair of short, rounded fins at the rear. Klug and others (2023, doi.org/10.1038/s41467-023-42842-x) take it for a badly kept
 * Gordoniconus, a relative with a chambered shell, and the two long arms for folds in the mud; Whalen and Landman disagree. Its eyes, its skin and its colours are our guess, after squid of today.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], times = (c: P3, k: number): P3 => [c[0] * k, c[1] * k, c[2] * k], many = (k: Kit, n: number, low: number) => Math.max(low, Math.round(n * Math.max(0.5, k.detail)));
const line = (...at: [number, number][]) => (t: number): number => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], t)); return at.at(-1)![1]; };
const BACK: P3 = [0.5, 0.2, 0.14], SIDE: P3 = [0.78, 0.5, 0.38], BELLY: P3 = [0.94, 0.86, 0.78], DOT: P3 = [0.3, 0.08, 0.06];
/** Squid skin: pale, with small dark spots that stand close together on the back. */
const skin = (t: number, v: number): P3 => { const up = Math.cos(v * TAU), n = fbm(t * 60, v * 40, 2, 17), big = fbm(t * 7 + 3, v * 5, 2, 5); return times(mix3(mix3(mix3(BELLY, SIDE, smooth(-0.7, 0.1, up)), BACK, smooth(0, 0.9, up + 0.5 * (big - 0.5)) * 0.85), DOT, 0.75 * smooth(0.56, 0.68, n) * smooth(-0.6, 0.5, up)), 0.86 + 0.2 * big); };
export function syllipsimopodi(k: Kit): Kit {
  // The body, blunt at the rear and open in front like a collar, with the head coming out of it.
  const R = line([0, 0.066], [0.06, 0.075], [0.35, 0.082], [0.7, 0.058], [0.93, 0.024], [1, 0.008]), A = 0.15, B = -0.5; k.body(A, B, R, (t) => R(t) * 0.94, () => 0, { color: skin }, many(k, 40, 14), many(k, 26, 10), [0.9, 0.5]);
  const H = line([0, 0.03], [0.3, 0.05], [0.62, 0.046], [1, 0.05]); k.body(0.275, 0.1, H, (t) => H(t) * 0.9, () => 0, { color: (t, v) => skin(t * 0.3 + 0.4, v) }, many(k, 14, 7), many(k, 22, 10), [0.6, 0.9]);
  k.tube([[0, -0.056, 0.09], [0, -0.064, 0.15], [0, -0.062, 0.2]], (t) => lerp(0.026, 0.015, t), { color: (t) => mix3(BELLY, [0.3, 0.14, 0.12], smooth(0.9, 1, t)) }, many(k, 8, 4), many(k, 12, 6)); // the funnel that it jets with
  both((s) => { k.ball([s * 0.043, 0.008, 0.195], [0.02, 0.028, 0.029], { color: (u) => mix3([0.03, 0.03, 0.035], [0.82, 0.74, 0.5], smooth(0.3, 0.42, u) * smooth(0.62, 0.5, u)) }, 12, 16); k.ball([s * 0.058, 0.008, 0.195], [0.0085, 0.013, 0.013], { color: [0.01, 0.01, 0.012] }, 7, 10); });
  // Ten arms in five pairs. The second pair from above reaches twice as far.
  both((s) => { for (let i = 0; i < 5; i++) {
    const a = s * (0.3 + i * 0.62), far = i === 1, L = far ? 0.245 : 0.125, o: P3 = [Math.sin(a) * 0.03, Math.cos(a) * 0.027, 0.262], out = far ? 0.045 : 0.05, droop = -0.016 + 0.01 * i, way: P3[] = [0, 0.25, 0.5, 0.75, 1].map((t) => [o[0] * (1 + 0.3 * t) + Math.sin(a) * out * Math.sin(t * 2.2) , o[1] * (1 + 0.3 * t) + Math.cos(a) * out * Math.sin(t * 2.2) + droop * t * t, o[2] + L * t]);
    const r = (t: number) => (far ? 0.0108 : 0.0125) * Math.sqrt(Math.max(0.03, 1 - t ** 2.2)), side = (t: number) => 0.016 * t * t * (far ? 1.6 : 1), pivot: P3 = o, axis: P3 = [Math.cos(a), -Math.sin(a), 0];
    k.tube(way, r, { color: (t, v) => times(mix3(SIDE, BACK, 0.5 * smooth(0.3, 0.7, fbm(t * 20, v * 9 + i, 2, 23))), 0.95), side, pivot, axis, swing: 0.1, lag: i * 1.3 + (s > 0 ? 0.5 : 0) }, many(k, far ? 18 : 11, 6), many(k, 9, 5));
    if (k.detail > 1.1) for (let j = 0; j < (far ? 15 : 9); j++) for (const e of [-1, 1]) { const t = (j + 0.6) / (far ? 15.5 : 9.5), q = t * 4, n = Math.min(3, Math.floor(q)), p = way[n].map((x, c) => lerp(x, way[n + 1][c], q - n)) as P3, w = r(t); k.ball([p[0] - Math.sin(a) * w * 0.85 + Math.cos(a) * e * w * 0.42, p[1] - Math.cos(a) * w * 0.85 - Math.sin(a) * e * w * 0.42, p[2]], [w * 0.3, w * 0.3, w * 0.3], { color: BELLY, side: side(t), pivot, axis, swing: 0.1, lag: i * 1.3 + (s > 0 ? 0.5 : 0) }, 4, 6); }
  } });
  // Two short, rounded fins at the very rear. They row slowly.
  both((s) => k.surface(many(k, 18, 9), many(k, 9, 5), (u, v) => { const z = lerp(-0.315, -0.5, u), t = clamp((A - z) / (A - B)), w = 0.105 * Math.sin(Math.PI * clamp(0.03 + 0.95 * u) ** 0.85) ** 0.62; return [s * (R(t) * 0.8 + w * v), 0.008 + 0.004 * Math.sin(u * 9) * v, z - 0.018 * v]; }, { color: (u, v) => mix3(mix3(SIDE, BACK, 0.55 * smooth(0.45, 0.65, fbm(u * 14, v * 9, 2, 3))), BELLY, 0.5 * smooth(0.7, 1, v)), thin: (_, v) => 0.3 + 0.35 * v, pivot: [s * 0.03, 0.006, -0.41], axis: [0, 0, 1], swing: s * 0.42, lag: 0.8 })); return k;
}
