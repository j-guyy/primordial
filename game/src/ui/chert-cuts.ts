import type { P3 } from '../creature/kit.ts';
import type { Pose } from '../creature/rig.ts';
import { LENS } from '../creature/rhynie-parts.ts';
import { rhynie, type RhynieAnimal } from '../creature/rhynie.ts';
import { palaeocharinusPlan } from '../creature/rhynie-tarbid.ts';
import { lerp } from '../core/noise.ts';

/** One unit is a millimetre here. The animal, the stem it lies in, how far the pictures of the slices reach from the middle of the stem, and where they start and end along it. */
export const LONG = 4, OUTER = 2.6, INNER = 1.68, HALF = 1.72, FROM = -2.95, TO = 3.05;

/** Where the animal lies in its stem: folded up, a little askew, as nobody lies quite straight. */
export function folded(detail: number): RhynieAnimal { const k = rhynie('palaeocharinus', 1, detail), a = k.animal(); lay(a); return a; }
export function lay(a: RhynieAnimal): void { a.length = LONG; a.youth = 0; a.tuck = 1; a.place([0.03, -0.3, 0.05], [0.07, 0.1, 1], [0.1, 1, -0.1]); for (let i = 0; i < 24; i++) a.update(1 / 30, (p) => [p[0], Math.min(p[1], -1.35), p[2]]); }

/** A triangle of the folded animal: nine numbers, and what it is made of. */
export type Stuff = 'skin' | 'lens' | 'lung' | 'gut';
export interface Cut { at: Float32Array; stuff: Stuff[]; /** For each triangle of a lens, which lens it is. */ lens: Map<number, number> }
export const SIDES = [1, -1] as const;
/** Its middle eyes, one of its lungs, and a foot of its last pair of legs, in the frames of their bones. The model has no lungs inside, so they are put here: how many leaves they have, and their size, is ours. */
const REAR = palaeocharinusPlan.shell[1], EYE: P3 = [0.0165, 0.139, 0.283], LUNGS: { bone: number; y: number; z: number }[] = [{ bone: REAR + 1, y: -0.052, z: -0.084 }, { bone: REAR + 2, y: -0.054, z: -0.03 }];
/**
 * From the stem to the stone. The saw does not know what is inside: it cuts the stem at a slant, and the animal lies on its side. So a slice crosses it obliquely, as slices of
 * real ones do, and never shows a tidy face. The first two numbers are the place on the slice, the third is how deep it lies.
 */
const TURN = 2.25, SLANT = [0.62, 0.34], sawn = (p: P3): P3 => { const c = Math.cos(TURN), s = Math.sin(TURN), x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; return [x - 0.06, y - 0.1, p[2] + x * SLANT[0] + y * SLANT[1]]; };
/** Where on the slices each of these lies, and how deep. */
export function places(p: Pose): Record<'leg' | 'lung' | 'eye', P3> { const leg = palaeocharinusPlan.limbs.find((l) => l.row === 3 && l.side > 0)!; return { leg: sawn(p.out(leg.first + 2, [0, 0, 0.05])), lung: sawn(p.out(LUNGS[0].bone, [0.082, LUNGS[0].y, LUNGS[0].z])), eye: sawn(p.out(1, EYE)) }; }

