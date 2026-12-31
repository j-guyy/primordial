import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FoodArrow, lift, type Point } from '../src/game/food-arrow.ts';

const flat = () => 0, me = (y = 0, length = 4) => ({ x: 0, y, z: 0, length }), hidden = () => false, seen = () => true;
const run = (a: FoodArrow, seconds: number, at: ReturnType<typeof me>, goal: () => Point | null, see: (p: Point) => boolean) => { let r = null; for (let t = 0; t < seconds; t += 1 / 30) r = a.update(1 / 30, at, goal, see, flat); return r; };

test('food above, below and level is told apart', () => {
  assert.equal(lift(me(20), { x: 5, y: 40, z: 0 }, flat), 1); assert.equal(lift(me(20), { x: 5, y: 1, z: 0 }, flat), -1); assert.equal(lift(me(20), { x: 5, y: 22, z: 0 }, flat), 0);
  assert.equal(lift(me(20), { x: 200, y: 30, z: 0 }, flat), 0, 'a small difference far away does not matter yet');
});

test('a slope between two that keep to the floor does not count', () => {
  const hill = (x: number) => x * 0.5; assert.equal(lift(me(0.5), { x: 40, y: 20.5, z: 0 }, hill), 0); assert.equal(lift(me(0.5), { x: 40, y: 50, z: 0 }, hill), 1);
});

test('the arrow shows at once for a new start, and stays while food is out of the picture', () => {
  const a = new FoodArrow(), goal = () => ({ x: 30, y: 0, z: 0 }); const first = a.update(1 / 30, me(), goal, hidden, flat); assert.ok(first); assert.ok(Math.abs(first.way - Math.PI / 2) < 1e-9); assert.ok(run(a, 60, me(), goal, hidden));
});

test('it leaves food alone that is plain to see, unless that is far above or below', () => {
  const a = new FoodArrow(); assert.equal(run(a, 2, me(), () => ({ x: 20, y: 0, z: 0 }), seen), null); assert.equal(run(a, 2, me(), () => ({ x: 20, y: 30, z: 0 }), seen)?.lift, 1);
});

test('it does not flicker when food slips out of the picture for a moment', () => {
  const a = new FoodArrow(), goal = () => ({ x: 20, y: 0, z: 0 }); run(a, 2, me(), goal, seen); assert.equal(run(a, 0.3, me(), goal, hidden), null); assert.ok(run(a, 0.5, me(), goal, hidden));
});

test('it swings round to other food instead of jumping, and knows straight up', () => {
  const a = new FoodArrow(); let goal = { x: 30, y: 0, z: 0 }; run(a, 1, me(), () => goal, hidden); goal = { x: 0, y: 0, z: 30 }; const s = run(a, 0.25, me(), () => goal, hidden)!; assert.ok(s.way > 0.1 && s.way < 1.5, String(s.way));
  assert.equal(run(a, 1, me(), () => ({ x: 1, y: 30, z: 0 }), hidden)!.sheer, true); assert.equal(a.update(1 / 30, me(), null, hidden, flat), null);
});
