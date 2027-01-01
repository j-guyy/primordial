import { bed, cluster } from '../core/thrift.ts';
import type { Model } from '../ui/studio.ts';
import * as THREE from 'three/webgpu';
import { Kit } from '../creature/kit.ts';
import type { Spot } from './orsten.ts';
import { ballweed, beds, Garden, rooted, shaped, sheetmound, tubebush } from './garden.ts';
import { turban, turbanPaint } from '../creature/residents.ts';
import { Residents, type Perch } from './residents.ts';
import { Eels } from './eels.ts';
import type { Danger } from './shoal.ts';
import { DISC, type Held, type Stuck } from './settlers.ts';
import { CLAM } from '../creature/settlers.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cameraPosition, cameraViewMatrix, cos, float, hash, instanceIndex, interleavedGradientNoise, mix, normalView, normalWorldGeometry, positionLocal, positionViewDirection, positionWorld, screenCoordinate, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, noise2, rng, smooth } from '../core/noise.ts';
import type { Company, Seen } from '../game/chapter.ts';
import type { Obstacle } from './flora.ts';
import { shellCover } from './ohio-floor.ts';
import { Solids } from './solid.ts';
import { ohio } from './bodies.ts';
import { Storm } from './storm.ts';
import type { Local } from './community.ts';
import type { Ground } from '../creature/walker.ts';
import type { Terrain } from './terrain.ts';
import { cuticleTexture, maskTexture, spongeTexture } from './textures.ts';
import { HIDE, hollow, settled } from './wet.ts';

/** The empty nautiloid shells that lie about, for whoever comes near. */
export interface Lying { x: number; z: number }
/** Something that reaches up from the floor: where, how wide, and the height of its top. */
export interface Tall { x: number; z: number; r: number; top: number }
/** What the animals here share: the storm, the empty shells, whatever stands tall, and the ground with its loose shells for small feet. */
export class Neighbours implements Company {
  readonly root = new THREE.Group(); readonly storm = new Storm(); readonly shells: Lying[]; /** What the player can walk over at its size. */ readonly low = new Set<ArrayLike<number>>(); readonly tall: Tall[]; readonly ground: Ground;
  /** The hunters of whoever is being played, so that they can be watched and learned about. */
  near: Local[] = [];
  constructor(shells: Lying[], tall: Tall[], ground: Ground, small: (s: Storm) => Residents, /** The conodonts, the only ones here that swim about in open water. */ readonly eels: Eels) { this.small = small(this.storm); this.root.add(this.small.root, eels.root); this.shells = shells; this.tall = tall; this.ground = ground; }
  /** The small ones that nobody plays: trilobites, shells, starfish, snails, clams, discs and drifting colonies. */
  readonly small: Residents;
  *all() { yield* this.near; yield* this.small.locals; yield* this.eels.locals(); } gather() {}
  update(dt: number, me: THREE.Vector3, dangers: Danger[]) { if (this.small.last) this.eels.swim(dt, me, dangers, this.small.last); } stinging() { return null; }
  *outlines(height: (x: number, z: number) => number) { yield* ohio(this.small, height); yield* this.eels.outlines(); }
}

type Paint = [number, number, number];
const tinted = (g: THREE.BufferGeometry, c: Paint | ((i: number) => Paint)) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(typeof c === 'function' ? c(i) : c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** A grid of points as a smooth skin. */
export function skin(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], map: (u: number, v: number) => [number, number] = (u, v) => [u, v]): THREE.BufferGeometry {
  const pos: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { pos.push(...f(i / nu, k / nv)); uvs.push(...map(i / nu, k / nv)); }
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = i * (nv + 1) + k, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- shells and scraps
/** One half of a Rafinesquina or Strophomena: a thin half-moon with a straight hinge, 1 unit wide. uv is along the ribs and across them. */
export const valve = (whole = 1) => skin(whole < 1 ? 7 : 5, Math.round(22 * whole) + 2, (u, v) => {
  const a = v * Math.PI * whole + (whole < 1 ? 0.17 * (noise2(u * 6, 1.7, 8) - 0.5) * (v > 0.5 ? smooth(0.55, 1, v) * 1.5 : smooth(0.45, 0, v)) : 0), c = Math.cos(a), s = Math.sin(a), R = 1 / Math.pow(Math.pow(Math.abs(c) / 0.5, 2.5) + Math.pow(Math.abs(s) / 0.74, 2.5), 1 / 2.5), r = R * (0.03 + 0.97 * u), edge = whole < 1 ? 1 - 0.3 * noise2(v * 7, 3, 5) * smooth(0.5, 1, u) : 1;
  return [c * r * edge, 0.15 * (1 - u ** 2.6) * smooth(-0.12, 0.2, u) + 0.012, s * r * edge - 0.3];
}, (u, v) => [u, v * whole]);
/** A plump, strongly ribbed shell with both halves shut, like Platystrophia or Hebertella. */
export const plump = () => mergeGeometries([1, -1].map((side) => { const g = skin(7, 26, (u, v) => {
  const a = v * Math.PI, c = Math.cos(a), s = Math.sin(a), R = 1 / Math.pow(Math.pow(Math.abs(c) / 0.5, 3) + Math.pow(Math.abs(s) / 0.72, 3), 1 / 3), r = R * u, fold = Math.exp(-((c * r / 0.13) ** 2)) * u * u * 0.11, rib = 0.02 * Math.cos(a * 26) * u;
  return [c * r, side * 0.31 * Math.sqrt(Math.max(0, 1 - u ** 2.4)) * (0.75 + 0.25 * s) + fold + rib + 0.12, s * r - 0.34];
}); if (side < 0) { g.index!.array.reverse(); g.computeVertexNormals(); } return g; }));
/** A broken twig of a moss animal: knobbly, a little thicker at one end, and closed where it snapped. */
export const scrap = (seed: number) => {
  const rand = rng(seed), way = new THREE.CatmullRomCurve3([[-0.5, 0, 0], [-0.1, 0.05 * rand(), 0.09], [0.3, 0.03, -0.03], [0.52, 0.08, 0.1]].map((p) => new THREE.Vector3(...p as [number, number, number]))), n = 10, sides = 7, g = new THREE.TubeGeometry(way, n, 0.075, sides), p = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { way.getPointAt(i / n, c); for (let k = 0; k <= sides; k++) { const j = i * (sides + 1) + k, a = (k % sides) * 2.4 + i * 1.7 + seed; v.fromBufferAttribute(p, j).sub(c).multiplyScalar(i === 0 || i === n ? 0.05 : (1.18 - 0.4 * (i / n)) * (1 + 0.2 * Math.sin(a) + 0.13 * Math.sin(a * 2.7)) * (i === 1 || i === n - 1 ? 0.9 : 1)).add(c); p.setXYZ(j, v.x, v.y, v.z); } }
  g.computeVertexNormals(); g.translate(0, 0.05, 0); return g;
};
/** The stem of a sea lily falls apart into rings like these. */
export const ring = () => new THREE.CylinderGeometry(0.5, 0.5, 0.42, 12, 1).translate(0, 0.2, 0);

/** What settles on things in Ohio: pale lime mud. */
const MUD: Paint = [0.27, 0.245, 0.185];
/** Fine ribs that spread from the hinge, growth lines across them, and bone, grey and rust from shell to shell. */
export function shellMaterial(ribs: number): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, ior: HIDE }), h = hash(instanceIndex), k = hash(instanceIndex.add(91)), at = uv();
  const rib = sin(at.y.mul(3.1416 * ribs)), grow = smoothstep(0.55, 1, sin(at.x.mul(at.x).mul(31).add(sin(at.x.mul(17).add(k.mul(40))).mul(1.3)))).oneMinus(), bone = mix(mix(vec3(0.62, 0.54, 0.4), vec3(0.27, 0.25, 0.22), smoothstep(0.35, 0.75, h)), vec3(0.34, 0.22, 0.135), smoothstep(0.8, 0.95, h)).mul(k.mul(0.5).add(0.65));
  const fine = smoothstep(0.05, 0.3, at.x); m.colorNode = vec4(settled(bone.mul(rib.mul(0.2).mul(fine).add(0.88)).mul(grow.mul(0.22).add(0.82)), MUD, 0.72, 5), 1); m.roughnessNode = k.mul(0.25).add(0.45);
  m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(cos(at.y.mul(3.1416 * ribs)).mul(0.28).mul(fine), 0, 0, 0)).xyz).normalize(); return m;
}

