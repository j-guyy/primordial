import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SAFE } from '../src/game/thicket.ts';
import { live, thicket } from './lives/thicket.ts';

const still = { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, hide: false };
test('a careful and a clumsy life in the thicket both grow up', () => { for (const how of ['careful', 'clumsy'] as const) for (const seed of [1, 2]) { const o = live(how, 400, 0, seed); assert.ok(o.grown, `${how} ${JSON.stringify(o)}`); assert.ok(o.deaths < 4); } });
test('holding keys down catches next to nothing', () => { const o = live('hold', 180); assert.ok(o.eaten <= 1, JSON.stringify(o)); });
test('steps are felt only on a stem', () => { const T = thicket(); assert.equal(T.feels(6, -34), 0); });
test('the centipede cannot reach high up, and warm water kills whoever stays down', () => {
  const T = thicket(); const n = T.footing.stems.near(T.body.p, 90, (s) => !s.lies && s.radii[0] > 0.5 && s.long > 40)!; T.body.p = [n.middle[0] + 0.5, T.body.p[1], n.middle[2]]; assert.ok(T.body.grab(3, { ride: 0.46, speed: 10, climb: 0.8, nimble: 7, brisk: 10, half: 1.25, fall: 95, most: 46 }));
  for (let i = 0; i < 300 && T.high < SAFE + 8; i++) T.update(1 / 30, { ...still, up: 1 }, [0, -1, 0], true); T.flood.next = 1e9; T.hunter.peace = 0; Object.assign(T.hunter, { x: T.body.p[0] + 20, z: T.body.p[2] }); for (let i = 0; i < 900; i++) T.update(1 / 30, still, [0, -1, 0], true); assert.ok(T.life.alive && T.life.wound === 0);
  const D = thicket(); D.hunter.peace = 1e9; D.flood.next = 0; for (let i = 0; i < 1500 && D.life.alive; i++) D.update(1 / 30, still, [0, -1, 0], true); assert.ok(!D.life.alive);
});
