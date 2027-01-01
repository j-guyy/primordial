import assert from 'node:assert/strict';
import { DIICTODON_LYING, DIICTODON_NOTES, nuweveldDate, nuweveldEpoch, NUWEVELD_REMAINS, NUWEVELD_TRUTH } from '../src/data/nuweveld-burial.ts';
import { test } from 'node:test';
import { old } from '../src/game/burrow.ts';
import { Diictodon, DIICTODON_STAGES } from '../src/game/diictodon.ts';
import { FLOOD, ground, lumps, site } from '../src/game/leeukloof.ts';
import { Life } from '../src/game/life.ts';
import { DOORS, Town } from '../src/game/town.ts';
import { DT, mind, think, type How } from './burrow-player.ts';

/** Plays one size. */
const play = (stage: number, how: How, seed = 1, most = 260) => { const life = new Life({ stage }, DIICTODON_STAGES), G = new Diictodon(life, undefined, seed), c = mind(), said: Record<string, number> = {}; let t = 0, deaths = 0; G.begin(); while (t < most && life.stage === stage) { G.update(DT, think(G, how, c)); c.t += DT; t += DT; for (const n of G.news.splice(0)) said[n] = (said[n] ?? 0) + 1; assert.ok(Number.isFinite(G.me.x + G.me.z + G.me.y + G.me.yaw)); if (!life.alive) { deaths++; G.begin(); } } return { t, deaths, said, done: life.stage > stage, G }; };

test('every door lies above the floods, in ground that is good to dig in', () => { for (const d of DOORS) { assert.ok(ground(d.x, d.z) > FLOOD); assert.equal(site(d.x, d.z), 'good'); } });
test('a burrow slants down from its door and never comes up through the ground', () => { const b = old(0, 0, 1, 7, 160, 0.5, 14); assert.equal(b.door.deep, 0); let was = 0; for (const n of b.nodes) { assert.ok(n.deep >= was && n.deep <= 46.01); was = n.deep; } assert.ok(was > 40); });
for (const how of ['careful', 'clumsy'] as How[]) test(`a ${how} player gets through the first three sizes`, () => { for (const s of [0, 1, 2]) { const r = play(s, how, 3); assert.ok(r.done, `size ${s} after ${r.t | 0} s`); assert.ok(r.deaths < 3, `${r.deaths} deaths at size ${s}`); } });
test('the home that is dug has one door, a chamber at its end and no lump of lime in its way', () => { const r = play(1, 'careful'), b = r.G.own!; assert.ok(b.tip.run >= 150 && b.nodes.every((n) => lumps(n.x, n.z, 20).every((l) => Math.hypot(l.x - n.x, l.z - n.z) > l.r * 0.8 || n.run < 14))); });
test('a hunter overhead strikes whoever goes on digging, and leaves whoever keeps still', () => { const loud = [1, 3, 4].reduce((n, s) => n + (play(2, 'careless', s).said.hurt ?? 0), 0), still = [1, 3, 4].reduce((n, s) => n + (play(2, 'careful', s).said.hurt ?? 0), 0); assert.ok(loud > 0 && still === 0, `${loud} ${still}`); });
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) for (const s of [0, 1, 2]) assert.ok(!play(s, how, 1, 120).done, `${how} got through size ${s}`); });
test('the neighbours eat, flee into the ground and come out again', () => { const T = new Town(undefined, 2), seen = new Set<string>(); for (let t = 0; t < 240; t += DT) { T.update(DT, { x: 9e3, y: 0, z: 9e3, yaw: 0, L: 20, speed: 0, hidden: true, safe: true }, null); for (const f of T.folk) seen.add(f.mood); for (const q of T.told) seen.add(q.what); } for (const m of ['graze', 'look', 'bolt', 'in']) assert.ok(seen.has(m), m); });
test('the whole life ends with both young carried out of the flood, in burrows of many shapes', () => {
  for (const [how, seed] of [['careful', 1], ['careful', 4], ['clumsy', 1], ['clumsy', 3], ['careless', 2]] as [How, number][]) { const life = new Life(null, DIICTODON_STAGES), G = new Diictodon(life, undefined, seed), c = mind(); let t = 0, deaths = 0; G.begin(); while (t < 500 && !life.legacy) { G.update(DT, think(G, how, c)); c.t += DT; t += DT; G.news.length = 0; if (!life.alive) { deaths++; G.begin(); } } assert.ok(life.legacy, `${how} ${seed}: still at size ${life.stage}`); assert.equal(G.night.left, 0); assert.ok(deaths < 5, `${deaths} deaths`); }
});
test('the flood drowns whoever does nothing, and keys held or mashed never get the young out', () => { for (const how of ['hold', 'mash'] as How[]) { const r = play(3, how, 2, 150); assert.ok(!r.G.life.legacy && r.deaths > 0, how); } });
test('the ending says what is known with a source, and what is guessed', () => { let was = -1; for (const [at, text] of DIICTODON_LYING) { assert.ok(at > was && text); was = at; } assert.ok(nuweveldEpoch(0) && nuweveldEpoch(1)); assert.equal(nuweveldDate(1), 'Today'); assert.match(nuweveldDate(0), /^257 million/); for (const n of [...DIICTODON_NOTES, NUWEVELD_REMAINS.diictodon.note, ...NUWEVELD_TRUTH.diictodon]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text); for (const k of ['fossil', 'inferred', 'guess']) assert.ok(NUWEVELD_TRUTH.diictodon.some((n) => n.evidence === k), k); });
