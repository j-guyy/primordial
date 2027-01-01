import * as THREE from 'three/webgpu';
import { attribute, float, fract, mix, screenCoordinate, sin, uniform, varying, vec3, vec4 } from 'three/tsl';
import type { Flock } from './kit.ts';

/** From this thinness on, a part of a model is skin and not bone or scales. Bodies stay under it, fins are above it. */
export const SKIN = 0.22;
const thin = (g: THREE.BufferGeometry) => { const a = g.attributes.aColor; return (i: number) => a.getW(i) > SKIN; };

/** Leaves only the triangles of a model that `keep` picks. */
export function only(f: Flock, keep: (corners: [number, number, number], g: THREE.BufferGeometry) => boolean): Flock {
  const g = f.mesh.geometry, was = g.index!, out: number[] = []; for (let i = 0; i < was.count; i += 3) { const c: [number, number, number] = [was.getX(i), was.getX(i + 1), was.getX(i + 2)]; if (keep(c, g)) out.push(...c); } g.setIndex(out); return f;
}
/** Bone and scales, without the fins. */
export const bony = (f: Flock): Flock => { const t = thin(f.mesh.geometry); return only(f, (c) => !c.every(t)); };
/** Everything in front of (or behind) a line across the body. */
export const part = (f: Flock, at: number, front: boolean): Flock => only(f, (c, g) => c.reduce((s, i) => s + g.attributes.position.getZ(i), 0) / 3 > at === front);
/** The lower jaw with its teeth, or everything but that: whatever moves when the mouth opens. */
export const jawbone = (f: Flock, jaw: boolean): Flock => only(f, (c, g) => c.some((i) => g.attributes.aMove.getX(i) > 0) === jaw);

/** The free edges of every sheet of skin, as points a little apart, so that a fin can be drawn as a dotted line. */
export function edges(g: THREE.BufferGeometry, step = 0.0125): THREE.Vector3[] {
  const p = g.attributes.position, idx = g.index!, t = thin(g), seen = new Map<string, [THREE.Vector3, THREE.Vector3] | null>(), out: THREE.Vector3[] = [], name = (v: THREE.Vector3) => v.toArray().map((x) => x.toFixed(4)).join();
  for (let i = 0; i < idx.count; i += 3) {
    const c = [0, 1, 2].map((k) => idx.getX(i + k)); if (!c.every(t)) continue; const v = c.map((k) => new THREE.Vector3().fromBufferAttribute(p, k));
    for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], [m, n] = [name(a), name(b)]; if (m === n) continue; const id = m < n ? `${m}|${n}` : `${n}|${m}`; seen.set(id, seen.has(id) ? null : [a, b]); }
  }
  for (const e of seen.values()) if (e) for (const q of [e[0], e[0].clone().lerp(e[1], 0.5), e[1]]) if (out.every((o) => o.distanceToSquared(q) > step * step)) out.push(q); return out;
}

/** Points spread evenly over a surface, about `step` apart: what is left of a part that is made up. */
export function* scatter(points: Iterable<THREE.Vector3>, step: number): Generator<THREE.Vector3> {
  const taken = new Map<string, THREE.Vector3[]>(), at = (v: number) => Math.floor(v / step);
  for (const p of points) {
    const [a, b, c] = [at(p.x), at(p.y), at(p.z)]; let free = true;
    for (let i = -1; i <= 1 && free; i++) for (let j = -1; j <= 1 && free; j++) for (let k = -1; k <= 1 && free; k++) if (taken.get(`${a + i},${b + j},${c + k}`)?.some((q) => q.distanceToSquared(p) < step * step)) free = false;
    if (!free) continue; const id = `${a},${b},${c}`, q = p.clone(); (taken.get(id) ?? taken.set(id, []).get(id)!).push(q); yield q;
  }
}
/** Grains that go one by one as `bare` rises, so that a part thins out instead of vanishing. */
export const stays = (bare: any): any => fract(sin((screenCoordinate as any).x.floor().mul(12.9898).add((screenCoordinate as any).y.floor().mul(78.233))).mul(43758.5453)).greaterThan(bare);
/** The glowing dots that a made-up part leaves behind, for a model of length 1. */
export function dotted(at: THREE.Vector3[], bare: any, size = 0.0036): THREE.InstancedMesh {
  const ink = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); ink.colorNode = vec4(1, 0.4, 0.05, 1); ink.opacityNode = float(bare) as any;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(size, at.length > 900 ? 5 : 8, at.length > 900 ? 4 : 6), ink, Math.max(1, at.length)), o = new THREE.Matrix4(); at.forEach((p, i) => dots.setMatrixAt(i, o.makeTranslation(p.x, p.y, p.z))); if (!at.length) dots.count = 0; dots.frustumCulled = false; return dots;
}

