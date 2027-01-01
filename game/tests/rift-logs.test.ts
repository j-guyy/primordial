import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEDS, BOULDERS, footing, inTrunk, LOG, roundTrunks, TRUNKS } from '../src/game/rift-logs.ts';
import { around, inland, rift, thick } from '../src/game/rift.ts';

test('the fallen trunks lie on the ground, clear of the trees, the beds of pebbles and the shore that Thadeosaurus runs along', () => {
  assert.ok(TRUNKS.length > 80, `${TRUNKS.length} trunks`);
  for (const t of TRUNKS) {
    for (const b of BEDS) assert.ok(Math.hypot(b.x - t.x, b.z - t.z) > b.r, 'on a bed'); assert.ok(Math.hypot(LOG.x - t.x, LOG.z - t.z) > 500, 'on the old log');
    for (const q of [-0.45, 0, 0.45]) { const x = t.x + Math.sin(t.yaw) * t.size * q, z = t.z + Math.cos(t.yaw) * t.size * q; if (x > -2600 && x < 3200) assert.ok(Math.abs(inland(x, z)) > 100, 'across the running shore'); for (const o of around(x, z, 90)) assert.ok(Math.hypot(o.x - x, o.z - z) > thick(o, 20), 'through a tree'); }
  }
});
test('nobody swims into a trunk or a boulder, and who walks climbs over', () => {
  let met = 0; for (const t of TRUNKS) for (const q of [-0.4, -0.1, 0.2, 0.4]) { const o = { x: t.x + Math.sin(t.yaw) * t.size * q, y: t.y + 0.02 * t.size + Math.sin(t.pitch) * t.size * q, z: t.z + Math.cos(t.yaw) * t.size * q }; if (!inTrunk(o.x, o.y, o.z)) continue; met++; for (let i = 0; i < 4; i++) roundTrunks(o, 2); assert.ok(!inTrunk(o.x, o.y, o.z, 1), 'still inside'); }
  assert.ok(met > 200, `${met} places inside`); for (const b of BOULDERS) { const o = { x: b.x + 1, y: b.y + 1, z: b.z }; assert.ok(inTrunk(o.x, o.y, o.z)); for (let i = 0; i < 4; i++) roundTrunks(o, 2); assert.ok(!inTrunk(o.x, o.y, o.z), 'in a boulder'); }
  for (let i = 0; i < 4000; i++) { const x = -6000 + 3 * i, z = -2000 + ((i * 377) % 4000); assert.ok(footing(x, z) >= rift(x, z) - 1e-6); }
});
