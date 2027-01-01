import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { BeastHide, type BeastKind } from '../src/creature/redbed-beasts.ts';
import { cut } from '../src/creature/pieces.ts';
import { madeUp } from '../src/creature/known-flesh.ts';
import { type Pool, TEXAS_LYING, TEXAS_NOTES, TEXAS_PLACE, TEXAS_PROOF, TEXAS_REMAINS, TEXAS_TRUTH, texasDate, texasEpochs } from '../src/data/texas-burial.ts';
import { RED_APART, sailed } from '../src/world/red-rest.ts';
import { POOL_ANIMALS } from '../src/data/texas.ts';
import * as flora from '../src/world/texas-plants.ts';

for (const [id, build] of Object.entries(flora).filter(([id]) => id !== 'crown')) test(`${id}: whole, with sound normals, on both settings`, () => {
  for (const detail of [0.4, 1]) { const g = (build as (k: Kit, s: number) => Kit)(new Kit(detail), 1).geometry(), n = g.attributes.normal; let bad = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); }
});
for (const kind of ['dimetrodon', 'youngdimetrodon', 'edaphosaurus', 'varanosaurus', 'eryops', 'diplocaulus', 'trimerorhachis'] as BeastKind[]) test(`${kind}: every corner is sound and hangs on a bone`, () => {
  const h = new BeastHide(kind, 0.35), { data, wide, index } = h.raw; assert.ok(h.points > 500); assert.ok(data.every(Number.isFinite)); assert.ok(index.every((i) => i < h.points));
  for (let i = 0; i < h.points; i++) { const w = data.slice(i * wide + 14, i * wide + 18).reduce((a, b) => a + b, 0); assert.ok(Math.abs(w - 1) < 0.02, `corner ${i} hangs by ${w}`); }
});
test('every entry says what is known with a source, and what is guessed', () => { for (const c of POOL_ANIMALS) { assert.ok(c.known!.length && c.known!.some((n) => n.source), c.id); assert.ok(c.lived!.some((n) => n.evidence === 'guess'), c.id); } });

test('each ending at the last pool is told in full, with a source for all that is not a guess', () => {
  for (const id of Object.keys(TEXAS_LYING) as Pool[]) {
    for (const words of [texasEpochs(id), TEXAS_LYING[id]]) { assert.equal(words[0][0], 0, id); words.forEach(([at], i) => assert.ok(at < 1 && (!i || at > words[i - 1][0]), id)); }
    assert.equal(texasDate(id)(1), 'Today'); assert.ok(TEXAS_PLACE[id].length > 20 && TEXAS_PROOF[id][1].startsWith('https://'), id);
    for (const n of [TEXAS_REMAINS[id].note, ...TEXAS_NOTES[id], ...TEXAS_TRUTH[id]]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text);
    for (const t of TEXAS_TRUTH[id]) assert.ok(!t.about || POOL_ANIMALS.some((c) => c.id === t.about), t.about); assert.ok(TEXAS_TRUTH[id].some((t) => t.evidence === 'guess'), id);
    assert.ok(!JSON.stringify([texasEpochs(id), TEXAS_LYING[id], TEXAS_NOTES[id], TEXAS_TRUTH[id], TEXAS_PLACE[id]]).includes('—'), id);
  }
});

test('a dead Dimetrodon falls into closed pieces, and its sail stays whole', () => {
  const h = new BeastHide('dimetrodon', 0.4), { hide, part } = cut(h, RED_APART, () => true, sailed), { index, data, wide } = hide.raw; assert.equal(new Set(part).size, RED_APART.length); assert.ok(data.every(Number.isFinite));
  for (let i = 0; i < index.length; i += 3) assert.ok(part[index[i]] === part[index[i + 1]] && part[index[i]] === part[index[i + 2]]); part.forEach((k, i) => { if (data[i * wide + 1] > 0.12) assert.equal(k, 2); });
  const made = madeUp('dimetrodon', h), share = made.reduce((a, b) => a + b, 0) / made.length; assert.ok(share > 0.005 && share < 0.5, String(share));
});
