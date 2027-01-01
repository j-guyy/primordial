import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { camera, EARTH, FLIGHT, frame, height, LOOK, onGlobe, outside, SURFACE, type Vec } from '../src/core/flight.ts';
import { PLACES, SOON } from '../src/data/places.ts';

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const far = outside(0.31);

test('the flight only ever goes down, never jumps, and ends just above the waves', () => {
  let last = height(0, far); assert.equal(last, far);
  for (let t = 1 / 60; t <= FLIGHT; t += 1 / 60) { const h = height(t, far); assert.ok(h <= last && h > last * 0.95, `${h} km at ${t} s`); last = h; }
  assert.ok(Math.abs(height(FLIGHT, far) / SURFACE - 1) < 0.02);
});
test('the camera is as high as it says, and comes down close to the spot', () => {
  for (const t of [0, 4, LOOK, 9, 12]) { const c = camera(t, far, 1.1), r = Math.hypot(c.at[0], c.at[1] + EARTH, c.at[2]); assert.ok(Math.abs(r - EARTH - c.height) < 1e-6 * r, `${r - EARTH} and ${c.height}`); }
  const end = camera(FLIGHT, far, 1.1); assert.ok(Math.abs(end.at[1] - SURFACE) < 0.001 && Math.hypot(end.at[0], end.at[2]) < 0.05);
});
test('east, up and south at a spot are at right angles, and south points to the South Pole', () => {
  for (const [la, lo] of [[1.3, -79.5], [-24.5, -56.4], [60, 120]]) { const f = frame(la, lo), v = [f.east, f.up, f.south]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.ok(Math.abs(dot(v[i], v[j]) - (i === j ? 1 : 0)) < 1e-12); assert.ok(f.south[1] < 0); assert.ok(dot(onGlobe(la, lo + 1), f.east) > 0); }
});
test('every place has its map, and says its words in order before the splash', () => {
  const maps = readdirSync(new URL('../public/earth', import.meta.url));
  for (const p of [...Object.values(PLACES), ...Object.values(SOON)]) { assert.ok(maps.includes(p.map)); p.words.forEach(([at, text], i) => { assert.ok(at < FLIGHT - 3 && text.length < 160 && (i === 0 || at > p.words[i - 1][0] + 3)); }); }
});
