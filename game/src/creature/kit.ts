import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { Shares, sight } from '../core/thrift.ts';
import { attribute, cameraViewMatrix, cos, cross, float, mix, normalGeometry, positionGeometry, positionViewDirection, sin, smoothstep, texture, time, uniformArray, varying, vec3, vec4 } from 'three/tsl';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, HIDE, hollow } from '../world/wet.ts';
import { Eased } from '../core/motion.ts';
import { watch } from '../core/watch.ts';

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
  /** A second joint further out. `bend` says how much of its turn each point takes: 0 up to the joint, 1 beyond it. The outer part rises by `rise` radians while the limb swings forwards (below 0 it hangs), and by `act` for the special act. */
  knee?: { at: P3; bend: (u: number, v: number) => number; rise?: number; act?: number };
  /** It hangs loose in the water and streams about by this many radians, whatever the animal does. */
  loose?: Over<number>;
}
const at = <T>(v: Over<T> | undefined, a: number, b: number, or: T): T => (v === undefined ? or : typeof v === 'function' ? (v as (u: number, v: number) => T)(a, b) : v);

/** Tiles of the skin texture along one length of the animal. */
const GRAIN = 4.5;

export class Kit {
  private data: Record<string, number[]> = { position: [], normal: [], aColor: [], aPivot: [], aAxis: [], aMove: [], aSkin: [] }; private index: number[] = []; private knees: number[] = []; private made: number[] = []; private guessing = false;
  /** `detail` scales how finely curves are cut. */
  readonly detail: number;
  constructor(detail = 1) { this.detail = detail; }
  get triangles(): number { return this.index.length / 3; }
  /** Whether any limb has a second joint, or hangs loose. */
  get jointed(): boolean { return this.knees.some((x) => x !== 0); }
  /** Whatever is added inside `f` is borrowed or made up. It changes nothing in the sea, but the last screen lets it fade. */
  guess(f: () => void): this { const was = this.guessing; this.guessing = true; f(); this.guessing = was; return this; }
  private cut(n: number, least: number): number { return Math.max(least, Math.round(n * this.detail)); }

