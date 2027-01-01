import assert from 'node:assert/strict';
import test from 'node:test';
import { Acanthostega, ACANTHOSTEGA_STAGES, BREATHS, REST, RING, ROOTS, STEMS, type Asks, type Word } from '../src/game/acanthostega.ts';
import { plain } from '../src/game/river-plain.ts';
import { Life } from '../src/game/life.ts';
import { rng } from '../src/core/noise.ts';

const DT = 1 / 30;
type Skill = 'careful' | 'clumsy' | 'careless';
const to = (A: Acanthostega, x: number, z: number, more: Partial<Asks> = {}): Asks => { const dx = x - A.me.x, dz = z - A.me.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, d / (A.me.L * 0.5)); return { ...REST, x: (dx / d) * k, z: (dz / d) * k, ...more }; };
/** What a player does now, with what can be seen on the screen. */
export function play(A: Acanthostega, how: Skill, r: () => number, mem: { snap: number; off: number; far: number }): Asks {
  const { me, life } = A, S = life.stage, L = me.L; mem.snap -= DT; if (r() < DT * 0.8) mem.off = (r() - 0.5) * (how === 'careful' ? 0.15 : 0.9); const snap = (ok: boolean) => { if (!ok || mem.snap > 0) return false; mem.snap = 0.9; return how === 'careful' || r() < 0.6; };
  if (S === 0) {
    if (A.grip && A.grip.patch === A.patch) { const live = A.shrimps.filter((s) => s.gone <= 0 && s.x > me.x - 2), f = live.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (!f) return { ...REST, hold: true }; const dy = f.y - me.y, side = f.z - me.z + mem.off * 8; return { x: 1, z: Math.max(-1, Math.min(1, side / 3)), hold: true, snap: snap(!!A.within()), rise: dy > 1.5 + Math.abs(mem.off) * 3, dash: dy < -1.5 - Math.abs(mem.off) * 3 }; }
    const s = STEMS.filter((q) => q.patch === A.patch).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], d = Math.hypot(s.x - me.x, s.z - me.z), threat = A.world.arm.lurker.after && how !== 'careless'; if (threat) { const n = STEMS.reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) < Math.hypot(b.x - me.x, b.z - me.z) ? a : b)); if (Math.hypot(n.x - me.x, n.z - me.z) < L * 1.4) return { ...REST, hold: true }; return to(A, n.x, n.z, { dash: true, hold: false }); } return to(A, s.x, s.z, { hold: d < L * 1.3, dash: how !== 'clumsy' });
  }
  if (S === 1) {
    const C = A.world.arm.school, F = A.world.arm.fry, near = Math.hypot(me.x - C.x, me.z - C.z); if ((C.up && A.air < 0.8 && how !== 'careless') || A.air < 0.14) return near > 60 ? to(A, C.x, C.z, { rise: true }) : { ...REST, rise: true, x: 0.1 }; if (near > (how === 'careless' ? 400 : 125)) return to(A, C.x, C.z); const f = F.fish.filter((q) => q.gone <= 0 && Math.hypot(q.x - C.x, q.z - C.z) < 130).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (!f) return to(A, C.x, C.z);
    const m = A.mouth, d = Math.hypot(f.x - m.x, (f.y - m.y) * 0.8, f.z - m.z); return to(A, f.x + mem.off * 10, f.z, { snap: snap(d < L * 0.42), dash: d < L * 2.5 && how !== 'clumsy', rise: f.y > me.y + 3, hold: f.y < me.y - 3 });
  }
  if (S === 2) {
    const n = A.next, T = A.log; if (!n) return REST; const calm = A.phase === 'lull' && A.timer > (how === 'careful' ? 1.2 : 0.3), here = A.hold; if (how === 'careless') return to(A, n.x + 20, n.z + 40, { dash: true, snap: snap(Math.hypot(n.fish.x - A.mouth.x, n.fish.z - A.mouth.z) < L * 0.4) });
    if (here && (!calm || A.strength < 0.05)) { const dodge = T.live && T.told && Math.abs(T.x - me.x) < 45 ? { x: T.x > here.x ? -1 : 1, z: 0.3 } : { x: 0, z: 0 }; return { ...REST, ...dodge, hold: true }; }
    if (calm || here === n) { const f = n.fish, d = Math.hypot(f.x - A.mouth.x, f.z - A.mouth.z); return to(A, f.x + mem.off * 15, f.z + 6, { dash: d > 60, snap: snap(d < L * 0.36) }); }
    const near = A.roots.reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) < Math.hypot(b.x - me.x, b.z - me.z) ? a : b)); return to(A, near.x, near.z, { hold: Math.hypot(near.x - me.x, near.z - me.z) < 55, dash: true });
  }
  const P = A.place, a0 = Math.atan2(me.x - P.x, me.z - P.z); if (A.stage === 'rest' || how === 'careless') return A.great.after && how !== 'careless' ? to(A, me.x + (me.x - A.great.x), me.z + (me.z - A.great.z), { dash: true }) : to(A, P.x + RING, P.z, {});
  const gaps = A.spokes.map((on, i) => ({ on, a: (i / 8) * 6.283 })).filter((s) => !s.on), turn = (a: number) => Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); if (!gaps.length || (A.covered >= 7 && how !== 'careful')) return to(A, P.x, P.z);
  const g = gaps.sort((p, q) => (turn(p.a) < -0.2 ? turn(p.a) + 6.283 : turn(p.a)) - (turn(q.a) < -0.2 ? turn(q.a) + 6.283 : turn(q.a)))[0], step = a0 + Math.min(0.7, Math.max(0.25, turn(g.a) < -0.2 ? turn(g.a) + 6.283 : turn(g.a))) + mem.off * 0.4; return to(A, P.x + Math.sin(step) * RING, P.z + Math.cos(step) * RING, { hold: true });
}
export function live(how: Skill | ((A: Acanthostega) => Asks), stage: number, seed: number, most: number): { time: number; deaths: number; food: number; grown: boolean; words: Word[] } {
  const life = new Life({ stage }, ACANTHOSTEGA_STAGES), A = new Acanthostega(life, plain, seed), r = rng(seed * 7 + 1), mem = { snap: 0, off: 0, far: 0 }, words: Word[] = []; let t = 0, dead = 0; A.begin();
  for (; t < most; t += DT) { A.update(DT, typeof how === 'function' ? how(A) : play(A, how, r, mem)); words.push(...A.news.splice(0)); if (!life.alive && (dead += DT) > 2) { dead = 0; A.begin(); } if (life.stage > stage || words.includes('won')) return { time: t, deaths: life.deaths, food: life.food, grown: true, words }; } return { time: t, deaths: life.deaths, food: stage === 3 ? A.breaths : life.food, grown: false, words };
}
const row = (how: Skill, stage: number, most = 400) => [1, 2, 3].map((s) => live(how, stage, s, most));
for (const stage of [0, 1, 2, 3]) test(`${ACANTHOSTEGA_STAGES[stage].name}: skill gets there, and keys held down do not`, () => {
  const good = row('careful', stage); if (process.env.SHOW) for (const how of ['careful', 'clumsy', 'careless'] as Skill[]) { const x = row(how, stage); console.log(stage, how, x.map((q) => `${Math.round(q.time)}s ${q.deaths}d ${q.grown ? 'ok' : q.food}`).join(' | '), JSON.stringify(Object.fromEntries([...new Set(x[0].words)].map((w) => [w, x[0].words.filter((v) => v === w).length])))); }
  assert.ok(good.every((q) => q.grown), 'a careful player finishes'); assert.ok(good.reduce((n, q) => n + q.deaths, 0) <= 1, 'and hardly ever dies');
  let n = 0; for (const x of [0, 1, -1]) for (const z of [0, -1]) { const held = live(() => ({ x, z, hold: (x + z) % 2 === 0, snap: n++ % 6 === 0, rise: false, dash: x === 1 }), stage, 5, 100); assert.ok(!held.grown, `held ${x},${z}`); }
});
test('the roots stand in water that is deep enough, and the breaths count', () => { for (const r of ROOTS) assert.ok(25 - plain(r.x, r.z) > 40); assert.equal(BREATHS, 5); });
