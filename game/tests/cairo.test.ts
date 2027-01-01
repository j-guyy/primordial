import assert from 'node:assert/strict';
import test from 'node:test';
import { bed, between, FALLEN, floor, gap, HEAPS, POSTS, rootAt, ROOTS, TREES, WAYS } from '../src/game/drowned-wood.ts';
import { CAIRO_ANIMALS } from '../src/data/cairo.ts';
import { Groenlandaspis, GROENLANDASPIS_STAGES, Hunter, IDLE } from '../src/game/groenlandaspis.ts';
import { Life } from '../src/game/life.ts';
import { BURIALS, dateText, epoch } from '../src/data/cairo-burial.ts';
import { live } from './cairo-player.ts';
import { stretch, type Part } from './cairo-young.ts';

const DT = 1 / 30;
const start = (seed = 1) => { const life = new Life({ stage: 2 }, GROENLANDASPIS_STAGES), G = new Groenlandaspis(life, seed); G.begin(); life.grace = 0; G.news.length = 0; return { life, G }; };

test('every heap and every open place lies under water, clear of the trunks', () => {
  for (const h of HEAPS) { assert.ok(bed(h.x, h.z) < -25, `${h.x | 0} ${h.z | 0}: ${bed(h.x, h.z)}`); for (const p of POSTS) assert.ok(gap(p, h.x, h.z) > 5); } for (const w of WAYS) { assert.ok(bed(w.x, w.z) < -35); for (const p of POSTS) assert.ok(gap(p, w.x, w.z) > 45, `${w.x} ${w.z}`); }
  for (const l of FALLEN) assert.ok(bed((l.x + l.x2) / 2, (l.z + l.z2) / 2) + l.r * 2 > 0, 'a fallen trunk stands out of the water, so nobody meets a wall that cannot be seen');
});
test('a trunk hides whoever is behind it, and nothing else does', () => { const t = TREES[0], a = { x: t.x - 150, z: t.z }, b = { x: t.x + 60, z: t.z }; assert.equal(between(a, b), t); assert.equal(between(a, { x: t.x - 60, z: t.z }), null); assert.equal(between(a, { x: t.x + 60, z: t.z + 120 }), null); });
test('digging opens a heap, and what comes out can be eaten', () => { const { life, G } = start(), h = HEAPS[0]; G.calm = true; Object.assign(G.me, { x: h.x - 11, z: h.z, yaw: Math.PI / 2, y: bed(h.x - 11, h.z) + 4 }); for (let t = 0; t < 2; t += DT) G.update(DT, { ...IDLE, dig: true }, true); assert.ok(G.news.includes('stirred')); assert.equal(G.stores[0].left, 0); assert.ok(G.morsels.length + life.eaten >= 3); });
test('a shark that loses sight of you gives up, and goes after something else', () => { const { G } = start(), s = G.shark; s.off = 0; s.mood = 'hunt'; Object.assign(G.me, { x: 190 + 40, z: 285 }); Object.assign(s, { x: 20, z: 285, yaw: Math.PI / 2 }); let left = -1; for (let t = 0; t < 40 && left < 0; t += DT) { const q = G.shelter, d = Math.hypot(q.x - G.me.x, q.z - G.me.z); G.life.grace = 0; G.update(DT, d < 5 ? IDLE : { ...IDLE, x: (q.x - G.me.x) / d, z: (q.z - G.me.z) / d, dash: true }, true); if (G.news.includes('left')) left = t; } assert.ok(left > 2 && left < 35, `${left}`); assert.equal(s.mood, 'cruise'); assert.ok(s.off > 5); });
test('a shark that runs into a trunk is dazed, and shakes food out of it', () => { const { G } = start(), s = G.shark, t = TREES[2]; Object.assign(s, { x: t.x - 150, z: t.z, yaw: Math.PI / 2, mood: 'rush' }); (s as unknown as { left: number }).left = 300; Object.assign(G.me, { x: t.x + 60, z: t.z }); for (let k = 0; k < 30; k++) G.update(DT, IDLE, true); assert.ok(G.news.includes('crash')); assert.equal(s.mood, 'dazed'); assert.ok(G.morsels.some((m) => m.kind === 'crawler')); });
test('a careful life is finished, a clumsy one too, and pressing keys without looking is not enough', () => {
  for (const s of [1, 2, 3, 4, 5, 6]) { const q = live('careful', s, 500); assert.ok(q.done && q.deaths === 0, `seed ${s}: ${q.t} s, ${q.deaths} deaths`); assert.ok(q.t > 50 && q.t < 400, `${q.t} s`); } assert.ok([1, 2, 3].every((s) => live('clumsy', s, 900).done)); for (const how of ['hold', 'circle', 'mash'] as const) assert.ok(!live(how, 1, 200).done, how);
});
test('the shark matters: whoever never looks out for it is caught', () => { let hurt = 0; for (const s of [1, 2, 3, 4]) hurt += live('careless', s, 400).count.hurt ?? 0; assert.ok(hurt >= 4, `${hurt}`); });
test('nobody swims through a trunk, or through anybody else', () => { const { G } = start(3); let n = 0, bad = 0, met = 0; for (let t = 0; t < 90; t += DT) { const f = G.food()!, a = Math.atan2(f.x - G.me.x, f.z - G.me.z); G.update(DT, { ...IDLE, x: Math.sin(a), z: Math.cos(a) }, true); const s = G.shark; for (const k of [0.35, 0, -0.3]) { n++; const x = s.x + Math.sin(s.yaw) * s.length * k, z = s.z + Math.cos(s.yaw) * s.length * k; if (POSTS.some((p) => gap(p, x, z) < 2)) bad++; } assert.ok(POSTS.every((p) => gap(p, G.me.x, G.me.z) > 1)); if (s.mood !== 'rush' && Math.hypot(s.x - G.me.x, s.z - G.me.z) < 8 && Math.abs(s.y - G.me.y) < 15) met++; } assert.ok(bad / n < 0.01, `${bad} of ${n}`); assert.equal(met, 0); });
test('the shark turns in a wide curve and the fish on the spot', () => { const { G } = start(), s = G.shark; s.mood = 'hunt'; let most = 0; G.calm = false; for (let t = 0; t < 3; t += DT) { G.life.grace = 0; G.update(DT, IDLE, true); if (s.mood === 'hunt') most = Math.max(most, Math.abs(s.turn)); } assert.ok(most <= 1.31); const y = G.me.yaw; for (let t = 0; t < 1; t += DT) G.update(DT, { ...IDLE, x: -Math.sin(y), z: -Math.cos(y) }, true); assert.ok(Math.cos(G.me.yaw - y) < -0.7, 'right round in a second'); });

