import assert from 'node:assert/strict';
import test from 'node:test';
import { FEZOUATA_IDS, fezouataFlock } from '../src/creature/fezouata.ts';
import { relief, scour, seats, zone } from '../src/world/seabed.ts';
import { FEZOUATA } from '../src/data/fezouata.ts';
import { AEGIROCASSIS_STAGES, after, AGE, AMPYX_STAGES, CARCINOSOMA_STAGES, clean, dateText, EPOCHS, epoch, MENU, PROWLERS, worth } from '../src/game/fezouata.ts';
import { Stalker } from '../src/game/stalker.ts';

const seeded = (n = 1) => () => (n = (n * 16807) % 2147483647) / 2147483647, flat = () => 0;

test('the grown sizes are those of the fossils, and every stage is larger than the last', () => {
  assert.equal(AEGIROCASSIS_STAGES.at(-1)!.length, 210); assert.equal(AMPYX_STAGES.at(-1)!.length, 2); assert.ok(CARCINOSOMA_STAGES.at(-1)!.length <= 30);
  for (const s of [AEGIROCASSIS_STAGES, AMPYX_STAGES, CARCINOSOMA_STAGES]) s.forEach((x, i) => assert.ok(!i || (x.length > s[i - 1].length && s[i - 1].food > 0)));
});

test('every animal here has a model that is sound, and a card', () => {
  for (const id of FEZOUATA_IDS) { const g = fezouataFlock(id, 1, 1).mesh.geometry, p = g.attributes.position.array, n = g.attributes.normal; assert.ok([...p].every(Number.isFinite), id); let bad = 0; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.equal(bad, 0, id); }
  assert.equal(FEZOUATA.length, 22); for (const c of FEZOUATA) assert.ok(c.id === 'fezouatatube' || FEZOUATA_IDS.includes(c.id), c.id);
});

test('nothing hunts the grown ones, and whatever hunters eat lives here', () => {
  assert.ok(!Object.keys(PROWLERS).some((id) => after(id, 210) || after(id, 150))); assert.ok(after('falciscaris', 20) && after('scorpion', 70) && after('elder', 7)); for (const m of Object.values(MENU).flat()) assert.ok(FEZOUATA.some((c) => c.id === m), m);
});

test('a steep strike leaves the mud where it is, and a flat one does not', () => { assert.ok(clean(1, 3)); assert.ok(clean(3, 2)); assert.ok(!clean(3, 0.5)); assert.ok(worth(0.6, 3) && !worth(0.6, 25) && !worth(28, 25)); });

test('a hunter catches prey that stays put, and misses most that dodge in time', () => {
  const run = (id: string, length: number, dash: number, dodge: boolean) => { let caught = 0; for (let n = 0; n < 30; n++) { const s = new Stalker({ ...PROWLERS[id].how }, seeded(n + 3)), me = { x: 0, y: PROWLERS[id].how.high[0], z: 0, vx: 0, vz: 0, length, speed: 8, hidden: false, wanted: true }; s.begin(0, 0, PROWLERS[id].how.sight * 0.5, flat); for (let t = 0; t < 60 && !s.escaped; t += 1 / 60) { if (dodge && s.mood === 'dart') { const side = s.yaw + Math.PI / 2; me.x += Math.sin(side) * dash / 60; me.z += Math.cos(side) * dash / 60; } if (s.update(1 / 60, me, flat, PROWLERS[id].how.sight * 0.6)) { caught++; break; } } } return caught / 30; };
  for (const [id, l, dash] of [['elder', 7, 48], ['falciscaris', 14, 68]] as const) { const still = run(id, l, 0, false), aside = run(id, l, dash, true); console.log(`# ${id}: still ${still.toFixed(2)}, dodging ${aside.toFixed(2)}`); assert.ok(still > 0.6 && aside < still * 0.6, id); }
});

test('the years after the storm run from then to today', () => { assert.equal(dateText(0), `${AGE} million years ago`); assert.equal(dateText(1), 'Today'); let last = 1e9; for (let u = 0; u < 0.84; u += 0.01) { const y = parseInt(dateText(u)); assert.ok(y <= last); last = y; } EPOCHS.forEach(([at, text]) => assert.equal(epoch(at + 1e-6), text)); });

test('the wide floor changes from place to place, is quiet where the small ones live, and is the same on every visit', () => {
  const all = { sand: 0, shells: 0, meadow: 0, scour: 0 }; let n = 0; for (let x = -7000; x <= 7000; x += 350) for (let z = -7000; z <= 7000; z += 350) { const q = zone(x, z); n++; for (const k of Object.keys(all) as (keyof typeof all)[]) { assert.ok(q[k] >= 0 && q[k] <= 1); all[k] += q[k]; } }
  for (const [k, v] of Object.entries(all)) assert.ok(v / n > 0.05 && v / n < 0.5, `${k} ${v / n}`);
  for (let a = 0; a < 6.28; a += 0.2) for (const r of [0, 150, 300, 520]) { const x = Math.cos(a) * r, z = Math.sin(a) * r; assert.equal(scour(x, z), 0); assert.ok(Math.abs(relief(x, z)) < 5); }
  // Whoever swims low must not run into a hill: storms only cut down.
  for (let x = -7000; x <= 7000; x += 131) assert.ok(relief(x, x * 0.37) < 6);
  const how = { cell: 74, each: 1, seed: 5, size: [1, 2] as [number, number], likes: () => 0.5 }, key = (s: { x: number; z: number }) => `${s.x} ${s.z}`, a = new Set([...seats({ x: 2000, z: 100 }, 500, how)].map(key)), b = [...seats({ x: 2060, z: 130 }, 400, how)].map(key); assert.ok(b.length > 40); assert.ok(b.every((k) => a.has(k)), 'the same things lie there from wherever they are seen');
  assert.equal([...seats({ x: 0, z: 0 }, 600, how)].length, 0, 'the middle keeps its own things');
});
