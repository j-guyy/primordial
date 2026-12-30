import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, cos, cross, float, mix, normalGeometry, normalView, positionGeometry, positionViewDirection, sin, varying, vec3, vec4 } from 'three/tsl';

/**
 * A small kit for the animals the player only meets. Each is one mesh, one unit long, head towards +z, and
 * every part carries numbers that tell the graphics card how it moves, so a whole swarm is one draw call.
 */
export type P3 = [number, number, number];
type Over<T> = T | ((u: number, v: number) => T);
export interface Part {
  color: Over<P3>;
  /** How far light passes through it: 0 for shell, 1 for thin gills and fins. */
  thin?: Over<number>;
  /** It beats around this point and axis, by this many radians, this far behind the first part. */
  pivot?: Over<P3>; axis?: Over<P3>; swing?: Over<number>; lag?: number;
  /** Turn around the same axis when the animal does its special act (0 to 1). */
  act?: Over<number>;
  /** Share of the sideways and the up-and-down body wave. */
  side?: Over<number>; lift?: Over<number>;
}
const at = <T>(v: Over<T> | undefined, a: number, b: number, or: T): T => (v === undefined ? or : typeof v === 'function' ? (v as (u: number, v: number) => T)(a, b) : v);

export class Kit {
  private data: Record<string, number[]> = { position: [], normal: [], aColor: [], aPivot: [], aAxis: [], aMove: [] }; private index: number[] = [];
  /** `detail` scales how finely curves are cut. */
  readonly detail: number;
  constructor(detail = 1) { this.detail = detail; }
  get triangles(): number { return this.index.length / 3; }
  private cut(n: number, least: number): number { return Math.max(least, Math.round(n * this.detail)); }

  /** Any smooth surface given by a function of two numbers from 0 to 1. */
  surface(nu: number, nv: number, f: (u: number, v: number) => P3, o: Part): this {
    const d = this.data, base = d.position.length / 3, e = 1e-3, axis = new THREE.Vector3();
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) {
      const u = i / nu, v = k / nv, p = f(u, v), x = Math.min(1 - 2 * e, Math.max(2 * e, u)); // step off the ends, where round shapes close to a point
      const a = f(x + e, v), b = f(x - e, v), c = f(x, v + e), g = f(x, v - e), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [c[0] - g[0], c[1] - g[1], c[2] - g[2]];
      const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
      d.position.push(...p); d.normal.push(n[0] / l, n[1] / l, n[2] / l); d.aColor.push(...at(o.color, u, v, [1, 1, 1]), at(o.thin, u, v, 0));
      axis.set(...at<P3>(o.axis, u, v, [1, 0, 0])).normalize(); d.aPivot.push(...at<P3>(o.pivot, u, v, [0, 0, 0]), o.lag ?? 0); d.aAxis.push(axis.x, axis.y, axis.z, at(o.swing, u, v, 0)); d.aMove.push(at(o.act, u, v, 0), at(o.side, u, v, 0), at(o.lift, u, v, 0));
    }
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = base + i * (nv + 1) + k, b = a + 1, c = a + nv + 1; this.index.push(a, b, c, b, c + 1, c); }
    return this;
  }

  /** A round or flattened tube through points. `r` gives its half width, and `flat` its height over its width. */
  tube(points: P3[], r: (t: number) => number, o: Part, steps = 12, sides = 6, flat = 1): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), c = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const first = curve.getTangent(0.5), ref = Math.abs(first.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    return this.surface(this.cut(steps, 3), this.cut(sides, 4), (u, v) => {
      curve.getPoint(u, c); curve.getTangent(u, t); a.crossVectors(ref, t).normalize(); b.crossVectors(t, a);
      const q = v * Math.PI * 2, w = r(u); c.addScaledVector(a, Math.cos(q) * w).addScaledVector(b, Math.sin(q) * w * flat); return [c.x, c.y, c.z];
    }, o);
  }
  ball(c: P3, r: P3, o: Part, nu = 10, nv = 12): this {
    return this.surface(this.cut(nu, 5), this.cut(nv, 6), (u, v) => { const a = u * Math.PI, q = v * Math.PI * 2; return [c[0] + Math.sin(a) * Math.cos(q) * r[0], c[1] + Math.sin(a) * Math.sin(q) * r[1], c[2] + Math.cos(a) * r[2]]; }, o);
  }
  /** A blade or flap from a root line to a tip line, thickest nowhere: a single sheet. */
  blade(root: [P3, P3], tip: [P3, P3], o: Part, bulge = 0, nu = 4, nv = 3): this {
    const L = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return this.surface(this.cut(nu, 2), this.cut(nv, 2), (u, v) => { const p = L(L(root[0], root[1], v), L(tip[0], tip[1], v), u); p[1] += Math.sin(u * Math.PI) * bulge; return p; }, o);
  }

  geometry(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(), size: Record<string, number> = { position: 3, normal: 3, aColor: 4, aPivot: 4, aAxis: 4, aMove: 3 };
    for (const k in this.data) g.setAttribute(k, new THREE.Float32BufferAttribute(this.data[k], size[k])); g.setIndex(this.index); return g;
  }
}
export const both = (f: (side: 1 | -1) => void): void => { f(1); f(-1); };

