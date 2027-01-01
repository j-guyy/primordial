import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHALE_ANIMALS } from '../src/data/cleveland.ts';
import { BURIALS, dateText, epoch, SINK, TOLD, YEARS } from '../src/data/cleveland-burial.ts';
import { Herding } from '../src/game/fleet.ts';
import { CTENACANTHUS, dice, Eels, gap, Hunter, LID, Loners, notices, Schools, SURFACE, type Target } from '../src/game/shale-sea.ts';
import { ARMOUR, Giant, Grip } from '../src/game/titan.ts';

const DT = 1 / 30;
test('a school sees what comes from above or beside it, and not what waits in the dusk below', () => {
  const school = { x: 0, y: 30, z: 0 }, me = { length: 4, speed: 8 }; assert.ok(notices(school, { x: 0, y: 52, z: 0, ...me }, 32)); assert.ok(notices(school, { x: 22, y: 30, z: 0, ...me }, 32)); assert.ok(!notices(school, { x: 0, y: 8, z: 0, ...me }, 32)); assert.ok(notices(school, { x: 0, y: 25, z: 0, ...me }, 32), 'not even from right below, once it is there');
});
test('a hunter bites whoever stays, misses whoever steps aside, and gives up on whoever hides', () => {
  const run = (act: 'stay' | 'dodge' | 'hide') => {
    let bites = 0, quit = 0; for (let n = 0; n < 12; n++) { const h = new Hunter(CTENACANTHUS), me: Target = { x: 0, y: 20, z: 0, length: 9, cover: act === 'hide' ? 1 : 0, dark: false }; h.place(Math.cos(n) * 90, 10, Math.sin(n) * 90, n + 2); let way = 0; for (let t = 0; t < 40; t += DT) { if (act === 'dodge' && h.act === 'charge' && !way) way = h.yaw + Math.PI / 2; if (h.act !== 'charge') way = 0; if (way) { me.x += Math.sin(way) * 42 * DT; me.z += Math.cos(way) * 42 * DT; } const e = h.update(DT, me); if (e === 'bite') { bites++; break; } if (e === 'quit') { quit++; break; } } } return { bites, quit };
  };
  assert.ok(run('stay').bites >= 11); const d = run('dodge'); assert.ok(d.bites <= 2 && d.quit >= 10, JSON.stringify(d)); assert.deepEqual(run('hide'), { bites: 0, quit: 12 });
});
test('only swimming round a school packs it: neither waiting beside it nor swimming straight does', () => {
  const pack = (at: (t: number) => { x: number; y: number; z: number }) => { const h = new Herding(); let p = 0; for (let t = 0; t < 14; t += DT) p = Math.max(0, Math.min(1, p + h.update(DT, { x: 0, y: 0, z: 0 }, at(t)))); return p; };
  assert.ok(pack((t) => ({ x: 26 * Math.cos(t * 1.1), y: 0, z: 26 * Math.sin(t * 1.1) })) > 0.9); assert.ok(pack(() => ({ x: 26, y: 0, z: 0 })) < 0.1); assert.ok(pack((t) => ({ x: 24, y: 0, z: -200 + t * 30 })) < 0.35);
});
test('the giant can only be hurt behind its armour, and no piece comes off by holding on', () => {
  const g = new Giant(40, dice(3)); g.place(0, 0, 0, 0); assert.equal(g.bitten(g.along(ARMOUR * 0.5), true), 'armour'); assert.equal(g.hits, 0); assert.equal(g.bitten(g.along(0.6), false), 'weak'); assert.equal(g.hits, 0); assert.equal(g.bitten(g.along(0.6), true), 'flesh'); assert.equal(g.hits, 1);
  const torn = (lean: (t: number) => number) => { const k = new Grip(); k.on = true; let n = 0; for (let t = 0; t < 12; t += DT) if (k.update(DT, lean(t))) n++; return n; }; assert.equal(torn(() => 0), 0); assert.equal(torn(() => 1), 0); assert.ok(torn((t) => (Math.sin(t * 7) > 0 ? 1 : -1)) >= 2);
});
test('Tegeolepis takes fish from schools that the player is not at, and leaves the others alone', () => {
  const play = (near: boolean) => { const r = dice(8), s = new Schools(3, 24, r), l = new Loners(undefined, 1, r), me = { x: 0, y: 20, z: 0 }; s.gather(me, 300); l.gather(me, 90, 260); let took = 0; for (let t = 0; t < 120; t += DT) { s.update(DT, me, [], 300); l.update(DT, me, [], 300); if (near) for (const o of s.list) o.held = true; if (l.raid(DT, s, me)) took++; } return took; };
  assert.ok(play(false) >= 3); assert.equal(play(true), 0);
});
test('the conodont animals stay near, in the clear water, and out of the way', () => {
  const e = new Eels(3, 7, dice(5)), me = { x: 0, y: 10, z: 0 }; e.gather(me); let close = 0, n = 0; for (let t = 0; t < 90; t += DT) { me.x += 20 * DT; e.update(DT, me, 9, 20); if (t > 5) { n++; if (e.list.some((o) => gap(o, me) < 60)) close++; } for (const o of e.list) assert.ok(o.y > LID && o.y < SURFACE); } assert.ok(close / n > 0.7, `${close / n}`);
});

for (const [id, B] of Object.entries(BURIALS)) {
  test(`${id}: all that the ending tells has a source, or says that it is a guess`, () => {
    const known = new Set(SHALE_ANIMALS.map((c) => c.id)); assert.ok(known.has(id)); for (const n of [B.remains.note, ...B.notes, ...B.truth]) if (n.evidence !== 'guess') assert.ok(n.source, n.text); for (const t of B.truth) if (t.about) assert.ok(known.has(t.about), t.about); assert.ok(B.truth.some((t) => t.evidence === 'fossil') && B.truth.some((t) => t.evidence === 'guess'));
    for (const [at, text] of B.epochs) assert.equal(epoch(id, at), text); B.splitting.forEach(([at], i) => i && assert.ok(at > B.splitting[i - 1][0])); assert.ok(B.splitting.at(-1)![0] <= TOLD);
  });
}
test('the two lives end with words of their own, and the years never run backwards', () => {
  const all = Object.values(BURIALS); for (const k of ['title', 'first', 'then', 'fades'] as const) assert.equal(new Set(all.map((b) => b[k])).size, all.length); assert.ok(SINK > 0 && YEARS > 0); assert.equal(dateText(1), 'Today');
  let last = Infinity; for (let p = 0.24; p < 0.9; p += 0.02) { const m = /^[\d.,]+/.exec(dateText(p)); if (!m || !/million/.test(dateText(p))) continue; const n = Number(m[0]); assert.ok(n <= last, dateText(p)); last = n; }
});
test('every card of this sea tells fossils from guesses, and what is known has a source', () => {
  for (const c of SHALE_ANIMALS) { const all = [...c.known, ...c.lived]; assert.ok(all.some((n) => n.evidence === 'guess'), c.id); for (const n of all) if (n.evidence !== 'guess') assert.ok(n.source, `${c.id}: ${n.text}`); }
});
