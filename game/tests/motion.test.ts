import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Eased, Follow, nimble, swing } from '../src/core/motion.ts';

const DT = 1 / 60;
/** Lets one animal be drawn for a while, and returns how it was held each frame. */
const film = (to: (t: number, n: number) => number[], length: number, seconds: number, dt = DT) => { const e = new Eased(), out: number[][] = []; for (let n = 0; n * dt < seconds; n++) out.push([...e.follow(to(n * dt, n), length, n * dt)]); return out; };

test('a follower arrives without overshooting, at any frame rate', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20]) { const f = new Follow(); let most = 0; for (let t = 0; t < 1; t += dt) most = Math.max(most, f.to(1, 10, dt)); assert.ok(most <= 1.0001 && f.at > 0.99, `${dt}: ${f.at}, at most ${most}`); }
});

test('an angle goes the short way round', () => { const f = new Follow(); f.set(3); f.to(-3, 10, DT, true); assert.ok(f.at > 3); for (let i = 0; i < 90; i++) f.to(-3, 10, DT, true); assert.ok(Math.abs(f.at - (2 * Math.PI - 3)) < 0.01); });

test('a turn swings in, stays under its limits and comes to rest without shaking', () => {
  let yaw = 0, speed = 0, back = 0; for (let i = 0; i < 300; i++) { const was = speed; speed = swing(speed, 2.5 - yaw, 2, 8, DT); assert.ok(Math.abs(speed) <= 2 && Math.abs(speed - was) <= 8 * DT + 1e-9); if (was < -0.05) back++; yaw += speed * DT; }
  assert.ok(Math.abs(yaw - 2.5) < 0.02 && Math.abs(speed) < 0.02, `${yaw}, ${speed}`); assert.equal(back, 0);
});

test('a mind that dithers is drawn as a calm body', () => {
  const calm = film((t, n) => [0, 0, t * 3, (n % 4 < 2 ? 0.05 : -0.05), 0, t * 6, 0.7, 0, 0, 0], 5, 2); let shake = 0; for (let i = 20; i < calm.length; i++) shake = Math.max(shake, Math.abs(calm[i][3] - calm[i - 1][3]) / DT); assert.ok(shake < 0.7, `turns at ${shake}`); // asked for: 6
});

test('swimming straight on, the body is where its mind is', () => { const p = film((t) => [0, 0, t * 20, 0, 0, t * 9, 1, 0, 0, 0], 5, 2).at(-1)!, t = 119 * DT; assert.ok(Math.abs(p[2] - t * 20) < 0.05 && Math.abs(p[5] - t * 9) < 0.05, `${p[2] - t * 20}`); });

test('one that turns up elsewhere is not dragged across the sea', () => { const p = film((_t, n) => (n < 30 ? [0, 0, 0, 0, 0, 0, 1, 0, 0, 0] : [90, 0, 0, 2, 0, 40, 1, 0, 0, 0]), 5, 0.52); assert.equal(p[29][0], 0); assert.equal(p[30][0], 90); assert.equal(p[30][3], 2); });

test('drawn twice in one frame, only the last one counts', () => { const a = new Eased(), b = new Eased(), at = (z: number) => [0, 0, z, 0, 0, 0, 1, 0, 0, 0]; for (let n = 0; n < 20; n++) { a.follow(at(n * 0.1), 5, n * DT); b.follow(at(9), 5, n * DT); b.follow(at(n * 0.1), 5, n * DT); } assert.ok(Math.abs(a.now[2] - b.now[2]) < 1e-9); });

test('big bodies turn more slowly than small ones', () => { assert.ok(nimble(2) > nimble(20) && nimble(20) > nimble(90)); });
test('a big animal is only left out while the lens is inside it, not when it passes close by', async () => {
  const { Flock, inside } = await import('../src/creature/kit.ts'), at = { x: 0, y: 0, z: 0 }, near = (x: number, y: number, z: number, yaw = 0, pitch = 0) => { Object.assign(Flock.eye, { x, y, z }); return inside(at, 60, yaw, pitch, 60 * 0.62 * 0.42); };
  assert.ok(near(5, 5, 20)); assert.ok(!near(20, 0, 0)); assert.ok(!near(0, 18, 10)); assert.ok(near(20, 0, 0, Math.PI / 2)); assert.ok(near(0, -20, 0, 0, -Math.PI / 2)); Flock.eye.x = 1e6;
});