export interface Curl { hinge: number; turn: number; back: number }
/** For a body of length 1 that is rolled up by `act`: how far its lowest point sinks, and where the middle of the ball is, above the line it stood on. */
export function coil(c: Curl, act: number): { sink: number; middle: number; radius: number } {
  const T = Math.max(0.02, c.turn * act), R = 1 / T; let low = 0;
  // The back is highest in the middle and thins out towards both ends.
  for (let i = 0; i <= 20; i++) { const z = i / 40, k = Math.cos(z * T), y = k > 0 ? 0 : c.back * (1 - (2 * z) ** 5); low = Math.min(low, c.hinge - R + (R + y - c.hinge) * k); }
  return { sink: -low, middle: c.hinge - R, radius: R + c.back - c.hinge };
}

export interface Habit {
  /** Length of the body wave in radians from head to tail. */
  wave?: number; roughness?: number; coat?: number;
  /** Seen through, like a jellyfish: the thinner a part, the clearer it is. */
  clear?: boolean;
  /** Drawn as an electron microscope shows it: grey, with bright edges. */
  scan?: boolean;
  /** Its special act rolls the whole body up, belly inwards, about a line at this height and through this many radians. Whatever beats, such as legs, is pulled in. */
  curl?: Curl;
}
export interface Placed { x: number; y: number; z: number }

