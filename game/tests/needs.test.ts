import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { rng } from '../src/core/noise.ts';
import { Need, Pasture, type Diet, type Quarry } from '../src/game/needs.ts';
import { Appetite } from '../src/game/hunting.ts';
import { Hunter } from '../src/game/hunter.ts';
import { Solids } from '../src/world/solid.ts';
import { ARMOURED, Community } from '../src/world/community.ts';
import { Dwellers } from '../src/world/dwellers.ts';
import { Tinies } from '../src/world/tinies.ts';
import { Residents } from '../src/world/residents.ts';
import { Storm } from '../src/world/storm.ts';

const flat = { height: () => 0, dig: () => {} } as any, GRAZE: Diet = { lasts: 60, fills: 10, range: 40, wakes: 200, rests: 10 };
/** The chance used all over the game, but the same every time. */
const luck = (t: { after: (f: () => void) => void }, seed: number) => { const was = Math.random; Math.random = rng(seed); t.after(() => { Math.random = was; }); };

test('food is used up where animals feed, comes back, and scraps draw them in', () => {
  const p = new Pasture(5, 40, 60); let x = 0; while (p.at(x, 0) < 0.8) x += 5; assert.equal(p.at(x, 0), new Pasture(5, 40, 60).at(x, 0));
  let got = 0; for (let i = 0; i < 40; i++) got += p.eat(x, 0, 0.1); assert.ok(got > 0.75 && got <= 1.01 && p.at(x, 0) < 0.01); for (let i = 0; i < 61; i++) p.update(1); assert.ok(p.at(x, 0) > 0.75);
  p.eat(x, 0, 0.5); p.renew(); assert.ok(p.at(x, 0) > 0.75); let poor = 0; while (p.at(poor, 0) > 0) poor += 5; p.drop(poor, 0, 2); assert.equal(p.at(poor, 0), 1); const to = p.best({ x: poor + 8, z: 0 }, 30, rng(1)); assert.ok(Math.hypot(to.x - poor, to.z) < 3); for (let i = 0; i < 60; i++) p.update(1); assert.equal(p.at(poor, 0), 0);
});
test('a grazer seeks food, feeds, moves on and rests, and does not starve', () => {
  for (let s = 1; s < 8; s++) {
    const r = rng(s), n = new Need(r), p = { x: r() * 200, y: 0, z: 0 }, w = { pasture: new Pasture(5, 40) }, spent: Record<string, number> = {}; let hungry = 0;
    for (let i = 0; i < 60 * 900; i++) { n.update(1 / 60, p, GRAZE, w); spent[n.doing] = (spent[n.doing] ?? 0) + 1 / 60; if (n.full < 0.05) hungry += 1 / 60; if (n.doing === 'seek') { const a = Math.atan2(n.goal!.x - p.x, n.goal!.z - p.z); p.x += Math.sin(a) * 3 / 60; p.z += Math.cos(a) * 3 / 60; } }
    assert.ok(spent.seek > 20 && spent.feed > 60 && spent.rest > 8 && spent.roam > 60, JSON.stringify(spent)); assert.ok(hungry < 90, `seed ${s}: ${hungry}`);
  }
});
test('a hungry animal hunts, eats what it catches, and lets go of it when it is frightened', () => {
  const n = new Need(rng(2)), prey: Quarry = { id: 'a', x: 3, y: 0, z: 0, length: 1 }, diet: Diet = { ...GRAZE, range: 0, hunts: ['a'], sight: 10, chase: 5 }, w = { pasture: new Pasture(5, 40), quarry: () => (prey.held ? null : prey), there: () => true }, me = { x: 0, y: 0, z: 0 };
  n.full = 0.3; n.fresh = 1; n.timer = 0; n.update(0.1, me, diet, w); assert.equal(n.doing, 'hunt'); n.seize(); assert.ok(prey.held && n.doing === 'eat'); assert.equal(n.startle(), prey); prey.held = false; assert.equal(n.doing, 'roam');
  n.timer = 0; n.update(0.1, me, diet, w); assert.equal(n.doing, 'hunt'); n.seize(); let eaten = null; const before = n.full; for (let i = 0; i < 30 && !eaten; i++) eaten = n.update(0.1, me, diet, w); assert.equal(eaten, prey); assert.ok(n.full > before + 0.4); prey.held = false;
  n.full = 0.3; n.timer = 0; n.update(0.1, me, diet, w); for (let i = 0; i < 60 && n.doing === 'hunt'; i++) n.update(0.1, me, diet, w); assert.equal(n.missed, 1);
});
test('a walking hunter goes for the player first, and for somebody else once the player hides', () => {
  type Dish = { x: number; z: number; length: number }; const as = (t: Dish) => ({ ...t, altitude: 0, speed: 1, digging: false, hidden: false, soft: false, wanted: true });
  let first = 0, turned = 0, back = 0;
  for (let s = 1; s < 21; s++) {
    const r = rng(s), mind = new Hunter(r), me = { x: 0, z: 0, yaw: 0, half: 6, radius: 3 }, app = new Appetite<Dish>(r), dish = { x: 14, z: 12, length: 3 }, you = { x: -24, z: 5, altitude: 0, length: 6, speed: 4, digging: false, hidden: false, soft: false, wanted: true };
    let mood = '', phase = 0, t = 0; mind.begin(0, 0);
    for (let i = 0; i < 60 * 150 && phase < 3; i++) {
      const o = mind.update(1 / 60, me, app.aim(1 / 60, mind, me, you, () => dish, () => true, as), []), v = o.run ? 7 : 3; if (o.x || o.z) { me.yaw = Math.atan2(o.x, o.z); me.x += o.x * v / 60; me.z += o.z * v / 60; } t += 1 / 60;
      if (mind.mood !== mood && mind.mood === 'notice') { if (phase === 0) { if (!app.other) first++; you.hidden = true; phase = 1; t = 0; } else if (phase === 1) { if (app.other) turned++; if (t < 60) phase = 2; } else if (!app.other) { back++; phase = 3; } } mood = mind.mood;
      if (phase === 2 && app.meal) you.hidden = false; if (o.strike && app.after) app.bite(mind); app.chew(1 / 60);
    }
  }
  assert.ok(first >= 19, `player first ${first}`); assert.ok(turned >= 18, `turned to others ${turned}`); assert.ok(back >= 15, `came back ${back}`);
});
test('an eating hunter has no eyes for the player, and lets its meal go when it is put elsewhere', () => {
  const a = new Appetite<{ x: number; z: number; length: number }>(rng(3)), mind = new Hunter(rng(3)), t = { x: 1, z: 1, length: 2 }, you = { x: 3, z: 0, altitude: 0, length: 6, speed: 4, digging: false, hidden: false, soft: false, wanted: true };
  a.after = t; assert.equal(a.bite(mind), t); assert.equal(a.aim(0.1, mind, { x: 0, z: 0 }, you, () => null, () => true, () => you).wanted, false); assert.equal(a.reset(), t); assert.equal(a.meal, null); assert.equal(a.other, false);
});

