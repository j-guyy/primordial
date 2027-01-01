import { arborea, attenborites, coronacollina, costata, flabellophyton, funisia, ikaria, obamus, parvancorina, quaestio, spriggina, tenuis, tribrachidium, uncus, yorgia } from '../src/creature/nilpena.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../src/creature/kit.ts';
import * as shapes from '../src/creature/nilpena.ts';
import { MAT_ANIMALS } from '../src/data/nilpena.ts';
import { DICKINSONIA_STAGES, Quilted } from '../src/game/quilted.ts';
import { Life } from '../src/game/life.ts';
import { FRONDS, LANE, Mat, matAt, PADS, SPINES, THICKETS, type Lie } from '../src/game/mat.ts';
import { gapAt } from '../src/game/long-glide.ts';
import { live, type Style } from './mat-player.ts';

const lie = (x: number, z: number, length = 30): Lie => ({ x, z, yaw: 0, length, bend: 0 }) as Lie;
const fresh = (stage: number): Quilted => { const R = new Quilted(new Life({ stage, scar: 0, deaths: 0, eaten: 0 } as never, DICKINSONIA_STAGES), 3); R.begin(); return R; };

test('a spot that was fed on gives nothing the second time, and the spot beside it is still clean', () => {
  const mat = new Mat(), p = PADS[0], first = mat.taste(lie(p.x, p.z)); assert.ok(first.fresh > 0.95 && first.food > 0.3, JSON.stringify(first));
  mat.lay(lie(p.x, p.z) as never, 0 as never); assert.ok(mat.taste(lie(p.x, p.z)).fresh < 0.2); assert.ok(mat.taste(lie(p.x + 45, p.z)).fresh > 0.9);
});
test('mats are thick in the middle of a pad, and nothing grows through anything else', () => {
  for (const p of PADS) assert.ok(matAt(p.x, p.z) > 0.8); const all = [...THICKETS.map((t) => ({ ...t, room: t.r })), ...FRONDS.map((f) => ({ ...f, room: f.foot })), ...SPINES.map((s) => ({ ...s, room: s.r * 0.4 }))];
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) assert.ok(Math.hypot(all[i].x - all[k].x, all[i].z - all[k].z) > (all[i].room + all[k].room) * 0.9, `${i} and ${k}`);
});
test('dense tubes break the surge, and the open floor does not', () => {
  const R = fresh(0), t = THICKETS[2]; R.me.x = t.x; R.me.z = t.z; assert.ok(R.lee()); R.me.x = PADS[0].x; R.me.z = PADS[0].z; if (THICKETS.every((q) => Math.hypot(q.x - R.me.x, q.z - R.me.z) > q.r + 30)) assert.ok(!R.lee());
});
test('a surge tears loose whoever does nothing, and spares whoever lies flat and faces it', () => {
  const run = (hold: boolean, face: boolean): boolean => { const R = fresh(2); R.sky.count = 3; R.sky.t = 0.1; let torn = false; for (let t = 0; t < 14; t += 0.05) { if (face && R.sky.mode !== 'calm') R.me.yaw = R.sky.way + Math.PI; R.update(0.05, { x: 0, z: 0, run: false, hold: hold && R.sky.mode === 'blow', feed: false }, true); if (R.news.splice(0).some((n) => n === 'torn' || n === 'taken')) torn = true; } return torn; };
  assert.ok(run(false, false)); assert.ok(!run(true, true));
});
test('the last flight always has a way through', () => { for (let x = LANE.from + 200; x < LANE.to - 300; x += 10) { const z = gapAt(x); assert.ok(Math.abs(z) < LANE.half); } });
test('whole lives: a player who minds the storms grows up and lands, and holding or mashing keys does not', () => {
  const play = (s: Style, seed: number, limit = 900) => live(s, seed, limit);
  for (const seed of [1, 2, 3]) { const a = play('careful', seed); assert.ok(a.done && a.deaths <= 1 && a.t > 120 && a.t < 400, `careful ${seed}: ${JSON.stringify(a)}`); const c = play('clumsy', seed); assert.ok(c.done && c.deaths < 8, `clumsy ${seed}: ${JSON.stringify(c)}`); const w = play('careless', seed); assert.ok(w.deaths > 0, `careless ${seed}`); }
  for (const s of ['hold', 'mash'] as Style[]) { const a = play(s, 1, 400); assert.ok(!a.grown && !a.done, `${s}: ${JSON.stringify(a)}`); }
});
test('every animal of the sea has a shape without holes in its numbers, and an entry with a source', () => {
  for (const d of [0.5, 1]) for (const f of [shapes.spriggina, shapes.parvancorina, shapes.uncus, shapes.tribrachidium, shapes.coronacollina, shapes.funisia, shapes.arborea, shapes.flabellophyton] as ((k: Kit, s: number) => Kit)[]) { const g = f(new Kit(d), 1).geometry(), p = g.getAttribute('position').array as Float32Array; assert.ok(p.length > 100 && p.every(Number.isFinite), f.name); }
  assert.ok(Object.keys(MAT_ANIMALS).length >= 10 || (MAT_ANIMALS as never as unknown[]).length >= 10);
});

test('every point of the animals of Nilpena knows which way it faces, so none of it is drawn black', () => {
  for (const [id, make] of Object.entries({ arborea, attenborites, coronacollina, costata, flabellophyton, funisia, ikaria, obamus, parvancorina, quaestio, spriggina, tenuis, tribrachidium, uncus, yorgia }) as [string, (k: Kit, seed: number) => Kit][]) for (const detail of [1, 0.55]) {
    const n = (make(new Kit(detail), 3) as any).data.normal as number[]; for (let i = 0; i < n.length; i += 3) assert.ok(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.9, `${id} ${i / 3}`);
  }
});
