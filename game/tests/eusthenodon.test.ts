import assert from 'node:assert/strict';
import test from 'node:test';
import { wrapAngle } from '../src/core/noise.ts';
import { Eusthenodon, EUSTHENODON_STAGES, NOTHING, type Asks, type Basker, type Tale } from '../src/game/eusthenodon.ts';
import { Life } from '../src/game/life.ts';
import { brink } from '../src/game/river-plain.ts';
import { nearestWeed } from '../src/game/shallows.ts';

const DT = 1 / 30;
interface Told { T: number; deaths: number; done: boolean; at: number[]; count: Partial<Record<Tale, number>>; longest: number }
type Player = (E: Eusthenodon, T: number) => Asks;
/** Plays from one size on, until the third catch on the bank or the time is up. */
function play(who: Player, stage: number, most: number, seed: number, only = false): Told {
  const life = new Life(null, EUSTHENODON_STAGES); life.stage = stage; life.length = life.now.length; const E = new Eusthenodon(life, undefined, seed); E.begin(); const out: Told = { T: 0, deaths: 0, done: false, at: [], count: {}, longest: 0 }; let meal = 0, had = 0, dead = 0;
  for (let T = 0; T < most; T += DT) {
    const was = life.stage; E.update(DT, who(E, T)); out.T = T; assert.ok(Number.isFinite(E.me.x + E.me.y + E.me.z + E.me.yaw)); if (life.eaten > had) { out.longest = Math.max(out.longest, T - meal); meal = T; had = life.eaten; }
    for (const n of E.news.splice(0)) { out.count[n] = (out.count[n] ?? 0) + 1; if (n === 'won') { out.done = true; out.at.push(T); return out; } } if (life.stage !== was) { out.at.push(T); if (only) { out.done = true; return out; } }
    if (!life.alive && (dead += DT) > 2) { dead = 0; out.deaths = life.deaths; E.begin(); }
  } return out;
}
/** Plays as the game means it. One that is `loose` aims badly and answers late. */
function hunter(loose: number, seed: number): Player {
  let r = seed * 7919 + 1; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647; let off = 0, until = 0, late = 0, side = 1, beat = 0, spot: { x: number; z: number } | null = null, slack = 0;
  return (E, T) => {
    const m = E.me, L = m.L, S = E.life.stage, ask: Asks = { ...NOTHING }; if (T > until) { until = T + 0.8 + rand() * 0.8; off = (rand() - 0.5) * 2 * loose; slack = rand() * loose; }
    const go = (x: number, z: number) => { const a = Math.atan2(x - m.x, z - m.z) + off; ask.x = Math.sin(a); ask.z = Math.cos(a); }, face = (x: number, z: number, near = 0.05) => { const a = Math.atan2(x - m.x, z - m.z) + off * 0.35, d = wrapAngle(a - m.yaw); if (Math.abs(d) > near) { ask.x = Math.sin(a); ask.z = Math.cos(a); } return Math.abs(d); };
    const soon = (yes: boolean) => { if (!yes) { late = 0; return false; } late += DT; return late > slack * 0.6; };
    if (S === 0) {
      const k = E.world.arm.lurker; if (soon(k.after)) { const w = nearestWeed(m.x, m.z), d = Math.hypot(w.x - m.x, w.z - m.z); if (d > w.r * 0.6) { go(w.x, w.z); ask.dash = true; } return ask; }
      const f = E.world.arm.fry.near(m.mouth); if (!f) return ask; const own = E.world.arm.fry.fish.filter((q) => q.shoal === f.shoal && q.gone <= 0), x = own.reduce((a, q) => a + q.x, 0) / own.length, z = own.reduce((a, q) => a + q.z, 0) / own.length, d = Math.hypot(x - m.x, z - m.z); if (d > 105 && E.coil === 0) go(x, z); else { const a = Math.atan2(x - m.x, z - m.z) + off * 0.35, near = Math.abs(wrapAngle(a - m.yaw)); ask.x = Math.sin(a); ask.z = Math.cos(a); ask.coil = !(E.coil > 0.97 && near < 0.12 + loose * 0.4 && d < 110); } return ask;
    }
    if (S === 1) {
      if (E.elder.mood === 'aim' || E.elder.mood === 'rush') { const a = E.elder.yaw + Math.PI / 2; ask.x = Math.sin(a); ask.z = Math.cos(a); ask.dash = true; return ask; } if (soon(E.elder.after)) { ask.still = true; return ask; }
      const w = E.way(); if (w) { go(w.x, w.z); return ask; } if (E.stale) { if (!spot || Math.hypot(spot.x - m.x, spot.z - m.z) < 40) { const z = m.z > 500 ? m.z - 320 : m.z < -500 ? m.z + 320 : m.z + (rand() < 0.5 ? 320 : -320); spot = { x: brink(z) + 600, z }; } go(spot.x, spot.z); return ask; } spot = null; ask.still = true; const q = E.mark(), n = E.passers.filter((p) => p.gone <= 0 && !p.fear).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (n) face(n.x + Math.sin(n.yaw) * 45, n.z + Math.cos(n.yaw) * 45, 0.15); ask.coil = E.quiet > 0.7 && q.lit && rand() > loose * 1.2; return ask;
    }
    if (S === 2) {
      const w = E.way(), t = E.trunk; if (w) { go(w.x, w.z); return ask; } if (soon(t.live && t.told && t.z < m.z + 200 && Math.abs(t.x - m.x) < 130)) { ask.x = m.x > t.x ? 1 : -1; ask.dash = true; return ask; }
      const p = E.prey(); if (!p) return ask; const d = Math.hypot(p.x - m.x, p.z - m.z); if (d > 420) { go(p.x, p.z); return ask; } ask.still = true; ask.coil = face(p.x, p.z) < 0.1 + loose * 0.3 && d < L * 1.35 && E.feel > 0.9; return ask;
    }
    if (E.aground) { if (T > beat) { side = -side; beat = T + 0.28 + loose * rand() * 0.5; } ask.x = Math.cos(m.yaw) * side; ask.z = -Math.sin(m.yaw) * side; return ask; } if (E.catching || E.level > 9) return ask;
    const b = E.prey() as Basker | null; if (!b) return ask; const X = E.shore(b.z) + 175, q = m.mouth, d = Math.hypot(b.x - q.x, b.z - q.z); if (Math.hypot(X - m.x, b.z - m.z) > 70 && !E.throwing) { go(X, b.z); ask.still = Math.hypot(X - m.x, b.z - m.z) < 500; return ask; }
    ask.still = true; const off_ = face(b.x, b.z, 0.03); if (b.state !== 'flee' && off_ < 0.1 + loose * 0.2) ask.coil = !(E.throwing > d + 14 + (slack - loose / 2) * 160 && E.throwing < d + 70 + slack * 100); else ask.coil = E.throwing > 0; return ask;
  };
}
/** Holds the strike key and swims ahead. */ const holding: Player = () => ({ ...NOTHING, z: -1, coil: true });
/** Beats on the strike key without looking. */ const beating: Player = (_, T) => ({ ...NOTHING, x: Math.sin(T * 0.7), z: Math.cos(T * 0.7), coil: Math.floor(T * 2.5) % 2 === 0, still: Math.floor(T / 6) % 2 === 0 });
const show = (name: string, t: Told[]) => { if (process.env.SHOW) for (const o of t) console.log(name, Math.round(o.T), 's deaths', o.deaths, o.done, o.at.map(Math.round).join(' '), 'longest', Math.round(o.longest), JSON.stringify(o.count)); };

