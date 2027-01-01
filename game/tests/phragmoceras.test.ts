import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { Ground, layOut, rise, Swell } from '../src/game/dudley.ts';
import { Broth, Bugs, carry, Meeting, Rider, Seeds, SIGHT } from '../src/game/phragmoceras.ts';

const L = layOut(), G = new Ground(L.colonies), DT = 1 / 30, SEEDS = [1, 2, 3], open = (x: number, z: number) => rise(x, z) < 0.02 && !G.near(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 4);
type Player = 'careful' | 'hold' | 'mash';
const aim = (r: Rider, t: { x: number; z: number }) => { const d = Math.hypot(t.x - r.x, t.z - r.z) || 1; return { x: (t.x - r.x) / d, z: (t.z - r.z) / d, d, yaw: Math.atan2(t.x - r.x, t.z - r.z) }; }, near = (v: number) => Math.max(-1, Math.min(1, v));
/** Seconds until a player has had all the meals of one size, or Infinity. */
function young(how: Player, seed: number): number {
  const rand = rng(seed), w = new Swell(), r = new Rider(G), S = new Seeds(G, open, rand); r.place(6, 52, 2.8); S.gather(r); let n = 0, cool = 0, yaw = 0;
  for (let t = 0; t < 120; t += DT) {
    w.update(DT); S.update(DT, w, r, carry(2.8)); const c = S.closest(r); let x = 0, z = 0, puff = false, bite = false; cool -= DT;
    if (how === 'hold') { z = 1; yaw = 0; bite = true; } else if (c) { const a = aim(r, c); if (a.d > 1) { x = a.x; z = a.z; yaw = a.yaw; } puff = a.d > 16 && r.breath > 0.5 && w.calm < 0.3 && w.calm > 0; bite = w.calm === 0; }
    r.update(DT, { x, z, up: 0, puff, hold: false }, w); if (!bite || cool > 0) continue; const g = S.snatch(r.mouth(yaw), 2.8 * 0.5 + 0.7, r.own); cool = g === 'got' ? 0.7 : 1.1; if (g === 'got' && ++n >= 8) return t;
  } return Infinity;
}
function growing(how: Player, seed: number): number {
  const rand = rng(seed), w = new Swell(), r = new Rider(G), B = new Bugs(open, rand); r.place(6, 52, 5.6); B.gather(r); let n = 0, cool = 0, yaw = 0;
  for (let t = 0; t < 200; t += DT) {
    w.update(DT); B.update(DT, r, w); let x = 0, z = 0, puff = false, bite = false, hold = false; cool -= DT; const c = B.closest(r, 1e9, (b) => b.ball <= 0) ?? B.closest(r);
    if (how === 'hold') { z = 1; bite = true; } else if (c) { const a = aim(r, c), along = (a.x * 0.94 + a.z * 0.34) * Math.sign(w.flow); yaw = a.yaw; if (how === 'mash') { x = a.x; z = a.z; bite = true; } else { if (a.d > SIGHT) { x = a.x; z = a.z; puff = w.calm > 0 && w.calm < 0.3 && r.breath > 0.6 && a.d > 45; } else if (w.calm === 0 && a.d > 1.5) { x = a.x; z = a.z; hold = along < -0.4; } else hold = w.calm > 0; bite = a.d < 5 && c.ball <= 0; } }
    r.update(DT, { x, z, up: 0, puff, hold }, w); if (!bite || cool > 0) continue; const g = B.seize(r.mouth(yaw, 0.3), 5.6 * 0.42 + 1); cool = g ? 0.9 : 0.5; if (g === 'got' && ++n >= 5) return t;
  } return Infinity;
}
function nearly(how: Player, seed: number): number {
  const rand = rng(seed), w = new Swell(), r = new Rider(G), B = new Broth(L.colonies, rand); r.place(6, 52, 9); r.narrow = true; B.gather(r); let n = 0, yaw = 0;
  for (let t = 0; t < 240; t += DT) {
    w.update(DT); B.update(DT, w, r); let x = 0, z = 0, puff = false, sip = false, up = 0; const c = B.closest(r); if (how === 'hold') { z = 1; sip = true; } else if (c) { const a = aim(r, c); yaw = a.yaw; if (a.d > 4) { x = a.x; z = a.z; } up = near((c.y + 1.5 - r.y) / 3); puff = a.d > 25 && w.calm > 0 && w.calm < 0.3 && r.breath > 0.5; sip = how === 'mash' || (B.grit < 0.35 && a.d < 12); }
    r.update(DT, { x, z, up, puff, hold: false }, w); const g = B.sip(DT, r.mouth(yaw), sip); if (g !== 'clogged' && (n += g) >= 6) return t;
  } return Infinity;
}
function last(how: Player, seed: number): number {
  const rand = rng(seed), w = new Swell(), r = new Rider(G); r.place(6, 52, 12.5); r.narrow = true; const M = new Meeting(G, L.colonies, r, rand);
  for (let t = 0; t < 200; t += DT) {
    w.update(DT); const foe = M.rival.on && M.rival.away <= 0 && Math.hypot(M.rival.x - M.mate.x, M.rival.z - M.mate.z) < 30, a = aim(r, foe ? M.rival : M.mate); let x = a.x, z = a.z, puff = false, hold = false; const up = near((M.mate.y - r.y) / 3);
    if (how === 'careful') { if (foe) puff = a.d < 18 && r.breath > 0.4; else { const e = a.d - (12.5 * 0.96 + 2.8), k = Math.abs(e) < 0.8 ? 0 : near(e / 3); x *= k; z *= k; puff = a.d > 45 && r.breath > 0.6 && w.calm > 0 && w.calm < 0.3; hold = M.looms && w.calm < 1.1; } }
    r.update(DT, { x, z, up, puff, hold }, w); M.update(DT, r, a.yaw, w); M.news.splice(0); if (M.phase === 'done') return t;
  } return Infinity;
}
for (const [name, play, most, mashable] of [['seed shrimps', young, 60, true], ['young trilobites', growing, 70, true], ['clouds of food', nearly, 90, false], ['the last chapter', last, 110, false]] as const) {
  test(`${name}: a careful player gets through in good time`, () => { for (const s of SEEDS) { const t = play('careful', s); assert.ok(t < most, `seed ${s}: ${t}`); } });
  test(`${name}: pressing everything without a thought does not win`, () => { for (const s of SEEDS) { if (play !== last) assert.equal(play('hold', s), Infinity, `hold, seed ${s}`); if (!mashable) assert.equal(play('mash', s), Infinity, `mash, seed ${s}`); } });
}
