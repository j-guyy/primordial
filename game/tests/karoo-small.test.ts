import assert from 'node:assert/strict';
import test from 'node:test';
import { inland, middle, half } from '../src/game/karoo.ts';
import { Smalls } from '../src/game/karoo-small.ts';
import { Valley } from '../src/game/valley.ts';

const me = (x: number, z: number, L = 90) => ({ x, y: 0, z, yaw: 0, L, speed: 0, crouch: 0, tall: 40, hidden: false, safe: false }) as any;
test('the small neighbours go about their lives, catch insects, and never jump or stand in deep water', () => {
  const V = new Valley(), S = new Smalls(), m = me(middle(0) + half(0) + 200, 0); let caught = 0, moved = 0; const was = new Map<object, { x: number; z: number }>();
  for (let t = 0; t < 180; t += 1 / 30) { V.update(1 / 30, m); const full = S.bugs.map((b) => b.gone); S.update(1 / 30, V, m, false, 'before'); S.bugs.forEach((b, i) => { if (b.gone > 0 && !(full[i] > 0)) caught++; }); for (const w of S.all) { const p = was.get(w); if (p) { const d = Math.hypot(w.x - p.x, w.z - p.z); assert.ok(d < 40, `${w.id} jumps ${d}`); moved += d; } was.set(w, { x: w.x, z: w.z }); assert.ok(V.level - V.bed(w.x, w.z) < w.L * 0.4, `${w.id} in deep water`); } }
  assert.equal(S.all.length, 6); assert.ok(caught > 3, `caught ${caught}`); assert.ok(moved > 5000, `moved ${moved}`);
});
test('they run from a hunter, and come back into reach afterwards', () => {
  const V = new Valley(), S = new Smalls(), m = me(middle(0) + half(0) + 200, 0, 250); S.update(1 / 30, V, m, true, 'before'); const w = S.all[0]; m.x = w.x + 120; m.z = w.z; (S as any).was = { x: m.x, z: m.z }; m.speed = 200; for (let i = 0; i < 90; i++) S.update(1 / 30, V, m, true, 'before'); assert.ok(Math.hypot(w.x - m.x, w.z - m.z) > 420); m.speed = 0; let least = 1e9; for (let i = 0; i < 30 * 90; i++) { S.update(1 / 30, V, m, true, 'before'); least = Math.min(least, Math.max(...S.all.map((o) => Math.hypot(o.x - m.x, o.z - m.z)))); } assert.ok(least < 2000, `${least}`);
});
test('who is there depends on the time', () => { const V = new Valley(), S = new Smalls(), m = me(600, 0); S.update(1 / 30, V, m, false, 'after'); assert.deepEqual([...new Set(S.all.map((w) => w.id))], ['olivierosuchus']); S.update(1 / 30, V, m, false, 'empty'); assert.equal(S.all.length, 1); assert.ok(S.bugs.every((b) => inland(b.x, b.z) > 0)); });