interface Kind { shape: THREE.BufferGeometry; material: THREE.Material; many: number; size(r: () => number): number; tilt: number; sink: number; range: number; even: number }
const CELL = 118, SPAN = 7;

/**
 * Loose shells and scraps, thousands within sight. The floor is cut into cells, and each cell always holds the same things, worked
 * out when the player comes near, so that the sea floor can be any size. Ploughing shoves them aside and leaves them on the heap.
 */
class Litter {
  readonly group = new THREE.Group(); private cells = new Map<string, { a: number; b: number; meshes: THREE.InstancedMesh[] }>(); private free: THREE.InstancedMesh[][] = [];
  /** Cells that were disturbed keep what was done to them. */
  private kept = new Map<string, Float32Array[]>(); private kinds: Kind[]; private terrain: Terrain; private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private e = new THREE.Euler();

  constructor(terrain: Terrain, kinds: Kind[]) {
    this.terrain = terrain; this.kinds = kinds;
    for (let i = 0; i < SPAN * SPAN; i++) this.free.push(kinds.map((k) => { const mesh = new THREE.InstancedMesh(k.shape, k.material, k.many); mesh.receiveShadow = true; mesh.castShadow = k.sink > -1; mesh.visible = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(mesh); cluster(mesh); return mesh; }));
  }

  private fill(a: number, b: number, meshes: THREE.InstancedMesh[]): void {
    const { terrain, m, p, q, s, e } = this, old = this.kept.get(`${a} ${b}`), rand = rng((a * 7919 + b * 104729 + 5e6) | 0), middle = terrain.height((a + 0.5) * CELL, (b + 0.5) * CELL);
    this.kinds.forEach((k, n) => {
      const mesh = meshes[n]; if (old) (mesh.instanceMatrix.array as Float32Array).set(old[n]);
      else for (let i = 0; i < k.many; i++) {
        // They gather where the ground shows shells: up to a few tries each to land in such a place.
        let x = 0, z = 0; for (let t = 0; t < 5; t++) { x = (a + rand()) * CELL; z = (b + rand()) * CELL; if (rand() < k.even + shellCover(x, z) * 0.9) break; }
        const size = k.size(rand), flip = k.tilt > 0.3 && rand() < 0.4 ? Math.PI : 0;
        e.set((rand() - 0.5) * k.tilt + flip, rand() * 6.2832, (rand() - 0.5) * k.tilt); q.setFromEuler(e); p.set(x, terrain.height(x, z) - size * k.sink * (0.4 + rand()) + (flip ? size * 0.165 : 0), z); m.compose(p, q, s.setScalar(size)); mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3((a + 0.5) * CELL, middle, (b + 0.5) * CELL), CELL * 0.75 + 6); mesh.visible = true;
    });
  }

  update(eye: THREE.Vector3): void {
    const a0 = Math.floor(eye.x / CELL), b0 = Math.floor(eye.z / CELL), h = (SPAN - 1) / 2;
    for (const [k, c] of this.cells) if (Math.abs(c.a - a0) > h || Math.abs(c.b - b0) > h) { this.cells.delete(k); this.free.push(c.meshes); for (const m of c.meshes) m.visible = false; }
    // One new cell a frame is enough while walking. At the start, or after a jump, all at once.
    let left = this.cells.size > SPAN ? 1 : SPAN * SPAN;
    for (let r = 0; r <= h && left > 0; r++) for (let a = a0 - r; a <= a0 + r && left > 0; a++) for (let b = b0 - r; b <= b0 + r && left > 0; b++) { const k = `${a} ${b}`; if (this.cells.has(k)) continue; const meshes = this.free.pop(); if (!meshes) return; this.fill(a, b, meshes); this.cells.set(k, { a, b, meshes }); left--; }
    for (const c of this.cells.values()) c.meshes.forEach((m, i) => { m.visible = m.boundingSphere!.center.distanceTo(eye) - m.boundingSphere!.radius < this.kinds[i].range; });
  }

  /** Loose shells near the player that small feet have to climb over: centre, radius, height and slope of each, six numbers. */
  treads: Float32Array = new Float32Array(0);
  tread(x: number, z: number, r: number): void {
    const out: number[] = [];
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) for (const [n, mesh] of (this.cells.get(`${a} ${b}`)?.meshes ?? []).slice(0, 3).entries()) {
      const t = mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < mesh.count; i++) { const o = i * 16, X = t[o + 12], Z = t[o + 14]; if (Math.abs(X - x) > r || Math.abs(Z - z) > r) continue; const s = Math.hypot(t[o], t[o + 1], t[o + 2]), up = t[o + 5] / s, k = Math.abs(up) < 0.3 ? 0 : 1; out.push(X, Z, s * 0.52, t[o + 13] + s * (n === 2 ? 0.4 : 0.14) * (up > 0 ? 1 : n === 2 ? 0.4 : 0.1), k * t[o + 4] / s / (up || 1), k * t[o + 6] / s / (up || 1)); }
    }
    this.treads = new Float32Array(out);
  }
  /** Height of the loose shells here, or a very low number where there are none. */
  over(x: number, z: number): number { const t = this.treads; let y = -1e9; for (let i = 0; i < t.length; i += 6) { const dx = x - t[i], dz = z - t[i + 1], r = t[i + 2], q = (dx * dx + dz * dz) / (r * r); if (q < 1) y = Math.max(y, t[i + 3] - dx * t[i + 4] - dz * t[i + 5] - r * 0.24 * q); } return y; }

  /** The plough went through here: what lay in the way slides off to the side and settles on the new ground. */
  shove(x: number, z: number, r: number): void {
    const R = r * 1.45;
    for (let a = Math.floor((x - R) / CELL); a <= Math.floor((x + R) / CELL); a++) for (let b = Math.floor((z - R) / CELL); b <= Math.floor((z + R) / CELL); b++) {
      const k = `${a} ${b}`, c = this.cells.get(k); if (!c) continue; let any = false;
      c.meshes.forEach((mesh, n) => {
        const t = mesh.instanceMatrix.array as Float32Array; let moved = false;
        for (let i = 0; i < mesh.count; i++) {
          const o = i * 16, dx = t[o + 12] - x, dz = t[o + 14] - z, d = Math.hypot(dx, dz); if (d > R) continue;
          if (d < r * 1.12) { const push = Math.min(0.5, (r * 1.16 - d) * 0.07) / Math.max(d, 0.5); t[o + 12] += dx * push; t[o + 14] += dz * push; }
          const size = Math.hypot(t[o], t[o + 1], t[o + 2]), y = this.terrain.height(t[o + 12], t[o + 14]) - size * this.kinds[n].sink * 0.4; t[o + 13] += (y - t[o + 13]) * 0.35; moved = true;
        }
        if (moved) { mesh.instanceMatrix.needsUpdate = true; any = true; }
      });
      if (any) this.kept.set(k, c.meshes.map((m) => m.instanceMatrix.array as Float32Array));
    }
  }
  /** Disturbed cells are copied before their meshes go to another place. */
  settle(): void { for (const [k, c] of this.cells) if (this.kept.has(k)) this.kept.set(k, c.meshes.map((m) => (m.instanceMatrix.array as Float32Array).slice())); }
}

