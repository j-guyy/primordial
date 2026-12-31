import { clamp, fbm, rng, smooth, worley } from '../core/noise.ts';

/** The pixels of every surface texture, worked out from noise. Free of graphics, so that it can run in a worker. */
/**
 * Bakes a tiling height function: the slope in red and green, how open or hidden a spot is in blue (0.5 is level, less is a hollow that
 * light hardly reaches, more is a crest), and the height in alpha.
 */
function bake(size: number, strength: number, height: (u: number, v: number) => number): Uint8Array<ArrayBuffer> {
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)], open = around(h, size, Math.max(1, Math.round(size / 100)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength;
    const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    out[i] = (nx / l * 0.5 + 0.5) * 255; out[i + 1] = (ny / l * 0.5 + 0.5) * 255;
    out[i + 2] = clamp(0.5 + (at(x, y) - open[y * size + x]) * 1.7) * 255; out[i + 3] = clamp(at(x, y)) * 255;
  }
  return out;
}

/** The mean height around each spot, for telling hollows from crests. */
function around(h: Float32Array, size: number, r: number): Float32Array {
  let from = h; const n = 2 * r + 1;
  for (const [step, line] of [[1, size], [size, 1]]) {
    const to = new Float32Array(size * size);
    for (let j = 0; j < size; j++) { const o = j * line, at = (i: number) => from[o + ((i + size) % size) * step]; let sum = 0; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < size; i++) { to[o + i * step] = sum / n; sum += at(i + r + 1) - at(i - r); } }
    from = to;
  }
  return from;
}

/** A scatter of small things, one to a cell at most: calls `f` with the place in the thing's own turned frame, in cells, and a random number for it. */
function strewn(u: number, v: number, cells: number, seed: number, share: number, f: (p: number, q: number, k: number) => number): number {
  const x = u * cells, y = v * cells, i0 = Math.floor(x), j0 = Math.floor(y); let top = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const r = (k: number) => { const s = Math.sin((((i % cells) + cells) % cells) * 127.1 + (((j % cells) + cells) % cells) * 311.7 + k * 74.7 + seed) * 43758.5453; return s - Math.floor(s); };
    if (r(0) > share) continue; const a = r(1) * 6.2832, dx = x - i - r(2), dy = y - j - r(3); top = Math.max(top, f(dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a), r(4)));
  }
  return top;
}

/** Clotted mud: soft lumps, grit of every size, droppings, faint trails and burrows with a rim. */
const mud = (size: number) => bake(size, size / 15, (u, v) => {
  const round = (p: number, q: number, r: number) => Math.sqrt(Math.max(0, 1 - (p * p + q * q) / (r * r)));
  const lumps = fbm(u * 6, v * 6, 5, 1, 6), silt = fbm(u * 96, v * 96, 2, 7, 96);
  const grit = strewn(u, v, 72, 5, 0.6, (p, q, k) => round(p, q * (1 + k * 0.6), 0.2 + 0.32 * k * k) * (0.3 + 0.7 * k)), stones = strewn(u, v, 23, 17, 0.26, (p, q, k) => round(p, q * (1.1 + k), 0.12 + 0.24 * k * k));
  const rods = strewn(u, v, 31, 29, 0.3, (p, q) => round(Math.max(0, Math.abs(p) - 0.17), q, 0.1)), bx = u + (fbm(u * 4, v * 4, 3, 83, 4) - 0.5) * 0.3, by = v + (fbm(u * 4, v * 4, 3, 87, 4) - 0.5) * 0.3, way = Math.abs(fbm(bx * 3, by * 3, 2, 63, 3) - 0.42), here = smooth(0.5, 0.62, fbm(u * 4, v * 4, 2, 93, 4)), trail = here * (1 - smooth(0.002, 0.011, way)), hole = strewn(u, v, 8, 8, 0.3, (p, q, k) => Math.max(0, 1 - Math.hypot(p, q) / (0.14 + 0.1 * k))), e1 = 0.24 * (1 - hole);
  return clamp(0.16 + 0.44 * lumps + 0.13 * silt + 0.11 * grit + 0.17 * stones + 0.12 * rods - 0.07 * trail + 0.04 * here * (1 - smooth(0.004, 0.011, Math.abs(way - 0.015))) - 0.4 * (1 - smooth(0.05, 0.11, e1)) + 0.09 * smooth(0.08, 0.13, e1) * (1 - smooth(0.13, 0.23, e1)));
});

