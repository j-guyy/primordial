import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearing, basin, bed, beside, CHARGES, crack, cracked, Day, drifts, EURYPTERUS_STAGES, GIANT, Herd, inland, LAGOON, layOut, Lodgers, LURKER, POOLS, Raider, screened, Siege, Strandings, TOP, Vigil, type Husk, type Prey } from '../src/game/lagoon.ts';
import { rng } from '../src/core/noise.ts';

const DT = 1 / 60, L = layOut(), far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
test('the lagoon has a shelf, a deep middle and a shore that rises out of the water', () => {
  assert.ok(Math.abs(bed(0, 120)) < 14, 'the shelf is nearly flat'); assert.ok(bed(0, -380) < -95, 'the middle is deep'); assert.equal(basin(0, 120), 0);
  for (let x = -500; x <= 500; x += 100) { let wet = 0; for (let z = 200; z < LAGOON + 60; z += 5) if (bed(x, z) < TOP) wet = z; assert.ok(wet > 500 && wet < LAGOON, `at x ${x} the water ends at ${wet}`); }
  for (const p of POOLS) { assert.ok(inland(p.x, p.z) < -300 && basin(p.x, p.z) < 0.05, 'a hollow lies on the shelf'); assert.ok(bed(p.x, p.z) < bed(p.x + p.r * 1.2, p.z) - 6); assert.ok(beside(L, p)[0] > p.r * 0.6, `mounds keep out of the hollow at ${p.x} ${p.z}`); }
});
test('only the smallest fits into the cracks between the mounds', () => {
  const c = crack(L, { x: 0, z: 110 })!; assert.ok(c && far(c, { x: 0, z: 110 }) < 160); assert.ok(cracked(L, c, EURYPTERUS_STAGES[0].length)); assert.ok(!cracked(L, c, EURYPTERUS_STAGES[1].length));
  for (const m of L.mounds) for (const o of L.mounds) if (m !== o) assert.ok(far(m, o) > m.r + o.r + 2, 'mounds do not grow into each other');
  const m = L.mounds[0]; assert.ok(screened(L, { x: m.x - m.r - 9, z: m.z }, { x: m.x + m.r + 200, z: m.z }, 3)); assert.ok(!screened(L, { x: 0, z: 110 }, { x: 5, z: 112 }, 3));
});
test('a day follows the meals, and never waits for ever for somebody who dawdles', () => {
  const d = new Day(); for (let t = 0; t < 120; t += DT) d.update(DT, Day.by(0, t)); assert.ok(d.hour > 14, 'noon comes by itself'); d.set(7); assert.equal(d.salt, 0); let salt = 0; for (let t = 0; t < 30; t += DT) { d.update(DT, 15); salt = Math.max(salt, d.salt); } assert.equal(salt, 1); assert.ok(d.salt > 0.8 && d.level < TOP - 20);
  let t = 0; while (d.hour < 19.4) { d.update(DT, 19.5); t += DT; assert.ok(t < 14); } assert.ok(d.salt < 0.01 && d.night > 0.3); while (d.hour > 7) d.update(DT, 30); assert.ok(d.hour < 7, 'and a new morning');
});
test('small things bolt from a skin that is pushed, and can be caught', () => {
  const husks = drifts(L, 48), l = new Lodgers(husks, rng(3)); assert.equal(husks.length, 48); assert.ok(husks.filter((h) => h.lodger).length > 20); assert.ok(husks.filter((h) => Math.hypot(h.x, h.z - 110) < 200).length > 12, 'enough of them near the start');
  const h = husks.find((o) => o.lodger)!, me = { x: h.x + 9, z: h.z }, r = l.nudge(h, me, 20)!; assert.ok(r); assert.equal(l.nudge(h, me, 20), null); let caught = false; for (let t = 0; t < 4 && !caught; t += DT) { l.update(DT, me); const d = far(r, me); me.x += ((r.x - me.x) / d) * 60 * DT; me.z += ((r.z - me.z) / d) * 60 * DT; caught = !!l.snap(me, 3); } assert.ok(caught); assert.equal(l.loose.length, 0);
});
test('hollows hold somebody to catch, and fill again', () => { const s = new Strandings(rng(4)); s.fill(); assert.ok(s.list.length >= 10); const a = s.list[0]; s.take(a); assert.notEqual(s.near(a, 1), a); for (let t = 0; t < 16; t += DT) s.update(DT, { x: 500, z: 500 }); assert.ok(a.gone <= 0); });

