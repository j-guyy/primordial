import assert from 'node:assert/strict';
import test from 'node:test';
import { Arms, bed, crawl, exposure, FEWEST, flowAt, gap, Ground, Lamps, layOut, leanAt, PERIOD, Pry, PUSH, REEFS, REST, rise, ROUND, Snails, spans, START, Swell } from '../src/game/dudley.ts';
import { crest, Dusk, FOOT, TOP_REEF } from '../src/game/dudley-dusk.ts';

const L = layOut(), G = new Ground(L.colonies), DT = 1 / 30;
test('the swell pushes, rests, draws back and rests, and what it carries follows', () => {
  assert.ok(flowAt(PUSH / 2) > 0.99 && flowAt(PUSH + REST / 2) === 0 && flowAt(PUSH * 1.5 + REST) < -0.99); assert.ok(leanAt(0) < -0.99 && leanAt(PUSH + 0.5) > 0.99 && Math.abs(leanAt(PERIOD - 1e-6) - leanAt(0)) < 1e-3);
  for (let t = 0; t < PERIOD; t += 0.05) assert.ok(Math.abs(leanAt(t + 0.05) - leanAt(t)) < 0.09); const s = new Swell(); let pushes = 0; for (let t = 0; t < PERIOD * 5; t += DT) if (s.update(DT)) pushes++; assert.equal(pushes, 10);
});
test('reefs rise over the sand, and give shelter from the swell', () => {
  for (const o of REEFS) assert.ok(bed(o.x, o.z) > o.h * 0.7, `${o.x}`); assert.equal(rise(START.x, START.z), 0); let least = 1; for (let z = -260; z < 60; z += 8) for (let x = -160; x < 160; x += 8) if (rise(x, z) === 0) least = Math.min(least, exposure(x, z, 1)); assert.ok(least < 0.5, `${least}`);
  let steep = 0; for (let x = -200; x < 200; x += 1) { const d = Math.abs(bed(x + 1, -92) - bed(x, -92)); steep = Math.max(steep, d); } assert.ok(steep < 5, `${steep}`);
});
test('there is enough of everything, and nothing stands in anything else', () => {
  assert.ok(L.colonies.length > 420, `${L.colonies.length}`); assert.ok(L.shells.length >= 24); assert.ok(L.lilies.length > 550, `${L.lilies.length}`);
  for (const [i, c] of L.colonies.entries()) for (const o of L.colonies.slice(i + 1)) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) > c.r + o.r);
});
test('the swell brings crowns in a grove together and apart, so that every snail can be reached from another', () => {
  const s = new Swell(), need = spans(7); let reached = 0, lasting = 0, pairs = 0;
  L.groves.forEach((_, g) => { const all = L.lilies.filter((l) => l.grove === g), linked = new Set([0]); let grew = true; const near = (a: number, b: number) => { let hit = 0, n = 0; for (let t = 0; t < PERIOD; t += 0.1) { s.t = t; n++; if (gap(all[a], all[b], s) < need) hit++; } return hit / n; };
    while (grew) { grew = false; for (const a of [...linked]) all.forEach((_, b) => { if (linked.has(b)) return; const k = near(a, b); if (k > 0.08) { linked.add(b); grew = true; pairs++; if (k > 0.9) lasting++; } }); } reached += linked.size / all.length; });
  assert.ok(reached / L.groves.length > 0.93, `${reached / L.groves.length}`); assert.ok(lasting / pairs < 0.35, `${lasting} of ${pairs} need no waiting`);
});
test('a snail is taken in the lull and not in the swell, and holding the key takes none', () => {
  const s = new Swell(), N = new Snails(1, () => true, () => 0.5), me = { x: 0, z: 0, length: 2.6, rush: 0 }, one = N.list[0]; N.put(one, me, 1, 1); for (let t = 0; t < REST * 0.6; t += DT) { s.update(DT); N.update(DT, s, me, 40); } assert.equal(N.grab(one, 2)?.got, true);
  N.put(one, me, 1, 1); s.t = 0.4; for (let t = 0; t < 0.6; t += DT) { s.update(DT); N.update(DT, s, me, 40); } assert.equal(N.grab(one, 2)?.got, false);
});
test('a shell opens to whoever pulls with the swell, and never to whoever only holds on', () => {
  const play = (hold: (s: Swell) => boolean, seconds = 40): number | null => { const s = new Swell(), b = new Lamps([{ x: 0, z: 0 }]), p = new Pry(b.list[0]); for (let t = 0; t < seconds; t += DT) { s.update(DT); const r = p.update(DT, hold(s), s.flow); if (r === 'open') return t; if (r === 'slips') return null; } return null; };
  const good = play((s) => !s.still); assert.ok(good && good > 4 && good < 11, `${good}`); assert.equal(play(() => true), null); assert.equal(play(() => false), null); let late = 0; const slow = play((s) => { late = s.still ? late + DT : 0; return late < 0.4; }); assert.ok(slow, 'letting go a little late still works');
});
test('a shell feels steps in the lull, and none in the swell', () => {
  const s = new Swell(), b = new Lamps([{ x: 0, z: 0 }]), me = { x: 3, z: 0, length: 4.8, speed: 8 }; s.t = PUSH + 0.2; assert.equal(b.update(DT, s, me), true); const c = new Lamps([{ x: 0, z: 0 }]); s.t = PUSH / 2; assert.equal(c.update(DT, s, me), false); s.t = PUSH + 0.2; assert.equal(c.update(DT, s, { ...me, speed: 0 }), false);
});
test('arms are lost on the side that is bitten, and grow again', () => {
  const a = new Arms(); a.reset(13); const [i] = a.lose(1, 0); assert.equal(i, 0); a.lose(3, Math.PI); assert.equal(a.whole, 9); assert.ok(!a.dead); a.lose(13 - FEWEST - 3, 1); assert.ok(a.dead); for (let t = 0; t < 400; t += 1) a.update(1); assert.equal(a.whole, 13); a.reset(9); a.grow(11); assert.equal(a.whole, 9);
});
test('stands stop a starfish without throwing it, round colonies are climbed', () => {
  const c = G.stands[0], p = { x: c.x + c.r * 0.5, z: c.z }; G.push(p, 2); assert.ok(Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - c.r * 0.86 - 2) < 0.01); assert.ok(G.nook(p.x, p.z, 4)); const d = L.colonies.find((o) => ROUND.has(o.form))!; assert.ok(G.height(d.x, d.z) > bed(d.x, d.z) + d.h * 0.5);
});

