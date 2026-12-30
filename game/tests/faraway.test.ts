import test from 'node:test';
import assert from 'node:assert/strict';
import { FARAWAY } from '../src/data/faraway.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { buildFaraway, FARAWAY_MODELS } from '../src/creature/faraway.ts';
import { ambonychia, carneyella, graptolite } from '../src/creature/settlers.ts';
import { Kit } from '../src/creature/kit.ts';

test('the cards about far away animals are complete, sourced, and kept apart from the ones that can be met', () => {
  assert.equal(FARAWAY.length, 6); for (const c of FARAWAY) { assert.ok(!CREATURES.some((x) => x.id === c.id), c.id); assert.ok(c.where && c.when && c.intro && c.lengthCm > 0 && c.facts.length >= 3, c.id); for (const n of c.facts) assert.ok(n.source?.[1].startsWith('https://') || n.evidence === 'guess', n.text); assert.ok(c.id === 'isotelusrex' || FARAWAY_MODELS.includes(c.id), c.id); }
});
test('the newest models are sound: every point is a number and knows which way it faces', () => {
  const kits: [string, Kit][] = [...FARAWAY_MODELS.map((id): [string, Kit] => [id, buildFaraway(id, 1.5)])]; for (const d of [1, 0.6]) kits.push(['ambonychia', ambonychia(new Kit(d))], ['carneyella', carneyella(new Kit(d))], ['graptolite', graptolite(new Kit(d))]);
  for (const [id, k] of kits) { const g = k.geometry(), p = g.attributes.position.array, n = g.attributes.normal; assert.ok([...p].every(Number.isFinite), id); let bad = 0; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.equal(bad, 0, `${id}: ${bad} points`); }
});
