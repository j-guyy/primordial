import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, int, ivec2, mix, positionGeometry, normalGeometry, positionViewDirection, sin, smoothstep, texture, textureLoad, varying, vec3, vec4 } from 'three/tsl';
import { clamp, lerp } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, HIDE, hollow } from '../world/wet.ts';
import { Shares, sight } from '../core/thrift.ts';
import { watch } from '../core/watch.ts';
import { Flock, Kit, type P3, type Part } from './kit.ts';

/**
 * Animals with real joints, any number of one kind in one draw call. Where the `Flock` of kit.ts turns each limb about one point, these have a
 * skeleton: every plate of the body and every piece of a leg is a bone with a place of its own, worked out here and handed to the graphics card in a
 * small texture. So a leg can bend at each joint and keep its foot on the mud, and a paddle can turn its blade between one stroke and the next.
 *
 * A kind is built twice, grown up and young, from the same pieces. The card blends the two, so an animal changes shape as it grows.
 * One unit is the length of the animal, its head is towards +z, and each piece is drawn in the frame of its own bone.
 */
export class Bones {
  readonly parent: number[] = []; /** Where each joint sits in the frame of the bone it hangs from. */ readonly at: P3[] = [];
  add(parent: number, at: P3): number { this.parent.push(parent); this.at.push(at); return this.at.length - 1; }
}
/** A kit whose pieces belong to the bone that was last named. */
export class BoneKit extends Kit {
  bone = 0;
  override surface(nu: number, nv: number, f: (u: number, v: number) => P3, o: Part): this { return super.surface(nu, nv, f, { color: o.color, thin: o.thin, lag: this.bone }); }
  /** Evenly finer or coarser, but never so coarse that a shape is lost. */
  fine(n: number, least = 5): number { return Math.max(least, Math.round(n * Math.max(0.35, this.detail))); }
}
/** Draws an animal: `youth` is 1 for the youngest and 0 for a grown one. It has to make the same pieces, in the same order, for both. */
export type Build = (k: BoneKit, b: Bones, youth: number) => void;

export interface Look {
  roughness?: number; /** How rough the skin is: 1 for a shell. */ grain?: number;
  /** An empty skin: thin, brown and see-through. */ husk?: boolean;
  /** Glassy, like a jellyfish: the thinner a part, the clearer it is. */ clear?: boolean;
}

/** The shape of one kind, ready to be drawn or measured. */
export class Shape {
  readonly geometry: THREE.InstancedBufferGeometry; readonly parent: number[]; readonly grown: P3[]; readonly young: P3[];
  constructor(build: Build, detail: number) {
    const make = (youth: number) => { const k = new BoneKit(detail), b = new Bones(); build(k, b, youth); return { g: k.geometry(), b }; }, a = make(0), y = make(1), n = a.g.attributes.position.count;
    if (y.g.attributes.position.count !== n || y.b.at.length !== a.b.at.length) throw new Error('young and grown have to be made of the same pieces');
    this.parent = a.b.parent; this.grown = a.b.at; this.young = y.b.at;
    const change = new Float32Array(n * 3), p = a.g.attributes.position.array, q = y.g.attributes.position.array, bone = new Float32Array(n), pivot = a.g.attributes.aPivot as THREE.BufferAttribute;
    for (let i = 0; i < n * 3; i++) change[i] = q[i] - p[i]; for (let i = 0; i < n; i++) bone[i] = pivot.getW(i);
    const g = this.geometry = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aColor', 'aSkin']) g.setAttribute(k, a.g.attributes[k]); g.setAttribute('aBone', new THREE.BufferAttribute(bone, 1)); g.setAttribute('aYoung', new THREE.BufferAttribute(change, 3)); g.setIndex(a.g.index);
  }
  get bones(): number { return this.parent.length; }
  /** How far any of it can ever be from the first joint, with every limb stretched out. */
  get reach(): number {
    const g = this.geometry.attributes, p = g.position.array, q = g.aYoung.array, bone = g.aBone.array, size = new Float32Array(this.bones), chain: number[] = []; let most = 0;
    for (let i = 0; i < bone.length; i++) { const o = i * 3; size[bone[i]] = Math.max(size[bone[i]], Math.hypot(p[o], p[o + 1], p[o + 2]), Math.hypot(p[o] + q[o], p[o + 1] + q[o + 1], p[o + 2] + q[o + 2])); }
    this.parent.forEach((up, b) => { chain[b] = up < 0 ? 0 : chain[up] + Math.max(Math.hypot(...this.grown[b]), Math.hypot(...this.young[b])); most = Math.max(most, chain[b] + size[b]); }); return most;
  }
}

