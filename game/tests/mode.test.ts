import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { rng } from '../src/core/noise.ts';
import { GUIYU, MEGAMASTAX, Prowler } from '../src/game/bay.ts';
import { Breath } from '../src/game/delta.ts';
import { Giant } from '../src/game/giant.ts';
import { Hangman } from '../src/game/hangman.ts';
import { Hunter, noticeRange, type Prey } from '../src/game/hunter.ts';
import { GIANT, LURKER, Raider } from '../src/game/lagoon.ts';
import { AMPYX_STAGES, PROWLERS as MOROCCO } from '../src/game/fezouata.ts';
import { ANOMALOCARIS_STAGES, Life, PIKAIA_STAGES, WOUND_TIME } from '../src/game/life.ts';
import { Blind } from '../src/game/line.ts';
import { lenient, locked, mode, MODES, setMode, type ModeId } from '../src/game/mode.ts';
import { sightRange, type Target } from '../src/game/raptor.ts';
import { Stalker } from '../src/game/stalker.ts';
import { Air, HUNTERS } from '../src/game/tiny.ts';

afterEach(() => setMode('medium'));
const each = <T>(f: () => T): T[] => (['easy', 'medium', 'hard'] as ModeId[]).map((id) => { setMode(id); return f(); });
const falls = (v: number[], what: string) => assert.ok(v[0] > v[1] && v[1] > v[2], `${what}: ${v}`), rises = (v: number[], what: string) => falls([...v].reverse(), what);

test('medium is the game as it was balanced', () => {
  const { sight, warn, peace, heal, hunger, air, lifts, kept } = MODES.medium; assert.deepEqual([sight, warn, peace, heal, hunger, air, lifts, kept], [1, 1, 1, 1, 1, 1, 0, 0.5]); assert.equal(lenient(), 1); assert.equal(locked(0.22, 1), 0.22); assert.equal(mode.id, 'medium');
  assert.equal(new Life().woundTime, WOUND_TIME);
});

test('a life is kinder or harsher', () => {
  const steps = (f: () => boolean) => { let t = 0; while (!f() && t < 1e4) t++; return t / 30; };
  rises(each(() => { const l = new Life(null, PIKAIA_STAGES); l.bite(); return steps(() => { l.update(1 / 30); return l.wound <= 0; }); }), 'healing');
  falls(each(() => { const l = new Life(null, ANOMALOCARIS_STAGES); return steps(() => l.hunger(1 / 30)); }), 'hunger');
  falls(each(() => { const l = new Life({ food: 4 }, AMPYX_STAGES); l.die(); return l.kept; }), 'what is kept'); falls(each(() => { const l = new Life(); l.restart(); return l.grace; }), 'a safe start');
  falls(each(() => { const a = new Air(); return steps(() => a.update(1 / 30, { fluff: false, stale: 1, mud: 0, tumbling: false })); }), 'bad water'); falls(each(() => { const b = new Breath(); return steps(() => b.update(1 / 30, 1, 0)); }), 'fresh water');
});

/** Seconds from the moment a hunter makes out the player until it is on its way. */
const DT = 1 / 60, warned = (step: () => string, before: string[], from: string) => { let t = 0, at = NaN; for (; t < 90; t += DT) { const m = step(); if (Number.isNaN(at) && before.includes(m)) at = t; if (m === from && !Number.isNaN(at)) return t - at; } return NaN; };
test('every kind of hunter gives more or less warning', () => {
  const open = { hidden: false, wanted: true }, flat = () => 0;
  for (const [name, how] of [['Sweden', HUNTERS.henningsmoenicaris], ['Morocco', MOROCCO.elder.how]] as const) falls(each(() => { const s = new Stalker(how, rng(3)), me = { x: 0, y: how.high[0], z: 0, vx: 0, vz: 0, length: 3, speed: 14, ...open }; s.begin(0, 0, how.sight * 0.5, flat); return warned(() => { s.update(DT, me, flat, how.sight); return s.mood; }, ['notice'], 'dart'); }), name);
  for (const how of [MEGAMASTAX, GUIYU]) falls(each(() => { const p = new Prowler(how, rng(4)), bay = { colonies: [], thickets: [] } as any; p.place(0, 0, 0); p.yaw = 0; return warned(() => { p.update(DT, { x: 0, y: 10, z: how.sight * 0.8, length: 18, cover: 0 }, bay, flat); return p.mood; }, ['windup'], 'charge'); }), 'Qujing');
  for (const how of [GIANT, LURKER]) falls(each(() => { const r = new Raider(how); r.place(0, 0, 0); return warned(() => { r.update(DT, { x: 0, z: how.range * 0.9, length: 4, plain: true, stir: 1 }); return r.mood; }, ['rear'], 'lunge'); }), 'New York');
  falls(each(() => { const h = new Hangman(rng(2)); h.begin(0, 0, 26); h.sated = 0; return warned(() => { h.update(DT, { x: 0, z: 0, length: 10, walk: 6, rolled: false, ...open }, flat); return h.mood; }, ['notice'], 'drop'); }), 'Ohio, from above');
  falls(each(() => { const g = new Giant(rng(2)); g.begin(0, 0, 120, 18); g.sated = 0; return warned(() => { g.update(DT, { x: 0, z: 0, h: 30, length: 18, drift: 8, wanted: true }); return g.mood; }, ['notice'], 'reach'); }), 'Ohio, the giant');
  falls(each(() => { const h = new Hunter(rng(4)), self = { x: 0, z: 0, yaw: 0, half: 6, radius: 3 }; h.begin(0, 0); return warned(() => { h.update(DT, self, { x: 0, z: 12, altitude: 0, length: 3, speed: 5, digging: false, soft: false, ...open }, []); return h.mood; }, ['notice'], 'chase'); }), 'a walking hunter');
});

test('hunters see the player from farther or less far, and each other as before', () => {
  const p: Prey = { x: 0, z: 0, altitude: 0, length: 3, speed: 5, digging: false, hidden: false, soft: false, wanted: true }, t: Target = { x: 0, y: 0, z: 0, speed: 3, hidden: false, sheltered: false, wanted: true };
  rises(each(() => noticeRange(p)), 'walking'); rises(each(() => sightRange(t)), 'from above'); assert.equal(new Set(each(() => noticeRange({ ...p, other: true }))).size, 1); assert.equal(new Set(each(() => sightRange({ ...t, quick: true }))).size, 1);
  const r = new Raider(GIANT), q = { x: 0, z: GIANT.sight * 0.95, length: 4, plain: true, stir: 1 }; assert.deepEqual(each(() => r.sees({ ...q, me: true })), [false, true, true]); assert.deepEqual(each(() => r.sees(q)), [true, true, true]);
});

test('black mud and the rake give an Ampyx more or less time', () => {
  const run = (): [number, number] => { const s = new Blind(3, false); s.raked = true; s.callRake(0); s.update(DT, { x: 0, z: 0, hurry: false, still: true }); const clock = -s.rake!.clock; s.foul = () => 1; s.calm = false; let t = 0; while (s.breath > 0 && t < 60) { s.update(DT, { x: 0, z: 0, hurry: false, still: true }); t += DT; } return [clock, t]; };
  const all = each(run); falls(all.map((a) => a[0]), 'the rake'); falls(all.map((a) => a[1]), 'black mud');
});
