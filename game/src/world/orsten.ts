import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cameraViewMatrix, float, fwidth, hash, instanceIndex, instancedBufferAttribute, mix, normalLocal, normalView, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, noise2, rng, smooth } from '../core/noise.ts';
import { emptyShield } from '../creature/orsten.ts';
import { Kit } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import type { Local } from './community.ts';
import { Garden } from './garden.ts';
import type { Danger } from './shoal.ts';
import type { Obstacle } from './flora.ts';
import { Solids } from './solid.ts';
import { Storm } from './storm.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { Tinies } from './tinies.ts';
import { orsten } from './bodies.ts';
import { hollow, settled, SOFT } from './wet.ts';
import type { Floor, Terrain } from './terrain.ts';

/** One unit is a tenth of a millimetre here. The loose fluff on the mud is about a millimetre deep; its depth is our guess. */
export const FLUFF = 10;

/** Soft hollows and heaps of mud and droppings. */
function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000;
  return (fbm(X / 330, Z / 330, 2, 3) - 0.5) * 62 + (fbm(X / 64, Z / 64, 2, 13) - 0.5) * 17 + (fbm(X / 13, Z / 13, 2, 23) - 0.5) * 3.6 + Math.pow(noise2(X / 24, Z / 24, 31), 6) * 5;
}
/**
 * Black, airless mud under a torn blanket of pale and olive fluff. The mud shows where the fluff is thin or dug away, and a whitish film rims those
 * holes, like the bacteria that live today where sulphur seeps out of airless mud: that film and where the holes lie are our guess.
 */
function ooze(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), mud = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz, a = texture(mud, p.div(19)), b = texture(mud, p.yx.div(5.3).add(0.37)), c = texture(mud, p.div(83).add(0.2)), big = texture(mask, p.div(240)), mid = texture(mask, p.yx.div(61).add(0.31));
  const dug = smoothstep(0.3, 3, attribute('dug', 'float')), tone = a.a.mul(0.45).add(b.a.mul(0.35)).add(big.g.mul(0.35)), patch = smoothstep(0.42, 0.6, mid.r.mul(0.6).add(big.r.mul(0.5)).add(a.a.sub(0.5).mul(0.25)));
  const pale = mix(vec3(0.075, 0.056, 0.03), vec3(0.33, 0.25, 0.14), smoothstep(0.32, 0.86, tone)), green = mix(vec3(0.035, 0.039, 0.018), vec3(0.17, 0.18, 0.08), smoothstep(0.35, 0.86, tone)), black = mix(vec3(0.01, 0.0095, 0.011), vec3(0.055, 0.049, 0.046), a.a);
  const thick = mid.b.mul(0.3).add(big.g.sub(0.5).mul(1.15)).add(a.a.sub(0.45).mul(1.05)).add(b.a.sub(0.45).mul(0.5)), torn = smoothstep(0.26, 0.05, thick), film = smoothstep(0.08, 0.26, thick).mul(smoothstep(0.48, 0.3, thick)).mul(smoothstep(0.35, 0.6, big.r)), bare = dug.max(torn);
  m.colorNode = vec4(mix(mix(mix(pale, green, patch).mul(c.a.mul(0.6).add(0.68)), vec3(0.4, 0.39, 0.31).mul(b.a.add(0.4)), film.mul(0.5)), black, bare).mul(hollow(a.b)).mul(hollow(b.b, 0.7)), 1); m.roughnessNode = mix(float(1), float(0.7), bare); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(1.9).add(b.xy.sub(0.5).yx.mul(1.5)).add(c.xy.sub(0.5).mul(0.7)); m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const ORSTEN_FLOOR: Floor = { size: 640, cells: 512, deep: 9, heap: 3, height, material: ooze, span: 4400, coarse: 16 };

const cameraEye = uniform(new THREE.Vector3());
/** How far the threads lean in a surge, and the way it runs. */
export const lean = uniform(new THREE.Vector2());
export type Spot = { x: number; z: number; size: number; yaw: number; tilt: number; sink: number; /** How it leans, on ground too steep to stand upright on. */ lean?: THREE.Quaternion };

