import type { P3 } from '../creature/kit.ts';
import { BoneKit, Bones, type Pose } from '../creature/rig.ts';
import { LENS } from '../creature/rhynie-parts.ts';
import { rhynie, rhynieAnimal, type RhynieAnimal } from '../creature/rhynie.ts';
import { palaeocharinusPlan } from '../creature/rhynie-tarbid.ts';
import { crussolumPlan } from '../creature/rhynie-centipede.ts';
import { rhyniellaPlan } from '../creature/rhynie-springtail.ts';
import type { Buried } from '../data/rhynie-burial.ts';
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

/** Its pieces: the plate with the fangs, the end of a feeler, two joints of a leg, and arched skin. Where each lies on the slice, in millimetres, and how deep. */
export const PIECES = { fangs: [1.75, -1.55, 1.55], feeler: [0.55, 2.15, 0.1], leg: [-2.35, 0.1, -1.55], skin: [-2.5, 2.9, 0.9] } satisfies Record<string, P3>;
const FRONT = crussolumPlan.shell[0], FANGS = 18, FEEL = 22, FEELERS = 8, LEG = 5, WHOLE = 35;
/** The leg of the model that is kept, and for each bone of the centipede whether any piece of it was found. */
const legOf = (side: number, row = LEG) => crussolumPlan.limbs.find((l) => l.row === row && l.side === side)!;
export function foundBone(bone: number): boolean { const first = legOf(1).first; return bone === FRONT || bone >= FANGS && bone < FEEL || bone === FEEL + FEELERS - 1 || bone >= first && bone < first + 3; }
/** What is made up in each model, by corner: what its maker marked, but of the springtail only the hairs (its legs and fork are known, only not how long they were), and of the centipede everything that was never found. */
export function madeUp(id: Buried, detail: number): number[] {
  const k = new BoneKit(detail), plan = { palaeocharinus: palaeocharinusPlan, rhyniella: rhyniellaPlan, crussolum: crussolumPlan }[id]; plan.build(k, new Bones(), 0); const g = k.geometry(), made = [...(g.userData.made as number[])], bone = g.attributes.aPivot, c = g.attributes.aColor;
  const HAIR: P3 = [0.34, 0.225, 0.12]; return made.map((m, i) => (id === 'crussolum' ? (m || !foundBone(Math.round(bone.getW(i))) ? 1 : 0) : id === 'rhyniella' ? (m && HAIR.every((h, a) => Math.abs(h - [c.getX(i), c.getY(i), c.getZ(i)][a]) < 1e-4) ? 1 : 0) : m));
}

/** Collects triangles. */
class Heap {
  at: number[] = []; stuff: Stuff[] = []; lens = new Map<number, number>(); tri(a: P3, b: P3, c: P3, what: Stuff = 'skin'): void { this.at.push(...a, ...b, ...c); this.stuff.push(what); }
  /** A sheet over two numbers from 0 to 1. */ sheet(n: number, m: number, f: (u: number, v: number) => P3): void { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = f(i / n, j / m), b = f((i + 1) / n, j / m), c = f((i + 1) / n, (j + 1) / m), d = f(i / n, (j + 1) / m); this.tri(a, b, c); this.tri(a, c, d); } }
  /** The parts of a model that `keep` picks by bone and corner, put where `to` says. */ model(p: Pose, to: (bone: number, v: P3) => P3, keep: (bone: number, corner: number) => boolean = () => true): void {
    const g = p.shape.geometry, pos = g.attributes.position, bone = g.attributes.aBone, col = g.attributes.aColor, idx = g.index!; let last = -1, count = 0;
    for (let i = 0; i < idx.count; i += 3) { const v = [0, 1, 2].map((k) => idx.getX(i + k)), b = Math.round(bone.getX(v[0])); if (!keep(b, v[0])) continue; const [q, r, s] = v.map((k) => to(b, [pos.getX(k), pos.getY(k), pos.getZ(k)])), eye = Math.abs(col.getX(v[0]) - LENS[0]) + Math.abs(col.getY(v[0]) - LENS[1]) < 1e-3; this.tri(q, r, s, eye ? 'lens' : 'skin'); if (eye) { if (v[0] > last) count++; this.lens.set(this.stuff.length - 1, count); last = Math.max(last, v[1], v[2]); } }
  }
  get cut(): Cut { return { at: new Float32Array(this.at), stuff: this.stuff, lens: this.lens }; }
}

/** The springtail lies on its side to the light, a little askew, so that the light meets its fork first, then the tube under its belly, and then its eyes. */
const aside = (p: P3): P3 => { const c = Math.cos(0.3), s = Math.sin(0.3), x = p[2] - 0.05, y = p[1] + 0.25; return [x * c - y * s, x * s + y * c, p[0] + x * 0.07 + y * 0.05]; };
const SPRING = { head: 4, tube: 5, fork: 11 }, SEEN: P3 = [0.064, 0.048, 0.12];
const flat = { length: 4, at: [0, -0.34, 0] as P3, floor: -1 };

