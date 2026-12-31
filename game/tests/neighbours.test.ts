import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { rng, wrapAngle } from '../src/core/noise.ts';
import { Blind, GAP } from '../src/game/line.ts';
import { Dwellers, type Dweller, type Folk } from '../src/world/dwellers.ts';
import { Eels } from '../src/world/eels.ts';
import { Solids } from '../src/world/solid.ts';
import { tinyFlock } from '../src/creature/orsten.ts';
import { look, steer, fresh } from '../src/world/steer.ts';
import { Tinies } from '../src/world/tinies.ts';

const DT = 1 / 60, flat = { height: () => 0, dig: () => {} }, away = new THREE.Vector3(0, 5, 0), still = { x: 0, z: 0 };
interface Beast { id: string; x: number; y: number; z: number; yaw: number; length: number; gone: number; held: boolean; fear: number }
interface Tally { time: number; snap: number; twitch: number; lurch: number; pivot: number }
/** Watches bodies as their minds move them, before anything is smoothed for the eye, by the same measures as tools/motion.cjs. Flight and being put elsewhere do not count. */
function film(list: Beast[], step: () => void, seconds: number): Record<string, Tally> {
  const out: Record<string, Tally> = {}, was = new Map<Beast, { x: number; y: number; z: number; yaw: number; w?: number; v?: number[]; top: number; side: number; at: number }>();
  for (let T = 0; T < seconds; T += DT) {
    step(); for (const t of list) {
      const o = was.get(t), L = t.length, far = o ? Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z) : 1e9; if (!o || t.gone > 0 || t.held || t.fear > 0 || far > L * 1.2) { if (t.gone > 0 || t.held || t.fear > 0) was.delete(t); else was.set(t, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, top: 0, side: 0, at: -9 }); continue; }
      const k = (out[t.id] ??= { time: 0, snap: 0, twitch: 0, lurch: 0, pivot: 0 }), w = wrapAngle(t.yaw - o.yaw) / DT, v = [(t.x - o.x) / DT / L, (t.y - o.y) / DT / L, (t.z - o.z) / DT / L], speed = Math.hypot(...v); k.time += DT / 60;
      if (o.w !== undefined && Math.abs(w - o.w) > 1.2) k.snap++; if (Math.abs(w) > 0.25) { if (o.side && Math.sign(w) !== o.side && T - o.at < 0.35) k.twitch++; o.side = Math.sign(w); o.at = T; } o.top = Math.max(speed, o.top * 0.995);
      if (o.v) { const j = Math.hypot(v[0] - o.v[0], v[1] - o.v[1], v[2] - o.v[2]); if (j > 0.5 && j > o.top * 0.22) k.lurch++; } if (Math.abs(w) > 1.5 && speed < 0.25) k.pivot += DT / 60; Object.assign(o, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, w, v });
    }
  } return out;
}
const calm = (kinds: Record<string, Tally>) => { if (process.env.SHOW) for (const [n, k] of Object.entries(kinds)) console.log(n.padEnd(16), k.time.toFixed(0).padStart(4), 'min', ...(['snap', 'twitch', 'lurch'] as const).map((c) => `${c} ${(k[c] / k.time).toFixed(1)}`), `pivot ${(100 * k.pivot / k.time).toFixed(1)}%`); for (const [n, k] of Object.entries(kinds)) if (k.time > 1) assert.ok(k.snap / k.time < 5 && k.twitch / k.time < 5 && k.lurch / k.time < 5 && k.pivot / k.time < 0.03, `${n}: ${JSON.stringify(k)} in ${k.time.toFixed(1)} min`); };

