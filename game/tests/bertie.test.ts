import assert from 'node:assert/strict';
import test from 'node:test';
import { bertieIds, bertieAnimal, type Living } from '../src/creature/bertie.ts';
import type { P3 } from '../src/creature/kit.ts';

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
/** Spots evenly over a triangle, `n` to a side: enough of them that a large one leaves no gaps. */
const spread = new Map<number, number[][]>(), spots = (n: number) => { let s = spread.get(n); if (!s) { s = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) s.push([i / n, j / n]); spread.set(n, s); } return s; };
/** How far limbs come up through the shell, seen from above: the worst height over the back and the bone that did it. */
function through(a: Living, shell: Set<number>): { high: number; bone: number } {
  const { p, bone } = corners(a), top = new Map<number, number>(), index = a.pose.shape.geometry.index!.array;
  const mark = (x: number, y: number, z: number) => { const k = key(x, z); if (y > (top.get(k) ?? -9)) top.set(k, y); };
  for (let i = 0; i < index.length; i += 3) { const A = index[i], B = index[i + 1], C = index[i + 2]; if (!shell.has(bone[A])) continue; const side = (a: number, b: number) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]); for (const [u, v] of spots(Math.max(2, Math.ceil(Math.max(side(A, B), side(B, C), side(C, A)) / CELL / 0.6)))) { const q = (c: number) => p[A * 3 + c] * (1 - u - v) + p[B * 3 + c] * u + p[C * 3 + c] * v; mark(q(0), q(1), q(2)); } }
  let high = -9, worst = -1; for (let i = 0; i < bone.length; i++) if (!shell.has(bone[i])) { const k = key(p[i * 3], p[i * 3 + 2]), t = top.get(k); if (t !== undefined && [1, -1, 1000, -1000].every((d) => top.has(k + d)) /* the very rim says nothing */ && p[i * 3 + 1] - t > high) { high = p[i * 3 + 1] - t; worst = bone[i]; } }
  return { high, bone: worst };
}
interface Move { speed: number; swim: number; turn?: number; feed?: number; reach?: number }
const MOVES: Move[] = [{ speed: 0, swim: 0 }, { speed: 0.4, swim: 0 }, { speed: 1.6, swim: 0, turn: 1.2 }, { speed: 0, swim: 0, feed: 1 }, { speed: 0.3, swim: 1 }, { speed: 2.6, swim: 1, turn: -1.2 }, { speed: 1, swim: 1, reach: 1 }];
/** Moves an animal for a while and looks at it now and then. */
function act(a: Living, m: Move, look: (t: number) => void, seconds = 3): void {
  a.length = 10; a.place(0, a.ride * 10, 0, 0.4); Object.assign(a, { swim: m.swim, feed: m.feed ?? 0, reach: m.reach ?? 0 });
  for (let i = 0; i < seconds * 60; i++) { a.yaw += (m.turn ?? 0) / 60; a.x += (Math.sin(a.yaw) * m.speed * 10) / 60; a.z += (Math.cos(a.yaw) * m.speed * 10) / 60; if (m.swim) a.y = a.ride * 10 + 4; a.update(1 / 60, () => 0); if (i > 60 && i % 9 === 0) look(i / 60); }
}

for (const id of bertieIds) test(`${id}: whole, with sound normals, young and grown`, () => {
  const g = bertieAnimal(id, 1).pose.shape.geometry, n = g.attributes.normal; let bad = 0; assert.ok([...g.attributes.position.array, ...g.attributes.aYoung.array].every(Number.isFinite)); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`);
});
for (const id of bertieIds) test(`${id}: no limb comes up through its shell, at any age, however it moves`, () => {
  for (const youth of [0, 0.5, 1]) for (const m of MOVES) { const a = bertieAnimal(id, 0.6); a.youth = youth; let worst = { high: -9, bone: -1 }, when = 0; act(a, m, (t) => { const w = through(a, new Set(a.shell)); if (w.high > worst.high) { worst = w; when = t; } }); assert.ok(worst.high < 0.002, `youth ${youth}, ${JSON.stringify(m)}: bone ${worst.bone} is ${worst.high.toFixed(4)} above the back at ${when.toFixed(1)} s`); }
});
for (const id of bertieIds) test(`${id}: it can be seen to move`, () => {
  for (const youth of [0, 1]) { const a = bertieAnimal(id, 0.4); a.youth = youth; let most = 0; const low: P3[] = [], high: P3[] = []; act(a, { speed: 1, swim: a.swims ? 1 : 0 }, () => { a.limbs.forEach((b, i) => { const q = a.pose.into(0, a.pose.out(b, [0, 0, 0])); low[i] = low[i] ? (low[i].map((v, c) => Math.min(v, q[c])) as P3) : q; high[i] = high[i] ? (high[i].map((v, c) => Math.max(v, q[c])) as P3) : q; }); }, 6 /* seconds, long enough for the slowest beat */); low.forEach((l, i) => { most = Math.max(most, Math.hypot(...l.map((v, c) => high[i][c] - v))); }); console.log(`# ${id}, youth ${youth}: ${most.toFixed(2)} lengths`); assert.ok(most > a.lively, `${most}`); }
});
