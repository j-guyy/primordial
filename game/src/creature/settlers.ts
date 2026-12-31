import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';

/** The neighbours in Ohio that never walk: a clam that holds on by threads, a small relative of starfish that grows on shells, and drifting colonies. Every colour here is a guess. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cut = (k: Kit, n: number) => Math.max(5, Math.round(n * k.detail));

// ---------------------------------------------------------------- Ambonychia
/** Where the ribs spread from, and how far the edge is from there, by the angle up from the ground. */
const BEAK = { y: 0.1, z: 0.47 }, reach = (a: number) => 1.06 - 0.46 * ((a - 0.663) / 0.995) ** 4;
const from = -0.14, to = 1.66, RIBS = 26;
/** One point of the shell: `u` from the beak to the edge, `v` from the front, which lies against whatever it holds on to, round to the hinge. */
function side(u: number, v: number): P3 {
  const a = lerp(from, to, v), r = reach(a) * u, along = 1 - Math.max(0, 1 - v / 0.13) ** 2.4, top = 1 - Math.max(0, 1 - (1 - v) / 0.45) ** 2, full = Math.sqrt(Math.max(0, 1 - u ** 2.8)) * smooth(-0.22, 0.4, u);
  return [0.178 * full * along * top + 0.009 * u * Math.cos(v * RIBS * TAU) * along + 0.012 * Math.exp(-((v / 0.05) ** 2 + ((u - 0.2) / 0.1) ** 2)) + 0.002, BEAK.y + Math.sin(a) * r, BEAK.z - Math.cos(a) * r];
}
/** Half as thick as `CLAM.thick`, for whatever grows on its side. */
export const CLAM = { thick: 0.178, middle: { y: 0.5, z: 0.02 }, top: 0.97 };
/** 1 unit from beak to edge, standing on its flat front with its beak forwards. The special act opens the two halves. */
export function ambonychia(k: Kit): Kit {
  const hinge = { pivot: [0, 0.4, 0.46] as P3, axis: [0, 1, 0] as P3 }, open = 0.17;
  both((s) => {
    k.surface(cut(k, 16), cut(k, 104), (u, v) => { const p = side(u, v); return [s * p[0], p[1], p[2]]; }, { color: (u, v) => { const rib = 0.5 + 0.5 * Math.cos(v * RIBS * TAU), grow = 0.8 + 0.2 * Math.sin(u * u * 44), worn = smooth(0.3, 0, u); return mix3(mix3([0.13, 0.095, 0.07], [0.5, 0.4, 0.26], rib), [0.66, 0.6, 0.5], worn * 0.7).map((x) => x * grow) as P3; }, ...hinge, act: -s * open });
    // The soft edge that shows when it opens, with a fringe.
    k.surface(4, cut(k, 60), (u, v) => { const p = side(lerp(0.72, 0.985, u), 0.05 + v * 0.8), wave = 0.5 + 0.5 * Math.sin(v * 210); return [s * (0.006 + 0.014 * u * wave), p[1], p[2]]; }, { color: (u) => mix3([0.62, 0.3, 0.17], [0.95, 0.72, 0.45], u), thin: 0.7, ...hinge, act: -s * open * 0.55 });
  });
  for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU, o = 0.13 + 0.05 * (i % 2); k.tube([[0, 0.07, 0.3], [Math.cos(q) * o * 0.4, -0.01, 0.3 + Math.sin(q) * o * 0.5], [Math.cos(q) * o, -0.09, 0.3 + Math.sin(q) * o]], (t) => 0.008 * (1 - 0.3 * t), { color: [0.45, 0.33, 0.16], thin: 0.5 }, 5, 4); }
  return k;
}

