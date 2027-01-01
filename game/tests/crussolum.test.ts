import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRIPS } from '../src/game/long-run.ts';
import { live, runner } from './lives/crussolum.ts';
import { rhynieAnimal, type RhynieAnimal } from '../src/creature/rhynie.ts';
import { tread } from '../src/game/tread.ts';
import { add, sub, type V3 } from '../src/world/footing.ts';

const still = { x: 0, z: 0, run: false, leap: false, hide: false };
test('a careful and a clumsy life as the centipede both grow up and run down the giant', () => { for (const [how, seed] of [['careful', 1], ['clumsy', 2]] as const) { const o = live(how, 900, 0, seed); assert.ok(o.grown && o.saved, `${how} ${JSON.stringify(o)}`); assert.ok(o.deaths < 4 && o.count.grip >= GRIPS); } });
test('holding keys down does not grow up, and does not win the last chapter', () => { assert.equal(live('hold', 200).stage, 0); assert.ok(!live('hold', 60, 3).saved); });
test('it dries out in the open, and wet ground fills it up', () => { const T = runner(1); T.water = 0.01; T.giant.it.peace = 1e9; const dry = T.seek((x, z) => !T.moist(x, z) && !T.litter(x, z))!; T.body.place(dry.x, dry.z, 0, 1.8); for (let i = 0; i < 1200 && T.life.alive; i++) T.playRun(1 / 30, still, true); assert.ok(!T.life.alive && T.news.includes('dried')); const W = runner(1); W.water = 0.1; const wet = W.seek((x, z) => W.moist(x, z))!; W.body.place(wet.x, wet.z, 0, 1.8); for (let i = 0; i < 90; i++) W.playRun(1 / 30, still, true); assert.ok(W.water > 0.9); });
test('nobody finds it under the litter, and only there can it shed its skin', () => { const T = runner(1), q = T.seek((x, z) => T.litter(x, z))!; T.body.place(q.x, q.z, 0, 1.8); T.life.food = T.life.now.food; for (let i = 0; i < 400 && T.life.stage === 1; i++) { T.giant.it.peace = 0; T.playRun(1 / 30, { ...still, hide: true }, true); } assert.equal(T.life.stage, 2); assert.equal(T.life.deaths + (T.life.wound > 0 ? 1 : 0), 0); });
test('it never climbs the great trunk', () => { const T = runner(3); for (let k = 0; k < 12; k++) { const a = k * 0.52; T.body.place(-88 + Math.cos(a) * 100, 66 + Math.sin(a) * 100, 0, 3.5); for (let i = 0; i < 90; i++) { const p = T.body.p, x = -88 - p[0], z = 66 - p[2], l = Math.hypot(x, z) || 1; T.water = 1; T.playRun(1 / 30, { x: x / l, z: z / l, run: true, leap: i % 30 === 5, hide: false }, false); assert.ok(p[1] < 20, `${p}`); } } });
test('its legs step onto fallen stems and round standing ones, and seldom pass through either', () => {
  const T = runner(3), L = T.life.length, a = rhynieAnimal('crussolum', 0.5) as RhynieAnimal & { feet: { p: V3 }[] }, b = T.body, S = T.steps.stems; let all = 0, bad = 0; a.comb = (p, hip) => tread(T.steps, b, L, p, hip, true);
  for (let i = 0; i < 900; i++) {
    const way = Math.sin(i / 47) * 2.2 + i / 400; T.water = 1; T.life.health = 1; T.hunter.x = 9999; T.playRun(1 / 30, { ...still, x: Math.sin(way), z: Math.cos(way), run: i % 300 > 150 }, true); a.length = L; a.youth = 0; [a.x, a.y, a.z] = b.p; a.ahead = b.ahead; a.up = b.up; a.update(1 / 30, (p, hip) => tread(T.steps, b, L, p, hip)); if (i % 5) continue;
    a.plan.limbs.forEach((l, n) => { if (l.arm) return; const J = Array.from({ length: l.joints }, (_, j) => a.pose.out(l.first + j, [0, 0, 0]) as V3); J.push(a.feet[n].p); all++; if (J.some((q, j) => j && [0, 0.25, 0.5, 0.75, 1].some((k) => { const h = S.near(add(J[j - 1], sub(q, J[j - 1]), k), 0, (s) => s.kind !== 'prototaxites'); return !!h && h.gap < -0.12; }))) bad++; });
  } assert.ok(bad / all < 0.03, `${((bad / all) * 100).toFixed(1)}% of its legs are in a stem`);
});
