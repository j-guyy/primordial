import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOGO_ANIMALS as GOGO } from '../src/data/gogo.ts';
import { bench, dateText, epoch, EPOCHS, FREED, NOTES, SPLIT, STONES, STRIKES } from '../src/data/gogo-burial.ts';

test('every stone tells its story, with a source for all that is not a guess', () => {
  const known = new Set(GOGO.map((c) => c.id));
  for (const [id, s] of Object.entries(STONES)) {
    assert.ok(known.has(id)); for (const c of s.cargo) assert.ok(known.has(c.id));
    for (const n of [s.note, ...NOTES, ...s.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text);
    for (const t of s.truth) if (t.about) assert.ok(known.has(t.about), t.about);
    assert.ok(s.truth.some((t) => t.evidence === 'fossil') && s.truth.some((t) => t.evidence === 'guess'));
  }
});
test('the years run from the first weeks to today and never backwards', () => {
  assert.equal(dateText(0), 'The first weeks'); assert.equal(dateText(1), 'Today');
  let last = Infinity; for (let p = 0.2; p < 0.84; p += 0.02) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last); last = n; }
  assert.match(dateText(0.45), /^382/, 'the stone sets while the mud is still young'); for (const [at, text] of EPOCHS) if (text) assert.equal(epoch(STONES.austroptyctodus, at), text); assert.equal(epoch(STONES.austroptyctodus, 0), STONES.austroptyctodus.still);
});
test('the last blow splits the stone, and the words at the bench come in order', () => { assert.equal(STRIKES.at(-1), SPLIT); const b = bench(STONES.austroptyctodus); b.forEach(([at], i) => i && assert.ok(at > b[i - 1][0])); assert.ok(b.at(-1)![0] > FREED); });
