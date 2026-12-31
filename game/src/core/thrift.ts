import * as THREE from 'three/webgpu';

/**
 * Drawing no more than can be seen. Crowds of animals and beds of plants are drawn in one call each, so the graphics card would work through every
 * one of them, also those behind the lens, and give one that covers ten dots as many triangles as one that fills the screen. Just before each
 * picture, `sight.look` lets every crowd sort itself: who is in view, and how fine each has to be. Shapes only get simpler where the difference is
 * smaller than about one dot of the screen. Pictures of other scenes, such as the turntable and the fossils, leave everything whole.
 */
export interface Thrifty { readonly mesh: THREE.Mesh; thin(): void; /** Makes its simpler shape of this step, or says that it has all of them. */ prepare(step: number): void }
/** How far one point of a shape may move, in dots of the screen, and how fine the simpler shapes are, as a share of the whole. */
const SLACK = 1.1, STEPS = [0.012, 0.03, 0.07];

class Sight {
  readonly eye = new THREE.Vector3(); /** Everything closer than this is kept, as its shadow may fall into the picture. */ near = 40; /** Dots of the screen per unit of size, at a distance of 1. */ dots = 1000;
  /** Draws everything whole, for tools/cost.cjs to compare with. */ whole = false;
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private ball = new THREE.Sphere(); private all = new Set<WeakRef<Thrifty>>(); private kept = new WeakMap<THREE.Mesh, Thrifty[]>();
  /** Known only as long as its mesh is: an animal that was built for one picture is forgotten with it. */
  add(t: Thrifty): void { const ref = new WeakRef(t); this.all.add(ref); for (let step = 1; step <= STEPS.length; step++) this.todo.push({ t: ref, step }); const k = this.kept.get(t.mesh); if (k) k.push(t); else this.kept.set(t.mesh, [t]); }
  private todo: { t: WeakRef<Thrifty>; step: number }[] = [];
  /** Makes simpler shapes ahead of time, for at most so many milliseconds, so that none has to be made in the middle of a picture: until it is there, a finer one is drawn. True while there is more to do. */
  prepare(ms: number): boolean {
    const end = performance.now() + ms; if (!this.todo.length) return false;
    do { const { t, step } = this.todo.shift()!; t.deref()?.prepare(step); } while (this.todo.length && performance.now() < end); return this.todo.length > 0;
  }
  look(scene: THREE.Scene, camera: THREE.PerspectiveCamera, high: number): void {
    camera.updateMatrixWorld(); this.eye.setFromMatrixPosition(camera.matrixWorld); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth); this.dots = (camera.projectionMatrix.elements[5] * high) / 2;
    for (const ref of this.all) { const t = ref.deref(); if (!t) { this.all.delete(ref); continue; } let o: THREE.Object3D | null = t.mesh, on = true; for (; o.parent; o = o.parent) on &&= o.visible; if (on && o === scene) t.thin(); }
  }
  /** The floor of the sea that is shown, on which shadows fall. */ ground: { height(x: number, z: number): number } | null = null;
  /** Whether a round body, or its shadow anywhere on the way down to the floor, is in view. The sun stands at (14, 52, -9) in every sea. */
  private falls(b: THREE.Sphere): boolean {
    const c = b.center, r = -b.radius, h = this.ground ? Math.max(0, c.y - this.ground.height(c.x, c.z)) : 0, x = c.x - 0.27 * h, y = c.y - h, z = c.z + 0.17 * h;
    for (const { normal: n, constant: k } of this.frustum.planes) if (n.x * c.x + n.y * c.y + n.z * c.z + k < r && n.x * x + n.y * y + n.z * z + k < r) return false; return true;
  }
  /** How fine something here has to be, from 0 for whole, or -1 if neither it nor its shadow is in view. Plants stand on their shadows, so nobody looks for theirs (`low`). `size` is how big the unit of its shape is, `far` how many units it reaches from this point. */
  judge(x: number, y: number, z: number, size: number, far: number, low = false, /** The same for its shape alone, if that counts parts from their own joints. */ shape = far): number {
    if (!(size > 0)) return -1; if (this.whole) return 0; const b = this.ball, r = b.radius = size * far; b.center.set(x, y, z); const d = b.center.distanceTo(this.eye) - r;
    if (d > this.near && !this.frustum.intersectsSphere(b) && (low || d > this.near * 8 || !this.falls(b))) return -1;
    return this.fine(d, size * shape);
  }
  /** The same for something that is certainly in view, `d` away and reaching `r` from its middle. */
  fine(d: number, r: number): number { if (this.whole) return 0; const may = (SLACK * Math.max(d, 1e-3)) / (r * this.dots); let k = 0; while (k < STEPS.length && STEPS[k] <= may) k++; return k; }
  /** Whether any of a round patch of ground is in view. */
  sees(b: THREE.Sphere): boolean { return this.whole || this.frustum.intersectsSphere(b); }
}
export const sight = new Sight();

