import assert from 'node:assert/strict';
import { test } from 'node:test';
import { height } from '../src/game/coal-forest.ts';
import { BURN, FireRun, GLOW, ROWS, TRUNKS, WIDE } from '../src/game/fire-run.ts';
import { HollowTrees, HYLONOMUS_STAGES } from '../src/game/hollow-trees.ts';
import { Life } from '../src/game/life.ts';

type Want = { x: number; z: number; run?: boolean; creep?: boolean };
const DT = 1 / 30, gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Runs the rules with somebody who decides once per frame, `late` seconds behind what they see. */
function live(seed: number, act: (F: FireRun, R: HollowTrees) => Want, late = 0, most = 150) {
  const life = new Life({ stage: 3 }, HYLONOMUS_STAGES), R = new HollowTrees(life), F = new FireRun(seed); let deaths = 0, t = 0; const queue: Want[] = []; R.begin(); F.begin(R);
  for (; t < most && F.phase !== 'over'; t += DT) { queue.push(act(F, R)); const w = queue.length > late / DT ? queue.shift()! : { x: 0, z: 0 }; R.update(DT, { x: w.x, z: w.z, run: !!w.run, creep: !!w.creep, leap: false }, true); F.drive(R); F.update(DT, R, !!w.creep && R.me.still > 0.15, life); if (!life.alive) { deaths++; life.restart(); F.begin(R); queue.length = 0; } }
  return { done: F.phase === 'over', t, deaths, F, R };
}
/** Goes round whatever it has run up against. */ const stuck = { x: 0, z: 0, n: 0, side: 0 };
/** Somebody who reads the fire. `looks`: finds the trunk without smoke by itself. */
const reader = (F: FireRun, R: HollowTrees): Want => {
  const m = R.me, to = (g: { x: number; z: number }, run: boolean): Want => { let a = Math.atan2(g.x - m.x, g.z - m.z); for (const s of F.sparks) if (gap(s, m) < 52 && Math.abs(Math.atan2(Math.sin(Math.atan2(s.x - m.x, s.z - m.z) - a), Math.cos(Math.atan2(s.x - m.x, s.z - m.z) - a))) < 0.75) a -= 0.9 * (Math.sin(Math.atan2(s.x - m.x, s.z - m.z) - a) >= 0 ? 1 : -1); if (++stuck.n > 20) { stuck.side = gap(stuck, m) < 9 ? (stuck.side > 0 ? -1.4 : 1.4) : 0; Object.assign(stuck, { x: m.x, z: m.z, n: 0 }); } a += stuck.side; return { x: Math.sin(a), z: Math.cos(a), run: run && m.breath > 0.1 }; }, flat: Want = { x: 0, z: 0, creep: true };
  if (F.last) return R.den === F.deep && gap(m, F.deep) < F.deep.inner * 0.6 ? flat : to(R.toward(F.deep), true); const at = F.damp.find((d) => gap(d, m) < d.r - 3); if (F.phase !== 'lull' && at) return flat; const g = F.goal(m); return g ? to(g, true) : flat;
};

test('There is damp ground in every row, clear of everything and on dry land', () => { for (let s = 0; s < 6; s++) { const F = new FireRun(s); assert.equal(F.damp.length, ROWS.length * 2); for (const d of F.damp) { assert.ok(height(d.x, d.z) > 1.5, `seed ${s}`); assert.ok(gap(d, { x: d.x, z: ROWS[d.row] }) < 200); } } });
test('Who reads the fire gets through it, with any trunk as the right one', () => { const seen = new Set<unknown>(); for (let s = 0; s < 12; s++) { const o = live(s, reader); assert.ok(o.done, `seed ${s}: ${o.F.phase} at ${o.R.me.z | 0} after ${o.t | 0} s`); assert.ok(o.deaths < 2, `seed ${s} died ${o.deaths} times`); assert.ok(o.t > 24 && o.t < 90, `seed ${s} took ${o.t | 0} s`); seen.add(o.F.deep); } assert.equal(seen.size, TRUNKS.length); });
test('Somebody slow to react still gets through', () => { let n = 0; for (let s = 0; s < 8; s++) if (live(s, reader, 0.35, 240).done) n++; assert.ok(n >= 7, `${n} of 8`); });
test('Holding keys, or doing nothing, never gets through', () => { for (const w of [{ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 0, z: -1, run: true }, { x: 0, z: 0, creep: true }, { x: 0, z: -1, creep: true }]) for (let s = 0; s < 3; s++) assert.ok(!live(s, () => w).done, JSON.stringify(w)); });
test('Lying on dry ground does not help in a gust, and damp ground only who lies flat', () => {
  for (const [wet, flat, burnt] of [[true, true, false], [true, false, true], [false, true, true]] as const) { const life = new Life({ stage: 3 }, HYLONOMUS_STAGES), R = new HollowTrees(life), F = new FireRun(3); R.begin(); F.begin(R); life.grace = 0; const d = F.damp[0]; R.me.x = d.x + (wet ? 0 : 50); R.me.z = d.z; F.front = d.z + 300; F.phase = 'gust'; F.timer = 2.4; while (F.phase === 'gust') F.update(DT, R, flat, life); assert.equal(F.burns > 0, burnt, `${wet} ${flat}`); }
});
test('A spark glows before it burns, and goes out again', () => { const life = new Life({ stage: 3 }, HYLONOMUS_STAGES), R = new HollowTrees(life), F = new FireRun(3); R.begin(); F.begin(R); life.grace = 0; F.sparks = [{ x: R.me.x, z: R.me.z, age: 0, r: 3 }]; for (let t = 0; t < GLOW - 0.1; t += DT) F.update(DT, R, false, life); assert.equal(F.heat, 0); for (let t = 0; t < 0.7; t += DT) F.update(DT, R, false, life); assert.ok(F.burns === 1 && F.sparks[0].r <= WIDE); F.front = 1e6; for (let t = 0; t < BURN + 1; t += DT) F.update(DT, R, false, { ...life, grace: 9, alive: true, die() {} } as never); assert.ok(!F.sparks.some((s) => s.age > GLOW + BURN)); });