const UP = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), lay = new THREE.Quaternion();
/** Things that always lie in the same place, of which only those near the eye are drawn. */
export class Lying {
  /** How far the eye moves before the list is drawn anew, and how far out everything is drawn now. */
  every = 40; full = 0; /** Lay each one along the slope it lies on. */ flat = false;
  readonly mesh: THREE.InstancedMesh; readonly spots: Spot[]; private last = new THREE.Vector3(1e9, 0, 0); private reach = 0; private terrain: Terrain;
  constructor(terrain: Terrain, shape: THREE.BufferGeometry, material: THREE.Material, most: number, spots: Spot[], shadow = true) { this.terrain = terrain; this.spots = spots; if (shape.attributes.grow) shape = shape.clone(); /* planted twice: each needs its own list of sizes */ if (shape.attributes.shade) shape.setAttribute('grow', new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); this.mesh = new THREE.InstancedMesh(shape, material, most); this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; }
  update(eye: THREE.Vector3, reach: number): void {
    if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < this.every && Math.abs(reach - this.reach) < 60) return; this.last.copy(eye); this.reach = reach;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), most = this.mesh.instanceMatrix.count; let near = this.spots.filter((s) => Math.hypot(s.x - eye.x, s.z - eye.z) < reach + s.size); if (this.full = reach, near.length > most) near = near.sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z)).slice(0, most), this.full = near.reduce((d, s) => Math.max(d, Math.hypot(s.x - eye.x, s.z - eye.z)), 0);
    near.forEach((s, i) => { q.setFromEuler(e.set(s.tilt, s.yaw, s.tilt * 0.6, 'YXZ')); if (s.lean) q.premultiply(s.lean); else if (this.flat) { const d = s.size * 0.3, T = this.terrain; q.premultiply(lay.setFromUnitVectors(UP, slope.set(T.height(s.x - d, s.z) - T.height(s.x + d, s.z), 2 * d, T.height(s.x, s.z - d) - T.height(s.x, s.z + d)).normalize())); } m.compose(new THREE.Vector3(s.x, this.terrain.height(s.x, s.z) - s.sink, s.z), q, new THREE.Vector3().setScalar(s.size)); this.mesh.setMatrixAt(i, m); this.mesh.geometry.attributes.grow?.setX(i, s.size); }); if (this.mesh.geometry.attributes.grow) this.mesh.geometry.attributes.grow.needsUpdate = true; this.mesh.count = near.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A tuft of threads of bacteria, one unit tall. */
