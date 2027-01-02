import test from 'node:test';
import assert from 'node:assert/strict';
import { Trail, WAY } from '../src/game/last-trail.ts';
import { Valley } from '../src/game/valley.ts';
import { karoo } from '../src/game/karoo.ts';

test('a missed charge offers one bite and never stays green through another charge or restart', () => {
  const t = new Trail(new Valley(karoo, 3), karoo);
  const me = { x: 9000, y: 0, z: 9000, yaw: 0, L: 90, speed: 0, crouch: 0, tall: 40, safe: true, hidden: false };
  t.leg = WAY.length;
  t.begin();
  function miss() {
    t.mood = 'charge';
    assert.ok(!t.vulnerable);
    t.timer = 0.01;
    t.update(0.02, me);
    assert.ok(t.vulnerable);
  }
  miss();
  for (let i = 0; i < 103; i++) t.update(1 / 30, me);
  assert.ok(!t.open && !t.vulnerable);
  assert.equal(t.bite(t.prey, 90), 'early');
  miss();
  assert.equal(t.bite(t.prey, 90), 'hit');
  assert.ok(!t.vulnerable);
  assert.equal(t.bite(t.prey, 90), 'none');
  miss();
  t.begin();
  assert.ok(!t.open && !t.vulnerable);
});