/** The skin of the folded animal, and the leaves of its lungs, as triangles in the stem. */
export function flesh(p: Pose): Cut {
  const g = p.shape.geometry, pos = g.attributes.position, bone = g.attributes.aBone, col = g.attributes.aColor, idx = g.index!, all = new Float32Array(pos.count * 3), stuff: Stuff[] = [], at: number[] = [], lens = new Map<number, number>(); let last = -1, count = 0;
  for (let i = 0; i < pos.count; i++) all.set(sawn(p.out(Math.round(bone.getX(i)), [pos.getX(i), pos.getY(i), pos.getZ(i)])), i * 3);
  for (let i = 0; i < idx.count; i += 3) { for (let k = 0; k < 3; k++) { const v = idx.getX(i + k) * 3; at.push(all[v], all[v + 1], all[v + 2]); } const c = idx.getX(i), eye = Math.abs(col.getX(c) - LENS[0]) + Math.abs(col.getY(c) - LENS[1]) < 1e-3; stuff.push(eye ? 'lens' : 'skin'); if (eye) { if (c > last) count++; lens.set(stuff.length - 1, count); last = Math.max(last, idx.getX(i + 1), idx.getX(i + 2)); } }
  const quad = (b: number, q: P3[], what: Stuff) => { const w = q.map((v) => sawn(p.out(b, v))); for (const t of [[0, 1, 2], [0, 2, 3]]) { for (const k of t) at.push(...w[k]); stuff.push(what); } };
  for (const l of LUNGS) for (const s of SIDES) {
    const leaves = 13, tall = 0.066, wide = 0.05, deep = 0.044, n = 5, spot = (i: number, u: number, v: number): P3 => { const h = i / (leaves - 1) - 0.5, r = Math.sqrt(1 - (h * 1.7) ** 2); return [s * (0.082 + (u - 0.5) * 2 * wide * r + 0.006 * h), l.y + h * tall + 0.016 * (1 - (2 * u - 1) ** 2) - 0.012, l.z + (v - 0.5) * 2 * deep * r]; };
    for (let i = 0; i < leaves; i++) for (let a = 0; a < n; a++) for (let b = 0; b < 3; b++) { const u0 = a / n, u1 = (a + 1) / n, v0 = b / 3, v1 = (b + 1) / 3; quad(l.bone, [spot(i, u0, v0), spot(i, u1, v0), spot(i, u1, v1), spot(i, u0, v1)], 'lung'); }
    // The tiny pillars between them.
    for (let i = 0; i + 1 < leaves; i++) for (let a = 0; a < 7; a++) { const u = (a + 0.5 + 0.35 * Math.sin(i * 5 + a * 3)) / 7, q = (k: number, v: number) => spot(i + k, u, v); quad(l.bone, [q(0, 0.05), q(1, 0.05), q(1, 0.95), q(0, 0.95)], 'lung'); }
  }
  // Its gut, with folds in its wall: only a shadow in the slices.
  for (const [r, seed] of [[0.05, 1], [0.034, 4], [0.018, 9]]) { const ring = (i: number, k: number): P3 => { const a = (k / 14) * 6.283, z = lerp(0.03, -0.42, i / 16), w = r * (1 + 0.25 * Math.sin(a * 5 + z * 40 + seed) + 0.15 * Math.sin(a * 3 - z * 70)) * Math.sqrt(Math.max(0, Math.sin((i / 16) * Math.PI))); return [Math.cos(a) * w * 1.5, 0.008 + Math.sin(a) * w, z]; }; for (let i = 0; i < 16; i++) for (let k = 0; k < 14; k++) quad(REAR, [ring(i, k), ring(i, k + 1), ring(i + 1, k + 1), ring(i + 1, k)], 'gut'); }
  return { at: new Float32Array(at), stuff, lens };
}

/** What lies between two depths: a triangle cut down to that layer, as points of a flat outline. */
export function between(t: ArrayLike<number>, i: number, lo: number, hi: number): number[] {
  let p: number[] = [t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], t[i + 6], t[i + 7], t[i + 8]];
  for (const [z, s] of [[lo, 1], [hi, -1]]) { const o: number[] = []; for (let k = 0; k < p.length; k += 3) { const m = (k + 3) % p.length, a = (p[k + 2] - z) * s, b = (p[m + 2] - z) * s; if (a >= 0) o.push(p[k], p[k + 1], p[k + 2]); if (a >= 0 !== b >= 0) { const u = a / (a - b); o.push(lerp(p[k], p[m], u), lerp(p[k + 1], p[m + 1], u), z); } } p = o; if (!p.length) break; } return p;
}
/** The outline round a handful of points. */
export function hull(p: [number, number][]): [number, number][] { const q = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: [number, number][]) => { const o: [number, number][] = []; for (const v of l) { while (o.length > 1) { const [a, b] = [o[o.length - 2], o[o.length - 1]]; if ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0]) > 0) break; o.pop(); } o.push(v); } o.pop(); return o; }; return [...half(q), ...half(q.reverse())]; }