/** Turns a piece of the model about its own middle and puts it on the slice. */
const turned = (q: P3, yaw: number, dip: number, to: P3): P3 => { const c = Math.cos(yaw), s = Math.sin(yaw), x = q[0] * c - q[1] * s, y = q[0] * s + q[1] * c; return [x + to[0], y + to[1], q[2] + y * dip + x * dip * 0.4 + to[2]]; };
function pieces(): Cut {
  const fineness = 2, whole = rhynieAnimal('crussolum', fineness), p = whole.pose; SPECIMENS.crussolum.lay(whole); const H = new Heap(), made = madeUp('crussolum', fineness), mm = (bone: number, home: number, v: P3): P3 => p.into(home, p.out(bone, v)).map((x) => x * WHOLE) as P3, hair = (a: P3, b: P3, w: number) => H.tri([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], b);
  // The fangs on their plate, as one sees them from below.
  H.model(p, (b, v) => { const q = mm(b, FRONT, v); return turned([-q[0], q[2] - 2.3, -q[1] - 1.19], -0.28, 0.1, PIECES.fangs); }, (b, i) => (b === FRONT || b >= FANGS && b < FEEL) && !made[i]);
  // Two joints of a leg, after the description: five ridges along each, toothed like a saw, and spines at the end. One lies along the slice, and one stands across it.
  const joint = (long: number, r0: number, r1: number, put: (q: P3) => P3) => {
    const R = (a: number, t: number) => { const c = ((a / 6.2832) * 5 + 10) % 1, q = Math.min(c, 1 - c), saw = (t * 20) % 1; return lerp(r0, r1, t) * (1 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * (0.86 + 0.14 * (1 - q * 2) ** 2) + (q < 0.075 ? 0.085 * (1 - saw) : 0); }, at = (t: number, a: number, k = 1): P3 => [Math.sin(a) * R(a, t) * k, (t - 0.5) * long, Math.cos(a) * R(a, t) * k];
    H.sheet(130, 60, (u, v) => put(at(u * 0.9999, v * 6.2832))); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832 + 0.25, w = 0.045; H.sheet(4, 8, (u, v) => { const b = v * 6.2832, c = at(0.95, a), l = 1 - u; return put([c[0] * (1 + 0.5 * u) + Math.cos(b) * w * l, c[1] + 0.5 * u + Math.sin(b) * w * l * 0.5, c[2] * (1 + 0.5 * u) + Math.sin(b) * w * l]); }); }
  };
  joint(3.3, 0.44, 0.36, (q) => turned(q, 0.35, 0.05, [PIECES.leg[0] - 0.62, PIECES.leg[1] - 0.55, PIECES.leg[2]])); joint(2.6, 0.42, 0.34, (q) => [PIECES.leg[0] + 0.85 + q[0] + q[1] * 0.18, PIECES.leg[1] + 0.95 + q[2] - q[1] * 0.1, PIECES.leg[2] + 0.5 + q[1] * 0.95]);
  // The end of a feeler, after the description: 2.5 mm long, 22 rings thick with bristles that lean forwards, and a swollen last ring with three stout bumps.
  const N = 22, L = 2.5, put = (q: P3) => turned(q, -1.3, 0.03, PIECES.feeler), wide = (t: number) => lerp(0.135, 0.1, t); for (let i = 0; i < N; i++) { const end = i === N - 1, l = L / N * (end ? 1.5 : 1), y0 = (i / N - 0.5) * L, w = wide(i / N) * (end ? 1.12 : 1); H.sheet(7, 16, (u, v) => { const a = v * 6.2832, r = w * (end ? Math.sqrt(Math.max(0.001, 1 - (u * 1.02 - 0.02) ** 4)) * lerp(0.78, 1, Math.min(1, u * 4)) : 0.74 + 0.28 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8))); return put([Math.cos(a) * r, y0 + u * l, Math.sin(a) * r]); }); for (let m = 0; m < 13; m++) { const a = m * 0.483 + i * 0.9, r = w * 0.98, h = 0.11 + 0.03 * Math.sin(m * 7 + i); hair(put([Math.cos(a) * r, y0 + l * 0.6, Math.sin(a) * r]), put([Math.cos(a) * (r + h * 0.55), y0 + l * 0.6 + h, Math.sin(a) * (r + h * 0.55)]), 0.013); } if (end) for (const a of [0.1, 2.3, 4.2]) H.sheet(4, 8, (u, v) => { const b = v * 6.2832, r = 0.024 * (1 - 0.8 * u ** 3); return put([Math.cos(a) * w * 0.45 + Math.cos(b) * r, y0 + l * 0.86 + u * 0.13, Math.sin(a) * w * 0.45 + Math.sin(b) * r]); }); }
  // Arched skin of its rings, without any other feature.
  for (const [dx, dy, r, bend] of [[0, 0, 0.95, 0.5], [0.35, -0.42, 0.8, -0.2]]) for (const q of [0, 0.045]) H.sheet(3, 24, (u, v) => { const a = lerp(0.35, 2.6, v) + bend, R = r - q; return [PIECES.skin[0] + dx + Math.cos(a) * R + 0.05 * Math.sin(a * 5), PIECES.skin[1] + dy - 0.7 + Math.sin(a) * R * 0.72, PIECES.skin[2] + (u - 0.5) * 3]; });
  return H.cut;
}
/** How finely each shape was built, as its marks have to be made again at the same fineness. */
export const detailOf = new WeakMap<object, number>();