const busy = (list: { need: Need<any> }[], spent: Record<string, number>) => { for (const l of list) spent[l.need.doing] = (spent[l.need.doing] ?? 0) + 1; };
test('in the Burgess Shale the others feed, rest and catch each other', (t) => {
  luck(t, 5); const sea = new Community(flat, [], new Solids(), undefined as any, () => {}, 0.55, 0.7), me = { x: 0, y: 1, z: 0 }, spent = {} as Record<string, number>; sea.gather(0, 0, 9, 50, 98);
  for (let i = 0; i < 30 * 240; i++) { sea.update(1 / 30, me, [], 9, 50, 98); if (i % 30 === 0) busy(sea.loners, spent); } for (const l of sea.loners) assert.ok(Number.isFinite(l.x + l.y + l.z));
  for (const d of ['roam', 'seek', 'feed', 'rest', 'eat']) assert.ok(spent[d] > 5, `${d}: ${JSON.stringify(spent)}`); assert.ok(sea.loners.reduce((n, l) => n + l.need.caught, 0) > 3);
});
test('Nectocaris swims clear of the mud, hunts small prey and catches some', (t) => {
  luck(t, 8); const sea = new Community(flat, [], new Solids(), undefined as any, () => {}, 0.55, 0.7), me = { x: 0, y: 1, z: 0 }; sea.gather(0, 0, 9, 50, 98); const list = sea.loners.filter((l) => l.id === 'nectocaris'); assert.equal(list.length, 3); let hunts = 0, high = 0, n = 0;
  for (let i = 0; i < 30 * 240; i++) { sea.update(1 / 30, me, [], 9, 50, 98); for (const l of list) if (l.gone <= 0) { assert.ok(l.y > 0.3); if (l.need.doing === 'hunt') hunts++; else if (l.need.doing === 'roam') { n++; high += l.y; } } }
  assert.ok(hunts > 30 && high / n > 3 && list.reduce((s, l) => s + l.need.caught, 0) > 2, `${hunts}, ${high / n}, ${list.map((l) => l.need.caught)}`); assert.ok(!ARMOURED.has('nectocaris'));
});
test('in China they feed and hunt, but do not empty the sea', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1), me = new THREE.Vector3(-170, 5, 0), spent = {} as Record<string, number>; sea.gather(-170, 0, 9, 120, 700); let gone = 0, n = 0;
  for (let i = 0; i < 30 * 240; i++) { sea.update(1 / 30, me, [], 9, 120, 700); if (i % 30 === 0) { busy(sea.list, spent); const k = sea.list.filter((l) => l.id === 'kunmingella'); gone += k.filter((l) => l.gone > 0).length; n += k.length; } } for (const l of sea.list) assert.ok(Number.isFinite(l.x + l.y + l.z));
  assert.ok(spent.feed > 20 && spent.rest > 5); const caught = sea.list.reduce((s, l) => s + l.need.caught, 0); assert.ok(caught > 2, `${caught}`); assert.ok(gone / n < 0.35, `${gone / n}`);
});
test('Herpetogaster stands in clumps, feeds from the current, and pulls itself down when something comes close', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1), me = new THREE.Vector3(0, 5, 0); sea.gather(0, 0, 9, 120, 700); const list = sea.list.filter((t) => t.id === 'herpetogaster'); assert.equal(list.length, 15); let feeds = 0, near = 0, n = 0; const at = list.map((t) => ({ x: t.x, z: t.z }));
  for (let i = 0; i < 30 * 200; i++) { sea.update(1 / 30, me, [], 9, 120, 700); for (const t of list) if (t.gone <= 0 && t.need.doing === 'feed') feeds++; }
  assert.ok(feeds > 30 * 200, `${feeds}`); list.forEach((t, i) => { if (t.gone > 0) return; n++; assert.ok(t.x === at[i].x && t.z === at[i].z); if (list.some((o) => o !== t && o.gone <= 0 && Math.hypot(o.x - t.x, o.z - t.z) < 7)) near++; }); assert.ok(n >= 12 && near >= n * 0.7, `${near} of ${n}`);
  const t = list.find((t) => t.gone <= 0)!; t.need.doing = 'feed'; const high = t.y; for (let i = 0; i < 30; i++) sea.update(1 / 30, me, [{ x: t.x + 1, y: t.y, z: t.z, speed: 9, reach: 6 }], 9, 120, 700); assert.ok(t.act > 0.95 && t.y < high, `${t.act}`);
});
test('Vetulicola comes down to the mud to feed, and Microdictyon walks to what is left of a meal', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1), me = new THREE.Vector3(0, 5, 0); sea.gather(0, 0, 9, 120, 700); const V = sea.list.filter((t) => t.id === 'vetulicola'), M = sea.list.filter((t) => t.id === 'microdictyon'); assert.equal(V.length, 7); assert.equal(M.length, 5);
  let low = 0, feeds = 0, high = 0, swims = 0; for (let i = 0; i < 30 * 200; i++) { sea.update(1 / 30, me, [], 9, 120, 700); for (const t of V) if (t.gone <= 0) { if (t.need.doing === 'feed') { feeds++; low += t.y; } else { swims++; high += t.y; } } for (const t of M) if (t.gone <= 0) assert.ok(Math.abs(t.y - t.length * 0.125) < 0.6, `${t.y} for ${t.length}`); }
  assert.ok(feeds > 300 && low / feeds < high / swims * 0.75, `${feeds}: ${low / feeds} against ${high / swims}`);
  const t = M.find((t) => t.gone <= 0)!, x = t.x + 12, z = t.z; t.need.reset(); t.need.full = 0.2; sea.pasture.drop(x, z, 2); let near = 99, ate = false; for (let i = 0; i < 30 * 45; i++) { if (i === 30 * 20) sea.pasture.drop(x, z, 2); sea.update(1 / 30, me, [], 9, 120, 700); near = Math.min(near, Math.hypot(t.x - x, t.z - z)); if (t.need.doing === 'feed' && Math.hypot(t.x - x, t.z - z) < 5) ate = true; }
  assert.ok(ate, `came within ${near}, ${t.need.doing}`);
});
test('in Sweden they feed in the fluff, and one that is caught stays caught', () => {
  const sea = new Tinies(flat, new Solids(), 1200, 0.6, 1), me = new THREE.Vector3(0, 25, 0), spent = {} as Record<string, number>; sea.gather(0, 0, 14, 200);
  for (let i = 0; i < 30 * 240; i++) { sea.update(1 / 30, me, [], 14, 200, { x: 0, z: 0 }); if (i % 30 === 0) busy(sea.list, spent); } assert.ok(spent.seek > 20 && spent.feed > 40 && spent.rest > 5, JSON.stringify(spent));
  const t = sea.quarry(1, 60, me, 500)!; assert.ok(t); sea.hold(t, { x: 5, y: 30, z: 5 }, 1, 0); sea.update(1 / 30, me, [], 14, 200, { x: 0, z: 0 }); assert.ok(t.held && t.x === 5 && t.y === 30); assert.notEqual(sea.quarry(1, 60, me, 500), t); sea.take(t); assert.ok(!t.held && t.gone > 0);
});
test('Flexicalymene feeds, and does not always roll up in time', () => {
  let shut = 0; for (let s = 1; s <= 40; s++) { const r = new Residents(flat, [], [], new Storm(rng(s)), 1500, 1, rng(s)), me = { x: 0, z: 0, yaw: 0, length: 15, speed: 0, digging: false }; r.gather(me); const b = r.bugs[0], spent = {} as Record<string, number>; if (s < 4) { for (let i = 0; i < 60 * 240; i++) { r.update(1 / 60, me, [], true); if (i % 60 === 0) busy(r.bugs, spent); } assert.ok(spent.feed > 5, JSON.stringify(spent)); } Object.assign(b, { x: 30, z: 0, act: 0, ball: false, pinned: false, alarm: 0 }); for (let i = 0; i < 24; i++) r.update(1 / 60, me, [{ x: 31, z: 0, length: 25 }], true); if (b.ball) shut++; }
  assert.ok(shut > 5 && shut < 38, `${shut} of 40`);
});