export function tuft(seed: number, strands: number, bends = 15): THREE.BufferGeometry {
  const rand = rng(seed), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < strands; i++) {
    const a = rand() * 6.28, r = 0.11 * Math.sqrt(rand()), top = 0.35 + 0.65 * rand(), out = 0.1 + rand() * 0.22, curl = (rand() - 0.5) * 0.35, at = [0, 0.3, 0.62, 1].map((t) => new THREE.Vector3(Math.cos(a) * (r + out * t * t) + curl * Math.sin(t * 4) * t, t * top - 0.03, Math.sin(a) * (r + out * t * t) + curl * Math.cos(t * 3) * t * 0.6));
    parts.push(strand(new THREE.CatmullRomCurve3(at), bends, 0.0013 + rand() * 0.0014, 0.6 + rand() * 0.6));
  }
  return mergeGeometries(parts);
}
/** One thread. It remembers how thick it is and how many cells of its row have passed at each point. */
function strand(way: THREE.Curve<THREE.Vector3>, bends: number, thick: number, pale: number): THREE.BufferGeometry {
  const g = new THREE.TubeGeometry(way, bends, thick, 4), n = g.attributes.position.count, cells = way.getLength() / (thick * 1.5), row = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < n; i++) row.setXY(i, row.getX(i) * cells, thick);
  g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(n).fill(pale), 1)); return g;
}
/** Threads that creep over the mud in loose loops, one unit across. How they lie is our guess. */
export function tangle(seed: number, strands: number, bends = 20): THREE.BufferGeometry {
  const rand = rng(seed), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < strands; i++) {
    let a = rand() * 6.28, x = (rand() - 0.5) * 0.5, z = (rand() - 0.5) * 0.5, turn = (rand() - 0.5) * 1.4; const at: THREE.Vector3[] = [], high = 0.03 + rand() ** 3 * 0.16;
    for (let k = 0; k < 7; k++) { at.push(new THREE.Vector3(x, k % 6 ? 0.004 + high * rand() : -0.02, z)); x += Math.cos(a) * 0.12; z += Math.sin(a) * 0.12; a += turn + (rand() - 0.5) * 0.9; }
    parts.push(strand(new THREE.CatmullRomCurve3(at), bends, 0.0035 + rand() * 0.0035, 0.55 + rand() * 0.7));
  }
  return mergeGeometries(parts);
}
/** `lying` is for threads that creep over the mud, which have no foot and no top. */
export function threads(lying = false): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45 }), p = positionGeometry as any, h = p.y.max(0), k = hash(instanceIndex).mul(6.28), slow = sin(time.mul(0.9).add(k).add(p.x.mul(3))).mul(0.05).add(sin(time.mul(0.53).add(k.mul(2)).add(p.z.mul(4))).mul(0.05)), pull = h.mul(h);
  // Bent after the tuft has been put in its place, so that a surge beats them all down the same way.
  const big = attribute('grow', 'float') as any, at = positionLocal as any;   // One right in front of the lens would fill half the picture, so there it is drawn thinner.
  const wide = uv().y.mul(big), near = at.sub(cameraEye).length(), slim = near.mul(0.011).min(wide).sub(wide);
  m.positionNode = at.add((normalLocal as any).mul(slim)).add((vec3 as any)(slow.add(lean.x.mul(0.7)), lean.length().mul(-0.35), slow.mul(0.7).add(lean.y.mul(0.7))).mul(pull).mul(big));
  // A row of flat cells, one behind the other: dark where two meet, as long as they are big enough on the screen to tell apart.
  const cell = uv().x, wall = cell.fract().sub(0.5).abs().mul(2), seen = smoothstep(0.5, 0.18, fwidth(cell)), joint = smoothstep(0.45, 1, wall).mul(seen);
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()), tone = attribute('shade', 'float') as any, c = mix(vec3(0.1, 0.13, 0.05), mix(vec3(0.4, 0.5, 0.2), vec3(0.62, 0.6, 0.36), smoothstep(0.85, 1.2, tone)), lying ? float(0.62) : smoothstep(0, 0.9, h)).mul(tone).mul(joint.mul(0.45).oneMinus());
  m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(rim.mul(0.34).add(0.06)); return m;
}
/** A kit's shape without its movement. Its triangles run against its normals, which a flock sorts out by itself, so here they are turned round. */
export const plain = (k: Kit): THREE.BufferGeometry => { const s = k.geometry(), g = new THREE.BufferGeometry(); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal); g.setAttribute('tint', s.attributes.aColor); g.setIndex(Array.from(s.index!.array).reverse()); return g; };
/** An empty shell, cracked and stained by the mud it lies on. */
function shell(size: number): THREE.Material { const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, roughness: 0.46, ior: SOFT }), k = hash(instanceIndex); const w = texture(mudTexture(size), positionWorld.xz.add(positionWorld.y.mul(0.6)).div(27)); m.colorNode = vec4((attribute('tint', 'vec4') as any).xyz.mul(k.mul(0.5).add(0.72)).mul(hollow(w.b, 0.9)).mul(w.a.mul(0.9).add(0.5)), 1); m.colorNode = vec4(settled((m.colorNode as any).xyz, [0.15, 0.135, 0.075], 0.75, 90), 1); return m; }
/** A dropping: a lumpy rod packed with scraps. */
function pellet(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.5, 6), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.3 * (noise2(x * 5 + 40, y * 5 + z * 3 + 40, 4) - 0.5) + 0.16 * (noise2(x * 14 + 90, z * 14 + y * 9 + 90, 5) - 0.5); p.setXYZ(i, x * 0.62 * n, y * 0.58 * n, z * 1.05 * n); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const whole = mergeVertices(g, 1e-4); whole.computeVertexNormals(); return whole;
}
function dung(size: number): THREE.Material { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }), a = texture(mudTexture(size), positionWorld.xz.add(positionWorld.y.mul(0.7)).div(9)), k = hash(instanceIndex); m.colorNode = vec4(mix(vec3(0.045, 0.036, 0.02), vec3(0.24, 0.17, 0.085), a.a.mul(0.8).add(k.mul(0.25))), 1); return m; }
/** A grain of quartz silt, clear and sharp-edged. */
function grain(): THREE.BufferGeometry { const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.75 + 0.5 * noise2(x * 3 + 20, y * 3 + z * 2 + 20, 9); p.setXYZ(i, x * n, y * n * 0.8, z * n * 1.1); } g.computeVertexNormals(); return g; }

