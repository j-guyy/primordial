import test from 'node:test';
import assert from 'node:assert/strict';
import { ReefAlarm } from '../src/game/reef-alarm.ts';

test('low breath sounds at equal intervals across frame rates', () => {
  for (const fps of [24, 30, 60, 120]) {
    const a = new ReefAlarm();
    const beats = [];
    for (let i = 1; i <= fps * 4; i++) if (a.tick(1 / fps, true, 0.35)) beats.push(i / fps);
    assert.deepEqual(beats, [2/3, 4/3, 2, 8/3, 10/3, 4]);
  }
});
test('surfacing and restarting clear the alarm, and stalled frames do not queue sounds', () => {
  const a = new ReefAlarm();
  assert.ok(!a.tick(0.6, true, 0.4));
  assert.ok(!a.tick(0, true, 0.4));
  assert.ok(!a.tick(1, false, 0.4));
  assert.ok(!a.tick(0.4, true, 0.4));
  a.reset();
  assert.ok(!a.tick(0.3, true, 0.4));
  assert.ok(a.tick(4, true, 0.4));
  assert.ok(!a.tick(0.01, true, 0.4));
  assert.ok(!a.tick(1, true, 0.5));
});
