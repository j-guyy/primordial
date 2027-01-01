import * as THREE from 'three/webgpu';
import { smoothstep, uniform } from 'three/tsl';
import { clamp, lerp, rng } from '../core/noise.ts';

/** Where a small animal is, and its length: the leaves round it lie flat and a little darker, so that it is never lost among them. `near` is 1 beside it and 0 two lengths off. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const settle = { at: uniform(new THREE.Vector2()), wide: uniform(10), on: uniform(0), near: (p: any): any => smoothstep((settle.wide as any).mul(2.1), (settle.wide as any).mul(0.9), p.sub(settle.at).length()).mul(settle.on) };

/** How wide the painted piece of forest floor is, in cm. */
export const LITTER = 52;
/**
 * Dead leaves as they lie on the floor of the forest, painted once: long grassy leaves of scale trees, broad straps of cordaites and crumbs of bark and frond.
 * Red is the shade of a leaf, green and blue are which way its surface leans, and alpha says how thickly leaves have to lie before this one is there (1 always, 0 bare ground).
 * They follow the leaves of fossils in shape; how thickly they lay is ours. No graphics card is needed to paint it.
 */
export function litter(size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size * 4), r = rng(905), px = size / LITTER; for (let i = 0; i < size * size; i++) out.set([0, 128, 128, 0], i * 4);
  const N = 620; for (let n = 0; n < N; n++) {
    const rank = n / N, kind = r(), strap = kind < 0.2, crumb = kind > 0.72, long = (strap ? 9 + r() * 9 : crumb ? 0.8 + r() * 2 : 9 + r() * 15) * px, half = (strap ? 0.55 + r() * 0.45 : crumb ? 0.25 + r() * 0.5 : 0.16 + r() * 0.14) * px, x0 = r() * size, y0 = r() * size, a0 = r() * 6.283, bend = (r() - 0.5) * (crumb ? 1.5 : 1.3), tone = 0.12 + 0.88 * r(), steps = Math.ceil(long * 1.4); let x = x0, y = y0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, a = a0 + bend * t, ca = Math.cos(a), sa = Math.sin(a), w = half * Math.sin(Math.PI * clamp(0.06 + 0.9 * t)) ** 0.5; x += (ca * long) / steps; y += (sa * long) / steps;
      for (let k = -Math.ceil(w * 1.5); k <= Math.ceil(w * 1.5); k++) { const v = k / 1.5 / Math.max(w, 0.5); if (Math.abs(v) > 1) continue; const X = ((Math.round(x - (sa * k) / 1.5) % size) + size) % size, Y = ((Math.round(y + (ca * k) / 1.5) % size) + size) % size, i = (Y * size + X) * 4, vein = strap ? 0.16 * Math.sin(v * 16) : 0, rim = Math.abs(v) > 0.72 ? -0.2 : 0, lean = v * 0.85 + vein, c = clamp((1 - Math.abs(v)) * Math.max(w, 0.5) * 1.3 + 0.12), put = (o: number, to: number) => { out[i + o] += (to - out[i + o]) * c; }; // softer towards the rim, which takes the steps off it
        put(0, 255 * clamp(tone * lerp(0.8, 1.05, 0.5 + 0.5 * Math.sin(t * 9 + n)) + vein * 0.5 + rim, 0.04, 1)); put(1, 128 - 110 * sa * lean); put(2, 128 + 110 * ca * lean); put(3, 60 + 195 * rank); }
    }
  } return out;
}
const made = new Map<number, THREE.DataTexture>();
export function litterTexture(size: number): THREE.DataTexture {
  let t = made.get(size); if (!t) { t = new THREE.DataTexture(litter(size), size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = size > 512 ? 8 : 4; t.needsUpdate = true; made.set(size, t); } return t;
}
