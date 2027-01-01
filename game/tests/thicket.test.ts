import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SAFE } from '../src/game/thicket.ts';
import { live, thicket } from './lives/thicket.ts';

const still = { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, hide: false };
test('a careful and a clumsy life in the thicket both grow up', () => { for (const how of ['careful', 'clumsy'] as const) for (const seed of [1, 2]) { const o = live(how, 900, 0, seed); assert.ok(o.grown && o.saved, `${how} ${JSON.stringify(o)}`); assert.ok(o.deaths < 4); } });
test('holding keys down catches next to nothing', () => { const o = live('hold', 180); assert.ok(o.eaten <= 1, JSON.stringify(o)); });
test('steps are felt only on a stem', () => { const T = thicket(); assert.equal(T.feels(6, -34), 0); });
test('the centipede cannot reach high up, and warm water kills whoever stays down', () => {
  const T = thicket(); const n = T.footing.stems.near(T.body.p, 90, (s) => !s.lies && s.radii[0] > 0.5 && s.long > 40)!; T.body.p = [n.middle[0] + 0.5, T.body.p[1], n.middle[2]]; assert.ok(T.body.grab(3, { ride: 0.46, speed: 10, climb: 0.8, nimble: 7, brisk: 10, half: 1.25, fall: 95, most: 46 }));
  for (let i = 0; i < 300 && T.high < SAFE + 8; i++) T.update(1 / 30, { ...still, up: 1 }, [0, -1, 0], true); T.flood.next = 1e9; T.hunter.peace = 0; Object.assign(T.hunter, { x: T.body.p[0] + 20, z: T.body.p[2] }); for (let i = 0; i < 900; i++) T.update(1 / 30, still, [0, -1, 0], true); assert.ok(T.life.alive && T.life.wound === 0);
  const D = thicket(); D.hunter.peace = 1e9; D.flood.next = 0; for (let i = 0; i < 1500 && D.life.alive; i++) D.update(1 / 30, still, [0, -1, 0], true); assert.ok(!D.life.alive);
});
test('the last crossing can be finished from many places, on the plants of the light setting', () => { let slow = 0; for (let i = 0; i < 6; i++) { const a = i * 1.7, o = live('careful', 200, 3, i + 1, 99, [Math.cos(a) * (90 + i * 40), Math.sin(a) * (90 + i * 40)]); if (!o.saved) slow++; } assert.ok(slow <= 1, `${slow} of 6 not over in 200 seconds`); });
test('a stem that lies on the ground is walked over', () => { const T = thicket(), s = T.footing.stems.list.find((x) => x.lies && x.kind !== 'prototaxites' && x.radii[0] > 1.2)!, m = T.footing.stems.hold((s as any).id, (s as any).long / 2); assert.ok(T.footing.ground.height(m.middle[0], m.middle[2]) > m.middle[1] + m.r * 0.8); });
test('no harvestman hangs out of reach, so a clumsy hunter of that size never waits for ever', () => { for (const seed of [2, 5, 8]) { const o = live('clumsy', 300, 2, seed, 3); assert.ok(o.stage === 3, JSON.stringify(o)); } });
