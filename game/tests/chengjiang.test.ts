import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDelta, DELTA } from '../src/creature/delta.ts';
import { CHENGJIANG } from '../src/data/chengjiang.ts';
import { AGE, AMPLECTOBELUA_STAGES, Breath, Brood, dateText, dimness, epoch, EPOCHS, filling, Flood, FUXIANHUIA_STAGES, HAIKOUICHTHYS_STAGES, handful, PROWLERS, prowls, RECOVER, STANDS, staleness, Swept, YOUNG } from '../src/game/delta.ts';
import { Stalker } from '../src/game/stalker.ts';

const seeded = (n = 1) => () => (n = (n * 16807) % 2147483647) / 2147483647, flat = () => 0;

test('the sizes are those of the fossils', () => {
  assert.equal(HAIKOUICHTHYS_STAGES.at(-1)!.length, 2.5); assert.equal(FUXIANHUIA_STAGES.at(-1)!.length, 8); assert.deepEqual([AMPLECTOBELUA_STAGES[0].length, AMPLECTOBELUA_STAGES.at(-1)!.length], [10, 90]);
  for (const s of [HAIKOUICHTHYS_STAGES, FUXIANHUIA_STAGES, AMPLECTOBELUA_STAGES]) s.forEach((x, i) => assert.ok(!i || x.length > s[i - 1].length));
});

test('a flood spreads overhead, rains down, clears, and comes back', () => {
  const f = new Flood(seeded(3)), seen: string[] = []; f.onPhase = (p) => seen.push(p); let most = 0; for (let t = 0; t < 400; t += 0.1) { f.update(0.1, true); most = Math.max(most, f.at(-300, 20)); } assert.deepEqual(seen.slice(0, 5), ['ceiling', 'rain', 'clearing', 'calm', 'ceiling']); assert.ok(most > 0.9);
  const still = new Flood(seeded(3)); for (let t = 0; t < 400; t += 0.1) still.update(0.1, false); assert.equal(still.phase, 'calm');
});

test('fresh water is worst high up near the river, and there are two ways to live through it', () => {
  const worst = (x: number, above: number, spared = 0) => { const f = new Flood(seeded(5)), b = new Breath(); f.start(); let low = 1; for (let t = 0; t < 60; t += 0.05) { f.update(0.05, true); b.update(0.05, f.at(x, above), staleness(x, above), spared); low = Math.min(low, b.level); } return low; };
  assert.equal(worst(-300, 20), 0); assert.ok(worst(-300, 0.5) > 0.3); assert.ok(worst(230, 20) > 0.95); assert.equal(worst(-300, 0.5, 1), 1);
  assert.ok(dimness(-300) === 0 && dimness(300) === 1); assert.ok(staleness(600, 2) > 0.9 && staleness(600, 30) === 0 && staleness(100, 2) === 0);
});

test('strength runs out in the time it should, and comes back in good water', () => {
  const b = new Breath(); let t = 0; while (!b.update(0.1, 1, 0) && t < 99) t += 0.1; assert.ok(Math.abs(t - STANDS.fresh) < 0.3); for (let i = 0; i < RECOVER * 10 + 2; i++) b.update(0.1, 0, 0); assert.ok(b.level > 0.999);
});

test('mud can be swept once, until a flood brings more', () => { const s = new Swept(); assert.ok(s.sweep(5, 5, 2) > 3); assert.equal(s.sweep(5, 5, 2), 0); assert.ok(s.has(5, 5) && !s.has(20, 5)); s.clear(); assert.ok(s.sweep(5, 5, 2) > 3); });

test('young that are fed grow up, and losing all of them does not break anything', () => {
  const b = new Brood(); assert.equal(b.here.length, YOUNG); const [one, ...rest] = b.young; let left = false; for (let i = 0; i < 99 && !left; i++) left = b.feed(one, 0.5); assert.ok(left && b.raised === 1 && !b.over); assert.equal(b.feed(one, 1), false); rest.forEach((y) => b.lose(y)); b.lose(one); assert.ok(b.over && b.raised === 1);
  for (let i = 0; i < 200; i++) b.update(0.1); assert.ok(one.length > 3.9 && rest[0].length < 1.5);
});

test('a hunter catches prey that stays put and misses prey that darts aside', () => {
  const run = (id: string, length: number, dash: number, dodge: boolean) => { let caught = 0; for (let n = 0; n < 40; n++) {
    const s = new Stalker(PROWLERS[id], seeded(n + 3)), me = { x: 0, y: 6, z: 0, vx: 0, vz: 0, length, speed: 5, hidden: false, wanted: true }; s.begin(0, 0, 30, flat); let went = 0; for (let t = 0; t < 60 && !s.escaped; t += 1 / 60) { if (dodge && s.mood === 'dart' && went < 0.6) { const side = s.yaw + Math.PI / 2; me.x += Math.sin(side) * dash / 60; me.z += Math.cos(side) * dash / 60; went += 1 / 60; } if (s.update(1 / 60, me, flat, 40)) { caught++; break; } if (s.mood === 'roam') went = 0; }
  } return caught; };
  for (const [id, length, dash] of [['isoxys', 2, 48], ['amplectobelua', 10, 45]] as const) { assert.ok(run(id, length, dash, false) > 24, id); assert.ok(run(id, length, dash, true) < 10, `${id} dodge`); }
  assert.ok(prowls('isoxys', 2) && !prowls('isoxys', 8)); for (const id in PROWLERS) assert.ok(!prowls(id, 90));
});

test('a bigger hunter takes more at once, and one small fish is not a meal for it', () => { assert.equal(handful(10, 4), 1); assert.ok(handful(90, 4) >= 4); assert.equal(filling(10, 3, 1), 1); assert.ok(filling(90, 4, 1) < 0.4 && filling(90, 4, 5) === 1); });

test('the models are sound, light, and never drawn black', () => {
  assert.equal(DELTA.length, 12);
  for (const id of DELTA) for (const detail of [1, 0.55]) { const k = buildDelta(id, detail), g = k.geometry(), p = g.attributes.position.array, n = g.attributes.normal; assert.ok([...p].every(Number.isFinite), id); assert.ok(k.triangles < 13000, `${id} ${k.triangles}`); let bad = 0; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.equal(bad, 0, id); }
});

test('the count of years runs from the flood to today', () => {
  assert.equal(EPOCHS[0][0], 0); assert.equal(epoch(0), EPOCHS[0][1]); assert.equal(epoch(1), EPOCHS.at(-1)![1]); assert.equal(dateText(0), `${AGE} million years ago`); assert.equal(dateText(0.85), '1984'); assert.equal(dateText(1), 'Today');
});

test('what scientists argue about is marked as a guess', () => { const f = CHENGJIANG.find((c) => c.id === 'fuxianhuia')!; assert.ok([...f.lived, ...f.known].some((n) => /young/.test(n.text) && n.evidence === 'guess')); assert.equal(CHENGJIANG.length, 12); });
