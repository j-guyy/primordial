import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { brink, LOW, plain } from '../src/game/river-plain.ts';
import { mussel, pseudobornia, RiverShoals } from '../src/world/greenland-wild.ts';

test('the open river has fish around the player wherever it swims, and they stay in the water', () => {
  for (const low of [true, false]) {
    const river = new RiverShoals(plain, low), me = { x: brink(0) + 450, y: -120, z: 0, L: 45, speed: 90, seen: true }; let near = 0, frames = 0, dry = 0;
    for (let t = 0; t < 120; t += 1 / 30) { me.z = 1100 * Math.sin(t / 14); me.x = brink(me.z) + 450; river.update(1 / 30, me, LOW, [me]); if (t < 5) continue; frames++; if (river.rules.fish.some((f) => Math.hypot(f.x - me.x, f.z - me.z) < 450)) near++; for (const f of river.rules.fish) if (f.y > LOW || plain(f.x, f.z) > LOW - f.length * 0.2) dry++; }
    assert.ok(near / frames > 0.7, `fish within sight ${((near / frames) * 100).toFixed(0)}% of the time`); assert.ok(dry / frames / river.rules.fish.length < 0.005, `${dry} out of the water`);
  }
});
test('the new plants and shells are made of sound numbers', () => { for (const k of [pseudobornia(new Kit(1), 1), pseudobornia(new Kit(0.34), 2), mussel(new Kit(1))]) { assert.ok(k.triangles > 40 && k.triangles < 20000, String(k.triangles)); } });
