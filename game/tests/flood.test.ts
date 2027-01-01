import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BITE, brink, Flood, Hauler, HOLLOWS, ICHTHYOSTEGA_STAGES, IDLE, LOW, plain, TRIES, TRUE, type Hands } from '../src/game/flood.ts';
import { nearestWeed } from '../src/game/shallows.ts';
import { Life } from '../src/game/life.ts';

const DT = 1 / 30, born = (stage = 1, seed = 1) => { const life = new Life({ stage }, ICHTHYOSTEGA_STAGES), F = new Flood(life, plain, seed); F.begin(); return { life, F }; };
/** How far a half-grown one gets over level mud in ten seconds, pushing whenever `when` says so. */
const haul = (when: (u: number) => boolean) => { const m = new Hauler(() => 0); m.put(0, 0, 0, 45); let slips = 0, was = false; for (let t = 0; t < 10; t += DT) { const now = when(m.u); if (m.update(DT, { ...IDLE, z: 1, push: now && !was }, -50) === 'slip') slips++; was = now; } return { far: m.z, slips }; };
/** Goes for the food, back to water when dry and away from the edge when hunted, and pushes in time. In the last chapter it waits at the edge and shoves back. */
function play(seed: number, pushes: boolean, most: number) {
  const { life, F } = born(1, seed); let t = 0, deaths = 0, wait = 0, pushed = -1, snapped = -9;
  while (t < most) {
    t += DT; const m = F.me, h = F.hunter; F.news.length = 0; if (!life.alive) { F.update(DT, IDLE); if ((wait += DT) > 1.6) { wait = 0; deaths++; F.begin(); } continue; } if (h.mood === 'stuck') return { done: true, t, deaths };
    const k: Hands = { ...IDLE }, go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - m.x, q.z - m.z) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; }, ashore = brink(m.z) - m.x, water = F.water(), food = F.food();
    if (life.adult) { if (h.mood === 'aim' || h.mood === 'lunge') k.x = -1; else if (F.skin < 0.3 && water) go(water); else k.x = ashore > h.reach * 0.93 ? 1 : ashore < h.reach * 0.6 ? -1 : 0; }
    else if (h.after && ashore < h.reach + 25) { k.x = -1; k.dash = true; } else if (F.skin < 0.32 && water && m.depth < m.tall * 0.6) go(water);
    else if (food) { go(food); k.dash = Math.hypot(food.x - m.x, food.z - m.z) < m.L * 2.2; const q = m.mouth(); if (Math.hypot(food.x - q.x, food.z - q.z) < m.L * 0.17 + food.length * 0.42 && t - snapped > 0.7) { k.snap = true; snapped = t; } }
    const n = Math.floor(m.beat); if (pushes && m.ashore && n !== pushed && m.u >= 0.46 && m.u < 0.56) { k.push = true; pushed = n; } F.update(DT, k);
  } return { done: false, t, deaths };
}

