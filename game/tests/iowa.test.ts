import assert from 'node:assert/strict';
import test from 'node:test';
import { crater } from '../src/creature/iowa.ts';
import { Kit, type P3 } from '../src/creature/kit.ts';
import { pentecopterusAnimal, type PentecopterusBody as Living } from '../src/creature/pentecopterus.ts';

/** Animals start at a random moment of their stroke. Here that moment is always the same, so that a check passes or fails every time: `SEED=2` tries another. */
let seed = Number(process.env.SEED ?? 1); Math.random = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
/** Where every corner of an animal is, in the frame of its own body and in shares of its length. */
function corners(a: Living): { p: Float32Array; bone: Float32Array } {
  const g = a.pose.shape.geometry, p = g.attributes.position.array, d = g.attributes.aYoung.array, bone = g.attributes.aBone.array as Float32Array, W = a.pose.world, out = new Float32Array(p.length), y = a.youth;
  const s = W[0] ** 2 + W[4] ** 2 + W[8] ** 2;
  for (let i = 0; i < bone.length; i++) { const o = bone[i] * 12, v = [0, 1, 2].map((c) => p[i * 3 + c] + d[i * 3 + c] * y), w = [0, 1, 2].map((r) => W[o + r * 4] * v[0] + W[o + r * 4 + 1] * v[1] + W[o + r * 4 + 2] * v[2] + W[o + r * 4 + 3] - W[r * 4 + 3]); for (let c = 0; c < 3; c++) out[i * 3 + c] = (W[c] * w[0] + W[4 + c] * w[1] + W[8 + c] * w[2]) / s; }
  return { p: out, bone };
}
const CELL = 0.008, key = (x: number, z: number) => Math.round(x / CELL) * 1000 + Math.round(z / CELL);
const SPOTS = Array.from({ length: 28 }, (_, i) => { let r = 0, n = i; while (n > r) n -= ++r; return [n / 6, (r - n) / 6]; }); // evenly over a triangle
/** How far limbs come up through the shell, seen from above: the worst height over the back and the bone that did it. */
function through(a: Living, shell: Set<number>): { high: number; bone: number } {
  const { p, bone } = corners(a), top = new Map<number, number>(), index = a.pose.shape.geometry.index!.array;
  const mark = (x: number, y: number, z: number) => { const k = key(x, z); if (y > (top.get(k) ?? -9)) top.set(k, y); };
  for (let i = 0; i < index.length; i += 3) { const A = index[i], B = index[i + 1], C = index[i + 2]; if (!shell.has(bone[A])) continue; for (const [u, v] of SPOTS) { const q = (c: number) => p[A * 3 + c] * (1 - u - v) + p[B * 3 + c] * u + p[C * 3 + c] * v; mark(q(0), q(1), q(2)); } }
  let high = -9, worst = -1; for (let i = 0; i < bone.length; i++) if (!shell.has(bone[i])) { const k = key(p[i * 3], p[i * 3 + 2]), t = top.get(k); if (t !== undefined && [1, -1, 1000, -1000].every((d) => top.has(k + d)) /* the very rim says nothing */ && p[i * 3 + 1] - t > high) { high = p[i * 3 + 1] - t; worst = bone[i]; } }
  return { high, bone: worst };
}
interface Move { speed: number; swim: number; turn?: number; feed?: number; reach?: number; grip?: number }
const MOVES: Move[] = [{ speed: 0, swim: 0 }, { speed: 0.4, swim: 0 }, { speed: 1.6, swim: 0, turn: 1.2 }, { speed: 0, swim: 0, feed: 1 }, { speed: 0.3, swim: 1 }, { speed: 2.6, swim: 1, turn: -1.2 }, { speed: 1, swim: 1, reach: 1 }, { speed: 0, swim: 0, reach: 1 }, { speed: 0, swim: 0, grip: 1 }];
/** Moves an animal for a while and looks at it now and then. */
function act(a: Living, m: Move, look: (t: number) => void, seconds = 3): void {
  a.length = 10; a.place(0, a.ride * 10, 0, 0.4); Object.assign(a, { swim: m.swim, feed: m.feed ?? 0, reach: m.reach ?? 0, grip: m.grip ?? 0 });
  for (let i = 0; i < seconds * 60; i++) { a.yaw += (m.turn ?? 0) / 60; a.x += (Math.sin(a.yaw) * m.speed * 10) / 60; a.z += (Math.cos(a.yaw) * m.speed * 10) / 60; if (m.swim) a.y = a.ride * 10 + 4; a.update(1 / 60, () => 0); if (i > 60 && i % 9 === 0) look(i / 60); }
}


