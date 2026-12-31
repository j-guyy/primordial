import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTiny, TINY } from '../src/creature/orsten.ts';
import { ORSTEN } from '../src/data/orsten.ts';
import { AGE, dateText, epoch, EPOCHS } from '../src/game/orsten-years.ts';
import { Stalker } from '../src/game/stalker.ts';
import { AGNOSTUS_STAGES, Air, HENNINGSMOENICARIS_STAGES, HUNTERS, hunts, LASTS, LOW, mm, REFILL, REHBACHIELLA_STAGES, Stare } from '../src/game/tiny.ts';

const flat = () => 0, CLEAR = { fluff: false, stale: 0, mud: 0, tumbling: false };
const seeded = (n = 1) => () => (n = (n * 16807) % 2147483647) / 2147483647;

test('lengths are written in millimetres', () => { assert.equal(mm(1.6), '0.16 mm'); assert.equal(mm(25), '2.5 mm'); assert.equal(mm(100), '10 mm'); });

test('the sizes are those of the fossils', () => {
  assert.equal(REHBACHIELLA_STAGES[0].length, 1.6); assert.equal(REHBACHIELLA_STAGES.at(-1)!.length, 17); assert.equal(HENNINGSMOENICARIS_STAGES.at(-1)!.length, 25); assert.equal(AGNOSTUS_STAGES.at(-1)!.length, 100);
  for (const s of [REHBACHIELLA_STAGES, HENNINGSMOENICARIS_STAGES, AGNOSTUS_STAGES]) s.forEach((x, i) => assert.ok(!i || x.length > s[i - 1].length));
});

test('oxygen runs out where there is none, comes back in clear water, and Agnostus lasts longer', () => {
  const time = (where: typeof CLEAR, tough = 0) => { const a = new Air(); let t = 0; while (!a.update(0.1, where, tough) && t < 1000) t += 0.1; return t; };
  assert.ok(Math.abs(time({ ...CLEAR, fluff: true }) - LASTS.fluff * (1 + LOW)) < 0.5); assert.ok(time({ ...CLEAR, mud: 1, fluff: true }) < LASTS.mud * (1 + LOW)); assert.ok(time({ ...CLEAR, stale: 1 }) < time({ ...CLEAR, fluff: true })); assert.ok(time({ ...CLEAR, fluff: true }, 0.72) > 3 * LASTS.fluff); assert.ok(time(CLEAR) >= 999);
  const a = new Air(); a.level = 0.1; for (let i = 0; i < REFILL * 10; i++) a.update(0.1, CLEAR); assert.equal(a.level, 1);
});

test('its eyes only measure while it holds still, and badly in the dark', () => {
  const s = new Stare(); for (let i = 0; i < 20; i++) s.update(0.1, 0, 0); assert.equal(s.sharp, 1); s.update(0.5, 30, 0); assert.ok(s.sharp > 0.6, 'creeping up keeps the prey in view'); s.update(0.3, 100, 0); assert.equal(s.sharp, 0);
  const see = (dim: number) => { const e = new Stare(); let r = 0; for (let i = 0; i < 100; i++) r = e.update(0.1, 0, dim); return r; }; assert.ok(see(1) < 0.5 && see(0) === 1);
});

test('every size of prey has its own hunters, and a grown Agnostus has none', () => {
  assert.ok(hunts('cambropachycope', 1.6) && !hunts('shadow', 1.6)); assert.ok(hunts('henningsmoenicaris', 17) && hunts('shadow', 25)); for (const id in HUNTERS) assert.ok(!hunts(id, 100));
});

test('a hunter catches prey that stays put, misses prey that darts aside, and loses prey that hides', () => {
  const run = (dodge: boolean, hide: boolean) => {
    let caught = 0, given = 0; for (let n = 0; n < 40; n++) {
      const s = new Stalker(HUNTERS.henningsmoenicaris, seeded(n + 3)), me = { x: 0, y: 20, z: 0, vx: 0, vz: 0, length: 10, speed: 5, hidden: false, wanted: true }; s.begin(0, 0, 50, flat); s.y = 30; let got = false, went = 0;
      for (let t = 0; t < 40 && !got && !s.escaped; t += 1 / 60) { if (s.mood === 'notice' && hide) { me.hidden = true; me.speed = 0; } if (s.mood === 'dart' && dodge && went < 0.25) { const side = s.yaw + Math.PI / 2; me.x += Math.sin(side) * 130 / 60; me.z += Math.cos(side) * 130 / 60; went += 1 / 60; } if (s.mood !== 'dart') went = 0; got = s.update(1 / 60, me, flat, 90); }
      if (got) caught++; if (!got && s.escaped) given++;
    } return { caught, given };
  };
  assert.ok(run(false, false).caught > 34, 'still'); assert.ok(run(true, false).caught < 8, 'dodging'); const h = run(false, true); assert.ok(h.caught === 0 && h.given > 30, 'hiding');
});

test('every surface of the small animals has a direction, so none shows black specks', () => {
  for (const id of TINY) { const g = buildTiny(id, 0.75).geometry(), n = g.attributes.normal, p = g.attributes.position; let flawed = 0; for (let i = 0; i < n.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)), id); if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) flawed++; } assert.equal(flawed, 0, id); }
});

test('the years run from the first days to today', () => {
  assert.equal(dateText(0), 'The first days'); assert.equal(dateText(0.15), `${AGE} million years ago`); assert.equal(dateText(0.85), '1975'); assert.equal(dateText(1), 'Today'); let last = 1e9; for (let p = 0.1; p < 0.8; p += 0.01) { const n = parseInt(dateText(p)); assert.ok(n <= last); last = n; } assert.equal(epoch(0), EPOCHS[0][1]); assert.equal(epoch(1), EPOCHS.at(-1)![1]);
});

test('nothing unknown is passed off as a fossil', () => { const s = ORSTEN.find((c) => c.id === 'shadow')!; assert.ok(s.lived.every((n) => n.evidence === 'guess')); assert.equal(ORSTEN.length, 10); });

test('a hunter draws back before it darts, and gathers speed over several frames', () => {
  for (const id in HUNTERS) {
    const h = HUNTERS[id], s = new Stalker(h, seeded(5)), me = { x: 0, y: 20, z: 0, vx: 0, vz: 0, length: 10, speed: 14, hidden: false, wanted: true }; s.begin(0, 0, 50, flat); let back = 0, most = 0, was = s.speed, darted = false, drew = false;
    for (let t = 0; t < 40 && !s.escaped; t += 1 / 60) { s.update(1 / 60, me, flat, 90); if (s.mood === 'notice') back = Math.min(back, s.speed); if (s.mood === 'dart') { if (!darted) drew = back < 0; darted = true; } if (!s.escaped) most = Math.max(most, Math.abs(s.speed - was)); was = s.speed; }
    assert.ok(darted && drew, id); assert.ok(most < h.leap * 0.12, `${id} ${most / h.leap}`);
  }
});
