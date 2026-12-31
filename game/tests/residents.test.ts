import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { Residents, type News, type Visitor } from '../src/world/residents.ts';
import { Storm } from '../src/world/storm.ts';
import type { Obstacle } from '../src/world/flora.ts';

const rocks: Obstacle[] = Array.from({ length: 60 }, (_, i) => ({ x: Math.cos(i * 2.4) * (30 + i * 9), z: Math.sin(i * 2.4) * (30 + i * 9), r: 4, wide: 7, h: 10, top: 10, slim: false }));
const perches = Array.from({ length: 40 }, (_, i) => ({ x: Math.sin(i * 1.7) * (20 + i * 12), y: 15, z: Math.cos(i * 1.7) * (20 + i * 12), size: 2 }));
const sea = (seed: number, length = 15) => { const storm = new Storm(rng(seed)), r = new Residents({ height: () => 0, dig: () => {} }, rocks, perches, storm, 1500, 1, rng(seed)), me: Visitor = { x: 0, z: 0, yaw: 0.4, length, speed: 0, digging: false }; r.gather(me); return { storm, r, me }; };
/** Runs for `sec` seconds and counts what happened. */
const run = (w: ReturnType<typeof sea>, sec: number, move: (t: number) => void = () => {}, threats: { x: number; z: number; length: number }[] = []) => {
  const n: Record<News, number> = { rolled: 0, opened: 0, snapped: 0, dugout: 0, finished: 0, perched: 0, shut: 0, button: 0, guest: 0, drift: 0 };
  for (let t = 0; t < sec; t += 1 / 60) { move(t); w.r.update(1 / 60, w.me, threats, true); for (const e of w.r.news) n[e.kind]++; for (const l of w.r.locals) assert.ok(Number.isFinite(l.x + l.y + l.z)); }
  return n;
};
/** Everything else far off, one of them right here. */
const alone = (w: ReturnType<typeof sea>) => { const b = w.r.bugs[0]; w.r.bugs.forEach((o, i) => { if (i) { o.x = 80; o.z = 80; } }); Object.assign(b, { x: 0, z: 12, yaw: 0, act: 0, ball: false, timer: 99, stride: -1 }); return b; };

test('Flexicalymene rolls up when the player comes close, and opens again when left alone', () => {
  for (let s = 1; s < 6; s++) { const w = sea(s), b = alone(w), n = run(w, 1, (t) => { w.me.speed = 8; w.me.yaw = 0; w.me.z = t * 5; }); assert.ok(n.rolled >= 1 && b.ball && b.act > 0.9); w.me.speed = 0; w.me.z = -12; const m = run(w, 9); assert.ok(m.opened >= 1 && !b.ball && b.act < 0.2, `seed ${s}`); }
});
test('a rolled-up one is knocked along, slips off to one side, stays out of the player and comes to rest', () => {
  const w = sea(3), b = alone(w); run(w, 3, (t) => { w.me.yaw = 0; w.me.speed = 8; w.me.z = t * 8; }); assert.ok(b.z > 12 && b.z < 60 && Math.abs(b.x) > w.me.length * 0.3, `${b.x} ${b.z}`); // not carried along on its nose for ever
  w.me.speed = 0; const a = b.z; run(w, 6); assert.ok(Math.abs(b.z - a) < 12 && Math.hypot(b.vx, b.vz) < 0.1);
});
test('it rolls up for a hunter as well', () => { const w = sea(4), b = alone(w); w.me.z = -60; run(w, 1, undefined, [{ x: 0, z: 20, length: 25 }]); assert.ok(b.ball); });
test('living shells snap shut and hop when walked up to, then open again', () => {
  const w = sea(5), s = w.r.shells[0]; Object.assign(s, { x: 0, z: 7, shut: -9 }); const n = run(w, 0.5, () => { w.me.speed = 6; w.me.yaw = 0; }); assert.ok(n.snapped >= 1 && s.act < 0.1); w.me.speed = 0; w.me.z = -30; run(w, 9); assert.ok(s.act > 0.4);
});
test('a storm buries the living shells, and they dig themselves out', () => {
  const w = sea(6); w.storm.start(); let deep = 0; const n = run(w, 60, () => { w.storm.update(1 / 60, true); deep = Math.max(deep, w.r.shells[0].deep); }); assert.ok(deep > 0.9); assert.equal(n.dugout, w.r.shells.length); assert.ok(w.r.shells.every((s) => s.deep === 0));
});
test('the starfish opens its clam and goes on to the next', () => {
  const w = sea(7), s = w.r.stars[0]; w.me.x = s.x + 14; w.me.z = s.z; const n = run(w, 120); assert.ok(n.finished >= 2); assert.ok(s.clams.every((c) => c.act === 1));
});
test('on a long walk there are always some of them about, none inside anything solid', () => {
  for (const length of [4, 37]) { const w = sea(8, length); let least = 99; w.me.speed = length * 0.6; run(w, 150, (t) => { w.me.yaw = 0.4 + Math.sin(t * 0.05); w.me.x += Math.sin(w.me.yaw) * w.me.speed / 60; w.me.z += Math.cos(w.me.yaw) * w.me.speed / 60; if (t > 1) least = Math.min(least, w.r.bugs.filter((b) => Math.hypot(b.x - w.me.x, b.z - w.me.z) < 80 + length * 7).length); });
    assert.ok(least >= 8, `${least}`); for (const o of rocks) for (const b of w.r.bugs) assert.ok(Math.hypot(b.x - o.x, b.z - o.z) >= o.wide - 0.01); }
});

