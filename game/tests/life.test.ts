import test from 'node:test';
import assert from 'node:assert/strict';
import { ANOMALOCARIS_STAGES, HUNGER_TIME, Life, PIKAIA_STAGES, STAGES } from '../src/game/life.ts';
import { Hunter, noticeRange, type Prey } from '../src/game/hunter.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { buildFauna, FAUNA } from '../src/creature/fauna.ts';
import { Journal } from '../src/game/journal.ts';
import { inGrasp, Raptor, type Target } from '../src/game/raptor.ts';
import { Solids, type Bulk } from '../src/world/solid.ts';
import { rng } from '../src/core/noise.ts';

const grow = (l: Life) => { while (!l.ready) l.eat(); let split = false; for (let i = 0; i < 400 && !split; i++) split = l.moult(1 / 60, true); return split; };

test('eating enough and holding still leads to a moult, up to adulthood', () => {
  const l = new Life(); assert.equal(l.moult(5, true), false);
  for (let s = 1; s < STAGES.length; s++) { assert.ok(grow(l)); assert.equal(l.stage, s); assert.equal(l.food, 0); assert.equal(l.soft, 1); }
  assert.ok(l.adult); l.eat(); assert.equal(l.ready, false);
});
test('letting go cancels a moult', () => {
  const l = new Life(); while (!l.ready) l.eat();
  for (let i = 0; i < 100; i++) l.moult(1 / 60, true); for (let i = 0; i < 200; i++) l.moult(1 / 60, false); assert.equal(l.moulting, 0); assert.equal(l.stage, 0);
});
test('the first bite wounds, a second kills, and healing resets that', () => {
  const l = new Life(); assert.equal(l.bite(), 'hurt'); assert.equal(l.bite(), 'safe'); l.update(6); assert.equal(l.bite(), 'dead');
  l.restart(); assert.ok(l.alive); assert.equal(l.scar, 1); l.update(13); assert.equal(l.bite(), 'hurt'); l.update(60); assert.equal(l.bite(), 'hurt');
});
test('a bite while soft kills, and death goes back to the last moult', () => {
  const l = new Life(); grow(l); l.update(1); l.eat(); assert.equal(l.bite(), 'dead'); l.restart(); assert.equal(l.stage, 1); assert.equal(l.food, 0); assert.equal(l.deaths, 1);
});
test('only small or soft trilobites are hunted', () => {
  const l = new Life({ stage: 3 }); assert.equal(l.hunted, false); l.soft = 1; assert.equal(l.hunted, true);
});
test('damaged or odd saves fall back to a safe start', () => {
  for (const bad of [null, {}, { stage: 'x' }, { stage: 99 }, { stage: NaN, eaten: -4 }] as any[]) { const l = new Life(bad); assert.ok(l.now); assert.ok(l.eaten >= 0); }
  assert.equal(new Journal({ unknown: 3, olenoides: 9, sidneyia: 2 }).met, 1);
});
test('database parts open in order', () => {
  const j = new Journal(), seen: number[] = []; j.onNew = (_, l) => seen.push(l); j.learn('ottoia', 3); assert.equal(j.of('ottoia'), 0);
  j.learn('ottoia', 1); j.learn('ottoia', 1); j.learn('ottoia', 2); j.learn('ottoia', 3); assert.deepEqual(seen, [1, 2, 3]);
});

