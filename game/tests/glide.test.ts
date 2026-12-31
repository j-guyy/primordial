import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { deep, layOut, MEGAMASTAX, Prowler } from '../src/game/bay.ts';
import { Drifts, Glider, LAYS, LONGEST, type GlideSteer } from '../src/game/glide.ts';

const bay = layOut(), DT = 1 / 30, NONE: GlideSteer = { x: 0, z: 0, side: 0, beat: false, brake: false, up: 0, dash: false }, AHEAD = { ...NONE, z: 1, beat: true }, BULK = { front: 8.6, back: 7, wide: 3.4, tall: 1.1 };
const fish = (size: number, height: (x: number, z: number) => number = () => 0) => { const g = new Glider({ cruise: 45, dash: 92, turn: 3.3, climb: 30, keel: 1.25, ceiling: 140, dashTime: 1.6, rest: 6, bulk: BULK }, { height, dig: () => {} } as any, { push: () => ({ hit: false, twist: 0, back: 0 }) } as any); g.size = size; g.place(0, 0, 0, 10 * size); return g; };
const swim = (g: Glider, s: GlideSteer, seconds: number) => { for (let t = 0; t < seconds; t += DT) g.glide(DT, s, () => {}); };
test('it coasts a long way without a beat, and is quiet while it does', () => {
  for (const size of [0.26, 0.58, 1]) { const g = fish(size); swim(g, AHEAD, 3); assert.ok(g.loud > 0.9); const from = g.position.z, v = g.speed; swim(g, NONE, 3); assert.ok(g.position.z - from > 15 * size * 5, `${size}: ${g.position.z - from}`); assert.ok(g.speed < v && g.loud === 0 && !g.beating); }
});
test('a dive gives speed and a climb takes it back, and never makes more of it', () => {
  const g = fish(1); g.position.y = 90; swim(g, AHEAD, 3); const v = g.speed; swim(g, { ...NONE, up: -1 }, 1.4); assert.ok(g.speed > v * 1.1, `${v} to ${g.speed}`); const fast = g.speed; swim(g, { ...NONE, up: 1 }, 1.4); assert.ok(g.speed < fast * 0.9); assert.ok(g.speed < v * 1.05);
});
test('it hides only at rest on the mud, and a beat gives it away', () => {
  const g = fish(0.6); swim(g, AHEAD, 2); assert.ok(!g.buried); swim(g, { ...NONE, up: -1 }, 4); assert.ok(g.buried); swim(g, NONE, 5); assert.ok(g.buried, 'it stays down by itself'); swim(g, AHEAD, 0.5); assert.ok(!g.buried);
});
test('ribbons of food lie in the open, out of the channel, and only a glide clears one', () => {
  for (const [i, lay] of LAYS.entries()) {
    const D = new Drifts(bay, 9, rng(5 + i)); D.lay = lay; D.gather({ x: 0, z: 0 }, 24, 230); const full = D.list.filter((d) => d.crumbs.length); assert.ok(full.length > 4, `${i}: ${full.length}`); assert.ok(lay.many <= LONGEST);
    for (const d of full) for (const c of d.crumbs) { assert.ok(deep(c.x, c.z) < 0.05); assert.ok(bay.colonies.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > o.r)); }
    const [a, b] = full; D.fresh(); let clean = false; for (const c of a.crumbs) { const s = D.sip(c, 1); clean ||= !!s?.clean; } assert.ok(clean); b.crumbs.forEach((c, k) => { if (k === 4) D.fresh(); const s = D.sip(c, 1); assert.ok(!s?.clean); });
    const n = D.list.find((d) => d.crumbs.some((c) => c.here))!; assert.ok(D.blow(n.crumbs[0], lay.gap * 1.5) >= 1); assert.ok(!n.crumbs[0].here);
  }
});
test('a hunter circles over one that lies in the mud, does not bite it, and goes away', () => {
  const h = new Prowler(MEGAMASTAX, rng(4)), out: string[] = []; h.place(0, 0, 0); h.yaw = 0; for (let t = 0; t < 60 && !out.includes('quit'); t += DT) { const d = Math.hypot(h.x, h.z - 260), hid = d < 170 || out.length > 0 || h.mood === 'lurk', e = h.update(DT, { x: 0, y: 1, z: 260, length: 18, cover: hid ? 60 : 0, buried: hid }, { thickets: [], colonies: [] }, () => 0); if (e) out.push(e); } assert.equal(out.at(-1), 'quit'); assert.ok(!out.includes('bite') && !out.includes('poke'), out.join());
});
