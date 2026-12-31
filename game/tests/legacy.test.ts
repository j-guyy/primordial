import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { LEGACIES, legacyLine } from '../src/data/legacies.ts';
import { Life } from '../src/game/life.ts';
import { Duel, glide, stroke, HITS, HOLLOWS, MOULTS, Moulting, Rolling, NESTS, RESTS, Upstream, Tracking, TRACES, Dancing, FIGURES, Herding, PASSES, Nesting, Schooling, type Legacy, type Me, type News, type Sea } from '../src/game/legacy.ts';

const water = (seed: number, calm = false, rock = false): Sea => ({ height: () => 0, free: (x, z, r) => !rock || Math.hypot(((x + 1050) % 60) - 30, ((z + 1050) % 60) - 30) > 4 + r, edge: 600, calm, rand: rng(seed) });
/** Plays it with a player who goes where `where` says, at a cruise. */
function play(q: Legacy, me: Me, sea: Sea, pace: number, where: (q: Legacy, me: Me) => { x: number; z: number } | null, limit = 400): { time: number; news: News[] } {
  const dt = 1 / 30, news: News[] = []; let time = 0;
  for (; time < limit && !q.done; time += dt) {
    q.update(dt, me, false); news.push(...q.news.splice(0)); for (const k of [...q.kin, ...(q.raider ? [q.raider] : [])]) if (!k.gone) { glide(k, dt, sea); assert.ok(Number.isFinite(k.x + k.y + k.z + k.yaw)); }
    if (q.carry) { me.x += q.carry.x * dt; me.z += q.carry.z * dt; }
    if (q.shove) { me.x += q.shove.x * 0.3; me.z += q.shove.z * 0.3; }
    const to = where(q, me); if (to) { const d = Math.hypot(to.x - me.x, to.z - me.z); const v = pace * ((q as Moulting).drag ?? 1); if (d > v * dt) { me.yaw = Math.atan2(to.x - me.x, to.z - me.z); me.x += Math.sin(me.yaw) * v * dt; me.z += Math.cos(me.yaw) * v * dt; } }
  } return { time, news };
}
const start = (length: number): Me => ({ x: 20, y: length * 0.2, z: -10, yaw: 0.4, length, low: true, hold: true });
const follow = (q: Legacy) => q.mark;
/** Steps aside from a charge, and closes in when it is spent. */
const fence = (q: Legacy, me: Me) => { const d = q as Duel, r = d.raider!; return d.mood === 'waits' ? d.ground : d.mood === 'spent' ? r : d.mood === 'rears' || d.mood === 'charges' ? { x: me.x + Math.cos(r.yaw) * 50, z: me.z - Math.sin(r.yaw) * 50 } : null; };

for (const [name, length, pace] of [['Olenoides', 8, 5], ['Isotelus', 37, 9], ['Treptoceras', 46, 7.6]] as const) test(`${name} can bury and guard its eggs`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0), me = start(length), q = new Nesting(sea, pace, me, length * 0.8), { time, news } = play(q, me, sea, pace, follow); assert.ok(q.done, `seed ${seed}: ${q.task}`); assert.equal(q.nests.length, NESTS); assert.ok(news.includes('chased')); assert.ok(time > 35 && time < 260, `${time}`); }
});
test('a slow layer is not kept busy by thieves', () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed), me = start(46), q = new Nesting(sea, 8.4, me, 60), { news } = play(q, me, sea, 8.4, follow, 420); assert.ok(q.done, `seed ${seed}: ${q.task}`); assert.ok(news.filter((n) => n === 'coming').length <= NESTS + 1, `seed ${seed}`); }
});

