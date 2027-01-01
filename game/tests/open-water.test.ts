import assert from 'node:assert/strict';
import test from 'node:test';
import { rng } from '../src/core/noise.ts';
import { ABOVE, Bleeder, CHUNKS, CREST, FLICK, FLOOD, PRESSED, Rival, Shears, SHELTER, Shoal, WOUNDS } from '../src/game/open-water.ts';
import { bed, ledge, WALL } from '../src/game/tide.ts';

const DT = 1 / 60, nobody = { x: 9999, y: 0, z: 0, length: 14, speed: 0 };
test('a shoal stays in clean water, over the wall and on the map, whatever the poison does', () => {
  for (const h of [SHELTER, ABOVE, PRESSED]) { const s = new Shoal(h, rng(4)); s.place(0, 1, -345); for (let t = 0; t < 150; t += DT) { const level = t < 20 ? -345 : t < 60 ? -345 + (t - 20) * 8 : FLOOD; s.update(DT, t, level, nobody, false); if (t > 3) { assert.ok(s.y > level + 20, `${t}`); assert.ok(Math.abs(s.x) < WALL * 0.75); for (const f of s.fish) assert.ok(f.y > bed(f.x, f.z), 'over the ground'); } } }
});
test('it shows every turn in good time', () => { const s = new Shoal(SHELTER, rng(5)); s.place(0, 1, -345); let warned = -9, turns = 0; for (let t = 0; t < 90; t += DT) { const told = s.update(DT, t, -345, nobody, false); if (told === 'warn') warned = t; if (told === 'turn') { turns++; assert.ok(t - warned > FLICK * 0.8); } } assert.ok(turns > 8); });
test('shrimps turn up inside the shoal all the time, and nobody has to leave it for them', () => { const s = new Shoal(SHELTER, rng(6)); s.place(0, 1, -345); let n = 0; for (let t = 0; t < 40; t += DT) { s.update(DT, t, -345, nobody, false); if (s.hoppers.some((h) => s.inside(h) > 0.12)) n += DT; } assert.ok(n > 25, `${n}`); });
test('from straight below a shoal notices nobody, and from the side it does', () => {
  const watch = (dx: number, dy: number, speed: number) => { const s = new Shoal(ABOVE, rng(7)); s.place(0, 1, -345); for (let t = 0; t < 12; t += DT) if (s.update(DT, t, -345, { x: s.x + dx, y: s.y + dy, z: s.z, length: 45, speed }, true) === 'seen') return t; return 99; };
  assert.equal(watch(0, -75, 40), 99); assert.ok(watch(110, 0, 40) < 5); assert.ok(watch(60, -20, 80) < 4);
});
test('one that loses the shoal tires, and finds it again if nobody gets it', () => { const s = new Shoal(ABOVE, rng(8)); s.place(0, 1, -345); const f = s.scatter({ x: s.x + 20, y: s.y - 20, z: s.z })!; assert.equal(s.stray, f); for (let t = 0; t < 16; t += DT) s.update(DT, t, -345, { x: f.x + 60, y: f.y, z: f.z, length: 45, speed: 50 }, true); assert.equal(f.state, 'in'); });
test('big prey slips aside from what it faces, and cannot be held off for ever by staring', () => {
  const b = new Bleeder(rng(9)); b.place(0, -345); const before = { x: b.x + Math.sin(b.yaw) * 60, y: b.y, z: b.z + Math.cos(b.yaw) * 60 }; assert.equal(b.slash(before), 'parry'); assert.equal(b.wounds, 0);
  const c = new Bleeder(rng(10)); c.place(0, -345); let away = 0; for (let t = 0; t < 20; t += DT) { const me = { x: c.x + 90 * Math.sin(t * 0.3), y: c.y, z: c.z + 90 * Math.cos(t * 0.3) }; c.update(DT, t, -345, me); if (c.faces(me) < 0.5) away += DT; } assert.ok(away > 5, `${away}`);
  const run = new Bleeder(rng(13)); run.place(0, -345); for (let t = 0; t < 60; t += DT) { const me = { x: run.x, y: run.y, z: run.z + 70 }; if (Math.floor(t / 6) !== Math.floor((t - DT) / 6) && run.faces(me) < 0.6) { run.wounds = 0; run.slash(me); } run.update(DT, t, -200, me); assert.ok(run.z > -330, `chased onto the flat: ${run.z}`); }
  for (let i = 1; i <= WOUNDS; i++) { const behind = { x: c.x - Math.sin(c.yaw) * 60, y: c.y, z: c.z - Math.cos(c.yaw) * 60 }; assert.equal(c.slash(behind), i === WOUNDS ? 'dead' : 'cut'); } for (let i = 1; i <= CHUNKS; i++) assert.equal(c.eat(), i === CHUNKS);
});
test('a rival robs a kill that nobody guards, and a rush drives it off', () => {
  const kill = { x: 0, y: -100, z: ledge(0, -110), chunks: 4 }, r = new Rival(rng(11)); r.call(kill); let robbed = 0; for (let t = 0; t < 30; t += DT) if (r.update(DT, kill) === 'robbed') robbed++; assert.ok(robbed >= 1 && robbed <= 4, `${robbed}`);
  const s = new Rival(rng(12)); s.call(kill); let t = 0; while (s.state !== 'circle' && t < 20) { s.update(DT, kill); t += DT; } assert.ok(s.scare(kill)); for (let u = 0; u < 6; u += DT) s.update(DT, kill); assert.equal(s.here, false);
});
test('hammering the key bites less often than biting in rhythm', () => { const count = (every: number) => { const s = new Shears(); let n = 0, next = 0; for (let t = 0; t < 20; t += DT) { s.update(DT); if (t >= next) { next = t + every; if (s.bite()) n++; } } return n; }; assert.ok(count(0.55) > count(0.1) * 1.3); });
test('the flood covers the wall, but not the flat behind the crest', () => { for (let x = -500; x <= 500; x += 50) { assert.ok(bed(x, CREST) > FLOOD + 6, `${x}`); } });
