import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three/webgpu';
import { Life } from '../src/game/life.ts';
import { Drift, RICH } from '../src/world/drift.ts';

test('a bigger catch counts for more, but never for more than the size needs', () => {
  const l = new Life({ stage: 2 }); l.eat(2); assert.equal(l.food, 2); assert.equal(l.eaten, 1); for (let i = 0; i < 9; i++) l.eat(2); assert.equal(l.food, l.now.food); assert.ok(l.ready);
});

test('food in open water is out of reach from the mud, and worth more', () => {
  const d = new Drift({ height: () => 0 } as any, 3); d.lofty = 1; d.scatter(0, 0); const [high, low] = d.list; assert.ok(high.high >= 9); assert.equal(low.high, 0);
  const eat = (c: typeof high, y: number) => d.update(0.1, new THREE.Vector3(c.x, y, c.z), 0.2, 1); high.x = high.z = 0; low.x = low.z = 60; d.list[2].x = -60;
  assert.equal(eat(high, 1), 0); const up = eat(high, high.high + 1), down = eat(low, 1); assert.ok(down > 0); assert.ok(Math.abs(up - down * RICH) < 1e-9);
});
