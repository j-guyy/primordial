import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../src/creature/kit.ts';
import { ballweed, beds, brushweed, Garden, needledisc, netweed, ON_SHOW, shaped, sheetmound, stalklily, thornbag, threadweed, tubebush, finsponge } from '../src/world/garden.ts';
import * as pages from '../src/data/rooted.ts';

const ROOTED = Object.values(pages).filter((c): c is any => typeof c === 'object' && 'id' in c);
const SHAPES = { threadweed, netweed, ballweed, brushweed, stalklily, finsponge, needledisc, tubebush, sheetmound, thornbag: (k: Kit, s: number) => thornbag(k, s, 0.115, 0.045) };

test('every plant stands on the mud, is about one unit tall or wide, and stays cheap to draw', () => {
  for (const [name, make] of Object.entries(SHAPES)) for (const detail of [0.5, 1]) for (const seed of [1, 2, 3]) {
    const g = make(new Kit(detail), seed).geometry(), a = g.attributes.position.array; assert.ok(a.every(Number.isFinite), name); g.computeBoundingBox(); const b = g.boundingBox!;
    assert.ok(b.min.y < 0.12 && b.min.y > -0.5, `${name} floats or sinks: ${b.min.y}`); const big = Math.max(b.max.x - b.min.x, b.max.y, b.max.z - b.min.z); assert.ok(big > 0.6 && big < 2.4, `${name}: ${big}`);
    assert.ok(g.index!.count / 3 < (detail < 0.7 ? 5000 : 14000), `${name}: ${g.index!.count / 3} triangles`);
  }
});
test('a bed is the same every time, keeps to its sizes and stays off forbidden ground', () => {
  const o = { clumps: 60, each: [2, 6] as [number, number], apart: 5, size: [2, 7] as [number, number], at: (r: () => number): [number, number] => [r() * 200 - 100, r() * 200 - 100], ok: (x: number, z: number) => Math.hypot(x, z) > 40 }, a = beds(9, o);
  assert.deepEqual(a, beds(9, o)); assert.ok(a.length > 60); for (const s of a) assert.ok(s.size >= 2 && s.size <= 7 && Math.hypot(s.x, s.z) > 40);
});
test('the database hears only of plants that are near and have a page', () => {
  const garden = new Garden({ height: () => 3 } as any); (garden as any).named.push({ id: 'cyclocrinites', spots: [{ x: 1, z: 1, size: 2 }, { x: 90, z: 0, size: 2 }] });
  assert.deepEqual([...garden.near({ x: 0, z: 0 }, 20)], [{ id: 'cyclocrinites', x: 1, y: 3.4, z: 1, length: 2 }]);
});
test('each plant with a page has a model, and its page says what is known and what is a guess', () => {
  assert.equal(ROOTED.length, 21); for (const c of ROOTED) { assert.ok(ON_SHOW[c.id] || ['vauxia', 'hazelia', 'canadachoia', 'marpolia', 'batostoma', 'cyphotrypa', 'grewingkia', 'glyptocrinus', 'oscillatoriopsis', 'fezouatatube'].includes(c.id), c.id); assert.ok([...c.lived, ...c.known].some((f: any) => f.evidence === 'fossil') && [...c.lived, ...c.known].some((f: any) => f.evidence !== 'fossil'), c.id); }
});
test('a shape that is planted twice keeps a list of sizes for each planting', () => {
  const shape = shaped(threadweed(new Kit(0.3), 1)), g = new Garden({ height: () => 0 } as any), spot = (x: number) => ({ x, z: 0, size: 5, yaw: 0, tilt: 0, sink: 0 }); g.add([shape], {} as any, 15, [spot(0)]).add([shape], {} as any, 10, [spot(9)]);
  const [a, b] = g.group.children as any[]; assert.equal(a.geometry.attributes.grow.count, 15); assert.equal(b.geometry.attributes.grow.count, 10);
});
