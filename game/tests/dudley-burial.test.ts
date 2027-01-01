import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DUDLEY_ANIMALS } from '../src/data/dudley.ts';
import { BALL_MARKS, BURIALS, dateText, epoch, MARKS, REST, SHELL_MARKS, TOLD, YEARS } from '../src/data/dudley-burial.ts';

for (const [id, B] of Object.entries(BURIALS)) {
  test(`${id}: all that the ending tells has a source, or says that it is a guess`, () => { const known = new Set(DUDLEY_ANIMALS.map((c) => c.id)); assert.ok(known.has(id)); for (const n of [B.remains.note, ...B.notes, ...B.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text); for (const t of B.truth) if (t.about) assert.ok(known.has(t.about), t.about); assert.ok(B.truth.some((t) => t.evidence === 'fossil') && B.truth.some((t) => t.evidence === 'guess')); });
  test(`${id}: the words come in order, and end as the fossil is told`, () => { B.epochs.forEach(([at, text], i) => { assert.equal(epoch(id, at), text); if (i) assert.ok(at > B.epochs[i - 1][0]); }); B.splitting.forEach(([at], i) => i && assert.ok(at > B.splitting[i - 1][0])); assert.equal(B.splitting.at(-1)![0], TOLD); });
}
test('the years at Dudley run from the first hours to the shop window and never backwards', () => {
  assert.equal(dateText(0), 'The first hours'); assert.match(dateText(MARKS.layers), /^428/); assert.match(dateText(MARKS.fold + 0.03), /^300/); assert.equal(dateText(1), 'About 1850'); assert.ok(REST > 0 && YEARS > 0); let last = Infinity; for (let p = MARKS.layers; p < MARKS.mine + 0.07; p += 0.01) { const n = Number(/^\d+/.exec(dateText(p))![0]); assert.ok(n <= last, `${p}`); last = n; }
});
test('the years of the shell count down while its rooms fill, and end at the ironworks', () => { const at = (p: number) => dateText(p, 'phragmoceras'); assert.equal(at(0), 'The first weeks'); assert.match(at(SHELL_MARKS.inside), /^428/); let last = Infinity; for (let p = SHELL_MARKS.inside; p < SHELL_MARKS.canal; p += 0.01) { const n = Number(/^\d+/.exec(at(p))![0]); assert.ok(n <= last); last = n; } assert.equal(at(1), 'The years around 1800'); });
test('the years of the ball count down while the hill wears away, and end with the arms of 1957', () => { const at = (p: number) => dateText(p, 'calymene'); assert.equal(at(0), 'The first days'); let last = Infinity; for (let p = 0.07; p < BALL_MARKS.roll; p += 0.01) { const n = Number(/^\d+/.exec(at(p))![0]); assert.ok(n <= last); last = n; } assert.equal(at(BALL_MARKS.roll), 'The eighteenth century'); assert.equal(at(1), '1957'); });
