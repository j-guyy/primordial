import * as THREE from 'three/webgpu';
import { cameraPosition, float, mix, positionWorld, smoothstep, texture, time, vec2, vec3, vec4 } from 'three/tsl';
import { damp } from '../core/noise.ts';
import { heaven } from './air.ts';
import { rippleTexture } from './textures.ts';
import { TIDE } from './tide.ts';

export interface Sheet { /** Dark woods stand all round, and the water shows them upside down. */ woods?: boolean; /** Side of the square that is drawn. */ span: number; /** Length of its ripples, in units. */ ripple: number; /** Colour of the light that comes back out of deep water. */ deep: [number, number, number]; /** How high the ripples look, 1 for a breeze on a pond and 0 for a mirror. */ rough?: number; /** Rounded wavelets that cross each other, as on a slow river, instead of a net of fine creases. */ soft?: boolean; /** Within how many units of the lens the mirror fades, so that one can follow an animal under water even from a low angle. */ clear?: number; /** How high the bottom lies at a place. With it, the water thins out towards its edge and has no hard line there. */ bed?: (xz: any) => any }
/** The slope of a few crossing wavelets, each with a direction and a length of its own, so that they never line up. */
const slopes = (p: any, t: any, k: any): any => {
  let x: any = float(0), z: any = float(0); const bend = (p.x.mul(0.31).sin().add(p.y.mul(0.23).sin())).mul(0.9);
  for (const [a, f, v, h] of [[0.3, 1.9, 1.1, 1], [1.25, 2.7, 1.5, 0.7], [-0.6, 4.3, 2.1, 0.5], [2.2, 6.1, 2.6, 0.36], [0.85, 0.55, 0.5, 0.8]]) { const c = p.x.mul(Math.cos(a)).add(p.y.mul(Math.sin(a))).mul(f).add(bend.mul(f * 0.5)).add(t.mul(v)).cos().mul(h); x = x.add(c.mul(Math.cos(a))); z = z.add(c.mul(Math.sin(a))); }
  return (vec3 as any)(x.mul(k).negate(), 1, z.mul(k).negate()).normalize();
};
/**
 * The surface of a pool or a river, from above and from below, at the height of the tide. Looked at along it, it is a mirror of the sky; looked down on,
 * one sees through it to the bottom, whose colour the light of `Air` has already dimmed by all the water in between. It is drawn after everything solid.
 */
export function sheet(o: Sheet, size: number, shape: THREE.BufferGeometry = new THREE.PlaneGeometry(o.span, o.span).rotateX(-Math.PI / 2)): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }), net = rippleTexture(size), p = positionWorld.xz.div(o.ripple), off = positionWorld.sub(cameraPosition), way = off.normalize() as any, far = smoothstep(o.ripple * 90, o.ripple * 8, off.length()), t = time;
  const read = (q: any) => (texture(net, q) as any).level(Math.log2(size) - 5).a, e = 0.02, high = (q: any) => read(q.div(5.1).add(vec2(t.mul(0.011), t.mul(0.007)))).add(read(q.yx.div(3.7).add(vec2(t.mul(-0.009), t.mul(0.012))))), h = high(p), k = float(0.9 * (o.rough ?? 1)).mul(far), creased = (vec3 as any)(high(p.add(vec2(e * 5, 0))).sub(h).mul(k).negate(), 1, high(p.add(vec2(0, e * 5))).sub(h).mul(k).negate()).normalize(), n = o.soft ? slopes(positionWorld.xz.div(o.ripple), t, float(0.17 * (o.rough ?? 1)).mul(far)) : creased;
  const under = cameraPosition.y.lessThan(TIDE.level) as any, face = way.dot(n).abs().clamp(0, 1) as any, back = way.sub(n.mul(way.dot(n).mul(2))) as any, open = heaven((vec3 as any)(back.x, back.y.abs().max(0.02), back.z)), crown = back.x.mul(23).sin().add(back.z.mul(31).sin()).add(back.x.sub(back.z).mul(71).sin().mul(0.6)).mul(0.012).add(0.085), sky = o.woods ? mix(vec3(0.075, 0.085, 0.07), open, smoothstep(crown.sub(0.09), crown.add(0.17), back.y.abs())) : open, mirror = face.oneMinus().pow(5).mul(0.97).mul(o.clear ? smoothstep(o.clear * 0.3, o.clear, off.length()).mul(0.78).add(0.22) : float(1)).add(0.03);
  // From below there is a round window to the sky straight overhead, and a dark mirror all round it.
  const window = smoothstep(0.62, 0.74, face), deep = vec3(...o.deep);
  m.colorNode = vec4(under.select(mix(deep.mul(1.6), heaven((vec3 as any)(way.x, way.y.abs(), way.z)), window.mul(0.6)), mix(deep, sky, mirror.div(mirror.add(0.07)))) as any, 1); m.opacityNode = under.select(mix(float(0.92), float(0.25), window), mirror.add(0.07).min(1).mul(o.bed ? smoothstep(-0.15, 3.4, (TIDE.level as any).sub(o.bed(positionWorld.xz))) : float(1))) as any;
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
