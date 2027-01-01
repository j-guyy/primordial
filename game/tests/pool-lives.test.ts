import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playFlat } from './diplocaulus-player.ts';
import { playShark } from './orthacanthus-player.ts';

for (const [name, play] of [['Diplocaulus', playFlat], ['Orthacanthus', playShark]] as const) {
  for (const stage of [0, 1, 2, 3]) test(`${name}, size ${stage}: a careful and a clumsy player get through, and nobody does by holding keys down`, () => {
    for (const how of ['careful', 'clumsy'] as const) { const r = play(stage, how, 1, 240); assert.ok(r.done, `${how}: ${JSON.stringify({ t: r.t, deaths: r.deaths, food: r.food })}`); assert.ok(r.deaths < 3, `${how} died ${r.deaths} times`); assert.ok(r.t > 9, `${how} was done after ${r.t} s`); }
    assert.ok(!play(stage, 'hold', 1, 150).done, 'holding every key is no way to live');
  });
}
