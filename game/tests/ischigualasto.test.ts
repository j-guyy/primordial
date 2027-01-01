import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { PLAIN_LIFE } from '../src/data/ischigualasto.ts';
import type { Wish } from '../src/game/herrerasaurus.ts';
import { PANS, plain } from '../src/game/ischigualasto.ts';
import { near, Plain, type Me } from '../src/game/open-plain.ts';
import { jointed, mat, rosette, shrub, stalks, tuft } from '../src/world/plain-plants.ts';
import { CAREFUL, CARELESS, CLUMSY, play } from './plain-player.ts';

const press = (o: Partial<Wish>): Wish => ({ x: 0, z: 1, run: false, low: false, bite: false, hold: false, ...o });
const nobody = (): Me => ({ x: 1e5, z: 1e5, y: 0, yaw: 0, L: 62, speed: 0, low: 0, hidden: false, safe: true } as Me);

test('a careful life grows up, in no hurry and without long dull stretches', () => {
  for (const s of [1, 2, 3]) { const q = play(CAREFUL, 600, s * 13); assert.equal(q.grew.length, 2, `seed ${s}`); assert.ok(q.time > 90, `not over at once: ${q.time} s`); assert.ok(q.dull < 90, `seed ${s}: nothing happened for ${q.dull} s`); assert.ok(q.deaths.length < 2, q.deaths.join(' ')); }
});
test('poor aim or no care still leaves the nest behind', () => { for (const how of [CLUMSY, CARELESS]) assert.ok(play(how, 300, 13, 0, 1).grew.length === 1); });
test('pressing keys without looking never grows up', () => {
  const keys: Record<string, (t: number) => Wish> = { hold: () => press({ bite: true, hold: true }), run: () => press({ run: true, bite: true, hold: true }), mash: (t) => press({ x: Math.sin(Math.floor(t * 2) * 2.4), z: Math.cos(Math.floor(t * 2) * 2.4), bite: Math.floor(t * 6) % 2 === 0 }), idle: () => press({ z: 0 }) };
  for (const [name, k] of Object.entries(keys)) assert.ok(play(CAREFUL, 240, 13, 0, 2, k).grew.length < 2, name);
});
test('somebody who never drinks dies of thirst', () => { const q = play(CAREFUL, 400, 13, 2, 3, () => press({ z: 0 })); assert.ok(q.deaths.length > 0); });
test('a life opens with an insect in sight', () => { const P = new Plain(3), me = { ...nobody(), x: PANS[0].x + PANS[0].r * 1.25, z: PANS[0].z }; P.fresh(0); me.yaw = P.serve(me); const b = P.bugs.filter((q) => !q.gone); assert.ok(b.length > 0); assert.ok(near(b[0], me) < 400); assert.ok(Math.abs(Math.sin(Math.atan2(b[0].x - me.x, b[0].z - me.z) - me.yaw)) < 0.01); });
test('without anybody to play, pools dry up, rain fills others, and the herds move on', () => {
  const P = new Plain(5), me = nobody(), were = P.groups.map((g) => g.pan), low = PANS.map(() => 1), high = PANS.map(() => 0), moved = new Set<number>();
  for (let t = 0; t < 900; t += 1 / 15) { P.update(1 / 15, me, 0); P.full.forEach((f, i) => { low[i] = Math.min(low[i], f); high[i] = Math.max(high[i], f); }); P.groups.forEach((g, i) => { if (g.pan !== were[i]) moved.add(i); }); }
  assert.ok(low.filter((v, i) => v < 0.1 && high[i] > 0.5).length >= 2, 'pools come and go'); assert.ok(moved.size >= P.groups.length / 2, `${moved.size} herds moved`); assert.ok(P.full.some((f) => f > 0.1), 'there is water somewhere'); for (const w of P.walkers) assert.ok(Number.isFinite(w.x + w.z));
});
test('the ground has no cliffs', () => { for (let x = -12000; x < 12000; x += 700) for (let z = -12000; z < 12000; z += 700) assert.ok(Math.abs(plain(x, z) - plain(x + 20, z)) < 20, `${x} ${z}`); });
test('every entry says what fossils show and what is a guess, with sources', () => {
  for (const c of PLAIN_LIFE) { assert.ok(c.known.length >= 2 && c.lived.length >= 2, c.id); for (const n of c.known) assert.ok(n.evidence !== 'guess' && n.source, `${c.id}: ${n.text}`); assert.ok([...c.lived, ...c.known].some((n) => n.evidence === 'guess'), c.id); }
});
test('plants are whole, with sound normals, on both settings', () => {
  for (const detail of [0.34, 1]) for (const [id, make] of Object.entries({ jointed, mat, rosette, shrub, stalks, tuft })) { const g = make(new Kit(detail), 3).geometry(), p = g.getAttribute('position'), n = g.getAttribute('normal'); let bad = 0; assert.ok(p.count > 20, id); for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)), id); if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) bad++; } assert.ok(bad <= p.count * 0.01, `${id}: ${bad} of ${p.count}`); }
});
