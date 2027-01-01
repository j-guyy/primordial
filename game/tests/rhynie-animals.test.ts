import assert from 'node:assert/strict';
import test from 'node:test';
import { rhynieAnimal, rhynieIds, type RhynieAnimal, type RhynieId } from '../src/creature/rhynie.ts';
import { frame } from '../src/creature/rhynie-walk.ts';
import type { P3 } from '../src/creature/kit.ts';
import { add, cross, dot, sub, unit, type V3 } from '../src/world/footing.ts';

/** Animals start at a random moment of their steps. Here that moment is always the same: `SEED=2` tries another. */
let seed = Number(process.env.SEED ?? 1); Math.random = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
const L = 4, DT = 1 / 60;

/** Something to stand on: the nearest place for a foot, how far above it a point is, and where the body is after so many lengths, or at `x` and `z` on open ground. */
interface Place { foot(p: V3): V3; over(p: V3): number; at(go: number, turn: number, ride: number, x: number, z: number): { p: V3; ahead: V3; up: V3 } }
const plane = (n: V3): Place => ({ foot: (p) => [p[0], -(n[0] * p[0] + n[2] * p[2]) / n[1], p[2]], over: (p) => dot(p, n), at: (_, turn, ride, x, z) => { const a = unit(add([Math.sin(turn), 0, Math.cos(turn)], n, -dot([Math.sin(turn), 0, Math.cos(turn)], n))); return { p: add([x, -(n[0] * x + n[2] * z) / n[1], z], n, ride * L), ahead: a, up: n }; } });
const stem = (r: number, way: 1 | -1): Place => { const R = r * L; return { foot: (p) => { const d = Math.hypot(p[0], p[2]) || 1; return [(p[0] / d) * R, p[1], (p[2] / d) * R]; }, over: (p) => Math.hypot(p[0], p[2]) - R, at: (go, turn, ride) => { const u: V3 = [Math.sin(turn), 0, Math.cos(turn)]; return { p: [u[0] * (R + ride * L), way * go * L, u[2] * (R + ride * L)], ahead: [0, way, 0], up: u }; } }; };
const PLACES: Record<string, Place> = { 'flat ground': plane([0, 1, 0]), 'a slope': plane(unit([-0.45, 1, -0.3])), 'a stem': stem(0.3, 1), 'a thin stem, head down': stem(0.13, -1) };

