import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GULCH_ANIMALS } from '../src/data/bear-gulch.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { BRANCHES, KIN, SOON_BRANCHES, SOON_KIN } from '../src/data/kinship.ts';
import { PLACES, SOON } from '../src/data/places.ts';

// What the title page asks of a place, checked for Bear Gulch before it is there. When it moves up, the checks in life, record and truths take over.
const here = (p: string) => new URL(p, import.meta.url), ids = GULCH_ANIMALS.map((c) => c.id);

test('Bear Gulch has its way down from space, and stays off the title page', () => { assert.ok(SOON.beargulch); assert.ok(!Object.hasOwn(PLACES, 'beargulch')); });
test('every entry of Bear Gulch is complete, says where its facts come from, and has a name of its own and a picture', () => {
  for (const c of GULCH_ANIMALS) {
    assert.ok(c.ready && c.intro && c.lengthCm > 0 && c.toObserve && c.toUnderstand, c.id); assert.ok(c.lived.length >= 2 && c.known.length >= 2, c.id); assert.ok(!CREATURES.some((o) => o.id === c.id), c.id);
    for (const n of [...c.lived, ...c.known]) { assert.ok(n.source?.[1].startsWith('https://') || n.evidence === 'guess', `${c.id}: ${n.text}`); assert.doesNotMatch(n.text, /—|undefined/); }
    assert.ok(existsSync(here(`../public/animals/${c.id}.webp`)), `${c.id} has no picture: run node tools/cards.cjs beargulch`);
  }
});
test('every animal of Bear Gulch has its place on the tree of life', () => {
  assert.deepEqual(Object.keys(SOON_KIN).sort(), [...ids].sort()); const all = { ...BRANCHES, ...SOON_BRANCHES };
  for (const [id, p] of Object.entries(SOON_KIN)) { assert.ok(!KIN[id] && all[p.from], id); let b = p.from, n = 0; while (all[b].from && n++ < 30) b = all[b].from; assert.equal(b, 'life', id); if (p.unsure !== undefined) assert.ok(p.unsure.length > 20); if (p.source) assert.match(p.source[1], /^https:/); }
});
test('the lives of Bear Gulch are animals of its database', () => { const code = readFileSync(here('../src/periods/bear-gulch.ts'), 'utf8'); for (const [, id] of code.matchAll(/(\w+): \{ make:/g)) assert.ok(ids.includes(id), id); });
