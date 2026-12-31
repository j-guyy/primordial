import test from 'node:test';
import assert from 'node:assert/strict';
import { QUJING } from '../src/data/qujing.ts';
import { rng } from '../src/core/noise.ts';
import { BAY, bed, cover, ENTELOGNATHUS_STAGES, fits, GAP, GUIYU, homeFor, layOut, MEGAMASTAX, Nests, Prowler, Rival, type Bay, type Event } from '../src/game/bay.ts';
import { qujingFlock } from '../src/creature/qujing.ts';

const bay = layOut(), flat = () => 0, DT = 1 / 30;
test('thickets keep apart, stay inside the bay, and there is a place for every size close to where a life begins', () => {
  for (const [i, t] of bay.thickets.entries()) { assert.ok(Math.hypot(t.x, t.z) + t.r < BAY); for (const o of bay.thickets.slice(i + 1)) assert.ok(Math.hypot(t.x - o.x, t.z - o.z) > t.r + o.r, `${i}`); }
  for (const w of ['tight', 'middling', 'wide'] as const) { assert.ok(bay.thickets.filter((t) => t.ways === w).length > 6, w); assert.ok(bay.thickets.some((t) => t.ways === w && Math.hypot(t.x, t.z) < 450), w); }
  assert.ok(bay.colonies.every((c) => Math.hypot(c.x, c.z) > 10), 'a coral stands where the first life begins'); assert.deepEqual(layOut().colonies.length, bay.colonies.length);
});
test('corals never close a gap: neighbours in a thicket stand as far apart as its name says', () => {
  bay.thickets.forEach((t, id) => { const own = bay.colonies.filter((c) => c.thicket === id); for (const a of own) for (const b of own) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r >= GAP[t.ways] * 0.98 - 1e-6, `${id}`); });
});
test('each size of the fish has its own kind of corals, and the big ones fit nowhere', () => {
  const [small, half, full] = ENTELOGNATHUS_STAGES.map((s) => s.length); assert.equal(homeFor(small), 'tight'); assert.equal(homeFor(half), 'middling'); assert.equal(homeFor(full), 'wide'); assert.ok(!fits(half, 'tight') && !fits(full, 'middling')); for (const b of [MEGAMASTAX, GUIYU]) for (const w of ['tight', 'middling'] as const) assert.ok(b.length * 0.2 > GAP[w]);
});
test('cover counts only between the corals, not above them', () => {
  const t = bay.thickets[0]; assert.ok(cover(bay, { x: t.x, y: 3, z: t.z }, 0) > 30); assert.equal(cover(bay, { x: t.x, y: t.top + 1, z: t.z }, 0), 0); assert.equal(cover(bay, { x: t.x + t.r + 1, y: 3, z: t.z }, 0), 0); assert.ok(Number.isFinite(bed(0, 0)));
});
const chase = (where: (t: number) => { x: number; z: number }, world: Bay, seconds: number, seed = 3): Event[] => { const h = new Prowler(MEGAMASTAX, rng(seed)), out: Event[] = []; h.place(0, 0, 0); h.yaw = 0; for (let t = 0; t < seconds; t += DT) { const p = { ...where(t), y: 8 }, e = h.update(DT, { ...p, length: 12, cover: cover(world, p, 0) }, world, flat); if (e) out.push(e); if (e === 'quit' || e === 'bite') break; } return out; };
test('a big fish catches whoever stays in the open, and misses whoever swims aside', () => {
  assert.equal(chase(() => ({ x: 0, z: 200 }), { thickets: [], colonies: [] }, 20).at(-1), 'bite'); assert.ok(chase((t) => ({ x: 70 * Math.sin(t * 1.6), z: 200 + 70 * Math.cos(t * 1.6) }), { thickets: [], colonies: [] }, 12).includes('miss'));
});
test('it gives up on whoever stays deep in the corals, and only pokes at them', () => {
  const world: Bay = { thickets: [{ x: 0, z: 220, r: 60, top: 25, ways: 'middling' }], colonies: [] }, deep = chase(() => ({ x: 0, z: 220 }), world, 40), rim = chase(() => ({ x: 0, z: 168 }), world, 40); assert.equal(deep.at(-1), 'quit'); assert.ok(deep.includes('poke') && !deep.includes('bite')); assert.equal(rim.at(-1), 'bite');
});
test('a rival can only be rammed after its lunge', () => {
  const r = new Rival(rng(5)); r.begin(0, 5, 60, 18, 1); let early = 0, won = false, struck = 0; const me = { x: 0, y: 5, z: 0, length: 20, ramming: false };
  for (let t = 0; t < 60 && !won; t += DT) { const side = r.mood === 'rear' || r.mood === 'lunge'; if (side) me.x += 60 * DT; else if (r.mood === 'spent' || (r.mood === 'circle' && !early)) { me.x += (r.x - me.x) * 0.1; me.z += (r.z - me.z) * 0.1; } me.ramming = r.mood === 'spent' || (r.mood === 'circle' && early === 0); const n = r.update(DT, me, { x: 0, z: 0 }); if (n === 'blocked') early++; if (n === 'struck') struck++; if (n === 'beaten') won = true; }
  assert.equal(early, 1); assert.ok(won); assert.ok(struck <= 1);
});
test('every animal of the bay is drawn whole and says how sure we are', () => {
  for (const c of QUJING) { if (c.id !== 'kuanticoral' && c.id !== 'kuanticrinoid') { const g = qujingFlock(c.id, 1, 1).mesh.geometry, p = g.attributes.position.array, n = g.attributes.normal; assert.ok([...p].every(Number.isFinite), c.id); let bad = 0; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.equal(bad, 0, c.id); } for (const x of [...c.lived, ...c.known]) assert.ok(x.evidence, x.text); }
});

