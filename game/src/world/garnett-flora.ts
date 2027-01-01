import * as THREE from 'three/webgpu';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';
import { strap } from './strap.ts';

/** The plants of Garnett, one unit tall. What is known of each is in data/garnett.ts. Every colour is ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DARK: P3 = [0.028, 0.062, 0.03], LIT: P3 = [0.12, 0.2, 0.085], TIP: P3 = [0.24, 0.31, 0.12], DRY: P3 = [0.33, 0.19, 0.085], WOOD: P3 = [0.17, 0.115, 0.075];

/**
 * A walchian conifer, among the first of all conifers: branches stand out flat in tiers, and every branch carries two rows of short side shoots in one plane, all
 * covered with small curved leaves. `foot` is where its lowest green branch sits: near the ground in a young one.
 */
export function walchia(k: Kit, seed: number, foot: number, dead = true): Kit {
  const r = rng(seed * 61 + 7), low = k.detail < 0.5, tiers = low ? 11 : 15, young = foot < 0.15; if (young) k.tube([[0, -0.03, 0], [0.01, 0.5, 0], [0, 1, 0]], (t) => 0.014 * (1.06 - t), { color: mix3(WOOD, DARK, 0.3) }, 8, 7);
  for (let j = 0; j < tiers; j++) {
    const u = j / (tiers - 1), y = lerp(foot, 0.985, u ** 0.92), n = u > 0.93 ? 3 : low ? 4 : 5, turn = j * 1.1 + r() * 0.5, long = (young ? 0.42 : 0.3) * (1 - u) ** 0.8 * lerp(0.72, 1, smooth(0, 0.16, u)) + 0.035;
    for (let b = 0; b < n; b++) {
      const a = turn + (b / n) * TAU + (r() - 0.5) * 0.3, L = long * (0.82 + 0.34 * r()), s = Math.sin(a), q = Math.cos(a), rise = lerp(-0.05, 0.5, u), bare = dead && u < 0.14 && !young && r() < 0.5, at = (t: number): P3 => [s * L * t, y + L * (rise * t - 0.17 * t * t + 0.1 * t ** 4), q * L * t], tone = r(), lit = mix3(LIT, TIP, tone * 0.6);
      k.tube([at(0), at(0.5), at(1)], (t) => 0.0052 * (1 - 0.72 * t) * (1 - u * 0.5), { color: (t) => mix3(WOOD, bare ? WOOD : DARK, t) }, low ? 3 : 5, low ? 3 : 5);
      const pairs = bare ? 3 : low ? 6 : 11; for (let m = 0; m < pairs; m++) for (const e of [-1, 1]) {
        const t = 0.16 + 0.84 * ((m + (e > 0 ? 0.5 : 0)) / pairs), p = at(t), l = L * 0.4 * Math.sin(Math.PI * clamp(0.22 + 0.7 * t)) * (0.85 + 0.3 * r()), d = a + e * lerp(1.15, 0.75, t), x = Math.sin(d), z = Math.cos(d), way = (f: number): P3 => [p[0] + x * l * f, p[1] - l * (0.1 * f + 0.16 * f * f), p[2] + z * l * f], w = low ? 0.034 : 0.0105, tint = bare ? DRY : mix3(DARK, lit, 0.5 + 0.5 * r());
        if (low) { strap(k, way, [z, 0, -x], w, DARK, tint, 2, 0.3); continue; } // the edge of each shoot is toothed with the tips of its leaves
        const N = 7; k.surface(N * 2, 2, (f, v) => { const c = way(f), side = v * 2 - 1, tooth = 1 - 0.5 * Math.abs(((f * N) % 1) - 0.35); return [c[0] + z * side * w * 0.5 * tooth * (1.1 - 0.6 * f), c[1] + Math.abs(side) * w * 0.28, c[2] - x * side * w * 0.5 * tooth * (1.1 - 0.6 * f)]; }, { color: (f) => mix3(DARK, tint, 0.25 + 0.75 * f), thin: 0.3 });
      }
    }
  } return k;
}
/** The trunk of a conifer, with a radius and a height of 1: it gets thinner evenly up to its tip, and stands on a few low roots. */
export function bole(low: boolean): THREE.BufferGeometry {
  const A = low ? 14 : 32, N = low ? 8 : 20, p: number[] = [], n: number[] = [], tint: number[] = [], index: number[] = []; for (let j = 0; j <= N; j++) { const t = (j / N) ** 2.2, R = (1 - 0.95 * t) * (1 + 0.5 * Math.exp(-t * 95)); for (let i = 0; i <= A; i++) { const a = (i / A) * TAU - Math.PI, lobe = 1 + 0.2 * Math.exp(-t * 80) * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 3 + t * 9); p.push(Math.sin(a) * R * lobe, t, Math.cos(a) * R * lobe); n.push(Math.sin(a), 0, Math.cos(a)); tint.push(1, 0, 0, 1); if (i < A && j < N) { const q = j * (A + 1) + i; index.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4)); g.setIndex(index); return g;
}
/** What the conifers drop: whole side shoots gone brown, and bits of twig. One unit across, and flat on the ground. `big` is for branches as long as an animal: more and finer shoots, which lie closer to the ground. */
export function shed(k: Kit, seed: number, big = false): Kit {
  const r = rng(seed * 17 + 2), low = k.detail < 0.5; for (let i = 0; i < (low ? 3 : 5); i++) { const a = r() * TAU, L = 0.5 + 0.4 * r(), x0 = (r() - 0.5) * 0.5, z0 = (r() - 0.5) * 0.5, s = Math.sin(a), q = Math.cos(a), tone = mix3([0.12, 0.065, 0.032], DRY, r()), at = (t: number): P3 => [x0 + s * L * (t - 0.5), (big ? 0.006 : 0.02) + (big ? 0.008 : 0.025) * Math.sin(t * 3 + i), z0 + q * L * (t - 0.5)]; k.tube([at(0), at(0.5), at(1)], (t) => 0.011 * (1.1 - 0.7 * t), { color: mix3(tone, WOOD, 0.5) }, 3, 4); const m = low ? 5 : big ? 24 : 10; if (i % 3 !== 2) for (let j = 0; j < m; j++) for (const e of [-1, 1]) { const t = 0.1 + 0.88 * (j / m), p = at(t), l = 0.2 * Math.sin(Math.PI * (0.25 + 0.68 * t)), d = a + e * 1.0, x = Math.sin(d), z = Math.cos(d); strap(k, (f) => [p[0] + x * l * f, p[1] + (big ? 0.006 : 0.012) * Math.sin(f * 3) - (big ? 0.006 * f : 0), p[2] + z * l * f], [z, 0, -x], big ? 0.0115 : 0.026, mix3(tone, [0.05, 0.03, 0.018], 0.4), tone, 2, 0.2); } }
  return k;
}
/** What lies between the larger pieces: needles, scales of cones, bits of bark and a few grains of stone, all within one unit. */
export function crumb(k: Kit, seed: number): Kit {
  const r = rng(seed * 53 + 3), low = k.detail < 0.5, n = low ? 9 : 30; for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = 0.5 * r() ** 0.7, x = Math.sin(a) * d, z = Math.cos(a) * d, b = r() * TAU, s = Math.sin(b), q = Math.cos(b), sort = r(); if (sort < 0.55) { const L = 0.1 + 0.16 * r(), w = 0.014 + 0.012 * r(), tone = mix3([0.1, 0.052, 0.026], DRY, r()); strap(k, (f) => [x + s * L * (f - 0.5), 0.008 + 0.012 * Math.sin(f * 3), z + q * L * (f - 0.5)], [q, 0, -s], w, tone, mix3(tone, DRY, 0.25), 2, 0.2); }
    else if (sort < 0.82) { const w = 0.03 + 0.035 * r(), tone = mix3([0.07, 0.042, 0.026], [0.27, 0.17, 0.1], r()); k.surface(2, 2, (u, v) => [x + (s * (u - 0.5) + q * (v - 0.5) * 0.6) * w * 1.6, 0.014 + 0.016 * Math.sin(u * 3), z + (q * (u - 0.5) - s * (v - 0.5) * 0.6) * w * 1.6], { color: tone, thin: 0.1 }); }
    else { const w = 0.012 + 0.018 * r(), g = 0.1 + 0.2 * r(); k.ball([x, w * 0.35, z], [w * 1.2, w * 0.7, w], { color: [g, g * 0.85, g * 0.66] }, low ? 3 : 5, low ? 4 : 7); }
  } return k;
}
/** Pecopteris, a true fern: fronds from one crown, each with one stalk, and on both sides of it feathers of small, straight leaflets with round tips that sit close together like the teeth of a comb. */
export function comb(k: Kit, seed: number): Kit {
  const r = rng(seed * 31 + 9), low = k.detail < 0.5, n = low ? 5 : 8; for (let i = 0; i < n; i++) {
    const a = i * 2.399 + r() * 0.4, out = 0.5 + 0.34 * r(), tall = 0.72 + 0.4 * r(), s = Math.sin(a), q = Math.cos(a), old = r() < 0.12, lit = old ? DRY : mix3([0.09, 0.2, 0.06], [0.2, 0.33, 0.09], r()), at = (t: number): P3 => [s * out * t ** 1.3, tall * (1.5 * t - 0.72 * t * t) - 0.03, q * out * t ** 1.3]; k.tube([at(0), at(0.35), at(0.7), at(1)], (t) => 0.012 * (1 - 0.82 * t), { color: old ? DRY : mix3(WOOD, DARK, 0.5) }, low ? 4 : 7, 4);
    const pairs = low ? 7 : 12; for (let j = 0; j < pairs; j++) for (const e of [-1, 1]) {
      const t = 0.2 + 0.79 * ((j + 0.5) / pairs), p = at(t), L = 0.27 * Math.sin(Math.PI * clamp(0.3 + 0.66 * t)) * (0.9 + 0.2 * r()), d = a + e * lerp(1.42, 1.0, t), x = Math.sin(d), z = Math.cos(d), way = (f: number): P3 => [p[0] + x * L * f, p[1] - L * (0.05 * f + 0.22 * f * f), p[2] + z * L * f]; if (low) { strap(k, way, [z, 0, -x], 0.052, DARK, lit, 2, 0.3); continue; }
      const N = 7; for (let m = 0; m < N; m++) for (const g of [-1, 1]) { const f = (m + 0.5) / N, c = way(f), w = 0.034 * (1.1 - 0.72 * f * f), h = (L / N) * 0.45, tone = mix3(DARK, lit, 0.45 + 0.5 * f + 0.15 * r()); k.surface(2, 2, (u, v) => { const side = (v - 0.5) * 2 * h * (u > 0.6 ? 0.55 : 1); return [c[0] + z * g * w * u + x * side, c[1] - w * 0.3 * u * u, c[2] - x * g * w * u + z * side]; }, { color: (u) => mix3(tone, lit, u * 0.5), thin: 0.5 }); }
    }
  } return k;
}
/** Taeniopteris: whole leaves like long tongues with a strong middle rib, here as a low tuft. What kind of plant bore them is not known for certain. */
export function tongues(k: Kit, seed: number): Kit {
  const r = rng(seed * 23 + 5), low = k.detail < 0.5, n = low ? 6 : 11; for (let i = 0; i < n; i++) { const a = i * 2.399 + r(), out = 0.28 + 0.5 * r(), tall = 0.6 + 0.4 * r(), s = Math.sin(a), q = Math.cos(a), old = r() < 0.14, tint = old ? DRY : mix3([0.13, 0.22, 0.06], [0.28, 0.36, 0.12], r()), at = (t: number): P3 => [s * out * t ** 1.25, tall * (1.28 * t - 0.42 * t * t) - 0.03, q * out * t ** 1.25]; k.surface(low ? 5 : 9, low ? 2 : 4, (t, v) => { const c = at(t), e = (v - 0.5) * 2, w = 0.062 * Math.sin(Math.PI * clamp(0.04 + 0.95 * t) ** 0.8) ** 0.7 * e; return [c[0] + q * w, c[1] + Math.abs(w) * 0.35 + 0.006 * Math.sin(t * 24) * e, c[2] - s * w]; }, { color: (t, v) => mix3(mix3(DARK, tint, 0.35 + 0.65 * t), [0.42, 0.44, 0.2], smooth(0.12, 0, Math.abs(v - 0.5)) * 0.7), thin: 0.6 }); } return k;
}
/** The prints of one side of a walking animal with five long toes: the hand ahead, and the longer foot behind it. They point to +z, and the other side is turned over. */
export function track(k: Kit): Kit {
  const ink: P3 = [1, 1, 1]; for (const [z, long, lean] of [[0.1, 0.055, 0.12], [-0.07, 0.075, 0.3]] as const) { k.surface(3, 9, (u, v) => { const a = v * TAU; return [Math.cos(a) * 0.017 * u, 0, z + Math.sin(a) * 0.02 * u]; }, { color: ink }); for (let i = 0; i < 5; i++) { const b = (i / 4 - 0.5) * 1.5 + lean, l = long * [0.55, 0.78, 1, 1.15, 0.7][i], s = Math.sin(b), q = Math.cos(b); k.surface(3, 1, (t, v) => { const d = 0.012 + l * t, w = (v - 0.5) * 0.0125 * (1.1 - 0.6 * t); return [s * d + q * w, 0, z + q * d - s * w]; }, { color: ink }); } } return k;
}
