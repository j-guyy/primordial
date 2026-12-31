import { Eased } from '../core/motion.ts';
import { Flock } from './kit.ts';
import { watch } from '../core/watch.ts';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, cameraViewMatrix, cos, cross, float, fwidth, instancedBufferAttribute, mix, normalGeometry, normalView, positionGeometry, positionViewDirection, sin, smoothstep, uv, varying, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { PIKAIA } from '../data/swimmers.ts';
import type { Fins } from './swimmer.ts';
import { SOFT } from '../world/wet.ts';

/**
 * Pikaia gracilens: a flattened, leaf-shaped swimmer about the size of a finger. One unit long along z, head forwards.
 * It is drawn the way up that the 2024 study argues for: nerve cord along the back, gut below.
 * uv.x runs from head (0) to tail (1) and uv.y from belly (-1) to back (1); values above 2 mark fins and head parts.
 */
const TALL = 0.074;
export const pikaiaHalfHeight = (s: number) => TALL * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.min(1, s * 0.985 + 0.008), 0.78))), 0.72) * lerp(0.55, 1, smooth(0, 0.2, s));

function buildPikaia(): THREE.BufferGeometry {
  const rings = 150, sides = 22, pos: number[] = [], tex: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) for (let k = 0; k <= sides; k++) {
    const s = i / rings, q = (k / sides) * Math.PI * 2, h = pikaiaHalfHeight(s), w = h / PIKAIA.heightToWidth.value * lerp(1.25, 1, smooth(0, 0.1, s));
    pos.push(Math.sin(q) * w, Math.cos(q) * h, 0.5 - s); tex.push(s, Math.cos(q));
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) { const a = i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); body.setIndex(idx); body.computeVertexNormals();
  const parts = [body.toNonIndexed()];
  const tag = (g: THREE.BufferGeometry, v: number) => { const n = g.attributes.position.count, a = new Float32Array(n * 2), p = g.attributes.position; for (let i = 0; i < n; i++) a.set([0.5 - p.getZ(i), v], i * 2); g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; };
  // Low fins: thin skin with no rays, along the belly and the back of the tail.
  const fin = (from: number, to: number, side: number, tall: number) => {
    const p: number[] = [], n: number[] = [], N = 60, at = (s: number, up: number): number[] => { const e = Math.sin(Math.PI * ((s - from) / (to - from))) ** 0.6; return [0, side * (pikaiaHalfHeight(s) * 0.93 + up * tall * e), 0.5 - s - up * 0.012]; };
    for (let i = 0; i < N; i++) { const a = lerp(from, to, i / N), b = lerp(from, to, (i + 1) / N); for (const v of [at(a, 0), at(b, 0), at(a, 1), at(a, 1), at(b, 0), at(b, 1)]) { p.push(...v); n.push(1, 0, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return tag(g, 3);
  };
  parts.push(fin(0.24, 0.985, -1, 0.026), fin(0.55, 0.985, 1, 0.024));
  const horn = (a: THREE.Vector3[], r: number) => { const c = new THREE.CatmullRomCurve3(a), g = new THREE.TubeGeometry(c, 14, r, 6, false), p = g.attributes.position as THREE.BufferAttribute, m = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i <= 14; i++) { c.getPointAt(i / 14, m); for (let k = 0; k < 7; k++) { v.fromBufferAttribute(p, i * 7 + k).sub(m).multiplyScalar(lerp(1, 0.15, i / 14)).add(m); p.setXYZ(i * 7 + k, v.x, v.y, v.z); } } g.computeVertexNormals(); return tag(g.toNonIndexed(), 4); };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const s of [1, -1]) {
    parts.push(tag(new THREE.SphereGeometry(1, 16, 12).scale(0.011, 0.013, 0.02).translate(s * 0.009, 0.002, 0.496).toNonIndexed(), 4)); // two-lobed head
    parts.push(horn([V(s * 0.009, 0.006, 0.508), V(s * 0.024, 0.016, 0.535), V(s * 0.042, 0.014, 0.562)], 0.0034)); // tentacles
    for (let i = 0; i < PIKAIA.appendagePairs.value; i++) { const t = 0.035 + i * 0.0135, x = pikaiaHalfHeight(t) / 2 * 0.95; parts.push(horn([V(s * x, 0.004, 0.5 - t), V(s * (x + 0.012), 0.001, 0.49 - t), V(s * (x + 0.017), -0.008, 0.474 - t)], 0.0032)); }
  }
  return mergeGeometries(parts);
}

/** Swimming Pikaia, any number in one draw call. The bending of each body happens on the graphics card. */
export class Pikaias {
  readonly mesh: THREE.InstancedMesh;
  private place: THREE.InstancedBufferAttribute; private pose: THREE.InstancedBufferAttribute; /** How far each body is curved into its turn, as an angle from head to tail. */ private curve: THREE.InstancedBufferAttribute; private turned: { yaw: number; clock: number }[] = [];

