import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { KarooHide, type KarooKind } from '../src/creature/karoo-beasts.ts';
import { KAROO_TRUTH, LYSTRO_LYING, LYSTRO_NOTES, lystroDate, lystroEpoch, KAROO_REMAINS } from '../src/data/karoo-burial.ts';
import { sunken } from '../src/game/karoo.ts';
import { Life } from '../src/game/life.ts';
import { HOLES, HOME, Lystrosaurus, LYSTROSAURUS_STAGES } from '../src/game/lystrosaurus.ts';
import { clubmoss, cushion, shoot, tuber } from '../src/world/karoo-plants.ts';
import { DT, mind, think, type How } from './digger-player.ts';

/** Plays one size. */
const play = (stage: number, how: How, seed = 1, most = 300) => { const life = new Life({ stage }, LYSTROSAURUS_STAGES), G = new Lystrosaurus(life, undefined, seed), c = mind(), said: Record<string, number> = {}; let t = 0, deaths = 0; G.begin(); while (t < most && life.stage === stage && !life.legacy) { G.update(DT, think(G, how, c)); c.t += DT; t += DT; for (const n of G.news.splice(0)) said[n] = (said[n] ?? 0) + 1; assert.ok(Number.isFinite(G.me.x + G.me.z + G.me.yaw)); if (!life.alive) { deaths++; G.begin(); } } return { t, deaths, said, done: life.stage > stage || !!life.legacy, G }; };

test('the holes and the last burrow lie dry, in pairs that lead to each other', () => { for (const [i, h] of HOLES.entries()) { assert.ok(sunken(h.x, h.z) < 6, `hole ${i}`); assert.equal(HOLES[h.to].to, i); } assert.ok(sunken(HOME.x, HOME.z) < 6); });
for (const how of ['careful', 'clumsy'] as How[]) test(`a ${how} player gets through every size and the last night`, () => { for (const s of [0, 1, 2, 3]) { const r = play(s, how, 1, 400); assert.ok(r.done, `size ${s} after ${r.t | 0} s`); assert.ok(r.deaths < 4, `${r.deaths} deaths at size ${s}`); } });
test('whoever takes no care is bitten at every size', () => { for (const s of [0, 1, 2, 3]) { const r = play(s, 'careless', 2, 400); assert.ok((r.said.hurt ?? 0) + (r.said.dead ?? 0) > 0, `size ${s}`); } });
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) for (const s of [0, 1, 2, 3]) assert.ok(!play(s, how, 1, 120).done, `${how} got through size ${s}`); });
test('those that come after the dying are smaller, and the herd is full size again in a new life', () => { const G = new Lystrosaurus(new Life({ stage: 1 }, LYSTROSAURUS_STAGES)), big = () => Math.max(...G.valley.herd.map((w) => w.L)); G.begin(); const was = big(); G.life.stage = 2; G.begin(); assert.ok(big() < was * 0.7); assert.ok(G.valley.giant.body.gone > 0 && G.valley.dapto.gone > 0, 'the great ones are still there'); G.life.stage = 0; G.begin(); assert.equal(big(), was); });
for (const kind of ['laterlystrosaurus', 'proterosuchus'] as KarooKind[]) test(`${kind}: every corner is sound`, () => { const h = new KarooHide(kind, 0.35), { data, index } = h.raw; assert.ok(h.points > 500 && data.every(Number.isFinite) && index.every((i) => i < h.points)); });
for (const [name, build] of Object.entries({ shoot, tuber, cushion, clubmoss })) test(`${name}: whole, with sound normals`, () => { const g = (build as (k: Kit, s: number) => Kit)(new Kit(0.6), 1).geometry(), n = g.attributes.normal; assert.ok(n.count > 20); for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.02); });
test('the ending says what is known with a source, and what is guessed', () => { let was = -1; for (const [at, text] of LYSTRO_LYING) { assert.ok(at > was && text); was = at; } assert.ok(lystroEpoch(0) && lystroEpoch(1)); assert.equal(lystroDate(1), 'Today'); for (const n of [...LYSTRO_NOTES, KAROO_REMAINS.lystrosaurus.note, ...KAROO_TRUTH.lystrosaurus]) assert.ok(n.evidence === 'guess' || n.source?.[1].startsWith('https://'), n.text); for (const k of ['fossil', 'inferred', 'guess']) assert.ok(KAROO_TRUTH.lystrosaurus.some((n) => n.evidence === k), k); });
