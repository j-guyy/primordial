import * as THREE from 'three/webgpu';
import { float, hash, instanceIndex, instancedBufferAttribute, mix, smoothstep, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng } from '../core/noise.ts';
import type { Terrain } from './terrain.ts';
import { floc } from './water.ts';

/** Clouds of food: how many, how wide, how high above the mud, and how big and what colour each speck is. */
export interface Feed { count: number; each: number; wide: [number, number]; high: [number, number]; flat: number; speck: number; tint: [number, number, number]; near: number; far: number; /** Only turns up where it is put. */ rare?: boolean; /** Colour of the middle of each speck. Pale if left out. */ core?: [number, number, number] }
export interface Patch { x: number; z: number; r: number; high: number; left: number; wait: number; /** Still gathering, until it is whole. */ young?: boolean }

/** Food too small for even these animals to see one by one: bacteria, algae and crumbs. */
export class Motes {
  readonly sprite: THREE.Sprite; readonly list: Patch[] = []; private at: THREE.InstancedBufferAttribute; private seeds: Float32Array; private pulled: Float32Array; private rand: () => number; private clock = 0; private edge: number; private terrain: Terrain; feed: Feed;
  constructor(terrain: Terrain, feed: Feed, edge: number, rand = rng(31)) {
    this.terrain = terrain; this.feed = feed; this.edge = edge; this.rand = rand; const n = feed.count * feed.each; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.seeds = new Float32Array(n * 4).map(() => rand()); this.pulled = new Float32Array(n);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), a = instancedBufferAttribute(this.at) as any, d = floc(hash(instanceIndex)); m.positionNode = a.xyz; m.scaleNode = float(feed.speck).mul(a.w.mul(0.5).add(0.7)); m.colorNode = vec4(mix(vec3(...feed.tint), vec3(...(feed.core ?? [1, 0.95, 0.62])), smoothstep(0.32, 0, d)), 1); m.opacityNode = smoothstep(0.5, 0.12, d).mul(a.w).mul(0.85);
    this.sprite = new THREE.Sprite(m as any); this.sprite.count = n; this.sprite.frustumCulled = false; for (let i = 0; i < feed.count; i++) this.list.push({ x: 0, z: 0, r: 1, high: 0, left: feed.rare ? 0 : 1, wait: 0 });
  }
  settle(c: Patch, x: number, z: number, near: number, far: number): void { const f = this.feed; for (let k = 0; k < 20; k++) { const a = this.rand() * 6.283, r = lerp(near, far, this.rand()); c.x = x + Math.cos(a) * r; c.z = z + Math.sin(a) * r; if (Math.hypot(c.x, c.z) < this.edge) break; } c.r = lerp(...f.wide, this.rand()); c.high = lerp(...f.high, this.rand()); c.left = 1; c.wait = 0; }
  scatter(x: number, z: number): void { const f = this.feed; if (f.rare) { for (const c of this.list) c.left = 0; return; } this.list.forEach((c, i) => this.settle(c, x, z, i ? f.near * 0.5 : f.near * 0.25, i ? lerp(f.near, f.far, (i + 1) / this.list.length) : f.near * 0.4)); }
  /** A surge has thrown food up here. It takes the patches farthest away. */
  bloom(spots: { x: number; z: number }[], me: { x: number; z: number }): void { const far = [...this.list].sort((a, b) => Math.hypot(b.x - me.x, b.z - me.z) - Math.hypot(a.x - me.x, a.z - me.z)); spots.slice(0, Math.ceil(far.length / 2)).forEach((s, i) => { this.settle(far[i], s.x, s.z, 0, 4); far[i].r = this.feed.wide[1] * 1.25; }); }
  /** Food gathers at this spot, a little at a time, so that it never pops up. */
  put(c: Patch, x: number, z: number, high: number, r = c.r): void { Object.assign(c, { x, z, high, r, left: 0.04, wait: 0, young: true }); }
  height(c: Patch): number { return this.terrain.height(c.x, c.z) + c.high; }
  /** The patch a point is in, or null. */
  inside(p: { x: number; y: number; z: number }): Patch | null { return this.list.find((c) => c.left > 0 && Math.hypot(c.x - p.x, c.z - p.z) < c.r && Math.abs(p.y - this.height(c)) < c.r * this.feed.flat + this.feed.wide[0] * 0.25) ?? null; }
  /** Feeds a mouth at this point. Returns how much went in; a full patch holds 1. `pull` is how far the current of its limbs reaches. */
  update(dt: number, mouth: THREE.Vector3, rate: number, pull: number): number {
    const f = this.feed; this.clock += dt; let fed = 0; const now = this.clock, p = new THREE.Vector3(), here = this.inside(mouth);
    this.list.forEach((c, i) => {
      if (c.young && (c.left += dt * 0.4) >= 1) { c.left = 1; c.young = false; } if (f.rare) { if (Math.hypot(c.x - mouth.x, c.z - mouth.z) > f.far * 1.5) c.left = 0; } else if (c.left <= 0) { c.wait -= dt; if (c.wait <= 0) this.settle(c, mouth.x, mouth.z, f.near, f.far); } if (!f.rare && Math.hypot(c.x - mouth.x, c.z - mouth.z) > f.far * 1.3) this.settle(c, mouth.x, mouth.z, f.far * 0.95, f.far * 1.15);
      if (c === here && rate > 0) { const bite = Math.min(c.left, dt * rate); c.left -= bite; c.young = false; fed += bite; if (c.left <= 0) c.wait = 8 + this.rand() * 8; }
      const y0 = this.height(c), fade = clamp(1.4 - Math.hypot(c.x - mouth.x, c.z - mouth.z) / f.far);
      for (let k = 0; k < f.each; k++) {
        const n = i * f.each + k, s = this.seeds, a = s[n * 4] * 6.283 + now * 0.06 * (s[n * 4 + 1] - 0.5), h = s[n * 4 + 2] * 2 - 1, r = Math.sqrt(s[n * 4 + 1]) * c.r * Math.sqrt(1 - h * h * 0.8); p.set(c.x + Math.cos(a) * r, y0 + h * c.r * f.flat + Math.sin(now * 0.5 + k) * f.speck * 0.6, c.z + Math.sin(a) * r);
        const drawn = c === here && rate > 0 && p.distanceTo(mouth) < pull; this.pulled[n] = damp(this.pulled[n], drawn ? 1 : 0, drawn ? 3.5 : 1.2, dt); p.lerp(mouth, this.pulled[n] * 0.92); this.at.setXYZW(n, p.x, p.y, p.z, (k / f.each < c.left ? 0.8 : 0) * (1 - this.pulled[n] * 0.8) * fade);
      }
    }); this.at.needsUpdate = true; return fed;
  }
}
