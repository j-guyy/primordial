import assert from 'node:assert/strict';
import test from 'node:test';
import { crater } from '../src/creature/iowa.ts';
import { Kit, type P3 } from '../src/creature/kit.ts';
import { pentecopterusAnimal, type PentecopterusBody as Living } from '../src/creature/pentecopterus.ts';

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