// ---------------------------------------------------------------- Carneyella
const GROOVES = 5, dome = (r: number) => 0.13 * Math.max(0, 1 - (r / 0.5) ** 3) + 0.02 * smooth(0.5, 0.46, r);
/** The way of one of its five food grooves over the disc: four bend one way and the last the other. */
const groove = (i: number, t: number): { r: number; a: number } => ({ r: lerp(0.035, 0.4, t), a: (i / GROOVES) * TAU + (i === 4 ? -1 : 1) * 0.72 * t ** 1.7 });
/** A disc 1 unit across. The special act opens the two rows of small plates that cover each groove. */
export function carneyella(k: Kit): Kit {
  const plate: P3 = [0.62, 0.52, 0.36], seam: P3 = [0.2, 0.13, 0.085], pale: P3 = [0.84, 0.75, 0.55];
  // Overlapping scales between the grooves, and a rim of small ones.
  k.surface(cut(k, 22), cut(k, 80), (u, v) => { const r = u * 0.5, a = v * TAU, row = u * 9, sc = u > 0.86 ? 0 : Math.abs(Math.sin(row * Math.PI)) * 0.012; return [Math.sin(a) * r, dome(r) + sc, Math.cos(a) * r]; }, { color: (u, v) => {
    if (u > 0.86) return mix3(seam, plate, Math.abs(Math.sin(v * 60 * Math.PI)) * 0.8 + 0.1); const row = Math.floor(u * 9), n = 5 + row * 4, c = Math.abs(Math.sin((v * n + (row % 2) * 0.5) * Math.PI)), e = Math.abs(Math.sin(u * 9 * Math.PI)); return mix3(seam, plate, clamp(Math.min(c, e) * 2.6) * (0.75 + 0.25 * Math.sin(row * 2.3 + Math.floor(v * n) * 1.9)));
  } });
  for (let i = 0; i < GROOVES; i++) {
    const at = (t: number, off: number, y: number): P3 => { const g = groove(i, t), h = groove(i, t + 0.01), x = Math.sin(g.a) * g.r, z = Math.cos(g.a) * g.r, dx = Math.sin(h.a) * h.r - x, dz = Math.cos(h.a) * h.r - z, l = Math.hypot(dx, dz) || 1; return [x + (dz / l) * off, dome(g.r) + y, z - (dx / l) * off]; };
    const wide = (t: number) => 0.037 * (1 - 0.55 * t ** 3), way = (t: number): P3 => { const a = at(t, 0, 0), b = at(t + 0.02, 0, 0); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
    k.surface(cut(k, 14), 4, (u, v) => at(u, (v - 0.5) * 2 * wide(u), 0.012), { color: (u, v) => mix3([0.72, 0.27, 0.12], [0.98, 0.62, 0.3], 0.5 + 0.5 * Math.cos(u * 100) * Math.cos((v - 0.5) * 6)), thin: 0.7 });
    both((s) => k.surface(cut(k, 34), 3, (u, v) => at(u, s * wide(u) * (1.12 - 1.1 * v), 0.012 + 0.036 * Math.sin(v * 1.5) * (0.85 + 0.15 * Math.abs(Math.cos(u * 17 * Math.PI)))), { color: (u) => mix3(seam, pale, clamp(Math.abs(Math.sin(u * 17 * Math.PI)) * 2)), pivot: (u) => at(u, s * wide(u) * 1.12, 0.012), axis: (u) => way(u), act: -s * 1.15 }));
  }
  // The small cone of plates where its waste came out, between two grooves.
  const q = (4.45 / GROOVES) * TAU, c: P3 = [Math.sin(q) * 0.25, dome(0.25), Math.cos(q) * 0.25];
  k.surface(4, cut(k, 18), (u, v) => { const a = v * TAU, r = 0.055 * (1 - u); return [c[0] + Math.sin(a) * r, c[1] + 0.05 * u, c[2] + Math.cos(a) * r]; }, { color: (_, v) => mix3(seam, pale, clamp(Math.abs(Math.sin(v * 5 * Math.PI)) * 2)) });
  return k;
}

// ---------------------------------------------------------------- a drifting graptolite
/** A colony 1 unit long, its oldest end at +z: two rows of cups back to back along a thread. The feeding arms follow its living relatives. */
export function graptolite(k: Kit): Kit {
  const cups = 11, z0 = 0.47, z1 = -0.4, wide = (t: number) => lerp(0.022, 0.06, smooth(0, 0.6, t)), skin: P3 = [0.17, 0.1, 0.05], light: P3 = [0.5, 0.32, 0.13];
  // Every cup steps outwards and then drops back sharply, so that both edges look like a saw.
  const saw = (t: number, s: number) => { const q = t * cups + (s > 0 ? 0 : 0.5), f = q - Math.floor(q); return f < 0.78 ? lerp(0.72, 1.18, f / 0.78) : lerp(1.18, 0.72, (f - 0.78) / 0.22); };
  k.surface(Math.max(44, cut(k, 88)), 8, (u, v) => { const a = v * TAU, c = Math.cos(a), close = Math.sqrt(clamp(u / 0.03)) * Math.sqrt(clamp((1 - u) / 0.02)); return [c * wide(u) * saw(u, c) * close, Math.sin(a) * wide(u) * 0.42 * close, lerp(z0, z1, u)]; }, { color: (u, v) => mix3(skin, light, clamp(Math.abs(Math.cos(v * TAU)) * saw(u, Math.cos(v * TAU)) - 0.35)), thin: 0.45 });
  k.tube([[0, 0, z1 + 0.01], [0.004, 0, -0.46], [-0.004, 0, -0.54]], () => 0.006, { color: skin, thin: 0.3 }, 4, 4); k.tube([[0, 0, z0 - 0.01], [0, 0, 0.53]], (t) => 0.006 * (1 - 0.7 * t), { color: skin }, 3, 4);
  both((s) => { for (let i = 1; i < cups; i++) { const t = (i + (s > 0 ? -0.24 : 0.26)) / cups, z = lerp(z0, z1, t), x = s * wide(t) * 1.1; both((q) => k.tube([[x, 0, z], [x + s * 0.03, q * 0.016, z - 0.012], [x + s * 0.05, q * 0.034, z - 0.034]], (w) => 0.0042 * (1 - 0.5 * w), { color: [0.95, 0.75, 0.5], thin: 1, pivot: [x, 0, z], axis: [1, 0, 0], swing: q * 0.3, lag: i * 0.8 }, 3, 4)); } });
  return k;
}

const flock = (n: number, k: Kit, roughness: number, coat: number) => new Flock(n, k, { wave: 0, roughness, coat, grain: 0.25 });
export const ambonychiaFlock = (n: number, detail: number) => flock(n, ambonychia(new Kit(detail)), 0.6, 0.25);
export const carneyellaFlock = (n: number, detail: number) => flock(n, carneyella(new Kit(detail)), 0.7, 0.15);
export const graptoliteFlock = (n: number, detail: number) => flock(n, graptolite(new Kit(detail)), 0.5, 0.4);
