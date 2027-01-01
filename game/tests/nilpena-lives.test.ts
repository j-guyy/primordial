import assert from 'node:assert/strict';
import test from 'node:test';
import { rake } from './rake-player.ts';
import { taste } from './taste-player.ts';

test('Kimberella: a careful life grows up and climbs out of the sand, and one key never does', () => {
  for (const seed of [1, 2]) { const T = rake('careful', seed, 700); assert.ok(T.done, `seed ${seed} never finished: ${T.ends.join(' ')}`); assert.ok(T.t > 120 && T.t < 420, `took ${T.t} s`); assert.ok(T.deaths <= 2, `${T.deaths} deaths`); }
  for (const style of ['hold', 'mash'] as const) assert.ok(!rake(style, 3, 400).done, `${style} finished a life`);
  assert.ok(rake('careless', 1, 500).deaths > 0, 'a careless life was never in danger');
});
test('Ikaria: a careful life grows up and leaves the feast in time, and one key never does', () => {
  for (const seed of [1, 2]) { const T = taste('careful', seed, 700); assert.ok(T.done, `seed ${seed} never finished: ${T.ends.join(' ')}`); assert.ok(T.t > 120 && T.t < 420, `took ${T.t} s`); assert.ok(T.deaths <= 2, `${T.deaths} deaths`); }
  for (const style of ['hold', 'mash'] as const) assert.ok(!taste(style, 3, 400).done, `${style} finished a life`);
  assert.ok(taste('careless', 1, 500).deaths > 0, 'a careless life was never in danger');
});
