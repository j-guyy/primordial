import * as THREE from 'three/webgpu';
import { bed } from '../core/thrift.ts';
import { rng } from '../core/noise.ts';

/**
 * Small things that cover a plain too wide to plant all at once: low plants, stones, dead stalks. The ground round the eye is cut into cells, and each cell always grows the same things, as its own
 * place is the seed. When the eye moves on, only the cells that come into reach are planted, a few in each frame, in the places of those left behind.
 */
export interface Crop {
  shapes: THREE.BufferGeometry[]; skin: THREE.Material; /** How many of each shape stand in a cell at most, the side of a cell, and how many cells one sees to every side. */ each: number; cell: number; reach: number; shadow?: boolean;
  /** How big one is that stands here, or 0 for none. */ size(r: () => number, x: number, z: number): number; /** How deep it is sunk in, as a share of its size, and how crooked it may stand. */ sunk?: number; tilt?: number; /** Stretched by this much in width, height and length. */ form?: (r: () => number) => [number, number, number]; /** Seconds after which all of it is planted anew, for what comes and goes. */ renew?: number;
}
interface Patch { crop: Crop; rows: THREE.InstancedMesh[]; /** What stands in each row, as `bed` writes only what is in view into the row itself. */ kept: Float32Array[]; tall: Float32Array[]; wide: number; cx: number[]; cz: number[]; todo: number[]; x: number; z: number; round: number; seed: number }
export class Meadow {
  readonly group = new THREE.Group(); private patches: Patch[] = []; private ground: (x: number, z: number) => number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(ground: (x: number, z: number) => number) { this.ground = ground; }
  add(crop: Crop): this {
    const wide = crop.reach * 2 + 1, most = wide * wide * crop.each, rows = crop.shapes.map((g) => { const own = g.clone(); if (g.attributes.tint || g.attributes.shade) own.setAttribute('grow', new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); const o = new THREE.InstancedMesh(own, crop.skin, most); o.instanceMatrix.array.fill(0); o.castShadow = crop.shadow ?? false; o.receiveShadow = true; o.frustumCulled = false; bed(o, [...(own.attributes.grow ? ['grow'] : [])]); this.group.add(o); return o; });
    this.patches.push({ crop, rows, kept: rows.map(() => new Float32Array(most * 16)), tall: rows.map(() => new Float32Array(most)), wide, cx: Array(wide * wide).fill(1e9), cz: Array(wide * wide).fill(1e9), todo: [], x: 1e9, z: 1e9, round: 0, seed: this.patches.length * 7919 + 13 }); return this;
  }
  /** `most` cells of each kind are planted now; a jump to another place plants all at once. */
  update(eye: { x: number; z: number }, dt: number, most = 9): void {
    for (const p of this.patches) {
      const { crop: { cell, reach, renew }, wide } = p, x = Math.round(eye.x / cell), z = Math.round(eye.z / cell), jump = Math.abs(x - p.x) > reach || Math.abs(z - p.z) > reach;
      if (x !== p.x || z !== p.z) { p.x = x; p.z = z; for (let j = z - reach; j <= z + reach; j++) for (let i = x - reach; i <= x + reach; i++) { const k = (((j % wide) + wide) % wide) * wide + (((i % wide) + wide) % wide); if (p.cx[k] === i && p.cz[k] === j) continue; p.cx[k] = i; p.cz[k] = j; if (!p.todo.includes(k)) p.todo.push(k); } }
      if (renew) { p.round += (dt / renew) * wide * wide; while (p.round >= 1) { p.round -= 1; p.todo.push((p.seed = (p.seed * 31 + 7) % 999983) % (wide * wide)); } }
      if (!p.todo.length) continue; for (const k of p.todo.splice(0, jump ? p.todo.length : most)) this.plant(p, k);
      p.rows.forEach((r, n) => { r.instanceMatrix.array.set(p.kept[n]); r.count = r.instanceMatrix.count; r.instanceMatrix.needsUpdate = true; const g = r.geometry.attributes.grow; if (g) { g.array.set(p.tall[n]); g.needsUpdate = true; } });
    }
  }
  private plant(p: Patch, k: number): void {
    const { crop, rows } = p, { cell, each } = crop, i = p.cx[k], j = p.cz[k], r = rng((((i * 73856093) ^ (j * 19349663)) >>> 0) % 2147483 + rows.length);
    for (let row = 0; row < rows.length; row++) for (let n = 0; n < each; n++) {
      const kept = p.kept[row];
      const x = (i - 0.5 + r()) * cell, z = (j - 0.5 + r()) * cell, yaw = r() * 6.283, a = (r() - 0.5) * (crop.tilt ?? 0.2), b = (r() - 0.5) * (crop.tilt ?? 0.2), size = crop.size(r, x, z), at = k * each + n, f = crop.form?.(r);
      if (size > 0) { this.m.compose(this.at.set(x, this.ground(x, z) - size * (crop.sunk ?? 0.02), z), this.q.setFromEuler(this.e.set(a, yaw, b)), f ? this.s.set(f[0] * size, f[1] * size, f[2] * size) : this.s.setScalar(size)); this.m.toArray(kept, at * 16); } else kept.fill(0, at * 16, at * 16 + 16);
      p.tall[row][at] = Math.max(0.001, size);
    }
  }
}
