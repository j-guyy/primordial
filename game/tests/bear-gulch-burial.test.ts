import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GULCH_ANIMALS } from '../src/data/bear-gulch.ts';
import { dateText, epoch, EPOCHS, NOTES, REMAINS, SINK, SPLITTING, TOLD, TRUTH, YEARS } from '../src/data/bear-gulch-burial.ts';

test('all that the ending tells has a source, or says that it is a guess', () => {
  const known = new Set(GULCH_ANIMALS.map((c) => c.id));
  for (const n of [REMAINS.note, ...NOTES, ...TRUTH]) if (n.evidence !== 'guess') assert.ok(n.source, n.text);
  for (const t of TRUTH) if (t.about) assert.ok(known.has(t.about), t.about);
  assert.ok(TRUTH.some((t) => t.evidence === 'fossil') && TRUTH.some((t) => t.evidence === 'guess'));
});
test('the years run from the first weeks to today and never backwards', () => {
  assert.equal(dateText(0), 'The first weeks'); assert.equal(dateText(1), 'Today'); assert.match(dateText(0.46), /^326/, 'the mud sets while it is young');
  let last = Infinity; for (let p = 0.24; p < 0.85; p += 0.02) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last); last = n; }
  for (const [at, text] of EPOCHS) assert.equal(epoch(at), text); assert.ok(SINK > 0 && YEARS > 0);
});
test('the words at the slab come in order, and end as the fossil is told', () => { SPLITTING.forEach(([at], i) => i && assert.ok(at > SPLITTING[i - 1][0])); assert.equal(SPLITTING.at(-1)![0], TOLD); });
