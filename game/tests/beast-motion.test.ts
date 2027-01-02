import assert from 'node:assert/strict';
import test from 'node:test';
import { Beast, BeastHide } from '../src/creature/redbed-beasts.ts';
import { KarooHide } from '../src/creature/karoo-beasts.ts';

const flat = () => 0;
const worldFoot = (b: Beast) => b.stance.aim.clone().multiply(b.stance.turn[b.hide.id('legL2')]);

test('a planted Karoo hind foot keeps its heading while the body pivots', () => {
  const b = new Beast(new KarooHide('inostrancevia', 0.35), 0.6);
  b.update(1 / 60, { speed: 0, land: 1 }, flat);
  const before = worldFoot(b);
  for (let i = 0; i < 6; i++) b.update(1 / 60, { speed: 0, land: 1, turn: 1 }, flat);
  assert.ok(b.yaw > 0.09);
  assert.ok(before.angleTo(worldFoot(b)) < 1e-5);
});

test('an amphibian can walk, swim without footprints, and plant its feet again', () => {
  const hide = new BeastHide('eryops', 0.35);
  for (const fps of [24, 60, 120]) {
    const b = new Beast(hide);
    b.stance.length = 120;
    for (const land of [1, 0, 1]) {
      b.prints.length = 0;
      for (let i = 0; i < fps * 2; i++) {
        b.update(1 / fps, { speed: 0.6, land, turn: 0.35 }, flat);
        b.stance.finish();
        assert.ok(b.stance.rows.every(Number.isFinite));
        if (i === fps && !land) b.prints.length = 0;
      }
      assert.equal(b.prints.length > 0, !!land);
    }
  }
});

test('swimming has its own tail beat and gliding holds the limbs spread', () => {
  const h = new BeastHide('diplocaulus', 0.35);
  for (const soar of [0, 1]) {
    const b = new Beast(h, 0.25), arm = h.id('armL2'), tail = h.id('hip');
    const step = () => b.update(1 / 60, { speed: 0.8, land: 0, soar }, flat);
    for (let i = 0; i < 90; i++) step();
    const start = b.stance.at[arm].clone(), angle = b.stance.turn[tail].clone();
    let stroke = 0, wave = 0;
    for (let i = 0; i < 60; i++) {
      step();
      stroke = Math.max(stroke, start.distanceTo(b.stance.at[arm]));
      wave = Math.max(wave, angle.angleTo(b.stance.turn[tail]));
    }
    assert.equal(b.phase, 0.25);
    assert.ok(soar ? stroke < 1e-5 && wave < 1e-5 : stroke > 0.002 && wave > 0.01);
  }
});

test('high detail eyes and the breathing torso have finite geometry and bone transforms', () => {
  const h = new BeastHide('dimetrodon', 1), b = new Beast(h);
  assert.ok(h.raw.data.every(Number.isFinite));
  assert.ok(h.raw.index.every(i => i >= 0 && i < h.points));
  b.update(1 / 60, { speed: 0, land: 1 }, flat);
  const rib = h.id('ribs'), start = b.stance.swell![rib];
  for (let i = 0; i < 60; i++) b.update(1 / 60, { speed: 0, land: 1 }, flat);
  b.stance.finish();
  assert.ok(b.stance.rows.every(Number.isFinite));
  assert.ok(b.stance.swell![rib] > start);
});
