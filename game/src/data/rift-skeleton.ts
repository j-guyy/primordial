import { clamp, lerp, noise2, rng, smooth } from '../core/noise.ts';

/**
 * The bones of the three reptiles of the Sakamena lake as they lie in a split lump of stone, seen from above, and the relief that they leave in it.
 * Proportions follow the models in `creature/rift-beasts.ts`; the rest of the layout is drawn for the game and is no scan of a fossil. No graphics here.
 */
export type Rift = 'coelurosauravus' | 'hovasaurus' | 'thadeosaurus';
/** One bone: from here to there, how thick it is at either end, and how far it stands out. A flat plate has the same place twice. */
export interface Bone { x: number; z: number; X: number; Z: number; r: number; R: number; high: number; /** A swallowed pebble. */ stone?: boolean }
/** Half the width and half the length of the lump, in the units of the picture. */
export const LUMP = { x: 4.7, z: 3.05 };
type P = [number, number];
/** How far the edge of the lump lies from its middle that way, as a share of the full ellipse. */
export const rim = (a: number): number => 1 + 0.035 * Math.sin(a * 2 + 0.7) + 0.02 * Math.sin(a * 3 + 2) + 0.01 * Math.sin(a * 7);
/** How near the middle a place is: 1 on the edge. */
export const inside = (x: number, z: number): number => { const u = x / LUMP.x, v = z / LUMP.z; return Math.hypot(u, v) / rim(Math.atan2(v, u)); };

interface Build { /** Length of the back without head, neck and tail, in units. */ back: number; /** The line of the backbone: its place at 0 (shoulders) to 1 (hips), on into the neck below 0 and the tail above 1. */ line: (t: number) => P; neck: number; tail: number; /** How thin its last vertebra here is, beside the first. */ tip: number; ribs: number; /** How thick a vertebra is. */ thick: number; /** Arm and leg: upper, lower, hand or foot with its longest finger. */ arm: [number, number, number]; leg: [number, number, number]; /** Which way each limb points, from the line of the back, and how it bends: front left, front right, back left, back right. */ pose: [number, number, number][]; fingers: number[]; toes: number[] }