test('eggs that nobody guards are dug up, and can be laid again', () => {
  const sea = water(3), me = start(8), q = new Nesting(sea, 5, me, 14), { news } = play(q, me, sea, 5, (n) => (n.mark?.label === 'Egg thief' ? null : n.mark), 200); assert.ok(news.includes('robbed')); assert.ok(news.filter((n) => n === 'laid').length > 1);
});
for (const [name, length, pace, hunter] of [['Pikaia', 5.5, 4.4, 12]] as const) test(`${name} can gather a school and watch over it`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0), me = start(length), q = new Schooling(sea, pace, me, hunter, [0.7, 1], length * 0.5), { time, news } = play(q, me, sea, pace, follow); assert.ok(q.done, `seed ${seed}: ${q.task}`); assert.ok(q.joined.length >= 6, `${q.joined.length}`); assert.ok(news.includes('saved')); assert.ok(time > 40 && time < 300, `${time}`); }
});
test('a school that nobody watches loses some of its own', () => {
  const sea = water(5), me = start(5.5), q = new Schooling(sea, 4.4, me, 12, [0.7, 1], 3), { news } = play(q, me, sea, 4.4, (n) => (n.mark?.label === 'Hunter' ? null : n.mark), 400); assert.ok(news.includes('taken')); assert.ok(q.done);
});
/** Moults: goes to the food, holds still there, pulls when the rings meet, and moves only while the hunter is busy. `late`: seconds it takes to react. */
const moulter = (late: number, sloppy = 0) => { const seen: { at: number; now: boolean; go: boolean }[] = []; let t = 0; return (q: Legacy, me: Me) => {
  const m = q as Moulting; t += 1 / 30; seen.push({ at: t, now: m.now, go: m.mood === 'comes' || m.mood === 'picks' || m.mood === 'leaves' }); while (seen.length > 1 && seen[1].at <= t - late) seen.shift(); const s = seen[0]; me.hold = m.phase === 'shed' && (sloppy ? Math.abs(m.closing - 0.72 - 0.3 * Math.sin(t * 7.3)) < 0.03 : s.now); me.y = 20;
  if (m.phase === 'slip') { if (!s.go) return null; const k = m.kin[0], d = Math.hypot(me.x - k.x, me.z - k.z), a = d < 1 ? 1 : Math.atan2(me.x - k.x, me.z - k.z); return { x: me.x + Math.sin(a) * 90, z: me.z + Math.cos(a) * 90 }; }
  if (m.phase === 'shed') return null; const r = m.rings[0]; return r && Math.hypot(r.x - me.x, r.z - me.z) > r.r * 0.6 ? r : m.mark; }; };
for (const [who, late, sloppy] of [['a quick player', 0.2, 0], ['a slow and clumsy player', 0.7, 1]] as const) test(`Rehbachiella can moult three more times, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0), me = start(17), q = new Moulting(sea, 28, me, 15), { time, news } = play(q, me, sea, 28, moulter(late, sloppy)); assert.ok(q.done, `seed ${seed}: ${q.phase} ${q.mood} ${q.task}`); assert.equal(q.moults, MOULTS); assert.ok(time > 45 && time < 240, `${time}`); assert.ok(news.includes('looks')); if (!sloppy) assert.ok(!news.includes('beaten'), `seed ${seed}`); }
});
/** Rides the waves: shut from the warning until the water turns, then dug in. */
const roller = (late: number, keys?: (p: Rolling['phase']) => 'shut' | 'dig' | 'walk') => { const seen: { at: number; p: Rolling['phase'] }[] = []; let t = 0; return (q: Legacy, me: Me) => {
  const m = q as Rolling; t += 1 / 30; seen.push({ at: t, p: m.phase }); while (seen.length > 1 && seen[1].at <= t - late) seen.shift(); const p = seen[0].p, k = keys ? keys(p) : p === 'swell' || p === 'wave' ? 'shut' : p === 'turn' || p === 'back' ? 'dig' : 'walk'; me.y = 10; me.hold = k === 'dig'; me.shut = Math.max(0, Math.min(1, (me.shut ?? 0) + (k === 'shut' ? 0.2 : -0.12))); return k === 'shut' || k === 'dig' ? null : m.mark; }; };
for (const [who, late] of [['a quick player', 0.2], ['a slow player', 0.8]] as const) test(`Agnostus can roll through the storm, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0); (sea as { edge: number }).edge = 1300; const me = start(100), q = new Rolling(sea, 42, me, [0.3, 0.8]), { time, news } = play(q, me, sea, 42, roller(late)); assert.ok(q.done, `seed ${seed}: ${q.task}`); assert.equal(q.reached, HOLLOWS); assert.ok(time > 45 && time < 240, `${time}`); assert.ok(!news.includes('torn')); }
});
test('neither staying shut, nor walking, nor holding on is enough to get through the storm', () => {
  for (const k of ['shut', 'walk', 'dig'] as const) { const sea = water(2); (sea as { edge: number }).edge = 1300; const me = start(100), q = new Rolling(sea, 42, me, [0.3, 0.8]); play(q, me, sea, 42, roller(0.2, () => k), 240); assert.ok(!q.done, `${k}: ${q.task}`); }
});
/** Goes when the water eases and rests behind the sponges, with bursts that need calm water to come back. */
const climber = (late: number, how: 'wait' | 'walk' | 'burst' = 'wait') => { const seen: { at: number; strong: boolean }[] = []; let t = 0, breath = 1; return (q: Legacy, me: Me) => {
  const u = q as Upstream; t += 1 / 30; seen.push({ at: t, strong: u.strong }); while (seen.length > 1 && seen[1].at <= t - late) seen.shift(); me.y = 3; if (u.lee) breath = Math.min(1, breath + 1 / 30 / 2.2); if (how === 'wait' && u.lee && seen[0].strong) return null;
  if (how !== 'walk' && breath > 0.02 && !u.lee) { breath -= 1 / 30 / 1.6; me.x += Math.sin(u.way) * 37 / 30; me.z += Math.cos(u.way) * 37 / 30; } return u.mark; }; };
