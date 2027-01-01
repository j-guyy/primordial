import { clamp, fbm, noise2, smooth } from '../core/noise.ts';

/**
 * The tidal mudflat of the Sierra de Zapla, in millimetres: plates of drying mud, and the cracks between them, which are canyons to somebody half a
 * millimetre high. East is +x and north is -z. No graphics here, so that the rules can be tested. That the mud cracked, up to 10 cm deep and 2 cm wide,
 * is known from the rock (Astini and Marengo 2006); where each crack runs is ours, and ours are shallower, as mud has washed back into them.
 */
export const FLAT = 250; /** How far apart the middles of the plates lie. */ const PLATE = 92, /** The same for the small cracks within one. */ CHIP = 31;
const rand = (i: number, k: number, s: number): number => { let h = Math.imul(i, 374761393) ^ Math.imul(k, 668265263) ^ Math.imul(s, 974634611); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cut = { deep: 0, edge: 0 }, seeds = new Map<number, { half: number; x: Float32Array; z: Float32Array }>();
/** The middles of all cells of one size, worked out once. */
function middles(size: number, seed: number): { half: number; x: Float32Array; z: Float32Array } { let m = seeds.get(seed); if (m) return m; const half = Math.ceil(620 / size) + 4, n = half * 2; m = { half, x: new Float32Array(n * n), z: new Float32Array(n * n) }; for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { m.x[k * n + i] = (i - half + 0.5 + (rand(i - half, k - half, seed) - 0.5) * 0.72) * size; m.z[k * n + i] = (k - half + 0.5 + (rand(i - half, k - half, seed + 1) - 0.5) * 0.72) * size; } seeds.set(seed, m); return m; }
/** How deep the cracks between cells of one size are at this point, and how far off the nearest one is. */
function crack(x: number, z: number, size: number, seed: number, wide: number, more: number, deep: number): { deep: number; edge: number } {
  const m = middles(size, seed), n = m.half * 2, a = clamp(Math.floor(x / size) + m.half, 2, n - 3), b = clamp(Math.floor(z / size) + m.half, 2, n - 3); let best = 1e9, own = 0; for (let k = b - 1; k <= b + 1; k++) for (let i = a - 1; i <= a + 1; i++) { const q = k * n + i, d = (m.x[q] - x) ** 2 + (m.z[q] - z) ** 2; if (d < best) { best = d; own = q; } }
  const bx = m.x[own], bz = m.z[own]; let down = 0, edge = 1e9; for (let k = b - 2; k <= b + 2; k++) for (let i = a - 2; i <= a + 2; i++) {
    const q = k * n + i; if (q === own) continue; const dx = m.x[q] - bx, dz = m.z[q] - bz, l = Math.sqrt(dx * dx + dz * dz), d = ((m.x[q] + bx) / 2 - x) * (dx / l) + ((m.z[q] + bz) / 2 - z) * (dz / l); if (d > wide + more + 3) { edge = Math.min(edge, d - wide); continue; }
    const r = rand(own + q, 5, seed + 7), w = wide + more * r * r, t = d / w; edge = Math.min(edge, d - w); if (t >= 1) continue; const h = deep * (0.45 + 0.55 * (w / (wide + more))) * smooth(1, 0.42, t); if (h > down) down = h;
  }
  cut.deep = down; cut.edge = edge; return cut;
}
/** The top of the mud, before any of it is hidden under green. 0 is about the top of the plates. */
export function height(x: number, z: number): number {
  const bend = (fbm(x / 21 + 90, z / 21 + 90, 2, 4) - 0.5) * 7, lean = (fbm(x / 21 + 40, z / 21 + 190, 2, 5) - 0.5) * 7, X = x + bend, Z = z + lean, big = crack(X, Z, PLATE, 11, 6.2, 4.6, 23), D = big.deep, rim = big.edge, small = crack(X, Z, CHIP, 31, 1.3, 1.5, 4.2).deep;
  // The plates curl up a little towards their rims, and carry faint ripples from the last tide.
  const top = (fbm(x / 46 + 50, z / 46 + 50, 2, 6) - 0.5) * 3.4 + 1.5 * smooth(16, 1, rim) + 0.22 * Math.sin((x * 0.8 + z * 0.35 + 9 * fbm(x / 30 + 7, z / 30 + 7, 2, 8)) * 1.05) * smooth(0, 5, rim), part = clamp(D / 20), wall = part * (1 - part) * 4;
  // Layers of mud stand out as ledges in the walls, and crumbs have fallen to the bottom.
  const y = top - D - small * (1 - part), ledge = Math.sin(y * 2.1 + 3 * noise2(x / 12 + 30, z / 12 + 30, 9)) * 0.42 * wall, crumbs = (fbm(x / 3.1 + 300, z / 3.1 + 300, 3, 10) - 0.5) * (0.7 + 1.5 * part);
  return y + ledge + crumbs;
}
const TILE = 32, GRAIN = 0.4, tiles = new Map<number, Float32Array>();
/** The same, from a store of points less than half a millimetre apart, for the many looks that shade needs. */
export function ground(x: number, z: number): number {
  const i = Math.round(x / GRAIN), k = Math.round(z / GRAIN), a = Math.floor(i / TILE), b = Math.floor(k / TILE), name = (a + 4096) * 8192 + b + 4096; let t = tiles.get(name);
  if (!t) { t = new Float32Array(TILE * TILE); for (let q = 0; q < TILE; q++) for (let p = 0; p < TILE; p++) t[q * TILE + p] = height((a * TILE + p) * GRAIN, (b * TILE + q) * GRAIN); tiles.set(name, t); } return t[(k - b * TILE) * TILE + i - a * TILE];
}
/** Works out the mud round a place before it is needed, a little at a time, so that nobody has to wait for it. Returns whether there was anything to do. */
export function ahead(x: number, z: number, reach: number): boolean { const S = TILE * GRAIN, a = Math.floor(x / S), b = Math.floor(z / S), n = Math.ceil(reach / S); for (let r = 0; r <= n; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || tiles.has((a + i + 4096) * 8192 + b + j + 4096)) continue; ground((a + i + 0.5) * S, (b + j + 0.5) * S); return true; } return false; }
const TOP = 3.4;
/** Whether the sun reaches a point this far above the mud. `s` is the way to the sun. */
export function lit(x: number, z: number, s: readonly [number, number, number], up = 0.35): boolean {
  if (s[1] <= 0.02) return false; const flat = Math.hypot(s[0], s[2]) || 1e-6, step = 0.7, rise = (s[1] / flat) * step, dx = (s[0] / flat) * step, dz = (s[2] / flat) * step; let y = ground(x, z) + up; for (let n = 0; n < 160 && y < TOP; n++) { x += dx; z += dz; y += rise; if (ground(x, z) > y) return false; } return true;
}
/** The share of a small round patch that the sun reaches. */
export function sunny(x: number, z: number, r: number, s: readonly [number, number, number]): number { let n = lit(x, z, s) ? 2 : 0; for (let i = 0; i < 6; i++) if (lit(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r, s)) n++; return n / 8; }
/** How much water the mud holds by itself: the deeper in a crack, the more. */
export const damp = (y: number): number => smooth(-1.2, -9, y);

