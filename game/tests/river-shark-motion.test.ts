import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three/webgpu';
import { Fish, FishHide } from '../src/creature/greenland-fish.ts';

const hide = new FishHide('orthacanthus', 0.4);
const shark = () => new Fish(hide, 'orthacanthus');
function local(f: Fish, name: string) {
  const i = hide.id(name);
  return f.stance.turn[hide.bones[i].parent].clone().invert().multiply(f.stance.turn[i]);
}

for (const fps of [24, 60, 120]) {
  test('the shoulders steer before the tail at ' + fps + ' fps', () => {
    const straight = shark(), turning = shark();
    for (let i = 0; i < fps / 6; i++) {
      straight.update(1 / fps, { speed: 1 });
      turning.update(1 / fps, { speed: 1, turn: 1.5 });
    }
    const change = (n: string) => local(straight, n).angleTo(local(turning, n));
    assert.ok(change('back0') > change('back7') * 1.5);
    assert.ok(change('back7') > 0);
    turning.stance.finish();
    assert.ok(turning.stance.rows.every(Number.isFinite));
  });
}

test('both front fins spread as the river shark brakes', () => {
  const coast = shark(), cruise = shark();
  for (let i = 0; i < 75; i++) {
    coast.update(1 / 60, { speed: i < 60 ? 1.5 : 0 });
    cruise.update(1 / 60, { speed: 1.5 });
  }
  for (const side of [1, -1]) {
    const x = (f: Fish) => new Vector3(side * 0.72, -0.34, -0.6)
      .applyQuaternion(local(f, side > 0 ? 'oar0L' : 'oar0R')).x * side;
    assert.ok(x(coast) > x(cruise) + 0.1);
  }
});

test('a limp shark stops beating its tail and a reused body forgets the last turn', () => {
  const f = shark();
  for (let i = 0; i < 60; i++) f.update(1 / 60, { speed: 2, turn: 1.5, jaw: 1 });
  for (let i = 0; i < 180; i++) f.update(1 / 60, { speed: 0, limp: true });
  const tail = local(f, 'back7');
  f.update(0.2, { speed: 0, limp: true });
  assert.ok(tail.angleTo(local(f, 'back7')) < 0.00001);
  f.resetMotion();
  const fresh = shark();
  for (const a of [f, fresh]) a.update(1 / 60, { speed: 0.2 });
  assert.ok(local(f, 'back7').angleTo(local(fresh, 'back7')) < 1e-6);
});