/** How one animal holds itself: three turns for each bone (nod down, turn to the side, roll), and the place of each bone that follows from them. */
export class Pose {
  readonly shape: Shape; readonly turn: Float32Array; readonly size: Float32Array; readonly world: Float32Array; youth = 0;
  constructor(shape: Shape) { this.shape = shape; const n = shape.bones; this.turn = new Float32Array(n * 3); this.size = new Float32Array(n).fill(1); this.world = new Float32Array(n * 12); }
  set(bone: number, nod: number, side = 0, roll = 0): void { const t = this.turn, i = bone * 3; t[i] = nod; t[i + 1] = side; t[i + 2] = roll; }
  offset(bone: number, axis: 0 | 1 | 2): number { return lerp(this.shape.grown[bone][axis], this.shape.young[bone][axis], this.youth); }
  /** Puts the first bone somewhere in the sea. */
  root(x: number, y: number, z: number, length: number): void { this.place = [x, y, z]; this.size[0] = length; }
  private place: P3 = [0, 0, 0];
  /** Works out where a bone is from the one it hangs from. Those nearer the root have to be done first. */
  solve(from = 0, to = this.shape.bones - 1): void {
    const { turn: T, world: W, size: S } = this, P = this.shape.parent;
    for (let b = from; b <= to; b++) {
      const i = b * 3, cx = Math.cos(T[i]), sx = Math.sin(T[i]), cy = Math.cos(T[i + 1]), sy = Math.sin(T[i + 1]), cz = Math.cos(T[i + 2]), sz = Math.sin(T[i + 2]), s = S[b], o = b * 12, up = P[b];
      // The turn, written out row by row: this runs for every bone of every animal, so it makes nothing new.
      const a = (cy * cz + sy * sx * sz) * s, d = (sy * sx * cz - cy * sz) * s, g = sy * cx * s, e = cx * sz * s, f = cx * cz * s, h = -sx * s, j = (cy * sx * sz - sy * cz) * s, k = (sy * sz + cy * sx * cz) * s, l = cy * cx * s;
      if (up < 0) { W[o] = a; W[o + 1] = d; W[o + 2] = g; W[o + 3] = this.place[0]; W[o + 4] = e; W[o + 5] = f; W[o + 6] = h; W[o + 7] = this.place[1]; W[o + 8] = j; W[o + 9] = k; W[o + 10] = l; W[o + 11] = this.place[2]; continue; }
      const p = up * 12, x = this.offset(b, 0), y = this.offset(b, 1), z = this.offset(b, 2);
      for (let r = 0; r < 3; r++) { const m = p + r * 4, A = W[m], B = W[m + 1], C = W[m + 2], w = o + r * 4; W[w] = A * a + B * e + C * j; W[w + 1] = A * d + B * f + C * k; W[w + 2] = A * g + B * h + C * l; W[w + 3] = A * x + B * y + C * z + W[m + 3]; }
    }
  }
  /** From the frame of a bone to the sea, and back. */
  out(bone: number, p: P3): P3 { const W = this.world, o = bone * 12; const [x, y, z] = p; return [W[o] * x + W[o + 1] * y + W[o + 2] * z + W[o + 3], W[o + 4] * x + W[o + 5] * y + W[o + 6] * z + W[o + 7], W[o + 8] * x + W[o + 9] * y + W[o + 10] * z + W[o + 11]]; }
  into(bone: number, p: P3): P3 { const W = this.world, o = bone * 12, x = p[0] - W[o + 3], y = p[1] - W[o + 7], z = p[2] - W[o + 11], s = W[o] ** 2 + W[o + 4] ** 2 + W[o + 8] ** 2 || 1; return [(W[o] * x + W[o + 4] * y + W[o + 8] * z) / s, (W[o + 1] * x + W[o + 5] * y + W[o + 9] * z) / s, (W[o + 2] * x + W[o + 6] * y + W[o + 10] * z) / s]; }
}

/**
 * A row of joints that all bend the same way, as in a walking leg. For each distance between its two ends there is one bend that fits. It is looked
 * up in a table made once, so that a crowd of legs costs next to nothing.
 */