// ---------------------------------------------------------------- things that stand
/** Moss animals: colonies of tiny animals that built stony twigs, forking again and again. */
export function thicket(seed: number, detail: number): THREE.BufferGeometry {
  const rand = rng(seed), parts: THREE.BufferGeometry[] = [], lumps: number[] = [];
  const twig = (from: THREE.Vector3, dir: THREE.Vector3, long: number, r: number, left: number) => {
    const a = from, b = a.clone().addScaledVector(dir, long * 0.5).add(new THREE.Vector3((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25)), c = b.clone().addScaledVector(dir, long * 0.5), curve = new THREE.CatmullRomCurve3([a, b, c]), n = left ? 4 : 8, sides = Math.round(6 * detail) + (left ? 1 : 3), g = new THREE.TubeGeometry(curve, n, r, sides), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), m = new THREE.Vector3(), end = (i: number) => (left ? i / n : i < 4 ? i * 0.2 : [0.76, 0.88, 0.96, 0.99, 1][i - 4]);
    const tips = new Float32Array(p.count); for (let i = 0; i <= n; i++) { const t = end(i), k = left ? lerp(1, 0.9, t) * (1 + 0.1 * Math.sin(t * 7 + seed)) : lerp(1, 0.86, t) * (1 + 0.07 * Math.sin(t * 9 + seed)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.76) / 0.24) ** 2)); curve.getPointAt(i / n, m); const on = curve.getPointAt(t); for (let q = 0; q <= sides; q++) { const j = i * (sides + 1) + q; v.fromBufferAttribute(p, j).sub(m).multiplyScalar(k).add(on); p.setXYZ(j, v.x, v.y, v.z); tips[j] = left ? 0 : t; } }
    const at = g.attributes.uv as THREE.BufferAttribute; for (let j = 0; j < at.count; j++) at.setXY(j, at.getY(j) * 2, at.getX(j) * long * 0.7);
    g.computeVertexNormals(); g.setAttribute('tip', new THREE.BufferAttribute(tips, 1)); parts.push(g); for (const q of [a, b]) lumps.push(q.x, q.y, q.z, r * 1.25); if (!left) { lumps.push(c.x, c.y, c.z, r); return; }
    const turn = rand() * 6.28, forks = rand() < 0.18 ? 3 : 2, open = 0.42 + rand() * 0.2;
    for (let i = 0; i < forks; i++) { const q = turn + (i / forks) * 6.2832, d = dir.clone().addScaledVector(new THREE.Vector3(Math.cos(q), 0.12, Math.sin(q)), open + 0.1).normalize(); if (d.y < 0.12) d.y = 0.12; twig(c, d.normalize(), long * (0.8 + rand() * 0.25), r * 0.9, left - 1); }
  };
  const stems = 3 + Math.floor(rand() * 3); for (let i = 0; i < stems; i++) { const q = (i / stems) * 6.28 + rand(); twig(new THREE.Vector3(Math.cos(q) * 0.55, -0.6, Math.sin(q) * 0.55), new THREE.Vector3(Math.cos(q) * 0.75, 0.85, Math.sin(q) * 0.75).normalize(), 2.3 + rand() * 0.7, 0.42, 3); }
  const g = mergeGeometries(parts); g.computeBoundingBox(); Object.assign(g.userData, { lumps, tall: g.boundingBox!.max.y }); return g;
}
/** A moss animal that grew as a low, lumpy dome. */
function dome(seed: number): THREE.BufferGeometry {
  const o = rng(seed)() * 9, g = skin(18, 40, (u, v) => { const a = v * 6.2832, t = u * 1.72, k = Math.min(1, u * 3.5), r = 1 + 0.1 * Math.sin(a * 3 + o) * u + (0.05 * Math.sin(a * 7 + u * 9 + o) + 0.045 * Math.cos(a * 11) * Math.cos(u * 17)) * k; return [Math.sin(t) * Math.cos(a) * r * 3, Math.cos(t) * r * 2.1, Math.sin(t) * Math.sin(a) * r * 3]; }, (u, v) => [v * 9, u * 4]);
  g.setAttribute('tip', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.25), 1)); Object.assign(g.userData, { lumps: [0, 0, 0, 2.2, 1.5, 0, 0, 1.6, -1.5, 0, 0, 1.6, 0, 0, 1.5, 1.6, 0, 0, -1.5, 1.6], tall: 2.1 }); return g;
}
/** Grewingkia: a horn coral, one large polyp in a stony horn, with its feeding arms out. */
export function horn(seed: number): THREE.BufferGeometry {
  const rand = rng(seed), bend = 0.9 + rand() * 0.8, at = (t: number) => new THREE.Vector3(Math.sin(t * bend) * 4.2 * t, -0.9 + 5.4 * t * (1 - 0.14 * t), 0), R = (t: number) => 0.28 + 1.25 * Math.pow(t, 0.8), N = new THREE.Vector3(), B = new THREE.Vector3(0, 0, 1), T = new THREE.Vector3();
  const place = (t: number, r: number, a: number): [number, number, number] => { const c = at(t); T.copy(at(t + 0.01)).sub(at(t - 0.01)).normalize(); N.crossVectors(B, T).normalize(); return [c.x + N.x * Math.cos(a) * r, c.y + N.y * Math.cos(a) * r, Math.sin(a) * r]; };
  const stone: Paint = [0.42, 0.36, 0.27], flesh: Paint = [0.5, 0.2, 0.13], pale: Paint = [0.72, 0.5, 0.3];
  const parts = [tinted(skin(34, 36, (u, v) => { const a = v * 6.2832; return place(u, R(u) * (1 + 0.035 * Math.sin(u * 47) + 0.03 * Math.sin(u * 13) ), a); }), stone), tinted(skin(8, 36, (u, v) => place(1 - 0.12 * Math.sin(u * 1.57), R(1) * (1 - u) * 0.98, v * 6.2832)), flesh)];
  for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.2832, k = i % 2 ? 0.8 : 1, root = new THREE.Vector3(...place(0.96, R(1) * 0.74 * k, a)), out = new THREE.Vector3(...place(1.12, R(1) * 1.15 * k, a)), tip = new THREE.Vector3(...place(1.17 + 0.05 * k, R(1) * (1.55 + 0.25 * rand()) * k, a + 0.12)); const c = new THREE.CatmullRomCurve3([root, out, tip]), g = new THREE.TubeGeometry(c, 5, 0.085, 5), p = g.attributes.position as THREE.BufferAttribute, w = new THREE.Vector3(), m = new THREE.Vector3(); for (let n = 0; n < p.count; n++) { const t = Math.floor(n / 6) / 5; c.getPointAt(t, m); w.fromBufferAttribute(p, n).sub(m).multiplyScalar(1.15 * Math.sqrt(1.0001 - t ** 3)).add(m); p.setXYZ(n, w.x, w.y, w.z); } g.computeVertexNormals(); parts.push(tinted(g, (n) => { const t = Math.floor(n / 6) / 5; return flesh.map((c, q) => lerp(c, pale[q], t)) as Paint; })); }
  const g = mergeGeometries(parts); Object.assign(g.userData, { lumps: [0.1, 0.1, 0, 0.8, 0.9, 1.8, 0, 1.1, 2.1, 3.1, 0, 1.4], tall: 5 }); return g;
}
/** The empty shell of a straight nautiloid such as Treptoceras: a long cone of chambers, lying on its side with the open end forward. */
function cone(): THREE.BufferGeometry {
  const L = 44, r = (t: number) => 0.25 + 3.9 * t, chip = (a: number) => 0.965 + 0.03 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7);
  const wall = (inside: number) => skin(60, 36, (u, v) => { const a = v * 6.2832, t = Math.min(u * chip(a), 1) * (inside ? 1 : 1), R = r(inside ? 0.62 + 0.38 * t : t) - inside * 0.16; return [Math.cos(a) * R, Math.sin(a) * R * 0.94, ((inside ? 0.62 + 0.38 * t : t) - 0.5) * L]; }, (u, v) => [u, v]);
  const out = wall(0), hollow = wall(1); hollow.index!.array.reverse(); hollow.computeVertexNormals();
  const tan: Paint = [0.62, 0.51, 0.35], brown: Paint = [0.23, 0.13, 0.075], grey: Paint = [0.4, 0.37, 0.31];
  tinted(out, (i) => { const u = Math.floor(i / 37) / 60, a = ((i % 37) / 36) * 6.2832, band = smooth(0.25, 0.75, Math.sin(a * 6)) * smooth(-0.35, 0.25, Math.sin(a)), worn = noise2(u * 14, a * 2, 4), k = clamp(worn * 1.6 - 0.35); return tan.map((c, q) => lerp(lerp(c, brown[q], band * 0.8), grey[q], k * 0.7) * (0.8 + 0.25 * noise2(u * 40, a * 5, 9))) as Paint; });
  tinted(hollow, (i) => { const u = Math.floor(i / 37) / 60; return [0.5 * u + 0.02, 0.42 * u + 0.015, 0.3 * u + 0.01]; });
  const plug = tinted(new THREE.CircleGeometry(r(0.62), 24).translate(0, 0, 0.12 * L), [0.03, 0.025, 0.02]), lumps: number[] = []; for (let i = 0; i <= 22; i++) { const t = i / 22; lumps.push(0, 0, (t - 0.5) * L, r(t)); }
  const g = mergeGeometries([out, hollow, plug]); Object.assign(g.userData, { lumps, tall: 4 }); return g;
}

