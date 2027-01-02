import assert from 'node:assert/strict';
import test from 'node:test';
import { giveRoom } from '../src/game/rift-contact.ts';
import { Diver, HOVASAURUS_STAGES } from '../src/game/diver.ts';
import { Runner, THADEOSAURUS_STAGES } from '../src/game/runner.ts';
import { Life } from '../src/game/life.ts';

test('the shoulders meet before the centres, but different depths remain free', () => {
  const a = { x: 0, y: 0, z: 0, yaw: 0, L: 80 }, b = { ...a, z: 50 };
  giveRoom(a, b);
  assert.ok(a.z < -6);
  Object.assign(a, { z: 0, y: -40 });
  giveRoom(a, b);
  assert.equal(a.z, 0);
  const twin = { ...a };
  giveRoom(twin, a);
  assert.ok(Math.abs(twin.x) > 24);
  assert.equal(a.x, 0);
});

test('a swimmer cannot slide through a stationary diver on the same heading', () => {
  const life = new Life(null, HOVASAURUS_STAGES);
  life.stage = 2;
  const g = new Diver(life);
  g.calm = true;
  const m = g.me, o = g.others[0];
  Object.assign(m, { y: -100, yaw: 0, pitch: 0 });
  Object.assign(o, { x: m.x, z: m.z + (m.L + o.L) * 0.33, y: m.y, yaw: Math.PI, pitch: 0, speed: 40, mood: 'hunt', timer: 5 });
  g.update(1 / 30, { x: 0, z: 0, up: false, down: false, run: false, bite: false }, true);
  assert.ok(o.z - m.z > (m.L + o.L) * 0.35);
});

test('a shore hunter yields instead of crossing a sheltered player', () => {
  const g = new Runner(new Life(null, THADEOSAURUS_STAGES));
  g.calm = true;
  const m = g.me, q = g.foes[0];
  Object.assign(q, { x: m.x, y: m.y, z: m.z, speed: 0, yaw: m.yaw, mood: 'sniff', timer: 3 });
  g.update(1 / 30, { x: 0, z: 0, run: false, bite: false }, true);
  assert.ok(Math.hypot(q.x - m.x, q.z - m.z) > 10);
});
