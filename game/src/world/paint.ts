import { clamp, fbm, smooth, worley } from '../core/noise.ts';

/** The pixels of every surface texture, worked out from noise. Free of graphics, so that it can run in a worker. */
/** Bakes a tiling height function into a normal map (rgb) with the height kept in alpha. */
function bake(size: number, strength: number, height: (u: number, v: number) => number): Uint8Array<ArrayBuffer> {
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength;
    const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    out[i] = (nx / l * 0.5 + 0.5) * 255; out[i + 1] = (ny / l * 0.5 + 0.5) * 255;
    out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = clamp(at(x, y)) * 255;
  }
  return out;
}

/** Clotted mud: soft lumps, pellets and pinprick burrows. */
const mud = (size: number) => bake(size, size / 14, (u, v) => {
  const [d1] = worley(u * 22, v * 22, 3, 22), [e1] = worley(u * 7, v * 7, 8, 7);
  const pellet = 1 - smooth(0.1, 0.42, d1), burrow = 1 - smooth(0.035, 0.09, e1);
  return clamp(0.5 * fbm(u * 6, v * 6, 6, 1, 6) + 0.22 * pellet * fbm(u * 5, v * 5, 2, 31, 5) + 0.12 * fbm(u * 64, v * 64, 2, 7, 64) + 0.2 - 0.45 * burrow);
});

/** Fine wrinkles and pits for shell cuticle. */
const cuticle = (size: number) => bake(size, size / 22, (u, v) => {
  const [d1, d2] = worley(u * 40, v * 40, 13, 40);
  return clamp(0.45 * fbm(u * 10, v * 10, 5, 21, 10) + 0.3 * smooth(0, 0.35, d2 - d1) + 0.15 * (1 - smooth(0.08, 0.3, d1)));
});

/** Sponge wall: a net of fibres around open cells. */
const sponge = (size: number) => bake(size, size / 12, (u, v) => {
  const [d1, d2] = worley(u * 14, v * 14, 23, 14);
  return clamp(1 - smooth(0.02, 0.3, d2 - d1) + 0.15 * fbm(u * 40, v * 40, 2, 4, 40));
});

/** Large soft masks. r: microbial mat, g: broad tone, b: holes in the mat, a: grain. */
function mask(size: number): Uint8Array<ArrayBuffer> {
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
  return out;
}

/** Split shale: silky grain, faint ripples and the steps where one thin sheet has flaked off another. */
const shale = (size: number) => bake(size, size / 26, (u, v) => {
  const sheet = fbm(u * 3, v * 3, 5, 91, 3), step = smooth(0, 0.12, (sheet * 9) % 1);
  return clamp(0.34 * fbm(u * 48, v * 48, 3, 17, 48) + 0.36 * fbm(u * 7, v * 7, 4, 27, 7) + 0.2 * (Math.floor(sheet * 9) / 9 + step / 9) + 0.12);
});

/** Shell hash: broken, ribbed valves lying over one another at every angle. Height 0 is bare mud. */
const hash = (size: number) => bake(size, size / 30, (u, v) => {
  let top = 0;
  for (const [cells, seed, reach] of [[9, 3, 0.62], [17, 41, 0.6], [33, 97, 0.55]]) {
    const x = u * cells, y = v * cells, i0 = Math.floor(x), j0 = Math.floor(y);
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const r = (k: number) => { const s = Math.sin((((i % cells) + cells) % cells) * 127.1 + (((j % cells) + cells) % cells) * 311.7 + k * 74.7 + seed) * 43758.5453; return s - Math.floor(s); };
      if (r(0) > 0.78) continue;
      const a = r(3) * 6.2832, dx = x - i - r(1), dy = y - j - r(2), p = dx * Math.cos(a) + dy * Math.sin(a), q = -dx * Math.sin(a) + dy * Math.cos(a) + 0.2, R = reach * (0.55 + 0.45 * r(4)), d = Math.hypot(p, q) / R;
      if (q < 0 || d > 1 || p > R * (0.35 + r(5))) continue;
      const cup = r(6) > 0.4 ? 1 - d * d * 0.75 : 0.3 + d * d * 0.6, rib = Math.cos(Math.atan2(q, p) * (18 + Math.floor(r(7) * 14))) * smooth(0.15, 0.6, d);
      top = Math.max(top, 0.18 + 0.32 * r(8) + 0.34 * cup + 0.045 * rib);
    }
  }
  return clamp(top + 0.05 * fbm(u * 60, v * 60, 2, 9, 60));
});

/** The net of light that waves throw on a sea floor: bright lines, brightest where they meet. Height in alpha, as for the rest. */
const ripple = (size: number) => bake(size, 1, (u, v) => {
  const w = (fbm(u * 4, v * 4, 2, 5, 4) - 0.5) * 0.14, [a, b] = worley((u + w) * 6, (v - w) * 6, 19, 6);
  return clamp(1 - smooth(0, 0.42, b - a)) ** 2;
});

export const PAINT = { mud, cuticle, sponge, mask, shale, hash, ripple };
export type Surface = keyof typeof PAINT;