/** Any number of one kind of animal, in one draw call. */
export class Flock {
  readonly mesh: THREE.Mesh; private pose: THREE.InstancedInterleavedBuffer;
  readonly count: number; /** One closer to the lens than this share of its length is not drawn. */ room = 0.62;
  constructor(count: number, kit: Kit, habit: Habit = {}) {
    this.count = count;
    // Interleaved, because graphics cards promise only eight separate vertex buffers.
    const g = kit.geometry(), buffer = this.pose = new THREE.InstancedInterleavedBuffer(new Float32Array(count * 12), 12); buffer.setUsage(THREE.DynamicDrawUsage); g.instanceCount = count;
    g.setAttribute('iPlace', new THREE.InterleavedBufferAttribute(buffer, 4, 0)); g.setAttribute('iPose', new THREE.InterleavedBufferAttribute(buffer, 4, 4)); g.setAttribute('iMood', new THREE.InterleavedBufferAttribute(buffer, 4, 8));
    const a = (n: string, t: string) => attribute(n, t as 'vec4') as any, place = a('iPlace', 'vec4'), pose = a('iPose', 'vec4'), mood = a('iMood', 'vec4'), pivot = a('aPivot', 'vec4'), axis = a('aAxis', 'vec4'), move = a('aMove', 'vec3'), paint = a('aColor', 'vec4');
    const p = positionGeometry as any, turn = axis.w.mul(sin(pose.z.sub(pivot.w))).mul(pose.w).add(move.x.mul(mood.x)), c = cos(turn), s = sin(turn), k = axis.xyz;
    const spin = (v: any) => v.mul(c).add(cross(k, v).mul(s)).add(k.mul(k.dot(v)).mul(c.oneMinus()));
    let q = pivot.xyz.add(spin(p.sub(pivot.xyz))) as any, n = spin(normalGeometry as any) as any; const wave = float(habit.wave ?? 6), angle = pose.z.sub(float(0.5).sub(p.z).mul(wave)), slope = cos(angle).mul(wave).mul(pose.w);
    if (habit.curl) {
      const act = mood.x.max(0), T = act.mul(habit.curl.turn).max(0.02), R = float(1).div(T); q = mix(q, vec3(0, habit.curl.hinge, pivot.z), axis.w.abs().greaterThan(0).select(act.mul(1.6).min(1), float(0)));
      const a = q.z.mul(T), sa = sin(a), ca = cos(a), far = R.add(q.y).sub(habit.curl.hinge); q = (vec3 as any)(q.x, float(habit.curl.hinge).sub(R).add(far.mul(ca)), far.mul(sa)); n = (vec3 as any)(n.x, n.y.mul(ca).sub(n.z.mul(sa)), n.z.mul(ca).add(n.y.mul(sa)));
    }
    const x = q.x.add(sin(angle).mul(move.y).mul(pose.w)).add(q.z.mul(q.z).mul(mood.z)), y = q.y.add(sin(angle).mul(move.z).mul(pose.w)); // mood.z bends the body into a turn
    const sy = sin(pose.x), cy = cos(pose.x), sp = sin(pose.y), cp = cos(pose.y), sr = sin(mood.w), cr = cos(mood.w);
    const forward = (vec3 as any)(sy.mul(cp), sp, cy.mul(cp)), level = (vec3 as any)(cy, 0, sy.negate()), above = cross(forward, level), right = level.mul(cr).add(above.mul(sr)), up = above.mul(cr).sub(level.mul(sr));
    const world = (vx: any, vy: any, vz: any) => right.mul(vx).add(up.mul(vy)).add(forward.mul(vz));
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: habit.roughness ?? 0.42, clearcoat: habit.coat ?? 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
    m.positionNode = place.xyz.add(world(x, y, q.z).mul(place.w));
    const bent = world(n.x, n.y, n.z.sub(slope.mul(move.y.mul(n.x).add(move.z.mul(n.y))))), facing = varying(cameraViewMatrix.mul(vec4(bent, 0)).xyz).normalize();
    m.normalNode = facing.mul(facing.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1))); // every part is lit from the side you see
    const col = varying(paint) as any, at = varying(p) as any, rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2);
    const fleck = sin(at.x.mul(61)).mul(sin(at.z.mul(47).add(at.x.mul(20)))).mul(sin(at.y.mul(71).add(at.z.mul(33)))).mul(0.16), skin = col.xyz.mul(fleck.add(1)).mul((varying(mood.y) as any).add(1));
    m.colorNode = vec4(skin, 1); m.emissiveNode = skin.mul(rim.mul(mix(float(0.16), float(0.5), col.w)).add(mix(float(0.03), float(0.16), col.w)));
    if (habit.scan) {
      // Edges and slopes give off more electrons than flat faces, so they come out bright.
      const edge = float(1).sub(facing.dot(positionViewDirection).abs()), side = facing.dot(vec3(-0.55, 0.6, 0.58)).abs(), grain = sin(at.x.mul(211)).mul(sin(at.z.mul(187))).mul(sin(at.y.mul(233))).mul(0.05), fine = col.xyz.dot(vec3(0.33)).mul(0.22);
      m.colorNode = vec4(0, 0, 0, 1); m.emissiveNode = vec3(edge.pow(1.7).mul(0.62).add(side.mul(0.26)).add(fine).add(0.05).mul(grain.add(1))); m.envMapIntensity = 0; m.clearcoat = 0; m.roughness = 1;
    }
    if (habit.clear) { m.transparent = true; m.opacityNode = mix(float(0.95), rim.mul(0.62).add(0.13), col.w); }
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = !habit.clear; if (habit.clear) this.mesh.renderOrder = 1; this.mesh.frustumCulled = false;
  }
  /** Where the camera is. An animal that brushes past the lens is left out, so that nobody looks at its insides. */
  static eye = { x: 1e6, y: 0, z: 0 };
  /** `act` drives the special movement, `bend` curves the body into a turn, `roll` leans it over. */
  set(i: number, p: Placed, length: number, yaw: number, pitch: number, phase: number, effort: number, act = 0, bend = 0, roll = 0): void {
    const e = Flock.eye; if (Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < length * this.room) length = 0;
    this.pose.array.set([p.x, p.y, p.z, length, yaw, pitch, phase, effort, act, ((i * 0.37) % 1) * 0.3 - 0.15, bend, roll], i * 12); this.pose.needsUpdate = true;
  }
}
