import test from 'node:test';
import assert from 'node:assert/strict';
import { closeMiss, inGrasp } from '../src/game/raptor.ts';
import { crossings, flood, shellRock, wormDepth } from '../src/ui/sea-changes.ts';

test('the sand rings mark entries and exits along the whole worm track', () => {
  for (const seed of [0, 1.2, 4.8, 8.99]) for (const pace of [0.9, 1.4]) {
    const holes = crossings(seed, pace, 21);
    assert.ok(holes.length >= 3);
    for (const d of holes) {
      assert.ok(d >= 0 && d / pace <= 21);
      assert.ok(Math.abs(wormDepth(d, seed)) < 1e-10);
    }
    for (let i = 1; i < holes.length; i++) assert.ok(holes[i] - holes[i - 1] > 4);
  }
});

test('a close miss is distinct from a bite, a distant pass or a hunt for other prey', () => {
  const b = { x: 0, y: 3, z: 0, yaw: 0, length: 30, floor: 0 };
  const p = { x: 5, y: 2, z: 18, speed: 5, wanted: true, hidden: false, sheltered: false };
  assert.ok(!inGrasp(b, p.x, p.y, p.z));
  assert.ok(closeMiss(b, p, true, false, false));
  for (const change of [{ hidden: true }, { sheltered: true }, { wanted: false }, { x: 10 }, { z: -18 }])
    assert.ok(!closeMiss(b, { ...p, ...change }, true, false, false));
  assert.ok(!closeMiss(b, p, false, false, false));
  assert.ok(!closeMiss(b, p, true, true, false));
  assert.ok(!closeMiss(b, { ...p, x: 0 }, true, false, true));
});

test('Ohio returns to the exposed bed and floods before the last lilies collapse', () => {
  assert.deepEqual(flood(0), { sea: -1.9, dry: 1, move: 0, collapse: 0 });
  for (let i = 1; i <= 280; i++) assert.ok(flood(i / 10).sea >= flood((i - 1) / 10).sea);
  assert.ok(flood(4.5).sea > 14);
  assert.equal(flood(10).sea, 400);
  assert.equal(flood(10).dry, 0);
});

test('shell motion is quiet in a safe cloud and travels vertically through a threatened one', () => {
  assert.equal(Math.abs(shellRock(0.3, -60, 1)), 0);
  assert.ok(Math.abs(shellRock(1, 0, Math.PI / 12) - 0.48) < 1e-9);
  assert.ok(shellRock(1, -70, Math.PI / 12) < 0);
});
