import assert from 'node:assert/strict';
import test from 'node:test';
import { damp, ground, heat, lane, layOut, RHYNIE, RHYNIE_POOLS, RHYNIE_TIDE, sinter, VENT, type RhynieLayout } from '../src/game/rhynie-land.ts';
import { Stems } from '../src/world/footing.ts';

const full = layOut(7, 1), few = layOut(7, 0.45);

test('plants stand on ground that is dry or damp, and never where it is hot', () => {
  for (const l of [full, few]) for (const s of l.stems) { if (!s.rooted) continue; const [x, , z] = s.points[0]; assert.ok(ground(x, z) > RHYNIE_TIDE, `${s.kind} stands in water at ${x} ${z}`); assert.ok(heat(x, z) <= 0.5, `${s.kind} stands in the heat at ${x} ${z}`); }
});

/** Share of the ground, outside pools and hot apron, that lies under or close beside a standing plant. */
function cover(l: RhynieLayout): number {
  const C = 16, R = 8, cells = new Map<string, number[]>(); for (const s of l.stems) if (!s.lies) for (const p of s.points) { const k = `${Math.floor(p[0] / C)} ${Math.floor(p[2] / C)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p[0], p[2]); }
  let all = 0, green = 0; for (let x = -RHYNIE; x <= RHYNIE; x += 17) for (let z = -RHYNIE; z <= RHYNIE; z += 17) {
    if (Math.hypot(x, z) > RHYNIE || ground(x, z) < RHYNIE_TIDE || heat(x, z) > 0.5) continue; all++; let hit = false; for (let i = -1; i < 2 && !hit; i++) for (let j = -1; j < 2 && !hit; j++) { const c = cells.get(`${Math.floor(x / C) + i} ${Math.floor(z / C) + j}`) ?? []; for (let k = 0; k < c.length && !hit; k += 2) hit = Math.hypot(c[k] - x, c[k + 1] - z) < R; } if (hit) green++;
  } return green / all;
}
test('there are patches of plants with bare ground between', () => { for (const l of [full, few]) { const c = cover(l); assert.ok(c > 0.25 && c < 0.45, `cover is ${c.toFixed(2)}`); } });

test('a walker six wide gets from the start to the shore of every pool', () => {
  // Whatever stands in the way close to the ground, on a grid of 4.
  const G = 4, N = Math.ceil(RHYNIE / G), W = 2 * N + 1, shut = new Uint8Array(W * W), id = (x: number, z: number) => (Math.round(z / G) + N) * W + Math.round(x / G) + N;
  for (const s of full.stems) if (!s.lies || s.kind === 'prototaxites') s.points.forEach((p, i) => { if (p[1] - s.radii[i] - ground(p[0], p[2]) > 6) return; const r = s.radii[i] + 3; for (let x = p[0] - r; x <= p[0] + r; x += G / 2) for (let z = p[2] - r; z <= p[2] + r; z += G / 2) if (Math.hypot(x - p[0], z - p[2]) < r && Math.abs(x) < RHYNIE && Math.abs(z) < RHYNIE) shut[id(x, z)] = 1; });
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i - N) * G, z = (j - N) * G; if (Math.hypot(x, z) > RHYNIE || ground(x, z) < RHYNIE_TIDE - 1.5 || heat(x, z) > 0.5) shut[j * W + i] |= 2; }
  const seen = new Uint8Array(W * W), queue = [id(0, 0)]; assert.equal(shut[queue[0]], 0, 'the start is clear'); seen[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) for (const d of [1, -1, W, -W]) { const k = queue[q] + d; if (k > 0 && k < W * W && !seen[k] && !shut[k]) { seen[k] = 1; queue.push(k); } }
  for (const p of RHYNIE_POOLS) assert.ok(queue.some((k) => { const x = ((k % W) - N) * G, z = (Math.floor(k / W) - N) * G; return Math.hypot(x - p.x, z - p.z) < p.r * 1.3 && Math.abs(ground(x, z) - RHYNIE_TIDE) < 1.5; }), `no way to the pool at ${p.x} ${p.z}`);
  assert.ok(lane(0, 0) < 0);
});

test('stems have the sizes of the fossils, and each grows out of its parent', () => {
  const thick = { aglaophyton: 6, rhynia: 3, horneophyton: 2.1, asteroxylon: 12, nothia: 2.5, prototaxites: 56 }, tall = { aglaophyton: 185, rhynia: 225, horneophyton: 215, asteroxylon: 415, nothia: 215, prototaxites: 60 }, top: Record<string, number> = {}, reg = new Stems();
  full.stems.forEach((s, i) => {
    assert.equal(reg.add(s), i); assert.equal(s.points.length, s.radii.length); for (const r of s.radii) assert.ok(r > 0 && r * 2 <= thick[s.kind] + 0.1, `${s.kind} is ${r * 2} wide`); for (const p of s.points) { const h = p[1] - ground(p[0], p[2]); assert.ok(h < tall[s.kind], `${s.kind} is ${h} tall`); if (!s.lies) top[s.kind] = Math.max(top[s.kind] ?? 0, h); }
    if (s.parent !== undefined) { assert.ok(s.parent < i); const h = reg.hold(s.parent, s.from!); assert.ok(Math.hypot(h.middle[0] - s.points[0][0], h.middle[1] - s.points[0][1], h.middle[2] - s.points[0][2]) < 3.5, `${s.kind} hangs in the air`); }
  });
  for (const [k, least] of [['aglaophyton', 120], ['rhynia', 180], ['horneophyton', 130], ['asteroxylon', 300], ['nothia', 150]] as const) assert.ok(top[k] > least, `the tallest ${k} is ${top[k]}`);
});

test('the land has heat at the spring, water in the pools and dry ground at the start', () => {
  assert.ok(heat(VENT.x + 90, VENT.z) > 0.9 && heat(0, 0) === 0 && sinter(VENT.x + 200, VENT.z) > 0.9); assert.ok(ground(0, 0) > 2); for (const p of RHYNIE_POOLS) { assert.ok(ground(p.x, p.z) < -2); assert.ok(damp(p.x, p.z) > 0.9); }
  assert.ok(ground(VENT.x + 110, VENT.z) > 70); const again = layOut(7, 0.45); assert.equal(again.stems.length, few.stems.length); assert.deepEqual(again.stems[99], few.stems[99]);
});
