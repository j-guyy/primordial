import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE, dateText, epoch, EPOCHS, GRIND, BURIALS, CARIMERSA_TRUTH, GRINDING, NOTES, PAULINE_TRUTH } from '../src/data/herefordshire-burial.ts';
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
test('every animal that can be played in the reef has its own last screens', () => {
  assert.deepEqual(Object.keys(BURIALS), ['pauline', 'carimersa']); for (const kind of ['fossil', 'inferred', 'guess']) assert.ok(CARIMERSA_TRUTH.some((l) => l.evidence === kind));
  for (const [id, b] of Object.entries(BURIALS)) { assert.ok(b.truth.some((l) => l.about === id)); assert.ok(b.remains.note.source); assert.match(b.grinding[1][1], id === 'pauline' ? /500/ : /1,000/); for (const l of [...b.truth, ...b.notes]) { if (l.evidence !== 'guess') assert.match(l.source?.[1] ?? '', /^https:/, l.text); assert.doesNotMatch(l.text, /—|undefined/); if ('about' in l && l.about) assert.ok(REEF_ANIMALS.some((c) => c.id === l.about), String(l.about)); } }
});
