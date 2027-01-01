import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../src/creature/kit.ts';
import { synaptotylus } from '../src/creature/garnett-fish.ts';
import { TIDE_ANIMALS } from '../src/data/garnett.ts';
import { Life } from '../src/game/life.ts';
import { HOLD, PETROLACOSAURUS_STAGES, TideRunner, type Order } from '../src/game/tide-runner.ts';
import { brow, DANCES, DRINKS, EBB, fordZ, FULL, GLADES, height, holeOf, keepOut, LOGS, logOver, LOWEST, out, soft, tideAt, TREES, TROUGHS, untilRise } from '../src/game/tide-wood.ts';
import { shed, tongues, track, walchia } from '../src/world/garnett-flora.ts';
import { spring } from './spring-player.ts';
import { live as scraps } from './scrap-player.ts';
import { live } from './tide-player.ts';

const DT = 1 / 30, still: Order = { x: 0, z: 0, run: false, creep: false, snap: false };
const runner = (stage: number) => { const life = new Life({ stage }, PETROLACOSAURUS_STAGES), R = new TideRunner(life); R.calm = true; R.begin(); R.news.length = 0; return { life, R }; };
/** Puts the player on the softest mud there is, at the start of low water. */
const sink = (stage: number) => { const q = runner(stage), p = DANCES.reduce((a, b) => (soft(a.x, a.z) > soft(b.x, b.z) ? a : b)); q.R.tides = 3.01; Object.assign(q.R.me, { ...p, sunk: 0, stuck: false }); return { ...q, p }; };

