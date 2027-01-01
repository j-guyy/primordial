import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalGeometry, normalView, positionGeometry, positionViewDirection, sin, smoothstep, uniform, varying, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { bed as sparing } from '../core/thrift.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { bed, PERIOD, PUSH, REST, ROUND, WAY, type Colony, type Form, type Lily, type Swell } from '../game/dudley.ts';
import { lookThrough } from './coral.ts';
import { outward, REEF, reefSkin } from './gogo-reef.ts';
import { plain } from './orsten.ts';

/**
 * What built the reef at Dudley, about 428 million years ago. Honeycomb coral (Favosites), chain coral (Halysites), sun coral (Heliolites), horn corals, lace-like bryozoans and layered sponges are all on record from its limestone.
 * Their shapes come from fossils. Their colours, and the pale mouths of the living polyps, are our guess. Each is one unit high, reaches about one unit to every side and stands on y = 0; the tint's fourth number says how alive a place is.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));
const DEAD: P3 = [0.34, 0.31, 0.23], LIME: P3 = [0.66, 0.61, 0.47], TIP: P3 = [0.98, 0.9, 0.7], DEEP: P3 = [0.12, 0.1, 0.08], HONEY: P3 = [0.74, 0.5, 0.2], CORAL: P3 = [0.78, 0.36, 0.25], PLUM: P3 = [0.46, 0.24, 0.34], TEAL: P3 = [0.2, 0.42, 0.36];

/** Halysites: tubes side by side like links, in walls one tube thick. The walls meet and part again round open gaps, so that from above it looks like a heap of chains. */
function chain(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), points: [number, number][] = [], step = 0.37, tone = mix3(HONEY, CORAL, r()); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = (i + (j & 1) * 0.5 + (r() - 0.5) * 0.5) * step, z = (j * 0.866 + (r() - 0.5) * 0.5) * step; if (Math.hypot(x, z) < 1.25) points.push([x, z]); }
  // Each gap belongs to one point, and the walls run where two of them are equally far.
  const edges: [number, number, number, number][] = [], N = fine ? 90 : 46, near = (x: number, z: number) => { let a = 9, b = 9, ia = -1, ib = -1; points.forEach(([px, pz], i) => { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < a) { b = a; ib = ia; a = d; ia = i; } else if (d < b) { b = d; ib = i; } }); return [ia, ib]; }, runs = new Map<string, [number, number][]>();
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N) * 2 - 1, z = (j / N) * 2 - 1; if (Math.hypot(x, z) > 0.93) continue; const [a, b] = near(x, z), A = points[a], B = points[b], d = (Math.hypot(B[0] - x, B[1] - z) - Math.hypot(A[0] - x, A[1] - z)); if (d > 2.6 / N) continue; const key = a < b ? `${a} ${b}` : `${b} ${a}`, l = runs.get(key); if (l) l.push([x, z]); else runs.set(key, [[x, z]]); }
  for (const [key, l] of runs) { const [a, b] = key.split(' ').map(Number), dx = points[b][1] - points[a][1], dz = points[a][0] - points[b][0], n = Math.hypot(dx, dz), mx = (points[a][0] + points[b][0]) / 2, mz = (points[a][1] + points[b][1]) / 2; let lo = 9, hi = -9; for (const [x, z] of l) { const t = ((x - mx) * dx + (z - mz) * dz) / n; lo = Math.min(lo, t); hi = Math.max(hi, t); } if (hi - lo > 0.05) edges.push([mx + (dx / n) * lo, mz + (dz / n) * lo, mx + (dx / n) * hi, mz + (dz / n) * hi]); }
  for (const [ax, az, bx, bz] of edges) {
    const L = Math.hypot(bx - ax, bz - az), cells = Math.max(1, Math.round(L / 0.062)), nx = -(bz - az) / L, nz = (bx - ax) / L, bow = (r() - 0.5) * 0.06, tall = (x: number, z: number) => lerp(1, 0.58, Math.hypot(x, z) ** 2) * (0.95 + 0.05 * Math.sin(x * 9 + z * 7 + seed));
    k.surface(fine ? cells * 4 : cells, fine ? 10 : 4, (u, v) => { const s = v * 2 - 1, over = clamp(1 - Math.abs(s)) /* 0 at the foot, 1 over the top */, e = fine ? Math.pow(Math.abs(Math.sin(u * cells * Math.PI)), 0.55) : 0.7, w = 0.011 + 0.021 * e, b = Math.sin(u * Math.PI) * bow, x = lerp(ax, bx, u) + nx * b, z = lerp(az, bz, u) + nz * b, h = tall(x, z), up = smooth(0, 0.82, over), side = Math.sign(s) * w * (over > 0.85 ? Math.sqrt(clamp((1 - over) / 0.15)) : 1), dip = over > 0.93 ? 0.03 * e : 0; return [x + nx * side, -0.05 + up * (h + 0.05) - dip, z + nz * side]; },
      { color: (u, v) => { const over = 1 - Math.abs(v * 2 - 1), e = Math.abs(Math.sin(u * cells * Math.PI)), live = smooth(0.35, 0.75, over); return mix3(mix3(mix3(DEAD, tone, live), DEEP, 0.55 * (1 - e) * fine + 0.35 * smooth(0.4, 0, over)), over > 0.96 ? DEEP : TIP, over > 0.96 ? 0.5 * e : 0.75 * smooth(0.78, 0.92, over)); }, thin: (_, v) => smooth(0.5, 0.9, 1 - Math.abs(v * 2 - 1)) * 0.8 });
  }
  return k;
}
/** Heliolites: a low, smooth dome set with small star-shaped cups, each well apart from the next. */
function sun(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), p = r() * 6, n = fine ? 120 : 0, tone = mix3(TEAL, PLUM, r()), body = (d: P3, lift: number): P3 => { const a = Math.atan2(d[2], d[0]), l = (0.95 + 0.05 * Math.sin(a * 2 + p) + 0.035 * Math.sin(a * 5 + p * 2) * (1 - d[1])) * lift; return [d[0] * l, Math.max(-0.05, d[1] * l), d[2] * l]; };
  k.surface(fine ? 30 : 11, fine ? 60 : 22, (u, v) => { const a = v * TAU, e = u * 1.62; return body([Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], 1); }, { color: (u, v) => mix3(mix3(mix3(tone, LIME, 0.25 + 0.16 * Math.sin(v * TAU * 7 + u * 20)), DEAD, smooth(0.68, 0.9, u)), DEEP, 0.5 * smooth(0.88, 1, u)), thin: 0.4 });
  for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 0.9, a = i * 2.39996, q = Math.sqrt(1 - y * y), c: P3 = [q * Math.cos(a), y, q * Math.sin(a)], A: P3 = Math.abs(c[1]) > 0.95 ? [1, 0, 0] : [-c[2], 0, c[0]], la = Math.hypot(...A), U: P3 = [A[0] / la, 0, A[2] / la], V: P3 = [c[1] * U[2], c[2] * U[0] - c[0] * U[2], -c[1] * U[0]];
    k.surface(3, 24, (u, v) => { const b = v * TAU, s = 0.5 + 0.5 * Math.cos(b * 12), j = Math.min(2, Math.floor(u * 3 + 1e-6)), e = u * 3 - j, R = [0.048, 0.034, 0.017, 0.002], H = [0.998, 1.022, 1.004, 0.985], m = lerp(R[j], R[j + 1], e) * (1 + 0.1 * s), h = lerp(H[j], H[j + 1], e); return body([c[0] + (U[0] * Math.cos(b) + V[0] * Math.sin(b)) * m, c[1] + V[1] * Math.sin(b) * m, c[2] + (U[2] * Math.cos(b) + V[2] * Math.sin(b)) * m], h); }, { color: (u, v) => { const s = 0.5 + 0.5 * Math.cos(v * TAU * 12), j = Math.round(u * 3); return j === 1 ? mix3(TIP, tone, 0.2 * s) : j === 2 ? mix3(DEEP, TIP, 0.75 * s) : j === 3 ? DEEP : mix3(tone, LIME, 0.5); }, thin: (u) => (u > 0.2 && u < 0.7 ? 0.8 : 0.3) }); }
  return k;
}
/** Horn corals, each one animal in a cup of its own, like Ketophyllum: wrinkled outside, with thin walls that run to the middle inside. The fleshy rim with its feelers is that of any living coral. */
function horn(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), many = 2 + (seed % 3); for (let i = 0; i < many; i++) {
    const a = i * 2.4 + r(), q = i ? 0.5 + 0.12 * r() : 0.12, h = lerp(0.62, 1, i ? r() * 0.7 : 1), w = lerp(0.3, 0.4, r()) * lerp(0.8, 1, h), x = Math.cos(a) * q, z = Math.sin(a) * q, lean = 0.28 * (i ? 1 : 0.4), tone = mix3(CORAL, PLUM, r()), mid = (t: number): P3 => [x + Math.cos(a) * lean * (t * t - 0.3), -0.06 + t * (h + 0.06), z + Math.sin(a) * lean * (t * t - 0.3)];
    const wide = (t: number) => w * (0.26 + 0.74 * t ** 0.8) * (1 + (0.035 * Math.sin(t * 34 + i) + 0.05 * Math.sin(t * 11 + i * 2)) * fine);
    k.surface(fine ? 30 : 7, fine ? 40 : 14, (u, v) => { const c = mid(u), b = v * TAU, R = wide(u) * (1 + 0.012 * Math.cos(b * 20) * fine); return [c[0] + Math.cos(b) * R, c[1], c[2] + Math.sin(b) * R]; }, { color: (u, v) => mix3(mix3(DEAD, LIME, 0.35 + 0.3 * Math.sin(u * 34 + i) + 0.15 * Math.cos(v * TAU * 20)), tone, 0.6 * smooth(0.72, 0.98, u)), thin: (u) => 0.5 * smooth(0.8, 1, u) });
    // The open cup: over the lip and down between its walls.
    k.surface(fine ? 9 : 4, fine ? 96 : 14, (u, v) => { const c = mid(1), b = v * TAU, R = wide(1) * lerp(1.02, 0.03, u), wall = 0.5 + 0.5 * Math.cos(b * 24), y = 0.035 * Math.sin(Math.min(1, u * 5) * Math.PI) - 0.2 * smooth(0.1, 0.85, u) + 0.055 * wall * smooth(0.12, 0.35, u) * smooth(1, 0.7, u) * fine; return [c[0] + Math.cos(b) * R, c[1] + y, c[2] + Math.sin(b) * R]; }, { color: (u, v) => { const wall = 0.5 + 0.5 * Math.cos(v * TAU * 24); return u < 0.2 ? mix3(tone, TIP, 0.4 * smooth(0, 0.15, u)) : mix3(mix3(DEEP, tone, 0.5), TIP, 0.75 * wall * smooth(0.95, 0.4, u)); }, thin: 0.5 });
    if (fine) for (let j = 0; j < 22; j++) { const b = (j / 22) * TAU, c = mid(1), R = wide(1), l = 0.12 + 0.05 * r(), o = j % 2 ? 1.16 : 0.92, p: P3 = [c[0] + Math.cos(b) * R * 0.9, c[1] + 0.01, c[2] + Math.sin(b) * R * 0.9]; k.tube([p, [c[0] + Math.cos(b) * R * 1.04, c[1] + l * 0.6, c[2] + Math.sin(b) * R * 1.04], [c[0] + Math.cos(b + 0.1) * R * 1.12 * o, c[1] + l, c[2] + Math.sin(b + 0.1) * R * 1.12 * o]], (t) => 0.019 * (1.05 - 0.6 * t), { color: (t) => mix3(tone, TIP, t), thin: 0.85 }, 5, 5); }
  }
  return k;
}
/** Fenestella and its kin: a bryozoan that grew into a funnel of fine net. Thousands of tiny animals sat along its ribs, and the water ran out through the meshes. */
function lace(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), p = r() * 6, span = 4.3, ribs = fine ? 46 : 22, bars = fine ? 17 : 6, tone = mix3(CORAL, HONEY, r()), at = (a: number, t: number): P3 => { const q = (a - 0.5) * span + p, w = 0.06 + (0.8 + 0.1 * Math.sin(a * 11 + p)) * t ** 1.1, h = (0.92 + 0.08 * Math.sin(a * 17 + p)) * (t + 0.16 * Math.sin(t * Math.PI)); return [Math.cos(q) * w * (1 + 0.06 * Math.sin(a * 23)), -0.04 + h * 1.04, Math.sin(q) * w * (1 + 0.06 * Math.sin(a * 23))]; }, paint = (t: number): P3 => mix3(mix3(DEAD, tone, smooth(0.05, 0.4, t)), TIP, 0.7 * smooth(0.75, 1, t));
  for (let i = 0; i < ribs; i++) { const from = fine && i % 2 ? 0.3 : 0; k.tube([0, 0.25, 0.5, 0.75, 1].map((e) => at(i / (ribs - 1), lerp(from, 1, e))), (t) => (fine ? 0.0125 : 0.019) * lerp(1.25, 0.8, t), { color: (t) => paint(lerp(from, 1, t)), thin: (t) => 0.3 + 0.4 * t }, fine ? 12 : 4, fine ? 5 : 4); }
  for (let j = 1; j <= bars; j++) { const t = j / (bars + 0.5); k.tube(Array.from({ length: fine ? 24 : 9 }, (_, i, n = fine ? 23 : 8) => at(i / n, t)), () => (fine ? 0.0085 : 0.014), { color: paint(t * 0.9), thin: 0.3 }, fine ? 60 : 12, 4); }
  return k;
}
const OWN: Record<string, (k: Kit, seed: number, fine: number) => Kit> = { chain, sun, horn, lace };
/** Every builder by name. `fine` is 1 close by and 0 from afar. */
export const builder = (form: Form, seed: number, fine: number): THREE.BufferGeometry => (OWN[form] ? outward(plain(OWN[form](new Kit(1), seed, fine ? 1 : 0)), form === 'sun' ? [0, -0.2, 0] : undefined) : REEF[form](seed, fine));

