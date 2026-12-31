import * as THREE from 'three/webgpu';
import { float, instancedBufferAttribute, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import { clamp, damp, rng } from '../core/noise.ts';
import type { Terrain } from './terrain.ts';
import { HOME } from './bounds.ts';

export interface Cloud { x: number; z: number; r: number; left: number; wait: number; /** How far above the mud it floats, in cm: 0 for one that lies on it. */ high: number }
const EACH = 46;
/** How a kind of food looks, and how thick a layer it makes, in cm. */
export interface Look { dark: [number, number, number]; light: [number, number, number]; tall: number }
const GREEN: Look = { dark: [0.42, 0.62, 0.3], light: [0.95, 0.9, 0.55], tall: 3 };
/** Scraps of dead things on the mud. */
export const SCRAPS: Look = { dark: [0.55, 0.3, 0.12], light: [0.98, 0.66, 0.32], tall: 0.7 };
/** A cloud up in open water is worth this many times one on the mud. */
export const RICH = 2;

/** Patches of stirred-up organic mud and specks, just above the bottom: the food of Pikaia, and of a very young Olenoides. */
export class Drift {
  readonly sprite: THREE.Sprite; readonly list: Cloud[] = []; private at: THREE.InstancedBufferAttribute; private gold: THREE.InstancedBufferAttribute; private seeds: Float32Array; private pulled: Float32Array; private rand = rng(31); /** How many of the clouds float in open water. */ lofty = 0; /** Whether a mouth can get there. */ free: (x: number, z: number) => boolean = () => true; private look: Look; private terrain: Terrain;

  constructor(terrain: Terrain, count: number, look = GREEN) {
    this.terrain = terrain; this.look = look;
    const total = count * EACH; this.at = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.seeds = new Float32Array(total * 4).map(() => this.rand()); this.pulled = new Float32Array(total); this.gold = new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), a = instancedBufferAttribute(this.at) as any, d = uv().sub(0.5).length();
    m.positionNode = a.xyz; m.scaleNode = float(0.075).add(a.w.mul(0.05)); const rich = instancedBufferAttribute(this.gold) as any; m.colorNode = vec4(mix(mix(vec3(...look.dark), vec3(0.95, 0.62, 0.18), rich), mix(vec3(...look.light), vec3(1, 0.8, 0.4), rich), smoothstep(0.3, 0, d)), 1); m.opacityNode = smoothstep(0.5, 0.05, d).mul(a.w);
    this.sprite = new THREE.Sprite(m as any); this.sprite.count = total; this.sprite.frustumCulled = false;
    for (let i = 0; i < count; i++) this.list.push({ x: 0, z: 0, r: 3, left: 1, wait: 0, high: 0 });
  }
  /** The middle of a patch. */
  height(c: Cloud): number { return this.terrain.height(c.x, c.z) + c.high + this.look.tall * 0.4; }
  settle(c: Cloud, x: number, z: number, near: number, far: number): void { for (let k = 0; k < 20; k++) { const a = this.rand() * 6.28, r = near + this.rand() * (far - near); c.x = x + Math.cos(a) * r; c.z = z + Math.sin(a) * r; if (Math.hypot(c.x, c.z) < HOME && this.free(c.x, c.z)) break; } c.r = 2.2 + this.rand() * 1.6; c.left = 1; c.wait = 0; c.high = this.list.indexOf(c) < this.lofty ? 9 + this.rand() * 4 : 0; }
  /** Food stirred up from the mud here by something else. It takes a cloud that is used up or far away. */
  stir(x: number, z: number, player: { x: number; z: number }): boolean {
    const c = this.list.find((c) => c.left <= 0 || Math.hypot(c.x - player.x, c.z - player.z) > 45); if (!c || Math.hypot(x, z) > HOME) return false;
    Object.assign(c, { x, z, r: 2.6, left: 1, wait: 0, high: 0 }); return true;
  }
  scatter(x: number, z: number): void { this.list.forEach((c, i) => this.settle(c, x, z, i === 0 ? 6 : 9, i === 0 ? 8 : 24 + i * 4)); }

  /** Feeds a mouth at this point, if it moves slowly enough. Returns how much food went in. */
  update(dt: number, mouth: THREE.Vector3, rate: number, scale: number): number {
    let fed = 0; const now = performance.now() / 1000, p = new THREE.Vector3();
    this.list.forEach((c, i) => {
      if (c.left <= 0) { c.wait -= dt; if (c.wait <= 0) this.settle(c, mouth.x, mouth.z, 22, 70); }
      if (Math.hypot(c.x - mouth.x, c.z - mouth.z) > 112) this.settle(c, mouth.x, mouth.z, 90, 108); // left behind: too far to be seen, and so is where it turns up
      const floor = this.terrain.height(c.x, c.z), near = Math.hypot(c.x - mouth.x, c.z - mouth.z) < c.r + 0.6 && mouth.y < floor + c.high + 4.5 && mouth.y > floor + c.high - 1.2 && c.left > 0;
      if (near && rate > 0) { const bite = Math.min(c.left, dt * rate); c.left -= bite; fed += c.high ? bite * RICH : bite; if (c.left <= 0) c.wait = 10 + this.rand() * 10; }
      for (let k = 0; k < EACH; k++) {
        const n = i * EACH + k, s = this.seeds, a = s[n * 4] * 6.28 + now * 0.05 * (s[n * 4 + 1] - 0.5), r = Math.sqrt(s[n * 4 + 1]) * c.r; const y = c.high + 0.25 * Math.min(1, this.look.tall) + s[n * 4 + 2] * this.look.tall + Math.sin(now * 0.5 + k) * 0.15;
        p.set(c.x + Math.cos(a) * r + Math.sin(now * 0.3 + k) * 0.2, floor + y, c.z + Math.sin(a) * r);
        const d = p.distanceTo(mouth), pull = near && rate > 0 && d < 1.7 * scale + 0.7; this.pulled[n] = damp(this.pulled[n], pull ? 1 : 0, pull ? 3 : 1.2, dt); p.lerp(mouth, this.pulled[n] * 0.92);
        this.gold.setX(n, c.high ? 1 : 0); this.at.setXYZW(n, p.x, p.y, p.z, (k / EACH < c.left ? 0.75 : 0) * (1 - this.pulled[n] * 0.8) * clamp(1.5 - Math.hypot(c.x - mouth.x, c.z - mouth.z) / 60));
      }
    }); this.at.needsUpdate = this.gold.needsUpdate = true; return fed;
  }
}
