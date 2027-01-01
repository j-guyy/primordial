import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { REEF_FOLK } from '../src/creature/south-china.ts';
import { rng } from '../src/core/noise.ts';
import { REEF_ANIMALS } from '../src/data/south-china.ts';
import { aside, bed, Coils, CTENACANTH, EDGE, gape, layOut, RIVAL, solid, SOFT, START } from '../src/game/reef-edge.ts';
import { PERMIAN } from '../src/world/south-china-reef.ts';
import { live } from './cutter-player.ts';

const reef = layOut();

test('a careful life goes from pup to the end of its last day, and pressing keys without looking never does', () => {
  for (const s of [1, 2]) { const q = live('careful', s); assert.equal(q.stage, 4, `seed ${s}`); assert.ok(q.t > 120, `not over at once: ${q.t} s`); assert.ok(q.deaths <= 1, `seed ${s}`); }
  for (const how of ['hold', 'mash', 'idle'] as const) { assert.equal(live(how, 1, 100).stage, 0, how); assert.equal(live(how, 1, 100, 3).stage, 3, `${how} on the last day`); }
});
test('poor aim is slower but gets there, and ignoring what hunts costs bites', () => { assert.equal(live('clumsy', 1).stage, 4); assert.ok([1, 2, 3].reduce((n, s) => n + live('careless', s).bites, 0) > 0); });
test('the open side lets the teeth in, and the shell throws them off, and then its open side faces whoever has swum past', () => {
  for (const [turn, want] of [[0, 'clean'], [Math.PI, 'bump']] as const) {
    const C = new Coils(rng(4)); C.gather(START, false, reef.groves, 0); const c = C.list.find((o) => o.state !== 'gone')!, a = c.yaw + turn, me = { x: c.x + Math.sin(a) * 60, y: c.y, z: c.z + Math.cos(a) * 60 };
    assert.equal(aside(c, me) < gape(), want === 'clean'); assert.equal(C.strike(c, me), want); if (want === 'clean') { assert.equal(c.state, 'gone'); continue; }
    for (let t = 0; t < 1.6; t += 1 / 30) C.update(1 / 30, null, t, reef.groves); const past = { x: c.x - Math.sin(a) * 60, z: c.z - Math.cos(a) * 60 }; assert.ok(aside(c, past) < gape(), 'its open side waits for a hunter that has swum past');
  }
});
test('the tall sponges stand apart from the start, with ways in that only a slim swimmer fits', () => {
  assert.ok(reef.groves.length >= 3); for (const g of reef.groves) { assert.ok(Math.hypot(g.x - START.x, g.z - START.z) > g.r + 60); assert.ok(Math.hypot(g.x, g.z) < EDGE); } assert.ok(CTENACANTH.length > RIVAL.length);
});
test('nothing hard stands where a life begins', () => { const y = bed(START.x, START.z) + 45; for (const c of reef.colonies) { if (SOFT.has(c.form)) continue; const s = solid(c); for (let i = 0; i < s.length; i += 4) assert.ok(Math.hypot(s[i] - START.x, s[i + 1] - y, s[i + 2] - START.z) > s[i + 3] + 20, `${c.form} at ${c.x | 0} ${c.z | 0}`); } });
test('every entry says what fossils show and what is a guess, with sources', () => {
  for (const c of REEF_ANIMALS) { assert.ok(c.known.length >= 2 && c.lived.length >= 2, c.id); for (const n of c.known) assert.ok(n.evidence !== 'guess' && n.source, `${c.id}: ${n.text}`); assert.ok(c.lived.some((n) => n.evidence === 'guess'), c.id); assert.ok(REEF_FOLK[c.id] || ['claraia', 'sphinctozoan', 'permianlily', 'permianlamp', 'fenestrate'].includes(c.id), `${c.id} has a body`); }
});
test('animals and sponges are whole, with sound normals, on both settings', () => {
  const whole = (id: string, g: { getAttribute(n: string): any }) => { const p = g.getAttribute('position'), n = g.getAttribute('normal'); assert.ok(p.count > 30, id); let bad = 0; for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)), id); if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) bad++; } assert.ok(bad <= p.count * 0.01, `${id}: ${bad} of ${p.count}`); };
  for (const detail of [0.34, 1]) for (const [id, m] of Object.entries(REEF_FOLK)) whole(id, m.build(new Kit(detail)).geometry());
  for (const fine of [0, 1]) for (const [id, make] of Object.entries(PERMIAN)) whole(id, make(3, fine));
});
