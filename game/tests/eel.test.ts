import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import test from 'node:test';
import { rng } from '../src/core/noise.ts';
import { bed, layOut } from '../src/game/rafts.ts';
import { Callers, Clingers, Coil, DIVES, Dives, hug, reach, stem, Trail } from '../src/game/eel.ts';
import { unbroken } from '../src/creature/kit.ts';

const { stands, sponges } = layOut(), DT = 1 / 30, N = 30, dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const long = (j: { x: number; y: number; z: number }[]) => j.slice(1).reduce((n, p, i) => n + dist(p, j[i]), 0);

test('the body follows the way the head has gone and keeps its length', () => {
  const t = new Trail(); t.place({ x: 0, y: 10, z: 0 }, 0, 40); let x = 0, z = 0, yaw = 0; for (let i = 0; i < 200; i++) { yaw += 2.4 * DT; x += Math.sin(yaw) * 30 * DT; z += Math.cos(yaw) * 30 * DT; t.follow({ x, y: 10, z }, 40); }
  const j = t.joints(N, 40); assert.ok(Math.abs(long(j) - 40) < 2.5, `${long(j)}`); const cx = x - Math.cos(yaw) * 12.5 * -1, cz = z + Math.sin(yaw) * 12.5 * -1; for (const p of j.slice(0, 25)) assert.ok(Math.abs(Math.hypot(p.x - cx, p.z - cz) - 12.5) < 1.5);
  t.out = 15; t.way = { x: 1, y: 0, z: 0 }; const k = t.joints(N, 40); assert.ok(Math.abs(k[0].x - x - 15) < 0.01); assert.ok(Math.abs(long(k) - 40) < 2.5);
});
const wind = (L: number, keep: boolean, seconds: number) => { const s = sponges.find((o) => o.stand >= 0)!, t = new Trail(), c = new Coil(), y = bed(s.x, s.z) + s.h * 0.3, h = { x: s.x + hug(s, L) + 2, y, z: s.z - 4 }; t.place(h, 0, L); assert.ok(stem(sponges, h, L)); c.begin(s, h, 0); for (let i = 0; i < seconds * 30; i++) t.follow(c.update(DT, L, t, 1, keep, y), L); return { s, t, c }; };
test('it winds round a stem, holds on, and turns its head to where it looks', () => {
  for (const L of [42, 70, 100]) { const { s, t, c } = wind(L, false, 4); assert.ok(c.firm, `${L}`); assert.ok(Math.abs(c.yaw - 1) < 0.05); const R = hug(s, L); for (const p of t.joints(N, L).slice(2, 9)) assert.ok(Math.abs(Math.hypot(p.x - s.x, p.z - s.z) - R) < R * 0.3); }
  assert.ok(reach(42, true) > 3 * reach(42, false));
});
/** A pup that swims up to stems and winds round them. `how` says when it snaps. */
const pup = (seed: number, how: 'trapped' | 'mash', windup: boolean) => {
  const r = rng(seed), C = new Clingers(sponges, 34, r), L = 20, t = new Trail(), c = new Coil(), s0 = sponges.find((o) => o.stand === 0)!; let h = { x: s0.x + 20, y: bed(s0.x, s0.z) + 10, z: s0.z + 20 }, yaw = 3, got = 0, rest = 0, hold = 0; t.place(h, yaw, L); C.gather(h, 220); let prey = C.closest(h, 200);
  for (let i = 0; i < 60 * 30; i++) {
    if (!prey || prey.state === 'gone' || hold > 5) { const was = prey; prey = C.list.filter((o) => o !== was && o.state === 'on').sort((a, b) => dist(a, h) - dist(b, h))[0] ?? null; hold = 0; c.end(); }
    if (c.on) { hold += DT; h = c.update(DT, L, t, 0, true, prey!.y, prey!.shut > 0 && Math.hypot(prey!.x - h.x, prey!.z - h.z) < hug(prey!.stem, L) * 1.1); yaw = c.yaw; } else if (prey) { const R = hug(prey.stem, L) + 1, a = Math.atan2(prey.stem.x - h.x, prey.stem.z - h.z), d = Math.hypot(prey.stem.x - h.x, prey.stem.z - h.z); yaw = windup ? a + Math.asin(Math.min(1, R / Math.max(d, R))) : a; if (!windup && d < R + 0.5) { h.x -= Math.sin(a) * 26 * DT; h.z -= Math.cos(a) * 26 * DT; } h = { x: h.x + Math.sin(yaw) * 26 * DT, y: h.y + Math.max(-20 * DT, Math.min(20 * DT, prey.y - h.y)), z: h.z + Math.cos(yaw) * 26 * DT }; if (d < R + 2.5) { if (windup) c.begin(prey.stem, h, yaw); else hold += DT; } }
    t.follow(h, L); const j = t.joints(N, L), shut = C.update(DT, j, L, false, 220); rest -= DT; if (rest <= 0 && (how === 'mash' ? true : !!shut)) { const m = { x: h.x + Math.sin(yaw) * 2, y: h.y, z: h.z + Math.cos(yaw) * 2 }, q = C.closest(m, reach(L, false)); rest = 0.5; if (q) { C.take(q); got++; } else if (c.on) for (const o of C.list) if (o.state === 'on' && o.stem === c.on) C.spring(o, h); }
  } return got;
};
test('a pup that shuts a shrimp in with its own body catches it; one that only swims up or snaps at once seldom does', () => {
  let good = 0, blind = 0, mash = 0; for (let s = 1; s <= 4; s++) { good += pup(s, 'trapped', true); blind += pup(s, 'mash', false); mash += pup(s, 'mash', true); } console.log('pup per minute', good / 4, 'without winding', blind / 4, 'mashing', mash / 4); assert.ok(good >= 24, `${good}`); assert.ok(blind < good * 0.5 && mash < good * 0.6);
});
test('fish come close to an eel that keeps still, and the big ones only while no tail sticks out', () => {
  for (const kind of ['harpagofututor', 'falcatusmale'] as const) { const near = (still: number, shown: number) => { const r = rng(5), t = stands[2], C = new Callers(stands, 5, r), L = kind === 'falcatusmale' ? 70 : 42, h = { x: t.x, y: bed(t.x, t.z) + 14, z: t.z }; C.gather(h, kind); let visits = 0; for (let i = 0; i < 60 * 30; i++) { C.update(DT, { head: h, length: L, still, speed: still ? 0 : 30, shown }, () => 0); if (C.closest(h, reach(L, true))) visits += DT; } return visits; }; const calm = near(5, 0), moving = near(0, 0), tail = near(5, 0.3); console.log(kind, calm, moving, tail); assert.ok(calm >= 12); assert.ok(moving < calm * 0.4); if (kind === 'falcatusmale') assert.ok(tail < calm * 0.4); }
});
test('the dives grow deeper, can be done in one breath, and waiting below ends badly', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const r = rng(seed), D = new Dives(r), me = { x: 20, y: 20, z: -330 }; D.begin(me); let t = 0, choked = 0, low = 1; const h = { ...me }; for (; t < 200 && !D.over; t += DT) { const f = D.nearest(h), v = 46, over = !!f && Math.hypot(f.x - h.x, f.z - h.z) < 6, go = D.carried ? D.top + 30 : over && ((D.breath > 0.95 && D.due < 0 && D.surge <= 0) || h.y < D.top) ? f!.y : D.top + 14; if (f && !D.carried && h.y > D.top - 200) { const a = Math.atan2(f.x - h.x, f.z - h.z), d = Math.min(50 * DT, Math.hypot(f.x - h.x, f.z - h.z)); h.x += Math.sin(a) * d; h.z += Math.cos(a) * d; } h.y += Math.max(-v * DT, Math.min(v * (D.carried ? 0.65 : 1) * DT, go - h.y)); if (f && Math.abs(h.y - f.y) < 3) D.seize(h, 8); if (D.update(DT, h, h) === 'choked') { choked++; D.begin(h, D.fed); } low = Math.min(low, D.breath); }
    assert.equal(D.fed, DIVES); assert.equal(choked, 0); console.log('dives', t.toFixed(0), 's, lowest breath', low.toFixed(2)); const E = new Dives(r); E.begin(me); let ends = 0; for (let i = 0; i < 400; i++) if (E.update(DT, { ...me, y: E.floor }, me) === 'choked') { ends = i; break; } assert.ok(ends > 100 && ends < 330);
  }
});

