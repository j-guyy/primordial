import test from 'node:test';
import assert from 'node:assert/strict';
import { ANOMALOCARIS_STAGES, HUNGER_TIME, Life, PIKAIA_STAGES, STAGES } from '../src/game/life.ts';
import { Hunter, noticeRange, type Order, type Prey } from '../src/game/hunter.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { buildFauna, FAUNA } from '../src/creature/fauna.ts';
import { ARMOURED, Community } from '../src/world/community.ts';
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
test('a new trilobite shell hardens on its own, and sooner with food', () => {
  const harden = (meals: number) => { const l = new Life(); grow(l); let t = 0; while (l.soft > 0) { l.update(1 / 30); t += 1 / 30; if (meals > 0 && t > 3 * (4 - meals)) { l.eat(); meals--; } } return t; };
  assert.ok(harden(0) < 16); assert.ok(harden(2) < harden(0) - 5);
  const s = new Life(null, PIKAIA_STAGES); assert.ok(s.softTime > new Life().softTime);
});
test('food helps a wounded trilobite to heal', () => { const l = new Life(); l.bite(); const was = l.wound; l.eat(); assert.ok(l.wound < was); });
test('letting go cancels a moult', () => {
  const l = new Life(); while (!l.ready) l.eat();
  for (let i = 0; i < 100; i++) l.moult(1 / 60, true); for (let i = 0; i < 200; i++) l.moult(1 / 60, false); assert.equal(l.moulting, 0); assert.equal(l.stage, 0);
});
test('the first bite wounds, a second kills, and healing resets that', () => {
  const l = new Life(); assert.equal(l.bite(), 'hurt'); assert.equal(l.bite(), 'safe'); l.update(6); assert.equal(l.bite(), 'dead');
  l.restart(); assert.ok(l.alive); assert.equal(l.scar, 1); l.update(13); assert.equal(l.bite(), 'hurt'); l.update(60); assert.equal(l.bite(), 'hurt');
});
test('a bite while soft kills, and death goes back to the last moult', () => {
  const l = new Life(); grow(l); assert.equal(l.bite(), 'safe'); l.update(5.1); assert.equal(l.bite(), 'dead'); l.restart(); assert.equal(l.stage, 1); assert.equal(l.food, 0); assert.equal(l.deaths, 1);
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

/** A Sidneyia body as the game moves it: it turns and walks as ordered, and its whole length is solid against sponges and prey. */
function walker(x: number, z: number, yaw: number, rocks: { x: number; z: number; r: number }[] = []) {
  const world = new Solids(), s = { x, z, yaw, half: 6.5, radius: 2.7 }; for (const o of rocks) world.add(o.x, o.z, [o.x, 0, o.z, o.r]);
  return { s, world, step(o: Order, prey: Prey | null) {
    const m = Math.hypot(o.x, o.z), dt = 1 / 60;
    if (m > 0.05) { const e = Math.atan2(o.x, o.z) - s.yaw, q = Math.atan2(Math.sin(e), Math.cos(e)), v = o.back ? -2.2 : (o.run ? 6.2 : 3.1) * m * Math.max(0.12, Math.cos(q)); s.yaw += Math.max(-1.7 * dt, Math.min(1.7 * dt, q)) * (o.run ? 1 : 0.6); s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; }
    s.yaw = world.brace(s, s.yaw, s.half, 2.7, -0.6, 1.1, prey && prey.altitude < 2 ? [[prey.x, 0, prey.z, prey.length * 0.22]] : []).yaw;
  } };
}
/** One hunt on open mud: how close does it get to prey that behaves in a given way? */
function hunt(speed: number, change: Partial<Prey> = {}, rocks: { x: number; z: number; r: number }[] = []) {
  const h = new Hunter(rng(4)), w = walker(0, 0, 0, rocks), p: Prey = { x: 0, z: 15, altitude: 0, length: 2.5, speed, digging: false, hidden: false, soft: false, wanted: true, ...change };
  h.begin(0, 0); let struck = false, noticed = false;
  for (let t = 0; t < 25; t += 1 / 60) { const o = h.update(1 / 60, w.s, p, rocks); if (h.mood === 'chase') { noticed = true; p.z += speed / 60; } w.step(o, p); struck ||= o.strike; }
  return { struck, noticed };
}
/** Fails if an animal turned a long way without leaving the spot, or went round and round. */
function steady() {
  const path: { turned: number; yaw: number; x: number; z: number }[] = []; let last = NaN, turned = 0;
  return (s: { x: number; z: number; yaw: number }, what: string) => {
    if (!Number.isNaN(last)) turned += Math.abs(s.yaw - last); last = s.yaw; path.push({ turned, yaw: s.yaw, x: s.x, z: s.z }); if (path.length > 301) path.shift(); const old = path[0];
    if (turned - old.turned > 5) assert.ok(path.some((q) => Math.hypot(q.x - old.x, q.z - old.z) > 4), `${what}: turned ${(turned - old.turned).toFixed(1)} on the spot`);
    assert.ok(Math.abs(s.yaw - old.yaw) < 7, `${what}: went round and round`);
  };
}
test('it catches prey that stands or strolls, but not prey that runs early', () => {
  assert.ok(hunt(0.7).struck); assert.ok(hunt(2.9).struck); const r = hunt(5.1); assert.ok(r.noticed); assert.equal(r.struck, false);
});
test('it never spins on the spot when it is right beside its prey', () => {
  for (const mood of ['notice', 'chase'] as const) for (const length of [2.5, 5.6]) for (const speed of [0, 3]) for (let seed = 1; seed <= 40; seed++) {
    const r = rng(seed), h = new Hunter(r), w = walker(0, 0, r() * 6.28), a = r() * 6.28, d = 0.5 + r() * 6.5, p: Prey = { x: Math.cos(a) * d, z: Math.sin(a) * d, altitude: 0, length, speed, digging: false, hidden: false, soft: false, wanted: true }, watch = steady();
    h.begin(0, 0); h.mood = mood; h.timer = 1.4; let struck = false, way = r() * 6.28;
    for (let i = 0; i < 60 * 9 && !struck; i++) { const o = h.update(1 / 60, w.s, p, []); struck = o.strike; way += Math.sin(i / 40) / 30; p.x += Math.cos(way) * speed / 60; p.z += Math.sin(way) * speed / 60; w.step(o, p); watch(w.s, `${mood}, ${length} cm, seed ${seed}`); }
    if (speed === 0) assert.ok(struck, `${mood}, ${length} cm, seed ${seed}: never caught prey that sat still beside it`);
  }
});
test('it finds its way through a thicket of sponges without spinning, sticking or passing through them', () => {
  let walked = 0; const none = { x: 0, z: 0, altitude: 9, length: 1, speed: 0, digging: false, hidden: true, soft: false, wanted: false };
  for (let seed = 1; seed <= 25; seed++) {
    const r = rng(seed), rocks = Array.from({ length: 22 }, () => ({ x: (r() - 0.5) * 70, z: (r() - 0.5) * 70, r: 0.8 + r() * 1.2 })).filter((o) => Math.hypot(o.x, o.z) > 9), h = new Hunter(r), w = walker(0, 0, r() * 6.28, rocks), watch = steady(); h.begin(0, 0);
    for (let i = 0; i < 60 * 60; i++) { const x = w.s.x, z = w.s.z; w.step(h.update(1 / 60, w.s, none, rocks), null); walked += Math.hypot(w.s.x - x, w.s.z - z); watch(w.s, `seed ${seed}, ${(i / 60).toFixed(0)} s`); for (const o of rocks) assert.ok(Math.hypot(o.x - w.s.x, o.z - w.s.z) > o.r + 2.5, `seed ${seed}: inside a sponge`); }
  }
  assert.ok(walked / (25 * 60) > 2, `only ${(walked / 1500).toFixed(1)} cm a second`);
});
test('hidden prey is never bitten, even with the hunter right on top of it or in full chase', () => {
  for (const mood of ['roam', 'notice', 'chase', 'search'] as const) for (let seed = 1; seed <= 30; seed++) {
    const r = rng(seed), h = new Hunter(r), w = walker(0, 0, r() * 6.28), a = r() * 6.28, d = 3 + r() * 6, p: Prey = { x: Math.cos(a) * d, z: Math.sin(a) * d, altitude: 0, length: 2.5, speed: 0, digging: false, hidden: true, soft: true, wanted: true };
    h.begin(0, 0); h.mood = mood; h.timer = 1.4; let far = 0; for (let i = 0; i < 60 * 30; i++) { far = Math.max(far, Math.hypot(w.s.x - p.x, w.s.z - p.z)); const o = h.update(1 / 60, w.s, p, []); w.step(o, p); assert.equal(o.strike, false, `${mood}, seed ${seed}`); assert.notEqual(h.mood, 'notice'); } assert.ok(far > 15, `${mood}, seed ${seed}: never left, ${far.toFixed(1)}`);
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
test('only the trilobite carries a bite scar: Pikaia has no shell to leave a gap in, not even in an old save', () => {
  const t = new Life(), p = new Life(null, PIKAIA_STAGES); assert.equal(t.bite(), 'hurt'); assert.equal(t.save().scar, 1); assert.equal(p.bite(), 'hurt'); assert.equal(p.wound, 1); assert.equal(p.save().scar, 0);
  assert.equal(new Life({ stage: 3, scar: 1 }, PIKAIA_STAGES).scar, 0); assert.equal(new Life({ stage: 3, scar: 1 }).scar, 1);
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

test('once its prey has hidden, the big hunter goes away and leaves time to come out again', () => {
  for (const px of [0, 60, 95]) for (let seed = 1; seed <= 12; seed++) {
    const m = new Raptor(rng(seed)), b = { x: px, y: 24, z: -36, yaw: 0, length: 30, floor: 0 }, t: Target = { x: px, y: 2, z: 0, speed: 3, hidden: false, sheltered: false, wanted: true }; m.mood = 'cruise';
    const fly = (seconds: number, look = () => {}) => { for (let i = 0; i < seconds * 60; i++) { const w = m.update(1 / 60, b, t), v = (w.dash ? 34 : 21) * 0.95 * Math.hypot(w.x, w.z), e = Math.atan2(w.x, w.z) - b.yaw; assert.ok(Number.isFinite(v)); b.yaw += Math.max(-1.2 / 60, Math.min(1.2 / 60, Math.atan2(Math.sin(e), Math.cos(e)))); b.x += Math.sin(b.yaw) * v / 60; b.z += Math.cos(b.yaw) * v / 60; b.y = Math.max(3.5, b.y + w.up * 14 / 60); look(); } };
    for (let i = 0; i < 100 && m.mood !== 'stoop'; i++) fly(0.1); assert.equal(m.mood, 'stoop'); t.sheltered = true; t.speed = 0; fly(12);
    let near = 0, n = 0; fly(90, () => { n++; if (Math.hypot(b.x - t.x, b.z - t.z) < 45) near++; }); assert.ok(near / n < 0.05, `x ${px}, seed ${seed}: beside the hiding place ${Math.round(near / n * 100)}% of the time`);
    t.sheltered = false; t.speed = 3; fly(6, () => assert.notEqual(m.mood, 'notice', `x ${px}, seed ${seed}: seen again at once`));
    let back = false; fly(120, () => { back ||= m.mood === 'notice'; }); assert.ok(back, `x ${px}, seed ${seed}: never came back`);
  }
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
  assert.equal(CREATURES.length, 213); assert.equal(new Set(CREATURES.map((c) => c.id)).size, 213);
  for (const c of CREATURES) { assert.ok(c.ready && c.intro && c.lengthCm > 0 && c.toObserve && c.toUnderstand, c.id); assert.ok(c.lived.length >= 2 && c.known.length >= 2, c.id); for (const n of [...c.lived, ...c.known]) assert.ok(n.source?.[1].startsWith('https://') || n.evidence === 'guess', `${c.id}: ${n.text}`); }
});

test('the animal models are sound, and light enough to draw in numbers', () => {
  for (const id of FAUNA) for (const detail of [1, 0.55]) {
    const k = buildFauna(id, detail), p = k.geometry().attributes.position.array, n = k.geometry().attributes.normal.array;
    assert.ok([...p, ...n].every(Number.isFinite), id); assert.ok(k.triangles < (id === 'cambroraster' ? 20000 : 13000), id); let lo = 9; for (let i = 2; i < p.length; i += 3) lo = Math.min(lo, p[i]); assert.ok(id === 'ovatiovermis' ? lo > -0.3 && lo < -0.1 : lo > -0.56 && lo < -0.45, `${id} ${lo}`); // that one stands up
  }
});

test('every point of these animals knows which way it faces, so none of it is drawn black', () => {
  for (const id of ['liangshanella', 'elrathina', 'banffia', 'nectocaris']) for (const detail of [1, 0.55]) { const n = buildFauna(id, detail).geometry().attributes.normal; let bad = 0; for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) bad++; assert.equal(bad, 0, id); }
});

test('Cambroraster has eight pairs of flaps, on the rings behind the first three', () => {
  const g = buildFauna('cambroraster').geometry(), axis = g.attributes.aAxis, pivot = g.attributes.aPivot, left = new Set<number>(), right = new Set<number>(); // only the flaps beat around z
  for (let i = 0; i < axis.count; i++) if (axis.getZ(i) === 1 && axis.getW(i) !== 0) (pivot.getX(i) > 0 ? left : right).add(pivot.getZ(i));
  assert.equal(left.size, 8); assert.deepEqual([...left].sort(), [...right].sort()); assert.ok(Math.max(...left) < -0.05);
  assert.ok(CREATURES.find((c) => c.id === 'cambroraster')!.known.some((n) => /last eight carried a pair of flaps/.test(n.text)));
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
test('a walking animal is stiff: a sponge at its nose turns it, one at its middle moves it, and it fits only where there is room', () => {
  const world = new Solids(); world.add(0, 0, [0, 0, 0, 1]); const at = (x: number, z: number, yaw = 0) => { const p = { x, z }, r = world.brace(p, yaw, 6.5, 2.7, -0.6, 1.1); return { ...p, ...r }; };
  const nose = at(-1.5, -5), middle = at(-2.5, 0); assert.ok(nose.hit && Math.abs(nose.yaw) > 0.05 && nose.yaw < 0); assert.ok(middle.hit && Math.abs(middle.yaw) < 0.02 && middle.x < -3.6); assert.ok(nose.fits && middle.fits);
  assert.equal(at(-4, 0).hit, false); assert.equal(at(0, -8).hit, false); assert.equal(world.brace({ x: 0, z: 0 }, 0, 6.5, 2.7, 1.5, 3).hit, false);
  const narrow = new Solids(); narrow.add(0, 0, [-2, 0, 0, 1, 2, 0, 0, 1]); assert.equal(narrow.brace({ x: 0, z: 0 }, 0, 6.5, 2.7, -0.6, 1.1, [], true).fits, false);
  // Something low enough is walked over, and only that.
  const small = [0, 0, 0, 1], big = [0, 0, 20, 1], low = new Solids(); low.add(0, 0, small); low.add(0, 20, big); const under = new Set([small]);
  assert.equal(low.brace({ x: 0, z: 0 }, 0, 6.5, 2.7, -0.6, 1.1, [], true, under).hit, false); assert.equal(low.brace({ x: 0, z: 20 }, 0, 6.5, 2.7, -0.6, 1.1, [], true, under).hit, true);
});

/** The sea draws on Math.random. Played out from a fixed seed, a run of bad luck cannot fail a test, and with it the publishing of the game. */
const fixedLuck = (t: { after(fn: () => void): void }, seed: number) => { const real = Math.random; Math.random = rng(seed); t.after(() => { Math.random = real; }); };
test('the mud raker, the herds and the jellyfish do what the players are told they do', (t) => {
  fixedLuck(t, 11);
  const flat = { height: () => 0, dig: () => {} } as any, sea = new Community(flat, [], new Solids(), undefined as any, () => {}, 0.55, 0.7), me = { x: 0, y: 1, z: 0 }; sea.gather(0, 0, 9, 50, 98);
  const raker = sea.loners.find((l) => l.id === 'cambroraster')!, bell = sea.loners.find((l) => l.id === 'burgessomedusa')!, bared: { x: number; z: number }[] = []; sea.onRake = (x, z) => { bared.push({ x, z }); assert.ok(Math.hypot(x - raker.x, z - raker.z) < raker.length * 1.2); };
  let low = 99, high = 0, murk = 0, crowd = 0;
  for (let i = 0; i < 60 * 180; i++) {
    sea.update(1 / 60, me, [], 9, 50, 98); low = Math.min(low, bell.y - bell.length * 0.5); high = Math.max(high, bell.y);
    assert.ok([raker.x, raker.y, raker.yaw, bell.x, bell.y].every(Number.isFinite) && Math.hypot(raker.x, raker.z) < 115 && Math.hypot(bell.x, bell.z) < 115);
    if (sea.murky({ x: raker.x - Math.sin(raker.yaw) * raker.length * 0.4, y: 1, z: raker.z - Math.cos(raker.yaw) * raker.length * 0.4 })) murk++;
    const herd = sea.swarms.find((s) => s.id === 'canadaspis')!.shoal.list[0]; if (sea.crowded(herd)) crowd++;
  }
  // One stretch of three minutes is a matter of luck, so this counts four of them.
  let raked = bared.length; for (const seed of [12, 13, 14]) { Math.random = rng(seed); const other = new Community(flat, [], new Solids(), undefined as any, () => {}, 0.55, 0.7); other.gather(0, 0, 9, 50, 98); other.onRake = () => { raked++; }; for (let i = 0; i < 60 * 180; i++) other.update(1 / 60, me, [], 9, 50, 98); }
  assert.ok(raked > 5 * 4, `raked ${raked}`); assert.ok(murk > 60 * 40, `murk ${murk}`); assert.ok(crowd > 60 * 60, `crowd ${crowd}`); assert.ok(low > -0.5 && high < 60, `${low} ${high}`);
  for (const o of sea.loners) if (o.id === bell.id && o !== bell) o.gone = 9; // the other one may have drifted next to it
  assert.equal(sea.stinging({ x: bell.x, y: bell.y - bell.length * 0.4, z: bell.z }, 0.5), bell); assert.equal(sea.stinging({ x: bell.x + 9, y: bell.y - bell.length * 0.4, z: bell.z }, 0.5), null); assert.equal(sea.stinging({ x: bell.x, y: bell.y + bell.length * 0.4, z: bell.z }, 0.5), null);
  assert.ok(ARMOURED.has('cambroraster') && !ARMOURED.has('canadaspis')); assert.ok(sea.bulky().length === sea.loners.filter((l) => l.gone <= 0 && (l.id === 'cambroraster' || l.id === 'burgessomedusa')).length);
});
test('Liangshanella keeps to the mud and to its patches, and Elrathina walks', (t) => {
  fixedLuck(t, 14);
  const flat = { height: () => 0, dig: () => {} } as any, sea = new Community(flat, [], new Solids(), undefined as any, () => {}, 0.55, 0.7), me = { x: 0, y: 1, z: 0 }; sea.gather(0, 0, 9, 50, 98);
  const tiny = sea.loners.filter((l) => l.id === 'liangshanella'), walkers = sea.loners.filter((l) => l.id === 'elrathina'), from = walkers.map((l) => ({ x: l.x, z: l.z })); assert.ok(tiny.length >= 40 && walkers.length > 2);
  for (const l of tiny) assert.ok(l.length > 0.066 && l.length < 0.425, `${l.length} cm`); for (const l of walkers) assert.ok(l.length > 1 && l.length <= 2.8);
  for (let i = 0; i < 60 * 60; i++) { sea.update(1 / 60, me, i > 1800 && i < 1900 ? [{ x: tiny[0].x + 1, y: 0, z: tiny[0].z, speed: 0, reach: 6 }] : [], 9, 50, 98); for (const l of tiny) assert.ok(l.held || l.gone > 0 || (l.y >= 0 && l.y < 0.3), `${l.y}`); for (const l of tiny) assert.ok(Number.isFinite(l.x + l.z + l.yaw)); } // one in somebody's mouth is off the mud, and so is where it was eaten
  for (const l of tiny) { const first = tiny[l.i - (l.i % 10)]; assert.ok(Math.hypot(l.x - first.x, l.z - first.z) < 26); }
  assert.ok(walkers.some((l, i) => Math.hypot(l.x - from[i].x, l.z - from[i].z) > 5)); assert.ok(ARMOURED.has('elrathina'));
});
test('Ovatiovermis stays on its sponge, feeds there, and folds flat when something comes close', (t) => {
  fixedLuck(t, 15);
  const stones: any[] = [], solids = new Solids(); for (let i = 0; i < 30; i++) { const a = i * 2.4, d = 14 + i, x = Math.cos(a) * d, z = Math.sin(a) * d; stones.push({ x, z, r: 1, wide: 1, h: 9, top: 9, slim: false }); solids.add(x, z, Array.from({ length: 10 }, (_, y) => [x, y, z, 0.95]).flat()); }
  const stem = (o: any, a: number, y: number) => ({ x: o.x + Math.sin(a), y, z: o.z + Math.cos(a) }) as any, sea = new Community({ height: () => 0, dig: () => {} } as any, stones, solids, stem, () => {}, 0.55, 0.7); sea.gather(0, 0, 9, 50, 98);
  const list = sea.loners.filter((l) => l.id === 'ovatiovermis'); assert.equal(list.length, 3); let feeds = 0; const me = { x: 0, y: 40, z: 0 };
  for (let i = 0; i < 30 * 200; i++) { sea.update(1 / 30, me, [], 9, 50, 98); for (const l of list) { if (l.gone > 0) continue; if (l.need.doing === 'feed') feeds++; const d = Math.min(...stones.map((o) => Math.hypot(o.x - l.x, o.z - l.z))); assert.ok(d > 1 && d < 3.2 && l.y > 1 && l.y < 10, `${d} ${l.y}`); } }
  assert.ok(feeds > 30 * 60, `${feeds}`); const l = list.find((q) => q.gone <= 0)!, open = l.act, up = l.pitch; for (let i = 0; i < 30; i++) sea.update(1 / 30, { x: l.x, y: l.y + 2, z: l.z }, [], 9, 50, 98);
  assert.ok(open < 0.7 && l.act > 0.95 && l.pitch < up - 0.15, `${open} ${l.act}`); assert.ok(!ARMOURED.has('ovatiovermis'));
});
test('Banffia keeps together on the mud, feeds there, and stops when something comes close', (t) => {
  fixedLuck(t, 21);
  const sea = new Community({ height: () => 0, dig: () => {} } as any, [], new Solids(), () => null, () => {}, 0.55, 0.7), me = { x: 0, y: 40, z: 0 }; sea.gather(0, 0, 9, 50, 98); const list = sea.loners.filter((l) => l.id === 'banffia'), from = list.map((l) => ({ x: l.x, z: l.z })); assert.equal(list.length, 6); let feeds = 0, wide = 0;
  for (let i = 0; i < 30 * 240; i++) { sea.update(1 / 30, me, [], 9, 50, 98); for (const l of list) { if (l.need.doing === 'feed') feeds++; assert.ok(l.y > 0.3 && l.y < 1, `${l.y}`); wide = Math.max(wide, Math.hypot(l.x - list[0].x, l.z - list[0].z)); } }
  assert.ok(feeds > 30 * 120, `${feeds}`); assert.ok(wide < 30, `${wide}`); assert.ok(list.some((l, i) => Math.hypot(l.x - from[i].x, l.z - from[i].z) > 4)); assert.ok(!ARMOURED.has('banffia'));
  const l = list[1]; for (let i = 0; i < 60; i++) sea.update(1 / 30, me, [{ x: l.x + 3, y: 1, z: l.z, speed: 20, reach: 8 }], 9, 50, 98); assert.ok(l.speed < 0.05, `${l.speed}`);
});
test('the mud raker is never stuck between sponges for long', (t) => {
  fixedLuck(t, 12);
  const r = rng(3), solids = new Solids(), stones: any[] = []; for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = 12 + r() * 86, x = Math.cos(a) * d, z = Math.sin(a) * d, k = 1 + r() * 2; stones.push({ x, z, r: k, wide: k + 1, top: 9 }); solids.add(x, z, Array.from({ length: 9 }, (_, y) => [x, y, z, k]).flat()); }
  const sea = new Community({ height: () => 0, dig: () => {} } as any, stones, solids, () => null, () => {}, 0.55, 0.7); sea.gather(0, 0, 9, 50, 98); const l = sea.loners.find((l) => l.id === 'cambroraster')!; let x = l.x, z = l.z, run = 0, worst = 0;
  for (let i = 0; i < 60 * 180; i++) { sea.update(1 / 60, { x: 0, y: 0, z: 0 }, [], 9, 50, 98); if (i % 120 === 0) { run = Math.hypot(l.x - x, l.z - z) < 1.5 ? run + 2 : 0; worst = Math.max(worst, run); x = l.x; z = l.z; } } assert.ok(worst < 20, `${worst} s`);
});
test('food survives a reload, and half of it survives a death', () => {
  const l = new Life(); l.eat(); l.eat(); l.eat(); assert.equal(new Life(JSON.parse(JSON.stringify(l.save()))).food, 3);
  l.die(); assert.equal(l.kept, 1); assert.equal(new Life(l.save()).food, 1); l.restart(); assert.equal(l.food, 1); assert.equal(l.kept, 1); l.restart(); assert.equal(l.food, 1);
  assert.equal(new Life({ stage: 0, food: 99 }).food, 4); assert.equal(new Life({ stage: 3, food: 5 }).food, 0); assert.equal(new Life({ stage: 1, eaten: 6 }).food, 0);
});

test('dying again and again at one size buys a longer safe start, until it grows', () => {
  const l = new Life(), again = () => { l.die(); l.restart(); return l.grace; };
  assert.equal(again(), 12); assert.equal(again(), 22); for (let i = 0; i < 9; i++) again(); assert.equal(l.grace, 52);
  while (!l.ready) l.eat(); assert.ok(l.grow()); assert.equal(again(), 12);
});
