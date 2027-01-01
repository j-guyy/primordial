import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { KarooHide, type KarooKind } from '../src/creature/karoo-beasts.ts';
import { KAROO_ANIMALS } from '../src/data/karoo.ts';
import { karooDate, karooEpoch, KAROO_LYING, KAROO_NOTES, KAROO_PLACE, KAROO_REMAINS, KAROO_TRUTH } from '../src/data/karoo-burial.ts';
import { GLADE, inland, karoo, STANDS, sunken, TREES } from '../src/game/karoo.ts';
import { POOL, WAY } from '../src/game/last-trail.ts';
import { Valley } from '../src/game/valley.ts';
import { fern, horsetail, meat, trizygia } from '../src/world/karoo-plants.ts';
import { play, type How } from './hunter-player.ts';

test('trees and plants stand on dry land, clear of the gullies and of the place where a life begins', () => {
  for (const t of TREES) assert.ok(inland(t.x, t.z) > 0 && sunken(t.x, t.z) < 40, `tree at ${t.x.toFixed()} ${t.z.toFixed()}`);
  for (const s of STANDS) assert.ok(inland(s.x, s.z) > 0 && Math.hypot(s.x - GLADE.x, s.z - GLADE.z) > s.r, 'a stand in the glade'); for (const q of WAY) assert.ok(sunken(q.x, q.z) < 20, 'the last trail goes through a gully'); assert.ok(inland(POOL.x, POOL.z) < 0);
});
test('the valley lives by itself: herds graze, hunters catch some of them, and nobody jumps, except that a dead one is replaced out of sight', () => {
  const V = new Valley(karoo, 3), me = { x: 9000, y: 0, z: 9000, yaw: 0, L: 90, speed: 0, crouch: 0, tall: 40, safe: true } as any, all = () => [...V.herd, V.dapto, V.mosch.body, V.giant.body], was = all().map((w) => ({ x: w.x, z: w.z, gone: w.gone, harm: w.harm })), moods = new Set<string>(); let worst = 0, caught = 0;
  for (let i = 0; i < 30 * 300; i++) { V.update(1 / 30, me); all().forEach((w, k) => { moods.add(w.mood); assert.ok(Number.isFinite(w.x + w.y + w.z + w.yaw), w.id); if (w.gone <= 0 && was[k].gone <= 0 && was[k].harm < 1) worst = Math.max(worst, Math.hypot(w.x - was[k].x, w.z - was[k].z) / w.L); if (w.harm >= 1) caught++; was[k] = { x: w.x, z: w.z, gone: w.gone, harm: w.harm }; }); }
  assert.ok(moods.has('graze') && moods.has('flee'), [...moods].join()); assert.ok(caught > 0, 'nobody was ever caught'); assert.ok(worst < 0.3, `a jump of ${worst.toFixed(2)} lengths`);
});
for (const how of ['careful', 'clumsy'] as How[]) test(`a ${how} player gets through every size`, () => {
  for (const stage of [0, 1, 2]) { const r = play(stage, how, 1, 300); assert.ok(r.done, `size ${stage} after ${r.t} s`); assert.ok(r.deaths < 3, `${r.deaths} deaths at size ${stage}`); } const r = play(3, how, 1, 300); assert.equal(r.said['trail:down'], 1, 'the last hunt'); assert.ok(r.deaths < 3);
});
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) { assert.ok(!play(1, how, 1, 200).done, `${how} grew up`); assert.ok(!play(2, how, 1, 200).done, `${how} grew up`); assert.ok(!play(3, how, 1, 200).said['trail:down'], `${how} won`); } });
for (const kind of ['inostrancevia', 'younginostrancevia', 'moschorhinus', 'lystrosaurus', 'younglystrosaurus', 'daptocephalus'] as KarooKind[]) test(`${kind}: every corner is sound and hangs on a bone`, () => {
  const h = new KarooHide(kind, 0.35), { data, wide, index } = h.raw; assert.ok(h.points > 500 && data.every(Number.isFinite) && index.every((i) => i < h.points)); for (let i = 0; i < h.points; i++) { const w = data.slice(i * wide + 14, i * wide + 18).reduce((a, b) => a + b, 0); assert.ok(Math.abs(w - 1) < 0.02, `corner ${i} hangs by ${w}`); }
});
for (const [name, build] of Object.entries({ horsetail, fern, trizygia, meat })) test(`${name}: whole, with sound normals`, () => { for (const d of [0.4, 1]) { const g = (build as (k: Kit, s: number) => Kit)(new Kit(d), 1).geometry(), n = g.attributes.normal; let bad = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k); for (let i = 0; i < n.count; i++) if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.05) bad++; assert.ok(bad < n.count * 0.01, `${bad} bad normals`); } });
test('every entry and every line of the ending says what is known with a source, and what is guessed', () => {
  for (const c of KAROO_ANIMALS) { assert.ok(c.known!.some((n) => n.source), c.id); assert.ok([...c.known!, ...c.lived!].every((n) => n.evidence === 'guess' || n.source?.[1].startsWith('https://')), c.id); assert.ok(!JSON.stringify(c).includes('—'), c.id); }
  let was = -1; for (const [at, text] of KAROO_LYING) { assert.ok(at > was && text); was = at; } assert.ok(karooEpoch(0) && karooEpoch(1)); assert.equal(karooDate(1), 'Today'); assert.ok(KAROO_PLACE.length > 20);
  for (const n of [...KAROO_NOTES, KAROO_REMAINS.inostrancevia.note, ...KAROO_TRUTH.inostrancevia]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text); for (const k of ['fossil', 'inferred', 'guess']) assert.ok(KAROO_TRUTH.inostrancevia.some((t) => t.evidence === k), k);
});