/** Hollows where sea water has dried, over and over. Salt kills whatever green touches it. */
export interface Pan { x: number; z: number; r: number }
export const PANS: Pan[] = (() => { const out: Pan[] = []; for (let i = 0; i < 2600 && out.length < 15; i++) { const a = rand(i, 3, 77) * 6.283, d = 26 + (FLAT - 30) * Math.sqrt(rand(i, 4, 77)), x = Math.cos(a) * d, z = Math.sin(a) * d, r = 4.5 + 3.5 * rand(i, 5, 77); if (height(x, z) > -15 || out.some((p) => Math.hypot(p.x - x, p.z - z) < 62)) continue; out.push({ x, z, r }); } return out; })();
export const salty = (x: number, z: number): number => { let k = 0; for (const p of PANS) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.r + 2) k = Math.max(k, smooth(p.r + 1.2, p.r - 1.2, d + 1.6 * (noise2(x / 1.7 + 60, z / 1.7 + 60, 12) - 0.5))); } return k; };
/** Places where threads of fungus come up between the crumbs. That any grew here is our guess. */
export const THREADS: Pan[] = (() => { const out: Pan[] = []; for (let i = 0; i < 6000 && out.length < 54; i++) { const a = rand(i, 13, 78) * 6.283, d = (FLAT - 10) * Math.sqrt(rand(i, 14, 78)), x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z); if (y > -5 || y < -21 || salty(x, z) > 0 || PANS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 6) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 30)) continue; out.push({ x, z, r: 2.6 }); } return out; })();

/** One day, in seconds of play, and the share of it that is night. */
export const DAY = 46, NIGHT = 0.17; const HIGH = 1.06;
/** The way to the sun at a time counted in days. At night it lies below the ground. The sun goes round by the north, as this place lay south of the equator. */
export function sunAt(days: number): [number, number, number] { const u = ((days % 1) + 1) % 1, a = u < 1 - NIGHT ? (u / (1 - NIGHT)) * Math.PI : Math.PI + ((u - 1 + NIGHT) / NIGHT) * Math.PI, s = Math.sin(a); return [Math.cos(a), s * Math.sin(HIGH), -s * Math.cos(HIGH) - 0.06]; }
/** From when to when it rains each day, as shares of a day. */
export const SHOWER: [number, number] = [0.52, 0.86];
export const rainAt = (days: number): number => { const u = ((days % 1) + 1) % 1; return smooth(SHOWER[0], SHOWER[0] + 0.05, u) * smooth(SHOWER[1], SHOWER[1] - 0.05, u); };
/** How high the sea stands in the cracks. It comes up at the end of every second night, when the spring tide runs, and at no other time. */
export const LOW = -40, SPRING = -9.5;
export function seaAt(days: number): { level: number; word: 'out' | 'soon' | 'rising' | 'in' | 'falling' } { const u = (((days - 1) % 2) + 2) % 2 - 0.88; if (u < -0.12 || u > 0.36) return { level: LOW, word: 'out' }; if (u < 0) return { level: LOW, word: 'soon' }; if (u < 0.16) return { level: -24 + (SPRING + 24) * smooth(0, 0.16, u), word: 'rising' }; if (u < 0.24) return { level: SPRING, word: 'in' }; return { level: SPRING + (-25 - SPRING) * smooth(0.24, 0.36, u), word: 'falling' }; }