const tips = (a: RhynieAnimal): P3[] => a.plan.limbs.map((l) => a.pose.out(l.first + l.joints, [0, 0, 0]));
/** The skin of each bone of the body, in slices along that bone: the middle of the slice, and how far the skin is from it all round. */
const A = 28, CELL = 0.02; interface Slice { x: number; y: number; far: number[] }
const skins = new Map<string, Map<number, Map<number, Slice>>>();
const corner = (a: RhynieAnimal, i: number): P3 => { const g = a.pose.shape.geometry, p = g.attributes.position.array, d = g.attributes.aYoung.array; return [0, 1, 2].map((c) => p[i * 3 + c] + d[i * 3 + c] * a.youth) as P3; };
const round = (x: number, y: number) => ((Math.round((Math.atan2(x, y) / (Math.PI * 2)) * A) % A) + A) % A;
function skinOf(a: RhynieAnimal, id: RhynieId): Map<number, Map<number, Slice>> {
  const key = `${id} ${a.youth}`; let out = skins.get(key); if (out) return out; skins.set(key, (out = new Map())); const bone = a.pose.shape.geometry.attributes.aBone.array, body = new Set(a.plan.shell), all = new Map<number, Map<number, P3[]>>();
  for (let i = 0; i < bone.length; i++) if (body.has(bone[i])) { const q = corner(a, i), z = Math.round(q[2] / CELL), m = all.get(bone[i]) ?? new Map<number, P3[]>(); all.set(bone[i], m); for (const c of [z - 1, z, z + 1]) m.set(c, [...(m.get(c) ?? []), q].slice(-4000)); }
  for (const [b, m] of all) { const slices = new Map<number, Slice>(); out.set(b, slices); for (const [z, pts] of m) { const lo = [0, 1].map((c) => Math.min(...pts.map((p) => p[c]))), hi = [0, 1].map((c) => Math.max(...pts.map((p) => p[c]))), s: Slice = { x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, far: Array(A).fill(0) }; for (const p of pts) { const f = round(p[0] - s.x, p[1] - s.y); s.far[f] = Math.max(s.far[f], Math.hypot(p[0] - s.x, p[1] - s.y)); } slices.set(z, s); } }
  return out;
}
/** How deep any corner of a limb lies inside the body, as a share of the way in from its skin. The hip itself is left out. */
function within(a: RhynieAnimal, id: RhynieId): { deep: number; bone: number } {
  const bone = a.pose.shape.geometry.attributes.aBone.array, skin = skinOf(a, id), skip = new Set<number>(), first = new Map<number, number>(); for (const l of a.plan.limbs) { skip.add(l.base); first.set(l.first, a.pose.offset(l.first + 1, 2)); for (let j = 0; j <= l.joints; j++) if (l.arm) skip.add(l.first + j); }
  let deep = 0, worst = -1; for (let i = 0; i < bone.length; i++) { const b = bone[i]; if (b <= a.plan.trunk || skip.has(b)) continue; const c = corner(a, i); if (first.has(b) && c[2] < first.get(b)! * 0.35) continue; const w = a.pose.out(b, c);
    for (const [on, slices] of skin) { const q = a.pose.into(on, w), s = slices.get(Math.round(q[2] / CELL)); if (!s) continue; const x = q[0] - s.x, y = q[1] - s.y, f = round(x, y), R = Math.min(s.far[f], s.far[(f + 1) % A], s.far[(f + A - 1) % A]); if (R > 0.015) { const d = (R - Math.hypot(x, y)) / R; if (d > deep) { deep = d; worst = b; } } } }
  return { deep, bone: worst };
}
/** Walks an animal over a place and measures it at every step. */
function walk(id: RhynieId, on: Place, how: { speed: number; turn?: number; youth?: number; acts?: (t: number) => Partial<RhynieAnimal> }, seconds = 3) {
  const a = rhynieAnimal(id, 0.35); a.length = L; a.youth = how.youth ?? 0; let go = 0, turn = 0, x = 0, z = 0; const set = () => { const s = on.at(go, turn, a.ride, x, z); [a.x, a.y, a.z] = s.p; a.ahead = s.ahead; a.up = s.up; return s; }, s = set(); a.place(s.p, s.ahead, s.up);
  const out = { slide: 0, sunk: 0, deep: 0, bone: -1, jump: 0, jumper: -1, steps: 0, down: 1 }; let stood: (P3 | null)[] = [], was: P3[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const t = i * DT, ramp = Math.min(1, t * 4); go += how.speed * ramp * DT; turn += (how.turn ?? 0) * ramp * DT; x += Math.sin(turn) * how.speed * ramp * DT * L; z += Math.cos(turn) * how.speed * ramp * DT * L; set(); Object.assign(a, how.acts?.(t)); a.update(DT, on.foot); const now = tips(a), planted = a.planted; let down = 0;
    now.forEach((p, j) => { if (planted[j]) { down++; const s = stood[j]; if (!s) { stood[j] = p; out.steps++; } else out.slide = Math.max(out.slide, Math.hypot(...sub(p, s)) / L); } else stood[j] = null; if (!a.plan.limbs[j].arm) out.sunk = Math.max(out.sunk, -on.over(p) / L); });
    a.plan.limbs.forEach((l) => { for (let j = 1; j < l.joints && !l.arm; j++) out.sunk = Math.max(out.sunk, -on.over(a.pose.out(l.first + j, [0, 0, 0])) / L); });
    const mine = a.plan.limbs.flatMap((l) => Array.from({ length: l.joints }, (_, j) => a.pose.into(0, a.pose.out(l.first + 1 + j, [0, 0, 0])))); if (i > 1) mine.forEach((p, j) => { const d = Math.hypot(...sub(p, was[j])); if (d > out.jump) { out.jump = d; out.jumper = j; } }); was = mine;
    const legs = a.plan.limbs.filter((l) => !l.arm).length; if (i > 5) out.down = Math.min(out.down, down / legs); if (i % 19 === 0) { const w = within(a, id); if (w.deep > out.deep) { out.deep = w.deep; out.bone = w.bone; } }
  } return out;
}