/** One hunt on open mud: how close does it get to prey that behaves in a given way? */
function hunt(speed: number, change: Partial<Prey> = {}, rocks: { x: number; z: number; r: number }[] = []) {
  const h = new Hunter(rng(4)), s = { x: 0, z: 0, yaw: 0, half: 6.5, radius: 2.2 }, p: Prey = { x: 0, z: 15, altitude: 0, length: 2.5, speed, digging: false, hidden: false, soft: false, wanted: true, ...change };
  h.begin(0, 0); let struck = false, noticed = false;
  for (let t = 0; t < 25; t += 1 / 60) {
    const o = h.update(1 / 60, s, p, rocks), v = o.run ? 6.2 : 3.1; if (h.mood === 'chase') { noticed = true; p.z += speed / 60; }
    if (o.x || o.z) { const d = Math.atan2(Math.sin(Math.atan2(o.x, o.z) - s.yaw), Math.cos(Math.atan2(o.x, o.z) - s.yaw)); s.yaw += Math.max(-1.7 / 60, Math.min(1.7 / 60, d)); const m = Math.hypot(o.x, o.z); s.x += Math.sin(s.yaw) * v * m / 60; s.z += Math.cos(s.yaw) * v * m / 60; }
    for (const r of rocks) { const dx = s.x - r.x, dz = s.z - r.z, l = Math.hypot(dx, dz), k = r.r + s.radius; if (l < k) { s.x = r.x + dx / l * k; s.z = r.z + dz / l * k; } }
    struck ||= o.strike;
  }
  return { struck, noticed };
}
test('it catches prey that stands or strolls, but not prey that runs early', () => {
  assert.ok(hunt(0.7).struck); assert.ok(hunt(2.9).struck); const r = hunt(5.1); assert.ok(r.noticed); assert.equal(r.struck, false);
});
test('it never spins on the spot when it is right on top of its prey', () => {
  for (const mood of ['notice', 'chase'] as const) for (const length of [2.5, 5.6]) for (const speed of [0, 3]) for (let seed = 1; seed <= 40; seed++) {
    const r = rng(seed), h = new Hunter(r), s = { x: 0, z: 0, yaw: r() * 6.28, half: 6.5, radius: 2.2 }, a = r() * 6.28, d = 0.5 + r() * 6.5, p: Prey = { x: Math.cos(a) * d, z: Math.sin(a) * d, altitude: 0, length, speed, digging: false, hidden: false, soft: false, wanted: true };
    h.begin(0, 0); h.mood = mood; h.timer = 1.4; let turned = 0, struck = false, way = r() * 6.28; const path: { yaw: number; x: number; z: number }[] = [];
    for (let i = 0; i < 60 * 9 && !struck; i++) {
      const o = h.update(1 / 60, s, p, []), v = o.run ? 6.2 : 3.1, m = Math.hypot(o.x, o.z); struck = o.strike; way += Math.sin(i / 40) / 30; p.x += Math.cos(way) * speed / 60; p.z += Math.sin(way) * speed / 60;
      if (m > 0.05) { const e = Math.atan2(o.x, o.z) - s.yaw, q = Math.atan2(Math.sin(e), Math.cos(e)), k = Math.max(-1.7 / 60, Math.min(1.7 / 60, q)); s.yaw += k; turned += k; s.x += Math.sin(s.yaw) * v * m * Math.max(0.12, Math.cos(q)) / 60; s.z += Math.cos(s.yaw) * v * m * Math.max(0.12, Math.cos(q)) / 60; }
      path.push({ yaw: turned, x: s.x, z: s.z }); const old = path[i - 150]; if (old) assert.ok(Math.abs(turned - old.yaw) < 4 || Math.hypot(s.x - old.x, s.z - old.z) > 3, `${mood}, ${length} cm, seed ${seed}: turned ${(turned - old.yaw).toFixed(1)} on the spot`);
    }
    if (speed === 0) assert.ok(struck, `${mood}, ${length} cm, seed ${seed}: never caught prey that sat still beside it`);
  }
});
test('hiding works: buried prey is not noticed, and swimming prey is out of reach', () => {
  assert.equal(hunt(0, { hidden: true }).noticed, false); assert.equal(hunt(1, { altitude: 4 }).struck, false); assert.equal(hunt(1, { wanted: false }).noticed, false);
  assert.ok(noticeRange({ ...({} as Prey), wanted: true, hidden: false, speed: 1, soft: true }) > 25);
});
test('it cannot reach prey behind closely spaced sponge stems, but goes round a single one', () => {
  const ring = Array.from({ length: 9 }, (_, i) => ({ x: Math.cos(i * 0.698) * 5.2, z: 15 + Math.sin(i * 0.698) * 5.2, r: 0.9 }));
  assert.equal(hunt(0, {}, ring).struck, false); assert.ok(hunt(0.7, {}, [{ x: 0.1, z: 8, r: 1 }]).struck);
});

test('Pikaia grows without a moult, and being caught costs only the current stage', () => {
  const l = new Life(null, PIKAIA_STAGES); assert.equal(l.grow(), false); while (!l.ready) l.eat(); assert.ok(l.grow()); assert.equal(l.stage, 1); assert.equal(l.now.length, PIKAIA_STAGES[1].length);
  l.eat(); l.die(); l.die(); assert.equal(l.deaths, 1); l.restart(); assert.equal(l.stage, 1); assert.equal(l.food, 0);
});
test('Anomalocaris starves without food, and hard shell blunts its limbs for a while', () => {
  const l = new Life(null, ANOMALOCARIS_STAGES); let t = 0; while (!l.hunger(0.5)) t += 0.5; assert.ok(Math.abs(t - HUNGER_TIME) < 2); assert.equal(l.alive, false); l.restart(); assert.equal(l.energy, 1);
  l.hunger(HUNGER_TIME / 2); const before = l.energy; l.catch(); assert.ok(l.energy > before); l.blunt(); assert.ok(l.wear > 0.3); for (let i = 0; i < 60; i++) l.hunger(1); assert.equal(l.wear, 0);
});

