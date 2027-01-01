import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IANTHASAURUS_STAGES, PERCHES, SailWalker, SLABS } from '../src/game/sail-walker.ts';
import { Life } from '../src/game/life.ts';
import { baked, keepOut, out, soft } from '../src/game/tide-wood.ts';
import { ianthasaurus } from '../src/creature/ianthasaurus.ts';
import { live, type How } from './sail-player.ts';

test('a young Ianthasaurus grows up by its own three hunts, and not by holding or mashing keys', () => {
  const good = live('careful', 2, 400); assert.equal(good.stage, 3); assert.equal(good.deaths, 0); assert.ok(good.t > 50, `not over at once: ${good.t} s`);
  for (const what of ['roach', 'scorpion', 'euchoroptera']) assert.ok((good.count[what] ?? 0) >= 4, what); for (const how of ['hold', 'mash', 'idle'] as How[]) assert.ok(live(how, 1, 120).stage < 3, how);
});
test('nobody is stuck for long with poor aim', () => { const t = [1, 2, 3].map((s) => live('clumsy', s, 500)); assert.ok(t.every((x) => x.stage === 3 && x.t < 450), t.map((x) => x.t).join(' ')); });
test('the bare ground is crossed by looking, and not by one way of standing, running, holding or waiting', () => {
  for (const how of ['careful', 'clumsy'] as How[]) for (const s of [1, 2]) { const q = live(how, s, 250, 3, true); assert.ok(q.over, `${how}: ${q.t} s`); } for (const how of ['edge', 'dash', 'hold', 'mash', 'idle', 'careless'] as How[]) assert.ok(!live(how, 2, 90, 3, true).over, how);
});
test('the flat is soft again once the last chapter is over', () => { live('careful', 1, 5, 3, true); assert.equal(baked.k, 0); assert.ok(SLABS.length && [...Array(400)].some((_, i) => soft(-200 + i * 2, 0) > 0.4)); });
test('bark and insects lie in open places in the wood', () => { assert.ok(SLABS.filter((s) => s.big).length > 50 && SLABS.filter((s) => !s.big).length > 50 && PERCHES.length > 10); for (const s of SLABS) { assert.ok(!keepOut({ ...s }, 8), `free of trunks at ${s.x | 0} ${s.z | 0}`); assert.ok(out(s.x, s.z) < 0); } });
test('its edge hides it from far off, and its side is a wall', () => {
  const life = new Life({ stage: 3 }, IANTHASAURUS_STAGES), R = new SailWalker(life); R.begin(); const m = R.me; Object.assign(m, { x: -500, z: 0, yaw: 0 }); assert.ok(R.side({ x: -500, z: 300 }) < 0.01 && R.side({ x: -200, z: 0 }) > 0.99);
  const high = (y: number) => ianthasaurus(y).sail!.high(0.5); assert.ok(high(1) < high(0.5) && high(0.5) < high(0) && high(1) < 0.02);
});
test('the way to a fallen trunk leads there from anywhere in the wood', () => {
  for (const [x, z] of [[-891, 977], [-476, -678], [-65, 255], [-828, 566], [-122, 384]]) { const life = new Life({ stage: 0 }, IANTHASAURUS_STAGES), R = new SailWalker(life), m = R.me; R.calm = true; R.begin(); life.food = 99; Object.assign(m, { x, z }); R.beasts.length = 0; let t = 0; for (; t < 30 && !R.safe; t += 1 / 20) { const q = R.route(R.refuge), a = Math.atan2(q.x - m.x, q.z - m.z); R.update(1 / 20, { x: Math.sin(a), z: Math.cos(a), run: false, creep: false, snap: false }, true); } assert.ok(R.safe, `from ${x}, ${z}`); }
});
