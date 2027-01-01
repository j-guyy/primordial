import test from 'node:test';
import assert from 'node:assert/strict';
import { HEREFORDSHIRE_IDS, herefordshireHabit, herefordshireKit } from '../src/creature/herefordshire.ts';
import { STAND } from '../src/creature/herefordshire-parts.ts';
import { LUDLOW_IDS, LUDLOW_STAND, ludlowHabit, ludlowKit } from '../src/creature/ludlow.ts';
import { HEREFORDSHIRE, LUDFORD_LANE } from '../src/data/herefordshire.ts';
import { REEF_ANIMALS } from '../src/data/herefordshire-reef.ts';
import { CREATURES } from '../src/data/creatures.ts';
import type { Habit, Kit, P3 } from '../src/creature/kit.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t, step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const spin = (v: P3, k: P3, a: number): P3 => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
interface Body { p: Float32Array; at: (name: string, i: number) => number[]; n: number; index: ArrayLike<number>; habit: Habit }
const body = (kit: Kit, habit: Habit): Body => { const g = kit.geometry(), a = g.attributes as unknown as Record<string, { getComponent(i: number, c: number): number; itemSize: number; count: number }>; return { p: g.attributes.position.array as Float32Array, n: a.position.count, index: g.index!.array, habit, at: (name, i) => (a[name] ? Array.from({ length: a[name].itemSize }, (_, c) => a[name].getComponent(i, c)) : [0, 0, 0]) }; };
/** Where the graphics card puts every point (see `Flock` in creature/kit.ts), without the slow drifting that depends on the clock. */
function posed(b: Body, phase: number, effort = 1, act = 0, bend = 0): P3[] {
  const h = b.habit, walk = h.gait === 'walk', out: P3[] = [];
  for (let i = 0; i < b.n; i++) {
    const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]] as P3, pv = b.at('aPivot', i), ax = b.at('aAxis', i), mv = b.at('aMove', i), kn = b.at('aKnee', i) as P3, rs = b.at('aRise', i), axis: P3 = [ax[0], ax[1], ax[2]], piv: P3 = [pv[0], pv[1], pv[2]], w = ax[3];
    const flap = h.crawl ? 0 : Math.abs(axis[2]), away = Math.hypot(p[0] - piv[0], p[1] - piv[1], p[2] - piv[2]), trail = (away / (away + 0.25)) * (walk ? 0.3 : 1.25), beat = phase - pv[3] * (walk ? 1 : flap * 2 - 1) - trail, swift = Math.cos(beat);
    const way: P3 = [Math.sin(bend), 0, Math.cos(bend)], across = cross(way, axis), al = Math.hypot(...across), reach = h.crawl ? 1 - w * Number(h.crawl) * Math.sin(beat) * effort * dot(way, axis) : 1;
    const turn = w * (h.crawl ? al : 1) * Math.sin(beat) * (1 + swift * mix(walk ? -0.42 : 0.4, -0.25, flap)) * effort + mv[0] * act, k: P3 = h.crawl ? [across[0] / Math.max(al, 1e-3), across[1] / Math.max(al, 1e-3), across[2] / Math.max(al, 1e-3)] : axis;
    const fold = 1 - Math.max(0, -swift) * step(walk ? 0.19 : 0.26, walk ? 0.24 : 0.4, Math.abs(w)) * Math.min(1, effort) * (1 - flap) * (walk ? 0.16 : 0.24), tuck = fold * (h.tuck && w !== 0 ? 1 - act * h.tuck : 1);
    const o: P3 = [kn[0] - piv[0], 0, kn[2] - piv[2]], l = Math.max(1e-4, Math.hypot(o[0], o[2])), lift = rs[0] * step(-0.25, 1, -swift) * Math.min(1, effort) + rs[1] * act, f = lift ? spin([p[0] - kn[0], p[1] - kn[1], p[2] - kn[2]], [-o[2] / l, 0, o[0] / l], lift) : ([p[0] - kn[0], p[1] - kn[1], p[2] - kn[2]] as P3);
    const q = spin([f[0] + kn[0] - piv[0], f[1] + kn[1] - piv[1], f[2] + kn[2] - piv[2]], k, turn), wave = Math.sin(phase - (0.5 - p[2]) * (h.wave ?? 6)) * effort;
    out.push([piv[0] + q[0] * tuck * reach + wave * mv[1], piv[1] + q[1] * tuck + wave * mv[2], piv[2] + q[2] * tuck * reach]);
  } return out;
}
const PHASES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);
const ALL: [string, Body, number | undefined][] = [...HEREFORDSHIRE_IDS.map((id): [string, Body, number | undefined] => [id, body(herefordshireKit(id, 0.7), herefordshireHabit(id)), (STAND as Record<string, number>)[id.replace(/\d$/, '')]]), ...LUDLOW_IDS.map((id): [string, Body, number | undefined] => [id, body(ludlowKit(id, 0.7), ludlowHabit(id)), LUDLOW_STAND[id]])];
/** These stand still: a sponge, and a colony whose feelers only stream about. */
const STILL = ['carduispongia', 'graptolite'];

