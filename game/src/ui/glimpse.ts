import * as THREE from 'three/webgpu';
import { abs, attribute, cos, float, instanceIndex, hash, mix, normalMap, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, smoothstep, texture, time, vec3, vec4 } from 'three/tsl';
import { PRESETS, View, type Quality } from '../core/view.ts';
import { clamp, fbm, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { marineSnow, Water, type Climate } from '../world/water.ts';
import { softNoise } from './globe.ts';

/** Shallow, sunlit water, a little green. */
export const SHALLOW: Climate = {
  below: [0.012, 0.045, 0.042], level: [0.035, 0.17, 0.165], above: [0.16, 0.46, 0.42], haze: 0.0125, absorb: [1.7, 0.85, 1.0], glow: 0.7, sun: 0xfff0cf, sunlight: 4.6, sky: 0x9fd8d0, bounce: 0x54472f, skylight: 0.6, fill: 0.8,
  mirror: [[0.03, 0.03, 0.02], [0.05, 0.16, 0.15], [0.7, 1, 0.92]], exposure: 1.25, ripple: 0.95, shafts: 0.32, snow: [0.55, 0.68, 0.58], lamp: 0.25,
};
const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
export type Sight = 'mats' | 'garden';
export const pause = () => new Promise((r) => setTimeout(r, 8));

/** How high the sea floor lies: low swells, and small ripples left by the waves. */
export const floorAt = (x: number, z: number) => (fbm(x / 34 + 50, z / 34 + 50, 3, 7) - 0.5) * 7 + (fbm(x / 7 + 50, z / 7 + 50, 2, 9) - 0.5) * 1.1 + Math.sin(z * 1.5 + Math.sin(x * 0.21) * 1.7 + noise2(x / 6 + 90, z / 6 + 90, 4) * 4) * 0.11 * smooth(0.35, 0.65, noise2(x / 19 + 70, z / 19 + 70, 12));

/** The sea floor: sand under a wrinkled skin of microbes. */
export async function layGround(n: number): Promise<THREE.Mesh> {
  // The squares are small in front, where the camera is, and wide far off.
  const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; let since = performance.now(); const far = (v: number) => Math.sign(v) * (Math.abs(v) * 26 + Math.abs(v) ** 4 * 270);
  for (let i = 0; i < p.count; i++) { if (i % 128 === 0 && performance.now() - since > 5) { await pause(); since = performance.now(); } const x = far(p.getX(i)), z = far(p.getZ(i)); p.setXYZ(i, x, floorAt(x, z), z); } g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0 }), q = positionWorld.xz as any, noise = softNoise(), a = texture(noise, q.mul(0.013)) as any, b = texture(noise, q.mul(0.09)) as any, c = texture(noise, q.mul(0.55)) as any, d = texture(noise, q.mul(2.3)) as any;
  // Sand, and over most of it a wrinkled skin of microbes, like the hide of an elephant.
  const skin = smoothstep(0.4, 0.56, a.r.mul(0.6).add(b.g.mul(0.4))), fold = float(1).sub(abs(c.g.sub(0.5).mul(2.4).add(b.r.sub(0.5)))).clamp(0, 1).pow(6), sand = mix(vec3(0.24, 0.195, 0.125), vec3(0.42, 0.35, 0.235), b.r).mul(d.r.mul(0.7).add(0.62)), mat = mix(vec3(0.05, 0.058, 0.03), vec3(0.135, 0.125, 0.05), c.r).add(vec3(0.05, 0.02, 0).mul(b.b));
  m.colorNode = vec4(mix(sand, mat.mul(fold.mul(0.7).add(0.7)), skin.mul(0.92)), 1); m.roughnessNode = mix(float(0.92), float(0.6), skin);
  (m as any).normalNode = normalMap(vec3(c.b.sub(0.5).add(d.b.sub(0.5).mul(0.8)).add(fold.mul(skin).mul(0.25)).mul(1.25).add(0.5), c.a.sub(0.5).add(d.a.sub(0.5).mul(0.8)).mul(1.25).add(0.5), 1) as any);
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
/** Domes and small columns that mats built up layer by layer. Returns where they stand and how wide they are. */
export function reef(into: THREE.Group, count: number, large: [number, number, number][] = [[-5.5, 1, 4.6], [6.2, -5, 5.4], [1.2, 7.4, 1.8], [-1.6, 11, 1.1], [3.6, 9.6, 1.2], [-9.4, 8.6, 1.9]], open = 0): [number, number, number][] {
  const noise = softNoise(), rand = rng(35), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0 }), w = positionWorld as any, up = normalWorldGeometry.y, one = texture(noise, w.xz.mul(0.12).add(w.y.mul(0.05))) as any, two = texture(noise, w.xy.mul(0.4).add(w.z.mul(0.31))) as any, three = texture(noise, w.zy.mul(1.7).add(w.x)) as any;
  const y = attribute('tall', 'float') as any, layer = sin(y.mul(17).add(one.r.mul(9)).add(two.g.mul(3))).mul(0.5).add(0.5), stone = mix(vec3(0.24, 0.15, 0.085), vec3(0.62, 0.48, 0.3), layer.mul(0.75).add(two.r.mul(0.25))), slime = mix(vec3(0.07, 0.12, 0.03), vec3(0.36, 0.34, 0.09), two.r.mul(0.6).add(three.r.mul(0.4))), top = smoothstep(0.3, 0.85, up.add(two.g.sub(0.5).mul(0.7)));
  m.colorNode = vec4(mix(stone, slime, top).mul(three.g.mul(0.6).add(0.68)).mul(smoothstep(-0.1, 0.35, y).mul(0.65).add(0.35)), 1); m.roughnessNode = mix(float(0.88), float(0.42), top); (m as any).normalNode = normalMap(vec3(two.b.sub(0.5).add(three.b.sub(0.5)).mul(1.1).add(0.5), two.a.sub(0.5).add(three.a.sub(0.5)).add(cos(y.mul(17).add(one.r.mul(9))).mul(0.16).mul(top.oneMinus())).mul(1.1).add(0.5), 1) as any);
  const spots: [number, number, number][] = []; for (let k = 0; k < count * 14 && spots.length < count; k++) { const a = rand() * 6.283, d = 9 + rand() ** 1.4 * 105, x = Math.cos(a) * d, z = Math.sin(a) * d, r = lerp(0.9, 4.4, rand() ** 2.2) * (d > 40 ? 1.4 : 1); if (Math.hypot(x, z - 26) < 15 + r || noise2(x / 17 + 40, z / 17 + 40, 3) < 0.4 || (Math.abs(x) < open - z * 0.1 && z > -34)) continue; if (spots.every(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) > (r + sr) * 0.86)) spots.push([x, z, r]); }
  // Two large ones stand where the camera looks.
  spots.unshift(...large);
  for (let kind = 0; kind < 3; kind++) {
    const g = new THREE.SphereGeometry(1, 72, 40, 0, Math.PI * 2, 0, Math.PI * 0.6), p = g.attributes.position as THREE.BufferAttribute, tall = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), a = Math.atan2(v.z, v.x), rim = Math.hypot(v.x, v.z), lump = (fbm(v.x * 2.3 + 20 + kind * 9, v.z * 2.3 + 20 + v.y * 2, 4, 40 + kind) - 0.5) * 0.62, lobes = Math.sin(a * (5 + kind * 2) + kind) * 0.045 * rim, ledge = Math.sin(v.y * 21 + lump * 6) * 0.018 * rim, peak = kind === 1 ? 0.3 * Math.exp(-rim * rim * 7) : 0; const s = 1 + lump * 0.55 + lobes + ledge; p.setXYZ(i, v.x * s * (1 + 0.12 * smooth(0, 0.6, v.y) * (kind === 2 ? 1 : 0)), v.y * (0.92 + lump * 0.6) + peak, v.z * s); tall[i] = v.y; }
    g.setAttribute('tall', new THREE.BufferAttribute(tall, 1)); g.computeVertexNormals(); const mine = spots.filter((_, i) => i % 3 === kind), mesh = new THREE.InstancedMesh(g, m, mine.length), o = new THREE.Object3D(); mine.forEach(([x, z, r], i) => { o.position.set(x, floorAt(x, z) - r * 0.05, z); o.rotation.set((rand() - 0.5) * 0.16, rand() * 6.28, (rand() - 0.5) * 0.16); o.scale.set(r, r * lerp(0.62, 1.05, rand()), r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; into.add(mesh);
  }
  return spots;
}

/**
 * Two short looks at life before the Cambrian, for the years that run on after the first cells: domes that mats of microbes built in the shallows,
 * and a sea floor with the first large soft bodies. What stands there: low domes and cones like those of the Pilbara in Australia, about 3.5 billion years old; and from
 * the Ediacaran, Dickinsonia, flat, ribbed and up to 1.4 metres long, and leaf-shaped fronds on a round foot. Every colour is a guess.
 */
export class Glimpse {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(38, 1, 0.3, 420); private view!: View; private water!: Water; private snow!: ReturnType<typeof marineSnow>; private mats = new THREE.Group(); private garden = new THREE.Group(); private exposure: number;
  /** Built a little at a time, while somebody plays. */
  static async make(renderer: THREE.WebGPURenderer, quality: Quality): Promise<Glimpse> {
    const g = new Glimpse(renderer), high = quality === 'high', n = high ? 300 : 170, was = renderer.toneMappingExposure, ground = await layGround(n); g.scene.add(ground, g.mats, g.garden); await pause();
    reef(g.mats, high ? 150 : 80); await pause(); g.quilts(high); await pause(); g.fronds(high ? 34 : 20); await pause();
    const p = PRESETS[quality]; g.water = new Water(g.scene, renderer, p.shadow / (high ? 1 : 2), SHALLOW, p.texture / 2); renderer.toneMappingExposure = was; g.snow = marineSnow(high ? 900 : 350, SHALLOW.snow); g.scene.add(g.snow.mesh); await pause();
    g.view = new View(renderer, g.scene, g.camera, quality); g.set('mats', 0, 0.01); g.mats.visible = g.garden.visible = true; await renderer.compileAsync(g.scene, g.camera); return g;
  }
  private constructor(private renderer: THREE.WebGPURenderer) { this.exposure = SHALLOW.exposure; }

  /** Dickinsonia: a flat, soft oval, with ribs that run from a line down the middle to the rim. */
  private quilts(high: boolean): void {
    const nu = high ? 260 : 150, nv = high ? 48 : 30, build = (ribs: number, seed: number) => {
      const pos: number[] = [], tone: number[] = [], idx: number[] = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        // `u` goes from the head to the tail, `v` from one rim over the middle to the other. The ribs fan out at both ends.
        const u = i / nu, v = j / nv * 2 - 1, side = Math.abs(v), a = u * Math.PI, rim = 1 + 0.018 * Math.sin(a * 9 + seed) * side, X = Math.sin(a) ** 0.82 * 0.42 * v * rim, Z = -Math.cos(a) * (0.36 + 0.3 * side ** 1.4) * rim, rib = Math.abs(Math.sin(u ** 0.86 * ribs * Math.PI)) ** 0.6, thick = 1 - side ** 5;
        const y = thick * (0.034 + 0.02 * rib * smooth(0.03, 0.16, side) - 0.02 * Math.exp(-((side / 0.035) ** 2)) + 0.012 * (1 - side)) + (fbm(X * 4 + 30 + seed, Z * 4 + 30, 2, 5) - 0.5) * 0.03 * (0.4 + side);
        pos.push(X, y, Z); tone.push(rib * smooth(0, 0.12, side) * (1 - 0.35 * side), side); if (i < nu && j < nv) { const k = i * (nv + 1) + j; idx.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const material = (a: [number, number, number], b: [number, number, number]) => { const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.46, metalness: 0, side: THREE.DoubleSide, clearcoat: 0.35, clearcoatRoughness: 0.4 }), t = attribute('tone', 'vec2') as any, n = texture(softNoise(), (positionGeometry as any).xz.mul(1.6)) as any, f = texture(softNoise(), (positionGeometry as any).xz.mul(7)) as any; m.colorNode = vec4(mix(vec3(...a), vec3(...b), t.x.mul(0.8).add(n.r.sub(0.5).mul(0.7)).clamp(0, 1)).mul(f.g.mul(0.5).add(0.75)).mul(smoothstep(1, 0.93, t.y).mul(0.45).add(0.55)), 1); return m; };
    const looks = [material([0.13, 0.032, 0.025], [0.4, 0.15, 0.095]), material([0.085, 0.034, 0.055], [0.29, 0.14, 0.18]), material([0.12, 0.062, 0.02], [0.37, 0.23, 0.095])], shapes = [build(46, 1), build(34, 4), build(26, 8)];
    const lie: [number, number, number, number, number][] = [[-3.6, 7.2, 9.4, 0.72, 0], [6.6, 2.4, 6.6, -0.5, 1], [-9.5, -1.5, 5.2, 1.9, 2], [2.2, 12.6, 2.6, 1.2, 2], [1.3, -4.2, 4.4, 2.6, 0], [11.8, 8.6, 3.1, 0.2, 2], [-14, 9, 4, 2.2, 1], [15, -9, 7.5, 1, 0], [-6, -15, 7, 0.3, 1], [5, -20, 6, 1.6, 2]];
    // Each follows the ground that it lies on.
    for (const [x, z, long, turn, kind] of lie) { const g = shapes[kind].clone(), p = g.attributes.position as THREE.BufferAttribute, c = Math.cos(turn), s = Math.sin(turn); for (let i = 0; i < p.count; i++) { const X = p.getX(i) * long / 1.3, Z = p.getZ(i) * long / 1.3, wx = x + X * c + Z * s, wz = z - X * s + Z * c; p.setXYZ(i, wx, floorAt(wx, wz) * 0.75 + floorAt(x, z) * 0.25 + 0.04 + p.getY(i) * long * 0.8, wz); } g.computeVertexNormals(); const mesh = new THREE.Mesh(g, looks[kind]); mesh.castShadow = mesh.receiveShadow = true; this.garden.add(mesh); }
  }

  /** Fronds: a round foot in the sand, a stalk, and a leaf of soft branches that sways in the swell. */
  private fronds(count: number): void {
    const pos: number[] = [], tone: number[] = [], idx: number[] = [], sheet = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number, number]) => { const at = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, t] = f(i / nu, j / nv); pos.push(x, y, z); tone.push(t); if (i < nu && j < nv) { const k = at + i * (nv + 1) + j; idx.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); } } };
    sheet(28, 12, (u, v) => { const a = v * 6.283, r = lerp(0.03, 0.012, u); return [Math.cos(a) * r, u * 0.96, Math.sin(a) * r, 0.75]; }); // the stalk
    sheet(10, 24, (u, v) => { const a = v * 6.283, r = 0.13 * u; return [Math.cos(a) * r, 0.045 * (1 - u * u) - 0.01, Math.sin(a) * r, 0.35 + 0.3 * Math.sin(u * 16)]; }); // the foot
    // Branches on both sides, one above the other, each a plump sausage that is quilted across.
    const N = 21; for (const s of [-1, 1]) for (let b = 0; b < N; b++) { const k = (b + (s > 0 ? 0.5 : 0)) / N, y0 = 0.2 + 0.74 * k, long = 0.235 * Math.sin((0.1 + 0.9 * k) * Math.PI) ** 0.62 + 0.012, r = 0.0235; sheet(24, 8, (u, v) => { const a = v * 6.283, w = r * Math.sin(Math.min(1, u * 1.04 + 0.05) * Math.PI) ** 0.42 * (1 + 0.1 * Math.sin(u * 38)); return [s * (0.01 + long * u), y0 + long * u * (0.62 + 0.3 * u) + Math.cos(a) * w, Math.sin(a) * w * 0.8 + 0.05 * u * u, 0.25 + 0.6 * Math.abs(Math.sin(u * 19)) * (1 - 0.3 * u)]; }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide, sheen: 0.4 }), kind = hash(instanceIndex), t = (attribute('tone', 'float') as any), h = (positionGeometry as any).y, sway = sin(time.mul(0.9).add(kind.mul(9)).add(h.mul(1.3))).mul(0.075).add(0.05).mul(h.mul(h)), dark = mix(vec3(0.22, 0.075, 0.03), vec3(0.16, 0.06, 0.11), smoothstep(0.35, 0.65, kind)), light = mix(vec3(0.66, 0.36, 0.17), vec3(0.55, 0.32, 0.44), smoothstep(0.35, 0.65, kind));
    m.positionNode = (positionLocal as any).add((vec3 as any)(sway.mul(6.5), sway.abs().mul(-0.7), sway.mul(2.4))); m.colorNode = vec4(mix(dark, light, t).mul(h.mul(0.35).add(0.75)), 1); m.emissiveNode = light.mul(t).mul(0.2);
    const rand = rng(58), mesh = new THREE.InstancedMesh(g, m, count), o = new THREE.Object3D(), put: [number, number, number][] = [[4.6, 6.8, 6.2], [9.8, 5.2, 8.4], [-9.6, 4.6, 8.8], [-0.6, -1.5, 7], [-13, 0, 10], [13, -3, 9.5]]; for (let k = 0; put.length < count && k < 4000; k++) { const a = rand() * 6.283, d = 14 + rand() * 62, x = Math.cos(a) * d, z = Math.sin(a) * d - 6; if (Math.hypot(x, z - 27) < 14 || put.some(([px, pz]) => Math.hypot(x - px, z - pz) < 4.5)) continue; put.push([x, z, lerp(4, 11, rand())]); }
    put.slice(0, count).forEach(([x, z, r], i) => { o.position.set(x, floorAt(x, z), z); o.rotation.set((rand() - 0.5) * 0.14, (rand() - 0.5) * 1.5, (rand() - 0.5) * 0.16); o.scale.setScalar(r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.garden.add(mesh);
  }

  /** The camera glides low over the ground. `t` is in seconds from the start of the look. */
  set(which: Sight, t: number, dt: number): void {
    this.mats.visible = which === 'mats'; this.garden.visible = which === 'garden'; const c = this.camera, tall = innerWidth < innerHeight, k = STEADY ? 0.6 : clamp(t / 5.5), at = which === 'mats' ? new THREE.Vector3(lerp(-7, 4.5, k), 6.4 - k * 0.8, 23 - k * 2.5) : new THREE.Vector3(lerp(3.4, -4.6, k), lerp(8.2, 6.4, k), lerp(21, 18.6, k)), to = which === 'mats' ? new THREE.Vector3(lerp(-1.4, 0.6, k), 2.7, 0) : new THREE.Vector3(lerp(0.4, -1.4, k), 1.7, 1);
    at.y += floorAt(at.x, at.z) * 0.5; if (tall) { at.sub(to).multiplyScalar(1.12).add(to); to.y -= 1.2; } c.aspect = innerWidth / innerHeight; c.fov = tall ? 52 : 38; c.updateProjectionMatrix(); c.position.copy(at); c.lookAt(to); c.updateMatrixWorld();
    this.water.update(dt, to, c, 1); this.snow.centre.value.copy(at).lerp(to, 0.4); this.view.focus.value = at.distanceTo(which === 'mats' ? new THREE.Vector3(-3, 2, 3) : new THREE.Vector3(-2.5, 1, 7));
  }
  render(): void { const was = this.renderer.toneMappingExposure; this.renderer.toneMappingExposure = this.exposure; this.view.render(); this.renderer.toneMappingExposure = was; }
  dispose(): void { this.scene.environment?.dispose(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
