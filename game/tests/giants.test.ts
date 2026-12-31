import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Swimmer } from '../src/creature/swimmer.ts';
import { ANOMALOCARIS } from '../src/data/swimmers.ts';
import { PROWLERS } from '../src/game/delta.ts';
import { Raptor, inGrasp } from '../src/game/raptor.ts';
import { Stalker, type Hunting } from '../src/game/stalker.ts';
import { HUNTERS } from '../src/game/tiny.ts';

const D = 1 / 60, seeded = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Watches a path: how hard it changes speed and swing from one frame to the next, in body lengths, and how long it spins on the spot. */
class Path {
  jolt = 0; swerve = 0; spun = 0; time = 0; way = 0; private v: number[] | null = null; private w = 0;
  add(from: number[], to: number[], turned: number, L: number): void {
    const v = to.map((n, i) => (n - from[i]) / D / L), sp = Math.hypot(...v), w = wrap(turned) / D; this.time += D; this.way += sp * D; if (Math.abs(w) > 1.2 && sp < 0.25) this.spun += D;
    if (this.v) { this.jolt = Math.max(this.jolt, Math.hypot(v[0] - this.v[0], v[1] - this.v[1], v[2] - this.v[2])); this.swerve = Math.max(this.swerve, Math.abs(w - this.w)); } this.v = v; this.w = w;
  }
  cut(): void { this.v = null; }
}

const hunt = (how: Hunting, way: 'still' | 'dodge', dash: number) => {
  const path = new Path(); let darts = 0, caught = 0, struck = 0;
  for (let n = 0; n < 12; n++) {
    const m = new Stalker({ ...how }, seeded(n * 7 + 3)), me = { x: 0, y: (how.high[0] * 2 + how.high[1]) / 3, z: 0, vx: 0, vz: 0, length: how.length / 3, speed: 5, hidden: false, wanted: true }; let at = 0; m.begin(0, 0, how.sight * 1.2, () => 0); m.leave = 1; path.cut();
    for (let t = 0; t < 120; t += D) {
      const was = m.mood, from = [m.x, m.y, m.z], yaw = m.yaw, lost = m.escaped; me.vx = me.vz = 0;
      if (way === 'dodge' && was === 'dart') { me.vx = Math.cos(m.yaw) * dash; me.vz = -Math.sin(m.yaw) * dash; me.x += me.vx * D; me.z += me.vz * D; }
      const got = m.update(D, me, () => 0, how.sight * 1.3); path.add(from, [m.x, m.y, m.z], m.yaw - yaw, how.length);
      if (was !== 'dart' && m.mood === 'dart') { darts++; at = t; } if (got) { caught++; struck += t - at; } if (m.escaped > lost) m.leave = Math.max(m.leave, 14);
    }
  }
  return { path, darts, hits: caught / darts, strike: struck / caught };
};
test('the big hunters of the delta and the tiny hunters curve round, never spin on the spot, and speed up instead of jumping', () => {
  for (const [name, how, dash, jolt] of [['amplectobelua', PROWLERS.amplectobelua, 45, 0.5], ['shadow', HUNTERS.shadow, 160, 0.4]] as const) for (const way of ['still', 'dodge'] as const) {
    const { path } = hunt(how, way, dash); assert.ok(path.spun / path.time < 0.03, `${name} spins ${(path.spun / path.time * 100).toFixed(1)} % of the time`); assert.ok(path.jolt < jolt, `${name} jolts by ${path.jolt.toFixed(2)} lengths a second in a frame`); assert.ok(path.swerve < 1, `${name} swings round by ${path.swerve.toFixed(2)} in a frame`);
  }
});
test('smoother hunters are as dangerous as before: they catch who sits still, fast, and miss who dashes aside', () => {
  const still = hunt(PROWLERS.amplectobelua, 'still', 45), aside = hunt(HUNTERS.henningsmoenicaris, 'dodge', 130);
  assert.ok(still.darts >= 12 && still.hits > 0.95, `${still.darts} darts, ${still.hits}`); assert.ok(still.strike < 0.35, `${still.strike} s`); assert.ok(aside.hits < 0.5, `${aside.hits}`);
});

const fins = { cruise: 21, dash: 34, turn: 1.15, climb: 11, keel: 4.2, ceiling: 70, dashTime: 2.4, rest: 5, bulk: { front: 21, back: 19, wide: 8, tall: 3.2 } }, L = 30;
const swimmer = (heavy: boolean) => { const s = new Swimmer(fins, { height: () => 0, dig() {} } as never, { push: () => ({ hit: false, twist: 0, back: 0 }) } as never); s.size = L / ANOMALOCARIS.length.value; s.heavy = heavy; s.place(80, 0, -1.5, 26); return s; };
test('Anomalocaris overhead keeps way on, banks into wide turns and still catches who stands still', () => {
  const path = new Path(); let looks = 0, hits = 0, slow = 0, stare = 0;
  for (let n = 0; n < 8; n++) {
    const m = new Raptor(seeded(n * 5 + 3)), s = swimmer(true), t = { x: 0, y: 2, z: 0, speed: 0, hidden: false, sheltered: false, wanted: true, quick: false }; m.begin(); m.timer = 0; path.cut();
    for (let k = 0; k < 150 * 60; k++) {
      const p = s.position, b = { x: p.x, y: p.y, z: p.z, yaw: s.yaw, length: L, floor: 0 }, was = m.mood, w = m.update(D, b, t as never), from = [p.x, p.y, p.z], yaw = s.yaw; s.update(D, w, () => {}); path.add(from, [p.x, p.y, p.z], s.yaw - yaw, L);
      if (was !== 'notice' && m.mood === 'notice') looks++; if (m.mood === 'notice') { stare += D; if (Math.hypot(p.x - from[0], p.z - from[2]) / D / L < 0.05) slow += D; } if (w.grab && inGrasp(b, t.x, t.y, t.z)) hits++;
    }
  }
  assert.ok(looks >= 8, `${looks} hunts`); assert.ok(hits / looks > 0.9, `${hits} of ${looks}`); assert.ok(slow / stare < 0.1, `hangs still for ${(slow / stare * 100).toFixed(0)} % of its stare`); assert.ok(path.spun / path.time < 0.03); assert.ok(path.jolt < 0.1, `jolts by ${path.jolt.toFixed(2)}`); assert.ok(path.swerve < 0.1, `swings by ${path.swerve.toFixed(2)}`);
});
/** A second and a half on the stick: ahead, hard aside with a dash, and up. */
const drive = (s: Swimmer) => { for (let k = 0; k < 90; k++) s.update(D, { x: k < 30 ? 0 : 1, z: k < 30 ? -1 : 0.2, up: k < 60 ? 0 : 1, dash: k > 30 }, () => {}); return [s.position.x, s.position.y, s.position.z, s.yaw, s.turn]; };
test('the player\'s Anomalocaris answers the stick as it always did', () => {
  const was = [75.16984, 31.25904, -5.43912, -2.93011, -0.94553]; drive(swimmer(false)).forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 1e-3, `${i}: ${v}, not ${was[i]}`));
});