const rod = (a: P, b: P, r: number, R: number, high: number): Bone => ({ x: a[0], z: a[1], X: b[0], Z: b[1], r, R, high });
/** A long bone is thinner in the middle than at its ends. */
const long = (a: P, b: P, r: number, high: number): Bone[] => { const m = (t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; return [rod(a, m(0.22), r * 1.5, r * 0.85, high), rod(m(0.2), m(0.8), r * 0.85, r * 0.85, high * 0.9), rod(m(0.78), b, r * 0.85, r * 1.45, high)]; };
const go = (p: P, way: number, far: number): P => [p[0] + Math.cos(way) * far, p[1] + Math.sin(way) * far];

function reptile(b: Build, seed: number): Bone[] {
  const out: Bone[] = [], rand = rng(seed), T = b.thick, L = b.back, step = T * 2.15, at = b.line, way = (t: number) => { const [x, z] = at(t - 0.01), [X, Z] = at(t + 0.01); return Math.atan2(Z - z, X - x); };
  // The backbone: a spool, a broad arch over it, and a spine in the middle.
  let slim = 1, full = 1; for (let t = -b.neck; t < 1 + b.tail; t += (step * full) / L) {
    slim = t < 0 ? 0.85 : t > 1 ? lerp(1, b.tip, clamp((t - 1) / b.tail) ** 0.8) : 1; full = t > 1 ? lerp(1, slim, 0.55) : 1; const p = at(t), w = way(t), r = T * slim; out.push(rod(go(p, w, -step * 0.34 * full), go(p, w, step * 0.34 * full), r * 0.78, r * 0.78, r * 1.1)); const wide = t > 1 ? 1.5 - 0.9 * clamp((t - 1) / 0.5) : 1.5; if (wide > 0.7) out.push(rod(go(p, w - Math.PI / 2, r * wide), go(p, w + Math.PI / 2, r * wide), r * 0.42, r * 0.42, r * 0.9)); out.push(rod(go(p, w, -r * 0.5), go(p, w, r * 0.7), r * 0.22, r * 0.22, r * 1.45));
    // Ribs sweep back from it; they are longest in the middle of the chest, and short by the hips.
    if (t > -0.06 && t < 0.94) for (const q of [-1, 1]) { const far = b.ribs * L * (0.42 + 0.58 * Math.sin(Math.PI * clamp(0.16 + t * 0.78)) ) * (t > 0.8 ? 0.62 : 1) * (0.95 + rand() * 0.1), lean = 1.18 - 0.3 * t + (rand() - 0.5) * 0.09; let a = go(p, w + q * 1.4, r * 1.1), d = w + q * lean; for (let k = 0; k < 5; k++) { const c = go(a, d, far / 5); out.push(rod(a, c, r * (0.34 - 0.035 * k), r * (0.34 - 0.035 * (k + 1)), r * (0.85 - 0.08 * k))); a = c; d -= q * 0.15; } }
    // Belly ribs: thin rods between the real ones, lower in the stone.
    if (t > 0.14 && t < 0.86) for (const q of [-1, 1]) { const o = go(p, w, step * 0.5), far = b.ribs * L * 0.5; out.push(rod(go(o, w + q * 1.25, far * 0.35), go(o, w + q * 1.02, far * 1.1), r * 0.12, r * 0.09, r * 0.24)); }
  }
  // Shoulders and hips: plates under the backbone.
  for (const [t, s] of [[0.03, 1], [0.98, 1.1]] as P[]) for (const q of [-1, 1]) { const p = go(at(t), way(t) + q * Math.PI / 2, T * 1.9), w = way(t); out.push(rod(go(p, w, -T * 1.1 * s), go(p, w, T * 1.1 * s), T * 0.95 * s, T * 0.8 * s, T * 0.6)); }
  b.pose.forEach(([a0, a1, a2], i) => {
    const hind = i > 1, q = i % 2 ? 1 : -1, t = hind ? 1 : 0.03, w = way(t), [u, l, h] = hind ? b.leg : b.arm, r = T * (hind ? 0.62 : 0.52), root = go(at(t), w + q * Math.PI / 2, T * 2.3), knee = go(root, w + q * a0, u * L), ankle = go(knee, w + q * (a0 + a1), l * L), d = w + q * (a0 + a1 + a2); out.push(...long(root, knee, r, T * 1.15));
    for (const s of [-1, 1]) out.push(...long(go(knee, w + q * (a0 + a1) + Math.PI / 2, s * r * 0.85), go(ankle, w + q * (a0 + a1) + Math.PI / 2, s * r * 0.75), r * (s * q > 0 ? 0.62 : 0.5), T * 0.9));
    for (let k = 0; k < 7; k++) { const p = go(go(ankle, d, r * (0.9 + (k % 2) * 0.95)), d + Math.PI / 2, ((k % 4) - 1.5) * r * 0.62); out.push(rod(p, p, r * 0.42, r * 0.42, T * 0.55)); }
    const F = hind ? b.toes : b.fingers; F.forEach((f, k) => { const s = (k - 2) / 2, fan = d + s * q * 0.34 + (rand() - 0.5) * 0.06; let a = go(go(ankle, d, r * 2.5), d + Math.PI / 2, s * q * r * 1.5), e = fan; const full = h * L * f, parts = [0.36, 0.22, 0.18, 0.14, 0.1]; parts.forEach((m, n) => { const c = go(a, e, full * m * 0.9), e2 = r * (0.34 - 0.035 * n); out.push(rod(a, c, e2 * 1.1, n === 4 ? e2 * 0.25 : e2 * 0.9, T * (0.55 - 0.05 * n))); a = go(c, e, full * m * 0.1); e += q * 0.07 * (rand() - 0.2); }); });
  });
  return out;
}

const COELURO: Build = { back: 3.1, line: (t) => [-1.55 + 3.1 * t, 0.1 * Math.sin(t * 2.6 + 0.4) + 0.5 * Math.max(0, t - 1.1) ** 2], neck: 0.25, tail: 1.05, tip: 0.3, ribs: 0.135, thick: 0.066, arm: [0.25, 0.23, 0.2], leg: [0.27, 0.25, 0.21], pose: [[2.45, 0.7, -0.5], [2.2, -0.55, 0.35], [1, -0.9, 0.5], [0.75, 0.75, -0.55]], fingers: [0.56, 0.8, 1, 1.06, 0.86], toes: [0.5, 0.74, 0.96, 1.1, 0.84] };
const HOVA: Build = { back: 4.5, line: (t) => [-2.35 + 4.5 * t, 0.12 - 0.22 * Math.sin(t * 2.9)], neck: 0.42, tail: 0.62, tip: 0.8, ribs: 0.27, thick: 0.155, arm: [0.24, 0.17, 0.2], leg: [0.28, 0.2, 0.28], pose: [[1.9, 0.55, -0.35], [1.7, 0.75, -0.2], [1.15, 0.5, -0.9], [1.3, -0.5, 0.3]], fingers: [0.55, 0.78, 0.96, 1.05, 0.72], toes: [0.46, 0.7, 0.92, 1.12, 0.84] };
const THADEO: Build = { back: 2.75, line: (t) => [-2.55 + 2.75 * t - 0.35 * Math.max(0, t - 1.2) ** 2, -0.75 + 0.16 * Math.sin(t * 2.4) + 0.95 * Math.max(0, t - 0.98) ** 1.7], neck: 0.36, tail: 1.75, tip: 0.3, ribs: 0.2, thick: 0.092, arm: [0.26, 0.2, 0.25], leg: [0.34, 0.27, 0.36], pose: [[2, 0.5, -0.3], [1.55, 0.9, -0.5], [1.3, 0.35, -0.8], [0.7, 0.55, 0.2]], fingers: [0.55, 0.78, 0.96, 1.05, 0.72], toes: [0.46, 0.7, 0.92, 1.12, 0.84] };

/** The long rods that held the wings: at least 29 a side, longest at the eighth and ninth, lying half folded along the body. */
export const RODS = 29;
function wings(): Bone[] {
  const out: Bone[] = [], rand = rng(41), at = COELURO.line; for (const q of [-1, 1]) for (let i = 0; i < RODS; i++) {
    const u = i / (RODS - 1), full = 2.5 * (i < 8.5 ? lerp(0.3, 1, (i / 8.5) ** 0.7) : lerp(1, 0.16, ((i - 8.5) / 19.5) ** 1.1)) * (0.96 + rand() * 0.06); let p = at(0.07 + 0.83 * u), d = q * (lerp(0.98, 0.34, u) * (q > 0 ? 1 : 0.84) + (rand() - 0.5) * 0.035); p = [p[0], p[1] + q * 0.27];
    const n = 7; for (let k = 0; k < n; k++) { const c = go(p, d, full / n), r = 0.026 * (1 - 0.7 * (k / n)), R = 0.026 * (1 - 0.7 * ((k + 1) / n)); out.push(rod(p, c, r, R, 0.05 * (1 - 0.45 * (k / n)))); p = c; d -= q * 0.045; } }
  return out;
}
/** The skull of the glider from above, pressed flat: a pointed snout, two big eye openings as rings of bone, and the crest with five horns on each side. */
function crest(): Bone[] {
  const out: Bone[] = [], o = COELURO.line(-0.25), w = Math.PI - 0.16, at = (f: number, s: number): P => go(go(o, w, f), w + Math.PI / 2, s); for (const q of [-1, 1]) {
    const edge: P[] = [[0.02, 0.3], [0.22, 0.27], [0.4, 0.22], [0.6, 0.12], [0.76, 0.03]].map(([f, s]) => at(f, s * q)); for (let i = 0; i < 4; i++) out.push(rod(edge[i], edge[i + 1], 0.05, 0.042, 0.09)); for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2; out.push(rod(at(0.34 + 0.1 * Math.cos(a), q * (0.14 + 0.075 * Math.sin(a))), at(0.34 + 0.1 * Math.cos(b), q * (0.14 + 0.075 * Math.sin(b))), 0.024, 0.024, 0.08)); }
    out.push(rod(at(0.02, 0), at(0.7, 0), 0.055, 0.022, 0.075)); for (let k = 0; k < 5; k++) { const a = at(0.05 - 0.07 * k, q * (0.3 - 0.016 * k)); out.push(rod(a, go(a, w + q * 1.15 + 0.13 * k * q, 0.14 - 0.008 * k), 0.034, 0.008, 0.08)); } const back = at(-0.3, q * 0.2); out.push(rod(at(0.02, 0.28 * q), back, 0.05, 0.035, 0.08)); } return out;
}
/** Pebbles that were swallowed, lying together in the belly. */
function belly(): Bone[] { const rand = rng(77), out: Bone[] = []; for (let i = 0; out.length < 34 && i < 4000; i++) { const t = 0.62 + (rand() - 0.5) * 0.3, [x, z] = HOVA.line(t), p: P = [x + (rand() - 0.5) * 0.2, z + (rand() + rand() - 1) * 0.72], r = 0.055 + 0.065 * rand(), a = rand() * 3.14, e = r * 0.4; if (out.some((o) => Math.hypot((o.x + o.X) / 2 - p[0], (o.z + o.Z) / 2 - p[1]) < o.r + r)) continue; out.push({ ...rod(go(p, a, -e), go(p, a, e), r, r * 0.92, r * 1.15 + 0.06), stone: true }); } return out; }

