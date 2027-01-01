import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Mats, NILPENA_NOTES, NILPENA_PLACE, NILPENA_PROOF, NILPENA_REMAINS, NILPENA_TRUTH, nilpenaDate, nilpenaEpochs } from '../src/data/nilpena-burial.ts';
import { MAT_ANIMALS } from '../src/data/nilpena.ts';

test('each ending at Nilpena is told in full, with a source for all that is not a guess', () => {
  for (const id of Object.keys(NILPENA_TRUTH) as Mats[]) {
    const words = nilpenaEpochs(id); assert.equal(words[0][0], 0, id); words.forEach(([at], i) => assert.ok(at < 1 && (!i || at > words[i - 1][0]), id));
    assert.equal(nilpenaDate(id)(1), 'Today'); assert.ok(NILPENA_PLACE.length > 20 && NILPENA_PROOF[id][1].startsWith('https://'), id);
    for (const n of [NILPENA_REMAINS[id].note, ...NILPENA_NOTES[id], ...NILPENA_TRUTH[id]]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text);
    for (const t of NILPENA_TRUTH[id]) assert.ok(!t.about || MAT_ANIMALS.some((c) => c.id === t.about), t.about); assert.ok(NILPENA_TRUTH[id].some((t) => t.evidence === 'guess'), id);
    assert.ok(!JSON.stringify([words, NILPENA_NOTES[id], NILPENA_TRUTH[id], NILPENA_PLACE]).includes('—'), id);
  }
});
