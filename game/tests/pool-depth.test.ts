import assert from 'node:assert/strict';
import test from 'node:test';
import { Basin, Roamer } from '../src/game/basin.ts';

const away = { x: 3000, y: 0, z: 3000, L: 90, yaw: 0, speed: 0, safe: true, hidden: false };

for (const fps of [24, 60, 120]) test('Eryops separate at the surface without sinking at ' + fps + ' fps', () => {
  const basin = new Basin(() => -150), [a, b] = basin.eryops;
  for (const e of [a, b]) Object.assign(e, { x: 0, z: 0, y: basin.level - e.L * 0.05, yaw: 0, afloat: true });
  for (let i = 0; i < fps / 2; i++) {
    basin.update(1 / fps, away);
    for (const e of [a, b]) {
      assert.ok(e.afloat);
      assert.equal(e.y, basin.level - e.L * 0.05);
    }
  }
  assert.ok(Math.abs(a.x - b.x) >= (a.L + b.L) * 0.19);
});

test('small depth variations do not repeatedly switch between swimming and walking', () => {
  const e = new Roamer('eryops', 100, { x: 0, z: 0 }, 1);
  for (const depth of [14, 12, 13, 12]) {
    e.support(() => -depth, 0, 1 / 60);
    assert.ok(e.afloat);
    assert.equal(e.y, -5);
  }
  e.support(() => -10, 0, 0);
  assert.ok(!e.afloat);
  assert.equal(e.y, -10);
  e.support(() => -12, 0, 0);
  assert.ok(!e.afloat);
});

test('a swimmer clears a rising bottom and keeps its depth over a drop', () => {
  const fish = new Roamer('diplocaulus', 100, { x: 0, z: 0 }, 1);
  fish.support(() => -200, 0, 1 / 60);
  fish.support(() => -20, 0, 0);
  assert.equal(fish.y, -15.5);
  fish.support(() => -200, 0, 0);
  assert.equal(fish.y, -15.5);
});

test('a wading Eryops blocks a swimmer at its feet but leaves a deeper swimmer alone', () => {
  for (const depth of [14, 200]) {
    const basin = new Basin(() => 58 - depth), e = basin.eryops[0], fish = basin.swimmers[0];
    Object.assign(e, { x: 0, z: 0, yaw: 0 });
    Object.assign(fish, { x: 0, z: 0, yaw: 0 });
    basin.update(1 / 60, away);
    const separation = Math.hypot(e.x - fish.x, e.z - fish.z);
    assert.ok(depth === 14 ? separation > 1 : separation < 0.5);
  }
});

test('a new season places swimmers at their usual depth immediately', () => {
  const basin = new Basin(() => -150);
  for (const fish of basin.swimmers) { fish.afloat = true; fish.y = -150; }
  basin.season(0);
  for (const fish of basin.swimmers) {
    assert.ok(fish.afloat);
    assert.equal(fish.y, -150 + fish.L * 0.3);
  }
});