// ---------------------------------------------------------------- the last evening
/** Plays the evening by the rules alone. `plan` says what a player does each moment. */
function evening(plan: (D: Dusk, S: Swell, t: number) => { go: boolean; flat: boolean; rise: boolean; let: boolean }, most = 300): { D: Dusk; t: number; words: Record<string, number> } {
  const S = new Swell(), walk = new Ground(layOut().colonies), D = new Dusk(S, walk), me = { ...FOOT }, words: Record<string, number> = {}; let flat = 0, t = 0; for (; t < most && D.phase !== 'over'; t += 1 / 30) {
    S.update(1 / 30); const p = plan(D, S, t); flat += ((p.flat ? 1 : 0) - flat) * 0.26; D.update(1 / 30, me, flat, p.rise, p.let, exposure(me.x, me.z, S.flow)); const T = D.tumble, dx = D.top.x - me.x, dz = D.top.z - me.z, d = Math.hypot(dx, dz) || 1, v = D.phase === 'climb' && p.go && T.left <= 0 ? crawl(10.8) * 0.62 * (1 - flat) : 0; me.x += ((dx / d) * v + (T.left > 0 ? T.x / 1.3 : 0)) / 30; me.z += ((dz / d) * v + (T.left > 0 ? T.z / 1.3 : 0)) / 30; for (const n of D.news.splice(0)) words[n] = (words[n] ?? 0) + 1;
  } return { D, t, words };
}
test('the top of the reef is an open, high place', () => { const walk = new Ground(layOut().colonies), c = crest(walk); assert.ok(bed(c.x, c.z) > TOP_REEF.h * 0.75, `height ${bed(c.x, c.z)}`); assert.equal(walk.nook(c.x, c.z, 1), null); });
test('whoever lies flat for the great swells and lets go in time finishes the evening', () => { const r = evening((D, S) => ({ go: !D.looms, flat: D.looms, rise: D.phase === 'stand' && (S.calm > 0 || D.now), let: D.now && S.calm < 0.2 })); assert.equal(r.D.phase, 'over', JSON.stringify(r)); assert.ok(r.t > 25 && r.t < 110, `${r.t} s`); assert.ok(!r.words.swept); });
test('one who reacts a third of a second late still gets there', () => { const q: boolean[][] = []; const r = evening((D, S) => { q.push([D.looms, S.calm > 0 || D.now, D.now]); const [a, b, c] = q[Math.max(0, q.length - 11)], d = q[Math.max(0, q.length - 12)][2]; return { go: !a, flat: a, rise: D.phase === 'stand' && b, let: c && !d }; }); assert.equal(r.D.phase, 'over', JSON.stringify(r.words)); });
test('holding or hammering the keys never ends the evening', () => { for (const [n, plan] of Object.entries({ hold: () => ({ go: true, flat: false, rise: true, let: false }), mash: (_: Dusk, __: Swell, t: number) => ({ go: true, flat: false, rise: true, let: Math.round(t * 30) % 4 === 0 }), slow: (_: Dusk, __: Swell, t: number) => ({ go: true, flat: false, rise: true, let: Math.round(t * 30) % 31 === 0 }) })) { const r = evening(plan, 150); assert.notEqual(r.D.phase, 'over', `${n} ${JSON.stringify(r.words)}`); } });
