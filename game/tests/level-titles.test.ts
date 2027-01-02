import assert from 'node:assert/strict';
import test from 'node:test';
import { PLACES, SOON } from '../src/data/places.ts';

test('every word in a level title starts with a capital, including short words', () => {
  for (const place of [...Object.values(PLACES), ...Object.values(SOON)]) {
    for (const word of place.name.split(/[\s-]+/)) {
      const initial = word.match(/\p{L}/u)?.[0];
      if (initial) assert.equal(initial, initial.toUpperCase(), place.name);
    }
  }
});
