import assert from 'node:assert/strict';
import test from 'node:test';
import { JogginsMotes, MOTES } from '../src/world/joggins-motes.ts';

function sample(eye: { x: number; y: number; z: number }, t: number, light = 1) {
  const points: number[][] = [];
  let sent = 0;
  new JogginsMotes().draw({
    add(x, y, z, size, _color, alpha) {
      if (alpha >= 0.006) points.push([x, y, z, size, alpha]);
    },
    send() { sent++; },
  }, eye, t, light);
  assert.equal(sent, 1);
  return points;
}

test('the forest flecks vanish underwater and in the dark, and clear their previous batch', () => {
  const eye = { x: 0, y: 35, z: 0 };
  assert.equal(sample(eye, 12, 0).length, 0);
  assert.equal(sample({ ...eye, y: -2 }, 12).length, 0);
  for (const t of [0, 12, 3600]) {
    const points = sample(eye, t);
    assert.ok(points.length > 40 && points.length < MOTES);
    for (const [x, y, z, size, alpha] of points) {
      assert.ok(y > 2 && Math.hypot(x, y - eye.y, z) < 170);
      assert.ok(size > 0 && size < 0.55 && alpha <= 0.57);
    }
  }
});

test('nearby flecks keep their world positions when the player moves', () => {
  const eye = { x: -320, y: 40, z: 220 }, a = sample(eye, 132), b = sample({ ...eye, x: -300 }, 132);
  const close = a.filter(([x, y, z]) => Math.hypot(x - eye.x, y - eye.y, z - eye.z) < 80);
  assert.ok(close.length > 0);
  for (const [x, y, z] of close) assert.ok(b.some(([i, j, k]) => Math.hypot(i - x, j - y, k - z) < 1e-8));
});
