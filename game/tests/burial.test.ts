import test from 'node:test';
import assert from 'node:assert/strict';
import { Burial, dateText, epoch, UNDER, YEARS } from '../src/game/burial.ts';

const run = (b: Burial, until: string, ready = true) => { let t = 0; while (b.act !== until && t < 120) { b.update(1 / 60, ready); t += 1 / 60; } return t; };

test('the ending runs in order, and the wall takes the same time to arrive for every size of animal', () => {
  const times = [0.6, 1, 3.9].map((scale) => { const b = new Burial(); b.begin(scale); const t = run(b, 'under'); assert.ok(b.gap <= 0); return t; });
  for (const t of times) { assert.ok(t > 6 && t < 11, `${t} s`); assert.ok(Math.abs(t - times[0]) < 0.1); }
  const b = new Burial(); b.begin(1); run(b, 'under'); const under = run(b, 'years'), years = run(b, 'reveal'); assert.ok(Math.abs(under - UNDER) < 0.1 && Math.abs(years - YEARS) < 0.1);
});
test('the water is clear before the front arrives, black before the years begin, and clear again afterwards', () => {
  const b = new Burial(); b.begin(1); b.update(0.1); assert.equal(b.murk(0), 0); assert.equal(b.dark, 0); run(b, 'under'); for (let i = 0; i < 240; i++) b.update(1 / 60);
  assert.equal(b.murk(-15), 1); assert.ok(b.dark > 0.99); b.stop(); assert.equal(b.murk(0), 0); assert.equal(b.dark, 0); assert.equal(b.shake, 0);
});
test('a slow device waits in the dark until the rock is ready', () => {
  const b = new Burial(); b.begin(1); run(b, 'years'); for (let i = 0; i < 60 * 40; i++) b.update(1 / 60, false); assert.equal(b.act, 'years'); b.update(1 / 60, true); assert.equal(b.act, 'reveal');
});
test('the count starts 505 million years ago, only goes down, stops in 1909 and ends today', () => {
  assert.equal(dateText(0), '505 million years ago'); assert.equal(dateText(1), 'Today'); assert.equal(dateText(0.85), '1909'); assert.match(epoch(0.85), /1909/); assert.match(epoch(0), /settles/);
  let last = 506; for (let p = 0; p < 0.82; p += 0.01) { const n = parseInt(dateText(p)); assert.ok(n <= last && n >= 1); last = n; }
  const rise = parseInt(dateText(0.68)); assert.ok(rise > 45 && rise < 130, `the Rockies rise at ${rise} million years ago`);
});
