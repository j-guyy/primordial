import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, Clouds, Feeder, NODES, Straight, type Cloud } from '../src/trials/feeding-sim.ts';

/** A player who sees only as far as the haze lets them: rides each cloud from end to end, and opens the net only inside. */
export function steer(length: number, seed: number, seconds = 180): { me: Feeder; straight: Straight; wait: number } {
  const sea = new Clouds(length, seed), me = new Feeder(length); begin(me, sea); const straight = new Straight(me), dt = 1 / 20, done = new Set<string>(); let ride: Cloud | null = null, at = 0, dir = 1, wait = 0, longest = 0;
  for (let t = 0; t < seconds; t += dt) {
    const near = sea.near(me, t); if (ride) ride = near.find((c) => c.key === ride!.key) ?? null;
    if (!ride) { const d = (c: Cloud) => { const e = [c.nodes[0], c.nodes[NODES - 1]].map((n) => Math.hypot(n.x - me.x, (n.y - me.y) * 2, n.z - me.z)); return Math.min(...e); }; const pick = near.filter((c) => !c.silt && !done.has(c.key)).sort((a, b) => d(a) - d(b))[0]; if (pick) { ride = pick; const a = pick.nodes[0], b = pick.nodes[NODES - 1], n = (q: typeof a) => Math.hypot(q.x - me.x, q.z - me.z); dir = n(a) < n(b) ? 1 : -1; at = dir > 0 ? 0 : NODES - 1; } }
    let x = 0, z = 0, up = 0; if (ride) { let to = ride.nodes[at]; const m = me.mouth; if (Math.hypot(to.x - m.x, to.z - m.z) < 22 * sea.S) { at += dir; if (at < 0 || at >= NODES) { done.add(ride.key); ride = null; } else to = ride.nodes[at]; } x = to.x - me.x; z = to.z - me.z; const l = Math.hypot(x, z) || 1; x /= l; z /= l; up = Math.max(-1, Math.min(1, (to.y - me.y) / (8 * sea.S))); }
    const taste = sea.taste(me.mouth, t); if (me.open ? taste.food < 0.04 || me.clog > 0.6 : taste.food > 0.08) me.toggle();
    me.update(dt, { x, z, up }, sea, t); straight.update(dt, sea, t); wait = me.rate > 0.05 ? 0 : wait + dt; longest = Math.max(longest, wait);
  }
  return { me, straight, wait: longest };
}
for (const length of [20, 200]) test(`at ${length} cm, good steering earns at least twice what swimming straight through does`, () => {
  let sum = 0, base = 0; for (let s = 1; s <= 6; s++) { const r = steer(length, s); sum += r.me.eaten; base += r.straight.eaten; if (process.env.SHOW) console.log(length, s, r.me.eaten.toFixed(1), r.straight.eaten.toFixed(1), 'fuel', r.me.fuel.toFixed(2), 'wait', r.wait.toFixed(0)); }
  assert.ok(sum > base * 2, `${sum.toFixed(1)} against ${base.toFixed(1)}`);
});
test('a net that is shut or an animal that hangs still catches nothing', () => { const sea = new Clouds(20, 1), f = new Feeder(20); begin(f, sea); const c = sea.near(f, 0).find((c) => c.key === '1 0 0')!.nodes[5]; f.x = c.x; f.y = c.y; f.z = c.z; f.net = 1; for (let i = 0; i < 40; i++) f.update(0.05, { x: 0, z: 0, up: 0 }, sea, 0); assert.ok(f.eaten < 0.02); });
test('silt clogs the net, and shutting it shakes it clean', () => { const f = new Feeder(20), sea = new Clouds(20, 1); f.clog = 0.8; f.toggle(); f.toggle(); assert.equal(f.open, false); for (let i = 0; i < 60; i++) f.update(0.05, { x: 0, z: 0, up: 0 }, sea, 0); f.toggle(); assert.equal(f.open, true); assert.ok(f.clog < 0.02); });
