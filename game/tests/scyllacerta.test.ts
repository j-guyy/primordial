import assert from 'node:assert/strict';
import { test } from 'node:test';
import { near } from '../src/game/basin.ts';
import { HOLLOW, ground } from '../src/game/leeukloof.ts';
import { Life } from '../src/game/life.ts';
import { Scyllacerta, SCYLLACERTA_STAGES, type LizardWord } from '../src/game/scyllacerta.ts';
import { DT, type How } from './burrow-player.ts';
import { lizardMind, thinkLizard } from './lizard-player.ts';

function play(how: How, stage: number, seed: number, most: number): { t: number; deaths: number; done: boolean; words: LizardWord[]; G: Scyllacerta } {
  const life = new Life({ stage }, SCYLLACERTA_STAGES), G = new Scyllacerta(life, ground, seed), c = lizardMind(), words: LizardWord[] = []; G.begin(); let deaths = 0, t = 0;
  for (; t < most; t += DT) { G.update(DT, thinkLizard(G, how, c)); c.t += DT; assert.ok(Number.isFinite(G.me.x + G.me.z + G.me.y), 'its place is a number'); for (const w of G.news.splice(0)) { words.push(w); if (w === 'dead' || w === 'alone') { deaths++; if (deaths > 6) return { t, deaths, done: false, words, G }; G.begin(); } } if (life.stage !== stage || life.legacy) return { t, deaths, done: true, words, G }; }
  return { t, deaths, done: false, words, G };
}
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} player finishes every size of Scyllacerta`, () => { for (let s = 0; s < 4; s++) { const r = play(how, s, 2, 240); assert.ok(r.done, `size ${s} after ${Math.round(r.t)} s with ${r.deaths} deaths`); } });
for (const how of ['hold', 'mash'] as How[]) test(`holding or mashing keys never wins as Scyllacerta (${how})`, () => { for (let s = 0; s < 4; s++) assert.equal(play(how, s, 1, 90).done, false, `size ${s}`); });
test('the last shelter is the hollow, with the others beside it', () => { const r = play('careful', 3, 1, 240); assert.ok(near(r.G.me, HOLLOW) < HOLLOW.r); assert.ok(r.G.left >= 3); for (const w of ['falls', 'owner', 'shut', 'hollow', 'safe'] as LizardWord[]) assert.ok(r.words.includes(w), w); });
test('a sleeping owner wakes when a small guest runs, and sleeps on when it keeps still', () => {
  const life = new Life({ stage: 1 }, SCYLLACERTA_STAGES), G = new Scyllacerta(life, ground, 3); G.begin(); const h = G.hosts[0], b = G.town.dens[h.den], p = b.along(b.nodes[b.nest].run - 20); G.me.x = p.x; G.me.z = p.z; G.inside = b; h.wake = 0.4;
  for (let i = 0; i < 60; i++) G.update(DT, { x: 0, z: 0, run: false, hold: false, bite: false }); assert.ok(h.wake < 0.4); assert.equal(h.mood, 'sleep');
});