/** Where the snail sits on a lily's cup, and how high it is, in the lily's units. */
const SNAIL = { x: 0.35, y: 1.45, size: 2.3 };
/** A sea lily, 26 units tall: a jointed stem, a small cup, and ten forked arms held open like a net, with fine side branches. */
export function lily(seed: number, detail: number, snail = false): THREE.BufferGeometry {
  const rand = rng(seed), parts: THREE.BufferGeometry[] = [], H = 21, lean = 1.2 + rand() * 1.4, stem = (t: number) => new THREE.Vector3(Math.sin(t * 2.6) * lean * t, t * H, Math.sin(t * 1.9 + 1) * lean * 0.5 * t), top = stem(1), stalk: Paint = [0.55, 0.46, 0.33];
  const rings = Math.round(46 * detail), sides = 7; parts.push(tinted(skin(rings, sides, (u, v) => { const c = stem(u), a = v * 6.2832, r = lerp(0.25, 0.17, u) * (Math.round(u * rings) % 2 ? 0.86 : 1.12) * (u < 0.03 ? 2.4 : 1); return [c.x + Math.cos(a) * r, c.y, c.z - Math.sin(a) * r]; }), stalk));
  const warm = (t: number): Paint => [lerp(0.62, 0.95, t), lerp(0.3, 0.66, t), lerp(0.13, 0.33, t)];
  parts.push(tinted(skin(8, 20, (u, v) => { const a = v * 6.2832, r = lerp(0.24, 1.02, Math.sin(u * 1.45)) * (1 + 0.07 * Math.cos(a * 10) * u); return [top.x + Math.cos(a) * r, top.y + u * 1.55, top.z - Math.sin(a) * r]; }), (i) => warm(Math.floor(i / 21) / 20)));
  // Cyclonema sat on the cup of Glyptocrinus, over the opening where its waste came out. It sways along with it.
  if (snail) { const nu = Math.round(40 * detail), nv = 20, S = SNAIL; parts.push(tinted(skin(nu, nv, (u, v) => { const [x, y, z] = turban(u, v), Y = y - 0.1; return [top.x + S.x + (x * 0.9 + Y * 0.42) * S.size, top.y + S.y + (Y * 0.9 - x * 0.42) * S.size, top.z + z * S.size]; }), (i) => turbanPaint(Math.floor(i / (nv + 1)) / nu, (i % (nv + 1)) / nv))); }
  const pos: number[] = [], col: number[] = [], up = new THREE.Vector3();
  for (let arm = 0; arm < 20; arm++) {
    const pair = Math.floor(arm / 2), a = ((pair + 0.5) / 10) * 6.2832 + (arm % 2 ? 0.13 : -0.13), wide = 3.6 + rand() * 0.8, tall = 4.2 + rand() * 0.7, curl = 0.5 + rand() * 0.4;
    const at = (t: number) => { const f = Math.min(1, t * 3), q = lerp(((pair + 0.5) / 10) * 6.2832, a, f), r = 0.95 + wide * Math.sin(t * 1.9) * (0.62 + 0.38 * t); return new THREE.Vector3(top.x + Math.cos(q) * r, top.y + 1.5 + tall * Math.sin(t * 1.5) - curl * t ** 4 * 2, top.z + Math.sin(q) * r); };
    const c = new THREE.CatmullRomCurve3([0, 0.15, 0.35, 0.55, 0.75, 1].map(at)), n = Math.round(9 * detail) + 2, g = new THREE.TubeGeometry(c, n, 0.13, 5), p = g.attributes.position as THREE.BufferAttribute, m = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, m); for (let k = 0; k <= 5; k++) { const j = i * 6 + k; v.fromBufferAttribute(p, j).sub(m).multiplyScalar(lerp(1, 0.3, i / n)).add(m); p.setXYZ(j, v.x, v.y, v.z); } } parts.push(tinted(g, (i) => warm(0.2 + 0.8 * (Math.floor(i / 6) / n))));
    const combs = Math.round(24 * detail); for (let i = 1; i < combs; i++) for (const side of [1, -1]) { // the side branches that catch the food
      const t = i / combs, base = c.getPointAt(t), dir = c.getTangentAt(t), across = v.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(side), long = 0.85 * Math.sin(Math.PI * (0.12 + 0.8 * t)), tip = base.clone().addScaledVector(across, long).addScaledVector(dir, long * 0.75); up.copy(dir).multiplyScalar(0.05);
      for (const w of [base.clone().sub(up), base.clone().add(up), tip]) pos.push(w.x, w.y, w.z); for (let q = 0; q < 3; q++) col.push(...warm(0.5 + 0.5 * t).map((x) => x * (q === 2 ? 1.15 : 0.8)));
    }
  }
  const comb = new THREE.BufferGeometry(); comb.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); comb.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); comb.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); comb.computeVertexNormals();
  return mergeGeometries([...parts.map((g) => g.toNonIndexed()), comb]);
}

