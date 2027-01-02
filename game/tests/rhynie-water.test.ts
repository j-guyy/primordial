import test from 'node:test';
import assert from 'node:assert/strict';
import { waterCue, seekWater } from '../src/game/rhynie-water.ts';

test('the water hint only promises navigation when a destination is available', () => {
  const dry = { water: 0.2, hidden: false, drinks: false };
  assert.ok(seekWater(dry, false));
  assert.match(waterCue(dry, true, false), /arrow/);
  assert.doesNotMatch(waterCue(dry, false, false), /arrow|ring/);
  assert.equal(waterCue(dry, true, true), '');
  assert.ok(!seekWater(dry, true));
  const hiding = { ...dry, hidden: true };
  assert.ok(!seekWater(hiding, false));
  assert.match(waterCue(hiding, true, false), /litter/);
  for (const water of [0.1, 0.31, 0.9]) {
    const drinking = { ...dry, water, drinks: true };
    assert.ok(!seekWater(drinking, false));
    assert.match(waterCue(drinking, true, false), /Drinking/);
  }
  assert.equal(waterCue({ ...dry, water: 0.4 }, true, false), '');
});