  readonly count: number; /** Those drawn exactly as they are told, such as the one that is played. */ readonly exact = new Set<number>(); private eased: Eased[] = [];
  constructor(count: number) {
    this.count = count;
    const attr = () => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.place = attr(); this.pose = attr(); this.curve = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const at = instancedBufferAttribute(this.place) as any, how = instancedBufferAttribute(this.pose) as any; // xyz + length; yaw, pitch, phase, effort
    const g = positionGeometry, s = float(0.5).sub(g.z), size = at.w;
    // An S-shaped wave that grows towards the tail, as in an eel.
    const grow = s.mul(s).mul(0.085).add(0.012).mul(how.w), angle = how.z.sub(s.mul(7.4)), hook = instancedBufferAttribute(this.curve) as any, mid = s.sub(0.4), off = sin(angle).mul(grow).add(mid.mul(mid).mul(0.5).mul(hook)), slope = cos(angle).mul(grow).mul(7.4).sub(sin(angle).mul(s.mul(0.17)).mul(how.w)).sub(mid.mul(hook)); // and the whole of it curves into a turn
    const sy = sin(how.x), cy = cos(how.x), sp = sin(how.y), cp = cos(how.y);
    const forward = (vec3 as any)(sy.mul(cp), sp, cy.mul(cp)), right = (vec3 as any)(cy, 0, sy.negate()), up = cross(forward, right);
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.3, ior: SOFT, side: THREE.DoubleSide, transparent: true });
    m.positionNode = at.xyz.add(right.mul(g.x.add(off)).add(up.mul(g.y)).add(forward.mul(g.z)).mul(size));
    const n = normalGeometry, bent = right.mul(n.x).add(up.mul(n.y)).add(forward.mul(n.z.sub(slope.mul(n.x)))).normalize();
    const facing = varying(cameraViewMatrix.mul(vec4(bent, 0)).xyz).normalize(); m.normalNode = mix(facing, facing.mul(facing.z.sign()), smoothstep(1.5, 2, uv().y)); // fins are single sheets, lit from both sides

    const t = uv(), v = t.y, plain = smoothstep(1.5, 2, v).oneMinus(); // plain: the trunk, not fins or head parts
    // Muscle blocks: about a hundred bent stripes, faded out where they would be finer than a pixel.
    const k = t.x.add(abs(v.add(0.1)).mul(0.017)).mul(PIKAIA.myomeres.value), fine = smoothstep(0.45, 0.15, fwidth(k)).mul(smoothstep(0.1, 0.16, t.x)).mul(plain);
    const line = smoothstep(0.32, 0.5, k.fract().sub(0.5).abs()).mul(fine);
    const gut = smoothstep(0.16, 0.06, abs(v.add(0.42))).mul(smoothstep(0.03, 0.08, t.x)).mul(smoothstep(0.99, 0.9, t.x)).mul(plain);
    const throat = smoothstep(0.075, 0.03, abs(t.x.sub(0.075))).mul(smoothstep(0.7, 0.3, abs(v.add(0.2)))).mul(plain), nerve = smoothstep(0.07, 0.03, abs(v.sub(0.6))).mul(plain);
    const flesh = mix(vec3(0.36, 0.17, 0.12), vec3(0.5, 0.27, 0.18), smoothstep(-0.7, 0.9, v)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2);
    let tint: any = mix(flesh, vec3(0.3, 0.13, 0.1), line.mul(0.8)); tint = mix(tint, vec3(0.13, 0.085, 0.06), gut.mul(0.72)); tint = mix(tint, vec3(0.42, 0.12, 0.09), throat.mul(0.6)); tint = mix(tint, vec3(0.9, 0.8, 0.66), nerve.mul(0.35));
    m.colorNode = vec4(tint, 1); m.emissiveNode = tint.mul(rim.mul(0.35).add(0.07)); // light passes through thin flesh
    m.opacityNode = mix(float(0.42), float(0.96), plain.max(smoothstep(3.4, 3.6, v)));
    this.mesh = new THREE.InstancedMesh(buildPikaia(), m, count); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const same = new THREE.Matrix4(); for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, same);
  }

  set(i: number, p: { x: number; y: number; z: number }, length: number, yaw: number, pitch: number, phase: number, effort: number): void {
    if (!this.exact.has(i) && Flock.clock >= 0) { const one = (this.eased[i] ??= new Eased()); if (!(length > 0)) one.forget(); else { const q = one.follow([p.x, p.y, p.z, yaw, pitch, phase, effort, 0, 0, 0], length, Flock.clock); p = { x: q[0], y: q[1], z: q[2] }; [, , , yaw, pitch, phase, effort] = q; } }
    // The curve follows from how fast it swings round.
    const t = (this.turned[i] ??= { yaw, clock: Flock.clock }), dt = Flock.clock - t.clock; if (dt > 0) { this.curve.setX(i, damp(this.curve.getX(i), dt < 0.2 && length > 0 ? clamp((wrapAngle(yaw - t.yaw) / dt) * 0.4, -1.2, 1.2) : 0, 7, dt)); this.curve.needsUpdate = true; t.yaw = yaw; t.clock = Flock.clock; }
    watch.see?.(this, i, { x: p.x, y: p.y, z: p.z, length, yaw, pitch, phase, effort, act: 0, bend: 0, roll: 0 }); this.place.setXYZW(i, p.x, p.y, p.z, length); this.pose.setXYZW(i, yaw, pitch, phase, effort); this.place.needsUpdate = this.pose.needsUpdate = true;
  }
}

export const pikaiaFins: Fins = { cruise: PIKAIA.cruise.value, dash: PIKAIA.dart.value, turn: 3.4, climb: 3, keel: 0.42, ceiling: 22, dashTime: 1.7, rest: 6, bulk: { front: 2.7, back: 2.7, wide: 0.3, tall: 0.4 } };