interface Placed { x: number; z: number; m: THREE.Matrix4; root: THREE.Vector4 }
/** All standing things of one shape. Only the nearest are handed to the graphics card, so that the sea floor can be any size. */
class Stand {
  readonly mesh: THREE.InstancedMesh; readonly list: Placed[] = []; private root: THREE.InstancedBufferAttribute; private x = 1e9; private z = 1e9; private range: number;
  constructor(shape: THREE.BufferGeometry, material: THREE.Material, most: number, range: number) {
    this.range = range; this.root = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; shape.setAttribute('root', this.root);
    this.mesh = new THREE.InstancedMesh(shape, material, most); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  update(eye: { x: number; z: number }): void {
    if (Math.hypot(eye.x - this.x, eye.z - this.z) < 40) return; this.x = eye.x; this.z = eye.z; const most = this.mesh.instanceMatrix.count, none = new THREE.Matrix4().makeScale(0, 0, 0);
    const near = this.list.map((p) => ({ p, d: Math.hypot(p.x - eye.x, p.z - eye.z) })).filter((e) => e.d < this.range).sort((a, b) => a.d - b.d);
    for (let i = 0; i < most; i++) { const e = near[i]; this.mesh.setMatrixAt(i, e ? e.p.m : none); if (e) this.root.setXYZW(i, e.p.root.x, e.p.root.y, e.p.root.z, e.p.root.w); }
    this.mesh.instanceMatrix.needsUpdate = true; this.root.needsUpdate = true;
  }
}

/** Where the player is, for whatever bends out of its way. */
const body = uniform(new THREE.Vector4()), middle = uniform(new THREE.Vector3()), shape = uniform(new THREE.Vector2(1, 1)), gale = uniform(new THREE.Vector2());
/** Sea lilies sway with the water, and lie down flat and outwards where a big animal walks into them. */
function swaying(): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), root = attribute('root', 'vec4') as any, p = positionLocal.sub(root.xyz) as any, h = p.y.max(0);
  const ahead = vec2(sin(body.z), cos(body.z)), rel = root.xz.sub(body.xy), spine = shape.x.sub(shape.y.mul(0.6)), off = rel.sub(ahead.mul(rel.dot(ahead).clamp(spine.negate(), spine))), away = off.length().max(0.01), press = smoothstep(shape.y.add(10), shape.y.mul(0.5), away);
  const sway = sin(time.mul(0.7).add(root.x.mul(0.021)).add(root.z.mul(0.013))).mul(0.6).add(sin(time.mul(1.31).add(root.w.mul(6))).mul(0.25)), drift = vec2(sway.mul(0.16).add(0.05), sway.mul(0.07)).add(gale.mul(sin(time.mul(4.3).add(root.x.mul(0.05)).add(root.w.mul(9))).mul(0.12).add(sin(time.mul(1.7).add(root.z.mul(0.03))).mul(0.1)).add(0.8))).mul(smoothstep(0, 24, h)).mul(press.oneMinus());
  const lean = off.div(away).mul(press.mul(1.46)).add(drift), turn = lean.length().max(1e-4), d = lean.div(turn), flat = p.xz.dot(d), c = cos(turn), s = sin(turn), side = p.xz.sub(d.mul(flat)), run = flat.mul(c).add(h.mul(s)), rise = p.y.mul(c).sub(flat.mul(s).mul(press.oneMinus().mul(0.8).add(0.2)));
  m.positionNode = root.xyz.add(vec3(side.x.add(d.x.mul(run)), rise.add(press.mul(0.6)), side.y.add(d.y.mul(run))));
  // Whatever comes between the lens and the player thins out, so that a garden never hides the animal.
  const line = middle.sub(cameraPosition), w = positionWorld.sub(cameraPosition), t = w.dot(line).div(line.dot(line)), miss = w.sub(line.mul(t)).length(), clear = smoothstep(shape.y.mul(1.15), shape.y.mul(0.55), miss).mul(smoothstep(0.93, 0.8, t)).max(smoothstep(shape.x.mul(1.1), shape.x.mul(0.5), w.length()));
  m.maskNode = clear.mul(1.02).lessThan(interleavedGradientNoise(screenCoordinate.xy).add(0.02));
  const paint = attribute('color', 'vec3') as any, wine = vec3(0.4, 0.17, 0.2), hue = mix(paint, paint.mul(wine).mul(1.5), smoothstep(0.55, 0.75, root.w)) as any, rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2); m.vertexColors = false;
  m.colorNode = vec4(hue, 1); m.emissiveNode = hue.mul(rim.mul(0.16).add(0.035)); return m;
}
/** Moss animals: stony twigs covered in pinprick holes, each the home of one tiny animal. Their colours are guesses. */
export function mossy(size: number, one: Paint, two: Paint): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.75 }), t = texture(spongeTexture(size), uv().mul(1.6)), root = attribute('root', 'vec4') as any, tip = attribute('tip', 'float') as any, base = mix(vec3(...one), vec3(...two), root.w), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2);
  const c = mix(base.mul(mix(float(0.45), float(1.05), smoothstep(0.2, 0.75, t.a))), base.mul(1.25).add(vec3(0.2, 0.16, 0.1)), smoothstep(0.3, 1, tip).mul(0.7)); m.colorNode = vec4(settled(c.mul(hollow(t.b)), MUD, 0.45, 9), 1); m.emissiveNode = c.mul(rim).mul(0.08);
  m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(t.x.sub(0.5), 0, t.y.sub(0.5), 0)).xyz.mul(0.8)).normalize(); return m;
}
const stony = (size: number, scale: number) => { const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, ior: HIDE, side: THREE.DoubleSide }), t = texture(cuticleTexture(size), uv().mul(vec2(scale, 3))); m.colorNode = vec4(settled((attribute('color', 'vec3') as any).mul(t.a.mul(0.7).add(0.62)).mul(hollow(t.b, 0.7)), MUD, 0.7, 11), 1); m.vertexColors = false; m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(t.x.sub(0.5), 0, t.y.sub(0.5), 0)).xyz.mul(0.6)).normalize(); return m; };

