import assert from 'node:assert/strict';
import test from 'node:test';
import { Climber, DEEP, Duel, Rake, Tow, type Tuft } from '../src/game/crater-last.ts';
import { ADULT, bed, Breath, CRATER, FLOOR, GASP, inside, IOWAGNATHUS_STAGES, layOut, MIDDLE, PENTECOPTERUS_STAGES, Raptor, SWING, Tide, type Target, type Water } from '../src/game/crater.ts';

const dice = (seed: number) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; }, DT = 1 / 60, sea: Water = { lid: MIDDLE, floor: bed };
const prey = (x: number, y: number, z: number, more: Partial<Target> = {}): Target => ({ x, y, z, length: 15, cover: 0, dark: false, stir: 0, ...more });

test('the crater goes down from the bright rim into the dead water, and always the same way', () => {
  assert.deepEqual(layOut(), layOut()); const c = layOut(); assert.ok(c.piles.length > 8 && c.blocks.length > c.piles.length);
  for (let z = -600; z <= 600; z += 50) { const rim = bed(-420, z), deep = bed(CRATER * 0.75, z); assert.ok(rim > MIDDLE + SWING + 60, `rim at ${z}: ${rim}`); assert.ok(deep < MIDDLE - SWING - DEEP, `bottom at ${z}: ${deep}`); assert.ok(deep >= FLOOR - 40); }
  for (const s of [IOWAGNATHUS_STAGES, PENTECOPTERUS_STAGES]) for (let i = 1; i < s.length; i++) assert.ok(s[i].length > s[i - 1].length);
});
test('the dead water hardly moves', () => {
  const t = new Tide() as unknown as { update(dt: number): unknown; lid: number }; let lo = 0, hi = -999; for (let i = 0; i < 60 * 220; i++) { t.update(DT); lo = Math.min(lo, t.lid); hi = Math.max(hi, t.lid); } assert.ok(hi - lo <= SWING * 2 + 1 && lo > MIDDLE - SWING - 1, `${lo} to ${hi}`);
});
test('a breath runs out in the dead water with a warning first, sooner for one that swims hard, and comes back above it', () => {
  const time = (effort: number) => { const b = new Breath(), said: string[] = []; let t = 0; while (t < 200) { const e = b.update(DT, MIDDLE - 80, MIDDLE, 20, effort); t += DT; if (e) said.push(e); if (e === 'gone') break; } assert.deepEqual(said, ['dive', 'low', 'empty', 'gone']); return t; };
  const calm = time(0), hard = time(1); assert.ok(calm > hard * 2 && hard > GASP + 10, `${calm} ${hard}`);
  const b = new Breath(); b.left = 0.1; b.update(DT, MIDDLE - 9, MIDDLE, 20, 0); assert.equal(b.update(DT, MIDDLE + 60, MIDDLE, 20, 0), 'up'); for (let i = 0; i < 300; i++) b.update(DT, MIDDLE + 60, MIDDLE, 20, 0); assert.equal(b.left, 1);
});
test('a hunter rears before every spring, gives up on one among the rocks, and loses one in the dark', () => {
  const at = { x: -400, z: 0 }, y = bed(at.x, 0) + 30, h = new Raptor(ADULT, dice(3)); h.place(at.x - 200, y, 0, Math.PI / 2); let was = '', bit = 0; for (let i = 0; i < 60 * 30; i++) { const e = h.update(DT, prey(at.x, y, 0), sea); if (e === 'springs') assert.equal(was, 'rears'); if (e) was = e; if (e === 'bite') bit++; } assert.ok(bit > 0, 'one that never moves is caught');
  for (const hide of [{ cover: 40 }, { dark: true }]) { h.place(at.x - 200, y, 0, Math.PI / 2); for (let i = 0; i < 30; i++) h.update(DT, prey(at.x, y, 0), sea); assert.equal(h.mood, 'stalk'); let quit = false; for (let i = 0; i < 60 * 25 && !quit; i++) { const e = h.update(DT, prey(at.x, y, Math.min(170, i * 0.7), hide), sea); /* it slips away meanwhile */ assert.notEqual(e, 'bite'); quit = e === 'quit'; } assert.ok(quit, JSON.stringify(hide)); }
});
/** A conodont in its last chapter that dives, then holds still or never stops, or that only waits. */
function duel(how: 'quiet' | 'loud' | 'waits', seed: number): { won: boolean; bites: number; time: number } {
  const d = new Duel(dice(seed)), x = 160, p = { x, y: MIDDLE + 40, z: 0 }; let bites = 0, t = 0, side = 1; d.begin(x - 330, MIDDLE + 60, 0, Math.PI / 2);
  for (; t < 400 && d.phase !== 'over'; t += DT) {
    const h = d.hunter, L = h.length; let effort = 0; const go = (dx: number, dy: number, dz: number, v: number) => { const n = Math.hypot(dx, dy, dz) || 1; p.x += (dx / n) * v * DT; p.y += (dy / n) * v * DT; p.z += (dz / n) * v * DT; effort = v / 105; };
    if (how === 'waits') effort = 0;
    else if (d.phase === 'lure') { if (h.mood === 'rear' || h.mood === 'spring') { const a = h.yaw + (Math.PI / 2) * side; go(Math.sin(a), -0.15, Math.cos(a), 105); } else { if (h.mood === 'turn') side = -side; go(p.x < 460 ? 1 : -1, p.y > MIDDLE - DEEP - 25 ? -1 : 0, 0.3, 60); } }
    else if (d.phase === 'lose') { const away = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (how === 'loud') go(1, 0, Math.sin(t), 100); else if (h.mood === 'rear' || h.mood === 'spring') { const a = h.yaw + Math.PI / 2; go(Math.sin(a), 0, Math.cos(a), 105); } else if (away < L) go(p.x - h.x, 0, p.z - h.z, 32); }
    else if (d.phase === 'race') { if (h.mood === 'rear' || h.mood === 'spring') { const a = h.yaw + Math.PI / 2; go(Math.sin(a), 0, Math.cos(a), 105); } else { const f = L * 0.9; go(h.x + Math.sin(h.yaw) * f - p.x, h.y + 5 - p.y, h.z + Math.cos(h.yaw) * f - p.z, 90); } }
    p.y = Math.max(p.y, bed(p.x, p.z) + 8); const e = d.update(DT, prey(p.x, p.y, p.z, { length: 55, dark: p.y < MIDDLE }), sea, effort); if (e === 'bite') bites++;
  }
  return { won: d.phase === 'over', bites, time: t };
}
test('the giant sinks for a conodont that lures it down and keeps quiet, and never for one that waits', () => {
  let quiet = 0; for (let s = 1; s <= 8; s++) { const q = duel('quiet', s), w = duel('waits', s); if (q.won) quiet++; assert.ok(!w.won && w.bites > 3, `waiting, seed ${s}: ${JSON.stringify(w)}`); } assert.ok(quiet >= 7, `${quiet} of 8`);
});
/** Holds the large conodont: against its pull, always one way, or not steering at all. */
function tow(how: 'against' | 'one way' | 'none', seed: number): { spent: boolean; time: number } {
  const c = layOut(), w = new Tow(dice(seed)), p = { x: 60, y: MIDDLE + 60, z: 0 }; w.begin(p.x, p.y, p.z); w.seize(); let t = 0;
  for (; t < 120; t += DT) { const s = how === 'against' ? { x: -Math.sin(w.way), z: -Math.cos(w.way), up: 1 } : how === 'one way' ? { x: 0, z: 1, up: 1 } : { x: 0, z: 0, up: 1 }; const e = w.update(DT, p, s, sea, c.piles); if (e === 'lost') return { spent: false, time: t }; if (e === 'spent') { assert.ok(w.ledge && w.ledge.y > MIDDLE); return { spent: true, time: t }; } }
  return { spent: false, time: t };
}
test('the large conodont tires only for one that steers against each twist, never for held keys', () => {
  for (let s = 1; s <= 12; s++) { const a = tow('against', s); assert.ok(a.spent && a.time > 15 && a.time < 45, JSON.stringify(a)); assert.ok(!tow('none', s).spent); assert.ok(!tow('one way', s).spent, `one way, seed ${s}`); }
});
test('a rake that is never lifted clogs and brings out less than one that is lifted in time', () => {
  const run = (hold: (r: Rake) => boolean) => { const tufts: Tuft[] = Array.from({ length: 12 }, () => ({ x: 0, y: 0, z: 0, size: 10, left: 3, rest: 0 })), r = new Rake(tufts, dice(5)); let n = 0, caught = 0; for (let i = 0; i < 60 * 14; i++) { const h = hold(r); n += r.update(DT, { x: 0, y: 3, z: 0 }, h, 14); if (!h) caught += r.grab({ x: 0, y: 3, z: 0 }, 9); } return { n, caught }; };
  let up = false; const held = run(() => true), lifted = run((r) => { if (r.clog > 0.6) up = true; if (r.clog < 0.1) up = false; return !up; }); assert.equal(held.caught, 0); assert.ok(lifted.caught > 5 && lifted.n >= held.n, `${JSON.stringify(held)} ${JSON.stringify(lifted)}`);
});
test('a sea scorpion climbs a face as high as itself, step by step and never into the rock', () => {
  const wall = (x: number) => (x > 100 ? 60 : 0), c = new Climber(60, 0.1, (x) => wall(x)); c.place(0, 0, Math.PI / 2); let most = 0, y = c.y; for (let i = 0; i < 60 * 8; i++) { c.update(DT, { x: 1, z: 0, up: 0, dash: false }, () => {}); most = Math.max(most, Math.abs(c.y - y)); y = c.y; assert.ok(c.y > wall(c.x) - 3, `in the rock at ${c.x}`); } assert.ok(c.x > 140 && c.y > 58, `${c.x} ${c.y}`); assert.ok(most < 5, `a jump of ${most} in one frame`);
});
