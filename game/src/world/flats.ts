import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, positionWorld, smoothstep, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/noise.ts';
import { mudTexture, rippleTexture } from './textures.ts';
import { waterColor } from './water.ts';

/** How high the water stands, for the wet rim round every pool. */
export const tide = uniform(104);
let cracked: THREE.DataTexture | null = null;
/** Plates of dried mud, for a square that repeats: how far it is to the next crack, which way that is, and a tone of its own for every plate. */
export function crackTexture(size = 512): THREE.DataTexture {
  if (cracked) return cracked; const N = 9, rand = rng(64), at: [number, number, number][] = [], out = new Uint8Array(size * size * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) at.push([(i + 0.12 + 0.76 * rand()) / N, (j + 0.12 + 0.76 * rand()) / N, rand()]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size + 0.004 * Math.sin((y / size) * 6.283 * 9) + 0.003 * Math.sin((y / size) * 6.283 * 23 + 1), v = (y + 0.5) / size + 0.004 * Math.sin((x / size) * 6.283 * 8 + 2) + 0.003 * Math.sin((x / size) * 6.283 * 21), ci = Math.floor(u * N), cj = Math.floor(v * N), near: [number, number, number, number][] = [];
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const o = at[(((j % N) + N) % N) * N + (((i % N) + N) % N)], dx = o[0] + Math.floor(i / N) - u, dz = o[1] + Math.floor(j / N) - v; near.push([Math.hypot(dx, dz), dx, dz, o[2]]); } near.sort((a, b) => a[0] - b[0]);
    const [a] = near; let edge = 1, ex = 0, ez = 0; for (const b of near.slice(1, 6)) { const nx = b[1] - a[1], nz = b[2] - a[2], l = Math.hypot(nx, nz), e = ((a[1] + b[1]) / 2) * (nx / l) + ((a[2] + b[2]) / 2) * (nz / l); if (e < edge) { edge = e; ex = nx / l; ez = nz / l; } }
    out.set([Math.min(255, edge * N * 2.2 * 255), 128 + ex * 127, 128 + ez * 127, a[3] * 255], (y * size + x) * 4);
  }
  cracked = new THREE.DataTexture(out, size, size); cracked.wrapS = cracked.wrapT = THREE.RepeatWrapping; cracked.magFilter = THREE.LinearFilter; cracked.minFilter = THREE.LinearMipmapLinearFilter; cracked.generateMipmaps = true; cracked.anisotropy = 8; cracked.needsUpdate = true; return cracked;
}
/** How far away the player is from the lens. Up to there the surface is easy to look through, so that the player is never lost under it. */ export const clear = uniform(10);
/** The surface of the water seen from above: sky on it where one looks along it, and the bottom through it where one looks down. */
export function sheet(size: number): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), net = rippleTexture(size), p = positionWorld.xz, way = positionWorld.sub(cameraPosition).normalize(), away = positionWorld.sub(cameraPosition).length();
  const a = (texture(net, p.div(19).add(vec2(time.mul(0.021), time.mul(0.013)))) as any).a, b = (texture(net, p.yx.div(13).add(vec2(time.mul(-0.017), time.mul(0.019)))) as any).a, wave = a.add(b).sub(0.5), down = way.y.negate().add(wave.mul(0.13).mul(smoothstep(900, 20, away))).clamp(0.0, 1), mirror = float(1).sub(down).pow(4).mul(0.93).add(0.05);
  m.colorNode = vec4(mix((vec3 as any)(0.2, 0.24, 0.17), (waterColor(float(0.1).add(down.mul(0.9))) as any).mul(wave.mul(0.12).add(1)), mirror.div(mirror.add(0.13))) as any, 1); m.opacityNode = mirror.add(0.13).min(1).mul(mix(float(0.24), float(1), smoothstep(float(1.05), float(2.6), away.div(clear)))) as any;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), m); s.frustumCulled = false; s.renderOrder = 1; s.visible = false; return s;
}

