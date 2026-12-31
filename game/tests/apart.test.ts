import test from 'node:test';
import assert from 'node:assert/strict';
import { Apart, type Body } from '../src/world/apart.ts';

interface One { x: number; y: number; z: number; yaw: number; speed: number; length: number }
const one = (x: number, z: number, yaw: number, speed = 0, length = 5, y = 10): One => ({ x, y, z, yaw, speed, length });
const body = (t: One, more: Partial<Body> = {}): Body => ({ at: t, x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: 0, front: t.length / 2, back: t.length / 2, wide: t.length * 0.15, tall: t.length * 0.1, ...more });
const flat = () => 0, go = (t: One, dt: number) => { t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; };
/** Runs them and returns the deepest overlap and the longest single step of each. */
function run(list: One[], more: Partial<Body>[], seconds: number, dt = 1 / 60, apart = new Apart()): { deep: number; steps: number[]; end: number } {
  const all = () => list.map((t, i) => body(t, more[i])), steps = list.map(() => 0); let deep = 0, end = 0; apart.update(dt, all(), flat);
  for (let s = 0; s < seconds; s += dt) { const was = list.map((t) => ({ ...t })); for (const t of list) go(t, dt); apart.update(dt, all(), flat); end = Math.max(0, ...apart.overlaps(all()).map((o) => o.deep)); deep = Math.max(deep, end); list.forEach((t, i) => { steps[i] = Math.max(steps[i], Math.hypot(t.x - was[i].x, t.y - was[i].y, t.z - was[i].z)); }); }
  return { deep, steps, end };
}

test('two that swim at each other never pass through, at any frame rate or speed', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20]) for (const speed of [2, 12, 60]) for (const off of [0, 0.3, 1]) {
    const r = run([one(0, -12, 0, speed), one(off, 12, Math.PI, speed)], [{}, {}], 24 / speed, dt); assert.ok(r.deep < 0.12, `${dt} ${speed} ${off}: ${r.deep}`);
  }
});

test('nobody bounces: the big one walks on, and one that is stopped comes to rest', () => {
  const a = one(0, -8, 0, 4), rock = one(0, 0, Math.PI / 2, 0, 5), apart = new Apart(); let last = a.z, back = 0;
  for (let i = 0; i < 360; i++) { go(a, 1 / 60); apart.update(1 / 60, [body(a, { floor: true }), body(rock, { floor: true, rooted: true })], flat); back = Math.max(back, last - a.z); last = a.z; }
  assert.ok(back < 0.005, `thrown back ${back}`); assert.deepEqual([rock.x, rock.z], [0, 0]); assert.ok(Math.abs(a.y - 10) < 1e-9);
  const big = one(0, -20, 0, 8, 30), small = one(0.2, 0, 1, 0, 2); run([big, small], [{}, {}], 5); assert.ok(big.z > 17, 'a small one hardly slows a big one');
});

test('swimmers curve round each other', () => {
  const a = one(0, -15, 0, 6), b = one(0, 15, Math.PI, 6), turn = (t: One) => ({ turn: (by: number) => { t.yaw += by; } }), r = run([a, b], [turn(a), turn(b)], 5); assert.equal(r.deep, 0); assert.ok(a.z > 5 && b.z < -5, `${a.z} ${b.z}`);
});

test('an overlap that was there already is eased out, and one that is thrown together is not flung', () => {
  const list = [one(0, 0, 0), one(0.1, 0.3, 0.4)], r = run(list, [{}, {}], 4); assert.ok(r.end < 0.02, `${r.end}`); assert.ok(Math.max(...r.steps) < 0.2, `${r.steps}`);
});

test('a player that stands still is not shoved, and prey can be caught', () => {
  const me = one(0, 0, 0), other = one(0, -12, 0, 5, 9); run([me, other], [{ player: true }, {}], 4); assert.ok(Math.hypot(me.x, me.z) < 1e-9);
  const prey = one(0, 6, 0, 0, 2), hunter = one(0, 0, 0, 6, 8), r = run([hunter, prey], [{ touches: [prey] }, {}], 0.8); assert.ok(r.deep === 0 && prey.z === 6 && hunter.z > 4);
});

test('walkers are only moved along the ground, and nobody is pushed into the mud', () => {
  const crab = { ...one(0, -8, 0, 5), y: 0.5 }, fish = { ...one(0, 0, 1.2, 0, 4), y: 0.7 }; run([crab, fish], [{ floor: true }, {}], 4); assert.equal(crab.y, 0.5); assert.ok(fish.y >= 0.69);
  const shell = { ...one(0, 0, 0, 0, 2), y: 0.1 }, giant = { ...one(0, -30, 0, 10, 30), y: 1 }; run([giant, shell], [{ floor: true }, { floor: true, flat: true, rooted: true }], 5); assert.ok(giant.z > 15, 'it walks over a flat shell');
});

test('a crowd pressed together settles down', () => {
  const list = Array.from({ length: 24 }, (_, i) => one(Math.cos(i) * (6 + i % 5), Math.sin(i) * (6 + i % 5), Math.atan2(-Math.cos(i), -Math.sin(i)), 1.5, 3)); for (const t of list) t.y = 1; const r = run(list, list.map((t) => ({ floor: true, turn: (by: number) => { t.yaw += by; } })), 12); assert.ok(r.end < 0.35, `${r.end}`);
});

test('a big one that sinks onto a small one lifts off it again', () => {
  const big = { ...one(0, 0, 0, 0, 30), y: 6 }, small = { ...one(3, 2, 1, 0, 3), y: 0.4 }, apart = new Apart(); let end = 1;
  for (let i = 0; i < 240; i++) { big.y -= 1 / 60; const all = () => [body(big), body(small)]; apart.update(1 / 60, all(), flat); end = Math.max(0, ...apart.overlaps(all()).map((o) => o.deep)); }
  assert.ok(end < 0.05 && small.y > 0.3, `${end} ${small.y}`);
});

test('a long one that swings round pushes a small one along instead of sweeping through it', () => {
  const big = one(0, 0, 0, 0, 80), small = one(14.5, 28, 0, 0, 3), r = { deep: 0 }, apart = new Apart(), all = () => [body(big, { floor: true }), body(small)]; apart.update(1 / 60, all(), flat);
  for (let i = 0; i < 90; i++) { big.yaw += 1.4 / 60; apart.update(1 / 60, all(), flat); r.deep = Math.max(r.deep, ...apart.overlaps(all()).map((o) => o.deep)); } assert.ok(r.deep < 0.1, `${r.deep}`);
});

test('a tiny firm one is never carried off by a giant, whichever way they meet', () => {
  for (const yaw of [0, 0.4, 1.2, 2.5]) for (const speed of [0, 3, 6]) {
    const giant = one(0, -20, 0, 7, 28), me = one(1, 0, yaw, speed, 2), apart = new Apart(), all = () => [body(giant, { floor: true }), body(me, { floor: true, player: true, firm: true })]; let worst = 0; apart.update(1 / 60, all(), flat);
    for (let i = 0; i < 480; i++) { if (i === 200) { giant.x = me.x + 1; giant.z = me.z; giant.yaw += 1; } go(giant, 1 / 60); go(me, 1 / 60); const x = me.x, z = me.z; apart.update(1 / 60, all(), flat); worst = Math.max(worst, Math.hypot(me.x - x, me.z - z)); }
    assert.ok(worst <= speed / 60 + 1e-6, `yaw ${yaw}, speed ${speed}: moved ${worst}`); assert.equal(apart.overlaps(all()).filter((o) => o.deep > 0.1).length, 0);
  }
});
