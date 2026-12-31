import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, varying, vec3, vec4, vertexColor } from 'three/tsl';
import { noise2 } from '../core/noise.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import { Radiodont } from './anomalocaris.ts';
import { deltaFlock } from './delta.ts';
import { fezouataFlock } from './fezouata.ts';
import { isotelus } from './isotelus.ts';
import { dotted, Known, scatter, stays } from './known.ts';
import { SeaScorpion } from './megalograptus.ts';
import { olenoides } from './olenoides.ts';
import { tinyFlock } from './orsten.ts';
import { Pikaias } from './pikaia.ts';
import { treptocerasFlock } from './treptoceras.ts';
import { Walker } from './walker.ts';

/** Whatever turns on the last screen. `bare`: 0 for the whole animal as it was played, 1 for what fossils show. */
export interface Turning { group: THREE.Group; set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void }

/** Lets the colours of a material drain away. */
function drain(m: THREE.MeshPhysicalNodeMaterial, bare: any): void {
  let own: any = m.colorNode ? (m.colorNode as any).xyz : vec3(...m.color.toArray()); if (m.vertexColors) { own = own.mul(vertexColor().rgb); m.vertexColors = false; }
  m.colorNode = (vec4 as any)(mix(own, (vec3 as any)(0.62, 0.56, 0.45).mul(own.dot(vec3(0.3, 0.5, 0.2)).pow(0.7).mul(1.5).add(0.12)), bare), 1); if (m.emissiveNode) m.emissiveNode = (m.emissiveNode as any).mul(bare.mul(0.8).oneMinus());
}

/** What in a posed model is made up: whole meshes, or single points of them, in a body of length 1 with its head towards +z. */
type Rule = (o: THREE.Mesh) => boolean | ((p: THREE.Vector3) => boolean);
/** A model made of many meshes, held in one pose. */
class KnownBody implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private dots: THREE.InstancedMesh;
  /** `body` has been posed at length 1 around the middle of the scene. */
  constructor(body: THREE.Group, rule: Rule = () => false, step = 0.016) {
    const seen = new Map<THREE.Material, THREE.Material>(), whole = new Map<THREE.Material, THREE.Material>(), parts = new Map<THREE.Material, THREE.Material>(), at: THREE.Vector3[] = [], bare = this.bare as any; body.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = []; body.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) meshes.push(o as THREE.Mesh); });
    for (const o of meshes) {
      const made = rule(o), was = o.material as THREE.MeshPhysicalNodeMaterial, list = made === true ? whole : made ? parts : seen;
      if (!list.has(was)) { const m = was.clone() as THREE.MeshPhysicalNodeMaterial; drain(m, bare); const goes = made === true ? stays(bare) : made ? (varying(attribute('aMade', 'float') as any) as any).lessThan(0.5).or(stays(bare)) : null; if (goes) (m as any).maskNode = m.maskNode ? (m.maskNode as any).and(goes) : goes; list.set(was, m); }
      o.material = list.get(was)!; if (!made) continue;
      const p = o.geometry.attributes.position, v = new THREE.Vector3(), one = new THREE.Matrix4();
      if ((o as THREE.InstancedMesh).isInstancedMesh) { const many = o as THREE.InstancedMesh; for (let i = 0; i < many.count; i++) { many.getMatrixAt(i, one); one.premultiply(o.matrixWorld); for (let k = 0; k < p.count; k++) at.push(v.fromBufferAttribute(p, k).applyMatrix4(one).clone()); } continue; }
      const flags = new Float32Array(p.count).fill(1); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); if (made !== true && !made(v)) flags[k] = 0; else at.push(v.clone()); }
      if (made !== true) { o.geometry = o.geometry.clone(); /* the game shares the first one */ o.geometry.setAttribute('aMade', new THREE.BufferAttribute(flags, 1)); }
    }
    this.dots = dotted([...scatter(at, step)], bare); this.group.add(body, this.dots);
  }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { this.inner(at, size, yaw); this.dots.visible = bare > 0.02 && this.dots.count > 0; this.bare.value = bare; }
  private inner(at: { x: number; y: number; z: number }, size: number, yaw: number): void { for (const o of this.group.children) { o.position.set(at.x, at.y, at.z); o.rotation.y = yaw; o.scale.setScalar(Math.max(1e-4, size)); } }
}
const FLAT = { height: () => 0, dig: () => {} }, STILL = { x: 0, z: 0, run: false, swim: false, dig: false };
/** A walking animal, standing, at length 1 and with the middle of its body at the middle of the scene. */
function standing(w: Walker): THREE.Group { const A = w.anatomy, body = new THREE.Group(); w.size = 1 / (A.half * 2); w.place(0, 0, 0); for (let i = 0; i < 90; i++) { w.update(1 / 60, STILL, () => {}); if (w instanceof SeaScorpion) { w.reach = 0.35; w.pose2(1 / 60); } } w.group.position.y = -A.ride * w.size; body.add(w.group); return body; }
/** Pikaia: everything in it is known, so only its colours go. */
class KnownPikaia implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private one = new Pikaias(1); private time = 0;
  constructor() { this.one.exact.add(0); drain(this.one.mesh.material as THREE.MeshPhysicalNodeMaterial, this.bare); this.group.add(this.one.mesh); }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { this.time += 1 / 60; this.one.set(0, at, size, yaw, 0, this.time * 1.6, 0.25); this.bare.value = bare; }
}
/** The few pieces of a sea scorpion's back that are known, with broken edges: around each middle, how far it reaches to the side and along. */
const scrap = (p: THREE.Vector3, x: number, z: number, wide: number, long: number): boolean => Math.hypot((p.x - x) / wide, (p.z - z) / long) < 0.75 + 0.5 * noise2(p.x * 38 + 7, p.z * 38 + 7, 5);