/** The loose fluff itself: soft puffs that lie and hang low over the mud, cut into cells that always hold the same. A surge lifts them. */
class Fluff {
  readonly sprite: THREE.Sprite; private at: THREE.InstancedBufferAttribute; private look: THREE.InstancedBufferAttribute; private cells = new Map<string, number>(); private free: number[] = []; private terrain: Terrain; private each: number; readonly lift = uniform(0);
  private static CELL = 74; private static SPAN = 9;
  constructor(terrain: Terrain, each: number, size: number) {
    this.terrain = terrain; this.each = each; const n = Fluff.SPAN ** 2 * each; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.look = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); for (let i = 0; i < Fluff.SPAN ** 2; i++) this.free.push(i);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), a = instancedBufferAttribute(this.at) as any, s = instancedBufferAttribute(this.look) as any, d = uv().sub(0.5).length().mul(2), wisp = texture(mudTexture(size), uv().mul(0.42).add(vec2(s.x, s.y))).a, away = positionWorld.sub(cameraEye).length();
    m.positionNode = (vec3 as any)(a.x.add(sin(time.mul(0.4).add(s.x.mul(40))).mul(1.4)), a.y.add(this.lift.mul(s.z).mul(46)), a.z.add(sin(time.mul(0.31).add(s.y.mul(40))).mul(1.4))); m.scaleNode = a.w.mul(this.lift.mul(0.7).add(1)); m.rotationNode = s.x.mul(6.28) as any;
    m.colorNode = vec4(mix(vec3(0.12, 0.115, 0.06), vec3(0.34, 0.3, 0.18), wisp.mul(0.9).add(s.w.mul(0.35)).sub(0.1)), 1); m.opacityNode = smoothstep(1, 0.15, d).mul(smoothstep(0.32, 0.72, wisp)).mul(0.42).mul(smoothstep(4, 22, away)).mul(smoothstep(330, 230, away));
    this.sprite = new THREE.Sprite(m as any); this.sprite.count = n; this.sprite.frustumCulled = false; this.sprite.renderOrder = 1;
  }
  update(eye: THREE.Vector3): void {
    cameraEye.value.copy(eye); const C = Fluff.CELL, S = Fluff.SPAN, a0 = Math.round(eye.x / C - S / 2), b0 = Math.round(eye.z / C - S / 2), keep = new Set<string>(); for (let a = a0; a < a0 + S; a++) for (let b = b0; b < b0 + S; b++) keep.add(`${a} ${b}`);
    for (const [k, i] of this.cells) if (!keep.has(k)) { this.cells.delete(k); this.free.push(i); } let changed = false;
    for (const k of keep) if (!this.cells.has(k)) {
      const i = this.free.pop()!; this.cells.set(k, i); changed = true; const [a, b] = k.split(' ').map(Number), rand = rng((a * 7919 + b * 104729 + 5e6) | 0);
      for (let n = i * this.each; n < (i + 1) * this.each; n++) { const x = (a + rand()) * C, z = (b + rand()) * C, size = 7 + rand() ** 2 * 21; this.at.setXYZW(n, x, this.terrain.height(x, z) + 0.5 + rand() * FLUFF * 0.8, z, size); this.look.setXYZW(n, rand(), rand(), 0.15 + rand() * 0.85, rand()); }
    }
    if (changed) this.at.needsUpdate = this.look.needsUpdate = true;
  }
}

