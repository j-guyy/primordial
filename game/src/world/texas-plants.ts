import { clamp, lerp, rng } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';

/**
 * The plants of the last pool. All four are known from leaves in the Lower Permian of north-central Texas: Comia from Craddock itself, Taeniopteris by a pond in the same
 * rocks. Whole plants have not been found, so how tall they stood and how the leaves sat on a stem are our guess, as are the greens. Each is one unit tall.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DARK: P3 = [0.055, 0.085, 0.028], LIT: P3 = [0.17, 0.235, 0.07], DRY: P3 = [0.42, 0.29, 0.12], BARK: P3 = [0.2, 0.135, 0.085];
/** One arching frond, with leaflets down both sides. `at` gives its line, `a` the way it faces, and `lobes` how often each leaflet is divided again. */
function frond(k: Kit, r: () => number, at: (t: number) => P3, a: number, l: number, o: { pairs: number; wide: number; lobes: number; fat: number; dry: number }): void {
  const low = k.detail < 0.6; k.tube([0, 0.33, 0.66, 1].map(at), (t) => 0.011 * (1 - 0.78 * t), { color: (t) => mix3([0.25, 0.15, 0.07], o.dry ? DRY : DARK, t) }, 7, 4);
  const n = low ? Math.ceil(o.pairs * 0.6) : o.pairs; for (let j = 0; j < n; j++) for (const s of [-1, 1]) {
    const t = 0.16 + 0.82 * ((j + (s > 0 ? 0.4 : 0)) / n), c = at(t), long = l * o.wide * Math.sin(Math.PI * (0.2 + 0.74 * t)) * (0.88 + 0.24 * r()), b = a + s * lerp(1.3, 0.75, t), tone = mix3(mix3(DARK, LIT, 0.3 + 0.7 * r()), DRY, o.dry * 0.85 + 0.1 * r()), tip = (b_: number, m: number): P3 => [c[0] + Math.sin(b_) * m, c[1] + 0.14 * m - 0.55 * m * m / l, c[2] + Math.cos(b_) * m];
    if (!o.lobes || low) { const e = tip(b, long), q = long * o.fat * (low ? 1.35 : 1), x = Math.cos(b) * q, z = -Math.sin(b) * q; k.blade([[c[0] - x * 0.55, c[1], c[2] - z * 0.55], [c[0] + x * 0.55, c[1], c[2] + z * 0.55]], [[e[0] - x, e[1] - q * 0.25, e[2] - z], [e[0] + x, e[1] - q * 0.25, e[2] + z]], { color: (u, v) => mix3(mix3(DARK, tone, 0.35 + 0.65 * u), DARK, 0.5 * (1 - Math.min(1, Math.abs(v - 0.5) * 9))), thin: 0.55 }, 0.02 * long, low ? 1 : 3, low ? 2 : 4, 0.5); continue; }
    for (let i = 0; i <= o.lobes; i++) for (const w of i === o.lobes ? [0] : [-1, 1]) { const f = (i + 0.3) / (o.lobes + 0.3), p = tip(b, long * f * 0.8), d = b + w * 0.85, m = long * 0.42 * (1 - 0.35 * f), q = m * o.fat * 1.25, x = Math.cos(d) * q, z = -Math.sin(d) * q; k.blade([[p[0] - x * 0.4, p[1], p[2] - z * 0.4], [p[0] + x * 0.4, p[1], p[2] + z * 0.4]], [[p[0] + Math.sin(d) * m - x, p[1] - 0.14 * m, p[2] + Math.cos(d) * m - z], [p[0] + Math.sin(d) * m + x, p[1] - 0.14 * m, p[2] + Math.cos(d) * m + z]], { color: (u) => mix3(DARK, tone, 0.35 + 0.65 * u), thin: 0.55 }, 0, 2, 3, 0.6); }
  }
}
/** A rosette of arching fronds that rise from the ground or from the top of a short stem. */
export function crown(k: Kit, seed: number, fronds: number, foot: number, o: Parameters<typeof frond>[5], spread = 0.52): Kit {
  const r = rng(seed * 29 + 5); if (foot > 0) k.tube([[0, -0.05, 0], [0.015, foot * 0.5, 0.01], [0, foot, 0]], (t) => 0.042 * (1 - 0.25 * t), { color: (u, v) => mix3(BARK, [0.09, 0.06, 0.04], 0.5 + 0.5 * Math.sin(v * 31 + Math.sin(u * 23) * 2)) }, 10, 9);
  for (let i = 0; i < fronds; i++) { const a = i * 2.399 + r() * 0.5, age = (i + 0.5) / fronds, tall = (1 - foot) * lerp(1, 0.45, age) * (0.88 + 0.16 * r()), out = spread * lerp(0.45, 1.1, age) * (0.85 + 0.3 * r()), at = (t: number): P3 => [Math.sin(a) * out * (0.05 + t ** 1.3), Math.max(0, foot - 0.03) + tall * Math.sin(t * lerp(1.7, 2.35, age)), Math.cos(a) * out * (0.05 + t ** 1.3)]; frond(k, r, at, a, Math.hypot(tall, out), { ...o, dry: age > 0.72 && r() < 0.55 ? 1 : o.dry }); } return k;
}
/** Comia craddockii: fronds of up to about 40 cm with strap-shaped leaflets. */ export const comia = (k: Kit, seed: number, fronds = 13): Kit => crown(k, seed, fronds, 0, { pairs: 12, wide: 0.27, lobes: 0, fat: 0.15, dry: 0 }, 0.74);
/** Auritifolia: large leaves, divided twice. Here it is a shrub on a short stem. */ export const auritifolia = (k: Kit, seed: number, fronds = 12): Kit => crown(k, seed, fronds, 0.34, { pairs: 8, wide: 0.34, lobes: 2, fat: 0.28, dry: 0 }, 0.6);
/** A tree fern like those that took over the coal swamps, a Psaronius: a stem thick with roots and a crown of large fronds. For the film that leads to the Permian. */ export const treefern = (k: Kit, seed: number): Kit => crown(k, seed, 15, 0.56, { pairs: 15, wide: 0.24, lobes: 2, fat: 0.24, dry: 0 }, 0.44);
/** Taeniopteris: undivided leaves like long tongues, each with a strong midrib. */
export function taeniopteris(k: Kit, seed: number, leaves = 13): Kit {
  const r = rng(seed * 19 + 3); for (let i = 0; i < leaves; i++) { const a = i * 2.399 + r() * 0.4, age = (i + 0.5) / leaves, tall = lerp(1, 0.4, age) * (0.9 + 0.15 * r()), out = lerp(0.12, 0.6, age), s = Math.sin(a), c = Math.cos(a), tone = mix3(mix3(DARK, LIT, 0.35 + 0.65 * r()), DRY, age > 0.8 && r() < 0.6 ? 0.85 : 0.06);
    k.surface(k.detail < 0.6 ? 6 : 14, k.detail < 0.6 ? 2 : 6, (u, v) => { const w = 0.062 * Math.sqrt(clamp(Math.sin(Math.PI * clamp(0.04 + 0.95 * u ** 0.8)))) * (v * 2 - 1), d = out * (0.04 + u ** 1.35), y = tall * Math.sin(u * lerp(1.6, 2.2, age)) - 0.03 + Math.abs(w) * 0.5; return [s * d + c * w, y, c * d - s * w]; }, { color: (u, v) => { const rib = 1 - Math.min(1, Math.abs(v - 0.5) * 11); return mix3(mix3(DARK, tone, 0.4 + 0.6 * u), LIT, 0.5 * rib); }, thin: 0.5 }); } return k;
}
/** A conifer of the Walchia kind: boughs in tiers, each a flat comb of side twigs covered in small needles, like the Norfolk pine of today. */
export function walchia(k: Kit, seed: number): Kit {
  const r = rng(seed * 43 + 9), low = k.detail < 0.6, tiers = low ? 12 : 17, bare = 0.2 + 0.06 * (seed % 3); k.tube([[0, -0.03, 0], [0.006, 0.35, 0.004], [0, 0.7, -0.004], [0, 1, 0]], (t) => 0.0145 * (1 - 0.9 * t) + 0.008 * Math.exp(-t * 30), { color: (u, v) => mix3([0.13, 0.09, 0.06], [0.3, 0.21, 0.15], 0.5 + 0.5 * Math.sin(v * 38 + Math.sin(u * 41) * 2)) }, 12, 9);
  for (let j = 0; j < tiers; j++) { const t = (j + 0.5) / tiers, y = bare + (0.985 - bare) * t ** 0.92, n = j % 2 ? 6 : 5, turn = r() * TAU; if (j < 2 && r() < 0.4) continue;
    for (let b = 0; b < n; b++) { if (j < 4 && r() < 0.22) continue; const a = turn + (b / n) * TAU + (r() - 0.5) * 0.25, l = 0.25 * (1 - t) ** 0.72 * (0.82 + 0.3 * r()) + 0.018, s = Math.sin(a), c = Math.cos(a), dead = j < 3 && r() < 0.3, droop = lerp(0.3, -0.35, t), at = (u: number, w = 0): P3 => [s * l * u + c * w, y + l * (0.12 * u - droop * u * u * 0.9 + 0.16 * u ** 3) - Math.abs(w) * 0.22, c * l * u - s * w], twigs = low ? 6 : 10;
      k.tube([at(0), at(0.5), at(1)], (u) => 0.0036 * (1 - 0.75 * u), { color: [0.17, 0.11, 0.07] }, 4, 3); const tone = dead ? DRY : mix3([0.03, 0.055, 0.022], [0.115, 0.15, 0.055], r() * (0.35 + 0.65 * t));
      for (let i = 0; i < twigs; i++) for (const w of [-1, 1]) { const u = 0.14 + 0.84 * ((i + (w > 0 ? 0.5 : 0)) / twigs), m = l * 0.42 * Math.sin(Math.PI * (0.2 + 0.7 * u)), q = l * (low ? 0.062 : 0.04), p0 = at(u - 0.035), p1 = at(u + 0.035), e0 = at(Math.min(1.15, u + 0.2 - q / l), w * m), e1 = at(Math.min(1.19, u + 0.2 + q / l), w * m); k.blade([p0, p1], [e0, e1], { color: (v) => mix3([0.02, 0.035, 0.014], tone, 0.3 + 0.7 * v), thin: 0.35 }, 0.004, low ? 1 : 2, low ? 1 : 2, low ? 0 : 0.35); } } } return k;
}
/** A dead conifer, bleached grey, with broken boughs. */
export function snag(k: Kit, seed: number): Kit {
  const r = rng(seed * 7 + 2), wood = (u: number, v: number): P3 => mix3([0.16, 0.12, 0.095], [0.46, 0.39, 0.32], 0.5 + 0.5 * Math.sin(v * 33 + Math.sin(u * 15 + seed) * 2.4)), at = (t: number): P3 => [0.05 * Math.sin(t * 2.2 + seed), t - 0.03, 0.04 * Math.cos(t * 2.8 + seed)]; k.tube([0, 0.35, 0.7, 0.97].map(at), (t) => 0.021 * (1 - 0.62 * t) + 0.012 * Math.exp(-t * 26), { color: wood }, 16, 10);
  for (let i = 0; i < 17; i++) { const t = 0.22 + 0.045 * i, a = i * 2.399 + r(), l = (0.05 + 0.17 * r()) * (1.1 - t * 0.6), c = at(t), s = Math.sin(a), q = Math.cos(a); k.tube([c, [c[0] + s * l * 0.55, c[1] + l * 0.02, c[2] + q * l * 0.55], [c[0] + s * l, c[1] - l * 0.14 + l * 0.3 * r(), c[2] + q * l]], (u) => 0.0058 * (1 - 0.72 * u), { color: wood }, 6, 5); } return k;
}
