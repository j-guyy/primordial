import test from 'node:test';
import assert from 'node:assert/strict';
import { BIG, drifted, HOME, SMALL } from '../src/world/bounds.ts';
import { Hunter } from '../src/game/hunter.ts';
import { Raptor } from '../src/game/raptor.ts';
import { rng } from '../src/core/noise.ts';

test('the current turns every animal back before the edge, and never touches one further in', () => {
  assert.equal(drifted(100, SMALL, 56, 16, 1), 100);
  for (const [edge, strength, speed] of [[SMALL, 16, 7.4], [SMALL, 16, 11], [BIG, 85, 60]]) for (const dt of [1 / 144, 1 / 60, 0.05]) {
    let d = edge - 150; for (let t = 0; t < 60; t += dt) d = drifted(d + speed * dt, edge, edge * 0.14, strength, dt);
    assert.ok(d < edge - 2 && d > edge * 0.86, `swimming out at ${speed} ended at ${d}`);
    const stopped = d; for (let t = 0; t < 5; t += dt) d = drifted(d, edge, edge * 0.14, strength, dt); assert.ok(d < stopped - 3, 'carried back once it stops');
  }
});

test('hunters stay around the player wherever it goes, and inside the sea', () => {
  for (const [x, z] of [[0, 0], [250, -200], [390, 0]]) {
    const h = new Hunter(rng(3)), p = { x, z, altitude: 0, length: 5, speed: 0, digging: false, hidden: true, soft: false, wanted: false }, self = { x: x * 0.8, z: z * 0.8, yaw: 0, half: 6.5, radius: 2.7 }; h.begin(self.x, self.z);
    for (let t = 0; t < 600; t += 0.1) { const o = h.update(0.1, self, p, []); self.x += o.x * 0.31; self.z += o.z * 0.31; if (o.x || o.z) self.yaw = Math.atan2(o.x, o.z); assert.ok(Math.hypot(self.x, self.z) < HOME + 5); }
    assert.ok(Math.hypot(self.x - x, self.z - z) < 125);
    const m = new Raptor(rng(5)), b = { x: x * 0.9, y: 24, z: z * 0.9, yaw: 0, length: 30, floor: 0 }; m.begin();
    for (let t = 0; t < 300; t += 0.1) { const w = m.update(0.1, b, { x, y: 2, z, speed: 3, hidden: true, sheltered: true, wanted: true }); if (w.x || w.z) b.yaw = Math.atan2(w.x, w.z); b.x += w.x * 2.1; b.z += w.z * 2.1; }
    assert.ok(Math.hypot(b.x - x, b.z - z) < 400);
  }
});