export class Reach {
  readonly length: number; private far: number[] = []; private dip: number[] = []; private bend: number[] = []; readonly share: number[];
  constructor(lengths: number[], share: number[], most = 1.05) {
    this.share = share; this.length = lengths.reduce((a, b) => a + b);
    for (let i = 0; i <= 80; i++) { const b = (i / 80) * most; let a = 0, x = 0, y = 0; lengths.forEach((l, j) => { a += b * share[j]; x += Math.cos(a) * l; y += Math.sin(a) * l; }); const d = Math.hypot(x, y); if (i && d >= this.far[i - 1]) break; this.far.push(d); this.dip.push(Math.atan2(y, x)); this.bend.push(b); }
  }
  /** The turn of the first joint and the bend of the rest, for an end `out` away and `down` below. */
  solve(out: number, down: number): { first: number; bend: number } {
    const F = this.far, n = F.length - 1, d = clamp(Math.hypot(out, down), F[n] + 1e-6, F[0] * 0.998); let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m] >= d) lo = m; else hi = m; }
    const t = (F[lo] - d) / (F[lo] - F[hi] || 1), bend = lerp(this.bend[lo], this.bend[hi], t); return { first: Math.atan2(down, out) - lerp(this.dip[lo], this.dip[hi], t), bend };
  }
}

