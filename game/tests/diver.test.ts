import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { Diver, drift, thrust, type Wish } from '../src/creature/diver.ts';
import { Giant, type Small } from '../src/game/giant.ts';
import { Spring } from '../src/game/spring.ts';
import { Life, TREPTOCERAS_STAGES } from '../src/game/life.ts';
import { Residents, SHUT, type Visitor } from '../src/world/residents.ts';
import { Storm } from '../src/world/storm.ts';

const none: Wish = { x: 0, z: 0, up: 0, jet: false, drop: false }, wish = (o: Partial<Wish>): Wish => ({ ...none, ...o });
const sea = (length: number, lumps: number[][] = [], height = length) => { const d = new Diver({ height: (x) => Math.sin(x * 0.05), near: () => lumps, limit: () => {} }); d.length = length; d.place(0, 0, 0, height); return d; };
const run = (d: Diver, sec: number, w: Wish, aim: { x: number; z: number } | null = null) => { for (let t = 0; t < sec; t += 1 / 60) { d.update(1 / 60, w, aim); assert.ok(Number.isFinite(d.x + d.y + d.z + d.tilt)); assert.ok(d.height >= -1e-6, 'never in the mud'); } return d; };

test('it drifts sideways slowly, and rises and sinks faster than that', () => {
  for (const L of [5, 18, 46]) {
    const side = run(sea(L), 4, wish({ x: 1 })); assert.ok(side.speed <= drift(L) * 1.01 && side.speed > drift(L) * 0.9);
    const up = sea(L), y = up.y; run(up, 2, wish({ up: 1 })); assert.ok((up.y - y) / 2 > drift(L) * 1.3); const down = run(sea(L, [], L * 3), 1, wish({ up: -1 })); assert.ok(down.vy < -drift(L)); assert.ok(run(up, 60, wish({ up: 1 })).height <= up.ceiling + 1);
  }
});
test('left alone it hangs still, and a drop lands on what is below and holds there', () => {
  for (const L of [5, 46]) { const d = run(sea(L), 5, none), h = d.height; assert.ok(Math.abs(h - L) < 0.5 && d.speed < 0.01); d.update(1 / 60, wish({ drop: true })); assert.equal(d.mode, 'drop'); let t = 0; while (d.mode === 'drop' && t < 3) { d.update(1 / 60, none, { x: d.reach * 0.8, z: 0 }); t += 1 / 60; } assert.equal(d.mode, 'hold'); assert.ok(t < 1.2, `${t}`); assert.ok(Math.abs(d.x - d.reach * 0.8) < d.reach * 0.75); run(d, 1, wish({ x: 1 })); assert.ok(d.speed < 0.6, 'holds on'); run(d, 0.5, wish({ up: 1 })); assert.equal(d.mode, 'hang'); }
});
test('a jet shoots it up out of reach, costs breath, and tops out at the speed the models reached', () => {
  for (const L of [5, 46]) { const d = sea(L, [], 0); let top = 0; d.update(1 / 60, wish({ jet: true })); for (let i = 0; i < 90; i++) { d.update(1 / 60, none); top = Math.max(top, d.vy); } assert.ok(top <= thrust(L) && top > thrust(L) * 0.8); assert.ok(d.height > L * 0.8 + 5, `${d.height}`); assert.ok(d.breath < 0.8); }
  assert.equal(Math.round(thrust(57)), 120); const d = sea(20, [], 0); let jets = 0, was = 1; for (let i = 0; i < 180; i++) { d.update(1 / 60, wish({ jet: true })); if (d.breath < was - 0.2) jets++; was = d.breath; } assert.ok(jets <= 3);
});
test('a flooded chamber makes it sink, and slower to rise', () => { const a = sea(20, [], 40), b = sea(20, [], 40); b.heavy = 1; run(a, 3, none); run(b, 3, none); assert.ok(b.y < a.y - 3); run(a, 2, wish({ up: 1 })); const y = b.y; run(b, 2, wish({ up: 1 })); assert.ok(b.y > y, 'it can still rise'); assert.ok(b.vy < a.vy * 0.6); });
test('it rests against solid things and is not thrown back', () => {
  const post = Array.from({ length: 12 }, (_, i) => [30, i * 4, 0, 6]).flat(), d = sea(20, [post], 4); let back = 0, most = 0; for (let i = 0; i < 900; i++) { d.update(1 / 60, wish({ x: 1 })); most = Math.max(most, d.x); back = Math.max(back, most - d.x); assert.ok(Math.hypot(d.x - 30, d.z) >= 6 + d.radius - 0.05 || d.y > 44); } assert.ok(back < 0.3, `${back}`);
});