export interface Pool { x: number; z: number; r: number; top: number; left: number }
/** Water without oxygen, let out of the mud by a surge. It lies in patches near the floor for a while and then thins out. */
export class Stale {
  readonly sprite: THREE.Sprite; readonly pools: Pool[] = []; private at: THREE.InstancedBufferAttribute; private seeds: Float32Array; private terrain: Terrain; private rand: () => number; static LAST = 45; static PUFFS = 26;
  constructor(terrain: Terrain, count = 6, rand = rng(5)) {
    this.terrain = terrain; this.rand = rand; for (let i = 0; i < count; i++) this.pools.push({ x: 0, z: 0, r: 60, top: 50, left: 0 }); const n = count * Stale.PUFFS; this.seeds = new Float32Array(n * 4).map(() => rand()); this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), a = instancedBufferAttribute(this.at) as any, d = uv().sub(0.5).length().mul(2), away = positionWorld.sub(cameraEye).length(); m.positionNode = a.xyz; m.scaleNode = float(58); m.colorNode = vec4(0.045, 0.042, 0.034, 1); m.opacityNode = smoothstep(1, 0, d).mul(a.w).mul(0.34).mul(smoothstep(6, 40, away));
    this.sprite = new THREE.Sprite(m as any); this.sprite.count = n; this.sprite.frustumCulled = false; this.sprite.renderOrder = 2; this.sprite.visible = false;
  }
  /** A surge has passed: patches lie around this spot, but never right on top of it. */
  spread(x: number, z: number, wide: number): void { this.pools.forEach((p, i) => { const a = i / this.pools.length * 6.283 + this.rand() * 0.7, r = wide * (0.55 + this.rand() * 0.8); Object.assign(p, { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r: wide * (0.3 + this.rand() * 0.2), top: 30 + this.rand() * 30 + wide * 0.1, left: 1 }); }); }
  clear(): void { for (const p of this.pools) p.left = 0; }
  /** How bad the water is at a point, 0 to 1. */
  at3(p: { x: number; y: number; z: number }): number { let w = 0; for (const o of this.pools) if (o.left > 0) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < o.r) w = Math.max(w, smooth(1, 0.6, d / o.r) * smooth(1, 0.7, (p.y - this.terrain.height(p.x, p.z)) / o.top) * smooth(0, 0.35, o.left)); } return w; }
  update(dt: number): void {
    let any = false; const t = performance.now() / 1000; this.pools.forEach((p, i) => { p.left = Math.max(0, p.left - dt / Stale.LAST); any ||= p.left > 0; for (let k = 0; k < Stale.PUFFS; k++) { const n = i * Stale.PUFFS + k, s = this.seeds, a = s[n * 4] * 6.283 + t * 0.03 * (s[n * 4 + 1] - 0.5), r = Math.sqrt(s[n * 4 + 1]) * p.r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; this.at.setXYZW(n, x, this.terrain.height(x, z) + 6 + s[n * 4 + 2] * p.top * 0.7, z, p.left > 0 ? smooth(0, 0.35, p.left) : 0); } }); this.sprite.visible = any; if (any) this.at.needsUpdate = true;
  }
}