for (const [who, late] of [['a quick player', 0.2], ['a slow player', 0.8]] as const) test(`Haikouichthys can swim up the current, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0), me = start(2.5), q = new Upstream(sea, 17, me, -1.57), { time } = play(q, me, sea, 17, climber(late)); assert.ok(q.done, `seed ${seed}: ${q.task}`); assert.ok(time > 35 && time < 220, `${time}`); }
});
test('swimming on without a rest does not get it up the current', () => {
  for (const how of ['walk', 'burst'] as const) { const sea = water(2), me = start(2.5), q = new Upstream(sea, 17, me, -1.57); play(q, me, sea, 17, climber(0.2, how), 200); assert.ok(!q.done, `${how}: ${q.task}`); } assert.ok(RESTS > 5);
});
/** What a player saw `late` seconds ago. */
const delay = <T>(late: number) => { const seen: { at: number; v: T }[] = []; let t = 0; return (v: T): T => { t += 1 / 30; seen.push({ at: t, v }); while (seen.length > 1 && seen[1].at <= t - late) seen.shift(); return seen[0].v; }; };
/** Ploughs behind the worm at just over half its pace, and digs in when the surge comes. */
const tracker = (late: number, off = 0) => { const eye = delay<{ x: number; z: number }>(late), ear = delay<string>(late); let t = 0; return (q: Legacy, me: Me) => { const m = q as Tracking, p = ear(m.phase); t += 1 / 30; me.low = true; me.hold = p !== 'seek'; if (p === 'warning' || p === 'surge') return null; if (m.phase === 'seek') return m.mark; const w = eye({ x: m.worm.x, z: m.worm.z }), s = Math.sin(me.yaw), c = Math.cos(me.yaw), a = Math.atan2(w.x - me.x - s * me.length * 0.3, w.z - me.z - c * me.length * 0.3) + Math.sin(t * 1.3) * off; me.x -= Math.sin(a) * 10 * 0.42 / 30; me.z -= Math.cos(a) * 10 * 0.42 / 30; return { x: me.x + Math.sin(a) * 50, z: me.z + Math.cos(a) * 50 }; }; };
for (const [who, late, off] of [['a quick player', 0.2, 0], ['a slow and clumsy player', 0.7, 0.35]] as const) test(`Isotelus can leave its marks under the sand, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0), me = start(37), q = new Tracking(sea, 10, me), { time } = play(q, me, sea, 10, tracker(late, off)); assert.ok(q.done, `seed ${seed}: ${q.phase} ${q.tired} ${q.task}`); assert.equal(q.traces, TRACES); assert.ok(time > 50 && time < 260, `${time}`); }
});
test('ploughing straight on leaves no mark, and neither does walking about in the surge', () => {
  let sea = water(2), me = start(37), q = new Tracking(sea, 10, me); play(q, me, sea, 10, (l, m) => { m.hold = true; return { x: m.x + Math.sin(m.yaw) * 90, z: m.z + Math.cos(m.yaw) * 90 }; }, 200); assert.equal(q.traces, 0);
  sea = water(3); me = start(37); q = new Tracking(sea, 10, me); const good = tracker(0.2), { news } = play(q, me, sea, 10, (l, m) => { const to = good(l, m); return q.phase === 'warning' || q.phase === 'surge' ? { x: m.x + 50, z: m.z } : to; }, 200); assert.equal(q.traces, 0); assert.ok(news.includes('torn'));
});
/** Swims to where the partner was, and darts when it leaps. */
const dancer = (late: number) => { const eye = delay<{ x: number; y: number; z: number; far: boolean }>(late); return (q: Legacy, me: Me) => { const m = q as Dancing, p = m.kin[0], s = eye({ x: p.x, y: p.y, z: p.z, far: m.leap === 'leaps' }); me.y += Math.max(-0.7, Math.min(0.7, s.y - me.y)); const d = Math.hypot(s.x - me.x, s.z - me.z); if (s.far && d > me.length) { me.x += ((s.x - me.x) / d) * 90 / 30; me.z += ((s.z - me.z) / d) * 90 / 30; } return d > me.length * 1.2 ? s : null; }; };
for (const [who, late] of [['a quick player', 0.2], ['a slow player', 0.8]] as const) test(`Henningsmoenicaris can dance up to the light, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed, false, seed % 2 === 0); (sea as { edge: number }).edge = 1300; const me = start(25), q = new Dancing(sea, 32, me, 16), { time, news } = play(q, me, sea, 32, dancer(late)); assert.ok(q.done, `seed ${seed}: ${q.hint} ${q.task}`); assert.ok(q.figure < FIGURES && news.includes('stops') && news.includes('ready')); assert.ok(time > 35 && time < 200, `${time}`); }
});
test('neither hanging still nor swimming straight on is a dance', () => {
  for (const go of [false, true]) { const sea = water(2), me = start(25), q = new Dancing(sea, 32, me, 16); play(q, me, sea, 32, (l, m) => ((l as Dancing).phase === 'meet' ? l.mark : go ? { x: m.x + Math.sin(m.yaw) * 90, z: m.z + Math.cos(m.yaw) * 90 } : null), 120); assert.ok(!q.done); }
});
/** Swims round the shoal, and dashes through once it is tight. */
const herder = (late: number, off = 0) => { const ear = delay<boolean>(late); let t = 0; return (q: Legacy, me: Me) => { const m = q as Herding, h = m.hub; t += 1 / 30; if (m.phase !== 'herd') return m.mark; const tight = m.hint === 'pounce', go = ear(tight || m.hint.startsWith('Snatch')); if (go) { const d = Math.hypot(h.x - me.x, h.z - me.z); if (d > 3) { me.x += ((h.x - me.x) / d) * 84 / 30; me.z += ((h.z - me.z) / d) * 84 / 30; } return { x: me.x + (h.x - me.x) * 3, z: me.z + (h.z - me.z) * 3 }; } const a = Math.atan2(me.x - h.x, me.z - h.z) + 0.5, R = m.reach(me.length) * (1 + Math.sin(t) * off); return { x: h.x + Math.sin(a) * R, z: h.z + Math.cos(a) * R }; }; };
for (const [who, late, off] of [['a quick player', 0.2, 0], ['a slow and clumsy player', 0.8, 0.3]] as const) test(`Amplectobelua can herd a shoal, played by ${who}`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed); (sea as { edge: number }).edge = 1300; const me = start(90), q = new Herding(sea, 44, me, 4), { time, news } = play(q, me, sea, 44, herder(late, off)); assert.ok(q.done, `seed ${seed}: ${q.phase} ${q.tight} ${q.task}`); assert.equal(q.passes, PASSES); assert.ok(q.caught > 6, `${q.caught}`); assert.ok(news.includes('tight')); assert.ok(time > 35 && time < 200, `${time}`); }
});
test('dashing at a loose shoal only scatters it', () => {
  const sea = water(2); (sea as { edge: number }).edge = 1300; const me = start(90), q = new Herding(sea, 44, me, 4), { news } = play(q, me, sea, 44, (l, m) => { const h = (l as Herding).hub, d = Math.hypot(h.x - m.x, h.z - m.z); if (d > 3) { m.x += ((h.x - m.x) / d) * 84 / 30; m.z += ((h.z - m.z) / d) * 84 / 30; } return h; }, 120); assert.ok(!q.done); assert.ok(news.includes('burst'));
});
test('it takes the right moment to get out of a skin, and stillness to get away', () => {
  const sea = water(2), a = start(17); let q = new Moulting(sea, 28, a, 15); const m = moulter(0.2); play(q, a, sea, 28, (g, me) => { const to = m(g, me); me.hold = true; return to; }, 120); assert.equal(q.moults, 0);
  const b = start(17); q = new Moulting(sea, 28, b, 15); const n = moulter(0.2), { news } = play(q, b, sea, 28, (g, me) => { const to = n(g, me), k = g.kin[0]; return (g as Moulting).phase === 'slip' ? { x: me.x + (me.x - k.x || 1) * 9, z: me.z + (me.z - k.z) * 9 } : to; }, 300); assert.ok(news.includes('seen'));
  const calm = water(3, true), c = start(17), r = new Moulting(calm, 28, c, 15), out = play(r, c, calm, 28, moulter(0.2)); assert.ok(r.done && !out.news.includes('looks'));
});
for (const [name, length, pace] of [['Anomalocaris', 37, 24], ['Amplectobelua', 90, 44], ['Megalograptus', 50, 8], ['Henningsmoenicaris', 25, 34]] as const) test(`${name} can win a feeding ground, but not by standing still`, () => {
  for (let seed = 1; seed < 9; seed++) { const sea = water(seed), me = start(length), q = new Duel(sea, pace, me), { time, news } = play(q, me, sea, pace, fence); assert.ok(q.done, `seed ${seed}: ${q.task} ${news}`); assert.equal(q.hits, HITS); assert.ok(time > 25 && time < 200, `${time}`); }
  const sea = water(2), me = start(length), q = new Duel(sea, pace, me), { news } = play(q, me, sea, pace, (d) => ((d as Duel).mood === 'waits' ? (d as Duel).ground : null), 120); assert.ok(!q.done); assert.ok(news.includes('beaten'));
});
test('in a calm sea nobody attacks the others, and it still comes to an end', () => {
  const sea = water(4, true); let me = start(8); const n = new Nesting(sea, 5, me, 14), a = play(n, me, sea, 5, follow); assert.ok(n.done && !a.news.includes('coming')); me = start(5.5); const s = new Schooling(sea, 4.4, me, 12, [0.7, 1], 3), b = play(s, me, sea, 4.4, follow); assert.ok(s.done && !b.news.includes('watched'));
});
test('a restart brings it back within reach', () => {
  for (const make of [(s: Sea, m: Me) => new Nesting(s, 5, m, 14), (s: Sea, m: Me) => new Schooling(s, 5, m, 12, [0.7, 1], 3), (s: Sea, m: Me) => new Duel(s, 5, m)]) { const sea = water(6), me = start(8), q = make(sea, me); play(q, me, sea, 5, follow, 45); me.x = -200; me.z = 150; q.restart(me); q.update(1 / 30, me, false); assert.ok(q.mark && Math.hypot(q.mark.x - me.x, q.mark.z - me.z) < 130); }
});
test('every last chapter has its words, and a life remembers that it is done', () => {
  for (const [id, t] of Object.entries(LEGACIES)) { assert.ok(t.button && t.about && t.title && t.done && t.fossil && t.proof.length, id); for (const n of t.proof) assert.ok(n.evidence === 'guess' || n.source, id); assert.ok(t.proof.some((n) => n.evidence === 'guess'), id); }
  const l = new Life({ stage: 3, legacy: 1 }); assert.equal(l.save().legacy, 1); assert.equal(new Life({ stage: 1, legacy: 1 }).legacy, 0); assert.equal(new Life({ stage: 3 }).legacy, 0); assert.ok(legacyLine('olenoides', l).includes('nests')); assert.equal(legacyLine('olenoides', new Life()), ''); assert.equal(legacyLine('fuxianhuia', l), '');
});

test('a rival that stops after a charge does not thrash about', () => {
  const sea = water(3), me = start(90), q = new Duel(sea, 44, me), r = q.raider!; r.speed = 130; r.pace = 0; const was = r.phase; for (let i = 0; i < 30; i++) { glide(r, 1 / 30, sea); assert.ok(stroke(r) <= 1); } assert.ok(r.phase - was < 7); assert.ok(stroke(r) < 0.1);
});

test('a place to go to is never inside something solid or beyond the edge', () => {
  const me = { ...start(20), x: 500, z: 0 }; // near the edge, with rock on all sides but for a gap far away
  for (let seed = 0; seed < 20; seed++) { const sea: Sea = { ...water(seed), free: (x, z, r) => Math.hypot(x + 200, z - 100) < 90 - r }, n = new Nesting(sea, 40, me, 10), k = n.kin[0]; assert.ok(sea.free(k.x, k.z, 5) && Math.hypot(k.x, k.z) < 600, `${k.x} ${k.z}`); }
});

test('the shoal never leads a giant into shallows where it cannot swim round it', () => {
  for (let seed = 1; seed < 9; seed++) {
    const sea = water(seed); Object.assign(sea, { edge: 1300, west: 150 }); sea.free = () => false; /* sponges stand everywhere */
    const me = start(90); me.x = 0; const q = new Herding(sea, 44, me, 4), herd = herder(0.3); let least = Infinity;
    play(q, me, sea, 44, (l, m) => { least = Math.min(least, q.hub.x); return herd(l, m); }); assert.ok(q.done, `seed ${seed}`); assert.ok(least >= 149, `seed ${seed}: ${least}`);
  }
});
