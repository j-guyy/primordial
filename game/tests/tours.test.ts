import test from 'node:test';
import assert from 'node:assert/strict';
import { AFTER, BLOOM, legAt, rising } from '../src/data/tours.ts';
import { OHIO_EPOCHS, ohioDate, ohioEpoch } from '../src/game/ohio-years.ts';
import { Burial } from '../src/game/burial.ts';

test('time only runs forward, without gaps, from every Cambrian place to Ohio in under a minute', () => {
  for (const from of [518, 505, 499]) { const legs = rising(from), all = [...legs, BLOOM]; assert.equal(all[0].age[0], from); for (let i = 1; i < all.length; i++) assert.equal(all[i].age[0], all[i - 1].age[1]); assert.equal(BLOOM.age[1], 446); assert.ok(all.reduce((s, l) => s + l.long, 0) < 60); }
});
test('after Ohio the ages, the ice and the sea level join up from one stretch to the next', () => {
  assert.equal(AFTER[0].age[0], 446); assert.ok(AFTER.reduce((s, l) => s + l.long, 0) < 60);
  for (let i = 1; i < AFTER.length; i++) { const a = AFTER[i - 1], b = AFTER[i]; assert.equal(b.age[0], a.age[1]); assert.ok(b.age[1] < b.age[0]); if (a.ice && b.ice) assert.equal(b.ice[0], a.ice[1]); assert.equal(b.fall?.[0] ?? 0, a.fall?.[1] ?? 0); }
  assert.equal(AFTER.at(-1)!.fall![1], 0);
});
test('the ring only spreads after the asteroid breaks up, is called an idea before it is there, and has room to finish', () => {
  const l = rising(505).find((x) => x.ring !== undefined)!; assert.ok(l.age[0] >= 466 && l.age[1] <= 466); const idea = l.words.find(([, w]) => /idea/.test(w))!; assert.ok(idea[0] <= l.ring! && l.ring! + 6 < l.long);
});
test('every line stays long enough to read', () => {
  for (const l of [...rising(505), BLOOM, ...AFTER]) l.words.forEach(([at, text], i) => { const till = l.words[i + 1]?.[0] ?? l.long; assert.ok(till - at >= text.length / 24, `${(till - at).toFixed(1)} s for: ${text}`); });
});
test('a moment falls in the right stretch', () => { const legs = [{ long: 2 }, { long: 4 }]; assert.deepEqual(legAt(legs, 1), [0, 0.5]); assert.deepEqual(legAt(legs, 3), [1, 0.25]); assert.equal(legAt(legs, 6), null); });
test('the count in Ohio starts at 446 million years, only goes down, and ends today', () => {
  assert.equal(ohioDate(0), '446 million years ago'); assert.equal(ohioDate(1), 'Today'); assert.equal(ohioDate(0.85), 'The 1970s'); let last = 447; for (let p = 0; p < 0.82; p += 0.01) { const n = parseInt(ohioDate(p)); assert.ok(n <= last && n >= 1); last = n; } for (const [at, text] of OHIO_EPOCHS) assert.equal(ohioEpoch(at), text);
});
test('a storm that gathers first only makes the mud come later', () => {
  const till = (lead?: number) => { const b = new Burial(); b.begin(1, lead); let t = 0; while (b.act !== 'under' && t < 60) { b.update(1 / 60, true); t += 1 / 60; } return t; }; const plain = till(), storm = till(8.5); assert.ok(storm > plain + 3 && storm < 25, `${plain} s, ${storm} s`);
});
test('storm mud rises around the animal without a break, and covers it before the light is gone', () => {
  const b = new Burial(); b.begin(1.4, 8.5, 5); let last = 0, murk = 0, covered = -1, dark = -1;
  for (let t = 0; b.act !== 'years' && t < 60; t += 1 / 60) { b.update(1 / 60); if (b.act === 'years') break; assert.ok(b.cover >= last - 1e-6 && b.cover - last < 0.02 && b.stirred >= murk - 1e-6 && b.stirred - murk < 0.02); last = b.cover; murk = b.stirred; if (covered < 0 && last > 0.98) covered = t; if (dark < 0 && b.dark > 0.98) dark = t; }
  assert.ok(covered > 0 && covered < dark, `covered at ${covered} s, dark at ${dark} s`);
});