/** Any number of one kind, drawn together. */
export class Troupe {
  readonly mesh: THREE.Mesh; readonly shape: Shape; readonly count: number; private data: Float32Array; private wide: number; private map: THREE.DataTexture;
  /** One closer to the lens than this share of its length is not drawn. */ room = 0.4;
  constructor(shape: Shape, count: number, look: Look = {}) {
    this.shape = shape; this.count = count; const n = shape.bones, W = this.wide = n * 3 + 1; this.data = new Float32Array(W * count * 4);
    const map = this.map = new THREE.DataTexture(this.data, W, count, THREE.RGBAFormat, THREE.FloatType); map.minFilter = map.magFilter = THREE.NearestFilter; map.generateMipmaps = false; map.needsUpdate = true;
    const g = shape.geometry.clone() as THREE.InstancedBufferGeometry; g.instanceCount = count; const dress = (to: THREE.InstancedBufferGeometry, n: number) => { const b = new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1); b.setUsage(THREE.DynamicDrawUsage); to.setAttribute('iRow', b); return b; }, rows = dress(g, count);
    const a0 = (name: string, t: string) => attribute(name, t as 'vec4') as any, a = a0, row = int(a0('iRow', 'float').add(0.5)), at = (x: any) => textureLoad(map, (ivec2 as any)(x, row)) as any;
    const bone = int(a('aBone', 'float').add(0.5)).mul(3), R0 = at(bone), R1 = at(bone.add(1)), R2 = at(bone.add(2)), state = varying(at(int(n * 3))) as any, now = at(int(n * 3));
    const p = (positionGeometry as any).add(a('aYoung', 'vec3').mul(now.y)), q = (vec4 as any)(p, 1), N = normalGeometry as any;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: look.roughness ?? 0.45, side: THREE.DoubleSide }); m.positionNode = (vec3 as any)(R0.dot(q), R1.dot(q), R2.dot(q));
    const facing = (varying((cameraViewMatrix as any).mul((vec4 as any)(R0.xyz.dot(N), R1.xyz.dot(N), R2.xyz.dot(N), 0)).xyz) as any).normalize(), lit = facing.mul(facing.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1)));
    const paint = varying(a('aColor', 'vec4')) as any, here = (varying(p) as any), dark = smoothstep(0.075, 0.035, paint.xyz.dot(vec3(0.33))), soft = state.x, seed = state.z;
    const pits = texture(cuticleTexture(512), varying(a('aSkin', 'vec2')) as any), rough = look.grain ?? 0.8, dent = pits.xy.sub(0.5).mul(rough * 0.62).mul(paint.w.mul(0.6).oneMinus()).mul(dark.oneMinus());
    m.normalNode = lit.add(cameraViewMatrix.mul(vec4(dent.x, 0, dent.y, 0)).xyz).normalize();
    const w = here.mul(14).add(seed.mul(40)), blotch = sin(w.x.mul(1.9).add(sin(w.z.mul(1.3)))).mul(sin(w.z.mul(1.7).add(w.y))).mul(0.13);
    const rim = float(1).sub(lit.dot(positionViewDirection).abs()).pow(2) as any, hard = paint.xyz.pow(1.3).mul(blotch.add(1)).mul(mix(float(1), pits.a.mul(1.1).add(0.42).mul(hollow(pits.b, 0.6)), rough * 0.8)).mul(seed.sub(0.5).mul(0.3).add(1));
    // Just after a moult it is pale and a little see-through, with only a hint of its colours, until the new shell hardens.
    const pale = (vec3 as any)(0.5, 0.41, 0.29).mul(pits.a.mul(0.5).add(0.6)).mul(paint.xyz.dot(vec3(0.33)).mul(1.5).add(0.5).min(1.15)), skin = mix(hard, pale, soft.mul(dark.oneMinus()).mul(0.8));
    const thin = paint.w.max(soft.mul(0.4)), through = smoothstep(0.15, -0.75, cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.dot(positionViewDirection)).mul(thin).mul(0.42);
    m.roughnessNode = mix(float((look.roughness ?? 0.45) + 0.14).sub(pits.a.mul(0.22 * rough)), float(0.1), dark); m.iorNode = mix(float(HIDE + 0.03), float(EYE), dark);
    m.colorNode = (vec4 as any)(skin, 1); m.emissiveNode = (skin as any).mul(rim.mul(mix(float(0.12), float(0.5), thin)).add(mix(float(0.02), float(0.15), thin)).add(through));
    if (look.husk) {
      // Two thin walls and nothing between them. It is clearest where you look straight through, and darkest at the edges and folds.
      const old = (vec3 as any)(0.42, 0.25, 0.1).mul(paint.xyz.dot(vec3(0.33)).mul(0.9).add(0.62)).mul(pits.a.mul(0.7).add(0.5)); m.colorNode = vec4(old, 1); m.emissiveNode = old.mul(rim.mul(0.35).add(0.07).add(through.mul(0.6))); m.roughnessNode = float(0.5);
      m.transparent = true; m.opacityNode = rim.mul(0.62).add(pits.a.mul(0.22)).add(0.14).min(0.92); m.depthWrite = true;
    }
    if (look.clear) { m.transparent = true; m.opacityNode = mix(float(0.95), rim.mul(0.62).add(0.16), paint.w); }
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = !look.clear; this.mesh.receiveShadow = !look.clear; this.mesh.frustumCulled = false; if (look.husk || look.clear) this.mesh.renderOrder = 1;
    let shares: Shares | null = null; const D = this.data, step = W * 4, one = [0]; let reach = 0;
    const all = () => (shares ??= new Shares(this.mesh, rows, 1, dress));
    sight.add({ mesh: this.mesh, prepare: (k) => all().prepare(k), thin: () => { const s = all(); reach ||= shape.reach; s.begin(); for (let i = 0; i < count; i++) { const o = i * step, k = sight.judge(D[o + 3], D[o + 7], D[o + 11], Math.hypot(D[o], D[o + 4], D[o + 8]), reach, false, s.far); one[0] = i; if (k >= 0) s.put(k, one, 0); } s.end(); } });
  }
  /** Shows one animal as it is held now. `soft` is 1 just after a moult. */
  show(i: number, pose: Pose, soft = 0): void {
    watch.see?.(this, i, { x: pose.world[3], y: pose.world[7], z: pose.world[11], length: pose.size[0], yaw: pose.turn[1], pitch: -pose.turn[0], phase: NaN, effort: 0, act: 0, bend: 0, roll: pose.turn[2] });
    const o = i * this.wide * 4, e = Flock.eye, w = pose.world, near = Math.hypot(w[3] - e.x, w[7] - e.y, w[11] - e.z) < pose.size[0] * this.room, end = o + (this.wide - 1) * 4;
    if (near) this.data.fill(0, o, end); else this.data.set(w, o); this.data[end] = soft; this.data[end + 1] = pose.youth; this.data[end + 2] = (i * 0.37 + 0.13) % 1; this.map.needsUpdate = true;
  }
  hide(i: number): void { watch.see?.(this, i, { x: 0, y: 0, z: 0, length: 0, yaw: 0, pitch: 0, phase: NaN, effort: 0, act: 0, bend: 0, roll: 0 }); const o = i * this.wide * 4; this.data.fill(0, o, o + this.wide * 4); this.map.needsUpdate = true; }
}
