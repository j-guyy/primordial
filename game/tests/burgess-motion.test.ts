import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/noise.ts';
import { watch, type Held } from '../src/core/watch.ts';
import { Flock } from '../src/creature/kit.ts';
import { Apart } from '../src/world/apart.ts';
import { cambrian } from '../src/world/bodies.ts';
import { Community, type Loner } from '../src/world/community.ts';
import { Helm } from '../src/world/helm.ts';
import { Solids } from '../src/world/solid.ts';

/** What a watcher counts for one kind of animal: the same as in tools/motion.cjs, but without a browser, and in a sea that is always the same. */
interface Count { minutes: number; snap: number; twitch: number; lurch: number; beat: number; pose: number; slide: number; pivot: number }
type Track = { h?: Held; v?: number[]; w?: number; p?: number; top: number; side: number; at: number };
const DT = 1 / 60, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), flat = { height: () => 0, dig: () => {} } as any;

/** Lets the Burgess Shale live for a while and measures every animal in it. With `hunted`, something big comes past every now and then. It looks at what their minds
 * ask for, not at the smoothed picture of it (`Eased`): a body that needs no smoothing is what this is about. */
function film(seed: number, seconds: number, hunted: boolean, eased = false): Record<string, Count> {
  const real = Math.random, was = { see: watch.see, clock: Flock.clock }; Math.random = rng(seed); Flock.clock = eased ? 0 : -1;
  try {
    const r = rng(seed + 50), solids = new Solids(), stones: any[] = []; for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = 12 + Math.sqrt(r()) * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, k = 0.7 + r() * 1.8; stones.push({ x, z, r: k, wide: k + 0.8, h: 9, top: 9, slim: false }); solids.add(x, z, Array.from({ length: 9 }, (_, y) => [x, y, z, k]).flat()); }
    const sea = new Community(flat, stones, solids, () => null, () => {}, 0.55, 1), apart = new Apart(), art = (sea as any).art as Record<string, Flock>, names = new Map<object, string>([...sea.swarms.map((s) => [s.shoal.art, s.id] as [object, string]), ...Object.keys(art).map((id) => [art[id], id] as [object, string])]);
    const out: Record<string, Count> = {}, tracks = new Map<string, Track>(); let T = 0;
    watch.see = (by, i, h) => {
      const id = names.get(by); if (!id) return; const key = `${id}${i}`, t: Track = tracks.get(key) ?? { top: 0, side: 0, at: -9 }; tracks.set(key, t); const o = t.h; t.h = h; if (!o || !(h.length > 0) || !(o.length > 0)) { t.v = t.w = t.p = undefined; return; }
      const L = h.length, v = [(h.x - o.x) / DT / L, (h.y - o.y) / DT / L, (h.z - o.z) / DT / L], speed = Math.hypot(...v), k = (out[id] ??= { minutes: 0, snap: 0, twitch: 0, lurch: 0, beat: 0, pose: 0, slide: 0, pivot: 0 }); if (speed * DT > 1.2 && speed * DT * L > 1) { t.v = t.w = t.p = undefined; return; }
      const c = Math.abs(Math.cos(h.pitch)), w = (wrap(h.yaw - o.yaw) / DT) * c, p = (h.phase - o.phase) / DT, level = Math.hypot(v[0], v[2]); k.minutes += DT / 60;
      if (t.w !== undefined) { if (Math.abs(w - t.w) > 1.2) k.snap++; if (Math.abs(w) > 0.25) { const s = Math.sign(w); if (t.side && s !== t.side && T - t.at < 0.35) k.twitch++; t.side = s; t.at = T; } }
      if (t.v) { const j = Math.hypot(v[0] - t.v[0], v[1] - t.v[1], v[2] - t.v[2]); t.top = Math.max(speed, t.top * 0.995); if (j > 0.5 && j > t.top * 0.22) k.lurch++; } if (t.p !== undefined && Math.abs(p - t.p) > 4) k.beat++;
      if (Math.max(Math.abs(h.act - o.act), Math.abs(h.effort - o.effort), Math.abs(h.bend - o.bend), Math.abs(h.pitch - o.pitch) * 1.5, Math.abs(wrap(h.roll - o.roll))) > 0.12) k.pose++;
      if (level > 0.3 && v[0] * Math.sin(h.yaw) + v[2] * Math.cos(h.yaw) < level * 0.5 && c > 0.5) k.slide += DT / 60; if (Math.abs(w) > 1.5 && speed < 0.25) k.pivot += DT / 60; t.v = v; t.w = w; t.p = p;
    };
    const me = { x: 0, y: 6, z: 0 }; sea.gather(0, 0, 9, 50, 98);
    for (let i = 0; i < seconds * 60; i++) { T = i * DT; if (eased) Flock.clock += DT; const a = T * 0.05; me.x = Math.sin(a) * 40; me.z = Math.cos(a) * 40 - 40; const by = T % 20, hunter = hunted && by < 8 ? [{ x: me.x - 48 + by * 12, y: 6, z: me.z + 6, speed: 12, reach: 14 }] : []; sea.update(DT, me, hunter, 9, 50, 98); apart.update(DT, cambrian(sea), () => 0); }
    return out;
  } finally { Math.random = real; watch.see = was.see; Flock.clock = was.clock; }
}
const rate = (k: Count, what: 'snap' | 'twitch' | 'lurch' | 'beat' | 'pose') => k[what] / k.minutes;
if (process.env.SHOW) for (const hunted of [false, true]) { const all = film(4, 60, hunted, process.env.SHOW === 'drawn'); console.log(hunted ? 'hunted' : 'calm'); for (const id in all) { const k = all[id]; console.log(id.padEnd(16), (['snap', 'twitch', 'lurch', 'beat', 'pose'] as const).map((w) => `${w} ${rate(k, w).toFixed(1)}`.padEnd(13)).join(''), `slide ${((k.slide / k.minutes) * 100).toFixed(1)}% pivot ${((k.pivot / k.minutes) * 100).toFixed(1)}%`); } }

