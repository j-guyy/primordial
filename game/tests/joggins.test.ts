import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { FOREST_ANIMALS } from '../src/data/joggins.ts';
import { DENS, footing, height, porch, rootTurn, TREES } from '../src/game/coal-forest.ts';
import * as flora from '../src/world/joggins-flora.ts';

for (const [id, build] of Object.entries(flora)) test(`${id}: whole, with sound normals, on both settings`, () => {
  for (const detail of [0.34, 1]) { const g = (build as (k: Kit, s: number) => Kit)(new Kit(detail), 1).geometry(), n = g.attributes.normal; let bad = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); }
});
test('roots can be stood on, and never rise as a wall', () => {
  let high = 0; for (const t of [...TREES, ...DENS]) { const a = rootTurn(t), x = t.x + Math.sin(a) * t.r * 1.5, z = t.z + Math.cos(a) * t.r * 1.5; if (footing(x, z) > height(x, z) + 0.5) high++; for (let k = 0; k < 40; k++) { const b = k * 0.157, q = footing(t.x + Math.sin(b) * t.r * 1.8, t.z + Math.cos(b) * t.r * 1.8); assert.ok(Number.isFinite(q) && q < height(t.x + Math.sin(b) * t.r * 1.8, t.z + Math.cos(b) * t.r * 1.8) + t.r * 0.45 + 6, `${q}`); } } assert.ok(high > TREES.length * 0.5, `${high}`);
  for (const d of DENS) { const p = porch(d, 4); assert.ok(footing(p.x, p.z) < height(p.x, p.z) + 1, `a root lies in the doorway at ${d.x}`); }
});
test('every entry says what is known with a source, and what is guessed', () => { for (const c of FOREST_ANIMALS) { assert.ok(c.known!.length && c.known!.every((n) => n.source), c.id); assert.ok(c.lived!.some((n) => n.evidence === 'guess'), c.id); } });
