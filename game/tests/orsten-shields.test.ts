import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTiny, TINY } from '../src/creature/orsten.ts';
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

test('nothing of a Swedish animal comes up through its shield, however it beats or grabs', () => {
  for (const id of TINY) {
    if (/hesslandona|shadow|cambropachycope/.test(id)) continue; // no shield to come through
    const b = body(buildTiny(id, 2), { wave: /skara|martinssonia/.test(id) ? 4.5 : id === 'agnostus' ? 6 : 4 }), of = Array.from({ length: b.n }, (_, i) => i), root = (i: number): number => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; };
    for (let t = 0; t < b.index.length; t += 3) { of[root(b.index[t])] = root(b.index[t + 1]); of[root(b.index[t + 1])] = root(b.index[t + 2]); }
    const shield = root(0), C = 0.012, key = (x: number, z: number) => `${Math.round(x / C)},${Math.round(z / C)}`; // the shield is always made first
    for (const act of [0, 1]) for (let phase = 0; phase < 6.2; phase += 0.52) {
      const q = posed(b, phase, 1, act), top = new Map<string, number>();
      for (let t = 0; t < b.index.length; t += 3) { if (root(b.index[t]) !== shield) continue; const [A, B, D] = [0, 1, 2].map((k) => q[b.index[t + k]]); for (let u = 0; u <= 1.001; u += 0.1) for (let v = 0; u + v <= 1.001; v += 0.1) { const at = (k: number) => A[k] + (B[k] - A[k]) * u + (D[k] - A[k]) * v, k = key(at(0), at(2)); top.set(k, Math.max(top.get(k) ?? -9, at(1))); } }
      for (let i = 0; i < b.n; i++) { const y = top.get(key(q[i][0], q[i][2])); if (y === undefined || root(i) === shield || (id === 'agnostus' && b.at('aAxis', i)[3] === 0)) continue; assert.ok(q[i][1] - y < 0.03, `${id}: ${(q[i][1] - y).toFixed(3)} above its shield at ${phase.toFixed(1)}, act ${act}`); } // the rings of Agnostus do lie over the edge of its head shield
    }
  }
});