/** What nobody should ever do, whatever its size: per minute, in a calm sea and one with a hunter in it. A flick of the tail or a catch is sudden, so those that dart may do a little more. */
for (const hunted of [false, true]) test(`in a ${hunted ? 'hunted' : 'calm'} Burgess Shale every mind asks for movements that a body can make`, () => {
  const all = film(4, 60, hunted), quick = new Set(['marrella', 'waptia', 'metaspriggina', 'canadaspis', 'liangshanella']); assert.ok(Object.keys(all).length >= 14, Object.keys(all).join());
  for (const id in all) { const k = all[id], say = (w: string, v: number, most: number) => assert.ok(v <= most, `${id}: ${w} ${v.toFixed(1)}, at most ${most}`); say('snap', rate(k, 'snap'), 6); say('twitch', rate(k, 'twitch'), k.minutes < 1.5 ? 30 : 12); say('lurch', rate(k, 'lurch'), quick.has(id) ? 20 : 12); say('pose', rate(k, 'pose'), quick.has(id) ? 15 : 5); say('slide', k.slide / k.minutes, 0.03); say('pivot', k.pivot / k.minutes, 0.02); }
});

test('Cambroraster swings wide: it turns slowly, evenly, and only as it swims', (t) => {
  const real = Math.random; Math.random = rng(9); t.after(() => { Math.random = real; });
  const sea = new Community(flat, [], new Solids(), () => null, () => {}, 0.55, 0.7), l: Loner = sea.loners.find((o) => o.id === 'cambroraster')!; sea.gather(0, 0, 9, 50, 98); let yaw = l.yaw, was = 0, speed = l.speed;
  for (let i = 0; i < 60 * 90; i++) { const x = l.x, z = l.z; sea.update(DT, { x: 0, y: 1, z: 0 }, [], 9, 50, 98); const w = wrap(l.yaw - yaw) / DT; if (Math.hypot(l.x - x, l.z - z) > 1) { yaw = l.yaw; was = 0; speed = l.speed; continue; } /* put down elsewhere */ if (l.gone <= 0) { assert.ok(Math.abs(w) < 0.56, `turns at ${w}`); assert.ok(Math.abs(w - was) < 1 * DT, `changes its turn by ${(w - was) / DT}`); assert.ok(Math.abs(l.speed - speed) < 8 * DT, `${l.speed} after ${speed}`); } yaw = l.yaw; was = w; speed = l.speed; }
});

