import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three/webgpu';
import { rng } from '../src/core/noise.ts';
import { FishMotion } from '../src/creature/fish-motion.ts';
import { reefFlock } from '../src/creature/south-china.ts';
import { Dwellers } from '../src/world/dwellers.ts';
import { Solids } from '../src/world/solid.ts';

for (const kind of ['shark', 'shoal'] as const) {
  test(kind + ' pushes harder accelerating than coasting at the same speed', () => {
    for (const fps of [24, 60, 120]) {
      const push = new FishMotion(kind), coast = new FishMotion(kind);
      push.update(1 / fps, 0, 0);
      coast.update(1 / fps, 1, 0);
      for (let i = 0; i < fps / 4; i++) {
        push.update(1 / fps, 0.5, 0);
        coast.update(1 / fps, 0.5, 0);
      }
      assert.ok(push.effort > coast.effort);
    }
  });

  test(kind + ' banks into a turn, levels out at rest and resets after relocation', () => {
    const m = new FishMotion(kind);
    for (let i = 0; i < 60; i++) m.update(1 / 60, 1, 12);
    assert.ok(m.bend > 0 && m.roll < 0 && m.roll >= -0.4);
    for (let i = 0; i < 120; i++) m.update(1 / 60, 0, 12);
    assert.ok(Math.abs(m.roll) < 1e-5);
    m.reset();
    m.update(1 / 60, 0.6, 0);
    assert.equal(m.roll, 0);
    assert.equal(m.bend, 0);
  });
}

test('the same reef school takes identical paths with and without banking', () => {
  const school = (bank: boolean) => new Dwellers({ height: () => -100 }, new Solids(), 0.4, 1, rng(252), {
    species: [{ id: 'sinoplatysomus', style: 'shoal', bank, length: [8, 15], count: 6,
      high: [26, 70], pace: 17, kick: 50, beat: 1.1, side: 0, groups: 1 }],
    diets: { sinoplatysomus: { lasts: 70, fills: 16, range: 110, wakes: 220, rests: 10 } },
    flock: reefFlock, dim: () => 0.5,
  });
  const a = school(true), b = school(false), me = new Vector3(0, -50, 0);
  for (const group of [a, b]) {
    group.gather(0, 0, 30, 350, 700);
    for (let i = 0; i < 240; i++) group.update(1 / 60, me, [], 30, 350, 700);
  }
  assert.ok(a.list.some(f => Math.abs(f.fins!.roll) > 0.001));
  assert.ok(b.list.every(f => !f.fins));
  const path = (group: Dwellers) => group.list.map(f => [f.x, f.y, f.z, f.phase, f.yaw, f.speed]);
  assert.deepEqual(path(a), path(b));
});
