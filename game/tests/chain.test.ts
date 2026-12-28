import test from 'node:test';
import assert from 'node:assert/strict';
import { LEG_SEGMENTS, solveLeg } from '../src/creature/chain.ts';

const L = 2.4;
test('segment fractions make a whole leg', () => {
  assert.ok(Math.abs(LEG_SEGMENTS.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
test('the foot lands on its target and segments keep their length', () => {
  const out = new Float32Array(16);
  for (let d = 0.9; d < 2.3; d += 0.1) for (let a = -1.2; a < 0.6; a += 0.2) {
    const x = d * Math.cos(a), y = d * Math.sin(a);
    solveLeg(x, y, L, out);
    assert.ok(Math.hypot(out[14] - x, out[15] - y) < 0.01, `missed at d=${d} a=${a}`);
    LEG_SEGMENTS.forEach((f, i) => {
      const len = Math.hypot(out[i * 2 + 2] - out[i * 2], out[i * 2 + 3] - out[i * 2 + 1]);
      assert.ok(Math.abs(len - f * L) < 1e-3);
    });
  }
});
test('the knee arches up, not down', () => {
  const out = new Float32Array(16);
  solveLeg(1.7, -0.6, L, out);
  const chordY = (out[6] / 1.7) * -0.6;
  assert.ok(out[7] > chordY);
});
test('out-of-reach targets stay finite and never stretch the leg', () => {
  const out = new Float32Array(16);
  solveLeg(9, -3, L, out);
  assert.ok(out.every(Number.isFinite));
  assert.ok(Math.hypot(out[14], out[15]) <= L);
});