/** How far the points of a shape reach from its middle. */
export function extent(g: THREE.BufferGeometry): number {
  const p = g.attributes.position as THREE.BufferAttribute, known = reaches.get(p); if (known?.version === p.version) return known.r;
  const a = plain(p); let most = 0; for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2], d = x * x + y * y + z * z; if (d > most) most = d; } const r = Math.sqrt(most); reaches.set(p, { version: p.version, r }); return r;
}
const reaches = new WeakMap<object, { version: number; r: number }>();
/** The numbers of a list of points or directions, three for each. */
function plain(p: THREE.BufferAttribute): ArrayLike<number> { if (p.itemSize === 3 && !p.normalized && !(p as any).isInterleavedBufferAttribute) return p.array; const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i); } return a; }
const made = new WeakMap<object, THREE.BufferGeometry[]>();
/**
 * A simpler shape out of the same points: those that lie together, face the same way and move together become one. The two sides of a thin leg face
 * different ways, so it never vanishes. Nothing is copied but the list of triangles.
 */
export function simpler(g: THREE.BufferGeometry, step: number): THREE.BufferGeometry {
  if (step < 1) return g; const key = g.attributes.position; let list = made.get(key); if (!list) made.set(key, list = []); if (list[step]) return dressed(g, list[step]);
  const p = g.attributes.position, n = g.attributes.normal, P = plain(p as THREE.BufferAttribute), N = n && plain(n as THREE.BufferAttribute), part = g.attributes.aBone, pivot = g.attributes.aPivot, ix = g.index, count = ix ? ix.count : p.count, cell = STEPS[step - 1] * extent(g) || 1, first = new Map<number, number>(), parts = new Map<string, number>(), group = new Int32Array(p.count), to = new Int32Array(p.count).fill(-1), out: number[] = [];
  const of = (i: number): number => {
    if (to[i] >= 0) return to[i];
    // No point is farther out than 1 / 0.012 cells, so a place takes eight bits each way; then three for the side it faces, and the rest for its part.
    const o = i * 3, k = ((group[i] * 8 + (N ? (N[o] > 0 ? 1 : 0) + (N[o + 1] > 0 ? 2 : 0) + (N[o + 2] > 0 ? 4 : 0) : 0)) * 256 + Math.round(P[o] / cell) + 128) * 65536 + (Math.round(P[o + 1] / cell) + 128) * 256 + Math.round(P[o + 2] / cell) + 128;
    let f = first.get(k); if (f === undefined) first.set(k, f = i); return to[i] = f;
  };
  // Points of one part follow each other, so its name is only made where it changes.
  for (let i = 0, x = NaN, y = 0, z = 0; i < p.count; i++) { if (part) { group[i] = part.getX(i); continue; } if (!pivot) break; const X = pivot.getX(i), Y = pivot.getY(i), Z = pivot.getZ(i); if (X === x && Y === y && Z === z) { group[i] = group[i - 1]; continue; } x = X; y = Y; z = Z; const name = `${X.toFixed(3)} ${Y.toFixed(3)} ${Z.toFixed(3)}`; let g = parts.get(name); if (g === undefined) parts.set(name, g = parts.size); group[i] = g; }
  for (let t = 0; t < count; t += 3) { const a = of(ix ? ix.getX(t) : t), b = of(ix ? ix.getX(t + 1) : t + 1), c = of(ix ? ix.getX(t + 2) : t + 2); if (a !== b && b !== c && c !== a) out.push(a, b, c); }
  const s = new THREE.BufferGeometry(); s.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); list[step] = s; return dressed(g, s);
}
/** The points of one shape with the triangles of another. */
function dressed(g: THREE.BufferGeometry, by: THREE.BufferGeometry): THREE.BufferGeometry { const s = (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(by.index); s.boundingSphere = g.boundingSphere; s.boundingBox = g.boundingBox; s.userData = g.userData; return s; }

/** Shares one crowd out over the whole shape and its simpler ones. The animals of a crowd are known by `stride` numbers each. */
export class Shares {
  private meshes: THREE.Mesh[] = []; private packs: THREE.InstancedBufferAttribute[] | THREE.InstancedInterleavedBuffer[] = []; private n = [0, 0, 0, 0]; readonly far: number;
  private mesh: THREE.Mesh; private stride: number; private dress: (g: THREE.InstancedBufferGeometry, count: number) => any;
  /** `dress` gives a shape its own list of who is drawn, and returns that list. */
  constructor(mesh: THREE.Mesh, own: any, stride: number, dress: (g: THREE.InstancedBufferGeometry, count: number) => any) { this.mesh = mesh; this.stride = stride; this.dress = dress; this.far = extent(mesh.geometry); this.meshes[0] = mesh; this.packs[0] = own; }
  begin(): void { this.n.fill(0); }
  /** Makes the mesh of a simpler shape. Drawing one of a crowd never waits for this. */
  prepare(step: number): void {
    if (!this.meshes[step]) {
      const g = simpler(this.mesh.geometry, step) as THREE.InstancedBufferGeometry, m = new THREE.Mesh(g, this.mesh.material); this.packs[step] = this.dress(g, (this.packs[0] as any).array.length / this.stride);
      m.castShadow = this.mesh.castShadow; m.receiveShadow = this.mesh.receiveShadow; m.renderOrder = this.mesh.renderOrder; m.frustumCulled = false; m.visible = false; this.mesh.add(this.meshes[step] = m);
    }
  }
  put(step: number, from: ArrayLike<number>, at: number): void {
    while (!this.meshes[step]) step--;
    const a = (this.packs[step] as any).array as Float32Array, S = this.stride, o = this.n[step]++ * S; for (let i = 0; i < S; i++) a[o + i] = from[at + i];
  }
  end(): void { this.meshes.forEach((m, k) => { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n[k]; if (k) m.visible = this.n[k] > 0; if (this.n[k]) (this.packs[k] as any).needsUpdate = true; }); }
}

const shared = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry[]>();
/** A shape and its simpler ones, the same for everything that is drawn with it. */
function shapesOf(whole: THREE.BufferGeometry): THREE.BufferGeometry[] { let s = shared.get(whole); if (!s) shared.set(whole, s = [whole]); return s; }
/** The simplest one there is by now that is still fine enough. */
const finest = (shapes: THREE.BufferGeometry[], k: number): THREE.BufferGeometry => { while (!shapes[k]) k--; return shapes[k]; };

/** A cluster of still things, drawn whole or not at all: only how fine they are changes. */
export function cluster(mesh: THREE.InstancedMesh): void {
  const whole = mesh.geometry, far = extent(whole), shapes = shapesOf(whole), a = mesh.instanceMatrix.array; let big = 0, version = -1;
  sight.add({ mesh, prepare: (k) => { shapes[k] ??= simpler(whole, k); }, thin() {
    if (version !== mesh.instanceMatrix.version) { version = mesh.instanceMatrix.version; big = 0; for (let i = 0; i < mesh.count; i++) big = Math.max(big, Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2])); }
    const b = mesh.boundingSphere, e = sight.eye; if (!b) return; const d = Math.max(0, b.center.distanceTo(e) - b.radius), k = sight.fine(d, big * far);
    mesh.geometry = finest(shapes, k);
  } });
}

