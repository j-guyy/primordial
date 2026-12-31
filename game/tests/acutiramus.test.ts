import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ebb, Grazers, Strike } from '../src/game/acutiramus.ts';
import { layOut } from '../src/game/lagoon.ts';
import { rng } from '../src/core/noise.ts';

const DT = 1 / 60, L = layOut();
test('the claws have to be folded again before the next strike, so holding the key is no use', () => {
  const s = new Strike(); assert.ok(s.press()); assert.ok(!s.press(), 'not while they are open'); let lunges = 0, misses = 0; for (let t = 0; t < 6; t += DT) { const e = s.update(DT); if (e === 'lunges') lunges++; if (e === 'miss') misses++; } assert.equal(lunges, 1); assert.equal(misses, 1); assert.equal(s.phase, 'folded'); assert.ok(s.press());
});
test('grazers flee from loud rowing, and let a quiet hunter come nearer', () => {
  const near = (stir: number, loud: boolean) => { const G = new Grazers(L, 1, 3, rng(4)); G.gather({ x: 0, z: 110 }, 0); const g = G.groups[0], me = { x: g.x, z: g.z - 170, length: 85, stir, loud }; for (let t = 0; t < 30; t += DT) { me.z += 14 * DT; const e = G.update(DT, me, false); if (e && e.what !== 'wary') return Math.hypot(g.x - me.x, g.z - me.z); } return 0; };
  assert.ok(near(1, true) > near(0.1, false) + 15, `${near(1, true)} against ${near(0.1, false)}`);
});
test('when the water falls, whoever lies in the deep is safe and whoever lies in the shallows runs aground', () => {
  const run = (depth: number) => { const e = new Ebb(); e.begin(); let t = 0; while (t < 60) { t += DT; if (e.ground(DT, depth, 120)) return t; } return 0; }; assert.equal(run(Ebb.need(120) + 5), 0); const t = run(Ebb.need(120) - 5); assert.ok(t > 1, `time to get away: ${t}`);
});
