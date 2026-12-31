import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng, wrapAngle } from '../src/core/noise.ts';
import { GIANT, Herd, LURKER, Raider, drifts, layOut, Lodgers, type Mode } from '../src/game/lagoon.ts';
import { Duel, glide, Nesting, Rolling, Schooling, Upstream, type Legacy, type Me, type Sea } from '../src/game/legacy.ts';

/** How the animals of New York's lagoon and of the last chapters move, before anything is drawn. */
const DT = 1 / 60, L = layOut();
interface At { x: number; z: number; yaw: number; length: number }
/** Counts, per minute of one animal: `snap` its turning changes at once, `lurch` its speed does, `twitch` it turns left and right in quick succession. `pivot`, `slide`: shares of its time. */
class Watch {
  time = 0; private n = { snap: 0, lurch: 0, twitch: 0, pivot: 0, slide: 0 }; private was = new Map<object, { x: number; z: number; yaw: number; w: number; vx: number; vz: number; side: number; at: number; steps: number }>();
  see(a: At): void {
    const o = this.was.get(a), t = o ?? { x: a.x, z: a.z, yaw: a.yaw, w: 0, vx: 0, vz: 0, side: 0, at: -9, steps: 0 }; this.was.set(a, t); if (!o) return;
    const w = wrapAngle(a.yaw - t.yaw) / DT, vx = (a.x - t.x) / DT / a.length, vz = (a.z - t.z) / DT / a.length, v = Math.hypot(vx, vz), n = this.n; this.time += DT; t.steps++; const now = t.steps * DT;
    if (t.steps > 1) { if (Math.abs(w - t.w) > 1.2) n.snap++; if (Math.hypot(vx - t.vx, vz - t.vz) > 0.6) n.lurch++; if (Math.abs(w) > 0.25) { const s = Math.sign(w); if (t.side && s !== t.side && now - t.at < 0.35) n.twitch++; t.side = s; t.at = now; } }
    if (Math.abs(w) > 1.5 && v < 0.25) n.pivot += DT; if (v > 0.35 && (vx * Math.sin(a.yaw) + vz * Math.cos(a.yaw)) / v < 0.5) n.slide += DT; Object.assign(t, { x: a.x, z: a.z, yaw: a.yaw, w, vx, vz });
  }
  forget(a: object): void { this.was.delete(a); }
  get rate(): { snap: number; lurch: number; twitch: number; pivot: number; slide: number } { const m = 60 / this.time, s = 1 / this.time, n = this.n; return { snap: n.snap * m, lurch: n.lurch * m, twitch: n.twitch * m, pivot: n.pivot * s, slide: n.slide * s }; }
}
const smooth = (w: Watch, most: Partial<Watch['rate']>, who: string): void => { const r = w.rate; for (const [k, v] of Object.entries(most) as [keyof typeof r, number][]) assert.ok(r[k] <= v, `${who}: ${k} ${r[k].toFixed(2)}, at most ${v}`); };

for (const [mode, x, z] of [['day', 0, 110], ['dusk', 0, 110], ['mass', 0, 110]] as [Mode, number, number][]) test(`the Eurypterus swing into their turns: ${mode}`, () => {
  const h = new Herd(L, 26, 12, rng(4)), w = new Watch(), me = { x: 500, z: 500, length: 4 }; h.gather(x, z); if (mode === 'mass') h.invite(); for (let t = 0; t < 40; t += DT) { h.update(DT, mode, me); for (const f of h.list) if (f.gone) w.forget(f); else w.see(f); }
  smooth(w, { snap: 0.5, lurch: 5, twitch: 5, pivot: 0.01 }, mode);
});
for (const how of [GIANT, LURKER]) test(`${how.id} hunts without spinning or stopping dead`, () => {
  const w = new Watch(); for (let s = 1; s < 9; s++) { const R = rng(s), r = new Raider(how), a = R() * 6.283, p = { x: 0, z: 0, length: how.length > 50 ? 12 : 6, plain: true, stir: 1 }; r.place(Math.sin(a) * how.sight * 0.7, Math.cos(a) * how.sight * 0.7, a + 2); const seen = { get x() { return r.x; }, get z() { return r.z; }, get yaw() { return r.yaw; }, length: how.length };
    for (let t = 0; t < 30; t += DT) { if (r.mood === 'rear' || r.mood === 'lunge') { p.x += Math.cos(r.yaw) * how.length * 0.9 * DT; p.z -= Math.sin(r.yaw) * how.length * 0.9 * DT; } const e = r.update(DT, p); w.see(seen); if (e === 'bite' || e === 'quit' || e === 'lost') break; } }
  smooth(w, { snap: 0, pivot: 0.02, twitch: 5 }, how.id);
});
test('a runner weaves, and does not jerk', () => {
  const w = new Watch(); for (let s = 0; s < 40; s++) { const hs = drifts(L, 48), l = new Lodgers(hs, rng(s + 3)), h = hs.filter((o) => o.lodger)[s % 20], me = { x: h.x + 9, z: h.z }, r = l.nudge(h, me, 20)!; for (let t = 0; t < 2 && l.loose.includes(r); t += DT) { l.update(DT, me); w.see(r); } } smooth(w, { snap: 0 }, 'runner');
});

