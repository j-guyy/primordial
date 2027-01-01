import assert from 'node:assert/strict';
import { test } from 'node:test';
import { date, DYING, epoch, GRAVES, PEEL, POUR, READY, SPLIT, workshop, YEARS } from '../src/data/rift-burial.ts';
import { bones, inside, relief, RODS, type Rift } from '../src/data/rift-skeleton.ts';

const ALL: Rift[] = ['coelurosauravus', 'hovasaurus', 'thadeosaurus'];
for (const id of ALL) test(`${id}: its print has bones, and keeps inside the lump`, () => {
  const R = relief(id, 256); let deep = 0, out = 0, most = 0; R.high.forEach((h, i) => { assert.ok(Number.isFinite(h) && h >= 0); if (h > 0.01) { deep++; if (inside(((i % R.wide) / (R.wide - 1) * 2 - 1) * 4.7, (Math.floor(i / R.wide) / (R.deep - 1) * 2 - 1) * 3.05) > 1.02) out++; } most = Math.max(most, h); });
  assert.ok(deep / R.high.length > 0.03 && deep / R.high.length < 0.5, `${deep / R.high.length} of it is bone`); assert.ok(most > 0.05 && most < 0.6, `${most} deep`); assert.ok(out / deep < 0.02, 'bone outside the stone');
});
test('the glider has its rods, and only the diver has pebbles', () => { assert.equal(RODS, 29); assert.ok(bones('coelurosauravus').length > RODS * 2 + 60); for (const id of ALL) assert.equal(bones(id).some((b) => b.stone), id === 'hovasaurus'); });
for (const id of ALL) test(`${id}: there are words at every moment, and time enough to read them`, () => {
  const G = GRAVES[id], quick = (text: string, seconds: number) => assert.ok(text.replace(/<[^>]+>/g, '').split(/\s+/).length / seconds < 5.5, `${seconds.toFixed(1)} s for: ${text}`);
  const gaps = (list: [number, string][], scale: number, end: number) => { assert.equal(list[0][0], 0); list.forEach(([at, text], i) => quick(text, ((list[i + 1]?.[0] ?? end) - at) * scale)); };
  gaps(G.dying, DYING - 0.9, 1); gaps(workshop(id), 1, READY + 1.5); assert.ok(SPLIT < POUR && POUR < PEEL && PEEL < READY);
  let was = Infinity, text = '', since = 0; for (let t = 0; t <= YEARS; t += 0.1) { const part = t / YEARS, now = epoch(id, part); if (now !== text) { if (text) quick(text, t - since); text = now; since = t; } const d = date(id, part), m = /^(\d+) million/.exec(d); if (m) { assert.ok(+m[1] <= was && +m[1] >= 1, 'time runs backwards'); was = +m[1]; } else assert.match(d, /^(19\d\d|Today)$/); }
});
for (const id of ALL) test(`${id}: what was real separates fossils from guesses, each with its source`, () => {
  const { truth, notes, note, proof } = GRAVES[id]; for (const kind of ['fossil', 'inferred', 'guess']) assert.ok(truth.some((t) => t.evidence === kind), `nothing marked ${kind}`);
  for (const t of [...truth, ...notes, note]) { assert.ok(t.evidence === 'guess' || /^https:\/\//.test((t.source as [string, string] | undefined)?.[1] ?? ''), `no source: ${t.text}`); assert.ok(!/—|\bferns?\b(?<!seed ferns?)/.test(t.text), t.text); } assert.match(proof[1], /^https:/);
});
