import assert from 'node:assert/strict';
import test from 'node:test';
import { rng } from '../src/core/noise.ts';
import { Duel, FARE, Gape, ONY_STAGES, SHY, STIR, Strike, Swallow, Traffic } from '../src/game/ambush.ts';
import { HIGH, layOut } from '../src/game/tide.ts';

const DT = 1 / 60, wall = layOut();
const watch = (stage: number, hole: number, seconds: number, me: Partial<{ hole: number; jaw: number; held: number }> = {}, seed = 1) => {
  const holes = stage ? wall.dens : [...wall.nooks, ...wall.cracks], T = new Traffic(holes, rng(seed)), L = ONY_STAGES[stage].length, d = holes[hole], w = { x: d.x, y: d.y + 5, z: d.z, length: L, hole, jaw: 0, held: 0, ...me }; T.gather(FARE[stage], w, -345, 300); let first = Infinity, shied = false;
  for (let t = 0; t < seconds; t += DT) { if (T.update(DT, t, w, -345, 300) === 'shy') shied = true; const o = T.ahead({ x: d.x + Math.sin(d.yaw) * L * 0.1, y: d.y + 5, z: d.z + Math.cos(d.yaw) * L * 0.1 }, d.yaw, L * 0.95); if (o && o.fear <= 0) first = Math.min(first, t); } return { T, first, shied };
};
test('somebody swims within reach of every hole before long, at every size', () => { for (const stage of [0, 1, 2, 3, 4]) { const n = stage ? wall.dens.length : wall.nooks.length + wall.cracks.length; for (let h = 0; h < n; h++) { const w = watch(stage, h, 40); assert.ok(w.first < 32, `size ${stage}, hole ${h}: ${w.first}`); } } });
test('fish see jaws that stand open for too long, and flee from whoever lies out in the open', () => { assert.ok(watch(2, 3, 30, { jaw: 1, held: SHY + 3 }).shied); assert.equal(watch(2, 3, 30, { hole: -1 }).first, Infinity); });
test('a hole empties after a strike and fills again, the best one sooner', () => { const T = new Traffic(wall.dens, rng(2)); T.best = 3; T.rouse(1); T.rouse(3); assert.equal(T.stir[1], STIR); assert.ok(T.stir[3] < STIR / 2 && !T.quiet(3)); T.settle(0.45); assert.ok(T.stir[1] < STIR / 2 + 1); });
test('there are cracks for the young above the highest reach of the poison', () => { assert.ok(wall.cracks.filter((c) => c.y > HIGH).length >= 3); });
test('jaws need most of a second to open, and a strike ends by itself', () => { const g = new Gape(); let t = 0; while (!g.set) { g.update(DT, true); t += DT; } assert.ok(t > 0.6 && t < 1.1); assert.ok(g.update(DT, false)! > 0.9); assert.equal(g.update(DT, false), null); const s = new Strike(); let far = 0; s.begin(0, 0, 1); while (s.on) far += s.update(DT); assert.ok(Math.abs(far - 1) < 1e-6); });
test('a rival is beaten by striking while its mouth is shut, and never by striking without looking', () => {
  const fight = (wise: boolean, seed: number) => { const d = new Duel(rng(seed)); let t = 0, next = 0, bites = 0; for (; t < 60 && !d.over; t += DT) { if (d.update(DT, true, !wise) === 'bitten') bites++; if (t > next && (!wise || (d.state === 'shut' && d.left > 0.3))) { next = t + 1.2; if (d.strike() === 'bitten') bites++; } } return { bites, over: d.over }; };
  for (let s = 0; s < 8; s++) { const w = fight(true, s); assert.ok(w.over && w.bites === 0); assert.ok(fight(false, s).bites >= 1); }
});
test('a big fish goes down gulp by gulp, and holding the key chokes', () => {
  const eat = (great: boolean, seed: number, how: 'wise' | 'hold' | 'never', late = 0.3) => { const S = new Swallow(great, rng(seed)), lag: boolean[] = []; let pump = true, t = 0; for (; t < 90; t += DT) { if (S.breath < 0.4) pump = false; if (S.breath > 0.85) pump = true; lag.push(how === 'hold' || (how === 'wise' && S.mood === 'limp' && pump)); const told = S.update(DT, lag.length > late / DT ? lag.shift()! : false); if (told === 'down' || told === 'choke') return { told, t }; } return { told: 'nothing', t }; };
  for (let s = 0; s < 8; s++) { for (const great of [false, true]) { const w = eat(great, s, 'wise'); assert.equal(w.told, 'down'); assert.ok(w.t > (great ? 15 : 4) && w.t < (great ? 50 : 15), `${w.t}`); assert.equal(eat(great, s, 'hold').told, 'choke'); assert.equal(eat(great, s, 'never').told, 'nothing'); } }
});
