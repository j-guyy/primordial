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

/** A model that can lose what is made up: its colours drain away, and its fins thin out to a dotted line. */
export class Known {
  readonly group = new THREE.Group(); private bare = uniform(0); private dots: THREE.InstancedMesh; private ink: THREE.MeshBasicNodeMaterial;
  constructor(private flock: Flock) {
    const m = flock.mesh.material as THREE.MeshPhysicalNodeMaterial, col = varying(attribute('aColor', 'vec4') as any) as any, skin = col.w.greaterThan(SKIN), grey = m.colorNode as any, light = grey.xyz.dot(vec3(0.3, 0.5, 0.2));
    m.colorNode = (vec4 as any)(mix(grey.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(light.mul(2.1).add(0.18)), this.bare as any), 1);
    const speck = fract(sin((screenCoordinate as any).x.floor().mul(12.9898).add((screenCoordinate as any).y.floor().mul(78.233))).mul(43758.5453)); (m as any).maskNode = skin.not().or(speck.greaterThan(this.bare as any));
    const at = edges(flock.mesh.geometry); this.ink = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); this.ink.colorNode = vec4(1, 0.62, 0.2, 1); this.ink.opacityNode = float(this.bare as any) as any;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0034, 8, 6), this.ink, at.length); const o = new THREE.Matrix4(); at.forEach((p, i) => this.dots.setMatrixAt(i, o.makeTranslation(p.x, p.y, p.z))); this.dots.frustumCulled = false; this.group.add(flock.mesh, this.dots);
  }
  /** `bare`: 0 for the whole animal as it was played, 1 for what fossils show. */
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { this.flock.room = 0; this.flock.set(0, at, size, yaw, 0, 0, 0); this.dots.position.set(at.x, at.y, at.z); this.dots.rotation.y = yaw; this.dots.scale.setScalar(size); this.dots.visible = bare > 0.02; this.bare.value = bare; }
}