/** The wall of a horn coral: ribs that run down its length, one for each of the walls inside, crossed by fine rings and coarse wrinkles of growth. */
const horned = (size: number) => { const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.72, ior: HIDE, side: THREE.DoubleSide }), at = uv(), t = texture(spongeTexture(size), at.mul(vec2(2, 3))), paint = attribute('color', 'vec3') as any, stone = smoothstep(0.62, 0.75, paint.y.div(paint.x)), a = at.y.mul(6.2832 * 40), rib = sin(a).mul(0.5).add(0.5), ring = sin(at.x.mul(150).add(sin(at.x.mul(31)).mul(3)).add(t.a.mul(2))).mul(0.5).add(0.5), old = smoothstep(0.75, 0.1, at.x);
  const hard = paint.mul(rib.mul(0.5).add(0.6)).mul(ring.mul(0.28).add(0.8)).mul(t.a.mul(0.6).add(0.7)).mul(mix(vec3(1), vec3(0.72, 0.78, 0.55), old)); m.vertexColors = false; m.colorNode = vec4(settled(mix(paint, hard, stone), MUD, 0.6, 7), 1);
  m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(cos(a).mul(0.3).mul(stone), t.y.sub(0.5).mul(0.5), cos(a).mul(-0.2).mul(stone), 0)).xyz).normalize(); return m; };
/** Stromatocerium: thin sheets of lime, one on the other, that show as lines round its sides, with small knobs, darker living skin and pale scars on top. */
const layered = () => {
  const m = rooted(MUD, 0, 14), was = m.colorNode as any, w = positionWorld as any, blot = texture(maskTexture(256), w.xz.div(31)) as any, fine = texture(maskTexture(256), w.zx.div(9)) as any, steep = smoothstep(0.97, 0.7, (normalWorldGeometry as any).y.abs()) as any;
  const line = sin(w.y.mul(9).add(blot.g.mul(7)).add(fine.a.mul(1.6))).mul(0.5).add(0.5) as any, skin = mix(vec3(0.62, 0.5, 0.5), vec3(1.12, 0.98, 0.78), smoothstep(0.3, 0.7, blot.g.add(fine.a.sub(0.5).mul(0.6)))) as any, knob = smoothstep(0.35, 0.75, fine.a) as any;
  const c = was.xyz.mul(skin).mul(mix(knob.mul(0.5).add(0.68), line.mul(0.55).add(0.55), steep)) as any; m.colorNode = vec4(mix(c, vec3(0.4, 0.35, 0.26), smoothstep(0.62, 0.8, blot.r).mul(0.4)), 1); return m;
};

/** Models for the database. */
export const stander = (id: 'batostoma' | 'cyphotrypa' | 'grewingkia' | 'glyptocrinus', size: number) => (): Model => {
  const group = new THREE.Group(), painted = () => new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), [g, m, tall, mid] = ({
    batostoma: () => [thicket(60, 1.6), mossy(size / 2, [0.5, 0.25, 0.12], [0.5, 0.36, 0.17]), 5, 2.2], cyphotrypa: () => [dome(31), mossy(size / 2, [0.5, 0.25, 0.12], [0.5, 0.36, 0.17]), 3, 1.1],
    grewingkia: () => [horn(41), horned(size / 2), 4.4, 2.2], glyptocrinus: () => [lily(20, 1.4), painted(), 6.6, 3.4] } as Record<string, () => [THREE.BufferGeometry, THREE.Material, number, number]>)[id]();
  const n = g.attributes.position.count; g.setAttribute('root', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.computeBoundingBox(); const b = g.boundingBox!, mesh = new THREE.Mesh(g, m), k = tall / b.max.y; mesh.scale.setScalar(k); mesh.position.set(-0.5 * k * (b.min.x + b.max.x), 0, -0.5 * k * (b.min.z + b.max.z)); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  if (id === 'batostoma') { const foot = dome(31); foot.setAttribute('root', new THREE.BufferAttribute(new Float32Array(foot.attributes.position.count * 4), 4)); const f = new THREE.Mesh(foot, m); f.scale.set(0.3, 0.16, 0.3).multiplyScalar(k * 1.3); f.position.copy(mesh.position); f.castShadow = f.receiveShadow = true; group.add(f); }
  return { group, size: 4.4, mid };
};

interface Mound { x: number; z: number; wide: number; y: number; top: number; lumps: Float32Array }
/** How high an animal steps for its `scale`, in cm: about 7.6 for a grown Isotelus of 37 cm (scale 3.7) and 1.3 for a young one of 4 cm. Lower corals, small domes and empty shells are walked over. */
const STEP = 2.05;
/** The ground with the low things on it, as rounded humps with a gentle foot, so that a wide animal rides up and down again. */
function rise(low: Mound[], x: number, z: number, y: number): number {
  let top = y; for (const m of low) if (Math.hypot(x - m.x, z - m.z) < m.wide * 1.35) for (let i = 0, l = m.lumps; i < l.length; i += 4) { const dx = x - l[i], dz = z - l[i + 2], r = l[i + 3] * 1.3, q = 1 - (dx * dx + dz * dz) / (r * r); if (q > 0) top = Math.max(top, y + (l[i + 1] + l[i + 3] - y) * q * Math.sqrt(q)); }
  return top;
}
/**
 * The sea floor of Ohio, about 446 million years ago. That shells, moss animals, horn corals, sea lilies and nautiloids lived here is
 * known from the rocks; how closely they stood, how tall the sea lilies were, and every colour are our guesses.
 */
