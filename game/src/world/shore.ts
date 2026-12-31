import * as THREE from 'three/webgpu';
import { cameraPosition, float, mix, positionWorld, smoothstep, texture, time, vec2, vec3, vec4 } from 'three/tsl';
import { damp } from '../core/noise.ts';
import { heaven } from './air.ts';
import { rippleTexture } from './textures.ts';
import { TIDE } from './tide.ts';

export interface Sheet { /** Side of the square that is drawn. */ span: number; /** Length of its ripples, in units. */ ripple: number; /** Colour of the light that comes back out of deep water. */ deep: [number, number, number]; /** How high the ripples look, 1 for a breeze on a pond and 0 for a mirror. */ rough?: number }
/**
 * The surface of a pool or a river, from above and from below, at the height of the tide. Looked at along it, it is a mirror of the sky; looked down on,
 * one sees through it to the bottom, whose colour the light of `Air` has already dimmed by all the water in between. It is drawn after everything solid.
 */
export function sheet(o: Sheet, size: number, shape: THREE.BufferGeometry = new THREE.PlaneGeometry(o.span, o.span).rotateX(-Math.PI / 2)): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }), net = rippleTexture(size), p = positionWorld.xz.div(o.ripple), off = positionWorld.sub(cameraPosition), way = off.normalize() as any, far = smoothstep(o.ripple * 90, o.ripple * 8, off.length()), t = time;
  const read = (q: any) => (texture(net, q) as any).level(Math.log2(size) - 5).a, e = 0.02, high = (q: any) => read(q.div(5.1).add(vec2(t.mul(0.011), t.mul(0.007)))).add(read(q.yx.div(3.7).add(vec2(t.mul(-0.009), t.mul(0.012))))), h = high(p), k = float(0.9 * (o.rough ?? 1)).mul(far), n = (vec3 as any)(high(p.add(vec2(e * 5, 0))).sub(h).mul(k).negate(), 1, high(p.add(vec2(0, e * 5))).sub(h).mul(k).negate()).normalize();
  const under = cameraPosition.y.lessThan(TIDE.level) as any, face = way.dot(n).abs().clamp(0, 1) as any, back = way.sub(n.mul(way.dot(n).mul(2))) as any, sky = heaven((vec3 as any)(back.x, back.y.abs().max(0.02), back.z)), mirror = face.oneMinus().pow(5).mul(0.97).add(0.03);
  // From below there is a round window to the sky straight overhead, and a dark mirror all round it.
  const window = smoothstep(0.62, 0.74, face), deep = vec3(...o.deep);
  m.colorNode = vec4(under.select(mix(deep.mul(1.6), heaven((vec3 as any)(way.x, way.y.abs(), way.z)), window.mul(0.6)), mix(deep, sky, mirror.div(mirror.add(0.07)))) as any, 1); m.opacityNode = under.select(mix(float(0.92), float(0.25), window), mirror.add(0.07).min(1)) as any;
  const s = new THREE.Mesh(shape, m); s.frustumCulled = false; s.renderOrder = 1; return s;
}

export type Zone = 'under' | 'wading' | 'dry';
/** How high the water stands, for the rules, the light and the surface at once. */
export class Tide {
  /** Where it is going, and how fast it gets there, per second. */ goal: number; rate = 0.4; readonly mesh: THREE.Mesh | null; private ground: { height(x: number, z: number): number };
  constructor(ground: { height(x: number, z: number): number }, level: number, mesh: THREE.Mesh | null = null) { this.ground = ground; this.goal = level; this.mesh = mesh; this.set(level); }
  get level(): number { return TIDE.level.value; }
  set(level: number): void { this.goal = level; TIDE.level.value = level; if (this.mesh) this.mesh.position.y = level; }
  update(dt: number): void { TIDE.level.value = damp(TIDE.level.value, this.goal, this.rate, dt); if (this.mesh) this.mesh.position.y = TIDE.level.value; }
  /** How deep the water is here, below 0 on dry land. */
  depth(x: number, z: number): number { return this.level - this.ground.height(x, z); }
  /** For an animal whose back is this high above its feet. */
  zone(x: number, z: number, tall: number): Zone { const d = this.depth(x, z); return d <= tall * 0.08 ? 'dry' : d < tall ? 'wading' : 'under'; }
}
