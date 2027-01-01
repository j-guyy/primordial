import assert from 'node:assert/strict';
import test from 'node:test';
import { rng } from '../src/core/noise.ts';
import { bed, Breath, CLEAR, down, GULCH, hangs, layOut, LOW, Milk, Rafts, Shoals, START, SURFACE, THICK, type Raft } from '../src/game/rafts.ts';

const DT = 1 / 60, run = (s: number, f: (t: number) => void) => { for (let t = 0; t < s; t += DT) f(t); };
const sea = (seed: number) => { const r = new Rafts(10, 13, rng(seed)); r.gather(START, 320); return r; }, on = (r: Raft) => r.list.filter((s) => s.state === 'on').length;

test('the bay falls from the shallows to the basin and stays under the surface', () => { assert.ok(down(0, 320) < 0.05 && down(0, -400) > 0.95); for (const x of [-400, 0, 400]) { assert.ok(bed(x, 250) > bed(x, -350) + 50); for (let z = -500; z < 500; z += 20) assert.ok(bed(x, z) < SURFACE - 60 && bed(x, z) > LOW - 20); } });
test('sponges stand apart on the slope and leave room to start', () => { const { stands, sponges } = layOut(); assert.ok(stands.length > 8, `${stands.length}`); assert.ok(sponges.length > 80, `${sponges.length}`); for (const s of stands) { assert.ok(Math.hypot(s.x, s.z) + s.r < GULCH); assert.ok(Math.hypot(s.x - START.x, s.z - START.z) > s.r + 40); } });
test('a life starts beside weed that shrimps hang from', () => { for (let i = 0; i < 6; i++) { const r = sea(i), near = r.list.filter((o) => Math.hypot(o.x - START.x, o.z - START.z) < 140); assert.ok(near.length > 0); assert.ok(near.every((o) => on(o) > 5)); } });
test('somebody slow leaves the shrimps in peace, and a rush shakes them all out', () => {
  const calm = sea(1), a = calm.list[0]; run(5, () => calm.update(DT, { x: a.x, y: a.y - 8, z: a.z, speed: 18 }, 320)); assert.equal(a.over, 0); assert.ok(on(a) > 5);
  const wild = sea(1), b = wild.list[0]; let tipped = false; run(1, () => { if (wild.update(DT, { x: b.x, y: b.y - 8, z: b.z, speed: 97 }, 320)) tipped = true; }); assert.ok(tipped); assert.equal(on(b), 0); assert.equal(wild.shade({ x: b.x, y: b.y - 8, z: b.z }).raft, null);
});
test('snapping gently one at a time feeds, and hammering tips the weed', () => { const tips = (every: number) => { const r = sea(2), a = r.list[0]; let n = 0, next = 0; run(6, (t) => { if (t >= next) { next += every; if (r.disturb(a, 0.2, { x: 0, z: 0 })) n++; } r.update(DT, { x: a.x, y: a.y - 8, z: a.z, speed: 0 }, 320); }); return n; }; assert.equal(tips(2.2), 0); assert.ok(tips(0.24) > 0); });
test('weed stays in reach of the player as it drifts', () => { const r = sea(3); run(240, () => r.update(DT, { ...START, y: 30, speed: 0 }, 320)); for (const o of r.list) { assert.ok(Math.hypot(o.x - START.x, o.z - START.z) < 360); assert.ok(Math.hypot(o.x, o.z) < GULCH); } });
test('small fish come to whoever hangs still in the shade, and flee from whoever swims up', () => {
  // How long it takes until two of them are close enough to rush at.
  const near = (wary: number, still: boolean, seed: number) => { const r = sea(seed), s = new Shoals(2, 8, rng(seed + 50)), a = r.list[0]; s.gather(r); let first = 99; run(60, (t) => { const me = { x: a.x, y: a.y - hangs(a) - 2, z: a.z, speed: 0 }; r.update(DT, me, 320); s.update(DT, { ...me, wary, lurk: still ? a : null }, r, bed); if (first > 60 && s.fish.filter((f) => f.gone <= 0 && Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z) < 32).length > 1) first = t; }); return first; };
  for (let i = 0; i < 8; i++) { const wait = near(2, true, i); assert.ok(wait < 20, `${i}: ${wait}`); assert.ok(near(52, false, i) > 60, `${i} came close`); }
});
test('the milky water warns, sinks to the basin and clears again', () => { const m = new Milk(), told: string[] = []; run(130, () => { const n = m.update(DT); if (n) told.push(n); }); assert.deepEqual(told.slice(0, 4), ['rain', 'sinks', 'settles', 'clears']); });
test('swimming up gets through the milky water however early or late it starts, and fleeing down or staying does not', () => {
  // A pup is the slowest: it climbs at about 22 cm a second.
  const live = (from: number, wait: number, way: number) => { const m = new Milk(), b = new Breath(); m.begin('sink', 99); let y = from, ok = true; run(32, (t) => { m.update(DT); if (t > wait) y = Math.min(SURFACE - 12, Math.max(-70, y + way * 22 * DT)); if (b.update(DT, m.inside({ y }) > 0)) ok = false; }); return ok; };
  for (const from of [10, 30, 50, 70]) for (const wait of [0, 1, 2]) assert.ok(live(from, wait, 1), `up from ${from} after ${wait}`); for (const from of [10, 30, 50]) { assert.ok(!live(from, 0, 0), `stays at ${from}`); assert.ok(!live(from, 0, -1), `sinks from ${from}`); } assert.ok(CLEAR < SURFACE - 12 && THICK > 40);
});
