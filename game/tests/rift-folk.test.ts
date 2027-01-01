import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inland, rift, shore, thick, TREES } from '../src/game/rift.ts';
import { RiftFolk, type Threat } from '../src/game/rift-folk.ts';
import { inTrunk } from '../src/game/rift-logs.ts';

const me = (x: number, z = 0, L = 30): Threat => ({ x, y: 0, z, L, hunts: false });
test('the neighbours eat, breathe, warm up and drink, each on its own side, without jumps', () => {
  for (const at of [-1500, 900, 4200]) {
    const F = new RiftFolk(at), seen = new Map<string, Set<string>>(), was = F.all.map((f) => ({ ...f })); let worst = 0;
    for (let i = 0; i < 30 * 240; i++) {
      F.update(1 / 30, me(at, shore(at) - 20, 10), []); F.all.forEach((f, k) => {
        (seen.get(f.id) ?? seen.set(f.id, new Set()).get(f.id)!).add(f.mood); const step = Math.hypot(f.x - was[k].x, f.y - was[k].y, f.z - was[k].z); if (Math.hypot(was[k].x - at, was[k].z - shore(at) + 20) < 3590 && was[k].y > -5000) worst = Math.max(worst, step / f.L); was[k] = { ...f };
        assert.ok(Number.isFinite(f.x + f.y + f.z + f.yaw)); assert.ok(f.y > rift(f.x, f.z) - 3, `${f.id} is under the ground`); if (f.swims) assert.ok(f.held < 110, `${f.id} holds its breath for ${f.held.toFixed(0)} s while it wants to ${f.mood}`); else assert.ok(inland(f.x, f.z) > -60, 'a plant eater out on the lake');
        for (const t of TREES) if (Math.abs(t.x - f.x) < 60 && Math.abs(t.z - f.z) < 60) assert.ok(Math.hypot(t.x - f.x, t.z - f.z) > thick(t, 20), `${f.id} in a tree`); if (f.swims && f.y < -20) assert.ok(!inTrunk(f.x, f.y, f.z, -2), `${f.id} in a trunk`);
      });
    }
    assert.ok(worst < 0.3, `a jump of ${worst.toFixed(2)} lengths`); for (const [id, want] of [['claudiosaurus', 'feed air'], ['barasaurus', 'feed air'], ['acerosodontosaurus', 'bask'], ['oudenodon', 'feed']]) for (const w of want.split(' ')) assert.ok(seen.get(id)!.has(w), `${id} never goes to ${w}: ${[...seen.get(id)!]}`);
  }
});
test('they get away from a hunter that comes close, and go back to what they did', () => {
  const F = new RiftFolk(900); for (let i = 0; i < 300; i++) F.update(1 / 30, me(900, shore(900) - 20, 10), []);
  for (const f of F.all) { const h = { x: f.x + 90, y: f.y, z: f.z, L: 165, hunts: true }; let fled = false; for (let i = 0; i < 120; i++) { F.update(1 / 30, me(900, shore(900) - 20, 10), [h]); fled ||= f.mood === 'flee'; } assert.ok(fled, `${f.id} stays`); assert.ok(Math.hypot(f.x - h.x, f.z - h.z) > 110, `${f.id} only got ${Math.hypot(f.x - h.x, f.z - h.z).toFixed(0)} cm away`); for (let i = 0; i < 300; i++) F.update(1 / 30, me(900, shore(900) - 20, 10), []); assert.ok(f.mood !== 'flee', `${f.id} flees for ever`); }
});
