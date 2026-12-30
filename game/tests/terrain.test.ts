import test from 'node:test';
import assert from 'node:assert/strict';
import { baseHeight, BURGESS, Terrain, type Floor } from '../src/world/terrain.ts';

const WIDE: Floor = { ...BURGESS, size: 80, cells: 160, deep: 3, heap: 1, span: 1100, coarse: 20 };

test('the detailed ground follows the player over a wide floor, and a furrow is still there on the way back', () => {
  const t = new Terrain(16, WIDE); const flat = t.height(3, 4);
  for (let i = 0; i < 30; i++) t.dig(3, 4, 4, 0.1); const dug = t.height(3, 4); assert.ok(dug < flat - 1.5); assert.ok(t.depth(3, 4) > 1.5);
  // Out by a crooked way, checking that what is drawn matches what is walked on.
  for (let i = 0; i <= 260; i++) { const x = i * 0.9, z = Math.sin(i / 25) * 60; t.follow(x, z); assert.ok(Math.abs(t.height(x, z) - baseHeight(x, z)) < 0.4 || Math.hypot(x - 3, z - 4) < 9, `step ${i}`); }
  const near = t.mesh.children[0] as any, p = near.geometry.attributes.position, fresh = new Terrain(16, WIDE); fresh.follow(260 * 0.9, Math.sin(260 / 25) * 60);
  assert.ok(near.position.x > 200);
  for (let n = 0; n < p.count; n += 97) { const x = p.getX(n) + near.position.x, z = p.getZ(n) + near.position.z; assert.ok(Math.abs(p.getY(n) - baseHeight(x, z)) < 1e-3, `vertex ${n}`); }
  t.follow(-500, 0); t.follow(3, 4); assert.ok(Math.abs(t.height(3, 4) - dug) < 1e-3); assert.ok(Math.abs(t.depth(3, 4) - (flat - dug)) < 0.2);
  const big = new Terrain(16), start = performance.now(); for (let i = 0; i < 20; i++) big.follow(i * 9, 0); assert.ok((performance.now() - start) / 20 < 60, `${(performance.now() - start) / 20} ms`); console.log('ms a slide', ((performance.now() - start) / 20).toFixed(1));
});
