import * as THREE from 'three/webgpu';
import { positionLocal, texture, vec4, attribute } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, smooth } from '../core/noise.ts';
import { mudTexture } from './textures.ts';

/** Something round that keeps the litter off, so that it piles up at its foot. */
export interface Round { x: number; z: number; r: number }
/** What a bit of litter is: a lump of lime mud, a flat flake of it, or a scrap of somebody’s shed skin. */
const KINDS = 3;

/** A lump, rounded by water. `flat` presses it down, `bent` curls its rim up. */
function lump(detail: number, flat: number, bent: number, seed: number): THREE.BufferGeometry {
  const round = new THREE.IcosahedronGeometry(1, detail); round.deleteAttribute('normal'); round.deleteAttribute('uv'); const g = mergeVertices(round), p = g.attributes.position, rand = rng(seed), k = Array.from({ length: 9 }, () => rand() * 6.283), tone = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = 1 + 0.17 * Math.sin(a * 3 + k[0]) + 0.1 * Math.sin(a * 5 + k[1] + y * 2) + 0.09 * Math.sin(y * 5 + k[2] + x * 3); p.setXYZ(i, x * r, y * flat * r + bent * (x * x + z * z) * (0.7 + 0.3 * Math.sin(a * 2 + k[3])), z * r * 0.82); const t = 0.82 + 0.18 * smooth(-0.6, 0.7, y); tone.set([t, t, t], i * 3); }
  g.setAttribute('tone', new THREE.BufferAttribute(tone, 3)); g.computeVertexNormals(); return g;
}

/**
 * Small things that lie about on the lime mud: lumps, flakes and scraps of old skin. They stay where they are in the world, but only those around
 * the player are kept, so a few hundred are enough. Their size follows the size of the player, as each sees other small things.
 */
export class Litter {
  readonly root = new THREE.Group(); private all: THREE.InstancedMesh[]; private ground: (x: number, z: number) => number; private rounds: readonly Round[]; private seeds: number[][] = []; private ladder = 0; private each: number;
  private cell: Float64Array; private low: Float32Array; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private by = new THREE.Vector3(); private tick = 0;
  constructor(ground: (x: number, z: number) => number, rounds: readonly Round[], light: boolean) {
    this.ground = ground; this.rounds = rounds; this.each = light ? 130 : 330; const rand = rng(808), grit = mudTexture(256), d = light ? 2 : 3;
    this.all = [lump(d, 0.62, 0, 3), lump(d, 0.13, 0.12, 5), lump(d, 0.05, 0.3, 8)].map((g, k) => {
      const m = new THREE.MeshStandardNodeMaterial({ roughness: k === 2 ? 0.5 : 0.9, side: THREE.DoubleSide }), own = [[0.47, 0.45, 0.36], [0.56, 0.53, 0.42], [0.36, 0.2, 0.09]][k]; m.colorNode = vec4((attribute('tone', 'vec3') as any).mul((texture(grit, positionLocal.xz.mul(0.11).add(positionLocal.y.mul(0.07))) as any).a.mul(0.9).add(0.5)).mul(new THREE.Vector3(...own) as any), 1);
      const o = new THREE.InstancedMesh(g, m, this.each); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = !light && k < 2; for (let i = 0; i < this.each; i++) { const t = 0.68 + 0.6 * rand(); o.setColorAt(i, new THREE.Color(t, t * (0.96 + 0.07 * rand()), t * (0.9 + 0.12 * rand()))); this.seeds.push([rand(), rand(), rand(), rand() * 6.283, rand()]); } this.root.add(o); return o;
    }); this.cell = new Float64Array(this.each * KINDS).fill(NaN); this.low = new Float32Array(this.each * KINDS);
  }
  update(me: { x: number; z: number }, scale: number): void {
    const step = Math.log(clamp(scale, 0.15, 12)) / Math.log(1.35); if (Math.abs(step - this.ladder) > 0.7 || !this.tick) { this.ladder = Math.round(step); this.cell.fill(NaN); } if (this.tick++ % 2 && this.tick > 4) return;
    const wide = 165 * 1.35 ** this.ladder, { m, q, e, at, by } = this, near = this.rounds.filter((r) => Math.hypot(r.x - me.x, r.z - me.z) < wide * 0.6 + r.r);
    this.all.forEach((o, k) => { for (let i = 0; i < this.each; i++) {
      const n = k * this.each + i, s = this.seeds[n], cx = Math.round((me.x - s[0] * wide) / wide), cz = Math.round((me.z - s[1] * wide) / wide); let x = (cx + s[0]) * wide, z = (cz + s[1]) * wide;
      // It lies in drifts, with bare mud between them.
      const thick = 0.5 + 0.5 * Math.sin(x / (wide * 0.071) + 2.3 * Math.sin(z / (wide * 0.093))) * Math.sin(z / (wide * 0.083) + k); if (s[4] > 0.25 + thick) { m.makeScale(0, 0, 0); o.setMatrixAt(i, m); continue; }
      for (const r of near) { const dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz), out = r.r * 0.97 + wide * 0.006 * s[2]; if (d < out) { x = r.x + (dx / (d || 1)) * out; z = r.z + (dz / (d || 1)) * out; } }
      const key = cx * 100003 + cz; if (this.cell[n] !== key) { this.cell[n] = key; this.low[n] = this.ground(x, z); } const far = Math.hypot(x - me.x, z - me.z), size = wide * (0.0013 + 0.0034 * s[2] ** 3) * (k ? 1.5 : 1) * smooth(wide * 0.5, wide * 0.4, far);
      o.setMatrixAt(i, m.compose(at.set(x, this.low[n] + size * (k ? 0.05 : 0.22), z), q.setFromEuler(e.set((s[4] - 0.5) * 0.5, s[3], (s[2] - 0.5) * 0.5)), by.setScalar(Math.max(size, 1e-5))));
    } o.instanceMatrix.needsUpdate = true; });
  }
}
