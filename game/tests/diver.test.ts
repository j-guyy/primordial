import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEDS, CLEAR, Diver, FULL, HOVASAURUS_STAGES, LINE } from '../src/game/diver.ts';
import { Life } from '../src/game/life.ts';
import { rift } from '../src/game/rift.ts';
import { play, type How } from './diver-player.ts';

const born = (stage = 0) => { const l = new Life(null, HOVASAURUS_STAGES); l.stage = stage; l.length = l.now.length; return new Diver(l); }, none = { x: 0, z: 0, up: false, down: false, run: false, bite: false };
test('stones carry it down, and with the most of them it can still come up from the deep', () => {
  const G = born(2); for (let n = 1; n <= FULL; n++) assert.ok(G.drift(-100, n) < G.drift(-100, n - 1)); assert.ok(G.drift(0, 0) > 0 && G.drift(LINE, 4) < 0);
  for (const n of [0, 6, FULL]) { G.begin(); G.calm = true; G.stones = n; G.me.z = 3600; G.me.y = LINE; let t = 0; while (G.me.y < -12 && t < 60) { G.update(1 / 30, { ...none, up: true }, true); t += 1 / 30; } assert.ok(t < G.lung, `${n} stones: ${t.toFixed(0)} s to the surface, breath for ${G.lung.toFixed(0)}`); }
});
test('pebbles lie within a short dive, and the last way goes from the deep to the shallows', () => { for (const b of BEDS) assert.ok(rift(b.x, b.z) < -55 && rift(b.x, b.z) > -130); CLEAR.forEach((c, i) => assert.ok(rift(c.x, c.z) < -60 || i === CLEAR.length - 1)); assert.ok(rift(CLEAR[0].x, CLEAR[0].z) < LINE); });
test('nobody swims through the lake bed or out of the lake', () => { for (const S of [0, 1, 2, 3]) play(born(S), 60, { how: 'mash', done: (G) => { const m = G.me; assert.ok(m.y <= 0 && m.y >= rift(m.x, m.z) - 0.5, `${S}: ${m.y} at ${rift(m.x, m.z)}`); return false; } }); });
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} diver gets through every size`, () => { for (const stage of [0, 1, 2, 3]) { const r = play(born(stage), 480, { how, done: (G) => (stage < 3 ? G.life.stage > stage : G.life.legacy > 0) }); assert.ok(r.time < 480, `size ${stage}: ${JSON.stringify(r.said)}`); assert.ok(r.deaths < 5, `${r.deaths} deaths at size ${stage}`); } });
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) { const G = born(1); play(G, 240, { how }); assert.ok(G.life.stage < 3, how); const Z = born(3); play(Z, 200, { how }); assert.ok(!Z.life.legacy, `${how} gets through the storm`); } });