test('a push in time carries it much farther than hauling alone, and a push at the wrong moment slips', () => {
  const plainly = haul(() => false), well = haul((u) => u > TRUE[0] && u < TRUE[1]), early = haul((u) => u > 0.1 && u < BITE[0] - 0.1); assert.ok(well.far > plainly.far * 2.2, `${well.far} against ${plainly.far}`); assert.equal(well.slips, 0); assert.ok(early.slips > 5 && early.far < plainly.far);
});
test('the falling water cuts every hollow off from the river, and leaves enough in each to swim in', () => {
  for (const o of HOLLOWS) { assert.ok(LOW - plain(o.x, o.z) > 8); let bar = -1e9; for (let i = 0; i <= 60; i++) { const x = o.x + (brink(o.z) - o.x) * (i / 60); bar = Math.max(bar, plain(x, o.z)); } assert.ok(bar > LOW, `the hollow at ${o.x}, ${o.z} stays open`); }
});
test('a careful player finishes a whole life', () => { for (const seed of [1, 2, 3]) { const r = play(seed, true, 600); assert.ok(r.done, `seed ${seed}`); assert.ok(r.deaths < 3); } });
test('one that never pushes cannot strand the hunter', () => assert.equal(play(1, false, 600).done, false));
test('holding forward with all keys tapped does not grow it up', () => { const { life, F } = born(); for (let i = 0; i < 120 / DT; i++) { if (!life.alive) break; F.update(DT, { ...IDLE, x: -1, push: i % 8 === 0, snap: i % 15 === 0 }); F.news.length = 0; } assert.equal(life.stage, 1); assert.ok(life.eaten < 3); });
test('the big fish never strays from the water, however long it hunts', () => { const { life, F } = born(2, 4); for (let i = 0; i < 400 / DT; i++) { if (!life.alive) F.begin(); F.update(DT, { ...IDLE, z: Math.sin(i / 90), x: Math.cos(i / 70) }); F.news.length = 0; const h = F.hunter; assert.ok(Number.isFinite(h.x) && h.x > brink(h.z) - 160 && h.x < 2200, `${h.x} ${h.mood}`); } });
test('it strands after three strikes, and a death in the last chapter keeps those already drawn', () => { assert.equal(TRIES, 3); const { life, F } = born(3); F.hunter.tries = 2; life.die(); F.begin(); assert.equal(F.hunter.tries, 2); });
test('a plain that is fished out is flooded again and has new fish', () => { const { life, F } = born(); let flood = false; for (let i = 0; i < 60 / DT; i++) { F.update(DT, IDLE); life.wound = 0; if (i === Math.round(30 / DT)) for (const p of F.prey) p.gone = 1e9; if (F.news.includes('flood')) flood = true; F.news.length = 0; } assert.ok(flood); assert.ok(F.prey.filter((p) => p.gone <= 0 && p.pool >= 0).length > 6); });

/** The first weeks: creeps up on young fish and hides in the weed when hunted, or `rush`es at them. */
function young(seed: number, how: 'creep' | 'rush' | 'hold', most = 300) {
  const { life, F } = born(0, seed); let t = 0, deaths = 0, wait = 0, snapped = -9;
  while (t < most && life.stage === 0) {
    t += DT; const s = F.small, h = F.arm.lurker; F.news.length = 0; if (!life.alive) { F.update(DT, IDLE); if ((wait += DT) > 1.6) { wait = 0; deaths++; F.begin(); } continue; }
    const k: Hands = { ...IDLE }, go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - s.x, q.z - s.z) || 1; k.x = (q.x - s.x) / d; k.z = (q.z - s.z) / d; return d; };
    if (how === 'hold') { k.x = 1; k.sink = true; k.snap = Math.floor(t * 2) !== Math.floor((t - DT) * 2); }
    else if (how === 'creep' && h.after) { const w = nearestWeed(s.x, s.z), d = go(w); if (d < w.r * 0.6) { k.x = k.z = 0; k.sink = true; } else k.dash = true; }
    else { const f = F.arm.fry.near(s); if (f) { const d = go(f), m = s.mouth; if (how === 'creep') k.sink = d < s.L * 3.4; if (f.y > s.y + 3) k.rise = true; if (Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) < s.L * 0.36 && t - snapped > 0.65) { k.snap = true; snapped = t; } } }
    F.update(DT, k);
  } return { t, deaths, grown: life.stage > 0, eaten: life.eaten };
}
test('the youngest eats by creeping up, and neither by rushing nor with keys held', () => { const a = [1, 2, 3].map((s) => young(s, 'creep')), b = [1, 2, 3].map((s) => young(s, 'rush')), c = young(1, 'hold', 120); assert.ok(a.every((r) => r.grown && r.t < 150 && r.deaths < 3)); assert.ok(b.reduce((n, r) => n + r.t + r.deaths * 40, 0) > 1.5 * a.reduce((n, r) => n + r.t + r.deaths * 40, 0)); assert.ok(!c.grown); });