/** Every bone that lies in the lump. */
export const bones = (id: Rift): Bone[] => id === 'coelurosauravus' ? [...wings(), ...reptile(COELURO, 5), ...crest()] : id === 'hovasaurus' ? [...reptile(HOVA, 9), ...belly()] : reptile(THADEO, 13);

/** How high the bones stand, and where a pebble lies, on a grid over the lump. Row by row, from -x to x, and -z to z. */
export interface Relief { wide: number; deep: number; high: Float32Array; stone: Float32Array }
export function relief(id: Rift, wide = 1024): Relief {
  const deep = Math.round((wide * LUMP.z) / LUMP.x), high = new Float32Array(wide * deep), stone = new Float32Array(wide * deep), px = (wide - 1) / (2 * LUMP.x);
  for (const b of bones(id)) {
    const big = Math.max(b.r, b.R), x0 = Math.max(0, Math.floor((Math.min(b.x, b.X) - big + LUMP.x) * px)), x1 = Math.min(wide - 1, Math.ceil((Math.max(b.x, b.X) + big + LUMP.x) * px)), z0 = Math.max(0, Math.floor((Math.min(b.z, b.Z) - big + LUMP.z) * px)), z1 = Math.min(deep - 1, Math.ceil((Math.max(b.z, b.Z) + big + LUMP.z) * px)), dx = b.X - b.x, dz = b.Z - b.z, l2 = dx * dx + dz * dz;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = i / px - LUMP.x, z = j / px - LUMP.z, t = l2 ? clamp(((x - b.x) * dx + (z - b.z) * dz) / l2) : 0, r = lerp(b.r, b.R, t), d = Math.hypot(x - b.x - dx * t, z - b.z - dz * t) / r; if (d >= 1) continue; const h = b.high * Math.sqrt(1 - d * d), k = j * wide + i; if (h > high[k]) { high[k] = h; stone[k] = b.stone ? 1 : 0; } }
  }
  // Nothing is left where the stone was worn or broke badly, and the split never runs quite level.
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) { const k = j * wide + i, x = i / px - LUMP.x, z = j / px - LUMP.z, lost = smooth(0.3, 0.55, noise2(x * 0.7 + 3, z * 0.7 + 8, 21) - 0.35), edge = smooth(0.985, 0.94, inside(x, z)); high[k] *= (1 - 0.75 * lost) * edge; } return { wide, deep, high, stone };
}
