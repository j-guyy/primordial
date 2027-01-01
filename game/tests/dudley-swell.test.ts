import assert from 'node:assert/strict';
import test from 'node:test';
import { flowAt, liftAt, PERIOD, swellFront } from '../src/game/dudley.ts';

test('the far side lifts before the current reaches the animal, in both directions', () => {
  for (const turn of [0, PERIOD / 2, PERIOD, 1.5 * PERIOD]) {
    const front = swellFront(turn - 0.615);
    assert.equal(flowAt(turn - 0.615), 0);
    assert.equal(front.direction, Math.sign(flowAt(turn + 0.1)));
    assert.equal(liftAt(front.seconds, 0.75), 1);
    assert.equal(liftAt(front.seconds, 0), 0);
    assert.equal(liftAt(front.seconds, -0.75), 0);
    assert.equal(liftAt(swellFront(turn).seconds, 0), 1);
    assert.equal(liftAt(swellFront(turn + 0.615).seconds, -0.75), 1);
    assert.ok(front.rumble > 0 && front.rumble < 1);
  }
});

test('the warning clears between pushes and can be sampled at any frame rate', () => {
  for (const fps of [24, 30, 60, 120]) {
    let peaks = 0, high = false;
    for (let i = 0; i < PERIOD * fps; i++) {
      const f = swellFront(i / fps + 1);
      if (f.rumble > 0.95 && !high) peaks++;
      high = f.rumble > 0.95;
      assert.ok(f.rumble >= 0 && f.rumble <= 1);
      if (Math.abs(f.seconds) > 1.55) assert.equal(liftAt(f.seconds, 1.3), 0);
    }
    assert.equal(peaks, 2);
  }
});