const small = (o: Partial<Small> = {}): Small => ({ x: 0, z: 0, h: 60, length: 18, drift: 5, wanted: true, ...o });
const hunt = (seed: number, p: Small, move: (g: Giant) => void = () => {}) => { const g = new Giant(rng(seed)); g.begin(50, 30, 120, p.length); g.sated = 0; let grabs = 0, warned = 0; for (let t = 0; t < 90; t += 1 / 60) { move(g); if (g.mood === 'notice') warned += 1 / 60; if (g.update(1 / 60, p)) { grabs++; g.leave(); } assert.ok(Number.isFinite(g.x + g.z + g.h)); } return { g, grabs, warned }; };
test('the giant takes one that stays up in open water, after a warning', () => { for (let s = 1; s < 9; s++) for (const length of [5, 18, 30]) { const r = hunt(s, small({ length, h: Giant.safe(length) * 1.7, drift: drift(length) })); assert.ok(r.grabs >= 1, `seed ${s}, ${length} cm`); assert.ok(r.warned > 2.3); } });
test('hiding beside something ends the hunt, and a hungry giant looks down to the mud', () => {
  for (let s = 1; s < 9; s++) { const p = small(), r = hunt(s, p, (g) => { p.hidden = g.hunting; }); assert.equal(r.grabs, 0, `seed ${s}`); assert.ok(r.g.escaped >= 1); }
  const g = new Giant(rng(2)); g.begin(20, 10, 120, 18); g.sated = 0; let at = 0; for (let t = 0; t < 60 && !at; t += 1 / 60) { g.update(1 / 60, small({ h: 3 })); if (g.mood === 'notice') at = t; } assert.ok(at > 12 && at < 45, `${at}`);
});
test('a jet out from under its arms saves it, and drifting on does not', () => {
  for (const L of [5, 10, 18, 30]) for (const jets of [true, false]) {
    let grabs = 0; for (let s = 1; s < 9; s++) {
      const d = sea(L), g = new Giant(rng(s)), G = [48, 80, 120, 165][[5, 10, 18, 30].indexOf(L)]; g.begin(20, 10, G, L); g.sated = 0; g.hunger = 30; let n = 0, spread = 0;
      for (let t = 0; t < 60 && g.mood !== 'leave'; t += 1 / 60) { spread = g.mood === 'spread' ? spread + 1 / 60 : 0; d.update(1 / 60, wish({ x: 1, jet: jets && spread > 0.35 })); if (g.update(1 / 60, { x: d.x, z: d.z, h: d.height, length: L, drift: drift(L), wanted: true, vx: d.vx, vz: d.vz })) n++; } if (n) grabs++;
    }
    assert.ok(jets ? grabs === 0 : grabs >= 7, `${L} cm, ${jets ? 'with' : 'without'} a jet: caught in ${grabs} of 8`);
  }
});
test('a sea scorpion springs at one that hangs just above it, and misses one that jets aside', () => {
  [5, 10, 18, 30].forEach((L, i) => { const len = [18, 28, 38, 46][i]; for (const late of [9, 0.3]) {
    const d = sea(L, [], len * 0.8), s = new Spring(), b = { x: -len * 0.5, z: 0 }; let got = false, crouch = 0; for (let t = 0; t < 2.2; t += 1 / 60) { crouch = s.state === 'crouch' ? crouch + 1 / 60 : 0; d.update(1 / 60, wish({ x: late < 9 ? 1 : 0, jet: crouch > late })); got = s.update(1 / 60, !s.missed, b, { x: d.x, z: d.z, h: d.height, length: L }, len) || got; } assert.equal(got, late === 9, `${L} cm, jets after ${late} s`);
  } });
  const s = new Spring(); for (let t = 0; t < 3; t += 1 / 60) assert.equal(s.update(1 / 60, true, { x: 0, z: 0 }, { x: 0, z: 0, h: 70, length: 18 }, 38), false, 'far above it is out of reach');
});

test('Flexicalymene can be caught from straight above, but rolls up for one that drifts in low', () => {
  for (const L of [5, 10, 18, 30, 46]) for (const above of [true, false]) {
    const r = new Residents({ height: () => 0, dig: () => {} }, [], [], new Storm(rng(3)), 1500, 1, rng(L)), me: Visitor = { x: 0, z: 0, yaw: 0, length: L, speed: 0, digging: false, above: L, body: L * 0.1 }, b = r.bugs[0], d = sea(L); r.gather(me); d.y = above ? d.floor + L * 0.9 + 2 : d.floor + 1.2; d.z = above ? 0 : -25 - L; Object.assign(b, { x: 0, z: 0, yaw: 0, act: 0, ball: false, timer: 99, stride: -1, fright: 0 });
    if (above) d.update(1 / 60, wish({ drop: true })); let t = 0;
    while (t < 20 && (above ? d.mode === 'drop' : Math.hypot(d.x, d.z) > d.reach * 0.8)) { d.update(1 / 60, above ? none : wish({ z: 1 }), above ? b : null); Object.assign(me, { x: d.x, z: d.z, above: d.height, speed: Math.hypot(d.speed, d.vy) }); r.update(1 / 60, me, [], true); t += 1 / 60; }
    assert.equal(b.act > SHUT, !above, `${L} cm, ${above ? 'dropping' : 'drifting'}: ${b.act}`);
  }
});
test('Treptoceras grows from 5 to 46 cm without ever going soft', () => { const l = new Life(null, TREPTOCERAS_STAGES); let steps = 0; while (!l.adult) { assert.ok(l.hunted); l.eat(); if (l.grow()) steps++; assert.equal(l.soft, 0); } assert.equal(steps, 4); for (let i = 0; i < 900; i++) l.update(1 / 60); assert.ok(Math.abs(l.length - 46) < 0.1 && !l.hunted); assert.equal(l.bite(), 'hurt'); assert.equal(l.scar, 0); assert.equal(new Life(l.save(), TREPTOCERAS_STAGES).stage, 4); });
