import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JOINED, LAST, middle, half, PARTED, POOLS, redbed } from '../src/game/redbed.ts';
import { play } from './last-pool-player.ts';

/** The deepest way through between two pools: how high its shallowest place stands. */
function sill(a: { x: number; z: number }, b: { x: number; z: number }): number {
  const S = 60, key = (i: number, j: number) => i * 1000 + j, best = new Map<number, number>(), open: [number, number, number][] = [[redbed(a.x, a.z), 0, 0]];
  while (open.length) { open.sort((p, q) => q[0] - p[0]); const [h, i, j] = open.pop()!, k = key(i, j); if (best.has(k)) continue; best.set(k, h); const x = a.x + i * S, z = a.z + j * S; if (Math.hypot(x - b.x, z - b.z) < S) return h; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u * S, Z = z + v * S; if (Math.abs(X) < 2400 && Math.abs(Z) < 3000 && !best.has(key(i + u, j + v))) open.push([Math.max(h, redbed(X, Z)), i + u, j + v]); } } return 1e9;
}
test('one sinking water joins all pools, then parts them, then leaves one', () => {
  for (const p of POOLS.slice(1)) { const s = sill(POOLS[0], p); assert.ok(s < JOINED - 4, `${p.id} is cut off at ${s}`); assert.ok(s > PARTED, `${p.id} stays joined at ${s}`); }
  assert.ok(redbed(POOLS[0].x, POOLS[0].z) < LAST - 60); for (const p of POOLS.slice(1)) assert.ok(redbed(p.x, p.z) > LAST); for (const z of [-2000, 0, 2000]) for (const s of [-1, 1]) assert.ok(redbed(middle(z) + s * (half(z) + 120), z) > JOINED + 20);
});
for (const how of ['careful', 'clumsy'] as const) test(`a ${how} player lives the whole life of Dimetrodon`, () => { for (const s of [0, 1, 2, 3]) { const r = play(s, how, 2, 700); assert.ok(r.done, `size ${s}: ${JSON.stringify(r.said)}`); assert.ok(r.deaths < 4); } });
test('keys held or mashed never grow it up', () => { for (const s of [0, 1, 2]) for (const how of ['hold', 'mash'] as const) assert.equal(play(s, how, 1, 90).done, false, `${how} at size ${s}`); });
test('pulling without a break never brings anybody out of the mud', () => { const r = play(1, 'careless', 1, 150); assert.equal(r.done, false); assert.ok(r.said.slipped! > 5); });