test('a body never folds sharper than it may, also when the head sinks straight down', () => {
  const t = new Trail(), L = 100, h = { x: 0, y: 120, z: 0 }; t.place(h, 0, L); let j: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 90; i++) { h.y -= 1; t.follow(h, L); j = t.joints(30, L, j); t.supple(j, L, { x: 0, y: -1, z: 1 }, 0.34); for (let k = 2; k < 30; k++) { const a = [j[k].x - j[k - 1].x, j[k].y - j[k - 1].y, j[k].z - j[k - 1].z], b = [j[k - 1].x - j[k - 2].x, j[k - 1].y - j[k - 2].y, j[k - 1].z - j[k - 2].z], c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b)); assert.ok(Math.acos(Math.min(1, c)) < 0.35); } }
  assert.ok(j[29].y > h.y + 20, 'the tail is still on its way down');
});

test('a long body never flips over along its length, also where it stands upright', () => {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), n = 30, sides = Array.from({ length: n }, () => v(0, 0, 0));
  for (let t = 0; t < 120; t++) { // it swims level, tips over, stands on its head and goes past upright
    const down = Math.min(2.1, t * 0.03), line = [v(0, 0, 0)]; for (let i = 1; i < n; i++) { const a = down * Math.max(0, 1 - i / 18), yaw = 0.4 * Math.sin(i * 0.3 + t * 0.05), p = line[i - 1]; line.push(v(p.x - Math.sin(yaw) * Math.cos(a), p.y + Math.sin(a), p.z - Math.cos(yaw) * Math.cos(a))); }
    unbroken(line, sides); for (let i = 1; i < n; i++) assert.ok(sides[i].dot(sides[i - 1]) > 0.7, `${t} ${i} ${sides[i].dot(sides[i - 1])}`); if (t < 5) for (const s of sides) assert.ok(Math.abs(s.y) < 0.05);
  }
});
