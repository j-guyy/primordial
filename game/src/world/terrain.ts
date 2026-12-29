import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, noise2, smooth } from '../core/noise.ts';
import { maskTexture, mudTexture } from './textures.ts';

export const WORLD = 240; // cm across the detailed patch
const N = 480, CELL = WORLD / N, ROW = N + 1;
const MAX_DIG = 0.8;

/** Shape of the undisturbed sea floor, in cm. Flat enough to walk, never flat to the eye. */
export function baseHeight(x: number, z: number): number {
  const X = x + 5000, Z = z + 5000;
  const far = Math.hypot(x, z);
  const swell = (fbm(X / 95, Z / 95, 3, 2) - 0.5) * 17;
  const lumps = (fbm(X / 17, Z / 17, 3, 12) - 0.5) * 3.4;
  const small = (fbm(X / 4.2, Z / 4.2, 3, 22) - 0.5) * 0.75;
  const mound = Math.pow(noise2(X / 7.5, Z / 7.5, 33), 7) * 1.5;
  return swell + lumps + small + mound + smooth(150, 800, far) * 26 * fbm(X / 210, Z / 210, 3, 44);
}

export class Terrain {
  readonly mesh = new THREE.Group();
  private base = new Float32Array(ROW * ROW);
  private delta = new Float32Array(ROW * ROW);
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private dug: THREE.BufferAttribute;

