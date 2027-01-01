import assert from 'node:assert/strict';
import test from 'node:test';
import { cairoFlock, stripedFish } from '../src/creature/cairo-fish.ts';
import { BURIALS } from '../src/data/cairo-burial.ts';

test('the two bands stay distinct on both settings without changing the animal’s shape', () => {
  for (const detail of [1, 2]) {
    const marked = stripedFish(detail).mesh.geometry.attributes;
    const plain = cairoFlock('groenlandaspis', 1, detail).mesh.geometry.attributes;
    assert.deepEqual(marked.position.array, plain.position.array);
    const bands = new Set<number>();
    for (let i = 0; i < marked.position.count; i++) {
      if (marked.aColor.getX(i) > plain.aColor.getX(i) + 0.2)
        bands.add(Math.round(marked.position.getZ(i) * 100));
    }
    const starts = [...bands].filter(z => !bands.has(z - 1));
    assert.equal(starts.length, 2);
    assert.ok(bands.size > 10);
  }
});

test('the ending tells whose story this is and labels the invented markings', () => {
  const story = BURIALS.groenlandaspis;
  assert.match(story.first, /two pale stripes/);
  assert.ok([...story.notes, ...story.truth].some(n => n.evidence === 'guess' && /stripes/.test(n.text)));
});
