import * as THREE from 'three/webgpu';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';
import { strap } from './strap.ts';

/** The plants of the first forest, one unit tall. What is known of each is in data/cairo.ts. Every colour is ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DARK: P3 = [0.026, 0.05, 0.015], LIT: P3 = [0.12, 0.185, 0.045], TIP: P3 = [0.22, 0.28, 0.075], DRY: P3 = [0.27, 0.16, 0.07], WOOD: P3 = [0.15, 0.1, 0.065];

/** The crown of an Archaeopteris: long boughs that hold flat sprays of small leaves, like the fronds of a fern. The trunk below them is bare, which is our guess for trees that stand close. */
export function crown(k: Kit, seed: number): Kit {
  const r = rng(seed * 13 + 1), low = k.detail < 0.5, N = low ? 34 : 58; for (let i = 0; i < N; i++) {
    const u = i / N, y = lerp(0.27, 0.985, u ** 0.9), a = i * 2.399 + r() * 0.5, L = 0.27 * (1 - u * 0.82) * (0.72 + r() * 0.5) * Math.min(1, 0.55 + u * 3), s = Math.sin(a), c = Math.cos(a), rise = 0.24 + 0.4 * u, n = low ? 5 : 9, lit = mix3(LIT, TIP, r()), old = r() < 0.06, at = (t: number): P3 => [s * L * t, y + L * (rise * t - 0.5 * t * t), c * L * t];
    k.tube([at(0), at(0.5), at(1)], (t) => 0.0042 * (1 - 0.8 * t) * (1 - 0.5 * u), { color: WOOD }, 4, low ? 3 : 4);
    for (let j = 0; j < n; j++) for (const e of [-1, 1]) { const t = 0.13 + 0.87 * ((j + (e > 0 ? 0.5 : 0)) / n), p = at(t), l = L * 0.42 * Math.sin(Math.PI * clamp(0.2 + 0.72 * t)) * (0.8 + r() * 0.4), d = a + e * lerp(1.2, 0.7, t), x = Math.sin(d), z = Math.cos(d), w = L * 0.19, tint = old ? DRY : mix3(DARK, lit, 0.55 + 0.45 * r()), way = (f: number): P3 => [p[0] + x * l * f, p[1] - l * (0.08 * f + 0.22 * f * f), p[2] + z * l * f];
      strap(k, way, [z, 0, -x], w, mix3(DARK, tint, 0.35), tint, low ? 3 : 5, 0.6); }
  } return k;
}
/** Which place on its strap each corner of a crown has, along and across, so that the picture can cut small leaves out of it. */
export function places(g: THREE.BufferGeometry, k: Kit): THREE.BufferGeometry { const t = g.attributes.tint, rows = k.detail < 0.5 ? 3 : 5, n = t.count, a = new Float32Array(n * 2); for (let i = 0, j = 0; i < n; i++) if (t.getW(i) > 0.5) { const c = j++ % ((rows + 1) * 2); a[i * 2] = Math.floor(c / 2) / rows; a[i * 2 + 1] = c % 2; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; }
/** The top of an Eospermatopteris, the tree of Gilboa: a crown of branches without a single leaf, each dividing like the fingers of a hand and ending in tufts of fine, forked twigs (Stein 2007, doi.org/10.1038/nature05705). */
export function brush(k: Kit, seed: number): Kit {
  const r = rng(seed * 29 + 3), low = k.detail < 0.5, N = low ? 13 : 20; for (let i = 0; i < N; i++) {
    const a = i * 2.399 + r() * 0.4, u = i / N, up = lerp(-0.1, 1.15, u), L = lerp(0.34, 0.25, u) * (0.85 + 0.3 * r()), y = 0.965 + 0.03 * u, s = Math.sin(a), c = Math.cos(a), out = Math.cos(up), tall = Math.sin(up), old = u < 0.16, lit = old ? DRY : mix3(LIT, TIP, r()), at = (t: number): P3 => [s * (0.012 + out * L * t), y + tall * L * t - 0.3 * L * t * t * out, c * (0.012 + out * L * t)];
    k.tube([at(0), at(0.45), at(0.7)], (t) => 0.0095 * (1 - 0.45 * t), { color: (t) => mix3(WOOD, old ? DRY : DARK, t) }, low ? 3 : 6, low ? 3 : 5);
    for (let f = 0; f < (low ? 3 : 5); f++) { const g = a + (f / (low ? 2 : 4) - 0.5) * 1.25, p = at(0.62), l = L * (0.52 + 0.14 * r()), x = Math.sin(g), z = Math.cos(g), finger = (t: number): P3 => [p[0] + x * l * out * t, p[1] + l * (tall * 0.7 * t - 0.42 * t * t), p[2] + z * l * out * t]; k.tube([finger(0), finger(0.5), finger(1)], (t) => 0.0045 * (1 - 0.7 * t), { color: lit }, 3, 3);
      const m = low ? 6 : 12; for (let j = 0; j < m; j++) { const t = 0.12 + 0.88 * (j / (m - 1)), q = finger(t), b = g + j * 2.4, h = l * 0.3 * (1 - 0.35 * t), e: P3 = [Math.sin(b) * h * 0.8, h * 0.55 * Math.cos(j * 1.7), Math.cos(b) * h * 0.8], w = low ? 0.02 : 0.009; strap(k, (v) => [q[0] + e[0] * v, q[1] + e[1] * v, q[2] + e[2] * v], [Math.cos(b), 0, -Math.sin(b)], w, DARK, lit, 2, 0.6); if (!low) strap(k, (v) => [q[0] + e[0] * (0.5 + 0.4 * v) + e[2] * 0.4 * v, q[1] + e[1] * (0.5 + 0.9 * v), q[2] + e[2] * (0.5 + 0.4 * v) - e[0] * 0.4 * v], [0, 1, 0], w, DARK, lit, 2, 0.6); } }
  } return k;
}
/** An aneurophyte: a bush or a scrambler with branches all round that fork into fine green tips, without true leaves. */
export function aneurophyte(k: Kit, seed: number): Kit {
  const r = rng(seed * 37 + 11), low = k.detail < 0.5, N = low ? 6 : 8; for (let i = 0; i < N; i++) {
    const a = i * 2.399 + r(), lean = 0.12 + 0.34 * r(), H = (0.62 + 0.38 * r()) * (i ? 1 : 1.02), s = Math.sin(a), c = Math.cos(a), lit = mix3(LIT, TIP, r()), at = (t: number): P3 => [s * (0.03 + lean * t ** 1.4), H * t - 0.04, c * (0.03 + lean * t ** 1.4)]; k.tube([at(0), at(0.35), at(0.7), at(1)], (t) => 0.0066 * (1 - 0.72 * t), { color: (t) => mix3(WOOD, DARK, t) }, low ? 4 : 8, low ? 3 : 5);
    const rows = low ? 7 : 10; for (let j = 0; j < rows; j++) for (const e of [0, 1, 2, 3].slice(0, low ? 3 : 4)) { const t = 0.2 + 0.78 * (j / (rows - 1)), p = at(t), b = e * (TAU / 4) + j * 0.78 + i, l = 0.19 * (1 - 0.62 * t) * (0.8 + 0.4 * r()), x = Math.sin(b), z = Math.cos(b), way = (f: number): P3 => [p[0] + x * l * f, p[1] + l * (0.55 * f - 0.1 * f * f), p[2] + z * l * f], w = low ? 0.0075 : 0.006, tint = mix3(DARK, lit, 0.5 + 0.5 * t); strap(k, way, [z, 0, -x], w, DARK, tint, 3, 0.6);
      for (const q of [-1, 1]) for (const f of low ? [0.55] : [0.45, 0.72]) { const o = way(f), d = b + q * 0.9, h = l * 0.42; strap(k, (v) => [o[0] + Math.sin(d) * h * v, o[1] + h * 0.6 * v, o[2] + Math.cos(d) * h * v], [Math.cos(d), 0, -Math.sin(d)], w * 0.8, tint, lit, 2, 0.7); } }
  } return k;
}
/** Leaves and twigs that lie on the ground or drift on the water: sprays of Archaeopteris gone brown. One unit across and flat. */
export function sprays(k: Kit, seed: number): Kit {
  const r = rng(seed * 17 + 2), low = k.detail < 0.5; for (let i = 0; i < (low ? 3 : 4); i++) { const a = r() * TAU, L = 0.5 + 0.42 * r(), x0 = (r() - 0.5) * 0.4, z0 = (r() - 0.5) * 0.4, s = Math.sin(a), c = Math.cos(a), tone = mix3([0.12, 0.07, 0.03], DRY, r()), at = (t: number): P3 => [x0 + s * L * (t - 0.5), 0.02 + 0.02 * Math.sin(t * 3 + i), z0 + c * L * (t - 0.5)]; k.tube([at(0), at(0.5), at(1)], (t) => 0.01 * (1.1 - 0.7 * t), { color: mix3(tone, WOOD, 0.6) }, 3, 3); if (i === 2) continue;
    const m = low ? 6 : 11; for (let j = 0; j < m; j++) for (const e of [-1, 1]) { const t = 0.14 + 0.84 * (j / m), p = at(t), l = 0.15 * Math.sin(Math.PI * (0.25 + 0.68 * t)), d = a + e * 1.05, x = Math.sin(d), z = Math.cos(d), y = 0.01 * ((j * 7) % 3); strap(k, (f) => [p[0] + x * l * f, p[1] + y + 0.01 * Math.sin(f * 3), p[2] + z * l * f], [z, 0, -x], 0.055, mix3(tone, [0.05, 0.03, 0.015], 0.35), tone, 2, 0.3); } }
  return k;
}
/** A heap of drowned leaves and twigs, one unit in radius and about half as high. Clam shrimps hide in it. */
export function heap(k: Kit, seed: number): Kit {
  const r = rng(seed * 43 + 5), low = k.detail < 0.5, high = (d: number) => 0.46 * (1 - smooth(0, 1.06, d)), mud: P3 = [0.05, 0.033, 0.02]; k.surface(low ? 6 : 12, low ? 14 : 26, (u, v) => { const a = v * TAU, d = u * 1.05; return [Math.sin(a) * d, high(d) + 0.03 * Math.sin(a * 5 + u * 9) * (1 - u) * u * 3 - 0.02, Math.cos(a) * d]; }, { color: (u, v) => mix3(mud, [0.13, 0.08, 0.042], 0.5 + 0.5 * Math.sin(v * 41 + u * 27)) });
  const n = low ? 130 : 260; for (let i = 0; i < n; i++) { const d = Math.sqrt((i + 0.5) / n) * 1.04, a = i * 2.399, t0 = r() * TAU, l = 0.1 + 0.12 * r(), x = Math.sin(t0), z = Math.cos(t0), tone = mix3([0.085, 0.05, 0.026], r() < 0.2 ? [0.4, 0.27, 0.12] : DRY, r()), X = Math.sin(a) * d, Z = Math.cos(a) * d, lift = (r() - 0.35) * 0.1; strap(k, (t) => { const px = X + x * l * (t - 0.5), pz = Z + z * l * (t - 0.5); return [px, high(Math.hypot(px, pz)) + 0.012 + lift * t, pz]; }, [z, 0.2 * (r() - 0.5), -x], 0.045 + 0.04 * r(), mix3(tone, mud, 0.5), tone, 3, 0.25); }
  for (let i = 0; i < (low ? 5 : 11); i++) { const a = r() * TAU, d = 0.5 * r(), t0 = r() * TAU, l = 0.5 + 0.5 * r(), x = Math.sin(t0), z = Math.cos(t0), at = (t: number): P3 => { const px = Math.sin(a) * d + x * l * (t - 0.5), pz = Math.cos(a) * d + z * l * (t - 0.5); return [px, high(Math.hypot(px, pz)) + 0.03 + 0.1 * (t - 0.3), pz]; }; k.tube([at(0), at(0.5), at(1)], (t) => 0.019 * (1.1 - 0.6 * t), { color: mix3(WOOD, DRY, r() * 0.5) }, 4, 4); } return k;
}

/** A trunk with a radius and a height of 1. `swell` is for the tree of Gilboa: a foot like a flask under a slim stem. */
export function stem(low: boolean, swell = false): THREE.BufferGeometry {
  const A = low ? 18 : 40, N = low ? 12 : 30, p: number[] = [], n: number[] = [], tint: number[] = [], index: number[] = [];
  for (let j = 0; j <= N; j++) { const t = (j / N) ** 2.3, R = swell ? lerp(0.5, 0.3, t) + 0.52 * Math.exp(-((t / 0.14) ** 1.6)) : (1 - 0.94 * t) * (1 + 0.1 * Math.exp(-t * 60)); for (let i = 0; i <= A; i++) { const a = (i / A) * TAU - Math.PI, lobe = swell ? 1 + 0.012 * Math.sin(a * 9 + t * 7) : 1 + 0.07 * Math.exp(-t * 32) * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 3 + t * 9); p.push(Math.sin(a) * R * lobe, t, Math.cos(a) * R * lobe); n.push(Math.sin(a), swell && t < 0.25 ? 0.25 : 0, Math.cos(a)); tint.push(1, 0, 0, 1); if (i < A && j < N) { const q = j * (A + 1) + i; index.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4)); g.setIndex(index); return g;
}
