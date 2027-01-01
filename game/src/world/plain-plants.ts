import { clamp, lerp, rng } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';

/**
 * Plants of the open plain at Ischigualasto. In the rocks of this part of the valley only their roots are left: those of low woody plants along the channels, and of soft plants everywhere else (Colombi and Parrish 2008).
 * What stood on those roots is our guess. The shrubs borrow the forked leaves of Dicroidium, which grew higher up in the same rocks and all over the south of the world at the time. Everything is one unit high.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DARK: P3 = [0.07, 0.095, 0.035], LIT: P3 = [0.3, 0.34, 0.13], GREY: P3 = [0.34, 0.33, 0.2], STRAW: P3 = [0.46, 0.35, 0.18], BARK: P3 = [0.2, 0.135, 0.085];
/** A leaf that forks once, with small lobes along both arms. */
function forked(k: Kit, r: () => number, c: P3, a: number, up: number, long: number, dry: number): void {
  const few = k.detail < 0.6, s = Math.sin(a), q = Math.cos(a), tone = mix3(mix3(LIT, GREY, r() * 0.7), STRAW, dry), stem = (t: number): P3 => [c[0] + s * long * t * 0.9, c[1] + long * (up * t - 0.5 * t * t), c[2] + q * long * t * 0.9], m = stem(0.42);
  k.tube([c, stem(0.2), m], () => 0.007, { color: mix3(BARK, LIT, 0.3) }, 3, 3);
  for (const w of [-1, 1]) { const b = a + w * 0.48, e = Math.sin(b), f = Math.cos(b), arm = (t: number): P3 => [m[0] + e * long * 0.62 * t, m[1] + long * (up * 0.42 * t - 0.42 * t * t), m[2] + f * long * 0.62 * t], n = few ? 3 : 6;
    if (few) { const p = arm(0), z = arm(1), d = long * 0.13; k.blade([[p[0] + f * d * 0.5, p[1], p[2] - e * d * 0.5], [p[0] - f * d * 0.5, p[1], p[2] + e * d * 0.5]], [[z[0] + f * d, z[1], z[2] - e * d], [z[0] - f * d, z[1], z[2] + e * d]], { color: (u) => mix3(DARK, tone, 0.4 + 0.6 * u), thin: 0.5 }, long * 0.07, 2, 1, 0.5); continue; }
    k.tube([arm(0), arm(0.5), arm(1)], () => 0.005, { color: tone }, 3, 3);
    for (let i = 0; i < n; i++) for (const v of [-1, 1]) { const t = (i + 0.6) / n, p = arm(t), l = long * 0.2 * Math.sin(Math.PI * clamp(0.3 + 0.6 * t)), h = b + v * 1.05, x = Math.sin(h), y = Math.cos(h), d = l * 0.34; k.blade([[p[0] + y * d * 0.6, p[1], p[2] - x * d * 0.6], [p[0] - y * d * 0.6, p[1], p[2] + x * d * 0.6]], [[p[0] + x * l + y * d, p[1] - l * 0.16, p[2] + y * l - x * d], [p[0] + x * l - y * d, p[1] - l * 0.16, p[2] + y * l + x * d]], { color: (u) => mix3(DARK, tone, 0.35 + 0.65 * u), thin: 0.5 }, l * 0.1, 1, 2, 0.6); } }
}
/** A low woody shrub with many crooked stems and leathery, forked leaves. */
export function shrub(k: Kit, seed: number, dry = 0): Kit {
  const r = rng(seed * 61 + 17), few = k.detail < 0.6, stems = few ? 6 : 9; for (let i = 0; i < stems; i++) {
    const a = i * 2.399 + r() * 0.5, lean = lerp(0.1, 0.62, i / stems), H = lerp(0.86, 0.5, i / stems) * (0.88 + 0.2 * r()), bend = (r() - 0.5) * 0.9, at = (t: number): P3 => { const b = a + bend * t; return [Math.sin(b) * lean * t ** 1.2, H * (t - 0.12 * t * t) - 0.03, Math.cos(b) * lean * t ** 1.2]; };
    k.tube([at(0), at(0.35), at(0.7), at(1)], (t) => 0.021 * (1 - 0.68 * t), { color: (u, v = 0) => mix3(BARK, [0.34, 0.25, 0.16], 0.5 + 0.5 * Math.sin(u * 37 + v * 13)) }, few ? 4 : 8, few ? 4 : 6);
    const n = few ? 5 : 9; for (let j = 0; j < n; j++) { const t = lerp(0.32, 1, (j + 0.5) / n), c = at(t); if (dry && r() < dry * 0.6) continue; forked(k, r, c, a + j * 2.399, lerp(0.25, 0.95, r()), 0.32 * (0.75 + 0.4 * r()) * lerp(1.1, 0.85, t), dry > 0 ? clamp(dry * (0.6 + 0.6 * r())) : r() < 0.1 ? 0.6 : 0); }
  } return k;
}
/** A soft, low plant: a rosette of plain tongue-shaped leaves pressed close to the ground, and a few that stand up. Its kind is made up. */
export function rosette(k: Kit, seed: number): Kit {
  const r = rng(seed * 17 + 5), n = k.detail < 0.6 ? 8 : 14; for (let i = 0; i < n; i++) { const a = i * 2.399 + r() * 0.4, t = i / n, s = Math.sin(a), q = Math.cos(a), L = lerp(0.95, 0.4, t) * (0.85 + 0.3 * r()), rise = lerp(0.55, 1.15, t), hang = lerp(0.48, 0.1, t), w0 = 0.12 + 0.03 * r(), k0 = 0.75 + 0.45 * r(), low: P3 = [0.09 * k0, 0.14 * k0, 0.035], high: P3 = [0.33 * k0, 0.42 * k0, 0.12];
    k.surface(k.detail < 0.6 ? 3 : 6, 2, (u, v) => { const w = (v * 2 - 1) * w0 * Math.sin(Math.PI * clamp(0.1 + 0.88 * u)) ** 0.8, d = L * u; return [s * d + q * w, rise * u - hang * u * u + Math.abs(w) * 0.6 - 0.02, q * d - s * w]; }, { color: (u, v) => mix3(mix3(low, high, u), high, 0.5 * (1 - Math.min(1, Math.abs(v - 0.5) * 8))), thin: 0.6 }); } return k;
}
/** A loose tuft of forked leaves that arch out from the ground, in the shape of young seed ferns. A guess as well. */
export function tuft(k: Kit, seed: number): Kit { const r = rng(seed * 53 + 9), n = k.detail < 0.6 ? 9 : 13; for (let i = 0; i < n; i++) forked(k, r, [0, -0.02, 0], i * 2.399 + r() * 0.5, lerp(0.75, 1.45, i / n) * (0.9 + 0.2 * r()), 0.8 + 0.3 * r(), r() < 0.12 ? 0.7 : 0); return k; }
/** What is left of soft plants after weeks without rain: bleached, broken stalks. */
export function stalks(k: Kit, seed: number): Kit {
  const r = rng(seed * 23 + 3), n = k.detail < 0.6 ? 9 : 16; for (let i = 0; i < n; i++) { const a = i * 2.399 + r(), H = 0.35 + 0.65 * r(), out = (0.15 + 0.55 * r()) * H, snap = r() < 0.35, p: P3 = [Math.sin(a) * 0.05, -0.03, Math.cos(a) * 0.05], m: P3 = [Math.sin(a) * out * 0.5, H * 0.62, Math.cos(a) * out * 0.5], e: P3 = snap ? [Math.sin(a) * out * 1.3, H * 0.34, Math.cos(a) * out * 1.3] : [Math.sin(a) * out, H, Math.cos(a) * out], tone = mix3([0.3, 0.21, 0.11], [0.6, 0.48, 0.27], r());
    k.tube([p, mix3(p, m, 0.55), m, e], (t) => 0.014 * (1 - 0.6 * t), { color: tone }, 5, 3); if (r() < 0.6) { const b = a + (r() - 0.5) * 2, l = 0.13 + 0.12 * r(), q = 0.02; k.blade([[m[0] + Math.cos(b) * q, m[1], m[2] - Math.sin(b) * q], [m[0] - Math.cos(b) * q, m[1], m[2] + Math.sin(b) * q]], [[m[0] + Math.sin(b) * l, m[1] - l * 0.7, m[2] + Math.cos(b) * l], [m[0] + Math.sin(b) * l + 0.01, m[1] - l * 0.72, m[2] + Math.cos(b) * l]], { color: tone }, 0.03, 2, 1, 0); } } return k;
}
/** Thin mats that creep over wet ground, like the liverworts of today: a ring of overlapping round lobes. One unit across, and hardly any height. */
export function mat(k: Kit, seed: number): Kit {
  const r = rng(seed * 31 + 7), n = k.detail < 0.6 ? 11 : 20; for (let i = 0; i < n; i++) { const a = i * 2.399, d = 0.42 * Math.sqrt((i + 0.4) / n), x = Math.sin(a) * d, z = Math.cos(a) * d, R = 0.13 + 0.09 * r(), k0 = 0.75 + 0.4 * r(), p = r() * 6; k.surface(2, k.detail < 0.6 ? 10 : 15, (u, v) => { const b = v * TAU, q = R * u * (1 + 0.22 * Math.sin(b * 3 + p)); return [x + Math.sin(b) * q, 0.03 + 0.035 * u * u + 0.02 * Math.sin(b * 2 + p) * u + 0.004 * i / n, z + Math.cos(b) * q]; }, { color: (u) => mix3([0.045 * k0, 0.075 * k0, 0.022], [0.12 * k0, 0.19 * k0, 0.05], u), thin: 0.3 }); } return k;
}
/** Upright stems with joints and rings of short, narrow leaves, like those of horsetails. A guess: in this part of the rocks no such plant has been found, only the soft roots of some. */
export function jointed(k: Kit, seed: number): Kit {
  const r = rng(seed * 41 + 11), few = k.detail < 0.6, n = few ? 9 : 15; for (let i = 0; i < n; i++) {
    const a = i * 2.399 + r(), d = 0.3 * Math.sqrt((i + 0.3) / n), H = (0.55 + 0.45 * r()) * (1 - 0.3 * d), lean = 0.05 + 0.2 * r(), x = Math.sin(a) * d, z = Math.cos(a) * d, at = (t: number): P3 => [x + Math.sin(a) * lean * t * t, H * t - 0.03, z + Math.cos(a) * lean * t * t], joints = few ? 5 : 8, k0 = 0.8 + 0.4 * r();
    k.tube([at(0), at(0.34), at(0.67), at(1)], (t) => 0.0125 * (1 - 0.6 * t), { color: (u) => mix3([0.2 * k0, 0.26 * k0, 0.08], [0.1, 0.1, 0.045], Math.abs(((u * joints) % 1) - 0.5) > 0.4 ? 1 : 0) }, few ? 6 : 16, few ? 3 : 6);
    for (let j = 1; j < joints; j++) { const t = j / joints, c = at(t), l = 0.085 * Math.sin(Math.PI * clamp(0.2 + 0.75 * t)), m = few ? 4 : 7; for (let q = 0; q < m; q++) { const b = (q / m) * TAU + j, e = Math.sin(b), f = Math.cos(b), w = few ? 0.012 : 0.008; k.blade([[c[0] + f * w, c[1], c[2] - e * w], [c[0] - f * w, c[1], c[2] + e * w]], [[c[0] + e * l + f * w * 0.3, c[1] + l * 0.75, c[2] + f * l - e * w * 0.3], [c[0] + e * l - f * w * 0.3, c[1] + l * 0.75, c[2] + f * l + e * w * 0.3]], { color: (u) => mix3([0.12 * k0, 0.18 * k0, 0.05], [0.34 * k0, 0.42 * k0, 0.14], u), thin: 0.5 }, 0.01, 1, 1, 0.3); } }
  } return k;
}