const water = (seed: number, rock = false): Sea => ({ height: () => 0, free: (x, z, r) => !rock || Math.hypot(((x + 1050) % 60) - 30, ((z + 1050) % 60) - 30) > 4 + r, edge: 1300, calm: false, rand: rng(seed) });
/** Plays a last chapter with somebody who goes to the mark, and keeps out of a charge. */
function watch(make: (s: Sea, me: Me) => Legacy, length: number, pace: number, rock = false, secs = 60, each?: (q: Legacy) => void): Watch {
  const w = new Watch(); for (let seed = 1; seed < 5; seed++) { const sea = water(seed, rock), me: Me = { x: 20, y: 3, z: -10, yaw: 0.4, length, low: true, hold: false, shut: 0 }, q = make(sea, me);
    for (let t = 0; t < secs && !q.done; t += DT) {
      q.update(DT, me, false); q.news.length = 0; const r = q.raider, all = [...q.kin, ...(r ? [r] : [])]; for (const k of all) if (k.gone) w.forget(k); else { if (!(q instanceof Rolling)) glide(k, DT, sea); w.see(k); } each?.(q);
      if (q instanceof Rolling) { me.shut = q.phase === 'swell' || q.phase === 'wave' ? 1 : 0; me.hold = q.phase === 'turn' || q.phase === 'back'; } if (q.carry) { me.x += q.carry.x * DT; me.z += q.carry.z * DT; }
      const m = q instanceof Duel ? q.mood : '', to = m === 'waits' ? (q as Duel).ground : m === 'spent' ? r : m === 'rears' || m === 'charges' ? { x: me.x + Math.cos(r!.yaw) * 50, z: me.z - Math.sin(r!.yaw) * 50 } : m ? null : q.mark; if (!to || me.hold || me.shut) continue;
      const d = Math.hypot(to.x - me.x, to.z - me.z); if (d > pace * DT) { me.yaw = Math.atan2(to.x - me.x, to.z - me.z); me.x += Math.sin(me.yaw) * pace * DT; me.z += Math.cos(me.yaw) * pace * DT; }
    } } return w;
}
test('a rival circles, rears and charges in one flow, also between rocks', () => { for (const rock of [false, true]) smooth(watch((s, m) => new Duel(s, 24, m), 37, 24, rock), { snap: 0.5, twitch: rock ? 30 : 5 /* they stand closer together than it is long */, pivot: 0.08 }, `rocks ${rock}`); });
test('a school and its hunter swing into their turns', () => smooth(watch((s, m) => new Schooling(s, 4.4, m, 12, [0.6, 0.95], 2.4), 5.5, 4.4), { snap: 1, pivot: 0.05, twitch: 5 }, 'school'));
test('fish that wait in calm water hang there, and neither spin nor drift sideways', () => smooth(watch((s, m) => new Upstream(s, 17, m, -1.57), 2.5, 17), { snap: 0.5, pivot: 0.02, twitch: 5, slide: 0.05 }, 'kin'));
test('balls that stop rolling settle the shorter way, without a jump', () => {
  const was = new Map<object, number>(); let most = 0, turned = 0; watch((s, m) => new Rolling(s, 42, m, [0.3, 0.85]), 100, 42, false, 40, (q) => { for (const k of q.kin) { const o = was.get(k); if (o !== undefined) most = Math.max(most, Math.abs(k.pitch - o) / DT); was.set(k, k.pitch); turned = Math.max(turned, k.pitch); } });
  assert.ok(turned > 6, 'they roll'); assert.ok(most < 25, `${most.toFixed(1)} radians per second`);
});
test('a mate that waits does not run after a point beside its own head', () => {
  const me: Me = { x: 20, y: 3, z: -10, yaw: 0.4, length: 8, low: true, hold: false }, q = new Nesting(water(2), 4.2, me, 12), m = q.kin[0]; let turned = 0;
  for (let t = 0; t < 10; t += DT) { q.update(DT, me, false); const to = Math.atan2(m.gx - m.x, m.gz - m.z); if (t) turned += Math.abs(wrapAngle(to - m.yaw)); m.yaw = to; } assert.ok(turned < 5, `${turned.toFixed(1)} radians in 10 seconds`);
});