const chase = (how: typeof GIANT, start: number, act: (r: Raider, p: Prey, t: number) => void, seconds = 40) => { const r = new Raider(how), p: Prey = { x: 0, z: 0, length: 4, plain: true, stir: 1 }, news: string[] = []; r.place(0, start, Math.PI); for (let t = 0; t < seconds; t += DT) { act(r, p, t); const e = r.update(DT, p); if (e) news.push(e); if (e === 'bite' || e === 'lost') break; } return news; };
test('whoever stands still is caught, whoever steps aside is not, and whoever hides is given up', () => {
  for (const [how, away, pace] of [[LURKER, 90, 20], [GIANT, 220, 34]] as const) {
    assert.ok(chase(how, away, () => {}).includes('bite'), how.id); const dodge = chase(how, away, (r, p) => { if (r.mood === 'rear' || r.mood === 'lunge') { p.x += Math.cos(r.yaw) * pace * DT; p.z -= Math.sin(r.yaw) * pace * DT; } }); assert.ok(!dodge.includes('bite') && dodge.includes('miss') && dodge.includes('quit'), `${how.id}: ${dodge}`);
    const hide = chase(how, away, (r, p) => { p.plain = r.mood !== 'stalk' || r.t < 0.5; if (r.mood === 'search') p.plain = false; }); assert.ok(!hide.includes('bite') && hide.includes('lost'), `${how.id}: ${hide}`);
    const run = chase(how, away, (_, p) => { p.z -= pace * DT; }); assert.ok(run.includes('bite'), `${how.id}: running straight away does not help, ${run}`);
  }
});

const crowd = (guests = 0) => { const h = new Herd(L, 26, guests, rng(9)); h.gather(0, 110); return h; }, me = { x: 500, z: 500, length: 4 };
test('the crowd rakes by day, goes deep at noon, and comes together at dusk to shed', () => {
  const h = crowd(); let crumbs = 0, shed = 0; const run = (mode: Parameters<Herd['update']>[1], s: number) => { for (let t = 0; t < s; t += DT) { h.update(DT, mode, me); for (const n of h.news.splice(0)) { if (n.what === 'crumbs') crumbs++; if (n.what === 'shed') shed++; } } };
  run('day', 30); assert.ok(crumbs > 120, `${crumbs} crumbs`); for (const f of h.list) assert.ok(beside(L, f)[0] > 1, 'nobody walks into a mound'); run('salt', 22); const deep = h.list.filter((f) => basin(f.x, f.z) > 0.6).length; assert.ok(deep > 20, `${deep} in the deep`);
  run('dusk', 14); assert.ok(h.list.filter((f) => basin(f.x, f.z) < 0.1).length > 22); const early = h.soft; run('dusk', 14); assert.ok(shed === 26 && h.soft > 18 && early < 12, `${early} early, ${shed} shed, ${h.soft} soft`); run('night', 5); run('day', 1); assert.equal(h.soft, 0);
});
test('at night the giant looks under skins, comes to the player last, and takes somebody else', () => {
  const h = crowd(), husks = drifts(L, 48), r = new Raider(GIANT), v = new Vigil(); for (let t = 0; t < 26; t += DT) h.update(DT, 'dusk', me); const under = husks.filter((o) => far(o, h.at) < 150)[0], p = { x: under.x, z: under.z }; r.place(p.x, p.z - 260, 0); v.begin(4, 2); const seen: (Husk | null)[] = [], news: string[] = []; let t = 0;
  for (; t < 45 && v.phase !== 'away'; t += DT) { const e = v.update(DT, r, husks, p, under, h); if (e) news.push(e); if (r.update(DT, null) === 'lifted') seen.push(v.next); } assert.deepEqual(news, ['comes', 'takes']); assert.equal(seen.length, 2); assert.notEqual(seen[0], under); assert.equal(seen[1], under, 'so staying put does not work'); assert.ok(t < 34, `gone after ${t.toFixed(0)} s`);
});
test('in the gathering the middle is safe and the rim is not', () => {
  const h = crowd(12); h.invite(); for (let t = 0; t < 14; t += DT) h.update(DT, 'mass', me); const c = h.middle, spread = h.list.map((f) => far(f, c)).sort((a, b) => a - b); assert.ok(spread[30] < 80 && spread[20] > 25, `half within ${spread[20].toFixed(0)}, most within ${spread[30].toFixed(0)}`); assert.ok(h.depth(c) > 8 && h.depth({ x: c.x + 95, z: c.z }) === 0);
  const r = new Raider(GIANT), s = new Siege(); r.place(c.x, c.z - 250, 0); s.begin(); const news: string[] = []; let bites = 0, t = 0; for (; t < 90 && s.phase !== 'won'; t += DT) { const e = s.update(DT, r, h, true); if (e) news.push(e); if (e === 'charges') h.panic = 1; const v = s.phase === 'charge' ? h.loner(r) : null; if (r.update(DT, v ? { x: v.x, z: v.z, length: v.length, plain: true, stir: 1 } : null) === 'bite') bites++; h.update(DT, 'mass', me); }
  assert.equal(news.filter((n) => n === 'charges').length, CHARGES); assert.ok(news.includes('won') && t > 30 && t < 65, `${t.toFixed(0)} s, ${bites} caught, ${news}`);
});

test('a life never starts inside a mound, wherever the crowd is', () => { const L = layOut(); for (const at of Herd.PLACES) for (const s of EURYPTERUS_STAGES) { const p = clearing(L, at, -34 - s.length * 2, 62); assert.ok(beside(L, p)[0] > 15, `${at.x} ${at.z}`); assert.ok(bed(p.x, p.z) < TOP - 20); } });
