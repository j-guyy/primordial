import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, positionGeometry, positionWorld, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { lerp, rng, smooth } from '../core/noise.ts';
import { SUNLIT } from './air.ts';
import { cuticleTexture, maskTexture } from './textures.ts';

type N = any; const TAU = Math.PI * 2;
/** The clock that flaps grow by, and how far those of the player have curled up. */
export const GREEN = { clock: uniform(0), curl: uniform(0), wet: uniform(0) };

/** One flap of the green body, a unit in radius: thick in the middle, with a wavy rim that bends down to the mud. */
function flap(light: boolean): THREE.BufferGeometry {
  const R = light ? [0, 0.45, 0.8, 0.96, 1.03, 1] : [0, 0.22, 0.45, 0.66, 0.84, 0.95, 1.01, 1.03, 1], A = light ? 17 : 28, at: number[] = [], out: number[] = [], index: number[] = [];
  R.forEach((r, j) => { for (let i = 0; i < A; i++) { const a = (i / A) * TAU, notch = 1 + 0.07 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5 + 2) - 0.13 * Math.exp(-(((a - Math.PI / 2) / 0.28) ** 2)), skirt = j === R.length - 1, y = skirt ? -0.14 : 0.17 * (1 - r * r) + 0.11 * r * r * r * Math.sin(a * 4 + 1.3) + 0.045 * Math.cos(a * 2) * r + 0.05 * smooth(0.5, 0.9, r) - 0.11 * Math.exp(-(((Math.cos(a) * r) / 0.13) ** 2)) * Math.max(0, 1 - r) ** 0.6; at.push(Math.cos(a) * r * notch, y, Math.sin(a) * r * notch); out.push(skirt ? 1.15 : r); } });
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + ((i + 1) % A), c = a + A, d = b + A; index.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 1)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Many flaps, each put down once. They grow, curl up and turn brown on the graphics card. */
export class Flaps {
  readonly mesh: THREE.Mesh; readonly room: number; private g: THREE.InstancedBufferGeometry; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private low = Infinity; private high = -1;
  constructor(room: number, light: boolean, size: number) {
    this.room = room; const f = flap(light), g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', f.attributes.position); g.setAttribute('normal', f.attributes.normal); g.setAttribute('aOut', f.attributes.aOut); g.setIndex(f.index); const live = () => new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('aAt', this.A = live()); g.setAttribute('aLie', this.B = live()); g.setAttribute('aLife', this.C = live()); g.instanceCount = 0;
    const a = attribute('aAt', 'vec4') as N, b = attribute('aLie', 'vec4') as N, c = attribute('aLife', 'vec4') as N, p = positionGeometry as N, n = attribute('normal', 'vec3') as N, o = attribute('aOut', 'float') as N, age = (GREEN.clock as N).sub(b.w), grown = smoothstep(-0.05, 1.5, age).mul(0.8).add(0.2), dead = smoothstep(0, 1.6, (GREEN.clock as N).sub(c.x)) as N, curl = (GREEN.curl as N).mul(c.y).max(dead.mul(0.8)) as N;
    // Its own axes: up along the slope of the mud, and forwards where the tip was going.
    const up = (vec3 as N)(b.x, (float(1) as N).sub(b.x.mul(b.x)).sub(b.y.mul(b.y)).max(0.04).sqrt(), b.y), s = b.z.sin(), k = b.z.cos(), ahead = (vec3 as N)(s, 0, k).sub(up.mul((vec3 as N)(s, 0, k).dot(up))).normalize(), side = up.cross(ahead), roll = o.min(1).pow(2).mul(curl), flat = (float(1) as N).sub(roll.mul(0.42)), q = (vec3 as N)(p.x.mul(flat), p.y.add(roll.mul(0.62)), p.z.mul(flat)).mul(a.w).mul(grown), turn = (v: N) => side.mul(v.x).add(up.mul(v.y)).add(ahead.mul(v.z));
    const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, metalness: 0 }); m.positionNode = a.xyz.add(turn(q)); const face = (varying(turn(n)) as N).normalize(), how = varying((vec4 as N)(o, dead, c.z, smoothstep(5, 0, age))) as N, own = varying((vec2 as N)(p.x, p.z)) as N, w = positionWorld as N, off = w.sub(cameraPosition).length() as N, near = smoothstep(26, 5, off) as N, cells = texture(cuticleTexture(size), own.mul(0.55).add(c.z)) as N, blot = texture(maskTexture(size), w.xz.div(9).add(c.z)) as N;
    // Green shows through a clear skin. The youngest parts, and the thin rims, let most light through.
    const rim = smoothstep(0.55, 1, how.x) as N, young = how.w as N, tone = cells.a.mul(0.5).add(blot.r.mul(0.5)) as N, green = mix(mix(vec3(0.022, 0.07, 0.012), vec3(0.085, 0.21, 0.03), tone), vec3(0.2, 0.36, 0.055), rim.mul(0.45).add(young.mul(0.4)).min(0.8)) as N, brown = mix(vec3(0.05, 0.03, 0.016), vec3(0.17, 0.105, 0.05), tone) as N, tint = mix(green, green.mul(vec3(1.25, 0.9, 0.9)), c.w) as N; const col = mix(tint, brown, how.y) as N;
    m.colorNode = vec4(col, 1); m.roughnessNode = mix(mix(float(0.46), float(0.26), GREEN.wet), float(0.9), how.y) as N; m.specularIntensity = 0.6;
    const bump = cells.xy.sub(0.5).mul(near).mul(0.55) as N, nn = face.add((vec3 as N)(bump.x, 0, bump.y)).normalize() as N; m.normalNode = cameraViewMatrix.mul(vec4(nn, 0)).xyz.normalize(); const way = w.sub(cameraPosition).normalize() as N, through = way.dot(SUNLIT.way as N).max(0).pow(3).mul(0.5).add(0.12) as N; m.emissiveNode = col.mul(through).mul(rim.mul(0.5).add(0.35)).mul(SUNLIT.on).mul(how.y.oneMinus());
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** `slope` is how the mud lies there: the sideways parts of its normal. `mine` is 1 where it curls up with the player. */
  put(i: number, x: number, y: number, z: number, r: number, slope: readonly [number, number], yaw: number, born: number, sick: number, mine: number, seed: number, kin: number): void { this.A.setXYZW(i, x, y, z, r); this.B.setXYZW(i, slope[0], slope[1], yaw, born); this.C.setXYZW(i, sick, mine, seed, kin); this.low = Math.min(this.low, i); this.high = Math.max(this.high, i); }
  /** Turns one brown from now on. */ brown(i: number, clock: number): void { this.C.setX(i, clock); this.low = Math.min(this.low, i); this.high = Math.max(this.high, i); }
  send(count: number): void { this.g.instanceCount = Math.min(count, this.room); this.mesh.visible = count > 0; if (this.high < 0) return; for (const a of [this.A, this.B, this.C]) { if (a.updateRanges.length > 24) { a.clearUpdateRanges(); a.addUpdateRange(0, this.room * 4); } a.addUpdateRange(this.low * 4, (this.high - this.low + 1) * 4); a.needsUpdate = true; } this.low = Infinity; this.high = -1; }
}

