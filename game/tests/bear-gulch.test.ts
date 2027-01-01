import assert from 'node:assert/strict';
import test from 'node:test';
import { GULCH } from '../src/creature/bear-gulch.ts';
import { Kit } from '../src/creature/kit.ts';

for (const id in GULCH) test(`${id}: whole, one length long, with sound normals`, () => {
  const g = GULCH[id].build(new Kit(1)).geometry(), n = g.attributes.normal, p = g.attributes.position; let bad = 0, front = -9, back = 9;
  for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k);
  for (let i = 0; i < n.count; i++) { if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; front = Math.max(front, p.getZ(i)); back = Math.min(back, p.getZ(i)); }
  assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); assert.ok(front - back > 0.85 && front - back < 1.25, `${front} to ${back}`);
});