  constructor(texSize: number) {
    const material = this.material(texSize);
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(ROW * ROW * 3), idx = new Uint32Array(N * N * 6);
    for (let j = 0; j < ROW; j++) for (let i = 0; i < ROW; i++) {
      const n = j * ROW + i, x = i * CELL - WORLD / 2, z = j * CELL - WORLD / 2;
      this.base[n] = baseHeight(x, z);
      pos[n * 3] = x; pos[n * 3 + 1] = this.base[n]; pos[n * 3 + 2] = z;
    }
    let k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * ROW + i, b = a + 1, c = a + ROW, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    this.pos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(ROW * ROW * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.dug = new THREE.BufferAttribute(new Float32Array(ROW * ROW), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('dug', this.dug);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.normals(0, 0, N, N);
    const near = new THREE.Mesh(g, material);
    near.receiveShadow = true; near.frustumCulled = false;
    this.mesh.add(near, this.surroundings(material));
  }

  /** A coarse ring that carries the sea floor out into the haze. */
  private surroundings(material: THREE.Material): THREE.Mesh {
    const rings = 130, seg = 360, pos: number[] = [], idx: number[] = [];
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      const inner = (WORLD / 2 - 1) / Math.max(Math.abs(c), Math.abs(d));
      const rad = lerp(inner, 1000, Math.pow(r / rings, 2)), x = c * rad, z = d * rad;
      pos.push(x, baseHeight(x, z) - (r === 0 ? 0.6 : 0.05), z);
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('dug', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.receiveShadow = true;
    return m;
  }

  private material(size: number): THREE.Material {
    const m = new THREE.MeshStandardNodeMaterial();
    const mud = mudTexture(size), mask = maskTexture(size);
    const p = positionWorld.xz;
    const a = texture(mud, p.div(7.3)), b = texture(mud, p.mul(0.383).add(0.37).div(1.1).yx), c = texture(mud, p.div(31).add(0.2));
    const big = texture(mask, p.div(83)), mid = texture(mask, p.div(29).add(0.31).yx);
    const dug = smoothstep(0.05, 0.5, attribute('dug', 'float'));
    // Microbial mat: a thin dark sheet with ragged edges and holes, as in Morania.
    const sheet = smoothstep(0.47, 0.53, big.r.mul(0.7).add(mid.r.mul(0.4)).add(a.a.sub(0.5).mul(0.16)))
      .mul(smoothstep(0.1, 0.85, mid.b.add(a.a.sub(0.5).mul(1.5)).add(c.a.sub(0.5)))).mul(float(1).sub(dug));
    const wet = vec3(0.105, 0.088, 0.066), dry = vec3(0.2, 0.172, 0.132), deep = vec3(0.06, 0.056, 0.05);
    const tone = a.a.mul(0.5).add(b.a.mul(0.3)).add(big.g.mul(0.35));
    let mudColor = mix(wet, dry, smoothstep(0.3, 0.85, tone)).mul(mid.a.mul(0.35).add(0.82));
    mudColor = mix(mudColor, deep, dug.mul(0.7));
    const mat = mix(vec3(0.018, 0.034, 0.03), vec3(0.06, 0.075, 0.042), smoothstep(0.35, 0.8, b.a));
    m.colorNode = vec4(mix(mudColor, mat, sheet.mul(0.92)), 1);
    m.roughnessNode = mix(float(0.95), float(0.7), sheet).sub(a.a.mul(0.08));
    const bump = a.xy.sub(0.5).mul(1.15).add(b.xy.sub(0.5).yx.mul(0.9)).add(c.xy.sub(0.5).mul(0.6)).mul(mix(float(1.25), float(0.6), sheet));
    const n = normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize();
    m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
    m.metalness = 0;
    return m;
  }

  private normals(i0: number, j0: number, i1: number, j1: number): void {
    const p = this.pos.array as Float32Array, n = this.nor.array as Float32Array;
    for (let j = Math.max(0, j0); j <= Math.min(N, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N, i1); i++) {
      const at = (a: number, b: number) => p[(clamp(b, 0, N) * ROW + clamp(a, 0, N)) * 3 + 1];
      const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, 2 * CELL, nz);
      const k = (j * ROW + i) * 3; n[k] = nx / l; n[k + 1] = (2 * CELL) / l; n[k + 2] = nz / l;
    }
  }

  height(x: number, z: number): number {
    if (Math.abs(x) > WORLD / 2 - 1 || Math.abs(z) > WORLD / 2 - 1) return baseHeight(x, z) - 0.05; // the outer floor, which cannot be dug
    const u = clamp((x + WORLD / 2) / CELL, 0, N - 1e-3), v = clamp((z + WORLD / 2) / CELL, 0, N - 1e-3);
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = j * ROW + i;
    const h = (k: number) => this.base[k] + this.delta[k];
    return lerp(lerp(h(n), h(n + 1), f), lerp(h(n + ROW), h(n + ROW + 1), f), g);
  }

  /** How far the mud has been dug out here, in cm. */
  depth(x: number, z: number): number {
    const i = Math.round((x + WORLD / 2) / CELL), j = Math.round((z + WORLD / 2) / CELL);
    return i < 0 || j < 0 || i > N || j > N ? 0 : -this.delta[j * ROW + i];
  }

  /** Scoops mud out around a point and heaps some of it at the rim. */
  dig(x: number, z: number, radius: number, amount: number): void {
    const reach = radius * 1.7, ci = (x + WORLD / 2) / CELL, cj = (z + WORLD / 2) / CELL, r = Math.ceil(reach / CELL);
    const i0 = Math.max(0, Math.floor(ci) - r), i1 = Math.min(N, Math.ceil(ci) + r);
    const j0 = Math.max(0, Math.floor(cj) - r), j1 = Math.min(N, Math.ceil(cj) + r);
    if (i0 > i1 || j0 > j1) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i - ci, j - cj) * CELL / radius, n = j * ROW + i;
      const scoop = d < 1 ? -((1 - d * d) ** 1.5) : 0, rim = 0.4 * Math.exp(-(((d - 1.22) / 0.2) ** 2));
      const rough = 0.6 + 0.8 * noise2(i * 0.7, j * 0.7, 5);
      this.delta[n] = clamp(this.delta[n] + (scoop + rim) * amount * rough, -MAX_DIG, 0.45);
      (this.pos.array as Float32Array)[n * 3 + 1] = this.base[n] + this.delta[n];
      (this.dug.array as Float32Array)[n] = Math.max(-this.delta[n], Math.max(0, this.delta[n]) * 1.4);
    }
    this.normals(i0 - 1, j0 - 1, i1 + 1, j1 + 1);
    const start = Math.max(0, j0 - 1) * ROW, count = (Math.min(N, j1 + 1) - Math.max(0, j0 - 1) + 1) * ROW;
    for (const [a, s] of [[this.pos, 3], [this.nor, 3], [this.dug, 1]] as const) {
      a.clearUpdateRanges(); a.addUpdateRange(start * s, count * s); a.needsUpdate = true;
    }
  }
}
