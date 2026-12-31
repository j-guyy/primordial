import assert from 'node:assert/strict';
import { test } from 'node:test';
import { across, direction, NET, unpack } from '../src/core/drift.ts';

/** A net on which the whole Earth turns about its axis by this much a step. */
const spin = (a: number) => { const n = new Float32Array(NET.w * NET.h * 3); for (let i = 1; i < n.length; i += 3) n[i] = a; return n; };
const at = (n: Float32Array, x: number, y: number) => [...n.slice((y * NET.w + x) * 3, (y * NET.w + x) * 3 + 3)];

test('a sheet is unpacked with the same scale as tools/timeline.py uses', () => {
  const width = NET.w * NET.across, data = new Uint8Array(width * NET.h * 2 * 4).fill(128); data[(NET.h * width + NET.w) * 4] = 255; data[(NET.h * width + NET.w) * 4 + 1] = 1;
  const n = unpack({ data, width }, NET.across + 1); assert.deepEqual(at(n, 0, 0), [NET.fastest, -NET.fastest, 0]); assert.deepEqual(at(n, 1, 0), [0, 0, 0]);
});
test('several steps add up, at the equator and near the poles', () => {
  const n = across(() => spin(0.05), 100, 120);
  for (const [x, y] of [[0, 48], [191, 48], [70, 20], [120, 90]]) {
    const p = direction(x, y), w = at(n, x, y), across2 = Math.hypot(...w), shown = Math.hypot(p[0], p[2]); // how far it goes, on the shortest way
    assert.ok(Math.abs(across2 - 2 * Math.asin(shown * Math.sin(0.1))) < 0.004, `${x} ${y}: ${across2}`);
  }
  assert.ok(at(n, 96, 48)[1] > 0, 'to the east');
});
test('one step is used as it is, and steps need not begin on the net', () => {
  const s = spin(0.02); assert.equal(across(() => s, 5, 10), s); const asked: number[] = []; across((t) => { asked.push(t); return s; }, 20, 40); assert.deepEqual([...new Set(asked)].sort((a, b) => a - b), [20, 25, 30, 35]);
});
