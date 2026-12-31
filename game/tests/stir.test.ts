import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { among, bed, FLASH, Hanger, HUNTER_LENGTH, layOut, PAULINE_STAGES, Puffs, REEF, START, Stir, type Game, type Told } from '../src/game/stir.ts';

const DT = 1 / 60, FLAT = () => 0, NOBODY = () => null;
/** Somebody `length` long meets a hunter 60 mm away. `swim` says how fast it goes at each moment, and `puff` whether it throws a flash. */
function meet(stage: number, seed: number, swim: (t: number, h: Hanger) => number, puff: (h: Hanger) => boolean = () => false, safe = false): { told: Told[]; at: Record<string, number>; h: Hanger } {
  const stir = new Stir(), h = new Hanger(rng(seed)), L = PAULINE_STAGES[stage].length, me: Game = { x: 0, y: 10, z: 0, length: L, safe, open: true }, told: Told[] = [], at: Record<string, number> = {}; h.length = HUNTER_LENGTH[stage]; h.place(Math.sin(seed) * 60, 16, Math.cos(seed) * 60); h.timer = 0; h.wakes = 1; let thrown = false, dark = 0;
  for (let t = 0; t < 30; t += DT) { let v = swim(t, h); if (!thrown && puff(h)) { thrown = true; dark = 0.85; for (const l of stir.list) if (l.who === 'player') l.power = 0; stir.add(me.x, me.y, me.z, 3.2, 15 + L * 1.6, FLASH, 0, 3.6); } const lit = dark <= 0 ? v / 30 : 0; if (dark > 0) { dark -= DT; v = 45 * Math.sqrt(L / 10.2) * 1.35; } me.x += v * DT; if (lit > 0.12) stir.add(me.x, me.y, me.z, Math.min(1, lit) * 0.82, 8 + L * 1.1, 'player'); stir.update(DT); const n = h.update(DT, stir, me, FLAT, NOBODY); if (n) { told.push(n); at[n] ??= t; } }
  return { told, at, h };
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8], share = (f: (s: number) => boolean) => SEEDS.filter(f).length / SEEDS.length;

test('a light trail stays behind and fades within a few seconds', () => { const s = new Stir(); for (let i = 0; i < 120; i++) { s.add(i * 0.8, 0, 0, 0.8, 10, 'a'); s.update(DT); } assert.ok(s.list.filter((l) => l.shown > 0.05).length >= 2, 'more than one light behind it'); assert.ok(s.at(93, 0, 0) > 0.4); for (let i = 0; i < 360; i++) s.update(DT); assert.equal(s.list.filter((l) => l.shown > 0.05).length, 0); });
test('whoever keeps still is never noticed', () => { for (const s of SEEDS) assert.deepEqual(meet(0, s, () => 0).told, []); });
test('there is time between the warning and the bite', () => { for (const stage of [0, 1, 2]) for (const s of SEEDS) { const m = meet(stage, s, () => 22); if (m.at.bite !== undefined) assert.ok(m.at.bite - m.at.seen > 1.8, `${stage} ${s}: ${m.at.bite - m.at.seen}`); } });
test('swimming on as if nothing were there gets most players bitten', () => { for (const stage of [0, 1, 2]) { const k = share((s) => meet(stage, s, () => 22).told.includes('bite')); assert.ok(k >= 0.6, `${stage}: ${k}`); } });
test('going dark as soon as it wakes shakes it off nearly always', () => { for (const stage of [0, 1, 2]) { const k = share((s) => { const m = meet(stage, s, (_, h) => (h.mine && h.mood !== 'hang' ? 0 : 22)); return m.told.includes('bite'); }); assert.ok(k <= 0.25, `${stage}: ${k}`); } });
test('a flash draws it away at every size', () => { for (const stage of [0, 1, 2]) { let gone = 0; const k = share((s) => { let threw = false; const m = meet(stage, s, () => (threw ? 0 : 22), (h) => (h.mine && h.mood === 'aim' ? (threw = true) : false)); if (m.told.includes('fooled')) gone++; return m.told.includes('bite'); }); assert.ok(k <= 0.15, `${stage}: bitten ${k}`); assert.ok(gone >= 6, `${stage}: fooled ${gone}`); } });
test('nothing with long legs reaches into the sponges', () => { for (const s of SEEDS) assert.ok(!meet(0, s, () => 22, () => false, true).told.includes('bite')); });
test('flashes run out, and four meals make one', () => { const p = new Puffs(); assert.ok(p.spend() && p.spend()); assert.ok(!p.spend()); for (let i = 0; i < 3; i++) assert.ok(!p.fed()); assert.ok(p.fed()); assert.equal(p.count, 1); for (let i = 0; i < 99; i++) p.fed(); assert.equal(p.count, Puffs.most); });
test('the reef leaves room to start, keeps corals apart and has sponges near the start', () => {
  const r = layOut(); for (const c of r.colonies) { assert.ok(Math.hypot(c.x - START.x, c.z - START.z) > c.r + 20); assert.ok(Math.hypot(c.x, c.z) < REEF); for (const o of r.colonies) if (o !== c) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) > c.r + o.r + 5); }
  assert.ok(r.patches.some((p) => Math.hypot(p.x - START.x, p.z - START.z) < 45)); const p = r.patches[0]; assert.ok(among(r, { x: p.x, y: bed(p.x, p.z) + 3, z: p.z }, bed(p.x, p.z)) > 5); assert.equal(among(r, { x: p.x, y: bed(p.x, p.z) + 40, z: p.z }, bed(p.x, p.z)), 0);
});
