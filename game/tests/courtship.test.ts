import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clamp, rng, wrapAngle } from '../src/core/noise.ts';
import { Courtship, LEVEL, type Suit } from '../src/game/courtship.ts';
import { bed, down } from '../src/game/rafts.ts';

const DT = 1 / 30;
type Key = { yaw: number; go: boolean; up: number; dash?: boolean };
/** Plays it with a simple body that steers as the real one does. */
function play(seed: number, how: (c: Courtship, me: Suit, t: number) => Key, max = 300, late = 0) {
  const c = new Courtship(rng(seed)), me: Suit = { x: 0, y: LEVEL, z: -300, yaw: 0, speed: 0, rise: 0, turn: 0, dashing: false }, words: Record<string, number> = {}, lag: Key[] = []; c.start(me); let t = 0;
  for (; t < max && c.phase !== 'done'; t += DT) {
    lag.push(how(c, me, t)); const k = lag.length > late / DT ? lag.shift()! : lag[0], slow = c.phase === 'carry' ? 0.6 : 0.75; me.dashing = !!k.dash; me.turn += (clamp(wrapAngle(k.yaw - me.yaw) * 3.5, -3.4, 3.4) - me.turn) * (1 - Math.exp(-6 * DT)); me.yaw += me.turn * DT; me.speed += ((k.go ? (k.dash ? 132 : 58 * slow) : 0) - me.speed) * (1 - Math.exp(-2 * DT)); me.rise += (k.up * 40 * slow - me.rise) * (1 - Math.exp(-4 * DT)); me.x += Math.sin(me.yaw) * me.speed * DT; me.z += Math.cos(me.yaw) * me.speed * DT; me.y = Math.max(bed(me.x, me.z) + 3, me.y + (me.rise - (c.phase === 'carry' ? 8 : 0)) * DT); const w = c.update(DT, me); if (w) words[w] = (words[w] ?? 0) + 1;
  }
  return { t, c, words, me };
}
let end = 1;
/** To and fro before her eyes, as the hints say. */
const dance = (off = 15) => (c: Courtship, me: Suit): Key => {
  const F = c.female, L = c.light, up = Math.abs(LEVEL - me.y) > 3 ? Math.sign(LEVEL - me.y) : 0; if (c.phase === 'take') return { yaw: me.yaw, go: false, up: 0 }; if (c.phase === 'carry') return { yaw: Math.atan2(L.x - me.x, L.z - me.z), go: true, up: me.y < LEVEL - 4 ? 0.4 : 0 };
  const a = Math.atan2(L.x - F.x, L.z - F.z), X = F.x + Math.sin(a) * off + Math.cos(a) * 18 * end, Z = F.z + Math.cos(a) * off - Math.sin(a) * 18 * end; if (Math.hypot(X - me.x, Z - me.z) < 9) end = -end; return { yaw: Math.atan2(X - me.x, Z - me.z), go: true, up };
};
test('whoever passes to and fro before her is chosen within about two minutes', () => { for (let s = 1; s < 12; s++) { const r = play(s, dance()); assert.equal(r.c.phase, 'done', `${s}: ${JSON.stringify(r.words)}`); assert.ok(r.t > 22 && r.t < 130, `${r.t}`); } });
test('a slow hand gets there too', () => { let done = 0; for (let s = 1; s < 9; s++) if (play(s, dance(17), 400, 0.35).c.phase === 'done') done++; assert.ok(done >= 7, `${done}`); });
test('holding a key, circling, or staring at her wins nobody', () => {
  for (let s = 1; s < 7; s++) {
    assert.equal(play(s, () => ({ yaw: 0, go: true, up: 0 }), 200).c.wins, 0); assert.notEqual(play(s, (_, me) => ({ yaw: me.yaw + 2, go: true, up: 0 }), 200).c.phase, 'done');
    assert.equal(play(s, (c, me) => ({ yaw: Math.atan2(c.female.x - me.x, c.female.z - me.z), go: Math.hypot(c.female.x - me.x, c.female.z - me.z) > 20, up: 0 }), 150).c.wins, 0);
  }
});
test('rivals come one after another, and everything happens over the deep basin', () => { const c = new Courtship(rng(4)); c.start({ x: 0, y: 0, z: -300 }); assert.equal(c.crowd, 0); c.wins = 1; assert.equal(c.crowd, 1); c.wins = 2; assert.equal(c.crowd, 2); for (let s = 0; s < 20; s++) { const k = new Courtship(rng(s)); k.start({ x: 100, y: 0, z: 100 }); assert.ok(down(k.light.x, k.light.z) > 0.8); } });
test('a dash shakes her off the spine, and a hunter scatters everybody until it has gone', () => {
  let shook = false; const r = play(3, (c, me) => { const k = dance()(c, me); if (c.phase === 'carry' && !shook) { if (c.grip < 0.1) shook = true; return { ...k, dash: true }; } return k; }); assert.ok(r.words.slips >= 1); assert.equal(r.c.phase, 'done');
  const c = new Courtship(rng(1)), me: Suit = { x: 0, y: LEVEL, z: -300, yaw: 0, speed: 0, rise: 0, turn: 0, dashing: false }; c.start(me); for (let i = 0; i < 200; i++) c.update(DT, me); assert.equal(c.update(DT, me, { x: c.light.x + 60, y: 0, z: c.light.z }), 'scattered'); for (let i = 0; i < 90; i++) c.update(DT, me, { x: c.light.x, y: 0, z: c.light.z }); assert.ok(Math.hypot(c.female.x - c.light.x, c.female.z - c.light.z) > 110); assert.equal(c.update(DT, me), 'back');
});