/** The animal on the "What was real?" screen, or nothing where there is none. */
export function turning(id: string, high: boolean, texture = 512, stage = 5): Turning {
  const fine = high ? 2.2 : 1.4;
  switch (id) {
    case 'olenoides': return new KnownBody(standing(new Walker(olenoides, FLAT, () => {}, texture)));
    case 'pikaia': return new KnownPikaia();
    case 'anomalocaris': { const r = new Radiodont(texture), body = new THREE.Group(); r.reach = 0.6; for (let i = 0; i < 60; i++) r.pose(1 / 30, { position: new THREE.Vector3(), yaw: 0, pitch: 0, turn: 0, size: 1 / ANOMALOCARIS.length.value, phase: 1.5, effort: 0.35 }); body.add(r.group); return new KnownBody(body); }
    // Its feelers have never been found, and nobody is sure about its gills.
    case 'isotelus': { const w = new Walker(isotelus, FLAT, () => {}, texture), body = standing(w), loose = new Set<THREE.Object3D>(w.uncertain); return new KnownBody(body, (o) => loose.has(o)); }
    // Of this species there is a tail blade, and bits of the back and the limbs. All else follows a relative.
    case 'megalograptus': return new KnownBody(standing(new SeaScorpion(FLAT, () => {}, texture)), () => (p) => !(p.x > 0.034 && p.z < -0.3 || p.y > 0 && (scrap(p, 0.05, 0.2, 0.075, 0.03) || scrap(p, -0.07, 0.06, 0.06, 0.035) || scrap(p, 0.01, -0.12, 0.05, 0.024)) && Math.abs(p.x) < 0.16 || p.x < -0.05 && p.z > 0.55 && p.z < 0.68 || p.x > 0.17 && p.z > 0.27 && p.z < 0.4), 0.019);
    case 'treptoceras': return new Known(treptocerasFlock(1, fine), {});
    case 'henningsmoenicaris': case 'agnostus': return new Known(tinyFlock(id, 1, fine), {});
    case 'rehbachiella': return new Known(tinyFlock(`rehbachiella${stage}`, 1, fine), {});
    case 'aegirocassis': case 'ampyx': return new Known(fezouataFlock(id, 1, fine), {});
    case 'carcinosoma': return new Known(fezouataFlock(id, 1, fine), { kept: (p) => p.y > 0.012 && Math.abs(p.x) < 0.2 && (scrap(p, 0.07, 0.2, 0.075, 0.03) || scrap(p, -0.075, 0.13, 0.07, 0.032) || scrap(p, 0.035, 0.04, 0.06, 0.03) || scrap(p, -0.01, -0.05, 0.04, 0.026)) });
    default: return new Known(deltaFlock(id, 1, fine), {});
  }
}