/** What the animals here share: the surges, the bad water, the threads to hide among, and everybody small. */
export class Shallows implements Company {
  readonly root = new THREE.Group(); readonly storm = new Storm(); readonly stale: Stale; readonly small: Tinies; readonly tufts: { x: number; z: number; r: number; top: number }[]; /** The hunters of whoever is being played. */ near: Local[] = [];
  constructor(stale: Stale, small: Tinies, tufts: { x: number; z: number; r: number; top: number }[]) {
    this.stale = stale; this.small = small; this.tufts = tufts; this.root.add(small.root, stale.sprite); this.storm.wait = 55; const s = this.storm; s.onPhase = (p) => { if (p === 'calm') s.wait = 70 + Math.random() * 45; };
  }
  /** The current of a surge, in units a second. */
  get flow(): { x: number; z: number } { const s = this.storm; return { x: s.x * s.push * 54, z: s.z * s.push * 54 }; }
  *all(): Generator<Local> { yield* this.near; yield* this.small.locals(); }
  gather(x: number, z: number, near: number, far: number): void { this.small.gather(x, z, near, far); }
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number): void { this.small.update(dt, me, dangers, near, far, this.flow, this.storm.push); this.stale.update(dt); }
  stinging() { return null; } outlines() { return orsten(this.small); }
  /** Down among a tuft of threads, where a hunter loses sight of something small. */
  covered(p: { x: number; y: number; z: number }, floor: number): boolean { return this.tufts.some((t) => Math.abs(t.x - p.x) < t.r && Math.abs(t.z - p.z) < t.r && Math.hypot(t.x - p.x, t.z - p.z) < t.r && p.y - floor < t.top * 0.75); }
}