test('digging out a mound feeds nobody by itself: the animals bolt, and only steering after them catches any', () => {
  let away = 0, chased = 0, all = 0; for (let seed = 1; seed < 9; seed++) for (const chase of [false, true]) {
    const N = new Nests(bay, 9, rng(seed)); N.gather({ x: 0, z: 0 }, 260); const n = N.list.find((o) => o.many === 5)!; assert.ok(n, `no rich mound for ${seed}`); const me = { x: n.x, y: 3, z: n.z }; let opened = false; for (let i = 0; i < 90 && !opened; i++) opened = !!N.dig(DT, me, 0, 0); assert.ok(opened); assert.equal(N.loose.length, 5);
    for (let t = 0; t < 6; t += DT) { const b = N.loose.slice().sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0]; if (chase && b) { const d = Math.hypot(b.x - me.x, b.z - me.z) || 1, step = Math.min(d, 80 * DT); me.x += ((b.x - me.x) / d) * step; me.z += ((b.z - me.z) / d) * step; } else if (!chase) me.z += 30 * DT; me.y = b ? b.y : 3; if (N.snap(me, 4)) { if (chase) chased++; else away++; } N.update(DT, me, 260, flat); }
    if (chase) all += 5;
  }
  assert.ok(chased > all * 0.6, `${chased} of ${all} when chased`); assert.ok(away < chased * 0.4, `${away} without steering`);
});
test('mounds near the corals are poor, and the rich ones lie out in the open', () => {
  const N = new Nests(bay, 27, rng(4)); N.gather({ x: 0, z: 0 }, 420); const set = N.list.filter((n) => n.many), far = (many: number) => { const l = set.filter((n) => n.many === many); assert.ok(l.length > 1, `${many}`); return l.reduce((s, n) => s + Nests.far(bay, n), 0) / l.length; }; assert.ok(far(5) > far(2) * 1.5);
});
test('a rival that feints rears twice before it lunges, and one that lunges twice comes straight back', () => {
  const play = (habit: 'plain' | 'feint' | 'double') => { const r = new Rival(rng(3)), den = { x: 0, z: 0 }, me = { x: 0, y: 10, z: 0, length: 20, ramming: false }, news: string[] = []; r.begin(90, 10, 0, 18, 1, habit); for (let t = 0; t < 30 && !news.includes('dodged'); t += DT) { if (r.mood === 'lunge') me.x += 70 * DT; const n = r.update(DT, me, den); if (n) news.push(n); } return news.filter((n) => n !== 'blocked'); };
  assert.ok(!play('plain').some((n) => n === 'feint' || n === 'again')); assert.ok(play('feint').includes('feint')); assert.ok(play('double').includes('again') || play('double').includes('struck'));
});
test('a rival that keeps missing a player close by wears itself out, and one that nobody faces does not', () => {
  const tries = (gap: number) => { const r = new Rival(rng(7)), den = { x: 0, z: 0 }, me = { x: 0, y: 10, z: 0, length: 20, ramming: false }; let tired = 0; r.begin(70, 10, 0, 18, 2); for (let t = 0; t < 120 && r.mood !== 'flee' && r.here; t += DT) { if (r.mood === 'lunge') { const a = r.yaw + Math.PI / 2; me.x += Math.sin(a) * gap * DT; me.z += Math.cos(a) * gap * DT; } else { me.x *= 0.98; me.z *= 0.98; } if (r.update(DT, me, den) === 'tires') tired++; } return [tired, r.mood]; };
  assert.deepEqual(tries(75), [2, 'flee']); assert.equal(tries(400)[0], 0);
});
