import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoneHunt, Finds, PULL } from '../src/game/bones.ts';
import { GREENLAND_HUNTS } from '../src/data/greenland-bones.ts';
import { FULL, LOW, plain } from '../src/game/river-plain.ts';

const [first, second] = GREENLAND_HUNTS, at = (h: BoneHunt, id: string, L = 100) => { const b = h.hunt.bones.find((x) => x.id === id)!; return { x: b.x + L * 0.4, y: 0, z: b.z, yaw: 0, L }; };
/** Presses for so many seconds, `every` seconds apart. */
const press = (h: BoneHunt, me: ReturnType<typeof at>, seconds: number, every: number) => { let since = 9; for (let t = 0; t < seconds; t += 1 / 30) { since += 1 / 30; const now = since >= every; if (now) since = 0; h.update(1 / 30, me, now); } };

test('a piece comes free after a few pulls, and hurrying does not help', () => {
  const calm = new BoneHunt(first), b = first.bones[0]; press(calm, at(calm, b.id), 0.6 * b.pulls, 0.6); assert.ok(calm.found.has(b.id)); assert.equal(calm.news.filter((n) => n.what === 'free').length, 1);
  const hasty = new BoneHunt(first); press(hasty, at(hasty, b.id), PULL * (b.pulls - 1) - 0.05, 1 / 30); assert.ok(!hasty.found.has(b.id)); assert.ok((hasty.loose.get(b.id) ?? 0) > 0);
});
test('nothing moves from too far away, and a piece that is left alone sinks back', () => {
  const h = new BoneHunt(first), b = first.bones[0], far = { ...at(h, b.id), x: b.x + 90 }; press(h, far, 5, 0.5); assert.equal(h.found.size, 0); assert.equal(h.loose.size, 0);
  press(h, at(h, b.id), 0.1, 0.5); assert.ok(h.loose.get(b.id)); press(h, far, 12, 99); h.update(1 / 30, { ...far, x: 9e3 }, false); for (let i = 0; i < 400; i++) h.update(1 / 30, { ...far, x: 9e3 }, false); assert.equal(h.loose.size, 0);
});
test('the last piece completes the animal, once, and the next life opens for good', () => {
  const finds = new Finds(GREENLAND_HUNTS); assert.equal(finds.after('ichthyostega'), first); assert.equal(finds.after('acanthostega'), second); assert.equal(finds.after('eusthenodon'), null); assert.ok(!finds.complete('acanthostega')); assert.ok(finds.complete('ichthyostega'), 'one without bones to find is always open');
  const h = finds.begin(first); for (const b of first.bones) press(h, at(h, b.id), 5, 0.5); assert.ok(h.done); assert.equal(h.news.filter((n) => n.what === 'whole').length, 1); finds.note(h); assert.ok(finds.complete('acanthostega')); assert.equal(finds.after('ichthyostega'), null);
});
test('what was found is saved, and a broken save does no harm', () => {
  const finds = new Finds(GREENLAND_HUNTS), h = finds.begin(first); press(h, at(h, 'ribs'), 5, 0.5); finds.note(h); const back = new Finds(GREENLAND_HUNTS, JSON.parse(JSON.stringify(finds.save()))); assert.equal(back.of('acanthostega')!.have, 1); assert.ok(back.begin(first).found.has('ribs'));
  for (const bad of [null, 3, 'x', [], { acanthostega: 5 }, { acanthostega: ['ribs', 4, 'wing'], other: ['a'] }]) { const f = new Finds(GREENLAND_HUNTS, bad); assert.ok(f.of('acanthostega')!.have <= 1); assert.ok(!f.begin(first).done); }
});
test('every piece lies where its finder can get at it, apart from the others, with a source', () => {
  for (const h of GREENLAND_HUNTS) for (const b of h.bones) {
    const depth = (h === first ? LOW : FULL) - plain(b.x, b.z); assert.ok(h === first ? depth > -40 && depth < 60 : depth > 25 && depth < 110, `${h.of} ${b.id}: ${depth.toFixed(0)} cm deep`);
    assert.match(b.source[1], /^https:\/\//); for (const o of h.bones) if (o !== b) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) > 200, `${b.id} and ${o.id}`);
  }
});
