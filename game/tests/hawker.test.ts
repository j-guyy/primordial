import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { AIR, inland, PLANTS, THICKETS, under } from '../src/game/hawk-lake.ts';
import { Hawker, MEGANEURITES_STAGES, RUSH, STILL } from '../src/game/hawker.ts';
import { Life } from '../src/game/life.ts';
import { live } from './hawk-player.ts';

const fresh = (stage = 0) => { const H = new Hawker(new Life({ stage }, MEGANEURITES_STAGES)); H.r = rng(5); H.begin(); return H; }, DT = 1 / 30;
test('a careful life over the lake grows up, and so does a clumsy one', () => {
  for (const seed of [1, 2]) { const c = live('careful', seed); assert.equal(c.stage, 2); assert.ok(c.t > 60 && c.t < 300, `${c.t} s`); } const s = live('clumsy', 3); assert.equal(s.stage, 2, `${s.t} s`);
});
test('holding or mashing keys does not grow anybody', () => { for (const how of ['hold', 'mash'] as const) assert.equal(live(how, 2, 240).stage, 0, how); });
test('coming level with the prey frightens more of it than coming from below', () => { let low = 0, level = 0; for (const seed of [1, 2, 3]) { low += live('careful', seed).count.bolted ?? 0; level += live('level', seed).count.bolted ?? 0; } assert.ok(level > low, `${level} and ${low}`); });
test('the giant finds whoever flies over it, and loses whoever goes lower', () => {
  const run = (low: boolean) => { const H = fresh(1), m = H.me, G = H.giant; H.life.grace = 0; H.truce = 0; Object.assign(m, { x: -2500, z: 1100, y: 330, yaw: 1.57 }); Object.assign(G, { x: -2900, z: 1100, y: 170, yaw: 1.57 }); let hunted = false; for (let i = 0; i < 300; i++) { H.life.grace = 0; H.update(DT, { ...STILL, x: 1, rise: low && H.hunted ? -1 : m.y < 320 && !low ? 1 : 0 }, true); hunted ||= H.hunted; } return { hunted, said: [...H.news] }; };
  const high = run(false), low = run(true); assert.ok(high.hunted && low.hunted); assert.ok(high.said.includes('aims'), 'it aims at one that stays high'); assert.ok(low.said.includes('lost'), 'it loses one that goes low'); assert.ok(!low.said.includes('bitten'));
});
test('a quiet evening has no giant that hunts', () => { const H = fresh(1); H.calm = true; for (let i = 0; i < 3000; i++) { H.life.grace = 0; H.update(DT, { ...STILL, x: Math.sin(i / 90), z: Math.cos(i / 90), rise: H.me.y < 300 ? 1 : 0 }, true); assert.ok(!H.hunted); } });
test('heavy prey has to be carried to a stem', () => {
  const H = fresh(1), m = H.me; for (let i = 0; i < 40 && !H.load; i++) { const p = H.prey.find((q, k) => q.kind === 'sucker' && q.mood === 'fly' && k >= i % H.prey.length); if (p) { Object.assign(m, { x: p.x - 110, y: p.y - 50, z: p.z, yaw: 1.57, speed: 330 }); for (let k = 0; k < 40 && !H.load; k++) H.update(DT, { ...STILL, x: 1, snatch: k === 1 }, true); } } assert.ok(H.load, 'caught'); assert.equal(H.life.food, 0, 'not eaten in the air');
  const t = H.stem; Object.assign(m, { x: t.x - t.r - 40, z: t.z, y: t.foot + Math.min(120, t.tall * 0.5), yaw: 1.57 }); for (let i = 0; i < 200 && H.load; i++) H.update(DT, { ...STILL, snatch: i < 20 }, true); assert.equal(H.life.food, 1);
});
test('nobody leaves the air over the lake, flies through the ground or faster than a rush', () => { const H = fresh(), r = rng(9); let x = 0, z = 1; for (let i = 0; i < 6000; i++) { if (i % 90 === 0) { x = r() - 0.5; z = r() - 0.5; } H.update(DT, { x, z, rise: Math.floor(r() * 3) - 1, rush: i % 200 < 60, snatch: false }, true); const m = H.me; assert.ok(Math.abs(m.x) < AIR.side + 400 && m.y < AIR.top + 100 && m.y > under(m.x, m.z) - 1, `${m.x} ${m.y} ${m.z}`); assert.ok(m.speed < RUSH * 1.2); } });
test('the shore has stems to land on and thickets to hide in, all on land', () => { assert.ok(THICKETS.length >= 4); for (const t of PLANTS) assert.ok(inland(t.x, t.z) > -60, `${t.kind} ${t.x}`); });
