import { layOut } from '../src/game/reef-edge.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { AmmonoidMotion, AmbushMotion, strikePitch } from '../src/creature/reef-motion.ts';
import { Lurkers } from '../src/game/reef-pup.ts';
import { reefBodies } from '../src/world/reef-bodies.ts';

test('an escape changes arm speed without jumping phase, even late in the level', () => {
  for (const fps of [24, 60, 120]) {
    const m = new AmmonoidMotion(), dt = 1 / fps, shell = { seed: 3, vx: 185, vz: 0 };
    m.update(dt, 932, { ...shell, state: 'start' });
    const before = m.phase;
    m.update(dt, 932 + dt, { ...shell, state: 'jet' });
    assert.ok(Math.abs(m.phase - before - 9 * dt) < 1e-8);
    for (let i = 0; i < fps; i++) m.update(dt, 933 + i * dt, { ...shell, state: 'lying' });
    assert.ok(Math.abs(m.phase - before - 9 * dt) < 1e-8);
    assert.ok(m.effort < 0.001 && Math.abs(m.pitch) < 0.001);
    m.update(dt, 935, { ...shell, state: 'gone' });
    m.update(dt, 936, { ...shell, state: 'drift' });
    assert.equal(m.phase, shell.seed + dt * 1.6);
  }
});

test('an ambush fish banks through the short turn across the yaw boundary and levels out', () => {
  const m = new AmbushMotion(), q = { x: 10, z: 0, home: { x: 0, y: 0, z: 0 } };
  m.update(1 / 60, { ...q, mood: 'back', yaw: Math.PI - 0.01 });
  m.update(1 / 60, { ...q, mood: 'back', yaw: -Math.PI + 0.01 });
  assert.ok(m.bend > 0 && m.roll < 0);
  for (let i = 0; i < 90; i++) m.update(1 / 60, { ...q, mood: 'wait', yaw: -Math.PI + 0.01 });
  assert.ok(Math.abs(m.roll) < 0.001 && Math.abs(m.effort - 0.3) < 0.001);
});

test('strike and collision volume follow the same upward or downward trajectory', () => {
  const map = layOut(), q = new Lurkers(map.groves, map.colonies).list[0];
  for (const vy of [-100, 0, 100]) {
    Object.assign(q, { mood: 'leap', vx: 10, vy, vz: 0 });
    assert.equal(strikePitch(q), Math.sign(vy) * 0.12);
    assert.equal([...reefBodies([], [q])][0].pitch, strikePitch(q));
  }
});
