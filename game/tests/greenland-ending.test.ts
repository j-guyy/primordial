import test from 'node:test';
import assert from 'node:assert/strict';
import { FishHide } from '../src/creature/greenland-fish.ts';
import { LimbedHide } from '../src/creature/greenland-limbed.ts';
import { madeUp } from '../src/creature/known-flesh.ts';
import { APART, cut } from '../src/creature/pieces.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { GREENLAND_NOTES, GREENLAND_PLACE, GREENLAND_PROOF, GREENLAND_REMAINS, GREENLAND_TRUTH, greenlandDate, greenlandEpochs, LYING, type River } from '../src/data/greenland-burial.ts';
import { LastFlood } from '../src/world/last-rest.ts';

const THREE_LIVES: River[] = ['ichthyostega', 'acanthostega', 'eusthenodon'];

test('each ending on the river plain is told in full, with a source for all that is not a guess', () => {
  for (const id of THREE_LIVES) {
    for (const words of [greenlandEpochs(id), LYING[id]]) { assert.equal(words[0][0], 0, id); words.forEach(([at], i) => assert.ok(at < 1 && (!i || at > words[i - 1][0]), id)); }
    assert.equal(greenlandDate(id)(1), 'Today'); assert.ok(GREENLAND_PLACE[id].length > 20 && GREENLAND_PROOF[id][1].startsWith('https://'), id);
    for (const n of [GREENLAND_REMAINS[id].note, ...GREENLAND_NOTES[id], ...GREENLAND_TRUTH[id]]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text);
    for (const t of GREENLAND_TRUTH[id]) assert.ok(!t.about || CREATURES.some((c) => c.id === t.about), t.about); assert.ok(GREENLAND_TRUTH[id].some((t) => t.evidence === 'guess'), id);
    assert.ok(!JSON.stringify([greenlandEpochs(id), LYING[id], GREENLAND_NOTES[id], GREENLAND_TRUTH[id], GREENLAND_PLACE[id]]).includes('—'), id);
  }
  assert.equal(new Set(THREE_LIVES.map((id) => JSON.stringify(LYING[id]))).size, 3);
});

test('part of each model is marked as made up, and never all of it', () => {
  for (const id of THREE_LIVES) { const made = madeUp(id, id === 'eusthenodon' ? new FishHide(id, 0.4) : new LimbedHide(id, id === 'acanthostega' ? 'half' : 'grown', 0.4)), share = made.reduce((a, b) => a + b, 0) / made.length; assert.ok(share > 0.005 && share < 0.9, `${id} ${share}`); }
});

test('a body comes apart into closed pieces, and nothing of it is lost', () => {
  for (const id of ['ichthyostega', 'eusthenodon'] as const) {
    const h = id === 'eusthenodon' ? new FishHide(id, 0.4) : new LimbedHide(id, 'grown', 0.4), { hide, part } = cut(h, APART[id], () => true); assert.ok(hide.triangles > h.triangles, id); assert.equal(part.length, hide.points); assert.equal(new Set(part).size, APART[id].length, id);
    const { index, data } = hide.raw; assert.ok(data.every(Number.isFinite), id); for (let i = 0; i < index.length; i += 3) assert.ok(part[index[i]] === part[index[i + 1]] && part[index[i]] === part[index[i + 2]], id);
  }
});

test('the last flood comes only when the ending calls it, and leaves nothing behind', () => {
  const f = new LastFlood(); for (let i = 0; i < 3000; i++) f.flow(0.1); assert.equal(f.rise, 0); f.sink = 10; f.start(); for (let i = 0; i < 300; i++) f.flow(1 / 30); assert.ok(f.rise > 60 && f.sink < 1); f.end(); assert.equal(f.rise + f.sink, 0); f.flow(1); assert.equal(f.rise, 0);
});
