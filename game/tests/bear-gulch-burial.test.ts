import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GULCH_ANIMALS } from '../src/data/bear-gulch.ts';
import { BURIALS, dateText, epoch, SINK, TOLD, YEARS } from '../src/data/bear-gulch-burial.ts';

for (const [id, B] of Object.entries(BURIALS)) {
  test(`${id}: all that the ending tells has a source, or says that it is a guess`, () => {
    const known = new Set(GULCH_ANIMALS.map((c) => c.id)); assert.ok(known.has(id));
    for (const n of [B.remains.note, ...B.notes, ...B.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text);
    for (const t of B.truth) if (t.about) assert.ok(known.has(t.about), t.about);
    assert.ok(B.truth.some((t) => t.evidence === 'fossil') && B.truth.some((t) => t.evidence === 'guess'));
  });
  test(`${id}: the words come in order, and end as the fossil is told`, () => { for (const [at, text] of B.epochs) assert.equal(epoch(id, at), text); B.splitting.forEach(([at], i) => i && assert.ok(at > B.splitting[i - 1][0])); assert.equal(B.splitting.at(-1)![0], TOLD); });
}
test('no two lives end with the same words', () => { const all = Object.values(BURIALS); for (const k of ['title', 'first', 'then', 'fades'] as const) assert.equal(new Set(all.map((b) => b[k])).size, all.length); });
test('the years run from the first weeks to today and never backwards', () => {
  assert.equal(dateText(0), 'The first weeks'); assert.equal(dateText(1), 'Today'); assert.match(dateText(0.46), /^326/, 'the mud sets while it is young'); assert.ok(SINK > 0 && YEARS > 0);
  let last = Infinity; for (let p = 0.24; p < 0.85; p += 0.02) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last); last = n; }
});
