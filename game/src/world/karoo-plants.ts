import { clamp, lerp, rng } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';
import { crown } from './texas-plants.ts';

/** Plants of the last Permian valley in South Africa. Nearly all that is known of them here are leaves, stems and one trunk, so how tall they stood and how they grew is a guess. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Paracalamites: a stand of jointed, ribbed horsetail stems, with a whorl of thin leaves at every joint. With `dead` they are bare, bleached and broken. One unit high. */
export function horsetail(k: Kit, seed: number, dead = false): Kit {
  const r = rng(seed * 43 + 11), few = k.detail < 0.6, n = dead ? 7 : 8; for (let i = 0; i < n; i++) {
    const a = i * 2.399 + r(), d = 0.2 * Math.sqrt((i + 0.3) / n), H = (i ? 0.62 + 0.36 * r() : 1) * (dead ? 0.55 + 0.5 * r() : 1), lean = (r() - 0.5) * (dead ? 0.5 : 0.2), lx = Math.sin(a) * lean + Math.sin(a) * 0.06, lz = Math.cos(a) * lean + Math.cos(a) * 0.06, at = (t: number): P3 => [Math.sin(a) * d + lx * t * t * H, H * t - 0.04, Math.cos(a) * d + lz * t * t * H], joints = few ? 8 : 13, W = 0.0135 + 0.005 * r(), tone: P3 = dead ? mix3([0.24, 0.17, 0.1], [0.42, 0.32, 0.19], r()) : mix3([0.07, 0.12, 0.035], [0.15, 0.2, 0.055], r()), dark = mix3(tone, [0.03, 0.022, 0.014], 0.6);
    k.tube([at(0), at(0.34), at(0.68), at(1)], (t) => W * (1 - 0.62 * t) * (1 + 0.16 * Math.max(0, Math.cos(t * joints * TAU)) ** 8), { color: (u, v = 0) => mix3(tone, dark, clamp(0.85 * Math.max(0, Math.cos(u * joints * TAU)) ** 10 + 0.28 * Math.abs(Math.sin(v * TAU * 5)))) }, few ? 5 : 8, joints * (few ? 1 : 2));
    if (dead) { if (i % 3 === 0) { const p = at(0.98), e: P3 = [p[0] + 0.12 * Math.sin(a + 1), p[1] - 0.14, p[2] + 0.12 * Math.cos(a + 1)]; k.tube([p, mix3(p, [e[0], p[1], e[2]], 0.5), e], () => W * 0.4, { color: tone }, 4, 4); } continue; }
    for (let j = 3; j <= joints; j++) { const t = j / joints, c = at(t), m = few ? 5 : 9, L = 0.13 * Math.sin(Math.PI * clamp(0.2 + 0.72 * t)) + 0.015; for (let q = 0; q < m; q++) { const b = (q / m) * TAU + j, s = Math.sin(b), z = Math.cos(b), w = few ? 0.007 : 0.0036, leaf = mix3([0.1, 0.17, 0.04], [0.27, 0.34, 0.1], r()); k.blade([[c[0] + z * w, c[1], c[2] - s * w], [c[0] - z * w, c[1], c[2] + s * w]], [[c[0] + s * L + z * w * 0.3, c[1] + L * 0.5, c[2] + z * L - s * w * 0.3], [c[0] + s * L - z * w * 0.3, c[1] + L * 0.5, c[2] + z * L + s * w * 0.3]], { color: () => leaf, thin: 0.6 }, L * 0.16, few ? 1 : 2, 1, 0); } } } return k;
}
/** Ferns, of which only scraps have been found on this hill: a crown of fronds divided twice. With `dry` they hang brown. */
export const fern = (k: Kit, seed: number, fronds = 12, dry = 0): Kit => crown(k, seed, fronds, 0.02, { pairs: 13, wide: 0.27, lobes: 2, fat: 0.17, dry }, 0.66);
/** Trizygia: a low, creeping horsetail relative, with three pairs of wedge-shaped leaves at each joint, two pairs long and one short. */
export function trizygia(k: Kit, seed: number): Kit {
  const r = rng(seed * 29 + 3), few = k.detail < 0.6; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r(), L = 0.55 + 0.4 * r(), turn = (r() - 0.5) * 1.1, at = (t: number): P3 => { const b = a + turn * t; return [Math.sin(b) * L * t, 0.05 + 0.24 * Math.sin(t * 2.5) + 0.06 * t, Math.cos(b) * L * t]; }; k.tube([at(0), at(0.5), at(1)], () => 0.011, { color: [0.16, 0.13, 0.05] }, 4, 5);
    const n = few ? 4 : 7; for (let j = 1; j <= n; j++) { const c = at(j / n), way = a + turn * (j / n), tone = mix3([0.09, 0.18, 0.04], [0.26, 0.36, 0.09], r()); [0.35, 1.15, 2.1, -0.35, -1.15, -2.1].forEach((o) => { const b = way + o, s = Math.sin(b), q = Math.cos(b), l = (Math.abs(o) > 2 ? 0.1 : 0.19) * (1.2 - 0.45 * (j / n)), w = l * 0.34; k.surface(few ? 1 : 3, 2, (u, v) => { const e = (v * 2 - 1) * w * u ** 0.8, d = l * (u - 0.14 * u * Math.abs(v * 2 - 1)); return [c[0] + s * d + q * e, c[1] + 0.012 + l * 0.22 * u - l * 0.3 * u * u, c[2] + q * d - s * e]; }, { color: (u, v) => mix3(tone, [0.05, 0.09, 0.02], 0.35 * Math.abs(Math.sin(v * 15)) + 0.2 * (1 - u)), thin: 0.6 }); }); } } return k;
}
/** A hunk of meat with a splinter of bone in it. One unit long. */
export function meat(k: Kit): Kit {
  k.surface(14, 16, (u, v) => { const a = u * Math.PI, b = v * TAU, w = 1 + 0.22 * Math.sin(b * 3 + a * 2) + 0.12 * Math.sin(b * 7 + 1); return [Math.sin(a) * Math.cos(b) * 0.34 * w, 0.14 + Math.sin(a) * Math.sin(b) * 0.17 * w, Math.cos(a) * 0.48]; }, { color: (u, v) => { const s = Math.sin(v * 19 + u * 7) * Math.sin(u * 23), fat = s > 0.72; return fat ? [0.36, 0.22, 0.15] : mix3([0.07, 0.01, 0.008], [0.2, 0.03, 0.02], 0.5 + 0.5 * Math.sin(v * 31 + u * 4)); } });
  k.tube([[0.05, 0.14, 0.2], [0.02, 0.15, 0.42], [0.07, 0.12, 0.58]], (t) => 0.045 * (1 - 0.3 * t), { color: [0.5, 0.4, 0.29] }, 8, 8); return k;
}