/** How a model is told what in it is made up: the parts its maker marked with `guess`, except where `kept` says that a fossil shows them after all. */
export interface Marked { kept?: (p: THREE.Vector3) => boolean; /** More that no fossil shows, such as flesh. */ lost?: (p: THREE.Vector3) => boolean; /** What is taken away to show what lies inside. It leaves no dots. */ cut?: (p: THREE.Vector3) => boolean; /** How far apart the dots lie. */ step?: number }
/** A model that can lose what is made up: its colours drain away, and its fins, or whatever is marked in it, thin out to a dotted line. */
export class Known {
  readonly group = new THREE.Group(); private bare = uniform(0); private dots: THREE.InstancedMesh; private flock: Flock;
  constructor(flock: Flock, marked?: Marked) {
    this.flock = flock;
    const m = flock.mesh.material as THREE.MeshPhysicalNodeMaterial, col = varying(attribute('aColor', 'vec4') as any) as any, grey = m.colorNode as any, light = grey.xyz.dot(vec3(0.3, 0.5, 0.2));
    let skin = col.w.greaterThan(SKIN); flock.exact.add(0);
    if (marked) { mark(flock.mesh.geometry, marked.kept, marked.lost, marked.cut); skin = (varying(attribute('aMade', 'float') as any) as any).greaterThan(0.5); m.emissiveNode = (m.emissiveNode as any).mul((this.bare as any).mul(0.75).oneMinus()); }
    m.colorNode = (vec4 as any)(mix(grey.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(light.mul(2.1).add(0.18)), this.bare as any), 1); (m as any).maskNode = skin.not().or(stays(this.bare));
    this.dots = dotted(marked ? [...scatter(madeUp(flock.mesh.geometry), marked.step ?? 0.016)] : edges(flock.mesh.geometry), this.bare); this.group.add(flock.mesh, this.dots);
  }
  /** Whether the dotted outline of the made-up parts shows. */ traced = true;
  /** `bare`: 0 for the whole animal as it was played, 1 for what fossils show. */
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { this.flock.room = 0; this.flock.set(0, at, size, yaw, 0, 0, 0); this.dots.position.set(at.x, at.y, at.z); this.dots.rotation.y = yaw; this.dots.scale.setScalar(size); this.dots.visible = this.traced && bare > 0.02; this.bare.value = bare; }
}
/** Hands the marks to the graphics card. They share a buffer with the grain of the skin, as graphics cards promise only eight. */
function mark(g: THREE.BufferGeometry, kept?: (p: THREE.Vector3) => boolean, lost?: (p: THREE.Vector3) => boolean, cut?: (p: THREE.Vector3) => boolean): void {
  const made = g.userData.made as number[], skin = g.attributes.aSkin, p = g.attributes.position, v = new THREE.Vector3(), all = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (made[i] && kept?.(v)) made[i] = 0; else if (lost?.(v)) made[i] = 1; all.set([skin.getX(i), skin.getY(i), cut?.(v) ? 1 : made[i]], i * 3); }
  const b = new THREE.InterleavedBuffer(all, 3); g.setAttribute('aSkin', new THREE.InterleavedBufferAttribute(b, 2, 0)); g.setAttribute('aMade', new THREE.InterleavedBufferAttribute(b, 1, 2));
}
function* madeUp(g: THREE.BufferGeometry): Generator<THREE.Vector3> { const made = g.userData.made as number[], v = new THREE.Vector3(); for (let i = 0; i < made.length; i++) if (made[i]) yield v.fromBufferAttribute(g.attributes.position, i); }
