import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REEF_ANIMALS } from '../src/data/south-china.ts';
import { BURIALS, dateText, epoch, MARKS, REST, TOLD, YEARS } from '../src/data/south-china-burial.ts';

const id = 'sinohelicoprion', B = BURIALS[id];
test('all that the ending tells has a source, or says that it is a guess', () => {
  const known = new Set(REEF_ANIMALS.map((c) => c.id)); assert.ok(known.has(id)); for (const n of [...B.notes, ...B.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text);
  for (const t of B.truth) if (t.about) assert.ok(known.has(t.about), t.about); assert.ok(B.truth.some((t) => t.evidence === 'fossil') && B.truth.some((t) => t.evidence === 'guess'));
});
test('the words come in order, without marks that a caption cannot show, and end as the fossil is told', () => {
  B.epochs.forEach(([at, text], i) => { assert.equal(epoch(id, at), text); assert.ok(!text.includes('<')); if (i) assert.ok(at > B.epochs[i - 1][0]); }); B.splitting.forEach(([at], i) => i && assert.ok(at > B.splitting[i - 1][0])); assert.equal(B.splitting.at(-1)![0], TOLD);
});
test('the years run from the first weeks to today and never backwards', () => {
  assert.ok(REST > 0 && YEARS > 0); assert.equal(dateText(0), 'The first weeks'); assert.match(dateText(MARKS.clam + 0.01), /^251\.9/); assert.equal(dateText(1), 'Today'); let last = Infinity;
  for (let p = MARKS.crystal; p < MARKS.quarry - 0.01; p += 0.01) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last, `${p}`); last = n; }
});
