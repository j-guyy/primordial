import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { PAINT } from '../src/world/paint.ts';
import { plain } from '../src/world/orsten.ts';

test('the light net gathers light in lines and neither adds nor loses any', () => {
  const d = PAINT.ripple(128); let sum = 0, bright = 0, dark = 0; const n = d.length / 4;
  for (let i = 3; i < d.length; i += 4) { const v = (d[i] / 255) * 4; sum += v; if (v > 1.8) bright++; if (v < 0.7) dark++; }
  assert.ok(Math.abs(sum / n - 1) < 0.08, `mean ${sum / n}`); assert.ok(bright > 0 && bright < n * 0.2); assert.ok(dark > n * 0.25);
});

test('painted surfaces meet themselves without a seam', () => {
  for (const kind of ['mud', 'sponge', 'mask'] as const) {
    const N = 128, d = PAINT[kind](N), at = (x: number, y: number) => d[(y * N + x) * 4 + (kind === 'mask' ? 1 : 3)]; let edge = 0, inside = 0;
    for (let y = 0; y < N; y++) { edge += Math.abs(at(N - 1, y) - at(0, y)); inside += (Math.abs(at(40, y) - at(41, y)) + Math.abs(at(90, y) - at(91, y))) / 2; }
    assert.ok(edge < inside * 1.8 + N, `${kind}: ${edge} against ${inside}`);
  }
});

test('shells on the sea floor face outwards, so that light falls on their backs', () => {
  const kit = new Kit(1); kit.surface(6, 12, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u; return [Math.sin(a) * r, 0.4 * (1 - r * r), Math.cos(a) * r]; }, { color: [1, 1, 1] });
  const g = plain(kit), p = g.attributes.position, n = g.attributes.normal, idx = g.index!.array; let good = 0, bad = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [p.getX(idx[i + k]), p.getY(idx[i + k]), p.getZ(idx[i + k])]), U = b.map((x, k) => x - a[k]), V = c.map((x, k) => x - a[k]);
    const side = (U[1] * V[2] - U[2] * V[1]) * n.getX(idx[i]) + (U[2] * V[0] - U[0] * V[2]) * n.getY(idx[i]) + (U[0] * V[1] - U[1] * V[0]) * n.getZ(idx[i]); if (side > 0) good++; else if (side < -1e-9) bad++;
  }
  assert.ok(good > 100); assert.equal(bad, 0);
});
