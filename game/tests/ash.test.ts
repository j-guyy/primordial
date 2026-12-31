import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE, dateText, epoch, EPOCHS, GRIND, GRINDING, NOTES, PAULINE_TRUTH } from '../src/data/herefordshire-burial.ts';
import { REEF_ANIMALS } from '../src/data/herefordshire-reef.ts';

test('the years under the ash run from the first days to 1990', () => {
  assert.equal(dateText(0), 'The first days'); assert.equal(dateText(0.2), `${AGE} million years ago`); assert.equal(dateText(1), '1990');
  let last = Infinity; for (let p = 0.17; p < 0.84; p += 0.01) { const n = Number(dateText(p).split(' ')[0]); assert.ok(n <= last && n > 0, `${p}: ${n}`); last = n; }
  EPOCHS.forEach(([at, text], i) => { assert.ok(!i || at > EPOCHS[i - 1][0]); assert.equal(epoch(at + 0.001), text); }); GRINDING.forEach(([at], i) => assert.ok(!i || at > GRINDING[i - 1][0])); assert.ok(GRINDING.at(-1)![0] > GRIND);
});
test('what was real of Pauline: evidence has a source, and the light is called a guess', () => {
  for (const kind of ['fossil', 'inferred', 'guess']) assert.ok(PAULINE_TRUTH.some((l) => l.evidence === kind)); assert.ok(PAULINE_TRUTH.some((l) => l.about === 'pauline')); assert.ok(PAULINE_TRUTH.some((l) => l.evidence === 'guess' && /^The light/.test(l.text)));
  for (const l of [...PAULINE_TRUTH, ...NOTES]) { if (l.evidence !== 'guess') assert.match(l.source?.[1] ?? '', /^https:/, l.text); assert.doesNotMatch(l.text, /—|undefined/); }
  for (const l of PAULINE_TRUTH) if (l.about) assert.ok(REEF_ANIMALS.some((c) => c.id === l.about), l.about);
});