/** One pass of the big hunter over prey. `dodge` turns the prey sharply when the limbs start to close. */
function stoop(change: Partial<Target>, dodge = false) {
  const m = new Raptor(rng(9)), b = { x: 0, y: 24, z: -36, yaw: 0, length: 30, floor: 0 }, t: Target = { x: 0, y: 2, z: 0, speed: 3, hidden: false, sheltered: false, wanted: true, ...change }; let caught = false, noticed = false, dir = 0;
  for (let i = 0; i < 60 * 40 && !caught; i++) {
    const w = m.update(1 / 60, b, t), v = (w.dash ? 34 : 21) * 0.9 * Math.hypot(w.x, w.z); noticed ||= m.mood === 'notice';
    const d = Math.atan2(Math.sin(Math.atan2(w.x, w.z) - b.yaw), Math.cos(Math.atan2(w.x, w.z) - b.yaw)); b.yaw += Math.max(-1.2 / 60, Math.min(1.2 / 60, d)); b.x += Math.sin(b.yaw) * v / 60; b.z += Math.cos(b.yaw) * v / 60; b.y = Math.max(3.5, b.y + w.up * 14 / 60);
    if (dodge && (m.mood === 'strike' || m.mood === 'stoop' && Math.hypot(t.x - b.x, t.z - b.z) < 34)) dir = b.yaw + Math.PI / 2; const u = dodge && m.mood === 'strike' ? 8.5 : t.speed; t.x += Math.sin(dir) * u / 60; t.z += Math.cos(dir) * u / 60;
    caught = w.grab && inGrasp(b, t.x, t.y, t.z);
  }
  return { caught, noticed };
}
test('the big hunter catches prey in the open, but not prey that hides or shelters', () => {
  assert.ok(stoop({}).caught); assert.ok(stoop({ speed: 0 }).caught); assert.equal(stoop({ hidden: true, speed: 0 }).noticed, false); assert.equal(stoop({ sheltered: true, speed: 0 }).caught, false); assert.equal(stoop({ wanted: false }).noticed, false);
});

test('an animal is observed by watching it, and understood from a second point of view', () => {
  const j = new Journal(); j.learn('marrella', 1);
  j.watch('marrella', 'olenoides', 5); assert.equal(j.of('marrella'), 1);
  j.watch('marrella', 'olenoides', 5); assert.equal(j.of('marrella'), 2);
  j.watch('marrella', 'olenoides', 60); assert.equal(j.of('marrella'), 2);
  const k = new Journal(JSON.parse(JSON.stringify(j.save()))); assert.equal(k.of('marrella'), 2);
  k.watch('marrella', 'pikaia', 8); assert.equal(k.of('marrella'), 3);
  assert.equal(new Journal({ watched: 'broken', marrella: 1 }).of('marrella'), 1);
});

test('every database entry is complete and says where its facts come from', () => {
  assert.equal(CREATURES.length, 13); assert.equal(new Set(CREATURES.map((c) => c.id)).size, 13);
  for (const c of CREATURES) { assert.ok(c.ready && c.intro && c.lengthCm > 0 && c.toObserve && c.toUnderstand, c.id); assert.ok(c.lived.length >= 2 && c.known.length >= 2, c.id); for (const n of [...c.lived, ...c.known]) assert.ok(n.source?.[1].startsWith('https://') || n.evidence === 'guess', `${c.id}: ${n.text}`); }
});

test('the animal models are sound, and light enough to draw in numbers', () => {
  for (const id of FAUNA) for (const detail of [1, 0.55]) {
    const k = buildFauna(id, detail), p = k.geometry().attributes.position.array, n = k.geometry().attributes.normal.array;
    assert.ok([...p, ...n].every(Number.isFinite), id); assert.ok(k.triangles < 13000, id); let lo = 9; for (let i = 2; i < p.length; i += 3) lo = Math.min(lo, p[i]); assert.ok(lo > -0.56 && lo < -0.45, `${id} ${lo}`);
  }
});

test('a long body is stopped by a sponge whichever part of it touches, and never ends up inside', () => {
  const bulk: Bulk = { front: 21, back: 19, wide: 8, tall: 3.2 }, column: number[] = []; for (let y = 0; y < 9; y++) column.push(0, y, 0, 1);
  const world = new Solids(); world.add(0, 0, column);
  const clear = (p: { x: number; y: number; z: number }, yaw: number) => { const q = { ...p }; world.push(q, yaw, 0, 1, bulk); return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.7; };
  for (const [x, z] of [[0, -18], [5, 0], [-3, 12], [0, 0], [6, -9]]) for (const yaw of [0, 0.8, 2.5]) { const p = { x, y: 5, z }; for (let i = 0; i < 40; i++) world.push(p, yaw, 0, 1, bulk); assert.ok(clear(p, yaw), `${x} ${z} ${yaw}`); assert.ok(Math.hypot(p.x - x, p.y - 5, p.z - z) < 24); }
  const free = { x: 40, y: 5, z: 0 }; assert.equal(world.push(free, 0, 0, 1, bulk).hit, false);
  // Swimming straight at it: slides past or over, without passing through the middle.
  const p = { x: 0.4, y: 5, z: -60 }; let through = false; for (let i = 0; i < 600; i++) { p.z += 0.4; world.push(p, 0, 0, 1, bulk); if (Math.abs(p.x) < 4 && Math.abs(p.z) < 14 && p.y < 8) through = true; } assert.equal(through, false);
});
