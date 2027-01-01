import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DENS, holeOf, keepOut, LOGS, porch, TREES, height, WOOD } from '../src/game/coal-forest.ts';
import { HollowTrees, HYLONOMUS_STAGES } from '../src/game/hollow-trees.ts';
import { Life } from '../src/game/life.ts';

const DT = 1 / 30, still = { x: 0, z: 0, run: false, creep: false, leap: false };
const life = (stage: number) => { const l = new Life({ stage }, HYLONOMUS_STAGES), F = new HollowTrees(l); F.begin(); return { l, F }; };

test('a narrow doorway lets every size of Hylonomus in, and no Dendrerpeton', () => {
  for (const d of DENS.filter((o) => !o.taken)) for (const L of [7, 12, 17.5, 22]) { const p = porch(d, 20), w = L * 0.062; for (let i = 0; i < 200; i++) { p.x -= Math.sin(d.way) * 0.5; p.z -= Math.cos(d.way) * 0.5; keepOut(p, w, true); } assert.ok(Math.hypot(p.x - d.x, p.z - d.z) < d.inner, `den at ${d.x} for ${L} cm`); }
  for (const d of DENS.filter((o) => !o.taken)) { const p = porch(d, 30); for (let i = 0; i < 200; i++) { p.x -= Math.sin(d.way) * 0.5; p.z -= Math.cos(d.way) * 0.5; keepOut(p, 3.5 * 1.3, false); } assert.ok(Math.hypot(p.x - d.x, p.z - d.z) > d.r, 'the hunter stays outside'); }
});
test('one can creep under every fallen trunk, and it is dry there', () => { for (const l of LOGS) { const h = holeOf(l), p = { ...h }; assert.ok(!keepOut(p, 1.4, true)); assert.ok(height(h.x, h.z) > 1, `${l.x}`); assert.ok(height(l.x, l.z) < 20); } });
test('nobody starts inside a trunk, and every den can be reached', () => { for (const d of DENS) { const p = porch(d); assert.ok(height(p.x, p.z) > 1 && Math.hypot(p.x, p.z) < WOOD); assert.ok(TREES.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > t.r + 4)); } });
test('a millipede bitten in the side sprays, and one bitten twice at the head is eaten', () => {
  const { l, F } = life(1), m = F.millipedes[0], at = (q: { x: number; z: number }) => { const a = Math.atan2(q.x, q.z); void a; F.me.yaw = m.yaw + Math.PI / 2; F.me.x = q.x - Math.sin(F.me.yaw) * F.L * 0.9; F.me.z = q.z - Math.cos(F.me.yaw) * F.L * 0.9; };
  F.millipedes = [m]; F.insects = []; F.hunters = []; at(F.body(m)[10]); F.news.length = 0; F.update(DT, { ...still, leap: true }, true); for (let i = 0; i < 12; i++) F.update(DT, still, true); assert.ok(F.news.includes('sprayed') || F.news.includes('held'), F.news.join());
  let n = 0; for (let i = 0; i < 4000 && l.eaten < 1; i++) { const q = F.me; if (m.coil <= 0 && q.rest <= 0 && q.leap <= 0 && q.breath > 0.3 && i % 25 === 0) { q.yaw = m.yaw + Math.PI; q.x = m.x + Math.sin(m.yaw) * F.L * 0.95; q.z = m.z + Math.cos(m.yaw) * F.L * 0.95; F.update(DT, { ...still, leap: true }, true); n++; } else F.update(DT, still, true); } assert.equal(l.eaten, 1, `${n} tries`);
});
test('holding keys without steering never grows anybody up', () => { for (const stage of [0, 1, 2]) for (const leap of [false, true]) { const { l, F } = life(stage); for (let i = 0; i < 120 / DT; i++) { F.update(DT, { x: 0, z: 1, run: leap, creep: !leap, leap: i % 12 === 0 }, true); if (!l.alive) F.begin(); } assert.equal(l.stage, stage, `stage ${stage}, ate ${l.food}`); } });
test('a hunter that is after the player gives up at a narrow doorway', () => { const { l, F } = life(1); l.grace = 0; const h = F.hunters.find((o) => o.kind === 'dendrerpeton' && !o.home)!, d = DENS[0]; F.hunters = [h]; Object.assign(F.me, { x: d.x, z: d.z }); const p = porch(d, 60); Object.assign(h, { x: p.x, z: p.z, mood: 'stalk', prey: 'me', off: 0, timer: 11 }); for (let i = 0; i < 5 / DT; i++) F.update(DT, still, true); assert.notEqual(h.prey, 'me'); assert.ok(l.alive && l.wound === 0); });