for (const id in crater) test(`${id}: whole, one length long, with sound normals`, () => {
  const g = crater[id].build(new Kit(1)).geometry(), n = g.attributes.normal, p = g.attributes.position; let bad = 0, far = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k);
  for (let i = 0; i < n.count; i++) { if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; far = Math.max(far, Math.abs(p.getZ(i))); } assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); assert.ok(far > 0.42 && far < 0.62, `${far}`);
});
test('pentecopterus: whole, with sound normals, young and grown', () => {
  const g = pentecopterusAnimal(1).pose.shape.geometry, n = g.attributes.normal; let bad = 0; assert.ok([...g.attributes.position.array, ...g.attributes.aYoung.array].every(Number.isFinite)); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`);
});
for (const youth of [0, 0.5, 1]) test(`pentecopterus, youth ${youth}: no limb comes up through its shell or down through the mud`, () => {
  for (const m of MOVES) { const a = pentecopterusAnimal(0.6); a.youth = youth; let worst = { high: -9, bone: -1 }, low = 9, deep = -1; act(a, m, () => { const w = through(a, new Set(a.shell)); if (w.high > worst.high) worst = w; const { p, bone } = corners(a); for (let i = 0; i < bone.length; i++) if (p[i * 3 + 1] < low) { low = p[i * 3 + 1]; deep = bone[i]; } }); assert.ok(worst.high < 0.002, `${JSON.stringify(m)}: bone ${worst.bone} is ${worst.high.toFixed(4)} above the back`); if (!m.swim && !m.feed && !m.grip) assert.ok(low > -a.ride - 0.016, `${JSON.stringify(m)}: bone ${deep} is ${(-a.ride - low).toFixed(3)} under the mud`); }
});
test('pentecopterus: its limbs can be seen to move', () => {
  for (const youth of [0, 1]) for (const m of [{ speed: 1, swim: 1 }, { speed: 0.4, swim: 0 }]) { const a = pentecopterusAnimal(0.4); a.youth = youth; let most = 0; const low: P3[] = [], high: P3[] = []; act(a, m, () => { a.limbs.forEach((b, i) => { const q = a.pose.into(0, a.pose.out(b, [0, 0, 0])); low[i] = low[i] ? (low[i].map((v, c) => Math.min(v, q[c])) as P3) : q; high[i] = high[i] ? (high[i].map((v, c) => Math.max(v, q[c])) as P3) : q; }); }); low.forEach((l, i) => { most = Math.max(most, Math.hypot(...l.map((v, c) => high[i][c] - v))); }); assert.ok(most > (m.swim ? 0.09 : 0.02), `${youth} ${JSON.stringify(m)} ${most}`); }
});

/** Where the graphics card puts every point of a creature from kit.ts that rows or walks (see `Flock`), as in herefordshire.test.ts. */
function posed(id: string, phase: number, act: number): { q: P3[]; limb: boolean[]; index: ArrayLike<number>; shell: number } {
  const g = crater[id].build(new Kit(1)).geometry(), h = crater[id].habit, walk = h.gait === 'walk', A = g.attributes, p = A.position, f = id === 'decoracaris' ? 1.3 : id === 'iosuperstes' ? 1.6 : 1, q: P3[] = [], limb: boolean[] = [], step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i) - A.aPivot.getX(i), p.getY(i) - A.aPivot.getY(i), p.getZ(i) - A.aPivot.getZ(i)], k = [A.aAxis.getX(i), A.aAxis.getY(i), A.aAxis.getZ(i)], w = A.aAxis.getW(i), flap = Math.abs(k[2]), away = Math.hypot(...v), beat = phase - A.aPivot.getW(i) * (walk ? 1 : flap * 2 - 1) - (away / (away + 0.25)) * (walk ? 0.3 : 1.25), swift = Math.cos(beat);
    const turn = w * Math.sin(beat) * (1 + swift * (walk ? -0.42 : 0.4) * (1 - flap) - swift * 0.25 * flap) + A.aMove.getX(i) * act, c = Math.cos(turn), s = Math.sin(turn), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c), fold = 1 - Math.max(0, -swift) * step(walk ? 0.19 : 0.26, walk ? 0.24 : 0.4, Math.abs(w)) * (1 - flap) * (walk ? 0.16 : 0.24);
    q.push([0, 1, 2].map((j) => [A.aPivot.getX(i), A.aPivot.getY(i), A.aPivot.getZ(i)][j] + (v[j] * c + (k[(j + 1) % 3] * v[(j + 2) % 3] - k[(j + 2) % 3] * v[(j + 1) % 3]) * s + k[j] * d) * fold) as P3); limb.push(Math.abs(w) > 0.01);
  }
  return { q, limb, index: g.index!.array, shell: 2 * (Math.round(22 * f) + 1) * (Math.round(48 * f) + 1) };
}
for (const id of ['decoracaris', 'ceratiocaris', 'iosuperstes', 'leperditicopid']) test(`${id}: no limb passes through its shell`, () => {
    for (const act of [0, 0.5, 1]) for (let n = 0; n < 6; n++) {
    const { q, limb, index, shell } = posed(id, (n / 6) * Math.PI * 2, act), grid = new Map<string, number>(), key = (y: number, z: number, x: number) => `${Math.round(y / 0.012)},${Math.round(z / 0.012)},${x < 0}`; assert.ok(limb.slice(0, shell).every((l) => !l) );
    for (let t = 0; t < index.length; t += 3) if (index[t] < shell) for (const [u, v] of SPOTS) { const at = (c: number) => q[index[t]][c] * (1 - u - v) + q[index[t + 1]][c] * u + q[index[t + 2]][c] * v, k = key(at(1), at(2), at(0)); grid.set(k, Math.max(grid.get(k) ?? 0, Math.abs(at(0)))); }
    const side = (p: P3) => { const w = grid.get(key(p[1], p[2], p[0])); return w === undefined ? 0 : Math.abs(p[0]) > w + 0.006 ? 1 : Math.abs(p[0]) < w - 0.006 ? -1 : 0; }; let through = 0, where: P3 = [0, 0, 0];
    for (let i = shell; i < q.length; i++) if (side(q[i]) > 0 && q[i][2] > -0.07 - (id === 'ceratiocaris' ? 0 : 1) /* its tail comes out behind */) { through++; where = q[i]; } if (process.env.SHOW) console.log('#', id, act, n, through, where.map((x) => x.toFixed(2)).join(' ')); assert.ok(process.env.SHOW || through <= 6, `${through} points stand out of its shell, one at ${where.map((x) => x.toFixed(2))}`);
  }
});
