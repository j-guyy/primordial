import test from 'node:test';
import assert from 'node:assert/strict';
import { Claws, COOL, FOLD, inClaws, inLunge, LASH, worth, type Claw } from '../src/game/claws.ts';
import { Hunter } from '../src/game/hunter.ts';
import { Life, MEGALOGRAPTUS_STAGES } from '../src/game/life.ts';

const at = (length: number): Claw => ({ x: 0, z: 0, yaw: 0, length, altitude: 0 });
/** Lunges from a standing start and tells whether the limbs closed on it. */
const lunge = (c: Claw, m: { x: number; z: number; length: number }) => { const k = new Claws(); k.strike(c, m); for (let t = 0; t < 1; t += 1 / 60) { const s = k.update(1 / 60); c.yaw += s.turn / 60; c.x += Math.sin(c.yaw) * s.speed / 60; c.z += Math.cos(c.yaw) * s.speed / 60; if (s.shut) return inClaws(c, m); } return false; };

test('whatever the ring marks is caught by a lunge, at every size', () => {
  for (const { length: L } of MEGALOGRAPTUS_STAGES) for (let a = -0.74; a < 0.75; a += 0.1) for (let d = 0.14; d < 1.15; d += 0.05) { const m = { x: Math.sin(a) * d * L, z: Math.cos(a) * d * L, length: L * 0.15 }; assert.ok(inLunge(at(L), m)); assert.ok(lunge(at(L), m), `L ${L} angle ${a.toFixed(1)} at ${d.toFixed(2)}`); }
});
test('it cannot reach behind it, far off, or down from high above the bottom', () => { const c = at(20); assert.ok(!inLunge(c, { x: 0, z: -8, length: 3 })); assert.ok(!inLunge(c, { x: 0, z: 28, length: 3 })); assert.ok(!inLunge({ ...c, altitude: 9 }, { x: 0, z: 14, length: 3 })); });
test('one lunge closes once, and the next has to wait, longer with bent spines', () => {
  const run = (wear: number) => { const k = new Claws(), c = at(20); assert.ok(k.strike(c, null, wear)); assert.ok(!k.strike(c, null)); let shut = 0, t = 0; for (; t < 5 && !(t > 0.1 && k.cool <= 0); t += 1 / 60) if (k.update(1 / 60).shut) shut++; assert.equal(shut, 1); return t; };
  assert.ok(Math.abs(run(0) - (LASH + FOLD + COOL)) < 0.05); assert.ok(run(1) > run(0) + 0.8);
});
test('small prey stops being a meal as it grows, and soft trilobites always are one', () => {
  assert.ok(worth('bug', 2.5, 10) >= 1); assert.ok(worth('bug', 2.5, 39) < 1); assert.ok(worth('worm', 3, 10) >= 1); assert.ok(worth('worm', 9, 50) < 1); for (const s of MEGALOGRAPTUS_STAGES) for (const k of ['soft', 'kin', 'shell'] as const) assert.equal(worth(k, s.length / 2, s.length), 2);
});
test('conodonts and starfish are meals until it is big, and a starfish on a clam always counts double', () => {
  assert.ok(worth('eel', 4.5, 10) >= 1); assert.ok(worth('eel', 4.5, 50) < 1); assert.ok(worth('star', 6, 18) >= 1); for (const s of MEGALOGRAPTUS_STAGES) assert.equal(worth('feast', 6, s.length), 2);
});
test('Megalograptus fears its own kind while small and after each moult, and starves without food', () => {
  const l = new Life(null, MEGALOGRAPTUS_STAGES); l.grace = 0; assert.ok(l.hunted); l.stage = 2; l.length = 28; assert.ok(!l.hunted); for (let i = 0; i < l.stages[2].food; i++) l.catch(); while (!l.moult(1 / 30, true)); assert.ok(l.hunted && l.soft === 1); assert.equal(l.bite(), 'dead');
  const h = new Life(null, MEGALOGRAPTUS_STAGES); let t = 0; while (!h.hunger(0.1)) t += 0.1; assert.ok(t > 60 && !h.alive);
});
test('a rival that is struck retreats for a while', () => { const h = new Hunter(() => 0.5), p = { x: 0, z: 10, altitude: 0, length: 8, speed: 3, digging: false, hidden: false, soft: false, wanted: true }, me = { x: 0, z: 0, yaw: 0, half: 6.5, radius: 2 }; h.begin(0, 0); for (let i = 0; i < 100; i++) h.update(1 / 30, me, p, []); assert.equal(h.mood, 'chase'); h.repel(me, p); for (let i = 0; i < 300; i++) { const o = h.update(1 / 30, me, p, []); me.x += o.x / 10; me.z += o.z / 10; if (o.x || o.z) me.yaw = Math.atan2(o.x, o.z); } assert.ok(me.z < -10, 'it walks away'); assert.equal(h.mood, 'rest'); });
