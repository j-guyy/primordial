import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { loft, type Hide, type Stance } from '../src/creature/flesh.ts';
import { Limbed, LimbedHide, type Age, type Going, type LimbedKind } from '../src/creature/greenland-limbed.ts';
import { Fish, FishHide, type FishKind } from '../src/creature/greenland-fish.ts';
import { GREENLAND } from '../src/data/greenland.ts';

const LIMBED: [LimbedKind, Age][] = [['ichthyostega', 'young'], ['ichthyostega', 'half'], ['ichthyostega', 'grown'], ['acanthostega', 'young'], ['acanthostega', 'half'], ['brittagnathus', 'grown']], FISH: FishKind[] = ['eusthenodon', 'holoptychius', 'jarvikia', 'remigolepis'];
const hides = new Map<string, LimbedHide>(), hide = (k: LimbedKind, a: Age) => { const id = k + a; let h = hides.get(id); if (!h) hides.set(id, (h = new LimbedHide(k, a, 0.4))); return h; };
/** The bone that a point hangs on most. */
const main = (h: Hide, i: number) => { const { data, wide } = h.raw, o = i * wide; let b = data[o + 10], w = data[o + 14]; for (let k = 1; k < 4; k++) if (data[o + 14 + k] > w) { w = data[o + 14 + k]; b = data[o + 10 + k]; } return [h.bones[b].name, w] as const; };
/** Where a point on the posed skin would be if this bone had not moved. */
const back = (s: Stance, b: number, p: number[]) => { const at = s.hide.bones[b].at; return new THREE.Vector3(...p).sub(s.place).divideScalar(s.length).applyQuaternion(s.aim.clone().invert()).sub(s.at[b]).applyQuaternion(s.turn[b].clone().invert()).add(new THREE.Vector3(...at)); };

test('every skin is whole: true normals, shares that add up, bones that exist', () => {
  for (const [name, h] of [...LIMBED.map(([k, a]) => [k + a, hide(k, a)] as [string, Hide]), ...FISH.map((k) => [k, new FishHide(k, 0.4)] as [string, Hide])]) {
    const { data, wide, index } = h.raw; assert.ok(index.length > 9000, name);
    for (let o = 0; o < data.length; o += wide) { for (let k = 0; k < wide; k++) assert.ok(Number.isFinite(data[o + k]), `${name} ${k}`); const share = data[o + 14] + data[o + 15] + data[o + 16] + data[o + 17]; assert.ok(Math.abs(share - 1) < 0.02, `${name}: share ${share}`); for (let k = 10; k < 14; k++) assert.ok(data[o + k] >= 0 && data[o + k] < h.bones.length, name); }
  }
});
test('no arm or leg cuts through the body, on land or in the water, at any size', () => {
  const acts: [string, Going][] = [['hauls', { speed: 0.16, land: 1 }], ['swims', { speed: 0.6, land: 0 }], ['turns', { speed: 0.4, land: 0, turn: 1.2 }], ['rests', { speed: 0, land: 1, prop: 1 }]];
  for (const [k, age] of LIMBED) { const h = hide(k, age), P = h.plan, trunk = loft(-0.5, 0.5, (z) => ({ w: P.wide(z), up: P.up(z), down: P.down(z), mid: P.mid(z), n: P.box(z) }));
    const pts: [number, number][] = []; for (let i = 0; i < h.points; i += 5) { const [n, w] = main(h, i); if (/^(arm|leg)[LR][12]/.test(n) && w > 0.8) pts.push([i, h.id(n.startsWith('arm') ? 'chest' : 'hip')]); } assert.ok(pts.length > 100);
    for (const [what, go] of acts) { const a = new Limbed(h, k); a.stance.length = 10; for (let t = 0; t < 180; t++) a.update(1 / 60, go, () => 0); let deep = 0; for (let t = 0; t < 120; t++) { a.update(1 / 60, go, () => 0); if (t % 8) continue; a.stance.finish(); for (const [i, b] of pts) { const p = back(a.stance, b, a.stance.corner(i)); deep = Math.min(deep, trunk(p.x, p.y, p.z)); } } assert.ok(deep > -0.012, `${k} ${age} ${what}: ${deep.toFixed(4)} deep`); }
  }
});
test('on land the hands stay where they are put while the body is pulled over them, and nothing sinks', () => {
  for (const [k, age] of LIMBED.filter(([k]) => k === 'ichthyostega')) { const h = hide(k, age), a = new Limbed(h, k), hand = h.id('armL2'), at = new THREE.Vector3(); a.stance.length = 10; a.y = 1; let slip = 0, low = 1, from: THREE.Vector3 | undefined; const hill = (x: number, z: number) => 0.06 * z + 0.02 * x;
    for (let t = 0; t < 420; t++) { a.update(1 / 60, { speed: 0.16, land: 1 }, hill); const u = a.phase % 1; if (t < 120) continue; a.stance.finish(); at.copy(a.stance.at[hand]).applyQuaternion(a.stance.aim).multiplyScalar(10).add(a.stance.place); if (u > 0.46 && u < 0.88) { from ??= at.clone(); slip = Math.max(slip, from.distanceTo(at) / 10); } else from = undefined; if (t % 10 === 0) for (let i = 0; i < h.points; i += 9) { const p = a.stance.corner(i); low = Math.min(low, (p[1] - hill(p[0], p[2])) / 10); } }
    assert.ok(a.z > 4, `${age} gets ahead: ${a.z}`); assert.ok(slip < 0.006, `${age} slips ${slip.toFixed(3)}`); assert.ok(low > -0.02, `${age} sinks ${low.toFixed(3)}`);
  }
});
test('a fish moves its whole rear when it swims, and its head hardly', () => {
  for (const k of FISH) { const h = new FishHide(k, 0.4), a = new Fish(h, k), n = h.bones.filter((b) => b.name.startsWith('back')).length, tip = h.id(`back${n - 1}`); let wide = 0, head = 0; for (let t = 0; t < 240; t++) { a.update(1 / 60, { speed: 1 }); if (t > 90) { const q = (z: number, b: number) => Math.abs(a.stance.on(b, [0, 0, z]).applyQuaternion(a.stance.aim).x); wide = Math.max(wide, q(-0.5, tip)); head = Math.max(head, q(0.5, 0)); } } assert.ok(wide > 0.07 && wide < 0.3, `${k} tail ${wide}`); assert.ok(head < 0.05, `${k} head ${head}`); }
});
test('every animal with a model has its facts, with a source and a line on what we made up', () => {
  for (const k of [...new Set(LIMBED.map(([k]) => k)), ...FISH]) { const d = GREENLAND[k]; assert.ok(d, k); assert.match(d.source[1], /^https:/); assert.ok(d.known.some((n) => n.evidence === 'fossil') && d.made.length > 20 && d.lengthCm > 5, k); }
});