test('every Silurian animal of England is whole and sound', () => {
  for (const [id, b] of ALL) { for (let i = 0; i < b.p.length; i++) assert.ok(Number.isFinite(b.p[i]), id); let bad = 0; for (let i = 0; i < b.n; i++) if (Math.abs(Math.hypot(...b.at('normal', i)) - 1) > 0.01) bad++; assert.ok(bad / b.n < 0.01, `${id}: ${bad} of ${b.n} points have no direction`); }
});
test('every one of them moves enough to be seen', () => {
  for (const [id, b] of ALL) { if (STILL.includes(id)) continue; const poses = PHASES.map((f) => posed(b, f)); let far = 0; for (let i = 0; i < b.n; i += 3) for (const q of poses) far = Math.max(far, Math.hypot(q[i][0] - poses[0][i][0], q[i][1] - poses[0][i][1], q[i][2] - poses[0][i][2])); if (process.env.SHOW) console.log(id, 'moves', far.toFixed(3)); assert.ok(far > (id === 'nautiloid' ? 0.05 : 0.06), /* a stiff shell: only its arms move */  `${id} moves by ${far.toFixed(3)} of its length`); }
});
test('the feet of those that walk stay on the ground', () => {
  for (const [id, b, stand] of ALL) { if (!stand || id === 'haliestes' || id.startsWith('carimersa')) continue; for (const f of PHASES) for (const way of b.habit.crawl ? [0, 1.1, 2.5] : [0]) { let low = 0; for (const q of posed(b, f, 1, 0, way)) low = Math.min(low, q[1]); if (process.env.SHOW) console.log(id, stand, (-low).toFixed(3)); assert.ok(Math.abs(-low - stand) < 0.035, `${id}: lowest point ${(-low).toFixed(3)}, ground at ${stand}`); } }
});

// ---- shells
const isValve = (b: Body, i: number): boolean => { const ax = b.at('aAxis', i); return Math.abs(ax[2]) > 0.99 && Math.abs(b.at('aMove', i)[0]) > 0.05 && ax[3] === 0; };
/** Which points belong to a valve, and a test of whether a point lies inside the shell, outside it, or beyond its edge. */
function shellOf(b: Body, pose: P3[]): { limb: boolean[]; side: (q: P3) => number } {
  const limb: boolean[] = [], grid = new Map<string, number>(), key = (y: number, z: number, s: number) => `${Math.round(y / 0.025)},${Math.round(z / 0.025)},${s}`;
  for (let i = 0; i < b.n; i++) { const ax = b.at('aAxis', i), valve = isValve(b, i); limb.push(!valve && Math.abs(ax[3]) > 0.01); if (valve) { const q = pose[i], s = Math.sign(b.p[i * 3]), k = key(q[1], q[2], s); grid.set(k, Math.max(grid.get(k) ?? 0, s * q[0])); } }
  return { limb, side: (q) => { const w = grid.get(key(q[1], q[2], Math.sign(q[0]) || 1)); return w === undefined ? 0 : Math.abs(q[0]) > w + 0.012 ? 1 : Math.abs(q[0]) < w - 0.012 ? -1 : 0; } };
}
const SHELLED = HEREFORDSHIRE_IDS.filter((id) => /^(pauline|nymphatelina|rhamphoverritor0)/.test(id));
test('no limb of a seed shrimp passes through its shell, at any size', () => {
  for (const [id, b] of ALL) if (SHELLED.includes(id)) for (const f of PHASES) { const pose = posed(b, f), { limb, side } = shellOf(b, pose); let through = 0; for (let t = 0; t < b.index.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const m = b.index[t + i], n = b.index[t + j]; if (limb[m] && side(pose[m]) * side(pose[n]) < 0) through++; } if (process.env.SHOW) console.log(id, f.toFixed(1), 'through', through); assert.ok(through <= 4, `${id}: ${through} edges cross the shell at ${f.toFixed(1)}`); }
});
test('a seed shrimp that shuts itself has its limbs inside', () => {
  for (const [id, b] of ALL) if (SHELLED.includes(id)) { const pose = posed(b, 1, 0, 1), { limb } = shellOf(b, pose); let front = 0, wide = 0; for (let i = 0; i < b.n; i++) if (limb[i]) front = Math.max(front, pose[i][2]); else wide = Math.max(wide, Math.abs(pose[i][0])); const rim = new Map<number, number>(), row = (y: number) => Math.round(y / 0.03); let out = 0; for (let i = 0; i < b.n; i++) if (isValve(b, i)) rim.set(row(pose[i][1]), Math.max(rim.get(row(pose[i][1])) ?? 0, pose[i][2])); for (let i = 0; i < b.n; i++) if (!isValve(b, i) && Math.abs(b.at('aAxis', i)[3]) < 0.01 && pose[i][1] < 0.15) out = Math.max(out, pose[i][2] - (rim.get(row(pose[i][1])) ?? 9)); assert.ok(out < 0.015, `${id}: its body sticks ${out.toFixed(3)} out of the front`); if (process.env.SHOW) console.log(id, 'shut: front', front.toFixed(3)); assert.ok(front < 0.55, `${id}: a limb still reaches ${front.toFixed(3)}`); assert.ok(wide < 0.4); }
});

test('each has its facts and a source, and the game only offers those that live in its reef', () => {
  assert.deepEqual([...new Set(HEREFORDSHIRE_IDS.map((id) => id.replace(/\d$/, '')))].sort(), Object.keys(HEREFORDSHIRE).sort()); assert.deepEqual([...LUDLOW_IDS].sort(), Object.keys(LUDFORD_LANE).sort());
  for (const [id, a] of [...Object.entries(HEREFORDSHIRE), ...Object.entries(LUDFORD_LANE)]) { assert.ok(a.lengthCm > 0 && a.known.length && a.made && a.source[1].startsWith('https://'), id); assert.equal(CREATURES.some((c) => c.id === id), REEF_ANIMALS.some((c) => c.id === id), `${id}: in the database exactly when it lives in the reef`); }
});