/** How one of them lies in the stone, in its own units: a millimetre, but two fifths of one for the springtail. */
export interface Specimen {
  /** How many units long it is drawn in the last shelter. */ long: number; /** How far the pictures of its slices reach from the middle, and where they start and end. */ half: number; from: number; to: number;
  /** How far the finer picture of the stone reaches. */ near: number; /** From how far one looks at the whole of it. */ far: number; /** How much of the rest shows through the stone. */ deeper: number; /** The finer pictures of a few places: half their width, and how far up and down they go. */ fine: [string, number, number][];
  lay(a: RhynieAnimal): void; cut(p: Pose): Cut; places(p: Pose): Record<string, P3>;
}
export const SPECIMENS: Record<Buried, Specimen> = {
  palaeocharinus: { long: LONG, half: HALF, from: FROM, to: TO, near: 2.9, far: 13.8, deeper: 0, fine: [['lung', 0.5, 0.26], ['eye', 0.42, 0.24]], lay, cut: flesh, places },
  rhyniella: {
    long: flat.length, half: 2.5, from: -1.5, to: 1.7, near: 3.2, far: 13, deeper: 0.5, fine: [['fork', 0.75, 0.3], ['tube', 0.55, 0.3], ['eye', 0.34, 0.2]],
    lay(a) { a.length = flat.length; a.youth = 0; a.tuck = 0.55; a.place(flat.at, [0.1, -0.02, 1], [0.06, 1, 0]); for (let i = 0; i < 24; i++) a.update(1 / 30, (p) => [p[0], flat.floor, p[2]]); },
    cut(p) { /* without the hairs, which are our guess */ const H = new Heap(), made = madeUp('rhyniella', detailOf.get(p.shape) ?? 1); H.model(p, (b, v) => aside(p.out(b, v)), (_, i) => !made[i]); return H.cut; },
    places: (p) => ({ fork: aside(p.out(SPRING.fork, [0, 0, 0.13])), tube: aside(p.out(SPRING.tube, [0, -0.095, 0])), eye: aside(p.out(SPRING.head, SEEN)) }),
  },
  crussolum: {
    long: 9, half: 4.5, from: -2.95, to: 3.05, near: 4.9, far: 18, deeper: 0.3, fine: [['leg', 2, 0.9], ['feeler', 1.5, 0.3], ['fangs', 2.8, 0.9]],
    lay(a) { a.length = 9; a.youth = 0; a.tuck = 0.5; a.place([0, -0.55, 0], [0.12, 0, 1], [0, 1, 0]); for (let i = 0; i < 24; i++) a.update(1 / 30, (p) => [p[0], -1.25, p[2]]); },
    cut: pieces, places: () => ({ leg: [PIECES.leg[0], PIECES.leg[1] + 0.4, PIECES.leg[2]], feeler: PIECES.feeler, fangs: [PIECES.fangs[0] + 0.25, PIECES.fangs[1] + 0.75, PIECES.fangs[2]] }),
  },
};
/** An animal laid as it will be found. */
export function laid(id: Buried, detail: number): RhynieAnimal { const a = rhynie(id, 1, detail).animal(); detailOf.set(a.pose.shape, detail); SPECIMENS[id].lay(a); return a; }

/** What lies between two depths: a triangle cut down to that layer, as points of a flat outline. */
export function between(t: ArrayLike<number>, i: number, lo: number, hi: number): number[] {
  let p: number[] = [t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], t[i + 6], t[i + 7], t[i + 8]];
  for (const [z, s] of [[lo, 1], [hi, -1]]) { const o: number[] = []; for (let k = 0; k < p.length; k += 3) { const m = (k + 3) % p.length, a = (p[k + 2] - z) * s, b = (p[m + 2] - z) * s; if (a >= 0) o.push(p[k], p[k + 1], p[k + 2]); if (a >= 0 !== b >= 0) { const u = a / (a - b); o.push(lerp(p[k], p[m], u), lerp(p[k + 1], p[m + 1], u), z); } } p = o; if (!p.length) break; } return p;
}
/** The outline round a handful of points. */
export function hull(p: [number, number][]): [number, number][] { const q = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: [number, number][]) => { const o: [number, number][] = []; for (const v of l) { while (o.length > 1) { const [a, b] = [o[o.length - 2], o[o.length - 1]]; if ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0]) > 0) break; o.pop(); } o.push(v); } o.pop(); return o; }; return [...half(q), ...half(q.reverse())]; }
