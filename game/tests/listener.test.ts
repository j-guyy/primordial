import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CallingNight, CALLS } from '../src/game/calling-night.ts';
import { footing, height, keepOut } from '../src/game/coal-forest.ts';
import { Life } from '../src/game/life.ts';
import { DENDRERPETON_STAGES, Listener, POOLS, REEDS } from '../src/game/listener.ts';
import { Way } from '../src/game/ways.ts';

const DT = 1 / 30, still = { x: 0, z: 0, run: false, creep: false, leap: false }, far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const life = (stage: number) => { const l = new Life({ stage }, DENDRERPETON_STAGES), R = new Listener(l); R.begin(); return { l, R }; };
/** Walks to a place round everything in the way. */
const go = (R: Listener, way: Way, to: { x: number; z: number }) => { const p = way.next(R.me, to), a = Math.atan2(p.x - R.me.x, p.z - R.me.z); return { ...still, x: Math.sin(a), z: Math.cos(a) }; };

test('there are pools enough, deep enough to sink into, and stems in the water for a larva', () => { assert.ok(POOLS.length >= 10); for (const p of POOLS) assert.ok(footing(p.x, p.z) < -5.4, `${p.x} ${p.z}`); for (const r of REEDS) assert.ok(height(r.x, r.z) < 0); });
test('holding or mashing keys never grows anybody up', () => { for (const stage of [0, 1, 2]) for (const how of ['hold', 'mash']) { const { l, R } = life(stage); for (let i = 0; i < 120 / DT; i++) { R.update(DT, { x: 0, z: 1, run: false, creep: how === 'hold', leap: i % 8 === 0 }, true); if (!l.alive) R.begin(); } assert.equal(l.stage, stage, `${how} at ${stage}, ate ${l.food}`); } });
test('lying still makes the ears good, and walking spoils it', () => { const { l, R } = life(0); l.grace = 999; R.hunters = []; for (let i = 0; i < 60; i++) R.update(DT, { ...still, creep: true }, true); const quiet = R.hear; assert.ok(quiet > 0.5, `${quiet}`); for (let i = 0; i < 30; i++) R.update(DT, { ...still, z: 1 }, true); assert.ok(R.hear < quiet * 0.5, `${R.hear}`); });
test('whoever calls again and again from one pool is never answered by all', () => { const { l, R } = life(3), N = new CallingNight(); N.begin(R); const way = new Way(); for (let i = 0; i < 120 / DT && N.phase !== 'over'; i++) { if (!l.alive) { R.begin(); N.begin(R); } const o = R.wet ? { ...still, creep: true } : go(R, way, POOLS.reduce((a, b) => (far(a, R.me) < far(b, R.me) ? a : b))); if (i % 20 === 0) N.call(R); R.update(DT, o, true); N.update(DT, R); } assert.notEqual(N.phase, 'over'); assert.ok(N.count < CALLS, `${N.count}`); });
test('calling once from each new pool brings the other one', () => {
  for (let run = 0; run < 3; run++) { const { l, R } = life(3), N = new CallingNight(), way = new Way(); N.begin(R); let t = 0; for (; t < 400 && N.phase !== 'over'; t += DT) { l.grace = 9; const p = N.next(R), o = N.phase === 'wait' || (N.fresher(R) && far(p, R.me) < 40) ? { ...still, creep: true } : go(R, way, p); if (N.able(R)) N.call(R); R.update(DT, o, true); N.update(DT, R); N.news.length = 0; } assert.equal(N.phase, 'over', `after ${t.toFixed(0)} s, ${N.count} answers`); }
});
test('a way leads round trunks and logs, and always arrives', () => { const way = new Way(); for (const from of POOLS.slice(0, 5)) for (const to of POOLS.slice(8, 11)) { const p = { x: from.x, z: from.z }; let i = 0; for (; i < 1500 && far(p, to) > 8; i++) { const q = way.next(p, to), d = far(p, q) || 1; p.x += ((q.x - p.x) / d) * 3; p.z += ((q.z - p.z) / d) * 3; keepOut(p, 2.6, false); } assert.ok(i < 1500, `from ${from.x} ${from.z} to ${to.x} ${to.z}`); } });