test('in China nobody jolts, wavers or spins on the spot', () => { const sea = new Dwellers(flat, new Solids(), 0.6, 1); sea.gather(0, 0, 9, 120, 700); calm(film(sea.list, () => sea.update(DT, away, [], 9, 120, 700), 60)); });
test('nor in Sweden, where every stroke still shows as a soft pulse', () => {
  const sea = new Tinies(flat, new Solids(), 1200, 0.6, 1, rng(5)), me = new THREE.Vector3(0, 25, 0); sea.gather(0, 0, 14, 200); calm(film(sea.list, () => sea.update(DT, me, [], 14, 200, still), 60));
});

const mud = (kinds: Partial<Folk['species'][number]>[]): Folk => ({ species: kinds.map((k) => ({ id: 'marrellid', style: 'walk', length: [4, 5], count: 5, high: [0, 0], pace: 3, kick: 0, beat: 4, side: 0, lift: 0.05, ...k })) as Folk['species'], diets: Object.fromEntries(kinds.filter((k) => k.style !== 'stand').map((k) => [k.id ?? 'marrellid', { lasts: 60, fills: 12, range: 30, wakes: 240, rests: 16 }])), dim: () => 0.5, flock: (_id, count) => tinyFlock('skara', count, 0.4) });
test('a line of walkers follows one behind the other without fidgeting', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1, rng(3), mud([{ id: 'ampyx', style: 'file', length: [1.6, 2.2], count: 27, pace: 2.4, groups: 3 }])); sea.gather(0, 0, 9, 160, 700); calm(film(sea.list, () => sea.update(DT, away, [], 9, 160, 700), 60));
  let near = 0; for (let i = 3; i < sea.list.length; i++) if (Math.hypot(sea.list[i].x - sea.list[i - 3].x, sea.list[i].z - sea.list[i - 3].z) < sea.list[i].length * 2) near++; assert.ok(near > 18, `${near} of 24 have kept close`);
});
test('around a very small player there are fewer of those that are far bigger', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1, rng(3), mud([{ id: 'giant', length: [21, 28], count: 3 }, { id: 'small', length: [0.4, 0.7], count: 40 }])), count = (id: string) => sea.list.filter((t) => t.id === id && t.gone <= 0).length;
  sea.gather(0, 0, 3, 30, 700); for (let i = 0; i < 90; i++) sea.update(DT, away, [], 3, 30, 700); assert.equal(count('giant'), 1); assert.equal(count('small'), 40); for (let i = 0; i < 300; i++) sea.update(DT, away, [], 9, 120, 700); assert.equal(count('giant'), 3);
});
test('a push from outside is carried out as part of the turn, and one with roots does not turn at all', () => {
  const t = { x: 0, y: 0, z: 0, yaw: 0, length: 5, speed: 5, timer: 0, stroke: 0, ...fresh() }; let was = 0, wild = 0; for (let i = 0; i < 300; i++) { t.yaw += i % 40 < 20 ? 0.04 : 0; const y = t.faced; steer(t, 0, 1, DT); const w = Number.isNaN(y) ? 0 : (t.yaw - y) / DT; wild = Math.max(wild, Math.abs(w - was)); was = w; } for (let i = 0; i < 300; i++) steer(t, 0, 1, DT); assert.ok(wild < 0.35 && Math.abs(t.yaw) < 0.06, `${wild}, ${t.yaw}`);
  const sea = new Dwellers(flat, new Solids(), 0.6, 1, rng(3), mud([{ id: 'shell', style: 'stand', pace: 0 }])); sea.gather(0, 0, 9, 90, 700); const yaws = sea.list.map((q) => q.yaw); for (let i = 0; i < 60; i++) { sea.update(DT, away, [], 9, 90, 700); for (const q of sea.list) { q.yaw += 0.03; q.goal += 0.03; } } sea.update(DT, away, [], 9, 90, 700); sea.list.forEach((q: Dweller, i) => assert.equal(q.yaw, yaws[i]));
});
test('it goes round a stem before it touches it, and stays with one side', () => {
  const rocks = new Solids(); rocks.add(0.3, 20, [0.3, 1, 20, 1.2]); const t = { x: 0, y: 1, z: 0, yaw: 0, length: 3, speed: 8, timer: 0, stroke: 0, ...fresh() }, sides = new Set<number>(); let gap = 99;
  for (let i = 0; i < 300; i++) { if (i % 5 === 0) look(rocks, t); if (t.dodge) sides.add(Math.sign(t.dodge)); steer(t, 0, 2.4, DT); t.x += Math.sin(t.yaw) * t.speed * DT; t.z += Math.cos(t.yaw) * t.speed * DT; gap = Math.min(gap, Math.hypot(t.x - 0.3, t.z - 20)); } assert.ok(gap > 1.6 && sides.size === 1 && t.z > 30, `${gap}, ${[...sides]}, ${t.z}`);
});
test('fright still carries them off as far as before', () => {
  const sea = new Dwellers(flat, new Solids(), 0.6, 1, rng(9)); sea.gather(0, 0, 9, 120, 700); for (let i = 0; i < 60; i++) sea.update(DT, away, [], 9, 120, 700); const gone: Record<string, number[]> = {}, from = new Map(sea.list.map((t) => [t, { x: t.x, z: t.z }]));
  for (const t of sea.list) if (t.gone <= 0) { t.fear = 1.2; t.goal = t.yaw; } for (let i = 0; i < 72; i++) sea.update(DT, away, [], 9, 160, 700); for (const t of sea.list) { const f = from.get(t)!; if (t.gone <= 0) (gone[t.id] ??= []).push(Math.hypot(t.x - f.x, t.z - f.z)); }
  // How far each kind got in 1.2 seconds with the sudden kicks it had until December 2026.
  for (const [id, was] of Object.entries({ yunnanozoon: 47, haikouichthys: 47, isoxys: 39, leanchoilia: 15, kunmingella: 5.5, vetulicola: 8.3 })) { const l = gone[id].sort((a, b) => a - b), mid = l[l.length >> 1]; if (process.env.SHOW) console.log(id, mid.toFixed(1), was); assert.ok(mid > was * 0.8 && mid < was * 1.2, `${id}: ${mid}, was ${was}`); }
});
test('the line of Ampyx walks smoothly and stops as one, and those that fall out or in stay the same animals', () => {
  for (const seed of [1, 2, 3]) {
    const w = new Blind(seed); w.calm = true; let jolt = 0; const was = new Map<object, { yaw: number; w: number; v: number }>(); for (let i = 0; i < 60 * 40; i++) { w.update(DT, { ...still, hurry: false, still: false }); for (const m of w.line) { const o = was.get(m), s = o ? wrapAngle(m.yaw - o.yaw) / DT : 0; if (o && (Math.abs(s - o.w) > 0.6 || Math.abs(m.speed - o.v) > 0.5)) jolt++; was.set(m, { yaw: m.yaw, w: s, v: m.speed }); } }
    assert.ok(jolt < 5, `${seed}: ${jolt}`); for (let i = 1; i < w.line.length; i++) { const d = Math.hypot(w.line[i].x - w.line[i - 1].x, w.line[i].z - w.line[i - 1].z); assert.ok(d > GAP * 0.6 && d < GAP * 1.6, `${seed}: ${d}`); }
  }
  const w = new Blind(1); w.leadLine(6); w.gathering = true; const before = new Set(w.line); for (let i = 0; i < 60; i++) w.update(DT, { x: Math.sin(w.me.yaw + 2), z: Math.cos(w.me.yaw + 2), hurry: false, still: false }); assert.ok(w.strays.filter((m) => before.has(m)).length > 0, 'nobody let go');
});
test('nor the conodonts of Ohio', () => { const sea = new Eels(flat, new Solids(), 1, 1500, rng(7)); sea.gather(0, 0, 16, 90, 1500); calm(film(sea.list, () => sea.update(DT, away, [], 16, 90, 1500), 60)); });
