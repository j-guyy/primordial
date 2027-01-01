import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { ZAPLA_LIFE } from '../src/data/zapla.ts';
import { Life } from '../src/game/life.ts';
import { damp, ground, height, salty, sunAt, sunny } from '../src/game/mudflat.ts';
import { DROP, IDLE, Sprout, SPROUT_STAGES, yields } from '../src/game/sprout.ts';
import { grow } from './sprout-player.ts';

const DT = 1 / 30, make = (stage: number, seed = 3) => { const life = new Life({ stage }, SPROUT_STAGES), R = new Sprout(life, rng(seed)); R.begin(); R.news.length = 0; return { life, R }; };
const lie = (good: (x: number, z: number) => boolean): { x: number; z: number } => { const r = rng(9); for (let i = 0; i < 20000; i++) { const x = (r() - 0.5) * 300, z = (r() - 0.5) * 300; if (good(x, z)) return { x, z }; } throw new Error('no such place'); };
const wait = (R: Sprout, s: number, o = IDLE) => { for (let i = 0; i < s / DT; i++) R.update(DT, o); };

test('a spore grows on damp mud, and is lost on dry crust or salt', () => {
  for (const [where, want] of [[(x: number, z: number) => ground(x, z) < -12 && salty(x, z) === 0, 'sprouted'], [(x: number, z: number) => ground(x, z) > 0, 'parched'], [(x: number, z: number) => salty(x, z) > 0.8, 'salted']] as const) {
    const { R, life } = make(0), q = lie(where); Object.assign(R.me, { x: q.x, z: q.z, y: height(q.x, q.z), moist: damp(ground(q.x, q.z)), salt: salty(q.x, q.z) }); R.spore.aloft = false; R.update(DT, { ...IDLE, burst: true }); wait(R, 1.6); assert.ok(R.news.includes(want), `${want}: ${R.news}`); assert.equal(life.stage, want === 'sprouted' ? 1 : 0);
  }
});
test('the edge of the light is nearly as good for growing as full sun, and the dark is poor', () => { assert.ok(yields(0.5) > 0.9); assert.ok(yields(0) < 0.15); });
test('sun dries the tip, damp shade fills it, and curled up it hardly dries', () => {
  const noon = sunAt(0.4), open = lie((x, z) => ground(x, z) > -3 && salty(x, z) === 0 && sunny(x, z, 1, noon) === 1), dark = lie((x, z) => ground(x, z) < -14 && salty(x, z) === 0 && sunny(x, z, 1, noon) === 0);
  const after = (q: { x: number; z: number }, water: number, curl = false) => { const { R } = make(1); R.days = 0.4; Object.assign(R.me, { ...q, water }); wait(R, 2, { ...IDLE, curl }); return R.me.water; };
  const sun = after(open, 1), shade = after(dark, 0.4); assert.ok(sun < 0.8, `${sun}`); assert.ok(shade > 0.6, `${shade}`); assert.ok(after(open, 1, true) > sun);
});
test('a raindrop throws a ripe piece only when it is let go just before the drop lands', () => {
  const shot = (at: number) => { const { R } = make(2); wait(R, 0.2); R.days = 2.6; R.bud = 1; wait(R, 0.1); R.bud = 1; R.drops = [{ x: R.me.x, z: R.me.z, t: 1.5, aimed: true }]; R.news.length = 0; for (let i = 0; i < 60; i++) { const d = R.drops[0]; R.update(DT, { ...IDLE, burst: !!d && Math.abs(d.t - at) < DT / 2 }); } return R.news; };
  assert.ok(shot(DROP.late - 0.2).includes('thrown')); assert.ok(shot(DROP.late + 0.6).includes('early')); assert.ok(!shot(DROP.late + 0.6).includes('thrown'));
});
test('careful, clumsy and careless players all get through, in two to seven minutes', () => {
  for (const how of ['careful', 'clumsy', 'careless'] as const) { const r = grow(how, 2, 600); assert.equal(r.stage, 3, how); assert.ok(r.t > 120 && r.t < 420, `${how}: ${r.t} s`); assert.ok(r.deaths <= 3); }
});
test('holding keys, mashing them, doing nothing or staying in the shade never gets anyone through', () => { for (const how of ['hold', 'mash', 'idle', 'shade'] as const) assert.ok(grow(how, 1, 200).stage < 2, how); });
test('the whole life ends on the wind, for a careful, a clumsy and a careless player, and never by holding, mashing or waiting', () => {
  for (const how of ['careful', 'clumsy', 'careless'] as const) { const r = grow(how, 4, 500, 3, true); assert.ok(r.done, `${how}: ${JSON.stringify(r)}`); assert.ok(r.t > 70 && r.t < 420, `${how}: ${r.t} s`); }
  for (const how of ['hold', 'mash', 'idle'] as const) assert.ok(!grow(how, 4, 300, 3, true).done, how);
});
test('every claim taken from a rock or a study names its source, and the plant is never called the first', () => {
  for (const c of ZAPLA_LIFE) { for (const n of [...c.known]) assert.ok(n.source || n.evidence === 'guess', `${c.id}: ${n.text}`); const all = JSON.stringify(c); assert.ok(!/(?<!one of )the first (land )?plant/i.test(all), c.id); }
});
