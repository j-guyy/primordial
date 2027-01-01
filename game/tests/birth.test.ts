import assert from 'node:assert/strict';
import test from 'node:test';
import { rng } from '../src/core/noise.ts';
import { Birth, BROOD, CALM, Grazers, NIP, Suitor } from '../src/game/birth.ts';
import { bed, HIGH, layOut } from '../src/game/tide.ts';

const DT = 1 / 60, wall = layOut();
/** Plays a birth with a rule for when to push. `late` is how slowly the player reacts. */
const bear = (seed: number, push: (b: Birth, t: number) => boolean, late = 0.35, max = 240) => { const b = new Birth(rng(seed)), lag: boolean[] = []; let t = 0, seen = 0; for (; t < max && !b.done; t += DT) { lag.push(push(b, t)); const now = lag.length > late / DT ? lag.shift()! : false; if (b.update(DT, now) === 'spotted') seen++; } return { t, seen, born: b.born, done: b.done }; };

test('a mother who rests and keeps still under the eye bears all three in about a minute, unseen', () => { for (let s = 0; s < 12; s++) { const r = bear(s, (b) => b.gaze === 'away' && !b.spent); assert.ok(r.done && r.t > 25 && r.t < 110, `${r.t}`); assert.equal(r.seen, 0); } });
test('holding the key, hammering it or doing nothing does not get through a birth unseen', () => { for (let s = 0; s < 8; s++) { assert.ok(bear(s, () => true).seen >= 3); assert.ok(bear(s, (_, t) => t % 0.4 < 0.28).seen >= 2); assert.equal(bear(s, () => false).born, 0); } assert.equal(BROOD, 3); });
test('tiny snails clamp down in front of a rush and not in front of a glide', () => { const g = new Grazers(wall, 34, rng(3)), me = wall.thickets[0]; g.gather(me); const one = g.list.find((x) => x.home)!, at = { x: one.x, y: one.y, z: one.z + 5 }; for (let i = 0; i < 30; i++) g.update(DT, at, CALM * 0.8, at); assert.ok(g.closest(at, 6)); for (let i = 0; i < 30; i++) g.update(DT, at, 1, at); assert.ok(one.out < 0.3); assert.notEqual(g.closest(at, NIP), one); });
test('every newborn finds plenty of snails around its thicket', () => { const g = new Grazers(wall, 34, rng(5)); g.gather(wall.thickets[0]); assert.ok(g.list.filter((x) => x.home).length > 20); });
test('a male accepts whoever keeps to his side, and never one who swims straight on or hangs about', () => {
  const pair = (how: 'side' | 'straight' | 'still') => { const m = new Suitor(rng(4)), me = { x: 0, y: 0, z: 0, yaw: Math.PI / 2, speed: 30 }; m.place(0, -300); Object.assign(me, { x: m.x - 20, y: m.y, z: m.z + 8 }); let t = 0; for (; t < 200 && !m.done; t += DT) { m.update(DT, me, -300); if (how === 'side') { const k = 1 - Math.exp(-2 * DT); me.x += (m.x - me.x) * k; me.y += (m.y - me.y) * k; me.z += (m.z + 12 - me.z) * k; me.yaw += (m.yaw - me.yaw) * k; } else if (how === 'straight') me.x = ((me.x + 50 * DT + 700) % 1400) - 700; } return { t, done: m.done }; };
  const r = pair('side'); assert.ok(r.done && r.t < 70, `${r.t}`); assert.ok(!pair('straight').done); assert.ok(!pair('still').done);
});
test('open thickets stand above the highest reach of the poison, have room in the middle and let a grown fish in', () => { const open = wall.thickets.filter((t) => t.ways === 'wide'); assert.ok(open.length >= 4, `${open.length}`); for (const t of open) { assert.ok(bed(t.x, t.z) > HIGH + 15, `${bed(t.x, t.z)}`); const own = wall.colonies.filter((c) => Math.hypot(c.x - t.x, c.z - t.z) < t.r); assert.ok(own.length >= 6, `${own.length} stems`); assert.ok(own.every((c) => Math.hypot(c.x - t.x, c.z - t.z) > c.r + 6)); } assert.ok(wall.nooks.length >= 5, `${wall.nooks.length}`); });