/** A bed of plants round the eye, whose owner now and then writes a new list: only those in view are drawn, each as fine as it needs to be. Their looks must not depend on their place in the list. */
export function bed(mesh: THREE.InstancedMesh, /** Lists that go along with the places, as attributes of the shape. */ along: string[] = []): void {
  const whole = mesh.geometry, far = extent(whole), most = mesh.instanceMatrix.count, sizes = along.map((n) => whole.attributes[n].itemSize), kept = new Float32Array(most * 16), keptAlong = sizes.map((s) => new Float32Array(most * s)), meshes = [mesh]; let count = 0, version = -1;
  const prepare = (k: number) => {
    if (meshes[k]) return; const g = simpler(whole, k); along.forEach((name, j) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(most * sizes[j]), sizes[j]))); const m = meshes[k] = new THREE.InstancedMesh(g, mesh.material, most);
    m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.frustumCulled = false; m.renderOrder = mesh.renderOrder; m.visible = false; mesh.add(m);
  };
  sight.add({ mesh, prepare, thin() {
    if (version !== mesh.instanceMatrix.version) { count = mesh.count; kept.set(mesh.instanceMatrix.array); along.forEach((n, j) => keptAlong[j].set(whole.attributes[n].array)); }
    const n = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      const o = i * 16, size = Math.max(Math.hypot(kept[o], kept[o + 1], kept[o + 2]), Math.hypot(kept[o + 4], kept[o + 5], kept[o + 6])); let k = sight.judge(kept[o + 12], kept[o + 13], kept[o + 14], size, far, true); if (k < 0) continue; while (!meshes[k]) k--;
      const m = meshes[k], to = n[k]++, a = m.instanceMatrix.array; for (let q = 0; q < 16; q++) a[to * 16 + q] = kept[o + q]; along.forEach((name, j) => { const S = sizes[j], t = m.geometry.attributes[name].array; for (let q = 0; q < S; q++) t[to * S + q] = keptAlong[j][i * S + q]; });
    }
    meshes.forEach((m, k) => { m.count = n[k]; if (k) m.visible = n[k] > 0; if (n[k]) { m.instanceMatrix.needsUpdate = true; for (const name of along) m.geometry.attributes[name].needsUpdate = true; } }); version = mesh.instanceMatrix.version;
  } });
}

