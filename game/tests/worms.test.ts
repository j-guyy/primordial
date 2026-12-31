import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { Worms, type Forager, type Worm } from '../src/world/worms.ts';

const eye = new THREE.Vector3(0, 5, 0), flat = { height: () => 0 } as any;
const one = () => { const W = new Worms(flat, 1, []), w = W.list[0]; W.put(w, 0, 0); w.rest = 999; return { W, w }; };
const run = (W: Worms, me: Partial<Forager>, seconds: number, eating: Worm | null = null) => { let got: Worm | null = null; for (let t = 0; t < seconds; t += 1 / 60) got = W.update(1 / 60, { x: 0, z: 0, yaw: 0, length: 3.8, digging: false, speed: 0, ...me }, eating, eye) ?? got; return got; };

test('a worm is dug out by an animal that stops on its burrow, not by one that ploughs past or digs beside it', () => {
  let { W, w } = one(); assert.equal(run(W, { digging: true }, 1), w); assert.equal(w.state, 'out');
  ({ W, w } = one()); assert.equal(run(W, { digging: true, speed: 0.95 }, 5), null); assert.equal(w.state, 'buried');
  ({ W, w } = one()); assert.equal(run(W, { digging: true, x: 4 }, 5), null);
});

test('a worm looks out of its burrow now and then, and can be taken there', () => {
  const { W, w } = one(); assert.equal(W.within(0, 0, 2), null); w.rest = 0.1; run(W, { x: 12 }, 2); assert.equal(w.up, 1); assert.equal(W.within(0, 0, 2), w);
  run(W, { x: 1, speed: 3 }, 0.1); assert.equal(w.up, 1, 'a slow walker does not bother it');
  run(W, { x: 1 }, 0.1, w); assert.equal(w.state, 'out', 'seized and drawn out');
});

test('it pulls back in when something hurries up, and comes out again later', () => {
  const { W, w } = one(); w.rest = 0.1; run(W, { x: 12 }, 2); run(W, { x: 4, hasty: true }, 0.4); assert.equal(w.up, 0); assert.equal(W.within(0, 0, 2), null);
  let seen = 0; for (let i = 0; i < 40; i++) { run(W, { x: 12 }, 1); if (w.up > 0.5) seen++; } assert.ok(seen > 4 && seen < 28, `out for ${seen} of 40 s`);
});

test('only a few look out at once', () => {
  const W = new Worms(flat, 44, []); W.list.forEach((w, i) => { W.put(w, (i % 7) * 4, Math.floor(i / 7) * 4); w.rest = 0; }); run(W, { x: 200 / 6, z: 10 }, 3); assert.equal(W.list.filter((w) => w.up > 0).length, 3);
});
