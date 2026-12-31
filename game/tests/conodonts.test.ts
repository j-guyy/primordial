import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { amorphognathusFlock, drepanoistodus } from '../src/creature/conodonts.ts';
import { Kit } from '../src/creature/kit.ts';
import { FEZOUATA } from '../src/data/fezouata.ts';
import { OHIO } from '../src/data/ohio.ts';
import { rng } from '../src/core/noise.ts';
import { Eels } from '../src/world/eels.ts';
import { Solids } from '../src/world/solid.ts';

const EDGE = 1500, calm = { x: 0, z: 0, yaw: 0, length: 4, speed: 0, digging: false };
const sea = () => new Eels({ height: () => 0, dig: () => {} }, new Solids(), 1, EDGE, rng(7));

test('both conodonts have a sound body, about one unit long', () => {
  for (const g of [drepanoistodus(new Kit(1)).geometry(), amorphognathusFlock(1, 1).mesh.geometry]) {
    const p = g.attributes.position, n = g.attributes.normal; let lo = 9, hi = -9;
    for (let i = 0; i < p.count; i++) { assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5); lo = Math.min(lo, p.getZ(i)); hi = Math.max(hi, p.getZ(i)); }
    assert.ok(hi - lo > 0.95 && hi - lo < 1.1, `${hi - lo}`);
  }
});

test('their pages say that the body has never been found', () => {
  for (const c of [FEZOUATA.find((x) => x.id === 'drepanoistodus'), OHIO.find((x) => x.id === 'amorphognathus')]) assert.ok(c?.known.some((n) => /body has never been found/.test(n.text) && n.evidence !== 'fossil'));
});

test('in Ohio they stay around the player, off the mud and inside the level, for small and large animals', () => {
  for (const length of [1, 4, 40]) {
    const e = sea(), me = new THREE.Vector3(1400, 2, 0), far = 62 + length * 4.6;
    for (let i = 0; i < 1800; i++) { me.x -= 0.1; e.swim(1 / 30, me, [], { me: { ...calm, length }, threats: [], far }); }
    let near = 0; for (const t of e.list) { assert.ok([t.x, t.y, t.z].every(Number.isFinite)); assert.ok(t.y > 0); assert.ok(Math.hypot(t.x, t.z) < EDGE + 5); if (Math.hypot(t.x - me.x, t.z - me.z) < far * 1.3) near++; }
    assert.ok(near >= e.list.length * 0.7, `${length}: ${near} of ${e.list.length}`);
  }
});

test('they flee from a hunter that comes close', () => {
  const e = sea(), me = new THREE.Vector3(0, 6, 0), seen = { me: calm, threats: [] as { x: number; z: number; length: number }[], far: 80 };
  for (let i = 0; i < 60; i++) e.swim(1 / 30, me, [], seen);
  const t = e.list[0]; me.y = t.y; seen.threats = [{ x: t.x + 3, z: t.z, length: 14 }]; const at = { ...seen.threats[0] }, from = Math.hypot(t.x - at.x, t.z - at.z);
  for (let i = 0; i < 45; i++) e.swim(1 / 30, me, [], seen); assert.ok(Math.hypot(t.x - at.x, t.z - at.z) > from + 4);
});
