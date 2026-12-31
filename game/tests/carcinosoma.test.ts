import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { CarcinosomaBody, type Moves } from '../src/creature/carcinosoma.ts';

/** No limb or paddle comes up through the shell, whatever it does, and the paddles still sweep far. Units of the model, which is 13 long. */
test('the played sea scorpion keeps its limbs out of its own shell and rows with a long stroke', () => {
  const b = new CarcinosomaBody(64) as any, g = b.mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, idx = g.index.array, N = P.count, SHELL = 14, LIMBS = 15, OARS = 47, CELL = 0.1, v = new THREE.Vector3(), X = new Float32Array(N * 3), key = (x: number, z: number) => Math.round(x / CELL) * 4096 + Math.round(z / CELL);
  const look = () => {
    const inv = b.root.matrixWorld.clone().invert(), M = b.bones.map((o: any, k: number) => inv.clone().multiply(o.matrixWorld).multiply(b.mesh.skeleton.boneInverses[k])), top = new Map<number, number>(), low = new Map<number, number>(); let deep = 0, over = 0;
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M[I.getX(i)]); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; }
    for (let i = 0; i < idx.length; i += 3) { if (I.getX(idx[i]) > SHELL) continue; for (let u = 0; u <= 3; u++) for (let w = 0; w + u <= 3; w++) { const [x, y, z] = [0, 1, 2].map((k) => (X[idx[i] * 3 + k] * (3 - u - w) + X[idx[i + 1] * 3 + k] * u + X[idx[i + 2] * 3 + k] * w) / 3), c = key(x, z); if (y > (top.get(c) ?? -99)) top.set(c, y); if (y < (low.get(c) ?? 99)) low.set(c, y); } }
    // The first joint of each limb is left out: that is where it is joined on.
    for (let i = 0; i < N; i++) { const o = I.getX(i); if (o < LIMBS || (o < OARS ? (o - LIMBS) % 4 === 0 : (o - OARS) % 3 === 0)) continue; const c = key(X[i * 3], X[i * 3 + 2]), t = top.get(c); if (t === undefined || ![1, -1, 4096, -4096].every((d) => top.has(c + d))) continue; const y = X[i * 3 + 1]; deep = Math.max(deep, Math.min(y - low.get(c)!, t - y)); over = Math.max(over, y - t); }
    return { deep, over };
  };
  const modes: Record<string, Partial<Moves>> = { swim: { speed: 1 }, dash: { speed: 1.2, dash: true }, left: { speed: 1, turn: 1 }, right: { speed: 1, turn: -1 }, open: { speed: 0.3, open: 1 }, grip: { speed: 0.6, grip: 1 }, walk: { speed: 0.4, stand: 1 } };
  for (const [name, how] of Object.entries(modes)) {
    const m: Moves = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, length: 25, speed: 0, ...how }; b.place(m); for (let i = 0; i < 90; i++) b.update(1 / 60, m); let deep = 0, over = 0, lo = 99, hi = -99;
    for (let k = 0; k < 7; k++) { for (let i = 0; i < 9; i++) { b.update(1 / 60, m); const z = v.set(1.55, -0.08, 9.1).applyMatrix4(b.mesh.skeleton.boneInverses[49]).applyMatrix4(b.bones[49].matrixWorld).z / m.length; lo = Math.min(lo, z); hi = Math.max(hi, z); } const s = look(); deep = Math.max(deep, s.deep); over = Math.max(over, s.over); }
    assert.ok(deep < 0.2, `${name}: a limb is ${deep.toFixed(2)} deep in the shell`); assert.ok(over < 0.2, `${name}: a limb stands ${over.toFixed(2)} above the back`); if (name === 'swim' || name === 'dash') assert.ok(hi - lo > 0.4, `${name}: the paddles sweep only ${(hi - lo).toFixed(2)} of its length`);
  }
});