export function buildOhio(terrain: Terrain, density: number, texSize: number, edge: number) {
  const group = new THREE.Group(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(446), tex = texSize / 2, fine = density >= 1 ? 1 : 0.6, stands: Stand[] = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), taken: [number, number, number][] = [], tall: Tall[] = [], mounds: Mound[] = []; let under: Mound[] = [];
  // Between any two solid things there is always room for the widest animal.
  const GAP = 34, free = (x: number, z: number, r: number, gap = GAP) => Math.hypot(x, z) > 34 + r && Math.hypot(x, z) < edge + 260 && taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r + gap);
  // Ambonychia holds on to the lower branches of the thickets, and small discs grow on some of them. It is solid, like the branch.
  const held: Held[] = [], stuck: Stuck[] = [], other = rng(1847);
  const settle = (x: number, z: number, y: number, lumps: ArrayLike<number> & Iterable<number>, many: number): Float32Array<ArrayBuffer> => {
    const all = [...lumps], at: Held[] = [], spots: number[][] = []; for (let i = 0; i < lumps.length; i += 4) { const h = lumps[i + 1] + lumps[i + 3] - y, d = Math.hypot(lumps[i] - x, lumps[i + 2] - z); if (h > 1 && h < 7.5 && d > 2.5) spots.push([d + other() * 3, i]); } spots.sort((a, b) => b[0] - a[0]);
    for (const [, i] of spots) { if (at.length >= many) break; const size = 4.3 + other() * 1.5, a = Math.atan2(x - lumps[i], z - lumps[i + 2]) + (other() - 0.5) * 1.6, cx = lumps[i] - Math.sin(a) * 0.3 * size, cz = lumps[i + 2] - Math.cos(a) * 0.3 * size; // its threads come out near the front, right over the branch
      if (at.some((c) => Math.hypot(c.x - cx, c.z - cz) < 5.5)) continue;
      const c = { x: cx, y: lumps[i + 1] + lumps[i + 3] * 0.45, z: cz, yaw: a, size, guest: other() < 0.4 ? (other() < 0.5 ? 1 : -1) : 0 }; at.push(c); for (const f of [-0.22, 0.2]) all.push(cx + Math.sin(a) * f * size, c.y + size * 0.5, cz + Math.cos(a) * f * size, size * (CLAM.thick + 0.06)); }
    held.push(...at); return new Float32Array(all);
  };
  const put = (st: Stand, x: number, z: number, k: number, sink: number, lean: number, solid = true, yaw = rand() * 6.2832, slope = 0, clams = 0) => {
    const y = terrain.height(x, z), g = st.mesh.geometry; q.setFromAxisAngle(up, yaw).multiply(tilt.setFromEuler(new THREE.Euler((rand() - 0.5) * lean + slope, 0, (rand() - 0.5) * lean)));
    const m = new THREE.Matrix4().compose(v.set(x, y - sink * k, z), q, s.setScalar(k)); st.list.push({ x, z, m, root: new THREE.Vector4(x, y, z, rand()) }); if (!solid) { tall.push({ x, z, r: 6 * k, top: y + 28 * k }); return; }
    const from = g.userData.lumps as number[]; let to = new Float32Array(from.length), wide = 0; for (let n = 0; n < from.length; n += 4) { v.set(from[n], from[n + 1], from[n + 2]).applyMatrix4(m); to.set([v.x, v.y, v.z, from[n + 3] * k], n); wide = Math.max(wide, Math.hypot(v.x - x, v.z - z) + from[n + 3] * k); }
    if (clams) to = settle(x, z, y, to, clams);
    solids.add(x, z, to); mounds.push({ x, z, wide, y, top: to.reduce((a, _, n) => (n % 4 === 1 ? Math.max(a, to[n] + to[n + 2]) : a), -1e9), lumps: to }); const tallest = g.userData.tall * k; obstacles.push({ x, z, r: wide * 0.6, wide, h: tallest, top: y + tallest, slim: false }); tall.push({ x, z, r: wide, top: y + tallest }); taken.push([x, z, wide]);
  };
  const stand = (g: THREE.BufferGeometry, m: THREE.Material, most: number, range: number) => { const st = new Stand(g, m, Math.max(8, Math.round(most * (0.4 + 0.6 * density))), range); stands.push(st); group.add(st.mesh); bed(st.mesh, ['root']); return st; };

  const nauti = stand(cone(), stony(tex, 9), 8, 500), shells: Lying[] = [];
  const lay = (x: number, z: number) => { const a = rand() * 6.2832, k = 0.8 + rand() * 0.35, L = 20 * k, slope = Math.atan2(terrain.height(x - Math.sin(a) * L, z - Math.cos(a) * L) - terrain.height(x + Math.sin(a) * L, z + Math.cos(a) * L), 2 * L); put(nauti, x, z, k, -1.7, 0, true, a, slope + 0.045); shells.push({ x, z });
    // One to three small discs along the top of the empty shell. The slope of the shell carries over to them.
    const m = nauti.list[nauti.list.length - 1].m, e = new THREE.Vector3(), pitch = -(slope + 0.045); for (let i = 0, n = Math.floor(other() * 3.4); i < n; i++) { const t = 0.35 + 0.2 * i + other() * 0.12, roll = (other() - 0.5) * 1.1, r = 0.25 + 3.9 * t; e.set(-Math.sin(roll) * r, Math.cos(roll) * r * 0.95, (t - 0.5) * 44).applyMatrix4(m); stuck.push({ x: e.x, y: e.y, z: e.z, yaw: a, pitch: pitch + 0.09, roll, size: DISC * (0.75 + other() * 0.35) }); } };
  lay(70, 96); lay(-128, 60); for (let i = 0; i < 70; i++) { const a = rand() * 6.2832, r = 160 + Math.sqrt(rand()) * edge, x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z, 30)) lay(x, z); }

  // Gardens: moss animals make the thickets, and sea lilies rise in clumps beside them.
  const twigA = mossy(tex, [0.5, 0.25, 0.12], [0.5, 0.36, 0.17]), twigB = mossy(tex, [0.4, 0.19, 0.2], [0.34, 0.27, 0.3]), bush = [0, 1, 2, 3].map((i) => stand(thicket(60 + i * 7, fine), i % 2 ? twigB : twigA, 26, 420)), low = [0, 1].map((i) => stand(dome(30 + i), i ? twigA : twigB, 24, 380)), sway = swaying(), lilies = [0, 1, 2].map((i) => stand(lily(20 + i, fine, i === 1), sway, 46, 460)), perches: Perch[] = [], corals = [0, 1].map((i) => stand(horn(40 + i), horned(tex), 30, 330));
  const area = Math.PI * (edge + 200) ** 2, gardens: [number, number][] = [[52, 58], [-64, 40], [18, 120]]; for (let i = 0; i < area / 30000; i++) { const a = rand() * 6.2832, r = Math.sqrt(rand()) * (edge + 200); gardens.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const beside = (g: [number, number], wide: number): [number, number] => { const a = rand() * 6.2832, r = Math.sqrt(rand()) * wide; return [g[0] + Math.cos(a) * r, g[1] + Math.sin(a) * r]; };
  for (const g of gardens) {
    for (let i = 0, n = 3 + rand() * 4; i < n; i++) { const [x, z] = beside(g, 95), k = 0.85 + rand() * 0.75; if (free(x, z, 13 * k)) put(bush[Math.floor(rand() * 4)], x, z, k, 0.1, 0.15, true, undefined, 0, Math.floor(other() * 4)); }
    for (let i = 0; i < 2; i++) { const [x, z] = beside(g, 75), k = 0.8 + rand() * 1.1; if (free(x, z, 6 * k)) put(low[Math.floor(rand() * 2)], x, z, k, 0.3, 0.2); }
    for (let c = 0; c < 1 + (rand() < 0.4 ? 1 : 0); c++) { const at = beside(g, 58); for (let i = 0, n = 3 + rand() * 5; i < n; i++) { const [x, z] = beside(at, 15); if (free(x, z, 1.5, 0)) { const i = Math.floor(rand() * 3), k = 0.5 + rand() * 0.62; put(lilies[i], x, z, k, 0.2, 0.12, false); if (i === 1) perches.push({ x, y: terrain.height(x, z) + 23 * k, z, size: SNAIL.size * k }); } } }
    for (let i = 0; i < 4; i++) { const [x, z] = beside(g, 95), k = 0.75 + rand() * 0.8; if (free(x, z, 3 * k)) put(corals[Math.floor(rand() * 2)], x, z, k, 0.1, 0.5); }
  }

  const standing = (sts: Stand[], tall?: number): Spot[] => sts.flatMap((st) => st.list.map((p) => ({ x: p.x, z: p.z, size: p.m.getMaxScaleOnAxis() * (tall ?? (st.mesh.geometry.userData.tall as number)), yaw: 0, tilt: 0, sink: 0 })));

  // Between the gardens: bushes of tubes (Prismostylus), low wavy mounds laid down by sponges, and green balls of seaweed on the shells and rubble. The first two are solid, or walked over when they are low.
  const own = rng(4461), tubes = [1, 2].map((s) => { const g = shaped(tubebush(new Kit(fine), s)); g.userData = { lumps: [0, 0.35, 0, 0.42, 0, 0.62, 0, 0.36, 0.5, 0.42, 0, 0.36, -0.5, 0.42, 0, 0.36, 0, 0.42, 0.5, 0.36, 0, 0.42, -0.5, 0.36], tall: 1 }; return g; }), sheets = [1, 2].map((s) => { const g = shaped(sheetmound(new Kit(fine), s)).scale(1, 0.42, 1); g.userData = { lumps: [0, -0.42, 0, 0.84, 0.45, -0.32, 0.2, 0.62, -0.4, -0.32, 0.3, 0.62, 0, -0.32, -0.5, 0.62], tall: 0.44 }; return g; });
  const garden = new Garden(terrain), firm = rooted(MUD, 0, 14), solidly = (id: string, shapes: THREE.BufferGeometry[], most: number, count: number, size: [number, number], sites: [number, number][], coat = firm) => { const spots: Spot[][] = shapes.map(() => []); for (let i = 0, k = 0; k < count && i < count * 12; i++) { const a = own() * 6.2832, d = Math.sqrt(own()) * (edge + 200), [x, z] = sites[i] ?? [Math.cos(a) * d, Math.sin(a) * d], R = lerp(size[0], size[1], own() ** 1.6), n = k % shapes.length; if (!free(x, z, R)) continue; k++; const yaw = own() * 6.2832, y = terrain.height(x, z), from = shapes[n].userData.lumps as number[], to = new Float32Array(from.length); let wide = 0; for (let j = 0; j < from.length; j += 4) { const X = (from[j] * Math.cos(yaw) + from[j + 2] * Math.sin(yaw)) * R, Z = (from[j + 2] * Math.cos(yaw) - from[j] * Math.sin(yaw)) * R; to.set([x + X, y + from[j + 1] * R, z + Z, from[j + 3] * R], j); wide = Math.max(wide, Math.hypot(X, Z) + from[j + 3] * R * 0.8); }
      const h = (shapes[n].userData.tall as number) * R; spots[n].push({ x, z, size: R, yaw, tilt: 0, sink: 0 }); solids.add(x, z, to); mounds.push({ x, z, wide, y, top: y + h, lumps: to }); obstacles.push({ x, z, r: wide * 0.6, wide, h, top: y + h, slim: false }); tall.push({ x, z, r: wide, top: y + h }); taken.push([x, z, wide]); }
    shapes.forEach((g, n) => garden.add([g], coat, Math.max(6, Math.round(most * (0.4 + 0.6 * density) / shapes.length)), spots[n], { id })); };
  solidly('tetradium', tubes, 40, 230, [4.5, 11], [[-46, -52], [66, -28], [-20, 78]]); solidly('stromatocerium', sheets, 36, 190, [7, 19], [[30, -70], [-88, -14]], layered());
  const balls = beds(4462, { clumps: Math.round(620 * (0.5 + density / 2)), each: [2, 8], apart: 13, size: [1.6, 6.4], mostly: 2.4, tilt: 0.3, at: (r, i) => { const a = r() * 6.2832, d = Math.sqrt(r()) * (edge + 200); return i < 4 ? [[26, 20], [-30, 14], [12, -34], [-14, -26]][i] as [number, number] : [Math.cos(a) * d, Math.sin(a) * d]; }, ok: (x, z) => Math.hypot(x, z) > 12 && taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > c * 0.8 + 2) });
  garden.add([1, 2, 3].map((s) => shaped(ballweed(new Kit(fine), s))), rooted(MUD, 0.8, 5), Math.round(210 * (0.4 + 0.6 * density)), balls, { id: 'cyclocrinites' }); group.add(garden.group);
  garden.note('batostoma', standing(bush)); garden.note('cyphotrypa', standing(low)); garden.note('grewingkia', standing(corals)); garden.note('glyptocrinus', standing(lilies, 26));

  const rib = shellMaterial(62), coarse = shellMaterial(17), twig = mossless(tex), many = (n: number) => Math.round(n * (0.35 + 0.65 * density));
  const litter = new Litter(terrain, [
    { shape: valve(), material: rib, many: many(210), size: (r) => 1.7 + r() ** 1.5 * 2.7, tilt: 0.5, sink: 0.04, range: 330, even: 0.05 },
    { shape: valve(0.45), material: rib, many: many(260), size: (r) => 1.3 + r() * 2.6, tilt: 0.7, sink: 0.05, range: 210, even: 0.07 },
    { shape: plump(), material: coarse, many: many(44), size: (r) => 1.5 + r() * 1.7, tilt: 1.3, sink: 0.05, range: 260, even: 0.1 },
    { shape: mergeScraps(), material: twig, many: many(70), size: (r) => 1.4 + r() ** 2 * 3.6, tilt: 0.35, sink: 0.01, range: 210, even: 0.12 },
    { shape: ring(), material: twig, many: many(60), size: (r) => 0.35 + r() * 0.4, tilt: 1.2, sink: 0.05, range: 110, even: 0.15 },
  ]);
  group.add(litter.group); terrain.onDig = (x, z, r) => litter.shove(x, z, r); let calls = 0;
  const ground: Ground = { height: (x, z) => { let y = terrain.height(x, z); if (litter.treads.length) y = Math.max(y, litter.over(x, z)); return under.length ? rise(under, x, z, y) : y; }, dig: (...a) => terrain.dig(...a) }, company = new Neighbours(shells, tall, ground, (s) => new Residents({ height: (x, z) => terrain.height(x, z), dig: (...a) => terrain.dig(...a) }, obstacles, perches, s, edge, density, Math.random, held, stuck), new Eels({ height: (x, z) => terrain.height(x, z), dig: () => {} }, solids, density, edge)), storm = company.storm; let strong = 1;
  return { group, solids, obstacles, company, garden, weather: () => { const v = storm.push * strong * 20; return { murk: storm.murk, dark: storm.dark, roar: storm.roar, x: storm.x * v, z: storm.z * v }; }, update: (eye: THREE.Vector3, player: Seen) => {
    const p = player.position, foot = player.foot ?? player.scale, k = foot ** 1.25; body.value.set(p.x, p.z, player.yaw, 0); middle.value.copy(p); shape.value.set(3.6 * k, 2.5 * k);
    if (calls % 6 === 0) { const step = foot * STEP, R = foot * 6.5 + 10; under = mounds.filter((m) => Math.abs(m.x - p.x) < R + m.wide && Math.abs(m.z - p.z) < R + m.wide && m.top - m.y < step); company.low.clear(); for (const m of under) company.low.add(m.lumps); }
    if (calls++ % 30 === 0) litter.settle(); litter.update(p); strong = Math.max(0.7, player.scale); gale.value.set(storm.x, storm.z).multiplyScalar(storm.lean * 0.95); if (player.scale < 2.2 && player.foot === undefined) litter.tread(p.x, p.z, 7 * k + 2); else if (litter.treads.length) litter.treads = new Float32Array(0); for (const st of stands) st.update(p); garden.update(eye, player, clamp(210 + 50 * player.scale, 220, 400));
  } };
}
const mergeScraps = () => mergeGeometries([scrap(3), scrap(5).rotateY(0.9).scale(0.5, 0.9, 0.5).translate(0.12, 0, 0.16)]);
/** Dead twigs and stem rings, full of the pinholes where their animals lived: bleached, or stained by the mud, and half silted up. */
function mossless(size: number): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }), t = texture(spongeTexture(size), uv().mul(vec2(1.4, 0.5))), bone = mix(vec3(0.42, 0.36, 0.26), vec3(0.2, 0.165, 0.125), hash(instanceIndex.add(17)));
  m.colorNode = vec4(settled(bone.mul(hollow(t.b, 1.5)).mul(t.a.mul(0.8).add(0.55)), MUD, 0.8, 4), 1); m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(t.x.sub(0.5), 0, t.y.sub(0.5), 0)).xyz.mul(0.9)).normalize(); return m;
}
