import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOREST_ANIMALS } from '../src/data/joggins.ts';
import { BURIALS, dateText, epoch, MARKS, REST, TOLD, YEARS } from '../src/data/joggins-burial.ts';

for (const [id, B] of Object.entries(BURIALS)) {
  test(`${id}: all that the ending tells has a source, or says that it is a guess`, () => { const known = new Set(FOREST_ANIMALS.map((c) => c.id)); assert.ok(known.has(id)); for (const n of [B.remains.note, ...B.notes, ...B.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text); for (const t of B.truth) if (t.about) assert.ok(known.has(t.about), t.about); assert.ok(B.truth.some((t) => t.evidence === 'fossil') && B.truth.some((t) => t.evidence === 'guess')); });
  test(`${id}: the words come in order, and end as the fossil is told`, () => { for (const [at, text] of B.epochs) assert.equal(epoch(id, at), text); B.splitting.forEach(([at], i) => i && assert.ok(at > B.splitting[i - 1][0])); assert.equal(B.splitting.at(-1)![0], TOLD); });
}
test('the years run from the first ones to today and never backwards', () => {
  assert.equal(dateText(0), 'The first years'); assert.equal(dateText(1), 'Today'); assert.match(dateText(MARKS.press), /^318/); assert.ok(REST > 0 && YEARS > 0); let last = Infinity; for (let p = MARKS.press; p < MARKS.found; p += 0.02) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last); last = n; }
});
