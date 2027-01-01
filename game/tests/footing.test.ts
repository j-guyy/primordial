import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Climber, cross, dot, Footing, Stems, turns, unit, type Stride, type V3 } from '../src/world/footing.ts';

const flat = { height: () => 0 }, hill = { height: (x: number, _z: number) => x * 0.5 };
const S: Stride = { ride: 1, speed: 10, climb: 0.7, nimble: 8, brisk: 10, half: 2, fall: 400, most: 120 };
const run = (c: Climber, s: number, w: { x?: number; z?: number; up?: number; round?: number }, each = () => {}) => { for (let t = 0; t < s; t += 1 / 60) { c.update(1 / 60, { x: 0, z: 0, up: 0, round: 0, ...w }, S); each(); } };
const plant = () => { const s = new Stems(); s.add({ points: [[10, 0, 0], [10, 20, 0]], radii: [1.5, 1.2] }); s.add({ points: [[10, 20, 0], [4, 30, 0]], radii: [1.2, 0.8], parent: 0, from: 20 }); s.add({ points: [[10, 20, 0], [16, 30, 0]], radii: [1.2, 0.8], parent: 0, from: 20 }); return s; };

test('it walks over the ground and tilts with a slope', () => {
  const c = new Climber(new Footing(hill)); c.place(0, 0, 0, 1); run(c, 2, { z: 1 }); assert.ok(c.p[2] > 10 && c.p[2] < 21); assert.ok(Math.abs(dot(c.up, unit([-0.5, 1, 0])) - 1) < 0.01); assert.ok(Math.abs(dot(c.up, c.ahead)) < 1e-6);
});
test('it climbs a stem to the fork, takes the branch on its own side, and stops at the tip', () => {
  for (const [x, branch] of [[7, 1], [13, 2]] as const) { const c = new Climber(new Footing(flat, plant())); c.place(x, 0, 0, 1); assert.ok(c.grab(4, S)); let jump = 0, was = c.p; run(c, 8, { up: 1 }, () => { jump = Math.max(jump, Math.hypot(...c.p.map((v, i) => v - was[i]))); was = c.p; }); assert.equal(c.stem, branch); assert.ok(c.p[1] > 28); assert.ok(jump < 0.6, `it jumped ${jump}`); assert.ok(c.ahead[1] > 0.6); }
});
test('it keeps to the skin of the stem all the way round, and walks off at the foot', () => {
  const c = new Climber(new Footing(flat, plant())); c.place(8, 0, 0, 1); c.grab(4, S); run(c, 1, { up: 1 }); run(c, 1, { round: 1 }, () => { const h = c.footing.stems.hold(c.stem!, c.along); assert.ok(Math.abs(Math.hypot(...c.p.map((v, i) => v - h.middle[i])) - h.r - 1) < 0.5); });
  run(c, 4, { up: -1 }); assert.equal(c.stem, null); assert.ok(Math.abs(c.p[1] - 1) < 0.1);
});
test('it leaps, falls and lands', () => { const c = new Climber(new Footing(flat, plant())); c.place(0, 0, 0, 1); c.leap([0, 80, 30]); let hard = 0, top = 0; run(c, 2, {}, () => { hard = Math.max(hard, c.landed); top = Math.max(top, c.p[1]); }); assert.ok(top > 6 && hard > 40 && !c.loose && c.p[1] < 1.1); });
test('feet find the stem that the body is on, and the ground otherwise', () => { const f = new Footing(flat, plant()); const a = f.foot([12, 10, 1], 3); assert.ok(Math.abs(Math.hypot(a[0] - 10, a[2]) - 1.35) < 0.1); assert.deepEqual(f.foot([0, 1, 0], 3), [0, 0, 0]); const b = f.foot([14, 9, 0], 1, 0); assert.ok(Math.hypot(b[0] - 10, b[2]) < 1.6); });
test('the turns for the bones give back the same frame', () => {
  for (const [a, u] of [[[0, 0, 1], [0, 1, 0]], [[0.6, 0.3, 0.2], [0.1, 1, -0.4]], [[0.1, 0.95, 0.2], [0.7, 0.1, 0.5]], [[0.1, -0.9, 0.3], [-0.5, 0.2, 0.8]]] as [V3, V3][]) {
    const f = unit(a), d = dot(u, f), n = unit([u[0] - f[0] * d, u[1] - f[1] * d, u[2] - f[2] * d]), [x, y, z] = turns(f, n), sx = Math.sin(x), cx = Math.cos(x), sy = Math.sin(y), cy = Math.cos(y), sz = Math.sin(z), cz = Math.cos(z);
    const F: V3 = [sy * cx, -sx, cy * cx], U: V3 = [sy * sx * cz - cy * sz, cx * cz, sy * sz + cy * sx * cz]; assert.ok(dot(F, f) > 0.9999, `ahead ${F} ${f}`); assert.ok(dot(U, n) > 0.9999, `up ${U} ${n}`); assert.ok(Math.abs(dot(cross(F, U), F)) < 1e-6);
  }
});
