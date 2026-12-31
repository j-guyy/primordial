import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Stalker } from '../src/game/stalker.ts';
import { BUCK, bucks, Front, Grip, pay, reach, unseen } from '../src/game/pounce.ts';

test('a strike goes unseen from above, from ambush and from behind a swimmer', () => {
  assert.equal(unseen({ ambush: false, flat: 10, drop: 2, open: false, ahead: -1 }), false); assert.equal(unseen({ ambush: false, flat: 10, drop: 8, open: false, ahead: 1 }), true);
  assert.equal(unseen({ ambush: true, flat: 10, drop: 0, open: false, ahead: 1 }), true); assert.equal(unseen({ ambush: false, flat: 10, drop: 0, open: true, ahead: -0.8 }), true); assert.equal(unseen({ ambush: false, flat: 10, drop: 0, open: true, ahead: 0.8 }), false);
});
test('opening the limbs wider carries it farther', () => { assert.ok(reach(10, 1) > reach(10, 0) * 1.5); assert.ok(reach(25, 1) > reach(3, 1)); });
test('large prey fights, gives in to well timed presses and slips away without them', () => {
  assert.equal(bucks(1, 10, true), 0); assert.ok(bucks(5, 10, true) > bucks(5, 10, false)); const play = (press: (g: Grip) => boolean) => { const g = new Grip(2); for (let t = 0; t < 6 && !g.end; t += 1 / 30) g.update(1 / 30, press(g)); return g.end; };
  assert.equal(play((g) => g.now), 'still'); assert.equal(play(() => false), 'slip'); assert.equal(new Grip(0).end, 'still');
  const early = new Grip(1); early.update(BUCK.close * 0.3, true); assert.equal(early.left, 1, 'pressing at once does nothing');
});
test('a fight and the trick of its size pay more', () => { assert.ok(pay(4, 10, 1, false) > pay(4, 10, 0, false)); assert.equal(pay(4, 10, 0, true), 2); assert.ok(pay(1, 10, 0, false) < 0.5); });
test('the wall of silt comes up behind, buries who stays low and passes under who climbs', () => {
  const run = (high: number, speed: number) => { const p = { x: 0, z: 0 }, f = new Front(0.7, p, 200); for (let t = 0; t < 30; t += 1 / 30) { p.x += Math.sin(0.7) * speed / 30; p.z += Math.cos(0.7) * speed / 30; f.update(1 / 30, p, high); } return f; };
  assert.ok(run(5, 0).inside > 2.4); assert.equal(run(5, 0).above, 0); assert.ok(run(90, 0).above > 2.2); assert.equal(run(90, 0).inside, 0); assert.equal(run(5, 50).inside, 0, 'a swimmer stays ahead'); const far = run(5, 56); assert.ok(far.gap({ x: Math.sin(0.7) * 1680, z: Math.cos(0.7) * 1680 }) < 230, 'it keeps up with one that is far ahead');
});
test('a hunter that aims ahead catches who swims straight on, and misses who turns back in time', () => {
  const run = (turns: boolean) => { const m = new Stalker({ length: 24, sight: 62, pace: 11, leap: 80, grasp: 4.5, stare: 1.15, high: [3, 16], tries: 1, lead: 0.8 }, () => 0.5), p = { x: 0, y: 5, z: 40, vx: 14, vz: 0, length: 3, speed: 14, hidden: false, wanted: true }; m.x = 14; m.y = 5; let got = false;
    for (let t = 0; t < 5 && !got; t += 1 / 60) { if (turns && m.mood === 'dart') p.vx = -30; p.x += p.vx / 60; got = m.update(1 / 60, p, () => 0, 100); if (m.escaped) break; } return got; };
  assert.equal(run(false), true); assert.equal(run(true), false);
});