const wholes = new WeakMap<object, THREE.BufferGeometry>();
/** The shape of a mesh before it was made simpler. */ export const wholeOf = (m: THREE.Mesh): THREE.BufferGeometry => wholes.get(m) ?? m.geometry;
/** One jointed animal made of many meshes: none is drawn while it is out of view, and each is as fine as it needs to be. Twice as fine as others, as the one that is played is looked at all the time. `reach` is how far it stretches from `at`, feelers and all, `half` how far its body does. Shapes that are written anew all the time are left whole. What comes back says whether it was in view in the last picture, so that its owner need not work out limbs that nobody sees; `late` is called just before it is drawn, to catch up. */
export function jointed(group: THREE.Object3D, at: THREE.Object3D, reach: number, half: number, late?: () => void): { seen: boolean } {
  const parts: { mesh: THREE.Mesh; shapes: THREE.BufferGeometry[]; far: number; still: boolean }[] = []; const state = { seen: true }; let first: THREE.Mesh | null = null;
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh && !first) first = o as THREE.Mesh; }); if (!first) return state;
  const list = () => { if (!parts.length) group.traverse((o) => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; const g = mesh.geometry; wholes.set(mesh, g); const still = (g.attributes.position as THREE.BufferAttribute).usage === THREE.StaticDrawUsage; parts.push({ mesh, shapes: still ? shapesOf(g) : [g], far: still ? extent(g) : 0, still }); }); };
  sight.add({ mesh: first, prepare(k) { list(); for (const q of parts) if (q.still) q.shapes[k] ??= simpler(q.shapes[0], k); }, thin() {
    list();
    const p = at.position, size = at.scale.x, seen = sight.judge(p.x, p.y, p.z, size, reach) >= 0, d = Math.max(0, p.distanceTo(sight.eye) - size * half); state.seen = seen; if (seen) late?.();
    for (const q of parts) {
      q.mesh.layers.mask = seen ? 1 : 0; if (!seen || !q.still) continue; let big = size; const crowd = q.mesh as THREE.InstancedMesh;
      if (crowd.isInstancedMesh) { const a = crowd.instanceMatrix.array; big = 0; for (let i = 0; i < crowd.count * 16; i += 16) big = Math.max(big, Math.hypot(a[i], a[i + 1], a[i + 2]), Math.hypot(a[i + 4], a[i + 5], a[i + 6]), Math.hypot(a[i + 8], a[i + 9], a[i + 10])); if (!(big > 0)) continue; }
      let k = sight.fine(d, big * q.far * (crowd.isInstancedMesh ? 5 : 2)); if (k === 1 && crowd.isInstancedMesh) k = 0; // legs are few triangles and thin, so the first step shows and hardly helps
      q.mesh.geometry = finest(q.shapes, k);
    }
  } }); return state;
}
