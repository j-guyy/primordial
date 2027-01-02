import test from 'node:test';
import assert from 'node:assert/strict';
import { Apart, type Body } from '../src/world/apart.ts';
import { reefBodies } from '../src/world/reef-bodies.ts';
import { Coils } from '../src/game/reef-edge.ts';
import type { Lurker } from '../src/game/reef-pup.ts';

const fish = (): Lurker => ({ x: 0, y: 10, z: 0, home: { x: 0, y: 10, z: 0 }, length: 40,
  yaw: 0, look: 0, left: 0, vx: 0, vy: 0, vz: 0, phase: 0, jaw: 0, mood: 'wait', grove: 0 });

test('only the selected prey may meet the jaws, and empty slots stay out of the solver', () => {
  const shells = new Coils().list;
  for (const c of shells) c.state = 'gone';
  const p = { x: 0, y: 10, z: 0 };
  const player: Body = { at: p, ...p, front: 10, back: 9, yaw: 0, pitch: 0, tall: 2, wide: 2, player: true };
  Object.assign(shells[0], p, { state: 'fall', size: 14 });
  const bodies = [...reefBodies(shells, [])];
  assert.equal(bodies.length, 1);
  const solver = new Apart();
  assert.equal(solver.overlaps([player, ...bodies]).length, 1);
  player.touches = [shells[0]];
  assert.equal(solver.overlaps([player, ...bodies]).length, 0);
  assert.equal(solver.overlaps([player, ...reefBodies([], [fish()])]).length, 1);
});

test('a swimmer cannot cross a waiting ambush fish but can swim above it', () => {
  for (const fps of [24, 60, 120]) for (const y of [10, 35]) {
    const q = fish(), solver = new Apart(), p = { x: -30, y, z: 0 };
    for (let i = 0; i < fps; i++) {
      p.x += 60 / fps;
      solver.update(1 / fps, [{ at: p, ...p, yaw: Math.PI / 2, pitch: 0, front: 9, back: 8,
        wide: 2, tall: 2, player: true }, ...reefBodies([], [q])], () => 0);
    }
    assert.equal(q.x, 0);
    assert.ok(y === 10 ? p.x < 0 : p.x > 25);
  }
});