/**
 * Skin and shell close up: uneven broad tones, a fine leathery grain, short wrinkles that run out before they meet, and a pore here and there. Lines
 * that close into cells all over would make every animal look scaled, or cracked like dry mud.
 */
const cuticle = (size: number) => bake(size, size / 22, (u, v) => {
  const x = u + (fbm(u * 9, v * 9, 3, 14, 9) - 0.5) * 0.07, y = v + (fbm(u * 9, v * 9, 3, 54, 9) - 0.5) * 0.07, [d1] = worley(u * 34, v * 34, 13, 34), some = smooth(0.5, 0.62, fbm(u * 17, v * 17, 2, 35, 17));
  const fold = 1 - smooth(0, 0.22, Math.abs(fbm(x * 20, y * 20, 1, 88, 20) - 0.5)), where = smooth(0.42, 0.64, fbm(u * 7, v * 7, 3, 63, 7));
  return clamp(0.225 + 0.45 * fbm(u * 10, v * 10, 5, 21, 10) + 0.2 * (fbm(u * 64, v * 64, 2, 47, 64) - 0.5) - 0.07 * fold * where - 0.15 * some * (1 - smooth(0.06, 0.24, d1)));
});

/** Sponge wall: pores of many sizes, sunk into a net of fibres. */
const sponge = (size: number) => bake(size, size / 16, (u, v) => {
  const x = u + (fbm(u * 5, v * 5, 3, 12, 5) - 0.5) * 0.09, y = v + (fbm(u * 5, v * 5, 3, 52, 5) - 0.5) * 0.09;
  const [d1, d2] = worley(x * 13, y * 13, 23, 13), [s1] = worley(x * 34, y * 34, 67, 34), wall = fbm(u * 6, v * 6, 4, 33, 6);
  return clamp(0.42 + 0.3 * wall - 0.14 * smooth(0, 0.3, d2 - d1) + 0.04 - 0.3 * (1 - smooth(0.1, 0.27, d1)) - 0.2 * (1 - smooth(0.1, 0.3, s1)) + 0.12 * fbm(u * 70, v * 70, 2, 9, 70));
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
    out[i + 2] = smooth(0.12, 0.26, d1 + (fbm(u * 26, v * 26, 4, 91, 26) - 0.5) * 0.42 + (fbm(u * 4, v * 4, 2, 95, 4) - 0.42) * 0.7) * 255;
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

/**
 * The net of light that waves throw on a sea floor. Rays of sunlight are bent by a rolling surface and gathered where they land, so the
 * lines are thin, fold over one another and are brightest where they cross, as in the sea. Alpha is the light, a quarter for the mean.
 */
function ripple(size: number): Uint8Array<ArrayBuffer> {
  const rand = rng(19), waves = Array.from({ length: 34 }, () => { const a = rand() * 6.2832, k = 3 + rand() ** 1.5 * 9, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k), l = Math.max(1, Math.hypot(x, y)); return { x: x * 6.2832, y: y * 6.2832, at: rand() * 6.2832, bend: 0.0148 / l ** 0.85 }; });
  const N = Math.round(size * 1.25), light = new Float32Array(size * size), each = (size * size) / (N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, v = (j + 0.5) / N; let x = u, y = v; for (const w of waves) { const s = Math.cos(w.x * u + w.y * v + w.at) * w.bend, l = Math.hypot(w.x, w.y) || 1; x += (s * w.x) / l; y += (s * w.y) / l; }
    const X = (((x % 1) + 1) % 1) * size, Y = (((y % 1) + 1) % 1) * size, a = Math.floor(X), b = Math.floor(Y), f = X - a, g = Y - b;
    for (const [p, q, k] of [[a, b, (1 - f) * (1 - g)], [a + 1, b, f * (1 - g)], [a, b + 1, (1 - f) * g], [a + 1, b + 1, f * g]]) light[(q % size) * size + (p % size)] += k * each;
  }
  // The sun is not a point, so the finest lines are a little soft.
  const soft = around(light, size, Math.max(1, Math.round(size / 400))), out = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) out[i * 4 + 3] = clamp(soft[i] / 4) * 255; return out;
}

export const PAINT = { mud, cuticle, sponge, mask, shale, hash, ripple };
export type Surface = keyof typeof PAINT;