export function buildOrsten(terrain: Terrain, density: number, tex: number, edge: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: Shallows; garden: Garden; update(eye: THREE.Vector3, me: { scale: number }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number } } {
  const group = new THREE.Group(), rand = rng(498), solids = new Solids(), obstacles: Obstacle[] = [], span = edge + 220, taken: { x: number; z: number; r: number }[] = [];
  const spots = (count: number, size: () => number, tilt: number, sink: number, clear: number, own = 0): Spot[] => { const list: Spot[] = []; for (let i = 0; i < count; i++) for (let k = 0; k < 8; k++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * span, x = Math.cos(a) * r, z = Math.sin(a) * r, s = size(); if (r < clear || (own && taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + s * own))) continue; if (own) taken.push({ x, z, r: s * own }); list.push({ x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * sink }); break; } return list; };
  const block = (s: Spot, r: number, h: number, lumps: number[]) => { const y = terrain.height(s.x, s.z); obstacles.push({ x: s.x, z: s.z, r, wide: r, h, top: y + h, slim: false }); solids.add(s.x, s.z, lumps); };
  // Droppings, as big as boulders to anything a millimetre long.
  const dungs = spots(520, () => 12 + rand() ** 2 * 26, 0.3, 0.05, 34, 0.75); for (const s of dungs) { const y = terrain.height(s.x, s.z) + s.size * 0.12, c = Math.cos(s.yaw), n = Math.sin(s.yaw), R = s.size * 0.27; block(s, s.size * 0.4, s.size * 0.32, [-0.27, 0, 0.27].flatMap((t) => [s.x + n * t * s.size, y, s.z + c * t * s.size, R])); }
  // Empty shields of Agnostus, humped side up, as big as a house beside a larva.
  const shields = spots(430, () => 62 + rand() * 36, 0.34, 0.02, 60, 0.3); for (const s of shields) { const y = terrain.height(s.x, s.z); block(s, s.size * 0.2, s.size * 0.12, [[0, 0], [0.09, 0.06], [-0.09, 0.06], [0.09, -0.08], [-0.09, -0.08]].flatMap(([a, b]) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + (a * c + b * n) * s.size, y - s.size * 0.03, s.z + (b * c - a * n) * s.size, s.size * 0.135]; })); }
  const bundles = spots(950, () => 38 + rand() ** 2 * 125, 0.12, 0, 22, 0.16), grains = spots(4200, () => 2.4 + rand() ** 3 * 9, 3, 0.2, 5), valves = spots(520, () => 16 + rand() * 13, 0.5, 0.03, 20, 0.4), litter = spots(9000, () => 2 + rand() ** 2 * 7, 0.9, -0.06, 3);
  const half = new Kit(0.8); half.surface(9, 20, (u, v) => { const a = v * Math.PI, r = 0.03 + 0.97 * u; return [Math.cos(a) * 0.48 * r, 0.03 + 0.2 * Math.sqrt(Math.max(0, 1 - r ** 2.6)), 0.28 - Math.sin(a) * 0.6 * r]; }, { color: (u, v) => { const k = 0.5 + 0.5 * u - 0.3 * Math.pow(Math.abs(Math.sin(u * 15 + v * 3)), 8); return [0.5 * k, 0.33 * k, 0.18 * k]; } });
  const flake = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2), fp = flake.attributes.position as THREE.BufferAttribute; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), k = 0.7 + 0.5 * noise2(x * 4 + 30, z * 4 + 30, 8); fp.setXYZ(i, x * k, 0.3 * (noise2(x * 5 + 70, z * 5 + 70, 6) - 0.3), z * k); } flake.computeVertexNormals();
  const scrap = new THREE.MeshStandardNodeMaterial({ roughness: 1, side: THREE.DoubleSide }), k1 = hash(instanceIndex), k2 = hash(instanceIndex.add(77)); scrap.colorNode = vec4(mix(mix(vec3(0.2, 0.17, 0.09), vec3(0.1, 0.12, 0.05), k1), vec3(0.42, 0.33, 0.19), smoothstep(0.7, 1, k2)), 1);
  const quartz = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.2, ior: SOFT, flatShading: true }), q = hash(instanceIndex); quartz.colorNode = vec4(mix(vec3(0.42, 0.44, 0.38), vec3(0.62, 0.47, 0.3), smoothstep(0.55, 1, q)), 1);
  const cap = plain(emptyShield(density < 1 ? 0.8 : 1)); cap.translate(0, -0.01, -0.262);
  const many = (n: number) => Math.round(n * (0.4 + 0.6 * density)), sheets = [0, 1, 2].map((i) => new Lying(terrain, tuft(11 + i, density < 1 ? 15 : 30, density < 1 ? 11 : 15), threads(), many(190), bundles.filter((_, n) => n % 3 === i), density >= 1));
  const things = [new Lying(terrain, pellet(), dung(tex), many(200), dungs), new Lying(terrain, cap, shell(tex), many(170), shields), new Lying(terrain, plain(half), shell(tex), many(170), valves), new Lying(terrain, grain(), quartz, many(900), grains), new Lying(terrain, flake, scrap, many(1500), litter, false), ...sheets];
  const creeping = new Lying(terrain, tangle(41, density < 1 ? 7 : 14, density < 1 ? 13 : 20), threads(true), many(420), spots(3600, () => 14 + rand() ** 2 * 26, 0.05, 0.004, 8), false); creeping.flat = true; things.push(creeping);
  for (const t of things) group.add(t.mesh); const fluff = new Fluff(terrain, density < 1 ? 11 : 22, tex); group.add(fluff.sprite);
  const company = new Shallows(new Stale(terrain), new Tinies(terrain, solids, edge - 30, density < 1 ? 0.62 : 1, density < 1 ? 0.75 : 1), bundles.map((b) => ({ x: b.x, z: b.z, r: b.size * 0.2 + 3, top: b.size }))), garden = new Garden(terrain); garden.note('oscillatoriopsis', bundles); const S = company.storm; let bad = 0, before = performance.now();
  return { group, obstacles, solids, company, garden,
    update(eye, me) { const now = performance.now(), dt = Math.min(0.05, (now - before) / 1000); before = now; const far = clamp(260 * Math.pow(Math.max(0.6, me.scale), 0.62), 220, 1000); things.forEach((t, i) => t.update(eye, i === 4 || i === things.length - 1 ? Math.min(far, 260) : i === 3 ? Math.min(far, 420) : far)); fluff.update(eye); fluff.lift.value = damp(fluff.lift.value, S.push, 1.5, dt); lean.value.set(0, 0).addScalar(0); lean.value.set(S.x * S.lean, S.z * S.lean); bad = damp(bad, company.stale.at3(eye), 4, dt); },
    weather() { const f = company.flow; return { murk: clamp(S.murk * 1.15 + bad * 0.42, 0, 0.75), dark: S.dark * 0.6 + bad * 0.25, roar: S.roar, x: f.x, z: f.z }; } };
}
