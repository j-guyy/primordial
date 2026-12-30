import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { Hangman, type Below } from '../src/game/hangman.ts';
import { ISOTELUS_STAGES, Life, SOFT_TIME } from '../src/game/life.ts';
import { Storm } from '../src/world/storm.ts';

const prey = (o: Partial<Below> = {}): Below => ({ x: 0, z: 0, length: 8, walk: 6, hidden: false, rolled: false, wanted: true, ...o });
/** Lets one hang about for `sec` seconds. `move` may change the prey. Returns how often its arms closed on the prey and what moods it went through. */
const hang = (seed: number, sec: number, p: Below, move: (h: Hangman, t: number) => void = () => {}, high = 0) => {
  const h = new Hangman(rng(seed)); h.begin(30, 20, 26); h.sated = 0; let grabs = 0; const moods = new Set<string>();
  for (let t = 0; t < sec; t += 1 / 60) { move(h, t); if (h.update(1 / 60, p, () => high)) { grabs++; h.leave(); } moods.add(h.mood); assert.ok(Number.isFinite(h.x + h.z + h.h) && h.h >= 0 && h.h < 200); }
  return { h, grabs, moods };
};

test('Treptoceras drops on a small animal that stays under it, after a warning', () => {
  for (let s = 1; s < 9; s++) { let warned = 0; const r = hang(s, 90, prey(), (h) => { if (h.mood === 'notice') warned += 1 / 60; }); assert.ok(r.grabs >= 1, `seed ${s}`); assert.ok(warned > 1.5); }
});
test('Treptoceras finds no way into a rolled-up animal, and lets go', () => {
  for (let s = 1; s < 9; s++) { const p = prey(), r = hang(s, 90, p, (h) => { p.rolled = h.mood !== 'drift'; }); assert.equal(r.grabs, 0); assert.ok(r.h.foiled >= 1, `seed ${s}`); }
});
test('Treptoceras misses an animal that walks away when the shadow falls', () => {
  for (let s = 1; s < 9; s++) { const p = prey(), r = hang(s, 90, p, (h) => { if (h.mood === 'notice' || h.mood === 'drop') p.x += (p.walk * 1.8) / 60; }); assert.equal(r.grabs, 0, `seed ${s}`); }
});
test('Treptoceras leaves hidden, large and sheltered animals alone', () => {
  for (const [p, high] of [[prey({ hidden: true }), 0], [prey({ wanted: false }), 0], [prey(), 12]] as [Below, number][]) { const r = hang(3, 90, p, undefined, high); assert.equal(r.grabs, 0); assert.ok(!r.moods.has('drop')); }
});

test('a storm warns, surges and clears, and comes back', () => {
  const s = new Storm(rng(5)), seen: string[] = []; s.onPhase = (p) => seen.push(p); let early = 0, most = 0;
  for (let t = 0; t < 420; t += 1 / 30) { s.update(1 / 30, true); if (s.phase === 'warning') early = Math.max(early, s.push); if (s.phase === 'surge') most = Math.max(most, s.push); assert.ok(s.dark >= 0 && s.dark < 1 && s.murk < 1); }
  assert.deepEqual(seen.slice(0, 5), ['warning', 'surge', 'clearing', 'calm', 'warning']); assert.ok(early < 0.05, 'no drag before the surge'); assert.ok(most > 0.7);
  const still = new Storm(rng(5)); for (let i = 0; i < 9000; i++) still.update(1 / 30, false); assert.equal(still.phase, 'calm', 'none comes while the game waits');
});

test('Isotelus grows from 4 to 37 cm in four moults, and a hard shell of 37 cm is left alone', () => {
  const l = new Life(null, ISOTELUS_STAGES); let moults = 0; assert.equal(l.length, 4);
  while (!l.adult) { assert.ok(l.hunted); while (!l.ready) l.eat(); for (let i = 0; i < 400 && l.ready; i++) if (l.moult(1 / 60, true)) moults++; assert.ok(l.soft === 1 && l.hunted); for (let i = 0; i < SOFT_TIME * 61; i++) l.update(1 / 60); }
  assert.equal(moults, 4); assert.ok(Math.abs(l.length - 37) < 0.1); assert.ok(!l.hunted);
});
test('a storm can wound but never kill', () => {
  const l = new Life(null, ISOTELUS_STAGES); for (let i = 0; i < 50; i++) { l.batter(); l.update(1); } assert.ok(l.alive); l.wound = 0; l.grace = 0; assert.ok(l.batter()); assert.ok(!l.batter()); assert.equal(l.scar, 0);
});