const settled = (seed: number) => {
  const storm = new Storm(rng(seed)), held = Array.from({ length: 9 }, (_, i) => ({ x: i * 60 - 200, y: 3, z: 90, yaw: i, size: 5, guest: i % 3 - 1 })), stuck = Array.from({ length: 9 }, (_, i) => ({ x: i * 60 - 200, y: 8, z: -90, yaw: i, pitch: 0, roll: 0, size: 1.4 }));
  const r = new Residents({ height: () => 0, dig: () => {} }, [], [], storm, 1500, 1, rng(seed), held, stuck), me: Visitor = { x: -200, z: 60, yaw: 0, length: 15, speed: 0, digging: false }; r.gather(me); return { storm, r, me, held, stuck };
};
test('a clam shuts when the player comes close, opens again, and stays where it is through a storm', () => {
  const w = settled(9), c = w.held[0], act = () => w.r.settlers.open.get(c)!.act; run(w, 4); assert.ok(act() > 0.6); const n = run(w, 1, () => { w.me.z = 84; w.me.speed = 4; }); assert.equal(n.shut, 1); assert.ok(act() < 0.05); w.me.z = 40; w.me.speed = 0; run(w, 12); assert.ok(act() > 0.6);
  w.storm.start(); let least = 1; run(w, 20, () => { w.storm.update(1 / 60, true); least = Math.min(least, act()); }); assert.ok(least < 0.1); assert.deepEqual([c.x, c.y, c.z], [-200, 3, 90]);
});
test('every disc is found once, and one on a clam counts for the clam as well', () => {
  const w = settled(10), n = run(w, 60, (t) => { w.me.speed = 9; w.me.z = 84; w.me.x = -200 + t * 9; }), guests = w.held.filter((h) => h.guest).length; assert.equal(n.guest, guests); assert.ok(n.button >= guests); const m = run(w, 60, (t) => { w.me.x = 340 - t * 9; }); assert.equal(m.guest, 0);
});
test('clouds of graptolites drift by, swirl aside and are met one by one', () => {
  const w = settled(11), s = w.r.settlers.swarms[0]; w.me.x = s.x; w.me.z = s.z - 12; w.me.speed = 10; const before = s.list.map((c) => Math.hypot(c.x, c.z)); const n = run(w, 3, () => { w.me.z += 8 / 60; }); assert.ok(n.drift >= 1); assert.ok(s.list.some((c, i) => Math.abs(Math.hypot(c.x, c.z) - before[i]) > 1));
  // How many one meets on a walk is luck, so this counts a few walks.
  let most = 0, met = 0; for (let seed = 11; seed < 17; seed++) { const v = settled(seed), c = v.r.settlers.swarms[0]; v.me.x = c.x; v.me.z = c.z - 12; v.me.speed = 10; met += run(v, 200, (t) => { v.me.yaw = t * 0.02; v.me.x += Math.sin(v.me.yaw) * 9 / 60; v.me.z += Math.cos(v.me.yaw) * 9 / 60; for (const g of c.list) most = Math.max(most, Math.hypot(g.x, g.z)); }).drift; } assert.ok(met >= 8, `${met}`); assert.ok(most < 80, `${most}`);
});
