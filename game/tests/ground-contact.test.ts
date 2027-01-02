import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRoom } from '../src/game/ground-contact.ts';
import { Basin } from '../src/game/basin.ts';
import { Valley } from '../src/game/valley.ts';
import { karoo } from '../src/game/karoo.ts';

const body = (x: number, z: number, yaw = 0) => ({ x, z, yaw, L: 100 });

test('opposing shoulders stop before the trunk circles touch, leaving the jaws free', () => {
  const a = body(0, 0), b = body(0, 62, Math.PI);
  assert.ok(makeRoom(a, b, true));
  assert.ok(b.z - a.z >= 65 && b.z - a.z < 92);
  assert.equal(b.z, 62);
  assert.equal(a.yaw, 0);
});

test('a player slides along the flank and does not force a large animal aside', () => {
  const a = body(23, 7, -Math.PI / 2), b = body(0, 0);
  for (let i = 0; i < 10; i++) makeRoom(a, b, true);
  assert.deepEqual(b, body(0, 0));
  assert.ok(a.x > 23);
});

test('a coincident spawn separates without NaNs or a jump', () => {
  const a = body(0, 0), b = body(0, 0);
  for (let i = 0; i < 6; i++) {
    const x = a.x;
    makeRoom(a, b);
    assert.ok(Math.abs(x - a.x) <= 12.001);
  }
  assert.ok(a.x - b.x >= 39.99);
});

test('both valleys separate overlapping neighbours including the small Texas hunter', () => {
  const texas = new Basin(), kar = new Valley(karoo, 3);
  const me = { x: 9000, y: 0, z: 9000, yaw: 0, L: 90, speed: 0, crouch: 0, tall: 40, safe: true, hidden: false };
  for (const [world, a, b] of [[texas, texas.lizard.body, texas.adults[0].body], [kar, kar.herd[0], kar.herd[1]]] as const) {
    a.x = b.x; a.z = b.z; a.yaw = b.yaw;
    for (let i = 0; i < 4; i++) world.update(1 / 30, me);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (a.L + b.L) * 0.14);
  }
});

test('Texas pool swimmers at the same depth yield even from a coincident spawn', () => {
  const basin = new Basin(() => -300);
  const [a, b] = basin.swimmers;
  Object.assign(b, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, L: a.L });
  const me = { x: 9000, y: 0, z: 9000, yaw: 0, L: 90, speed: 0, safe: true, hidden: false };
  for (let i = 0; i < 10; i++) basin.update(1 / 30, me);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.L * 0.25);
});
