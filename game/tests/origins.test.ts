import test from 'node:test';
import assert from 'node:assert/strict';
import { FILM, FILM_WORDS, TOUCH, YEARS, YEARS_WORDS, yearAt } from '../src/data/origins.ts';
import { FirstCells, flow, MOUTH, rock, ROOMS } from '../src/game/first-cells.ts';

/** A player who goes for whatever the arrow shows, and keeps off viruses if `wary`. */
export function live(seed: number, wary = true): { steps: number[]; game: FirstCells; events: Record<string, number> } {
  const g = new FirstCells(seed), steps: number[] = [], events: Record<string, number> = {}; let t = 0, begun = 0;
  while (!g.over && t < 900) {
    const m = g.me, a = g.aim; let x = a ? a.x - m.x : 0, y = a ? a.y - m.y : 0; if (Math.hypot(x, y) < 1.5) x = y = 0;
    if (wary) for (const v of g.viruses) { const d = Math.hypot(m.x - v.x, m.y - v.y); if (!v.dead && !g.known.has(v.tint) && d < 6) { x += (m.x - v.x) * 3; y += (m.y - v.y) * 3; } }
    const l = Math.hypot(x, y) || 1; g.update(1 / 30, { x: x / l, y: y / l, act: g.me.fuel >= 1 && Math.floor(t * 2) % 2 === 0 }); t += 1 / 30;
    assert.ok(Number.isFinite(g.me.x + g.me.y), 'the cell is somewhere'); assert.ok(rock(g.me.x, g.me.y) < 0.6, `not inside the rock at step ${g.step}: ${rock(g.me.x, g.me.y)}`);
    for (const h of g.happened.splice(0)) { events[h] = (events[h] ?? 0) + 1; if (h === 'step') { steps.push(t - begun); begun = t; g.enter(g.step + 1); break; } if (h === 'out') steps.push(t - begun); }
  }
  return { steps, game: g, events };
}

test('every line of the opening stays long enough to read', () => {
  FILM_WORDS.forEach(([at, , text], i) => { const till = FILM_WORDS[i + 1]?.[0] ?? FILM; assert.ok(till - at >= text.length / 24, `${(till - at).toFixed(1)} s for: ${text}`); });
  YEARS_WORDS.forEach(([at, text], i) => { const till = YEARS_WORDS[i + 1]?.[0] ?? YEARS; assert.ok(till - at >= text.length / 24, `${(till - at).toFixed(1)} s for: ${text}`); }); assert.ok(TOUCH < FILM);
});
test('the years only run forward, from the first cells to the start of the Cambrian', () => { let last = 4201; for (let t = 0; t <= YEARS; t += 0.1) { const y = yearAt(t); assert.ok(y <= last); last = y; } assert.equal(yearAt(0), 4200); assert.equal(last, 539); });
test('the words about ice and soft bodies come when the count says so', () => { const at = (w: string) => yearAt(YEARS_WORDS.find(([, t]) => t.includes(w))![0]); assert.ok(at('least twice') <= 750 && at('least twice') >= 650); assert.ok(at('soft bodies') < 640); assert.ok(at('oxygen') > 2400); assert.ok(at('inside another') <= 2000); });
test('each step starts in open water, and its water goes round', () => { for (const r of ROOMS) { assert.ok(rock(...r.start) < -4); for (const s of r.streams) { for (let k = 0; k <= 1; k += 0.1) assert.ok(rock(s.x + (s.tx - s.x) * k, s.y + (s.ty - s.y) * k) < -2); assert.ok(flow((s.x + s.tx) / 2, (s.y + s.ty) / 2).pull > 0.9); } } assert.ok(rock(6, MOUTH + 10) < -9); });
test('the level can be finished in a few minutes by following the arrow', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) { const { steps, game } = live(seed); console.log(seed, steps.map(Math.round).join(' '), game.born); assert.ok(game.over, `seed ${seed} got to step ${game.step}, divided ${game.splits}`); assert.ok(steps.reduce((a, b) => a + b) < 330, `${steps}`); }
});
test('somebody careless also gets through', () => { for (const seed of [7, 8, 9]) { const { game, events } = live(seed, false); assert.ok(game.over, `seed ${seed}, step ${game.step}`); assert.ok(events.learn >= 1); } });
test('a virus that has been met is known to the daughters', () => { const g = new FirstCells(3); g.enter(2); const v = g.viruses[0]; const meet = () => { g.me.ill = 0; Object.assign(v, { x: g.me.x, y: g.me.y, dead: 0 }); g.update(1 / 60, { x: 0, y: 0, act: false }); }; g.me.fuel = 0.9; for (let i = 0; i < 600; i++) g.update(1 / 60, { x: 0, y: 0, act: false }); g.known.clear(); g.me.fuel = 0.9; meet(); assert.ok(g.me.fuel < 0.6); const left = g.me.fuel; meet(); assert.ok(g.me.fuel >= left); });

test('a clumsy player, slow to turn and often going the wrong way, gets through too', () => {
  for (const seed of [11, 12, 13, 14]) {
    const g = new FirstCells(seed); let t = 0, n = seed, x = 0, y = 0; const roll = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; !g.over && t < 900; i++, t += 1 / 30) {
      if (i % 24 === 0) { const a = g.aim, wrong = roll() < 0.25, way = wrong || !a ? roll() * 6.28 : Math.atan2(a.y - g.me.y, a.x - g.me.x) + (roll() - 0.5) * 1.4; x = Math.cos(way); y = Math.sin(way); }
      g.update(1 / 30, { x, y, act: g.me.fuel >= 1 && i % 90 === 0 }); assert.ok(rock(g.me.x, g.me.y) < 0.6); if (g.happened.splice(0).includes('step')) g.enter(g.step + 1);
    }
    console.log('clumsy', seed, Math.round(t)); assert.ok(g.over && t < 480, `seed ${seed} got to step ${g.step} after ${Math.round(t)} s`);
  }
});
