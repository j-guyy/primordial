import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { height } from '../src/game/coal-forest.ts';
import { Life } from '../src/game/life.ts';
import { ARTHROPLEURA_STAGES, BITES, Plougher, SLABS } from '../src/game/plougher.ts';
import { Flood, JAMS } from '../src/game/river-flood.ts';
import { Path } from '../src/game/long-body.ts';
import { Way } from '../src/game/ways.ts';

const DT = 1 / 30, still = () => ({ x: 0, z: 0, run: false, creep: false, leap: false, clamp: false }), to = (o: { x: number; z: number }, m: { x: number; z: number }, g: { x: number; z: number }, side = 0) => { const a = Math.atan2(g.x - m.x, g.z - m.z) + side; o.x = Math.sin(a); o.z = Math.cos(a); };
const start = (stage: number, seed: number) => { Math.random = rng(seed); const life = new Life({ stage }, ARTHROPLEURA_STAGES), R = new Plougher(life); (R as any).r = rng(seed + 1); R.begin(); return { life, R }; };
/** Plays by what the arrow says, clamps down and turns away when somebody bites. */
function grow(seed: number): { life: Life; T: number; n: Record<string, number> } {
  const { life, R } = start(0, seed), m = R.me, way = new Way(-14), n: Record<string, number> = {}, s = { x: 0, z: 0, t: 0, side: 0 }; let T = 0;
  while (T < 420 && !life.adult) {
    T += DT; if (!life.alive) { R.begin(); continue; } const o = still(), f = R.foe; let goal: { x: number; z: number } | null = null;
    if (f && !life.stage) { goal = R.safe ? null : R.refuge; o.run = true; } else if (f) { o.clamp = true; const q = R.middle; if (Math.hypot(f.x - q.x, f.z - q.z) < f.length * 0.9 + R.L) { o.x = q.x - f.x; o.z = q.z - f.z; } }
    else if (life.ready) { const d = R.den; if (d && Math.hypot(d.x - m.x, d.z - m.z) < d.inner * 0.6) o.creep = true; else goal = R.bed; }
    else { const g = R.food(); if (g) { goal = g; if (g.label === 'Run into it') o.run = !!R.facing && m.breath > 0.05; else if (g.label !== 'Rotten trunk' && Math.hypot(g.x - m.x, g.z - m.z) < R.L * 0.5 + 12) o.creep = true; } }
    if (goal) { if ((s.t += DT) > 1.5) { s.side = Math.hypot(s.x - m.x, s.z - m.z) < R.L * 0.3 && !o.creep && R.chewing <= 0 ? 1.3 : 0; Object.assign(s, { x: m.x, z: m.z, t: 0 }); } to(o, m, Math.hypot(goal.x - m.x, goal.z - m.z) > 60 ? way.next(m, goal) : goal, s.side); }
    R.update(DT, o, true); for (const x of R.news.splice(0)) n[x] = (n[x] ?? 0) + 1;
  } return { life, T, n };
}
test('following the arrow leads through a whole life, and never gets stuck in a doorway', () => { for (let seed = 1; seed < 9; seed++) { const { life, T, n } = grow(seed * 31); assert.ok(life.adult, `seed ${seed} stuck at ${life.stage}`); assert.ok(T > 90 && T < 300, `${T}`); assert.ok(n.ram >= 2 && n.open >= 1 && n.blunted >= 3, JSON.stringify(n)); } });
test('holding keys without steering feeds nobody', () => { for (const stage of [0, 1, 2]) { const { life, R } = start(stage, 5), o = { ...still(), z: 1, creep: true }; for (let t = 0; t < 150; t += DT) { if (!life.alive) R.begin(); R.update(DT, o, true); } assert.ok(life.eaten <= 1, `${stage}: ${life.eaten}`); } });
test('plates stop a bite, a bare head does not', () => {
  for (const away of [true, false]) { const { life, R } = start(1, 9), h = R.hunters.find((q) => q.kind === 'dendrerpeton' && !q.home)!; let blunt = 0, hurt = 0; R.foe = h; Object.assign(h, { x: R.middle.x + 30, z: R.middle.z, mood: 'stalk', prey: 'me', timer: 0.5 }); for (let t = 0; t < 25 && R.foe && life.alive; t += DT) { const q = R.middle, o = { ...still(), clamp: true }, k = away ? -1 : 1; o.x = (h.x - q.x) * k; o.z = (h.z - q.z) * k; R.update(DT, o, true); for (const n of R.news.splice(0)) { if (n === 'blunted') blunt++; if (n.startsWith('hurt') || n.startsWith('dead')) hurt++; } } if (away) assert.ok(blunt >= 3 && !hurt, `${blunt} ${hurt}`); else assert.ok(hurt > 0, `${blunt} ${hurt}`); }
});
test('each size has a place to eat and a place to hide', () => { assert.equal(BITES.length >= 3, true); assert.ok(SLABS.length > 5); const { R } = start(0, 2); assert.ok(R.heaps.some((h) => h.size === 0) && R.heaps.some((h) => h.size === 1) && R.soft.length >= 6); });
const flood = (seed: number, clamps: boolean, blind: number | null = null) => {
  const { life, R } = start(3, seed), F = new Flood(), m = R.me; (F as any).r = rng(seed); F.begin(R); let T = 0, deaths = 0, swept = 0;
  while (T < 300 && F.phase !== 'over') { T += DT; if (!life.alive) { deaths++; R.begin(); F.begin(R); } const o = still(), g = F.goal(R); if (blind !== null) { o.x = blind; o.z = 1; o.run = true; } else { if (clamps && F.timer < 0.25) o.clamp = true; if (g) { to(o, m, g); o.run = (g.label === 'Ram it here' || F.level - height(m.x, m.z) < 3) && m.breath > 0.05; } } R.update(DT, o, true); F.update(DT, R, life); R.news.length = 0; for (const n of F.news.splice(0)) if (n === 'swept') swept++; } return { F, T, deaths, swept };
};
test('the flood: clamping down and ramming gets through in about a minute, with the small ones behind', () => { for (const seed of [3, 4, 5]) { const { F, T, deaths } = flood(seed, true); assert.equal(F.phase, 'over'); assert.equal(F.row, JAMS.length); assert.ok(T < 120 && deaths <= 1, `${T} ${deaths}`); assert.ok(F.saved > 0); } });
test('the flood: whoever never clamps is carried back, but still gets there', () => { const a = flood(3, false); assert.ok(a.swept > 2); assert.equal(a.F.phase, 'over'); assert.ok(a.T > flood(3, true).T); });
test('the flood: running straight on, whichever way, does not finish it', () => { for (const way of [-0.8, -0.3, 0, 0.3]) assert.equal(flood(6, true, way).F.phase, 'run', String(way)); });
test('a long body goes where its head went', () => { const p = new Path(); p.lay(0, 0, 0, 100); for (let i = 1; i <= 100; i++) p.move(i, 0, 100); const q = p.at(50); assert.ok(Math.abs(q.x - 50) < 4 && Math.abs(q.z) < 4, JSON.stringify(q)); p.shift(5, 5); assert.ok(Math.abs(p.at(50).z - 5) < 4); });
