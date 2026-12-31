import test from 'node:test';
import assert from 'node:assert/strict';
import { Maze, WIDE } from '../trials/coral-chase/maze.ts';
import { Chase, SIZES } from '../trials/coral-chase/chase.ts';
import { play, STYLES } from '../trials/coral-chase/bot.ts';

test('every maze lets a small fish out of every room, every size out of the middle, and the giant in nowhere', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const m = new Maze(seed), wide = (i: number) => SIZES[i].r * 2 + 0.2;
    assert.ok(m.exits(wide(0)).every(Boolean), `maze ${seed} shuts a small fish in`);
    for (const i of [1, 2]) assert.ok(m.exits(wide(i))[m.home], `maze ${seed} shuts size ${i} in`);
    for (const g of m.gaps) { const free = m.clearance(g.x, g.z); assert.ok(free * 2 > g.w - 0.6, `gap of ${g.w} in maze ${seed} has ${free * 2} free`); assert.ok(free < 7.5 && g.w <= WIDE); }
  }
});
test('swimming into coral slides along it and never throws the fish back', () => {
  const c = new Chase(4); let steps = 0;
  for (let i = 0; i < 3000; i++) { const a = Math.floor(i / 150) * 1.1, x = c.me.x, z = c.me.z; c.update(1 / 60, { x: Math.sin(a), z: Math.cos(a), dash: false }); if (i % 150 > 20 && !c.down) { steps++; assert.ok((c.me.x - x) * Math.sin(a) + (c.me.z - z) * Math.cos(a) > -0.35, `thrown back at step ${i}`); } }
  assert.ok(steps > 1000);
});
test('a meal counts only back in the coral, and is lost when caught', () => {
  const c = new Chase(2); c.belly = 5; c.chain = 1; c.me.inside = false; c.me.x = 200; c.me.z = 0; c.giant.x = 206; c.giant.z = 0; c.giant.mood = 'charge'; c.giant.h = -Math.PI / 2;
  c.update(1 / 60, { x: 0, z: 0, dash: false }); assert.equal(c.belly, 0); assert.equal(c.caught.length, 1); assert.equal(c.grown, 0);
  for (let i = 0; i < 120; i++) c.update(1 / 60, { x: 0, z: 0, dash: false }); assert.ok(c.me.inside); c.belly = 5; c.chain = 1;
  for (let i = 0; i < 60; i++) c.update(1 / 60, { x: 0, z: 0, dash: false }); assert.equal(c.belly, 0); assert.ok(c.grown >= 5);
});
test('a test player can grow up, and is caught now and then rather than all the time', () => {
  const lives = [1, 2, 3, 4].map((s) => play(s, STYLES[1])); assert.ok(lives.filter((c) => c.over).length >= 3); assert.ok(lives.every((c) => c.caught.length < 12));
});
