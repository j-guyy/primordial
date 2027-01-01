import assert from 'node:assert/strict';
import test from 'node:test';
import { GreenlandTracks, HANDS } from '../src/game/greenland-tracks.ts';

test('a haul plants two hands ahead and the returning river covers each separately', () => {
  const tracks = new GreenlandTracks();
  tracks.plant(0, 0, 0, 100, -20, x => x);
  assert.deepEqual(tracks.marks.map(m => [m.x, m.z]), [[-13, 27], [13, 27]]);
  tracks.update(1, 0);
  assert.deepEqual(tracks.marks.map(m => m.x), [13]);
  tracks.update(1, 13);
  tracks.update(1, -20);
  assert.equal(tracks.marks.length, 0);
});

test('no prints underwater and no unbounded trail on a dry bank', () => {
  const tracks = new GreenlandTracks();
  tracks.plant(0, 0, 0, 50, 1, () => 0);
  assert.equal(tracks.marks.length, 0);
  for (let i = 0; i < 50; i++) tracks.plant(i, 0, Math.PI / 2, 50, -1, () => 0);
  assert.equal(tracks.marks.length, HANDS);
  assert.ok(tracks.marks.every(m => m.x > 49));
  tracks.update(24, -1);
  assert.equal(tracks.marks.length, 0);
});