test('it goes round a sponge on one side, and does not change its mind in front of it', () => {
  for (const off of [-0.8, -0.05, 0, 0.05, 0.8]) { const h = new Helm(); let x = off, z = -30, yaw = 0, turns = 0, side = 0, near = 99; for (let i = 0; i < 60 * 14; i++) { h.shy(-x, -z, 4, 14); yaw = h.to(yaw, h.way(Math.atan2(-x, 40 - z), yaw, DT), 1, 2.5, DT); if (Math.abs(h.turn) > 0.1) { const s = Math.sign(h.turn); if (s !== side) turns++; side = s; } x += Math.sin(yaw) * 5 * DT; z += Math.cos(yaw) * 5 * DT; near = Math.min(near, Math.hypot(x, z)); } assert.ok(near > 3.2, `comes as near as ${near}`); assert.ok(z > 30, `${z}`); assert.ok(turns <= 3, `turns ${turns} times`); }
});

test('a dart is there within a tenth of a second, and fades as a glide', () => {
  const h = new Helm(); let v = 3, most = 0, at = 0; for (let i = 0; i < 60; i++) { const was = v; v = h.pace(v, i < 24 ? 26 : 3, i < 24 ? 26 : 5, DT); most = Math.max(most, Math.abs(v - was)); if (!at && v > 3 + 23 * 0.7) at = i * DT; } assert.ok(at > 0.05 && at < 0.12, `${at} s`); assert.ok(most < 23 * 0.2, `${most}`); assert.ok(v > 5 && v < 20, `still gliding: ${v}`);
});

test('nobody that holds fast or stands still is spun round by those that pass', () => {
  const still = { x: 0, y: 1, z: 0, yaw: 0 }, by = { x: 0.3, y: 1, z: 12, yaw: Math.PI }, apart = new Apart(); let turned = 0, fastest = 0;
  for (const rooted of [true, false]) { by.z = 12; turned = 0; for (let i = 0; i < 180; i++) { by.z -= 6 * DT; apart.update(DT, [{ at: still, ...still, pitch: 0, front: 1, back: 1, wide: 0.4, tall: 0.3, floor: true, rooted, turn: (a) => { turned += Math.abs(a); fastest = Math.max(fastest, Math.abs(a) / DT); } }, { at: by, ...by, pitch: 0, front: 1, back: 1, wide: 0.4, tall: 0.3 }], () => 0); } assert.ok(turned < (rooted ? 1e-9 : 0.9), `${rooted}: ${turned}`); } assert.ok(fastest < 1.5, `${fastest}`);
});

test('the empty shells on the mud never vanish or turn up in one go', () => {
  const sea = new Community(flat, [], new Solids(), () => null, () => {}, 0.55, 0.7), last: Held[] = [], was = watch.see; let most = 0, moved = 0; try {
    watch.see = (by, i, h) => { if (by !== (sea as any).shells) return; const o = last[i]; if (o && Math.hypot(o.x - h.x, o.z - h.z) > 1) { moved++; most = Math.max(most, o.length, h.length); } last[i] = h; };
    sea.gather(0, 0, 9, 50, 98); for (let i = 0; i < 1200; i++) sea.update(DT, { x: i * 0.3, y: 5, z: 0 }, [], 9, 50, 98); } finally { watch.see = was; } assert.ok(moved > 100, `${moved}`); assert.ok(most < 0.05, `${most} cm`);
});