/** Four spores that stay together, each pressed flat against the other three. One unit is the width of the packet. The walls of real ones are smooth. */
export function packet(detail: number): THREE.BufferGeometry {
  const C = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => new THREE.Vector3(...(v as [number, number, number])).normalize().multiplyScalar(0.19)), at: number[] = [], index: number[] = [], p = new THREE.Vector3(), d = new THREE.Vector3();
  for (const c of C) { const ball = new THREE.SphereGeometry(0.31, detail * 2, detail), from = at.length / 3, q = ball.attributes.position; for (let i = 0; i < q.count; i++) { p.fromBufferAttribute(q, i); for (const o of C) { if (o === c) continue; d.copy(o).sub(c); const half = d.length() / 2 - 0.004; d.normalize(); const k = p.dot(d); if (k > half) p.addScaledVector(d, half - k); } at.push(p.x + c.x, p.y + c.y, p.z + c.z); } for (const i of ball.index!.array) index.push(from + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
export function amber(size: number): THREE.MeshPhysicalNodeMaterial { const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.38, metalness: 0 }), t = texture(cuticleTexture(size), (positionGeometry as N).xy.mul(0.9)) as N, way = (positionWorld as N).sub(cameraPosition).normalize() as N; const c = mix(vec3(0.3, 0.16, 0.045), vec3(0.62, 0.42, 0.16), t.a) as N; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(way.dot(SUNLIT.way as N).max(0).pow(2).mul(0.55).add(0.1)).mul(SUNLIT.on.mul(0.8).add(0.2)); return m; }

/** Threads of fungus that creep over the mud from one place, all in one shape. */
export function threads(places: readonly { x: number; z: number; r: number }[], height: (x: number, z: number) => number, low: boolean): THREE.BufferGeometry {
  const at: number[] = [], nor: number[] = [], index: number[] = [], r = rng(912);
  const strand = (x: number, z: number, a: number, long: number, wide: number, fork: number) => { const n = low ? 5 : 9, step = long / n; let from = -1; for (let i = 0; i <= n; i++) { const w = wide * (1 - 0.75 * (i / n)), y = height(x, z) + w * 0.9 + 0.12 * Math.abs(Math.sin(i * 1.9 + a * 3)), cx = Math.cos(a), cz = -Math.sin(a), k = at.length / 3; for (let j = 0; j < 3; j++) { const q = (j / 3) * TAU + Math.PI / 2, s = Math.cos(q), u = Math.sin(q); at.push(x + cx * s * w, y + u * w, z + cz * s * w); nor.push(cx * s, u, cz * s); } if (from >= 0) for (let j = 0; j < 3; j++) { const b = (j + 1) % 3; index.push(from + j, k + j, from + b, from + b, k + j, k + b); } from = k; if (fork > 0 && i > 0 && r() < 0.42) strand(x, z, a + (r() < 0.5 ? 1 : -1) * (0.5 + 0.5 * r()), long * lerp(0.35, 0.6, r()), w * 0.8, fork - 1); a += (r() - 0.5) * 0.75; x += Math.sin(a) * step; z += Math.cos(a) * step; } };
  for (const p of places) for (let i = 0, n = low ? 9 : 15; i < n; i++) strand(p.x, p.z, (i / n) * TAU + r() * 0.5, p.r * (1.5 + 1.6 * r()), 0.055 + 0.03 * r(), low ? 1 : 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
}