test('a careful life takes minutes, not a moment, and ends on the bank', () => { const all = [1, 2, 3].map((s) => play(hunter(0, s), 0, 700, s)); show('careful', all); for (const o of all) { assert.ok(o.done, 'finishes'); assert.ok(o.T > 170 && o.T < 480, `${o.T}`); assert.ok(o.deaths <= 1); } });
test('a clumsy life gets there too', () => { const all = [1, 2, 3].map((s) => play(hunter(0.5, s), 0, 1500, s)); show('clumsy', all); for (const o of all) { assert.ok(o.done, 'finishes'); assert.ok(o.deaths <= 4, `${o.deaths} deaths`); } });
for (const S of [0, 1, 2, 3]) test(`${EUSTHENODON_STAGES[S].name}: neither a held key nor a hammered one gets it anywhere`, () => { const a = play(holding, S, 150, 5, true), b = play(beating, S, 150, 5, true); show(`hold ${S}`, [a, b]); assert.ok(!a.done, 'held'); assert.ok(!b.done, 'hammered'); });
test('too much power leaves it stranded, and only beats from side to side bring it back', () => {
  const life = new Life(null, EUSTHENODON_STAGES); life.stage = 3; const E = new Eusthenodon(life); E.begin(); for (const b of E.baskers) b.state = 'gone'; E.me.put(E.shore(0) + 175, 0, -Math.PI / 2, 250, E.level); E.update(DT, NOTHING); while (E.throwing < 420) E.update(DT, { ...NOTHING, coil: true }); for (let i = 0; i < 90 && !E.aground; i++) E.update(DT, NOTHING); assert.ok(E.aground);
  const x = E.me.x; for (let i = 0; i < 90; i++) E.update(DT, { ...NOTHING, z: 1 }); assert.ok(E.me.x - x < 60, 'one side only gets nowhere'); for (let i = 0; i < 300 && E.aground; i++) E.update(DT, { ...NOTHING, z: Math.floor(i / 9) % 2 ? 1 : -1 }); assert.ok(!E.aground && life.alive);
});
