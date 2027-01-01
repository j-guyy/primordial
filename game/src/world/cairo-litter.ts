import * as THREE from 'three/webgpu';
import { clamp, lerp, rng } from '../core/noise.ts';
import { LITTER } from './joggins-litter.ts';

/**
 * What lay on the floor of the first forest, painted once: whole sprays of Archaeopteris with their small fan-shaped leaves, bare twigs, loose leaves and crumbs.
 * The channels are those of `joggins-litter.ts`: red is the shade, green and blue which way the surface leans, alpha how thickly it has to lie before this one is there.
 */
export function sprigs(size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size * 4), r = rng(3851), px = size / LITTER; for (let i = 0; i < size * size; i++) out.set([0, 128, 128, 0], i * 4);
  const dab = (x: number, y: number, a: number, long: number, wide: number, tone: number, rank: number, fan: number) => { const ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(long + 1); for (let Y = -R; Y <= R; Y++) for (let X = -R; X <= R; X++) { const u = (X * ca + Y * sa) / long, v = -X * sa + Y * ca; if (u < 0 || u > 1) continue; const w = Math.max(0.55, wide * (fan ? u ** 0.6 * (u > 0.8 ? Math.sqrt(Math.max(0, 1 - ((u - 0.8) / 0.2) ** 2)) : 1) : Math.sqrt(Math.max(0.05, 1 - u * 0.8)))), s = v / w; if (Math.abs(s) > 1) continue; const i = ((((Math.round(y + Y) % size) + size) % size) * size + (((Math.round(x + X) % size) + size) % size)) * 4, c = clamp((1 - Math.abs(s)) * w * 1.2 + 0.2), vein = fan ? 0.1 * Math.sin(s * 11) : 0, put = (o: number, to: number) => { out[i + o] += (to - out[i + o]) * c; }; put(0, 255 * clamp(tone * lerp(0.75, 1.05, u) + vein - (Math.abs(s) > 0.75 ? 0.14 : 0), 0.04, 1)); put(1, 128 - 105 * sa * s); put(2, 128 + 105 * ca * s); put(3, 60 + 195 * rank); } };
  const N = 300; for (let n = 0; n < N; n++) {
    const rank = n / N, kind = r(), x = r() * size, y = r() * size, a0 = r() * 6.283, tone = 0.15 + 0.8 * r(); if (kind > 0.62) { dab(x, y, a0, (1 + 1.6 * r()) * px, (0.35 + 0.5 * r()) * px, tone, rank, 1); continue; } const twig = kind < 0.2, long = (twig ? 4 + 13 * r() : 5 + 8 * r()) * px, bend = (r() - 0.5) * 0.7, pairs = twig ? 0 : 7 + Math.floor(r() * 6); let X = x, Y = y;
    for (let s = 0; s < 14; s++) { const a = a0 + (bend * s) / 14; dab(X, Y, a, long / 14 + 1, (twig ? 0.24 : 0.13) * px * (1.1 - s / 20), tone * 0.6, rank, 0); X += (Math.cos(a) * long) / 14; Y += (Math.sin(a) * long) / 14; }
    for (let p = 0; p < pairs; p++) { const t = 0.1 + (0.9 * p) / pairs, a = a0 + bend * t * 0.5, bx = x + Math.cos(a) * long * t, by = y + Math.sin(a) * long * t; for (const e of [-1, 1]) if (r() > 0.16) dab(bx, by, a0 + bend * t + e * (0.85 + 0.3 * r()), (1.5 - 0.7 * t) * px * (0.8 + 0.4 * r()), (0.42 - 0.14 * t) * px, tone * (0.8 + 0.4 * r()), rank, 1); }
  } return out;
}
const made = new Map<number, THREE.DataTexture>();
export function sprigTexture(size: number): THREE.DataTexture {
  let t = made.get(size); if (!t) { t = new THREE.DataTexture(sprigs(size), size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = size > 512 ? 8 : 4; t.needsUpdate = true; made.set(size, t); } return t;
}