test('the gap under every fallen trunk is open, and stays above the highest water', () => {
  for (const l of LOGS) { const h = holeOf(l); assert.ok(logOver(h.x, h.z), 'the gap counts as under the trunk'); assert.ok(out(h.x, h.z) < 0 && height(h.x, h.z) > FULL - 4, `dry at ${h.x | 0} ${h.z | 0}: ${height(h.x, h.z)}`); const p = { ...h }; keepOut(p, 3.4, true); assert.ok(Math.hypot(p.x - h.x, p.z - h.z) < 0.01, 'a grown Petrolacosaurus fits'); const q = { ...h }; assert.ok(keepOut(q, 5, false), 'a hunter does not'); for (const t of TREES) assert.ok(Math.hypot(t.x - h.x, t.z - h.z) > t.r + 20, 'no tree stands in the way'); }
});
test('food lies on the flat, where the tide covers it', () => { for (const p of [...DANCES, ...DRINKS]) { assert.ok(out(p.x, p.z) > 0); assert.ok(height(p.x, p.z) < FULL - 3 && height(p.x, p.z) > EBB, 'covered at high water and bare at low'); } });
test('the tide goes through its four states, and warns before it comes', () => {
  const words: string[] = []; for (let t = 0; t < 1; t += 0.005) { const w = tideAt(t).word; if (words.at(-1) !== w) words.push(w); } assert.deepEqual(words, ['low', 'rising', 'high', 'falling']); assert.ok(untilRise(0) > 40); const { R } = runner(0); R.tides = 3.3; for (let t = 0; t < 30; t += DT) R.update(DT, still, true); const soon = R.news.indexOf('tide:soon'), rise = R.news.indexOf('tide:rising'); assert.ok(soon >= 0 && rise > soon);
});
test('mud carries a hatchling, and lets a larger one in that stands still', () => {
  for (const stage of [0, 1, 2]) { const { R } = sink(stage); for (let t = 0; t < 8; t += DT) R.update(DT, still, true); assert.equal(R.me.stuck, stage > 0, `size ${stage}, which mud of ${HOLD[stage]} carries`); }
});
test('whoever is stuck gets free by lying flat and crawling, and not by running', () => {
  const free = (o: Omit<Order, 'x' | 'z'>) => { const { R } = sink(2); for (let t = 0; t < 8; t += DT) R.update(DT, still, true); R.tides = 3.01; let t = 0; for (; t < 14 && !R.news.includes('free'); t += DT) { const b = R.bank, d = Math.hypot(b.x - R.me.x, b.z - R.me.z); R.update(DT, { x: (b.x - R.me.x) / d, z: (b.z - R.me.z) / d, ...o }, true); } return t; };
  assert.ok(free({ run: false, creep: true, snap: false }) < 5); assert.ok(free({ run: true, creep: false, snap: false }) > 5);
});
test('whoever follows the arrow through the wood is never held up by a fallen trunk', () => {
  for (const stage of [0, 1, 2]) for (const from of [{ x: -700, z: 100 }, { x: -420, z: -380 }, { x: -600, z: 500 }, { x: -470, z: 800 }, { x: -760, z: -500 }]) { const { R } = runner(stage), m = R.me; Object.assign(m, from); let t = 0; for (; t < 40 && out(m.x, m.z) < 0; t += DT) { R.tides = 3.01; const f = R.food()!, q = R.route(f), d = Math.hypot(q.x - m.x, q.z - m.z) || 1; if (f.label === 'Cockroach' && Math.hypot(f.x - m.x, f.z - m.z) < 40) break; R.update(DT, { ...still, x: (q.x - m.x) / d, z: (q.z - m.z) / d }, true); } assert.ok(t < 40, `size ${stage} from ${from.x} ${from.z} ends at ${m.x | 0} ${m.z | 0}`); }
});
test('the tide carries a swimmer ashore and never drowns anybody', () => { const { R, life } = runner(1); R.tides = 3.5; Object.assign(R.me, { x: DANCES[0].x, z: DANCES[0].z }); for (let t = 0; t < 40; t += DT) R.update(DT, still, true); assert.ok(R.news.includes('swept') && R.news.includes('ashore')); assert.ok(life.alive); });
test('a careful life is finished without luck, and pressing keys without looking is not enough', () => {
  const good = live('careful', 1, 400); assert.equal(good.stage, 3); assert.equal(good.deaths, 0); const mean = [1, 2, 3].reduce((n, k) => n + live('careful', k, 400).t, 0) / 3; assert.ok(mean > 90, `not over at once: ${mean} s`); for (const how of ['hold', 'mash'] as const) assert.ok(live(how, 1, 150).stage < 3, how);
});
test('a careless life meets hunters that can catch it', () => { let met = 0, hurt = 0; for (const s of [1, 2, 3]) { const q = live('careless', s, 400); met += q.count['seen:haptodus'] ?? 0; hurt += (q.count['hurt:haptodus'] ?? 0) + (q.count['hurt:ophiacodon'] ?? 0); } assert.ok(met > 0 && hurt > 0, `${met} ${hurt}`); });
test('every entry says what fossils show and what is a guess, with sources', () => {
  for (const c of TIDE_ANIMALS) { assert.ok(c.known.length >= 2 && c.lived.length >= 2, c.id); for (const n of c.known) { assert.ok(n.evidence !== 'guess' && n.source, `${c.id}: ${n.text}`); } assert.ok(c.lived.some((n) => n.evidence === 'guess'), c.id); }
});
test('plants and prints are whole, with sound normals, on both settings', () => {
  for (const [id, build] of Object.entries({ walchia: (k: Kit) => walchia(k, 1, 0.3), young: (k: Kit) => walchia(k, 2, 0.06), shed: (k: Kit) => shed(k, 1), tongues: (k: Kit) => tongues(k, 1), track })) for (const detail of [0.34, 1]) { const g = build(new Kit(detail)).geometry(), n = g.attributes.normal; let bad = 0; for (const k in g.attributes) assert.ok([...g.attributes[k].array].every(Number.isFinite), `${id} ${k}`); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${id}: ${bad} of ${n.count}`); }
});
test('no hunter stands in a trunk while it roams', () => { const { R } = runner(1); R.calm = false; let n = 0, bad = 0; for (let t = 0; t < 60; t += DT) { R.update(DT, still, true); for (const b of R.beasts) for (const f of [0.42, 0, -0.15]) { n++; if (keepOut({ x: b.x + Math.sin(b.yaw) * b.length * f, z: b.z + Math.cos(b.yaw) * b.length * f }, 0.5, false)) bad++; } } assert.ok(bad / n < 0.01, `${bad} of ${n}`); });
test('the channel can be crossed at the lowest tide of the year, and at no other', () => {
  for (const t of TROUGHS) for (const f of t.fords) { const u = (t.from + t.to) / 2, z = fordZ(f, u), x = brow(z) + u; assert.ok(height(x, z) > LOWEST + 3, `a ford at ${u} lies dry`); assert.ok(height(x, z) < EBB - 3, 'and under water on any other day'); }
  for (const t of TROUGHS) { const u = (t.from + t.to) / 2, mid = [-700, 0, 700].map((z) => height(brow(z) + u, z)); assert.ok(mid.some((h) => h < LOWEST - 5), 'away from the fords the trough keeps its water'); }
});
test('the last chapter is won by looking and running, and not by holding, mashing or waiting', () => {
  for (const how of ['careful', 'clumsy', 'careless'] as const) { const q = spring(how, 1, 300); assert.ok(q.done, `${how}: ${q.phase} ${q.marks.join(' ')}`); }
  for (const how of ['hold', 'mash', 'idle'] as const) assert.ok(!spring(how as 'hold', 2, 90).done, how);
});
test('whoever the water catches starts again from the last bank, and keeps what it ate', () => { const q = [1, 2, 3, 4].map((s) => spring('clumsy', s, 300)); assert.ok(q.every((x) => x.done && x.deaths === 0)); });
test('a young "Haptodus" grows up by its own three hunts, and not by holding or mashing keys', () => {
  const good = scraps('careful', 2, 400); assert.equal(good.stage, 3); assert.ok(good.t > 60, `not over at once: ${good.t} s`); for (const how of ['hold', 'mash', 'idle'] as const) assert.ok(scraps(how, 1, 150).stage < 3, how);
});
test('nobody is stuck for long at the islands, even with poor aim', () => { const t = [1, 2, 3, 4].map((s) => scraps('clumsy', s, 700, 2).t); assert.ok(t.every((x) => x < 600), t.join(' ')); });
test('the closing island is won by looking and waiting, and not by holding, mashing or idling', () => {
  for (const how of ['careful', 'clumsy', 'careless'] as const) { const q = scraps(how, 1, 400, 3, true); assert.ok(q.over, `${how}: ${q.t} s`); } for (const how of ['hold', 'mash', 'idle'] as const) assert.ok(!scraps(how, 2, 120, 3, true).over, how);
});
test('meals are laid in open places, and the fish is whole on both settings', () => {
  for (const g of GLADES) { assert.ok(out(g.x, g.z) < 0 && height(g.x, g.z) > FULL, `dry at ${g.x} ${g.z}`); const p = { ...g }; assert.ok(!keepOut(p, 12), `free of trunks at ${g.x} ${g.z}`); }
  for (const detail of [0.34, 1]) for (const torn of [0, 0.5]) { const g = synaptotylus(new Kit(detail), torn).geometry(), p = g.getAttribute('position'), n = g.getAttribute('normal'); assert.ok(p.count > 100); for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.05); } }
});