  /** Any smooth surface given by a function of two numbers from 0 to 1. */
  surface(nu: number, nv: number, f: (u: number, v: number) => P3, o: Part): this {
    const d = this.data, base = d.position.length / 3, e = 1e-3, axis = new THREE.Vector3();
    // How long and how wide it is, so that the grain of the skin has one size everywhere. It meets itself without a seam where a tube closes.
    const run = (g: (t: number) => P3) => { let l = 0, a = g(0); for (let i = 1; i <= 8; i++) { const b = g(i / 8); l += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a = b; } return l; };
    const long = Math.max(0.05, run((t) => f(t, 0.3))) * GRAIN, round = Math.max(1, Math.round(run((t) => f(0.5, t)) * GRAIN));
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) {
      const u = i / nu, v = k / nv, p = f(u, v), x = Math.min(1 - 2 * e, Math.max(2 * e, u)); // step off the ends, where round shapes close to a point
      const a = f(x + e, v), b = f(x - e, v), c = f(x, v + e), g = f(x, v - e), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [c[0] - g[0], c[1] - g[1], c[2] - g[2]];
      const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
      d.position.push(...p); d.normal.push(n[0] / l, n[1] / l, n[2] / l); d.aColor.push(...at(o.color, u, v, [1, 1, 1]), at(o.thin, u, v, 0));
      axis.set(...at<P3>(o.axis, u, v, [1, 0, 0])).normalize(); d.aPivot.push(...at<P3>(o.pivot, u, v, [0, 0, 0]), o.lag ?? 0); d.aAxis.push(axis.x, axis.y, axis.z, at(o.swing, u, v, 0)); d.aMove.push(at(o.act, u, v, 0), at(o.side, u, v, 0), at(o.lift, u, v, 0)); d.aSkin.push(u * long, v * round); const j = o.knee, share = j ? j.bend(u, v) : 0; this.knees.push(...(j?.at ?? [0, 0, 0]), share * (j?.rise ?? 0), share * (j?.act ?? 0), at(o.loose, u, v, 0)); this.made.push(this.guessing ? 1 : 0);
    }
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = base + i * (nv + 1) + k, b = a + 1, c = a + nv + 1; this.index.push(a, b, c, b, c + 1, c); }
    return this;
  }

  /** A skin that was cut elsewhere, such as one carved from a solid: corners with their normals, and triangles between them. `o` says how each corner looks and moves. */
  skin(points: P3[], normals: P3[], index: ArrayLike<number>, o: (i: number) => { color: P3; thin?: number; pivot?: P3; axis?: P3; act?: number; side?: number; at: [number, number] }): this {
    const d = this.data, base = d.position.length / 3; points.forEach((p, i) => { const q = o(i); d.position.push(...p); d.normal.push(...normals[i]); d.aColor.push(...q.color, q.thin ?? 0); d.aPivot.push(...(q.pivot ?? [0, 0, 0]), 0); d.aAxis.push(...(q.axis ?? [1, 0, 0]), 0); d.aMove.push(q.act ?? 0, q.side ?? 0, 0); d.aSkin.push(q.at[0] * GRAIN, q.at[1] * GRAIN); for (let k = 0; k < 6; k++) this.knees.push(0); this.made.push(this.guessing ? 1 : 0); });
    for (let i = 0; i < index.length; i++) this.index.push(base + index[i]); return this;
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
  /** A trunk along z, closed at both ends: half its width, half its height and the height of its middle, by the share of the way from `from` to `to`. `ends` is how far the ends bulge. */
  body(from: number, to: number, wide: (t: number) => number, tall: (t: number) => number, mid: (t: number) => number, o: Part, nu: number, nv: number, ends: [number, number] = [0.5, 0.5]): this {
    const CAP = this.detail < 0.6 ? 2 : 4, c = CAP / (nu + 2 * CAP), way = Math.sign(to - from), share = (u: number) => clamp((u - c) / (1 - 2 * c)), move = <T>(p: Over<T> | undefined): Over<T> | undefined => (typeof p === 'function' ? (u, v) => (p as (u: number, v: number) => T)(share(u), v) : p);
    return this.surface(nu + 2 * CAP, nv, (u, v) => {
      const t = share(u), q = v * Math.PI * 2, end = u < c ? 1 - u / c : u > 1 - c ? 1 - (1 - u) / c : 0, a = (end * Math.PI) / 2, r = Math.max(0.015, Math.cos(a)), w = wide(t), h = tall(t), out = Math.sin(a) * Math.min(w, h) * (u < 0.5 ? -ends[0] : ends[1]) * way;
      return [Math.sin(q) * w * r, mid(t) + Math.cos(q) * h * r, lerp(from, to, t) + out];
    }, { ...o, color: move(o.color)!, thin: move(o.thin), pivot: move(o.pivot), axis: move(o.axis), swing: move(o.swing), act: move(o.act), side: move(o.side), lift: move(o.lift) });
  }
  /**
   * One half of a two-sided shell, hung from a straight hinge along z: its half length, its depth, how far it bulges and how far the free edge
   * stands off the middle. `edge` shifts the deepest part forwards (above 0) or back; `lump` raises the surface, by place (-1 to 1 along the hinge, 0 to 1 down).
   */
  half(s: 1 | -1, top: number, half: number, deep: number, bulge: number, gape: number, o: Part, edge = 0, lump: (z: number, d: number) => number = () => 0, nu = 16, nv = 28): this {
    return this.surface(this.cut(nu, 8), this.cut(nv, 12), (u, v) => {
      const z = Math.sin((v - 0.5) * 3) / Math.sin(1.5), rim = Math.pow(Math.max(0.0005, 1 - Math.abs(z) ** 2.3), 0.52) * (1 + edge * z), d = 1 - (1 - u) ** 1.25, full = Math.pow(Math.max(0.0005, 1 - Math.abs(z) ** 2.6), 0.6);
      const x = bulge * full * Math.pow(Math.sin(Math.PI * Math.min(1, 1e-5 + d * 0.985) ** 0.9), 0.62) + gape * full * d + lump(z, d) * full + 0.02 * bulge * smooth(0.9, 0.97, d) * full;
      return [s * (0.003 + x), top - deep * rim * d, z * half];
    }, o);
  }
  ball(c: P3, r: P3, o: Part, nu = 10, nv = 12): this {
    return this.surface(this.cut(nu, 5), this.cut(nv, 6), (u, v) => { const a = u * Math.PI, q = v * Math.PI * 2; return [c[0] + Math.sin(a) * Math.cos(q) * r[0], c[1] + Math.sin(a) * Math.sin(q) * r[1], c[2] + Math.cos(a) * r[2]]; }, o);
  }
  /** A blade or flap from a root line to a tip line: a single sheet. The outer share given by `round` narrows to a rounded end; 0 leaves it cut straight. */
  blade(root: [P3, P3], tip: [P3, P3], o: Part, bulge = 0, nu = 4, nv = 3, round = 0.6): this {
    const L = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return this.surface(this.cut(round ? nu + 2 : nu, round ? 4 : 2), this.cut(nv, 2), (a, b) => { const u = round ? 1 - (1 - a) ** 1.5 : a, k = round ? Math.sqrt(Math.max(0.004, 1 - clamp((u - 1 + round) / round) ** 2.2)) : 1, v = 0.5 + (b - 0.5) * k, p = L(L(root[0], root[1], v), L(tip[0], tip[1], v), u); p[1] += Math.sin(u * Math.PI) * bulge; return p; }, o);
  }

  geometry(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(), size: Record<string, number> = { position: 3, normal: 3, aColor: 4, aPivot: 4, aAxis: 4, aMove: 3, aSkin: 2 };
    for (const k in this.data) g.setAttribute(k, new THREE.Float32BufferAttribute(this.data[k], size[k])); g.setIndex(this.index);
    if (this.jointed) {
      // One buffer for all of it, as graphics cards promise only eight.
      const n = this.data.aSkin.length / 2, all = new Float32Array(n * 11); for (let i = 0; i < n; i++) { all.set(this.data.aMove.slice(i * 3, i * 3 + 3), i * 11); all.set(this.data.aSkin.slice(i * 2, i * 2 + 2), i * 11 + 3); all.set(this.knees.slice(i * 6, i * 6 + 6), i * 11 + 5); }
      const b = new THREE.InterleavedBuffer(all, 11); g.setAttribute('aMove', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aSkin', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.setAttribute('aKnee', new THREE.InterleavedBufferAttribute(b, 3, 5)); g.setAttribute('aRise', new THREE.InterleavedBufferAttribute(b, 3, 8));
    }
    g.userData.made = this.made; return g;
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
  /**
   * How its limbs beat. Living shrimps and krill row in a wave that runs from the last pair to the first, push back fast and fold the limb on its way
   * forwards (pmc.ncbi.nlm.nih.gov/articles/PMC4183325): `row` does the same. `walk` keeps a foot down on its slow way back and lifts it forwards quickly.
   */
  gait?: 'row' | 'walk';
  /** How rough its skin looks: 1 for a shell, less for something soft and wet. */
  grain?: number;
  /** Length of the body wave in radians from head to tail. */
  wave?: number; roughness?: number; coat?: number;
  /** Seen through, like a jellyfish: the thinner a part, the clearer it is. */
  clear?: boolean;
  /** Drawn as an electron microscope shows it: grey, with bright edges. */
  scan?: boolean;
  /** Its special act rolls the whole body up, belly inwards, about a line at this height and through this many radians. Whatever beats, such as legs, is pulled in. */
  curl?: Curl;
  /** Its special act pulls everything that beats in towards where it is fixed, by this share of its length. */
  tuck?: number;
  /**
   * It has no front, and goes any way on many feet: `bend` is no longer a turn of the body, but the way it goes, in radians from its own +z.
   * The axis of a foot then says which way the foot points. Each foot leans and stretches so that its tip stays put while the body moves over it.
   * A number below 1 says how much of that stretching it can do: little for arms with a hard skeleton.
   */
  crawl?: boolean | number;
  /** One single animal whose body lies along this many points in the sea, from its snout to the tip of its tail, such as a long one that follows its own way. See `spine`. */
  spine?: number;
}
export interface Placed { x: number; y: number; z: number }

/** Whether the lens is inside a long body, `thick` units from its middle line: a big one may pass close by without blinking out. */
export function inside(p: Placed, length: number, yaw: number, pitch: number, thick: number): boolean {
  const e = Flock.eye, x = e.x - p.x, y = e.y - p.y, z = e.z - p.z, far = 0.45 * length + thick; if (!(x * x + y * y + z * z < far * far)) return false; // nearly all of them
  const c = Math.cos(pitch), f = Math.sin(yaw) * c, g = Math.sin(pitch), h = Math.cos(yaw) * c, on = Math.max(-0.45 * length, Math.min(0.45 * length, x * f + y * g + z * h)); return Math.hypot(x - f * on, y - g * on, z - h * on) < thick;
}
/**
 * Which way the side of a long body points at each point along it. Level wherever the body lies level, and carried on without a jump through the parts that stand
 * upright, where "level" has no meaning: worked out afresh at every point, the body flipped over there and looked broken. `sides` keeps what it was the last time.
 */
export function unbroken(spine: readonly THREE.Vector3[], sides: readonly THREE.Vector3[]): void {
  const n = spine.length, way = (i: number, o: THREE.Vector3) => o.copy(spine[Math.max(0, i - 1)]).sub(spine[Math.min(n - 1, i + 1)]).normalize(); let flat = 0, most = -1;
  for (let i = 0; i < n; i++) { const d = way(i, DIR), h = Math.hypot(d.x, d.z); if (h > most) { most = h; flat = i; } }
  const level = (d: THREE.Vector3, o: THREE.Vector3) => o.set(d.z, 0, -d.x), lay = (i: number, from: THREE.Vector3 | null) => {
    const d = way(i, DIR), h = Math.hypot(d.x, d.z); level(d, WANT); if (from) { if (WANT.dot(from) < 0 && h < 0.8) WANT.negate(); WANT.normalize().multiplyScalar(0.5 * smooth(0.25, 0.9, h)).add(from); } WANT.addScaledVector(d, -WANT.dot(d)).normalize();
    const was = sides[i]; if (was.lengthSq() > 0.5) { if (was.dot(WANT) > -0.9) WANT.multiplyScalar(0.3).add(was); WANT.addScaledVector(d, -WANT.dot(d)).normalize(); } was.copy(WANT);
  };
  lay(flat, null); for (let i = flat + 1; i < n; i++) lay(i, sides[i - 1]); for (let i = flat - 1; i >= 0; i--) lay(i, sides[i + 1]);
}
const DIR = new THREE.Vector3(), WANT = new THREE.Vector3();
/** Used again for every animal in every frame, so that a sea full of them leaves nothing to clear up. */ const held = new Float64Array(10), put = { x: 0, y: 0, z: 0 };
/** Any number of one kind of animal, in one draw call. */
export class Flock {
  readonly mesh: THREE.Mesh; private pose: THREE.InstancedInterleavedBuffer; /** Everybody as they were told to be; `pose` holds those that are drawn. */ private told: Float32Array; private shares: Shares | null = null;
  readonly count: number; /** Where the body of an animal with a `spine` lies. */ readonly spine: THREE.Vector3[] = []; /** Which way its side points at each of those points. */ readonly sides: THREE.Vector3[] = []; /** One that the lens would be inside of is not drawn. This says how thick it is: about 2.4 times the half width of its body, as a share of its length. */ room = 0.62;
  constructor(count: number, kit: Kit, habit: Habit = {}) {
    this.count = count;
    // Interleaved, because graphics cards promise only eight separate vertex buffers.
    const dress = (g: THREE.InstancedBufferGeometry, n: number) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 12), 12); b.setUsage(THREE.DynamicDrawUsage); ['iPlace', 'iPose', 'iMood'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); return b; };
    const g = kit.geometry(); this.told = new Float32Array(count * 12); this.pose = dress(g, count); g.instanceCount = count;
    const a = (n: string, t: string) => attribute(n, t as 'vec4') as any, place = a('iPlace', 'vec4'), pose = a('iPose', 'vec4'), mood = a('iMood', 'vec4'), pivot = a('aPivot', 'vec4'), axis = a('aAxis', 'vec4'), move = a('aMove', 'vec3'), paint = a('aColor', 'vec4'), skinUv = a('aSkin', 'vec2');
    const own = mood.y.add(0.15).mul(21) as any; /* a beat of its own, that stays with it wherever it stands in the list */ const walk = habit.gait === 'walk', p = positionGeometry as any, flap = habit.crawl ? float(0) : axis.z.abs(), away = p.sub(pivot.xyz).length();
    // Limbs bend: the tip follows the root. Flaps on the side beat in a wave from head to tail, and rowing limbs from tail to head.
    const trail = away.div(away.add(0.25)).mul(walk ? 0.3 : 1.25), beat = pose.z.sub(pivot.w.mul(walk ? float(1) : flap.mul(2).sub(1))).sub(trail), swift = cos(beat);
    const idle = sin(time.mul(1.15).add(own.mul(2.4)).sub(pivot.w).sub(trail.mul(2))).mul(pose.w.mul(8).min(1)).mul(0.13);
    const extra = (kit.jointed ? a('aRise', 'vec3') : vec3(0)) as any, slow = time.mul(0.8).add(own.mul(1.9)).add(pivot.w).sub(trail.mul(1.6)), drift = extra.z.mul(sin(slow).add(sin(slow.mul(2.3).add(pivot.w)).mul(0.4)));
    const way = (vec3 as any)(sin(mood.z), 0, cos(mood.z)), across = cross(way, axis.xyz) as any, reach = habit.crawl ? axis.w.mul(Number(habit.crawl)).mul(sin(beat)).mul(pose.w).mul(way.dot(axis.xyz)).oneMinus() : float(1);
    const turn = axis.w.mul(habit.crawl ? across.length() : float(1)).mul(sin(beat).mul(swift.mul(mix(float(walk ? -0.42 : 0.4), float(-0.25), flap)).add(1)).mul(pose.w).add(idle)).add(move.x.mul(mood.x)).add(drift), c = cos(turn), s = sin(turn), k = (habit.crawl ? across.div(across.length().max(1e-3)) : axis.xyz) as any;
    const fold = swift.negate().max(0).mul(smoothstep(walk ? 0.19 : 0.26, walk ? 0.24 : 0.4, axis.w.abs())).mul(pose.w.min(1)).mul(flap.oneMinus()).mul(walk ? 0.16 : 0.24).oneMinus();
    const tuck = (habit.tuck ? fold.mul(axis.w.abs().greaterThan(0).select(mood.x.max(0).mul(habit.tuck), float(0)).oneMinus()) : fold) as any, pull = (habit.crawl ? vec3(tuck.mul(reach), tuck, tuck.mul(reach)) : tuck) as any; // a foot that stretches does so along the ground
    // The outer part of a limb with a second joint turns first, about a line across the limb.
    let from = p, face = normalGeometry as any;
    if (kit.jointed) {
      const joint = a('aKnee', 'vec3'), rise = extra, out = joint.sub(pivot.xyz), line = (vec3 as any)(out.z.negate(), 0, out.x), l = line.div(line.length().max(1e-4));
      const lift = rise.x.mul(smoothstep(-0.25, 1, swift.negate())).mul(pose.w.min(1)).add(rise.y.mul(mood.x)), kc = cos(lift), ks = sin(lift), turned = (v: any) => v.mul(kc).add(cross(l, v).mul(ks)).add(l.mul(l.dot(v)).mul(kc.oneMinus()));
      from = joint.add(turned(p.sub(joint))); face = turned(face);
    }
    const spin = (v: any) => v.mul(c).add(cross(k, v).mul(s)).add(k.mul(k.dot(v)).mul(c.oneMinus()));
    let q = pivot.xyz.add(spin(from.sub(pivot.xyz)).mul(pull)) as any, n = spin(face) as any; const wave = float(habit.wave ?? 6), angle = pose.z.sub(float(0.5).sub(p.z).mul(wave)), slope = cos(angle).mul(wave).mul(pose.w);
    if (habit.curl) {
      const act = mood.x.max(0), T = act.mul(habit.curl.turn).max(0.02), R = float(1).div(T); q = mix(q, vec3(0, habit.curl.hinge, pivot.z), axis.w.abs().greaterThan(0).select(act.mul(1.6).min(1), float(0)));
      const a = q.z.mul(T), sa = sin(a), ca = cos(a), far = R.add(q.y).sub(habit.curl.hinge); q = (vec3 as any)(q.x, float(habit.curl.hinge).sub(R).add(far.mul(ca)), far.mul(sa)); n = (vec3 as any)(n.x, n.y.mul(ca).sub(n.z.mul(sa)), n.z.mul(ca).add(n.y.mul(sa)));
    }
    const x = q.x.add(sin(angle).mul(move.y).mul(pose.w)).add(habit.crawl ? float(0) : q.z.mul(q.z).mul(mood.z)), y = q.y.add(sin(angle).mul(move.z).mul(pose.w)); // mood.z bends the body into a turn
    const sy = sin(pose.x), cy = cos(pose.x), sp = sin(pose.y), cp = cos(pose.y), sr = sin(mood.w), cr = cos(mood.w);
    let forward = (vec3 as any)(sy.mul(cp), sp, cy.mul(cp)), level = (vec3 as any)(cy, 0, sy.negate()), spot = place.xyz as any;
    if (habit.spine) {
      // A smooth line through the points: where this slice of the body is, and which way it faces there.
      const N = habit.spine; for (let i = 0; i < N; i++) { this.spine.push(new THREE.Vector3(0, -999, -i)); this.sides.push(new THREE.Vector3()); } const U = uniformArray(this.spine, 'vec3') as any, run = float(0.5).sub(q.z).mul(N - 1) as any, i = run.floor().clamp(0, N - 2) as any, f = run.sub(i) as any, P = (k: number) => U.element(i.add(k).clamp(0, N - 1).toInt()) as any;
      const a0 = P(-1), a1 = P(0), a2 = P(1), a3 = P(2), m1 = a2.sub(a0).mul(0.5), m2 = a3.sub(a1).mul(0.5), d = a1.sub(a2), A = d.mul(2).add(m1).add(m2), B = d.mul(-3).sub(m1.mul(2)).sub(m2); spot = A.mul(f).add(B).mul(f).add(m1).mul(f).add(a1);
      forward = A.mul(f).mul(3).add(B.mul(2)).mul(f).add(m1).negate().normalize(); const S = uniformArray(this.sides, 'vec3') as any, side = mix(S.element(i.toInt()), S.element(i.add(1).toInt()), f) as any; level = side.sub(forward.mul(side.dot(forward))).normalize();
    }
    const above = cross(forward, level), right = level.mul(cr).add(above.mul(sr)), up = above.mul(cr).sub(level.mul(sr));
    const world = (vx: any, vy: any, vz: any) => right.mul(vx).add(up.mul(vy)).add(forward.mul(vz));
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: habit.roughness ?? 0.42, side: THREE.DoubleSide });
    m.positionNode = spot.add(world(x, y, habit.spine ? 0 : q.z).mul(place.w));
    const bent = world(n.x, n.y, n.z.sub(slope.mul(move.y.mul(n.x).add(move.z.mul(n.y))))), facing = varying(cameraViewMatrix.mul(vec4(bent, 0)).xyz).add(1e-5).normalize();
    const col = varying(paint) as any, at = varying(p) as any, dark = smoothstep(0.075, 0.035, col.xyz.dot(vec3(0.33))); // nearly black parts are eyes and horn, and shine
    // Fine wrinkles and pits, as on the skin of the animals that are played, and soft blotches of no regular pattern.
    const pits = texture(cuticleTexture(512), varying(skinUv) as any), rough = (habit.grain ?? 0.8) * (habit.scan ? 0 : 1), dent = pits.xy.sub(0.5).mul(rough * 0.62).mul(col.w.mul(0.6).oneMinus()).mul(dark.oneMinus());
    const lit = facing.mul(facing.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1))); // every part is lit from the side you see
    m.normalNode = lit.add(cameraViewMatrix.mul(vec4(dent.x, 0, dent.y, 0)).xyz).normalize();
    const warp = at.add(sin(at.yzx.mul(17).add(1.3)).mul(0.045)), blotch = sin(warp.x.mul(23).add(warp.y.mul(11))).mul(sin(warp.z.mul(19).add(0.7))).add(sin(warp.z.mul(43).add(warp.x.mul(31))).mul(sin(warp.y.mul(37))).mul(0.5)).mul(0.13);
    const rim = float(1).sub(lit.dot(positionViewDirection).abs()).pow(2), root = varying(mix(float(1), smoothstep(-0.03, 0.09, away), axis.w.abs().greaterThan(0.15).select(float(0.45), float(0)))) as any; // limbs are darker where they leave the body
    const skin = col.xyz.pow(1.3).mul(blotch.add(1)).mul(mix(float(1), pits.a.mul(1.1).add(0.42).mul(hollow(pits.b, 0.6)), rough * 0.8)).mul((varying(mood.y) as any).add(1)).mul(root);
    m.roughnessNode = mix(float((habit.roughness ?? 0.42) + 0.14).sub(pits.a.mul(0.22 * rough)), float(0.1), dark); m.iorNode = mix(float(HIDE + (habit.coat ?? 0.6) * 0.06), float(EYE), dark);
    // Light from above shines through thin parts seen from below.
    const through = smoothstep(0.15, -0.75, cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz.dot(positionViewDirection)).mul(col.w).mul(0.42);
    m.colorNode = vec4(skin, 1); m.emissiveNode = skin.mul(rim.mul(mix(float(0.12), float(0.5), col.w)).add(mix(float(0.02), float(0.15), col.w)).add(through));
    if (habit.scan) {
      // Edges and slopes give off more electrons than flat faces, so they come out bright.
      const edge = float(1).sub(facing.dot(positionViewDirection).abs()), side = facing.dot(vec3(-0.55, 0.6, 0.58)).abs(), grain = sin(at.x.mul(211)).mul(sin(at.z.mul(187))).mul(sin(at.y.mul(233))).mul(0.05), fine = col.xyz.dot(vec3(0.33)).mul(0.22);
      m.colorNode = vec4(0, 0, 0, 1); m.emissiveNode = vec3(edge.pow(1.7).mul(0.62).add(side.mul(0.26)).add(fine).add(0.05).mul(grain.add(1))); m.envMapIntensity = 0; m.iorNode = null; m.roughness = 1;
    }
    if (habit.clear) { m.transparent = true; m.userData.skin = true; m.opacityNode = mix(float(0.95), rim.mul(0.62).add(0.13), col.w); }
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = !habit.clear; if (habit.clear) this.mesh.renderOrder = 1; this.mesh.frustumCulled = false;
    const shares = () => (this.shares ??= new Shares(this.mesh, this.pose, 12, dress));
    sight.add({ mesh: this.mesh, prepare: (k) => shares().prepare(k), thin: () => { const s = shares(), t = this.told, far = s.far * 1.3; s.begin(); for (let i = 0; i < count; i++) { const o = i * 12, k = sight.judge(t[o], t[o + 1], t[o + 2], t[o + 3], far, false, s.far); if (k >= 0) s.put(this.exact.has(i) ? 0 : k, t, o); } s.end(); } });
  }
  /** Where the camera is. An animal that brushes past the lens is left out, so that nobody looks at its insides. */
  static eye = { x: 1e6, y: 0, z: 0 };
  /** The time in the sea. It stands at -1 where nothing swims by itself, as on the turntable. */ static clock = -1;
  /** Those drawn exactly as they are told, as the animal that is played has to be: its player steers it. */ readonly exact = new Set<number>(); private eased: Eased[] = [];
  /** It is put down somewhere else, however near that is, and does not glide there. */ moved(i: number): void { this.eased[i]?.forget(); }
  /** `act` drives the special movement, `bend` curves the body into a turn, `roll` leans it over. */
  set(i: number, p: Placed, length: number, yaw: number, pitch: number, phase: number, effort: number, act = 0, bend = 0, roll = 0): void {
    if (this.spine.length) unbroken(this.spine, this.sides);
    if (!this.exact.has(i) && Flock.clock >= 0) {
      const one = (this.eased[i] ??= new Eased()); if (!(length > 0)) one.forget(); else { const w = held; w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = yaw; w[4] = pitch; w[5] = phase; w[6] = effort; w[7] = act; w[8] = bend; w[9] = roll; const q = one.follow(w, length, Flock.clock); put.x = q[0]; put.y = q[1]; put.z = q[2]; p = put; yaw = q[3]; pitch = q[4]; phase = q[5]; effort = q[6]; act = q[7]; bend = q[8]; roll = q[9]; }
    }
    if (watch.see) watch.see(this, i, { x: p.x, y: p.y, z: p.z, length, yaw, pitch, phase, effort, act, bend, roll });
    if (inside(p, length, yaw, pitch, length * this.room * 0.42)) length = 0;
    const t = this.told, o = i * 12; t[o] = p.x; t[o + 1] = p.y; t[o + 2] = p.z; t[o + 3] = length; t[o + 4] = yaw; t[o + 5] = pitch; t[o + 6] = phase; t[o + 7] = effort; t[o + 8] = act; t[o + 9] = ((i * 0.37) % 1) * 0.3 - 0.15; t[o + 10] = bend; t[o + 11] = roll; const all = this.pose.array; for (let k = 0; k < 12; k++) all[o + k] = t[o + k]; this.pose.needsUpdate = true;
  }
}
