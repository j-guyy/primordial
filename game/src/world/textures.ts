import * as THREE from 'three/webgpu';
import { clamp, fbm, smooth, worley } from '../core/noise.ts';

export interface Tex { normal: THREE.DataTexture; mask: THREE.DataTexture }

function texture(data: Uint8Array, size: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** Bakes a tiling height function into a normal map (rgb) with the height kept in alpha. */
function bake(size: number, strength: number, height: (u: number, v: number) => number): THREE.DataTexture {
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength;
    const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    out[i] = (nx / l * 0.5 + 0.5) * 255; out[i + 1] = (ny / l * 0.5 + 0.5) * 255;
    out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = clamp(at(x, y)) * 255;
  }
  return texture(out, size);
}

/** Clotted mud: soft lumps, pellets and pinprick burrows. */
export const mudTexture = (size: number) => bake(size, size / 14, (u, v) => {
  const [d1] = worley(u * 22, v * 22, 3, 22), [e1] = worley(u * 7, v * 7, 8, 7);
  const pellet = 1 - smooth(0.1, 0.42, d1), burrow = 1 - smooth(0.035, 0.09, e1);
  return clamp(0.5 * fbm(u * 6, v * 6, 6, 1, 6) + 0.22 * pellet * fbm(u * 5, v * 5, 2, 31, 5) + 0.12 * fbm(u * 64, v * 64, 2, 7, 64) + 0.2 - 0.45 * burrow);
});

/** Fine wrinkles and pits for shell cuticle. */
export const cuticleTexture = (size: number) => bake(size, size / 22, (u, v) => {
  const [d1, d2] = worley(u * 40, v * 40, 13, 40);
  return clamp(0.45 * fbm(u * 10, v * 10, 5, 21, 10) + 0.3 * smooth(0, 0.35, d2 - d1) + 0.15 * (1 - smooth(0.08, 0.3, d1)));
});

/** Sponge wall: a net of fibres around open cells. */
export const spongeTexture = (size: number) => bake(size, size / 12, (u, v) => {
  const [d1, d2] = worley(u * 14, v * 14, 23, 14);
  return clamp(1 - smooth(0.02, 0.3, d2 - d1) + 0.15 * fbm(u * 40, v * 40, 2, 4, 40));
});

/** Large soft masks. r: microbial mat, g: broad tone, b: holes in the mat, a: grain. */
export function maskTexture(size: number): THREE.DataTexture {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    const warp = fbm(u * 8, v * 8, 3, 77, 8) * 0.12;
    const [d1] = worley((u + warp) * 11, (v + warp) * 11, 51, 11);
    out[i] = clamp(fbm(u * 5, v * 5, 6, 41, 5) * 1.5 - 0.25) * 255;
    out[i + 1] = clamp(fbm(u * 3, v * 3, 4, 61, 3) * 1.6 - 0.3) * 255;
    out[i + 2] = smooth(0.14, 0.3, d1) * 255;
    out[i + 3] = fbm(u * 128, v * 128, 2, 71, 128) * 255;
  }
  return texture(out, size);
}

/** Split shale: silky grain, faint ripples and the steps where one thin sheet has flaked off another. */
export const shaleTexture = (size: number) => bake(size, size / 26, (u, v) => {
  const sheet = fbm(u * 3, v * 3, 5, 91, 3), step = smooth(0, 0.12, (sheet * 9) % 1);
  return clamp(0.34 * fbm(u * 48, v * 48, 3, 17, 48) + 0.36 * fbm(u * 7, v * 7, 4, 27, 7) + 0.2 * (Math.floor(sheet * 9) / 9 + step / 9) + 0.12);
});
