import assert from 'node:assert/strict';
import test from 'node:test';
import { Beast, BeastHide } from '../src/creature/redbed-beasts.ts';

const hide = new BeastHide('diplocaulus', 0.4);
const flat = () => 0;
const at = { x: 0, y: -32, z: 0, yaw: 0 };
const step = (b: Beast, dt: number, dig: number) => b.update(dt, { land: 0, brace: 1, speed: 0.5, at, dig }, flat);
const offset = (b: Beast, limb: string) => b.stance.at[hide.id(limb + '2')].z - b.stance.at[hide.id(limb + '0')].z;

for (const fps of [24, 60, 120]) test('forelimbs alternate below the mud without displacing the hips at ' + fps + ' fps', () => {
  const b = new Beast(hide);
  b.stance.length = 90;
  let left = false, right = false;
  for (let i = 0; i < fps * 2; i++) {
    step(b, 1 / fps, 1);
    const diff = offset(b, 'armL') - offset(b, 'armR');
    left ||= diff > 0.035;
    right ||= diff < -0.035;
    assert.ok(Math.abs(offset(b, 'legL') - offset(b, 'legR')) < 0.001);
    assert.ok(Math.abs(b.stance.place.y - at.y) < 0.001);
    b.stance.finish();
    assert.ok(b.stance.rows.every(Number.isFinite));
  }
  assert.ok(left && right);
  assert.equal(b.prints.length, 0);
});

test('holding still stops digging and releasing the bed restores the swim stroke', () => {
  const b = new Beast(hide);
  for (let i = 0; i < 60; i++) step(b, 1 / 60, 1);
  for (let i = 0; i < 120; i++) step(b, 1 / 60, 0);
  assert.ok(Math.abs(offset(b, 'armL') - offset(b, 'armR')) < 0.0001);
  const tail = () => b.stance.turn[hide.id('tail6')].clone();
  const still = tail();
  for (let i = 0; i < 30; i++) step(b, 1 / 60, 0);
  assert.ok(still.angleTo(tail()) < 0.001);
  let swing = 0;
  for (let i = 0; i < 60; i++) {
    b.update(1 / 60, { land: 0, speed: 1 }, flat);
    swing = Math.max(swing, still.angleTo(tail()));
  }
  assert.ok(swing > 0.1);
});