test('every entry of the first forest has facts with sources, and owns up to its guesses', () => {
  for (const a of CAIRO_ANIMALS) { assert.ok(a.known.length >= 2 && a.lived.length >= 2, a.id); assert.ok(a.known.every((n) => n.evidence !== 'guess' && n.source), a.id); assert.ok(a.lived.some((n) => n.evidence === 'guess'), a.id); }
});
test('once it is grown, the shark leaves it alone for good', () => { const s = new Hunter(Math.random); s.forget(); assert.equal(s.after, false); assert.ok(s.off > 1e6); });
test('it swims over the roots, never through them', () => {
  for (const o of ROOTS) for (const s of [0.3, 0.5, 0.7]) { const p = rootAt(o, s); assert.ok(floor(p.x, p.z) > p.y + p.r - 0.8 || p.y + p.r - bed(p.x, p.z) < 0.5, 'the floor follows the top of the root'); }
  const { G } = start(), m = G.me, o = ROOTS[4], p = rootAt(o, 0.4), a = o.way + Math.PI / 2; G.calm = true; m.put(p.x - Math.sin(a) * 50, p.z - Math.cos(a) * 50, a, 24); let over = false; for (let t = 0; t < 4; t += DT) { G.update(DT, { ...IDLE, x: Math.sin(a), z: Math.cos(a) }, true); const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < 4) { over = true; assert.ok(m.y > p.y + p.r, `${m.y} over ${p.y + p.r}`); } } assert.ok(over, 'it gets across');
});

test('the pool and the river can be finished by careful, careless and clumsy players, but not by holding or mashing keys', () => {
  for (const part of ['pool', 'river'] as Part[]) { for (const how of ['careful', 'careless', 'clumsy'] as const) { const q = stretch(part, how, 1); assert.ok(q.done && q.t < 240, `${part} ${how} took ${q.t} s`); } for (const how of ['hold', 'rise', 'mash'] as const) assert.ok(!stretch(part, how, 1, 150).done, `${part} by ${how}`); }
});
test('the way out can be found, forgives a wrong turn, and asks for steering', () => {
  for (const how of ['careful', 'careless', 'clumsy', 'lost'] as const) { const q = stretch('way', how, 1); assert.ok(q.done && q.t < 200, `${how} took ${q.t} s`); } for (const how of ['hold', 'rise', 'mash'] as const) assert.ok(!stretch('way', how, 1, 150).done, how);
});
test('a life saved as grown, or young, opens where it belongs', () => {
  for (const [stage, place] of [[0, 'pool'], [1, 'river'], [2, 'wood'], [3, 'wood']] as const) { const G = new Groenlandaspis(new Life({ stage }, GROENLANDASPIS_STAGES), undefined, 5); G.begin(); assert.equal(G.place, place); for (let i = 0; i < 90; i++) G.update(1 / 30, IDLE, true); assert.ok(Number.isFinite(G.me.x + G.me.y + G.me.z) && G.life.alive); }
});
test('what the ending says is dated and sourced', () => {
  const B = BURIALS.groenlandaspis; for (const n of [B.remains.note, ...B.notes, ...B.truth]) assert.ok(n.evidence === 'guess' || n.source, n.text); assert.equal(dateText(1), 'Today'); assert.equal(dateText(0), 'The first days'); let was = ''; for (let p = 0; p <= 1; p += 0.01) { const t = epoch('groenlandaspis', p); assert.ok(t); was = t; } assert.ok(was.includes('Strings')); for (const t of B.truth) if (t.about) assert.ok(CAIRO_ANIMALS.some((c) => c.id === t.about), t.about);
});
