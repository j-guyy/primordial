import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../src/core/pace.ts';

/** Plays `seconds` on a machine that needs `cost` ms for a picture at a ratio of 1, and at least `least` ms for any. Returns how often the ratio changed. */
function play(p: Pace, seconds: number, cost: number, least = 16.7): number { let n = 0; for (let t = 0; t < seconds * 1000;) { const need = cost * p.ratio ** 2, ms = Math.max(least, Math.ceil(need / 16.7) * 16.7); t += ms; if (p.feel(ms)) n++; } return n; }

test('a fast machine keeps every dot', () => { const p = new Pace(2); assert.equal(play(p, 60, 2), 0); assert.equal(p.ratio, 2); });
test('a slow one gets fewer dots until it is smooth, and does not swing to and fro', () => {
  const p = new Pace(2); play(p, 10, 8); assert.ok(8 * p.ratio ** 2 <= 17, `still slow at ${p.ratio}`);
  assert.ok(play(p, 300, 8) <= 12, 'tries again only now and then'); assert.ok(p.ratio > 1.2, `needlessly coarse at ${p.ratio}`);
});
test('it recovers when the load goes away', () => { const p = new Pace(2); play(p, 10, 12); const low = p.ratio; play(p, 120, 3); assert.ok(p.ratio > low * 1.4); });
test('one late picture and a hidden page change nothing', () => { const p = new Pace(2); for (let i = 0; i < 2000; i++) assert.equal(p.feel(i % 50 === 0 ? 180 : i % 333 === 0 ? 9000 : 16.7), false); assert.equal(p.ratio, 2); });
test('a phone that only ever shows 30 pictures a second does not end up coarse', () => { const p = new Pace(1.25); play(p, 20, 4, 33.4); assert.ok(p.ratio > 1.1, `${p.ratio}`); });
