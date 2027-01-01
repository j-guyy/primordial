import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Life } from '../src/game/life.ts';
import { around, inland, rift, stem, thick } from '../src/game/rift.ts';
import { COVERS, LOG, Runner, RUNS, SUNS, SWELL, THADEOSAURUS_STAGES } from '../src/game/runner.ts';
import { play, type How } from './runner-player.ts';

const born = (stage = 0) => { const l = new Life(null, THADEOSAURUS_STAGES); l.stage = stage; l.length = l.now.length; return new Runner(l); }, none = { x: 0, z: 0, run: false, bite: false };
test('sun patches are in the open and ferns stand on dry land', () => { assert.ok(SUNS.length > 20 && COVERS.length > 80); for (const s of SUNS) assert.ok(!COVERS.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < c.r + s.r)); for (const c of [...COVERS, LOG]) assert.ok(rift(c.x, c.z) > SWELL * 0.6, `${c.x} ${c.z}`); });
test('every run on the last morning is longer than the one before', () => { RUNS.reduce((a, b) => { assert.ok(Math.abs(b) > Math.abs(a)); return b; }); for (const f of born(3).food) assert.ok(inland(f.x, f.z) > 0 && inland(f.x, f.z) < 70); });
test('it cools in the shade and warms in the sun, and a cold one is slow', () => { const G = born(0); G.calm = true; const s = { ...G.me }, run = (w: number) => { Object.assign(G.me, { x: s.x, z: s.z, speed: 0, yaw: 0, warm: w }); for (let i = 0; i < 20; i++) G.update(1 / 30, { ...none, x: 0.5 }, true); return G.me.speed; }; assert.ok(run(0.15) < run(1) * 0.65); Object.assign(G.me, { x: s.x, z: s.z, speed: 0, warm: 0.3 }); for (let i = 0; i < 60; i++) G.update(1 / 30, none, true); assert.ok(G.me.warm > 0.8); });
test('each hunter keeps to its own world, and nobody runs through a stem', () => { for (const S of [1, 2, 3]) play(born(S), 50, { how: 'mash', done: (G) => { for (const f of G.foes) assert.ok(f.wet ? inland(f.x, f.z) < -70 : inland(f.x, f.z) > -45); for (const t of around(G.me.x, G.me.z, 60)) { const c = stem(t, 10); assert.ok(Math.hypot(c.x - G.me.x, c.z - G.me.z) > thick(t, 4) * 0.9); } return false; } }); });
for (const how of ['careful', 'careless', 'clumsy'] as How[]) test(`a ${how} runner gets through every size`, () => { for (const stage of [0, 1, 2, 3]) { const r = play(born(stage), 400, { how, done: (G) => (stage < 3 ? G.life.stage > stage : G.life.legacy > 0) }); assert.ok(r.time < 400, `size ${stage}: ${JSON.stringify(r.said)}`); assert.ok(r.deaths < 5, `${r.deaths} deaths at size ${stage}`); } });
test('holding or mashing keys does not win', () => { for (const how of ['hold', 'mash'] as How[]) { const G = born(0); play(G, 240, { how }); assert.ok(G.life.stage < 2, how); const Z = born(3); play(Z, 200, { how }); assert.ok(!Z.life.legacy, how); } });