for (const id of rhynieIds) test(`${id}: whole, with sound normals, young and grown`, () => {
  const g = rhynieAnimal(id).pose.shape.geometry, n = g.attributes.normal; let bad = 0; assert.ok([...g.attributes.position.array, ...g.attributes.aYoung.array].every(Number.isFinite)); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) bad++; assert.ok(bad / n.count < 0.02, `${bad} of ${n.count}`); console.log(`# ${id}: ${g.index!.count / 3} triangles, ${rhynieAnimal(id).pose.shape.bones} bones`);
});
/** Lengths a second at a run. */ const FAST: Record<RhynieId, number> = { palaeocharinus: 5, crussolum: 3.5, rhyniella: 3, heterocrania: 2, protacarus: 4, eophalangium: 3.5, giant: 3.5 };
/** How far its feet reach, against the others: the legs of a harvestman are several times as long as its body, and its feet go that much faster. */ const REACH: Record<RhynieId, number> = { palaeocharinus: 1, crussolum: 1, rhyniella: 1, heterocrania: 1, protacarus: 1, eophalangium: 3.4, giant: 1 };
for (const id of rhynieIds) for (const [name, on] of Object.entries(PLACES)) test(`${id} on ${name}: its feet stay where they stand, and nothing sinks in, jumps or passes through it`, () => {
  for (const how of [{ speed: 0 }, { speed: 0.7 }, { speed: 1.8, turn: 0.7 }, { speed: 0.9, youth: 1 }, { speed: FAST[id] }]) { const r = walk(id, on, how), says = `${JSON.stringify(how)} ${JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v))}`; if (process.env.SHOW) console.log(`# ${says}`); assert.ok(r.slide < 0.02, `a foot slides: ${says}`); assert.ok(r.sunk < 0.012, `sinks: ${says}`); assert.ok(r.deep < 0.12, `through the body: ${says}`); assert.ok(r.jump < (0.1 + 0.07 * how.speed) * REACH[id] /* a swinging foot goes several times as fast as the body */, `jumps: ${says}`); if (how.speed) assert.ok(r.steps > a4(id), `hardly steps: ${says}`); }
});
const a4 = (id: RhynieId) => rhynieAnimal(id, 0.5).plan.limbs.length;
for (const id of rhynieIds) test(`${id}: nothing jumps or passes through it while it acts`, () => {
  for (const act of ['feed', 'reach', 'crouch', 'tuck', 'jump', 'grip', 'groom', 'swim', 'search'] as const) { const r = walk(id, PLACES['flat ground'], { speed: 0, acts: (t) => ({ [act]: t > 0.6 && t < 1.8 ? 1 : 0 }) }), says = `${act} ${JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v))}`; if (process.env.SHOW) console.log(`# ${says}`); assert.ok(r.jump < 0.2 * REACH[id], `jumps: ${says}`); assert.ok(r.deep < 0.16, `through the body: ${says}`); assert.ok(r.slide < 0.02, `slides: ${says}`); }
});
test('a springtail leaps: its fork snaps down past its feet and folds again, and it lands on its feet', () => {
  const a = rhynieAnimal('rhyniella', 0.35), on = PLACES['flat ground'], fork = 12, back = () => a.pose.into(1, a.pose.out(fork, [0, 0, 0.13]))[2]; a.length = L; a.place([0, a.ride * L, 0], [0, 0, 1], [0, 1, 0]); let was: P3[] = [], jump = 0, far = 0, down = -1; const folded = (a.update(DT, on.foot), back());
  for (let i = 0; i < 90; i++) { const s = Math.min(1, Math.max(0, (i - 10) / 48)); a.jump = s > 0 && s < 0.4 ? 1 : 0; a.tumble = s * Math.PI * 4; a.y = (a.ride + 8 * s * (1 - s)) * L; a.update(DT, on.foot); far = Math.min(far, back()); if (s === 1 && down < 0 && a.planted.every(Boolean)) down = i; const now = a.plan.limbs.flatMap((l) => Array.from({ length: l.joints }, (_, j) => a.pose.into(0, a.pose.out(l.first + 1 + j, [0, 0, 0])))); if (was.length) now.forEach((p, j) => { jump = Math.max(jump, Math.hypot(...sub(p, was[j]))); }); was = now; }
  assert.ok(folded - far > 0.35, `the fork hardly moves: ${folded} ${far}`); assert.ok(Math.abs(back() - folded) < 0.03, 'it does not fold again'); assert.ok(down > 0 && down < 80, `not on its feet: ${down}`); assert.ok(jump < 0.2 /* it leaves at ten lengths a second */, `a leg jumps: ${jump}`);
});
test('it stands at once where it is put, and hangs its legs where there is nothing to stand on', () => {
  for (const id of rhynieIds) { const a = rhynieAnimal(id, 0.5); a.length = L; const on = PLACES['flat ground']; a.place([0, a.ride * L, 0]); a.update(DT, on.foot); a.x = 30; a.update(DT, on.foot); assert.ok(tips(a).every((p) => Math.abs(p[0] - 30) < L * 1.2 * REACH[id]), 'its feet came along'); for (let i = 0; i < 40; i++) { a.y += 0.3; a.update(DT, on.foot); } assert.ok(a.planted.every((p) => !p)); assert.ok(tips(a).every((p) => Math.abs(p[1] - a.y) < L * 1.2 * REACH[id])); }
});
test('the turns of a bone hold for any way it can lie, also straight up a stem', () => {
  for (const [a, u] of [[[0, 1, 0], [0.6, 0, 0.8]], [[0, -1, 0], [-1, 0, 0]], [[0, 1, 1e-7], [1, 0, 0]], [[0.3, 0.2, -0.9], [0, 1, 0]]] as [V3, V3][]) { const f = unit(a), n = unit(add(u, f, -dot(u, f))), [x, y, z] = frame(f, n), s = Math.sin, c = Math.cos, F: V3 = [s(y) * c(x), -s(x), c(y) * c(x)], U: V3 = [s(y) * s(x) * c(z) - c(y) * s(z), c(x) * c(z), s(y) * s(z) + c(y) * s(x) * c(z)]; assert.ok(dot(F, f) > 0.9999 && dot(U, n) > 0.9999, `${F} ${U}`); assert.ok(Math.abs(dot(cross(F, U), F)) < 1e-6); }
});
test('at the detail of a crowd they stay within their number of triangles', () => { for (const [id, most] of [['protacarus', 900], ['eophalangium', 7000], ['giant', 45000]] as [RhynieId, number][]) { const n = rhynieAnimal(id, 0.45).pose.shape.geometry.index!.count / 3; console.log(`# ${id} at 0.45: ${n} triangles`); assert.ok(n < most, `${id}: ${n}`); } });
test('a young harvestman on an upright stem: six feet on the stem to stand, all legs flailing in a fall, and limp when it is held', () => {
  const a = rhynieAnimal('eophalangium', 0.45), on = PLACES['a stem'], legs = a.plan.limbs.map((l, i) => ({ l, i })).filter(({ l }) => l.row >= 0); a.length = L; a.youth = 1; let s = on.at(0, 0, a.ride, 0, 0); a.place(s.p, s.ahead, s.up);
  for (let i = 0; i < 120; i++) { s = on.at(i * DT * 0.8, 0, a.ride, 0, 0); [a.x, a.y, a.z] = s.p; a.update(DT, on.foot); if (i > 10) { const down = legs.filter(({ i }) => a.planted[i]).length; assert.ok(down >= 2, `only ${down} feet hold on`); } }
  for (const { i } of legs) if (a.planted[i]) assert.ok(Math.abs(on.over(tips(a)[i])) < 0.03 * L, 'a foot is not on the stem'); const v: P3[][] = legs.map(() => []); a.jump = 1;
  for (let i = 0; i < 60; i++) { a.x += 0.1; a.z += 0.2; a.y -= 0.2 + i * 0.01; a.tumble = i * 0.05; a.update(DT, on.foot); if (i > 15) legs.forEach(({ i: n }, m) => v[m].push(a.pose.into(0, tips(a)[n]))); } assert.ok(legs.every(({ i }) => !a.planted[i]), 'a foot stands on air');
  v.forEach((p, m) => { const wide = Math.max(...[0, 1, 2].map((c) => Math.max(...p.map((q) => q[c])) - Math.min(...p.map((q) => q[c])))); assert.ok(wide > 0.4, `leg ${m} hangs still: ${wide}`); }); a.jump = 0; a.tumble = 0; a.tuck = 1; for (let i = 0; i < 40; i++) a.update(DT); let still = 0, was = tips(a); for (let i = 0; i < 60; i++) { a.update(DT); const now = tips(a); for (const { i: n } of legs) still = Math.max(still, Math.hypot(...sub(now[n], was[n])) / L); was = now; } assert.ok(still < 0.06, `it still flails: ${still}`); assert.ok(a.planted.every((p) => !p));
});
