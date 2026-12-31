import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, positionGeometry, sin, smoothstep, texture, time, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../core/noise.ts';
import { VENT } from '../game/rhynie-land.ts';
import { SUNLIT, type OpenAir } from './air.ts';
import { maskTexture } from './textures.ts';

/**
 * A still, warm morning at the hot springs of Rhynie, in millimetres. Steam lies low over the wet ground and turns the far stems milky. How thick it lay
 * and the colour of the light are our guess; dry, warm land and ground that never dried out are not (Wellman 2018).
 */
export const RHYNIE_AIR: OpenAir = {
  below: [0.2, 0.17, 0.12], level: [0.62, 0.66, 0.62], above: [0.4, 0.56, 0.74], haze: 0.001, sun: 0xffe3b8, sunlight: 6.4, sky: 0xc2d6e8, bounce: 0x7a6a48, skylight: 0.6, fill: 0.5,
  mirror: [[0.16, 0.13, 0.08], [0.72, 0.74, 0.68], [0.75, 0.95, 1.2]], exposure: 0.95, ripple: 0, shafts: 0, snow: [0.9, 0.88, 0.8], lamp: 0.3,
  air: { zenith: [0.2, 0.36, 0.6], horizon: [0.68, 0.66, 0.56], low: [0.42, 0.4, 0.33], sun: [0.62, 0.7, 0.55], glow: 1, cloud: 0.42, haze: 0.0005, mist: { thick: 0.0013, high: 30, color: [0.74, 0.68, 0.54] }, water: { fade: [0.016, 0.0095, 0.012], color: [0.05, 0.062, 0.04] }, shade: 95, tall: 380 },
};

type N = any;
/**
 * Steam over the hot spring. Each puff rises from the vent, widens, leans with the wind and thins out to nothing before it starts again, and it also thins
 * out where the eye comes close, so none is ever seen to come or go. How much there was is our guess.
 */
export function springSteam(size: number, count = 24): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), r = rng(31), at: number[] = [], how: number[] = []; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = count;
  for (let i = 0; i < count; i++) { const a = r() * Math.PI * 2, d = 46 * Math.sqrt(r()); at.push(VENT.x + Math.cos(a) * d, 104 + 10 * r(), VENT.z + Math.sin(a) * d, (i + r()) / count); how.push(34 + 26 * r(), 190 + 130 * r(), 1 / (17 + 9 * r()), r()); }
  g.setAttribute('puff', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(how), 4));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), A = attribute('puff', 'vec4') as N, B = attribute('how', 'vec4') as N, p = positionGeometry as N, u = time.mul(B.z).add(A.w).fract() as N, wide = B.x.mul(u.mul(2.3).add(0.8)) as N;
  const lift = u.pow(0.8).mul(B.y) as N, middle = A.xyz.add((vec3 as N)(u.mul(u).mul(105).add(sin(time.mul(0.23).add(B.w.mul(20))).mul(9).mul(u)), lift.add(wide.mul(0.75)), u.mul(u).mul(75))) as N, off = (cameraPosition as N).sub(middle) as N, flat = off.xz.length().max(1) as N, right = (vec3 as N)(off.z.div(flat), 0, off.x.negate().div(flat)) as N;
  m.positionNode = middle.add(right.mul(p.x.mul(wide))).add((vec3 as N)(0, p.y.mul(wide).mul(1.25), 0));
  const q = varying(p.xy) as N, age = varying(u) as N, seed = varying(B.w) as N, far = varying(smoothstep(70, 260, off.length())) as N, see = varying(off.normalize().negate()) as N, uv = q.mul(0.17).add(vec2(seed.mul(7), seed.mul(3).sub(age.mul(0.33)))) as N, curl = texture(maskTexture(size), uv) as N, wisp = texture(maskTexture(size), uv.mul(2.3).add(curl.rg.mul(0.12))) as N;
  const body = smoothstep(1, 0.15, q.length().add(curl.r.sub(0.5).mul(0.5))) as N, thick = body.mul(smoothstep(0.25, 0.8, curl.g.mul(0.6).add(wisp.r.mul(0.5)))) as N, sun = see.dot(SUNLIT.way as N).max(0).pow(4) as N;
  m.colorNode = vec4(mix(vec3(0.5, 0.52, 0.51), vec3(0.72, 0.7, 0.65), sun.mul(0.6).add(q.y.mul(0.2)).add(0.3).clamp(0, 1)).mul(mix(float(0.35), float(1), SUNLIT.on)), 1); m.opacityNode = thick.mul(smoothstep(0, 0.16, age)).mul(smoothstep(1, 0.45, age)).mul(far).mul(0.95);
  const mesh = new THREE.Mesh(g, m); mesh.name = 'steam'; mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}
