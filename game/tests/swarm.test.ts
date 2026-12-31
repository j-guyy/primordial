import test from 'node:test';
import assert from 'node:assert/strict';
import { Clouds, Feeder } from '../src/game/clouds.ts';
import { River, Swarm } from '../src/game/swarm.ts';
import { rng } from '../src/core/noise.ts';

const hunter = (f: Feeder) => ({ mouth: f.mouth, x: f.x, y: f.y, z: f.z, yaw: f.yaw, length: f.length, quick: f.quick, net: f.net });
/** Swims straight at a swarm for a while. `quiet` keeps the net shut until it is close, and `surge` races the last stretch. */
function chase(length: number, quiet: boolean, surge: boolean): number {
  const sea = new Clouds(length, 3), f = new Feeder(length), s = new Swarm(rng(8)), S = sea.S; f.y = S * 130; f.fuel = 1; f.net = quiet ? 0 : 1; f.open = !quiet; s.come(hunter(f), S * 45, S * 220); let caught = 0;
  for (let t = 0; t < 40 && !caught; t += 1 / 30) { const d = Math.hypot(s.x - f.mouth.x, s.y - f.mouth.y, s.z - f.mouth.z), close = d < S * 75; f.open = !quiet || close; f.update(1 / 30, { x: s.x - f.x, z: s.z - f.z, up: Math.max(-1, Math.min(1, (s.y - f.y) / (S * 8))), surge: surge && close }, sea, t, false); f.fuel = 1; f.breath = Math.max(f.breath, 0); if (s.update(1 / 30, hunter(f), S * 45, S * 220)) caught = t; } return caught;
}
test('a swarm is caught at every size by coming close with the net shut and then surging', () => { for (const l of [20, 70, 150, 210]) { const t = chase(l, true, true); assert.ok(t > 0 && t < 20, `${l} cm: ${t}`); } });
test('a shut net is noticed later than an open one', () => { const f = new Feeder(70); f.net = 0; const shut = Swarm.notice(hunter(f)); f.net = 1; assert.ok(Swarm.notice(hunter(f)) > shut * 2); });
test('a river runs from one place to the other, carries only those inside, and is much faster than swimming there', () => {
  const a = { x: 0, y: 480, z: 0 }, b = { x: 5000, y: 480, z: 5000 }, r = new River(a, b, 210, 4); assert.ok(Math.hypot(r.points[0].x - a.x, r.points[0].z - a.z) < 1); const end = r.points[r.points.length - 1]; assert.ok(Math.hypot(end.x - b.x, end.z - b.z) < 1);
  for (const q of r.points.slice(1, -1)) { const h = r.at(q); assert.ok(h.on > 0.99); assert.ok(h.x * b.x + h.z * b.z > 0, 'runs towards the bloom'); } assert.equal(r.at({ x: 5000, y: 480, z: -5000 }).on, 0);
  const f = new Feeder(210); assert.ok(r.pace > Feeder.CLOSED * f.quick * 0.8);
});
test('a full-grown Aegirocassis is not sluggish: it turns round within four seconds and swims most of its length in one', () => { const sea = new Clouds(210, 2), f = new Feeder(210); f.open = false; f.net = 0; f.fuel = 1; f.y = 500; for (let t = 0; t < 4; t += 1 / 60) f.update(1 / 60, { x: 0, z: -1, up: 0 }, sea, t); assert.ok(Math.cos(f.yaw) < -0.9, `${f.yaw}`); for (let t = 0; t < 3; t += 1 / 60) f.update(1 / 60, { x: 0, z: -1, up: 0 }, sea, t); assert.ok(f.speed > 170, `${f.speed}`); });
