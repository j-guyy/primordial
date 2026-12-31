import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { Challenger, feeds, GULP, Hold, Lock, MEGAMASTAX_STAGES, Strike, worth, type Temper } from '../src/game/jaws.ts';

const DT = 1 / 30, TEMPERS: Temper[] = ['steady', 'quick', 'false'];
/** Plays a fight: `way` says when to pull. */
const fight = (h: Hold | Lock, way: (phase: string) => boolean, limit = 90, teeth = 1): string => { for (let t = 0; t < limit; t += DT) { const r = h instanceof Hold ? h.update(DT, way(h.rhythm.phase), teeth) : h.update(DT, way(h.rhythm.phase)); if (r === 'swallowed' || r === 'lost' || r === 'won') return r; } return 'none'; };
const patient = (p: string) => p === 'rest';

test('a rush is short, takes a moment to start, and cannot be repeated at once', () => {
  for (const { length } of MEGAMASTAX_STAGES) { const s = new Strike(); assert.ok(s.begin(length)); assert.ok(!s.on); let shot = 0, went = 0; for (let t = 0; t < 1.5; t += DT) { if (s.update(DT)) shot++; if (s.on) went += Strike.speed(length) * DT; if (s.on) assert.ok(!s.begin(length)); } assert.equal(shot, 1); assert.ok(went > length * 1.2 && went < length * 2, `${length}: ${went}`); }
  const s = new Strike(); s.begin(50); while (s.busy) s.update(DT); assert.ok(!s.begin(50)); for (let t = 0; t < 1; t += DT) s.update(DT); assert.ok(s.begin(50));
});
test('giving way wins every fight, and pulling all the time loses it', () => {
  for (const temper of TEMPERS.slice(0, 2)) for (let i = 0; i < 20; i++) { for (const share of [0.26, 0.5]) { const h = new Hold(share, temper, rng(i + 1)); assert.equal(fight(h, patient), 'swallowed'); assert.ok(h.time < 30, `${h.time}`); } assert.equal(fight(new Hold(0.5, temper, rng(i + 1)), () => true), 'lost'); }
  assert.equal(fight(new Hold(0.4), () => false), 'none');
});
/** Somebody who answers `late` seconds after the pull has begun, as a person does. */
const wins = (make: (r: () => number) => Hold | Lock, late: number, mash = false): number => { let won = 0; for (let i = 0; i < 40; i++) { const h = make(rng(i + 1)); let t = 0; const end = fight(h, (p) => { t += DT; return mash ? Math.floor(t / 0.12) % 2 === 0 : p !== 'surge' || h.rhythm.since < late; }); if (end === 'swallowed' || end === 'won') won++; } return won / 40; };
test('whoever lets go when the pull is felt usually wins, and hammering the key does not', () => {
  for (const [share, temper] of [[0.26, 'steady'], [0.36, 'steady'], [0.45, 'quick']] as [number, Temper][]) { const make = (r: () => number) => new Hold(share, temper, r); assert.ok(wins(make, 0.35) >= 0.9, `${share}`); assert.ok(wins(make, 0.7) < 0.3); assert.ok(wins(make, 0, true) < 0.2); }
  TEMPERS.forEach((temper, k) => { const make = (r: () => number) => new Lock(temper, [1, 1.1, 1.4][k], 0.05, r); assert.ok(wins(make, 0.35) >= 0.9, temper); assert.ok(wins(make, 0, true) < 0.2, temper); });
});
test('with broken teeth prey tears loose sooner', () => { const time = (teeth: number) => { const h = new Hold(0.5, 'steady', rng(3)); fight(h, () => true, 90, teeth); return h.time; }; assert.ok(time(0.1) <= time(1)); const grip = (teeth: number) => { const h = new Hold(0.5, 'steady', rng(3)); for (let t = 0; t < 2.2; t += DT) h.update(DT, true, teeth); return h.grip; }; assert.ok(grip(0.1) < grip(1)); });
test('locked jaws go to the one who waits for the other to tire', () => {
  for (const [k, temper] of TEMPERS.entries()) { let lost = 0; for (let i = 0; i < 20; i++) { assert.equal(fight(new Lock(temper, 1 + k * 0.1, -0.4, rng(i + 1)), patient), 'won'); if (fight(new Lock(temper, 1 + k * 0.1, 0, rng(i + 1)), () => true) === 'lost') lost++; } assert.ok(lost >= (temper === 'false' ? 16 : 20), `${temper}: ${lost}`); }
});
test('a rival comes, shows its mouth, rushes in, and leaves when beaten', () => {
  const c = new Challenger(rng(5)), me = { x: 0, y: 0, z: 0, mouth: { x: 0, z: 43 }, length: 100, striking: false }, seen: string[] = []; c.begin(0, 0, 420, 100); for (let t = 0; t < 60 && !seen.includes('caught'); t += DT) { const r = c.update(DT, me); if (r) seen.push(r); } assert.equal(seen[0], 'shows'); assert.equal(seen[1], 'rushes'); assert.ok(seen.includes('caught')); c.mood = 'flee'; c.timer = 9; for (let t = 0; t < 10; t += DT) c.update(DT, me); assert.ok(!c.here);
});
test('small fish go down whole, and big ones are worth holding on to', () => { assert.ok(5 < 25 * GULP && 15 > 50 * GULP); assert.ok(worth(33) > worth(15) && worth(15) > worth(6)); assert.ok(feeds(33) > 3 * feeds(6) && feeds(6) > 0.1); });
