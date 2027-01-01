import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { BeastHide, type BeastKind } from '../src/creature/redbed-beasts.ts';
import { POOL_ANIMALS } from '../src/data/texas.ts';
import * as flora from '../src/world/texas-plants.ts';

for (const [id, build] of Object.entries(flora)) test(`${id}: whole, with sound normals, on both settings`, () => {
  for (const detail of [0.4, 1]) { const g = (build as (k: Kit, s: number) => Kit)(new Kit(detail), 1).geometry(), n = g.attributes.normal; let bad = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); }
});
for (const kind of ['dimetrodon', 'youngdimetrodon', 'edaphosaurus', 'varanosaurus', 'eryops', 'diplocaulus', 'trimerorhachis'] as BeastKind[]) test(`${kind}: every corner is sound and hangs on a bone`, () => {
  const h = new BeastHide(kind, 0.35), { data, wide, index } = h.raw; assert.ok(h.points > 500); assert.ok(data.every(Number.isFinite)); assert.ok(index.every((i) => i < h.points));
  for (let i = 0; i < h.points; i++) { const w = data.slice(i * wide + 14, i * wide + 18).reduce((a, b) => a + b, 0); assert.ok(Math.abs(w - 1) < 0.02, `corner ${i} hangs by ${w}`); }
});
test('every entry says what is known with a source, and what is guessed', () => { for (const c of POOL_ANIMALS) { assert.ok(c.known!.length && c.known!.some((n) => n.source), c.id); assert.ok(c.lived!.some((n) => n.evidence === 'guess'), c.id); } });
