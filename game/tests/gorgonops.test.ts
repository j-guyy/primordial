import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NUWEVELD_COAT, NuweveldHide, type NuweveldKind } from '../src/creature/nuweveld-beasts.ts';
import { GORGONOPS_LYING, GORGONOPS_NOTES, hunterDate, hunterEpoch, NUWEVELD_REMAINS, NUWEVELD_TRUTH } from '../src/data/nuweveld-burial.ts';
import { NUWEVELD_ANIMALS } from '../src/data/nuweveld.ts';
import { Gorgonops, GORGONOPS_STAGES, type GorgonWord } from '../src/game/gorgonops.ts';
import { ground } from '../src/game/leeukloof.ts';
import { Life } from '../src/game/life.ts';
import { DT, type How } from './burrow-player.ts';
import { gorgonMind, thinkGorgon } from './gorgon-player.ts';

function play(how: How, stage: number, seed: number, most: number): { t: number; deaths: number; done: boolean; words: GorgonWord[]; G: Gorgonops } {
  const life = new Life({ stage }, GORGONOPS_STAGES), G = new Gorgonops(life, ground, seed), c = gorgonMind(), words: GorgonWord[] = []; G.begin(); let deaths = 0, t = 0;
  for (; t < most; t += DT) { G.update(DT, thinkGorgon(G, how, c)); c.t += DT; assert.ok(Number.isFinite(G.me.x + G.me.z + G.me.y), 'its place is a number'); for (const w of G.news.splice(0)) { words.push(w); if (w === 'dead') { deaths++; if (deaths > 8) return { t, deaths, done: false, words, G }; G.begin(); } } if (life.stage !== stage || life.legacy) return { t, deaths, done: true, words, G }; }
  return { t, deaths, done: false, words, G };
}
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} player finishes every size of Gorgonops`, () => { for (let s = 0; s < 4; s++) { const r = play(how, s, 2, 300); assert.ok(r.done, `size ${s} after ${Math.round(r.t)} s with ${r.deaths} deaths`); } });
for (const how of ['hold', 'mash'] as How[]) test(`holding or mashing keys never wins as Gorgonops (${how})`, () => { for (let s = 0; s < 4; s++) assert.equal(play(how, s, 1, 90).done, false, `size ${s}`); });
test('every size has its own hunt', () => {
  const said = [0, 1, 2, 3].map((s) => play('careful', s, 1, 240).words); assert.ok(said[1].includes('hears') && said[1].includes('slam') && said[1].includes('breaks')); assert.ok(said[2].includes('charge') && said[2].includes('flank')); assert.ok(said[3].includes('sinks') && said[3].includes('sinkbite') && said[3].includes('falls'));
  for (const s of [0, 2, 3]) assert.ok(!said[s].includes('breaks'), `${s}`);
});
test('teeth slide off the armor of a giant that stands on firm ground', () => { const G = play('careful', 3, 1, 240); assert.ok(G.G.bites >= 4); const life = new Life({ stage: 3 }, GORGONOPS_STAGES), g = new Gorgonops(life, ground, 5); g.begin(); Object.assign(g.me, { x: g.giant.x + Math.cos(g.giant.yaw) * 90, z: g.giant.z - Math.sin(g.giant.yaw) * 90, yaw: g.giant.yaw - Math.PI / 2 }); g.update(DT, { x: 0, z: 0, run: false, hold: false, bite: true }); assert.equal(g.bites, 0); });
for (const kind of ['gorgonops', 'younggorgonops'] as NuweveldKind[]) test(`${kind}: every corner is sound`, () => { const h = new NuweveldHide(kind, 0.35), { data, index } = h.raw; assert.ok(h.points > 500 && data.every(Number.isFinite) && index.every((i) => i < h.points)); assert.ok(NUWEVELD_COAT[kind]); });
test('the ending says what is known with a source, and what is guessed', () => {
  let was = -1; for (const [at, text] of GORGONOPS_LYING) { assert.ok(at > was && text); was = at; } assert.ok(hunterEpoch(0) && hunterEpoch(1)); assert.equal(hunterDate(1), 'Today');
  for (const n of [...GORGONOPS_NOTES, NUWEVELD_REMAINS.gorgonops.note, ...NUWEVELD_TRUTH.gorgonops]) assert.ok(n.evidence === 'guess' || n.source, n.text); for (const n of NUWEVELD_TRUTH.gorgonops) if (n.about) assert.ok(NUWEVELD_ANIMALS.some((a) => a.id === n.about), n.about);
});
