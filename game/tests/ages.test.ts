import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGES, HOME, NAMED, OLDEST, ageAt, along, between, iceAt, nearest, placesIn, yearAt } from '../src/data/ages.ts';
import { PERIODS } from '../src/periods/period.ts';
import { PLACES } from '../src/data/places.ts';

test('the periods follow one another without a gap, down to today', () => {
  assert.ok(AGES[0].from >= OLDEST); assert.equal(AGES.at(-1)!.to, 0); for (let i = 1; i < AGES.length; i++) assert.equal(AGES[i].from, AGES[i - 1].to);
  for (const [t, name] of [[555, 'Ediacaran'], [538, 'Cambrian'], [505, 'Cambrian'], [446, 'Ordovician'], [300, 'Carboniferous'], [66, 'Paleogene'], [67, 'Cretaceous'], [0, 'Quaternary']] as const) assert.equal(ageAt(t).name, name);
});
test('every place can be found in the period of its level', () => {
  for (const [id, p] of Object.entries(PLACES)) { assert.ok(placesIn(ageAt(p.million)).some(([x]) => x === id)); assert.equal(ageAt(p.million).name, PERIODS[p.level].name); assert.equal(nearest(p.million), id); }
});
test('the lands move smoothly from their old places to where they are today', () => {
  const [a, o] = along(HOME, 0); assert.ok(Math.abs(a - 48) < 0.5 && Math.abs(o + 100) < 0.5);
  for (const l of [HOME, ...NAMED]) for (let t = l.to; t < l.from - 1; t++) { const p = along(l, t), q = along(l, t + 1); assert.ok(p.every(Number.isFinite)); assert.ok(Math.abs(p[0] - q[0]) < 3, `${l.name} jumps at ${t}`); }
});
test('the map is mixed from its nearest neighbours that have arrived', () => {
  assert.deepEqual(between([0, 100, 200], 150), [100, 200, 0.5]); assert.deepEqual(between([0, 100], 100), [100, 100, 0]); assert.deepEqual(between([100], 30), [100, 100, 0]); assert.deepEqual(between([100], 130), [100, 100, 0]); assert.equal(between([], 5), null);
});
test('a year is only given for the times it has been counted for', () => {
  for (const p of Object.values(PLACES)) assert.match(yearAt(p.million), p.million < 350 || p.million > 520 ? /^$/ : /400 to 420/); for (const t of [0, 300, 349, 521, 538]) assert.equal(yearAt(t), '');
});
test('ice lies at the poles in the ice ages, and nowhere in the warm ones', () => {
  assert.deepEqual(iceAt(505), [95, 95]); assert.deepEqual(iceAt(100), [95, 95]); assert.ok(iceAt(300)[0] < 70 && iceAt(300)[1] === 95); assert.ok(iceAt(0)[0] < 70 && iceAt(0)[1] < 90);
});
