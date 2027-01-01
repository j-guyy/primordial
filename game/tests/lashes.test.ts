import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { Clouds, Coast, Cracking, Jetter, Lashes, SHELL } from '../src/game/lashes.ts';
import { FULL, Sinking } from '../src/game/sinking.ts';

const DT = 1 / 30, floor = () => 0, far = (_x: number, _y: number, _z: number, _w: number, d: number) => d, nobody = () => null;
test('swimming hard through a cloud pushes it away, and gliding catches some of it', () => {
  const run = (stroke: number) => { let got = 0; for (let n = 0; n < 6; n++) { const c = new Clouds(floor, 1e4, 1, rng(n + 1)), me = { x: 0, y: 0, z: 0, yaw: 0, length: 8, speed: 30 }; c.gather(me); const q = c.list[0]; me.yaw = Math.atan2(q.x, q.z); for (let t = 0; t < 2.4; t += DT) { me.x += Math.sin(me.yaw) * 30 * DT; me.z += Math.cos(me.yaw) * 30 * DT; me.y = q.y; got += c.update(DT, me, stroke).length; } } return got; };
  assert.equal(run(1), 0); assert.ok(run(0) >= 6, String(run(0)));
});
test('a glide slows down, and bends where the player looks', () => {
  const c = new Coast(); assert.equal(c.update(DT, true, 0.4, 1, 40), null); let g = c.update(DT, false, 0.4, 1, 40)!; assert.ok(Math.abs(Math.atan2(g.x, g.z) - 0.4) < 1e-6); for (let i = 0; i < 60; i++) g = c.update(DT, false, 0.4, 1.5, 40)!; assert.ok(Math.abs(Math.atan2(g.x, g.z) - 0.9) < 1e-6); assert.ok(g.speed < 22 && g.speed > 12);
});
test('feel first, then strike; whoever is alarmed is gone, and one press alone does nothing', () => {
  const me = { x: 0, y: 5, z: 0, yaw: 0, length: 17 }, prey = { x: 0, y: 5, z: 26, length: 5, fear: 0 }, there = () => true;
  const go = (fear: number) => { const l = new Lashes<typeof prey>(), t = { ...prey, fear }, m = { ...me }; for (let i = 0; i < 20; i++) l.update(DT, m, there); assert.equal(l.press(m, [t])?.kind, 'touched'); for (let i = 0; i < 6; i++) assert.equal(l.update(DT, m, there), null); l.press(m, [t]); for (let i = 0; i < 30; i++) { if (l.pulling) m.z += Math.min(t.z - m.z, Lashes.pace(m.length) * DT); const r = l.update(DT, m, there); if (r) return r.kind; } return 'none'; };
  assert.equal(go(0), 'caught'); assert.equal(go(1), 'dodged');
  const l = new Lashes<typeof prey>(); for (let i = 0; i < 20; i++) l.update(DT, me, there); l.press(me, [prey]); for (let i = 0; i < 70; i++) assert.equal(l.update(DT, me, there), null); assert.equal(l.found, null);
});
test('a shell takes all its cracks, and pressing faster does not help', () => {
  const c = new Cracking<object>(); c.take({}, 3); let n = 0, t = 0; for (; t < 5; t += DT) { c.update(DT); const r = c.press(); if (r) n++; if (r === 'open') break; } assert.equal(n, 3); assert.ok(t > 1.2);
});
test('the dark shell comes for noise, gives time to step aside, and coral stops it', () => {
  const run = (how: 'stay' | 'aside' | 'coral' | 'wedged' | 'quiet') => {
    const j = new Jetter(rng(3)), me = { x: 0, y: 30, z: 0, length: 26, open: true, safe: how === 'wedged', lit: 0 }, news: [string, number][] = []; j.place(0, 30, 170, Math.PI); if (how !== 'quiet') for (let i = 0; i < 6; i++) j.hear(0.3);
    for (let t = 0; t < 40; t += DT) { if (how !== 'quiet' && !news.length) j.hear(0.05); if (how !== 'quiet' && j.mood === 'come') j.hear(0.01); if (how === 'aside' && j.mine && j.mood === 'aim') me.x += 55 * DT; const r = j.update(DT, me, floor, how === 'coral' ? (_x, _y, z) => Math.max(0, z - 20) : far, nobody); if (r) news.push([r, t]); if (r && r !== 'heard' && r !== 'aim') break; } return news;
  };
  const stay = run('stay'); assert.deepEqual(stay.map((n) => n[0]), ['heard', 'aim', 'hit']); assert.ok(stay[2][1] - stay[1][1] > 1.2, 'time to get away'); assert.equal(run('aside').at(-1)![0], 'miss'); assert.equal(run('coral').at(-1)![0], 'crash'); assert.equal(run('wedged').at(-1)![0], 'blocked'); assert.deepEqual(run('quiet'), []); assert.ok(SHELL > 90);
});
test('the falling lights are caught by gliding, never by waiting or by swimming hard all the time', () => {
  const run = (how: 'glide' | 'wait' | 'swim') => { const me = { x: 0, y: 12, z: 0, yaw: 0, length: 30, speed: 30 }, s = new Sinking(me, floor, 3, rng(5)); let t = 0; for (; t < 150 && s.part !== 'done'; t += DT) { if (how !== 'wait') { const m = s.mark(me); if (m) { const d = Math.hypot(m.x - me.x, m.z - me.z); me.yaw = Math.atan2(m.x - me.x, m.z - me.z); const v = Math.min(40, d * 3); me.x += Math.sin(me.yaw) * v * DT; me.z += Math.cos(me.yaw) * v * DT; me.y += Math.max(-30, Math.min(30, (m.y - me.y) * 3)) * DT; me.speed = v; } } s.update(DT, me, how === 'glide' ? 0 : how === 'swim' ? 1 : 0, false); s.news.length = 0; } return [s.part, t, s.got] as const; };
  const g = run('glide'); assert.equal(g[0], 'done', String(g)); assert.ok(g[1] > 15); for (const how of ['wait', 'swim'] as const) { const r = run(how); assert.notEqual(r[0], 'done', how + r); assert.ok(r[2] < FULL); }
});
