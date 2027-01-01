import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CREATURES } from '../src/data/creatures.ts';
import { BRANCHES, KIN, ROOT, UNPLACED, lineage, relatives } from '../src/data/kinship.ts';
import { PLACES } from '../src/data/places.ts';
import { Journal } from '../src/game/journal.ts';
import { FAR, SHELVES, inOrder, next, whenOf } from '../src/data/record.ts';

const here = (p: string) => new URL(p, import.meta.url);

test('every animal stands on one shelf of the Fossil Record, and every place has one, oldest first', () => {
  const all = SHELVES.flatMap((s) => s.creatures.map((c) => c.id)); assert.deepEqual([...all].sort(), CREATURES.map((c) => c.id).sort()); assert.equal(new Set(all).size, all.length);
  assert.deepEqual(SHELVES.map((s) => s.place).sort(), Object.keys(PLACES).sort()); const ages = SHELVES.map((s) => PLACES[s.place].million); assert.deepEqual(ages, [...ages].sort((a, b) => b - a));
  for (const s of SHELVES) { assert.deepEqual(inOrder(s).map((c) => c.id).sort(), s.creatures.map((c) => c.id).sort()); assert.match(whenOf(s.place), /(ian|ous), \d+ million years ago$/); }
  for (const c of [...CREATURES, ...FAR]) assert.ok(existsSync(here(`../public/animals/${c.id}.webp`)), `${c.id} has no picture: run node tools/cards.cjs`);
});
test('the animals it calls playable are the ones each level lets you play', () => {
  for (const s of SHELVES) {
    const code = readFileSync(here(`../src/periods/${PLACES[s.place].level}.ts`), 'utf8'), from = code.indexOf('kinds: {'), end = code.indexOf('\n  grow', from), box = code.indexOf('sandbox: {', from), ids = (part: string) => [...part.matchAll(/(\w+): \{ make:/g)].map((m) => m[1]).sort();
    assert.deepEqual(ids(code.slice(from, box < 0 ? end : box)), [...s.players].sort(), s.place); assert.deepEqual(box < 0 ? [] : ids(code.slice(box, end)), [...s.free].sort(), s.place);
    for (const id of s.free) assert.ok(s.creatures.some((c) => c.id === id) && !s.players.includes(id), id);
  }
});
test('it suggests a life from the place nearest to being finished, then from the oldest place left, and nothing at the end', () => {
  const after = (...ids: string[]) => next((id) => ids.includes(id)), everyone = SHELVES.flatMap((s) => s.players);
  assert.equal(after()?.place, 'chengjiang'); assert.deepEqual(after('isotelus'), { place: 'ohio', id: 'treptoceras' }); assert.equal(after('haikouichthys', 'olenoides', 'pikaia')?.id, 'anomalocaris'); assert.equal(after(...SHELVES[1].players)?.place, 'chengjiang'); assert.equal(after(...everyone), null);
});
test('every real animal has its place on one tree of life, and what is not certain says why', () => {
  for (const c of [...CREATURES, ...FAR]) { if (UNPLACED.includes(c.id)) { assert.ok(!KIN[c.id]); continue; } assert.ok(KIN[c.id], c.id); assert.equal(lineage(c.id).at(-1), ROOT, c.id); }
  const real = new Set([...CREATURES, ...FAR].map((c) => c.id)); for (const id of Object.keys(KIN)) assert.ok(real.has(id), id);
  for (const [id, b] of Object.entries(BRANCHES)) { assert.ok(id === ROOT ? b.from === '' : BRANCHES[b.from], id); assert.ok(b.name && b.plain, id); }
  for (const p of [...Object.values(KIN), ...Object.values(BRANCHES)]) { if (p.unsure !== undefined) assert.ok(p.unsure.length > 20); if (p.source) assert.match(p.source[1], /^https:\/\//); }
  const all = [...CREATURES, ...FAR]; assert.deepEqual(relatives('anomalocaris', all), { branch: 'radiodonts', ids: ['cambroraster', 'amplectobelua', 'aegirocassis', 'falciscaris', 'pseudoangustidontus'] }); assert.equal(relatives('shadow', all), null); assert.ok(relatives('pikaia', all)!.ids.includes('haikouichthys'));
});
test('an animal that is met in a chase can also be understood by staying near it', () => {
  const j = new Journal(); j.study('sidneyia', 99); assert.equal(j.of('sidneyia'), 0); j.learn('sidneyia', 1); for (let t = 0; t < 8; t++) j.study('sidneyia', 1); assert.equal(j.of('sidneyia'), 2); for (let t = 0; t < 14; t++) j.study('sidneyia', 1); assert.equal(j.of('sidneyia'), 3);
});
