import test from 'node:test';
import assert from 'node:assert/strict';
import { Beast, BeastHide } from '../src/creature/redbed-beasts.ts';

// Dimetrodon walks over level ground: its skin is worked out as the graphics card does it.
const walk = (turn: number, speed: number) => {
  const h = new BeastHide('dimetrodon', 0.4), a = new Beast(h), low: number[] = [], at = new Map<number, [number, number]>(), { data, wide } = h.raw, L = (a.stance.length = 300), soles = new Map<string, number[]>();
  for (const n of ['armL', 'armR', 'legL', 'legR']) { const b = h.id(n + '3'), mine: number[] = []; for (let i = 0; i < h.points; i++) if (data[i * wide + 10] === b && data[i * wide + 14] > 0.9) mine.push(i); soles.set(n, mine); }
  let slid = 0, belly = 1e9, air = 0, most = 0, frames = 0; a.put(0, 0, 0, 0); for (let f = 0; f < 420; f++) { a.update(1 / 60, { speed, land: 1, turn }, () => 0); if (f < 90) continue; a.stance.finish(); frames++; let up = 0;
    for (const [n, mine] of soles) { let y = 1e9, k = 0; const c = mine.map((i) => a.stance.corner(i, [0, 0, 0])); c.forEach((p, i) => { if (p[1] < y) { y = p[1]; k = i; } }); low.push(y / L); const foot = (a as any).feet.find((g: any) => g.n + (g.q > 0 ? 'L' : 'R') === n); if (foot.up >= 0) up++; const was = at.get(mine.length * 10 + [...soles.keys()].indexOf(n)), key = mine.length * 10 + [...soles.keys()].indexOf(n), one = c[0]; if (was && foot.up < 0) slid = Math.max(slid, Math.hypot(one[0] - was[0], one[2] - was[1]) / L); if (foot.up < 0) at.set(key, [one[0], one[2]]); else at.delete(key); void k; }
    air += up; most = Math.max(most, up); for (let i = 0; i < h.points; i += 5) { const z = data[i * wide + 2], x = Math.abs(data[i * wide]); if (z > 0.02 && z < 0.2 && x < 0.02) belly = Math.min(belly, a.stance.corner(i)[1] / L); } }
  return { low: Math.min(...low), slid, belly, air: air / frames, most };
};
for (const [name, turn, speed] of [['straight on', 0, 0.35], ['in a bend', 0.6, 0.35], ['at a run', 0, 1.1]] as const) test(`Dimetrodon ${name}: its feet neither sink nor slip, and its belly is clear of the ground`, () => {
  const w = walk(turn, speed); assert.ok(w.low > -0.008, `a foot sinks ${w.low}`); assert.ok(w.slid < (turn ? 0.006 : 0.002), `a standing foot slips ${w.slid}`); assert.ok(w.belly > 0.04, `belly at ${w.belly}`); assert.ok(w.most <= 2, `${w.most} feet in the air`);
});