/** What the drawings below need to know of a seed shrimp, and of a curled plate. */
interface Bean { x: number; z: number; yaw: number; length: number; open: number; gone: number; up: number }
interface Plate { x: number; z: number; yaw: number; r: number; damp: number }
type Ground = (x: number, z: number) => number;
/** A plain grid of points, coloured, with smooth normals. */
function skin(nu: number, nv: number, at: (u: number, v: number) => number[], tint: (u: number, v: number) => number[]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); col.push(...tint(i / nu, j / nv)); if (i < nu && j < nv) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** One valve of Leperditia: a long oval with a straight hinge on top and a small knob where the eye sits. `s` is its side. */
function valve(s: number, fine: number): THREE.BufferGeometry {
  return skin(fine, fine * 2, (u, v) => { const a = v * Math.PI * 2, r = Math.sin((u * Math.PI) / 2), z = 0.5 * Math.cos(a) * r, y = Math.min(0.19, 0.31 * Math.sin(a) * r) - 0.02, knob = 0.02 * Math.exp(-(((z - 0.24) / 0.045) ** 2) - ((y - 0.07) / 0.045) ** 2); return [s * (0.23 * Math.pow(Math.max(0, 1 - r * r), 0.42) + knob), y - 0.17, z]; },
    (u, v) => { const z = Math.cos(v * 6.283) * u, k = 0.86 + 0.14 * Math.sin(z * 17 + Math.sin(v * 25) * 1.4), rim = u > 0.9 ? 0.72 : 1, eye = Math.hypot(z - 0.47, Math.sin(v * 6.283) * u - 0.3) < 0.1 ? 0.25 : 1; return [0.46 * k * rim * eye, 0.34 * k * rim * eye, 0.2 * k * rim * eye]; });
}
/** Seed shrimps, and the curled plates of mud that give shade. They belong to the mudflat, and are only drawn while somebody lives on it. */
export class Shore {
  readonly root = new THREE.Group(); private halves: THREE.InstancedMesh[]; private meat: THREE.InstancedMesh; private plates: THREE.InstancedMesh; private damp: THREE.InstancedMesh; private ground: Ground; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private clock = 0;
  constructor(ground: Ground, beans: number, plates: number, low: boolean) {
    this.ground = ground; const shell = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), soft = new THREE.MeshStandardNodeMaterial({ color: 0xd9854a, roughness: 0.5, emissive: 0x3a1606 }), make = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.root.add(o); return o; };
    this.halves = [1, -1].map((s) => make(valve(s, low ? 8 : 14), shell, beans)); const body = new THREE.SphereGeometry(1, 10, 8).scale(0.12, 0.17, 0.38); this.meat = make(body, soft, beans);
    const mud = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), grit = mudTexture(256), rand = rng(5), rough = Array.from({ length: 64 }, () => rand()), rim = (v: number) => 1 + 0.09 * Math.sin(v * 9 + 1) + 0.05 * Math.sin(v * 23);
    // A plate that has curled over until its two sides stand on the mud, like a roof.
    mud.colorNode = vec4((attribute('color', 'vec3') as any).mul((texture(grit, positionWorld.xz.add(positionWorld.y).div(5.3)) as any).a.mul(0.75).add((texture(grit, positionWorld.zx.div(1.7)) as any).a.mul(0.45)).add(0.42)), 1);
    const arch = (u: number, v: number, low_: number) => { const x = u * 2 - 1, z = (v * 2 - 1) * (1.05 + 0.1 * Math.sin(u * 8 + 2) + 0.04 * Math.sin(u * 31)), y = 0.52 * (1 - x * x) * (0.9 + 0.12 * Math.sin(v * 5)) + 0.022 * Math.sin(u * 37 + Math.sin(v * 21)) * Math.sin(v * 29 + u * 9), k = low_ * 0.075; return [x * rim(v) * (0.92 - k), y - k, z]; }, tone = (d: number) => (u: number, v: number) => { const k = d * (0.84 + 0.2 * rough[(Math.floor(u * 26) * 5 + Math.floor(v * 26) * 3) % 64]); return [0.5 * k, 0.475 * k, 0.375 * k]; };
    const side = (f: (u: number, v: number) => [number, number]) => skin(26, 3, (u, v) => arch(...f(u, 0), v), tone(0.55));
    this.plates = make(mergeGeometries([skin(30, 30, (u, v) => arch(u, v, 0), tone(1)), skin(30, 30, (u, v) => arch(u, v, 1), tone(0.42)), side((u) => [u, 0]), side((u) => [u, 1]), side((u) => [0, u]), side((u) => [1, u])])!, mud, plates);
    this.damp = make(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x3b3626, roughness: 0.25, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), plates); this.damp.castShadow = false;
  }
  update(dt: number, beans: readonly Bean[], plates: readonly Plate[]): void {
    this.clock += dt; const { m, q, e } = this, one = new THREE.Vector3(), at = new THREE.Vector3(), hinge = new THREE.Matrix4(); let n = 0;
    for (const b of beans) { if (b.gone > 0) continue; const L = b.length, y = this.ground(b.x, b.z) + b.up + L * 0.34; m.compose(at.set(b.x, y + 0.0, b.z), q.setFromEuler(e.set(0, b.yaw, b.up > 0.1 ? 0.5 : 0.05 * Math.sin(this.clock * 3 + b.length * 90))), one.setScalar(L)); [1, -1].forEach((s, k) => { hinge.makeRotationZ(s * (0.05 + 0.5 * b.open)); this.halves[k].setMatrixAt(n, hinge.premultiply(m)); }); this.meat.setMatrixAt(n, hinge.makeTranslation(0, -0.2, 0).premultiply(m).scale(one.setScalar(0.6 + 0.4 * b.open))); n++; }
    for (const o of [...this.halves, this.meat]) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; }
    plates.forEach((p, i) => { const y = this.ground(p.x, p.z); this.plates.setMatrixAt(i, m.compose(at.set(p.x, y - 0.15, p.z), q.setFromEuler(e.set(0, p.yaw, 0)), one.setScalar(p.r))); this.damp.setMatrixAt(i, m.compose(at.set(p.x, y + 0.12, p.z), q, one.setScalar(p.r * 0.8 * Math.sqrt(p.damp) + 1e-3))); }); for (const o of [this.plates, this.damp]) { o.count = plates.length; o.visible = plates.length > 0; o.instanceMatrix.needsUpdate = true; }
  }
}

/** The surface of the water, seen from below: a bright window overhead, and a mirror of the floor all round it. */
export function ceiling(size: number): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), net = rippleTexture(size), p = positionWorld.xz, way = positionWorld.sub(cameraPosition).normalize(), wave = (texture(net, p.div(96).add(vec2(time.mul(0.03), time.mul(0.021)))) as any).a.min((texture(net, p.yx.div(71).add(vec2(time.mul(-0.026), time.mul(0.031)))) as any).a), up = way.y.abs().add(wave.sub(0.25).mul(0.42)), open = smoothstep(0.34, 0.72, up);
  m.colorNode = vec4(mix((waterColor(float(0)) as any).mul(wave.mul(0.55).add(0.86)), (waterColor(float(0.95)) as any).mul(wave.mul(2.6).add(0.95)), open) as any, 1); const s = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(Math.PI / 2), m); s.frustumCulled = false; return s;
}