interface Batch { near: THREE.InstancedMesh; far: THREE.InstancedMesh; list: (Colony & { y: number; tip: THREE.Quaternion })[] }
/** All the builders, of which those around the eye are drawn: in full close by, and more simply from afar. */
export class Builders {
  readonly group = new THREE.Group(); private batches: Batch[] = []; private last = new THREE.Vector3(1e9, 0, 0); private low: boolean;
  constructor(colonies: Colony[], size: number, low: boolean) {
    this.low = low; const skin = reefSkin(size, true), plainer = low ? reefSkin(size, true, 5, true) : skin, up = new THREE.Vector3(0, 1, 0);
    for (const form of new Set(colonies.map((c) => c.form))) for (const seed of low ? [3] : [3, 8]) {
      const solid = ROUND.has(form) || form === 'columns', list = colonies.filter((c) => c.form === form).filter((_, n) => low || n % 2 === (seed === 3 ? 0 : 1)).map((c) => { const e = c.r * 0.8, dx = (bed(c.x + e, c.z) - bed(c.x - e, c.z)) / (2 * e), dz = (bed(c.x, c.z + e) - bed(c.x, c.z - e)) / (2 * e), lean = ROUND.has(form) ? 0.45 : 0.3, n = new THREE.Vector3(-dx * lean, 1, -dz * lean).normalize(); return { ...c, y: bed(c.x, c.z) - Math.min(c.h * 0.55, Math.hypot(dx, dz) * (1 - lean) * c.r * 0.85) - 0.3, tip: new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, c.yaw)) }; });
      const close = solid && low ? cloned(skin) : skin, away = solid && low ? cloned(plainer) : plainer, make = (fine: number, most: number) => { const g = builder(form, seed, fine); g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); const m = new THREE.InstancedMesh(g, fine ? close : away, most); m.frustumCulled = false; m.receiveShadow = !!fine || !low; m.castShadow = !!fine || !low; m.count = 0; this.group.add(m); sparing(m, ['hue']); return m; };
      this.batches.push({ near: make(1, low ? 4 : 10), far: make(0, low ? 70 : 90), list });
    }
  }
  update(eye: THREE.Vector3): void {
    if (this.last.distanceTo(eye) < 6) return; this.last.copy(eye); const reach = this.low ? 330 : 480, M = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
    for (const b of this.batches) {
      const close = b.list.map((c) => ({ c, d: Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - c.r })).filter((e) => e.d < reach).sort((x, y) => x.d - y.d); let n = 0, f = 0;
      for (const { c, d } of close) { const m = d < (this.low ? 60 : 130) && n < b.near.instanceMatrix.count ? b.near : b.far, i = m === b.near ? n++ : f++; if (i >= m.instanceMatrix.count) break; M.compose(at.set(c.x, c.y, c.z), c.tip, size.set(c.r, c.h, c.r)); m.setMatrixAt(i, M); (m.geometry.attributes.hue as THREE.BufferAttribute).setX(i, c.tone); }
      for (const [m, count] of [[b.near, n], [b.far, Math.min(f, b.far.instanceMatrix.count)]] as const) { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.hue.needsUpdate = true; }
    }
  }
}
/** Closed shapes need no inner faces painted. */ const fronts = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>();
function cloned(m: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial { let c = fronts.get(m); if (!c) { c = m.clone() as THREE.MeshStandardNodeMaterial; c.side = THREE.FrontSide; fronts.set(m, c); } return c; }

/**
 * A sea lily such as Gissocrinus or Periechocrinus: an animal, a relative of starfish, on a stem of small stacked discs, with a cup and a crown of branching arms that comb the water. Shapes from fossils of this reef, colours ours.
 * The stem is measured in half widths of the stem and the crown in half widths of the open crown, with the crown above y = 1: `tint.w` says which is which.
 */
function lily(seed: number, fine: number): THREE.BufferGeometry {
  const r = rng(seed), k = new Kit(1), rose: P3 = [0.66, 0.13, 0.1], gold: P3 = [0.8, 0.42, 0.09], cream: P3 = [0.88, 0.7, 0.4], wine: P3 = [0.2, 0.035, 0.06];
  // The stem: discs of two sizes in turn, which show as rings.
  k.surface(fine ? 130 : 5, fine ? 9 : 4, (u, v) => { const a = v * TAU, ring = fine ? 1 + 0.17 * (Math.round(u * 130) % 4 === 0 ? 1 : Math.round(u * 130) % 2 ? -0.5 : 0) : 1, w = ring * lerp(1.15, 0.8, smooth(0, 0.3, u)) * (1 + (fine ? 0.9 * smooth(0.03, 0, u) : 0)); return [Math.cos(a) * w, u, Math.sin(a) * w]; }, { color: (u) => mix3(mix3(cream, rose, 0.35 + 0.4 * smooth(0.6, 1, u)), wine, fine ? (Math.round(u * 130) % 4 === 0 ? 0 : 0.4) : 0.2), thin: 0 });
  const cup = (u: number): [number, number] => [lerp(0.09, 0.4, smooth(0, 1, u) ** 0.8), u * 0.62]; k.surface(fine ? 12 : 3, fine ? 25 : 7, (u, v) => { const a = v * TAU, [w, y] = cup(u), plate = 1 + 0.05 * Math.cos(a * 5) * fine; return [Math.cos(a) * w * plate, 1 + y, Math.sin(a) * w * plate]; }, { color: (u, v) => mix3(mix3(rose, gold, 0.5 + 0.5 * Math.cos(v * TAU * 5)), wine, 0.5 * ridge(((u * 3) % 1) - 0.02, 0.09) * fine + 0.25 * (1 - u)), thin: 1 });
  k.surface(fine ? 4 : 1, fine ? 20 : 7, (u, v) => { const a = v * TAU, w = 0.4 * (1 - u * 0.98); return [Math.cos(a) * w, 1.62 + 0.1 * Math.sin(u * 1.57), Math.sin(a) * w]; }, { color: mix3(wine, rose, 0.5), thin: 1 });
  // Ten arms, each of which forks: they rise from the cup, open wide and curl in again at their tips.
  const arms = 10; for (let i = 0; i < arms; i++) for (const f of [-1, 1]) { const a0 = (i / arms) * TAU + 0.1 * r(), curl = lerp(0.85, 1.1, r()), at = (t: number): P3 => { const a = a0 + f * 0.17 * smooth(0.18, 0.7, t), w = 0.36 + 0.72 * Math.sin(Math.min(1, t * 1.12) * 1.65) * curl, y = 1.58 + 1.35 * Math.pow(t, 1.25) - 0.1 * smooth(0.7, 1, t); return [Math.cos(a) * w, y, Math.sin(a) * w]; }, paint = (t: number) => mix3(mix3(rose, gold, smooth(0.1, 0.6, t)), cream, 0.8 * smooth(0.6, 1, t));
    k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), (t) => (fine ? 0.05 : 0.066) * lerp(1.1, 0.4, t), { color: (t) => mix3(paint(t), wine, fine ? 0.3 * (0.5 + 0.5 * Math.sin(t * 90)) : 0), thin: 1 }, fine ? 22 : 5, fine ? 6 : 3);
    // Side twigs comb the water between the arms.
    if (fine) for (let j = 1; j < 11; j++) for (const s of [-1, 1]) { const t = 0.16 + j * 0.076, p = at(t), q = at(t + 0.07), b = a0 + f * 0.17 * smooth(0.18, 0.7, t) + s * (0.3 - 0.13 * t) * (1 - 0.5 * t), w = Math.hypot(q[0], q[2]); k.blade([[p[0], p[1] - 0.018, p[2]], [p[0], p[1] + 0.018, p[2]]], [[Math.cos(b) * w * 0.97, q[1] + 0.05, Math.sin(b) * w * 0.97], [Math.cos(b) * w * 0.97, q[1] + 0.07, Math.sin(b) * w * 0.97]], { color: mix3(paint(t), cream, 0.4), thin: 1 }, 0, 2, 1, 0); } }
  return plain(k);
}
/** Every sea lily. The graphics card bends them with the same swell that the rules know, so a crown is drawn where a starfish on it stands. */
export class Lilies {
  readonly group = new THREE.Group(); private t = uniform(0); private power = uniform(1); private near: THREE.Mesh[]; private far: THREE.Mesh; private list: (Lily & { y: number })[]; private last = new THREE.Vector3(1e9, 0, 0); private low: boolean;
  constructor(lilies: Lily[], low: boolean) {
    this.low = low; this.list = lilies.map((l) => ({ ...l, y: bed(l.x, l.z) - 0.4 }));
    const make = (g0: THREE.BufferGeometry, most: number, fine: boolean): THREE.Mesh => {
      const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'tint']) g.setAttribute(k, g0.attributes[k]); const b = new THREE.InstancedInterleavedBuffer(new Float32Array(most * 12), 12); b.setUsage(THREE.DynamicDrawUsage); ['iFoot', 'iForm', 'iGive'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0;
      const a = (n: string) => attribute(n, 'vec4') as any, foot = a('iFoot'), form = a('iForm'), give = a('iGive'), tint = a('tint'), p = positionGeometry as any, c = (this.t as any).sub(give.y).add(PERIOD * 4).mod(PERIOD), half = (u: any) => u.clamp(0, 1).mul(Math.PI).cos().oneMinus(), lean = half(c.div(PUSH)).sub(half(c.sub(PUSH + REST).div(PUSH))).sub(1) as any;
      const crown = tint.w.greaterThan(0.5) as any, h = foot.w as any, up = crown.select(p.y.sub(1).mul(form.y).add(h), p.y.mul(h)) as any, w = crown.select(form.y, form.x) as any, k = up.div(h) as any, bend = k.lessThan(1).select(k.mul(k), k.mul(2).sub(1)) as any, off = lean.mul(give.x).mul(h).mul((this.power as any).min(1.5)) as any, turn = form.z as any, s = sin(turn), co = (turn as any).cos(), breathe = crown.select(sin((this.t as any).mul(0.9).add(turn)).mul(0.04).add(float(1).sub(lean.mul(lean).oneMinus().mul(0.16))), float(1)) as any;
      const x = p.x.mul(w).mul(breathe) as any, z = p.z.mul(w).mul(breathe) as any, X = x.mul(co).add(z.mul(s)) as any, Z = z.mul(co).sub(x.mul(s)) as any, d = off.mul(bend) as any, m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, side: THREE.DoubleSide });
      m.positionNode = (vec3 as any)(foot.x.add(X).add(d.mul(WAY.x)), foot.y.add(up).sub(d.mul(d).mul(0.62).div(h)).sub(crown.select(X.mul(WAY.x).add(Z.mul(WAY.z)).mul(off.mul(2).div(h)).mul(0.8), float(0))), foot.z.add(Z).add(d.mul(WAY.z)));
      const hue = form.w as any, tone = mix(mix(vec3(1, 1, 1), vec3(0.62, 0.55, 1.5), smoothstep(0.45, 0.6, hue)), vec3(0.75, 1.5, 0.6), smoothstep(0.78, 0.9, hue)) as any, paint = tint.xyz.mul(tone).mul(crown.select(float(1), smoothstep(-0.1, 0.5, p.y).mul(0.5).add(0.5))) as any, rim = float(1).sub((normalView as any).dot(positionViewDirection).abs()).pow(2) as any; m.colorNode = vec4(paint, 1); m.emissiveNode = paint.mul(rim.mul(0.2).add(crown.select(float(0.1), float(0.02)))); const N = normalGeometry as any, face = (varying((cameraViewMatrix as any).mul(vec4(N.x.mul(co).add(N.z.mul(s)), N.y, N.z.mul(co).sub(N.x.mul(s)), 0)).xyz) as any).normalize() as any; m.normalNode = face.mul(face.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1))); if (fine) lookThrough(m);
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = fine; mesh.receiveShadow = fine; mesh.userData.buffer = b; this.group.add(mesh); return mesh;
    };
    this.near = [lily(5, 1), lily(12, 1)].slice(0, low ? 1 : 2).map((g) => make(g, low ? 9 : 22, true)); this.far = make(lily(5, 0), low ? 210 : 560, false);
  }
  update(eye: THREE.Vector3, s: Swell): void {
    this.t.value = s.t % PERIOD; this.power.value = s.power; if (this.last.distanceTo(eye) < 5) return; this.last.copy(eye); const reach = this.low ? 230 : 420, sets: (Lily & { y: number })[][] = [...this.near.map(() => []), []];
    const close = this.list.map((l) => ({ l, d: Math.hypot(l.x - eye.x, l.y + l.h * 0.6 - eye.y, l.z - eye.z) })).filter((e) => e.d < reach).sort((a, b) => a.d - b.d); for (const { l, d } of close) { const i = l.tone * 997 % 1 < 0.5 || this.low ? 0 : 1, m = d < (this.low ? 75 : 150) && sets[i].length < (this.near[i].geometry as THREE.InstancedBufferGeometry).attributes.iFoot.count ? i : sets.length - 1; sets[m].push(l); }
    [...this.near, this.far].forEach((m, n) => { const b = m.userData.buffer as THREE.InstancedInterleavedBuffer, A = b.array as Float32Array, g = m.geometry as THREE.InstancedBufferGeometry, most = A.length / 12; let i = 0; for (const l of sets[n]) { if (i >= most) break; A.set([l.x, l.y, l.z, l.h, l.stem, l.crown, l.tone * 6.28, l.tone, l.give, l.lag, 0, 0], i++ * 12); } g.instanceCount = i; m.visible = i > 0; b.needsUpdate = true; });
  }
}
