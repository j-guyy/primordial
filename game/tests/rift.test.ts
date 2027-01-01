import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COELUROSAURAVUS_STAGES, CROSSINGS, Glider } from '../src/game/glider.ts';
import { Life } from '../src/game/life.ts';
import { COVE, inland, rift, stem, thick, TREES } from '../src/game/rift.ts';
import { Kit } from '../src/creature/kit.ts';
import * as flora from '../src/world/rift-plants.ts';
import { play, type How } from './glider-player.ts';

/** The same insects and the same luck in every run. */ const SEED = 11;
const born = (stage = 0) => { const l = new Life(null, COELUROSAURAVUS_STAGES); l.stage = stage; l.length = l.now.length; const G = new Glider(l, SEED); G.begin(); return G; };
test('the woods stand on land, apart from each other, on both sides of a cove of open water', () => {
  for (const t of TREES) { assert.ok(inland(t.x, t.z) > 30, `tree ${t.i} stands in the lake`); for (const o of TREES) if (o.i > t.i) assert.ok(Math.hypot(o.x - t.x, o.z - t.z) > thick(t, 0) + thick(o, 0) + 30, `trees ${t.i} and ${o.i} touch`); }
  assert.ok(rift(COVE.x, 0) < -20 && rift(COVE.x, -900) < -5, 'the cove is water'); for (const s of [-1, 1]) assert.ok(TREES.some((t) => t.tall > 1600 && Math.sign(t.x - COVE.x) === s && Math.abs(t.x - COVE.x) < 2000), 'tall trees to cross from');
});
test('a glider never ends up inside a stem or under the ground', () => { const G = born(1); let worst = 0; play(G, 60, { how: 'clumsy', done: (g) => { const m = g.me; assert.ok(m.y > Math.min(0, rift(m.x, m.z)) - 3, `under the ground in ${g.state}`); if (g.state === 'air') for (const t of TREES) { const h = m.y - t.foot; if (h > 0 && h < t.tall) { const c = stem(t, h); worst = Math.max(worst, thick(t, h) - Math.hypot(m.x - c.x, m.z - c.z)); } } return false; } }); assert.ok(worst < 12, `${worst.toFixed(1)} cm deep in a stem`); });
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} player gets through every size`, () => {
  for (const [stage, most] of [[0, 240], [1, 300], [2, 260]]) { const G = born(stage), r = play(G, most, { how, done: (g) => (stage < 2 ? g.life.stage > stage : g.crossed >= CROSSINGS) }); console.log(how, stage, r.time.toFixed(0), 's, deaths', r.deaths, JSON.stringify(r.said)); assert.ok(r.time < most, `size ${stage} takes longer than ${most} s`); assert.ok(r.deaths <= (how === 'clumsy' ? 3 : 1), `${r.deaths} deaths at size ${stage}`); }
});
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) { const G = born(0); play(G, 300, { how }); assert.ok(G.life.stage < 2, `${how} grew up`); const A = born(2); play(A, 180, { how }); assert.ok(A.crossed < CROSSINGS, `${how} crossed`); } });
for (const id of ['glossopteris', 'sapling', 'conifer', 'distant', 'schizoneura', 'lepidopteris', 'thinnfeldia', 'lycopod', 'sitter', 'flyer', 'pinions'] as const) test(`${id}: whole, with sound normals, near and far`, () => {
  for (const [detail, fine] of [[0.4, 0], [1, 1]]) { const build = flora[id] as (k: Kit, s: number, f?: number) => Kit, g = (/glosso|sapling|conifer/.test(id) ? build(new Kit(detail), 1, fine) : build(new Kit(detail), 1)).geometry(), n = g.attributes.normal; let bad = 0; assert.ok(n.count > 20); for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), k); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); }
});
const night = () => { const G = born(2); G.crossed = CROSSINGS; G.begin(); return G; };
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} player gets home on the night that breaks the forest`, () => { const G = night(), r = play(G, 300, { how, done: (g) => g.life.legacy > 0 }); G.mend(); assert.ok(r.time < 300 && r.deaths < 4, JSON.stringify(r.said)); assert.ok(r.said.leap >= 4, 'too short a way'); });
test('a tree that somebody clings to for too long comes down, throws them off, and stands again the next time', () => { const G = night(), t = G.tree!; let over = false; for (let i = 0; i < 600 && !over; i++) { G.update(1 / 30, { side: 0, ahead: 0, look: 0, leap: false, jump: false, run: false, bite: false }, true); over = G.news.includes('thrown'); } assert.ok(over && t.fall! > 0.9); G.begin(); assert.ok(!t.fall && G.storm, 'the storm has to start again, with all trees up'); G.mend(); });
