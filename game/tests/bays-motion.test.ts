import test from 'node:test';
import assert from 'node:assert/strict';
import { rng, wrapAngle } from '../src/core/noise.ts';
import { BAY, cover, GUIYU, MEGAMASTAX, Nests, layOut, Prowler, Rival, type Bay } from '../src/game/bay.ts';
import { Giant } from '../src/game/giant.ts';
import { Hangman } from '../src/game/hangman.ts';
import { Residents } from '../src/world/residents.ts';
import { Storm } from '../src/world/storm.ts';

/** Animals have weight: from one frame to the next neither how fast they go nor how fast they turn may jump. */
const DT = 1 / 60, flat = () => 0, mud = { height: () => 0, dig: () => {} } as any;
/** The largest change of speed within one frame, in lengths per second. */
class Jolt { most = 0; private p: number[] | null = null; private v: number[] | null = null; private length: number; constructor(length: number) { this.length = length; } see(x: number, y: number, z: number): void { const p = [x, y, z], v = this.p && p.map((q, i) => (q - this.p![i]) / DT); if (v && this.v) this.most = Math.max(this.most, Math.hypot(...v.map((q, i) => q - this.v![i])) / this.length); this.p = p; this.v = v; } }

test('a big fish that rams the corals stops within a moment, not within a frame, and thrusts at them without leaping', () => {
  const world: Bay = { thickets: [{ x: 0, z: 260, r: 60, top: 60, ways: 'middling' }], colonies: [] };
  for (const how of [MEGAMASTAX, GUIYU]) for (let seed = 0; seed < 12; seed++) {
    const h = new Prowler(how, rng(seed)), j = new Jolt(how.length); h.place(0, 260 - 60 - how.length * 2.2, 0); h.yaw = 0; let crash = 0, poke = 0;
    for (let t = 0; t < 14; t += DT) { const inside = h.mood === 'charge' || crash > 0, p = { x: 0, y: 8, z: inside ? 260 : 190 }, e = h.update(DT, { ...p, length: 9, cover: cover(world, p, 0) }, world, flat); if (e === 'crash') crash++; if (e === 'poke') poke++; j.see(h.x, h.y, h.z); }
    assert.ok(crash && poke, `${crash} ${poke}`); assert.ok(j.most < 1.1, `${j.most} for ${seed}`);
  }
});
test('on its rounds a big fish swings wide, and never wheels about on the spot', () => {
  for (let seed = 0; seed < 8; seed++) { const h = new Prowler(MEGAMASTAX, rng(seed)); h.place(0, 0, 0); let sharp = 0, was = h.yaw, n = 0; for (let t = 0; t < 120; t += DT) { h.update(DT, null, { thickets: [], colonies: [] }, flat); if (t > 6) { n++; if (Math.abs(wrapAngle(h.yaw - was)) / DT > 0.52) sharp++; } was = h.yaw; assert.ok(Math.hypot(h.x, h.z) < BAY); } assert.equal(sharp, 0, `${sharp} of ${n}`); }
});
test('a rival is knocked back over a moment, and turns with a swing', () => {
  let knocks = 0; for (let seed = 0; seed < 10; seed++) { const r = new Rival(rng(seed)), me = { x: 0, y: 10, z: 0, length: 20, ramming: false }, j = new Jolt(18); r.begin(90, 10, 0, 18, 3); let spin = 0, was = r.yaw; for (let t = 0; t < 30 && r.here; t += DT) { if (r.mood === 'lunge') me.x += 70 * DT; me.ramming = r.mood === 'spent'; if (me.ramming) { me.x += (r.x - me.x) * 0.05; me.z += (r.z - me.z) * 0.05; } if (r.update(DT, me, { x: 0, z: 0 }) === 'knocked') knocks++; j.see(r.x, r.y, r.z); const s = wrapAngle(r.yaw - was) / DT; if (t > DT) assert.ok(Math.abs(s - spin) < 1.8, `turn jumps by ${s - spin}`); spin = s; was = r.yaw; } assert.ok(j.most < 2.6, `${j.most}`); }
  assert.ok(knocks > 5);
});
test('what is dug out of the mud starts off, bolts and dives without a leap', () => {
  const N = new Nests(layOut(), 9, rng(2)); N.gather({ x: 0, z: 0 }, 260); const n = N.list.find((o) => o.many === 5)!; for (let i = 0; i < 90 && !N.loose.length; i++) N.dig(DT, n, 0, 0); const all = N.loose.map((b) => ({ b, j: new Jolt(2.3), y: b.y })); for (let t = 0; t < 5; t += DT) { N.update(DT, n, 260, flat); for (const a of all) if (a.b.left > 0) { assert.ok(Math.abs(a.b.y - a.y) < 0.4, `${a.b.y - a.y}`); a.y = a.b.y; a.j.see(a.b.x, 0, a.b.z); } } assert.ok(all.every((a) => a.j.most < 4.5), `${all.map((a) => a.j.most)}`);
});
test('hanging nautiloids go by squirts that swell and fade, and press off after a hunt without a jolt', () => {
  for (let seed = 0; seed < 10; seed++) { const m = new Hangman(rng(seed)), j = new Jolt(16); let up = new Jolt(16), most = 0, left = false; m.begin(30, 30, 16); for (let t = 0; t < 60; t += DT) { const drops = m.mood === 'drop'; if (m.update(DT, { x: 0, z: 0, length: 8, walk: 6, hidden: false, rolled: false, wanted: true }, flat)) { m.leave(true); left = true; } j.see(m.x, 0, m.z); if (drops) up = new Jolt(16); else up.see(0, m.h, 0); most = Math.max(most, up.most); } assert.ok(left); assert.ok(j.most < 0.05, `sideways ${j.most}`); assert.ok(most < 0.4, `${most}`); }
});
test('hanging nautiloids turn slowly, lean without a jolt, and drift in one direction', () => {
  const giant = new Giant(rng(4)); giant.begin(60, 60, 100, 16); const small = new Hangman(rng(4)); small.begin(30, 30, 16);
  let spun = 0; for (const [m, go] of [[giant, () => { giant.update(DT, { x: 0, z: 0, h: 30, length: 16, drift: 8, wanted: true }); }], [small, () => { small.update(DT, { x: 0, z: 0, length: 8, walk: 6, hidden: false, rolled: false, wanted: true, visit: 3 }, flat); }]] as const) { let yaw = m.sway.yaw, tilt = m.sway.tilt, act = m.sway.act; for (let t = 0; t < 120; t += DT) { go(); const w = m.sway; spun = Math.max(spun, Math.abs(wrapAngle(w.yaw - yaw)) / DT); assert.ok(Math.abs(wrapAngle(w.yaw - yaw)) / DT < 0.52); assert.ok(Math.abs(w.tilt - tilt) < 0.02 && Math.abs(w.act - act) < 0.2); yaw = w.yaw; tilt = w.tilt; act = w.act; } } assert.ok(spun > 0.05);
});
test('a trilobite walks, turns and unrolls smoothly, also between rocks', () => {
  const rand = rng(6), rocks = Array.from({ length: 160 }, () => { const r = 1.5 + rand() * 3; return { x: (rand() - 0.5) * 160, z: (rand() - 0.5) * 160, r, wide: r, h: 3, top: 3, slim: false }; }), r = new Residents(mud, rocks as any, [], new Storm(rng(6)), 1500, 1, rng(6)), me = { x: 0, z: 0, yaw: 0, length: 15, speed: 0, digging: false }; r.gather(me);
  const was = r.bugs.map((b) => ({ yaw: b.yaw, spin: 0, x: b.x, z: b.z, v: 0 })); let sharp = 0, n = 0; for (let i = 0; i < 60 * 60; i++) { r.update(DT, me, [], true); r.bugs.forEach((b, k) => { const w = was[k], spin = wrapAngle(b.yaw - w.yaw) / DT, v = Math.hypot(b.x - w.x, b.z - w.z) / DT; if (i > 60 && b.act < 0.01 && v < 40 && w.v < 40) { n++; if (Math.abs(spin - w.spin) > 0.5) sharp++; } Object.assign(w, { yaw: b.yaw, spin, x: b.x, z: b.z, v }); }); }
  assert.ok(n > 5000); assert.ok(sharp / n < 0.001, `${sharp} of ${n}`);
});
