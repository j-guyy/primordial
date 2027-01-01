import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cross, float, frontFacing, mix, mx_noise_float, normalWorldGeometry, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { clamp } from '../core/noise.ts';
import { parts } from '../core/veil.ts';
import type { P3 } from '../creature/kit.ts';
import { maskTexture, mudTexture } from './textures.ts';

/** The roots of the first forest: each a cord that thins to a closed tip, with bark that runs along it. The bark of these roots is not known, so that is ours. */
const TAU = Math.PI * 2;
/** Collects cords into one shape. `run` is how far along a root a point lies, and `turn` how far round it. */
export class Cords {
  private p: number[] = []; private n: number[] = []; private a: number[] = []; private index: number[] = []; private made = 0; private tubes: [number, number, number][] = [];
  /** The cut faces where cords pass through the plane z = 0. `cord.x` is 0 in the heart and 1 at the bark. */
  faces(): THREE.BufferGeometry {
    const p: number[] = [], a: number[] = [], n: number[] = [], P = this.p; for (const [from, steps, sides] of this.tubes) { const ring: [number, number][] = []; for (let i = 0; i < sides; i++) for (let j = 0; j < steps; j++) { const q = (from + j * (sides + 1) + i) * 3, w = q + (sides + 1) * 3; if (P[q + 2] <= 0 && P[w + 2] > 0) { const k = -P[q + 2] / (P[w + 2] - P[q + 2]); ring.push([P[q] + (P[w] - P[q]) * k, P[q + 1] + (P[w + 1] - P[q + 1]) * k]); break; } } if (ring.length < sides) continue; const x = ring.reduce((s, c) => s + c[0], 0) / sides, y = ring.reduce((s, c) => s + c[1], 0) / sides; ring.forEach((c, i) => { const d = ring[(i + 1) % sides]; p.push(x, y, 0, ...c, 0, ...d, 0); a.push(0, i, 0, 1, i, 0, 1, i, 0); n.push(0, 0, 1, 0, 0, 1, 0, 0, 1); }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('cord', new THREE.Float32BufferAttribute(a, 3)); return g;
  }
  add(points: P3[], r: (u: number) => number, steps: number, sides: number, unit = 1, /** The end at 0 is closed too. */ both = false): this {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), long = c.getLength(), T = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), from = this.p.length / 3, seed = this.made++ * 2.7; this.tubes.push([from, steps, sides]);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, at = c.getPoint(t); c.getTangent(t, T); side.set(T.z, 0, -T.x).normalize(); up.crossVectors(T, side).normalize(); if (up.y < 0) up.negate(); const run = (t * long) / unit, tip = clamp((1 - t) / 0.14), foot = both ? clamp(t / 0.08) : 1, R = r(t) * Math.sqrt(1 - (1 - tip) ** 2) * Math.sqrt(1 - (1 - foot) ** 2);
      for (let i = 0; i <= sides; i++) { const b = (i / sides) * TAU, lump = 1 + 0.07 * Math.sin(b * 3 + seed + run * 0.05) + 0.05 * Math.sin(b * 5 - run * 0.11 + seed) + 0.06 * Math.sin(run * 0.23 + seed), x = Math.cos(b), y = Math.sin(b); this.p.push(at.x + (side.x * x + up.x * y) * R * lump, at.y + (side.y * x + up.y * y) * R * lump, at.z + (side.z * x + up.z * y) * R * lump); this.n.push(side.x * x + up.x * y, side.y * x + up.y * y, side.z * x + up.z * y); this.a.push(run + seed * 31, b / TAU, r(t) / unit); if (i < sides && j < steps) { const q = from + j * (sides + 1) + i; this.index.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1); } }
    } return this;
  }
  shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('cord', new THREE.Float32BufferAttribute(this.a, 3));
    // The way round must agree with the normals, or the inside would count as the outside.
    const [a, b, c] = this.index.slice(0, 3).map((i) => new THREE.Vector3().fromArray(this.p, i * 3)), n = new THREE.Vector3().fromArray(this.n, this.index[0] * 3); if (b.sub(a).cross(c.sub(a)).dot(n) < 0) for (let i = 0; i < this.index.length; i += 3) [this.index[i + 1], this.index[i + 2]] = [this.index[i + 2], this.index[i + 1]];
    g.setIndex(this.index); return g;
  }
}
/** Bark of a root: long strands with dark cracks between them, warm where it is rubbed and green on top. `cut` shows pale wood where a root is cut through. */
export function rootBark(size: number, cut = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.84, side: THREE.DoubleSide }), c = attribute('cord', 'vec3') as any, N = mudTexture(size), run = c.x, turn = c.y, n = normalWorldGeometry as any, near = cut ? float(1) : smoothstep(600, 80, (positionWorld as any).sub(cameraPosition).length()) as any;
  const one = texture(N, vec2(turn.mul(2).add(run.mul(0.002)), run.div(150))) as any, two = texture(N, vec2(turn.mul(7), run.div(120))) as any, patch = texture(maskTexture(size), vec2(turn, run.div(90))) as any, v = (cut ? turn.mul(26).add((mx_noise_float(vec2(run.div(55), turn.mul(4)) as any) as any).mul(2.2)) : turn.mul(13).add(patch.a.sub(0.5).mul(3.2)).add(one.r.sub(0.5).mul(0.7))) as any, rib = v.fract().sub(0.5), crack = smoothstep(0.26, 0.48, rib.abs()).mul(smoothstep(0.3, 0.62, cut ? (mx_noise_float(vec2(run.div(30), turn.mul(9)) as any) as any).add(0.45) : texture(maskTexture(size), vec2(turn.mul(3), run.div(70))).r)), tone = one.a.mul(0.5).add(two.a.mul(0.5));
  let k: any = mix(vec3(0.1, 0.065, 0.04), vec3(0.42, 0.3, 0.185), smoothstep(0.25, 0.85, tone)); k = mix(k, vec3(0.34, 0.155, 0.075).mul(tone.add(0.45)), smoothstep(0.5, 0.68, patch.g).mul(0.55)); k = mix(k, vec3(0.125, 0.165, 0.045).mul(tone.add(0.5)), smoothstep(0.5, 0.64, patch.r).mul(smoothstep(0.2, 0.8, n.y)).mul(cut ? 0.25 : 0.7)); k = mix(k, vec3(0.035, 0.022, 0.014), crack.mul(near).mul(0.8));
  const bend = n.add(cross(n, vec3(0, 1, 0)).mul(rib.mul(TAU).sin().mul(0.45).add(two.x.sub(0.5).mul(0.9)).mul(near))).add((vec3 as any)(two.y.sub(0.5), one.y.sub(0.5), two.x.sub(0.5)).mul(near).mul(0.7)).normalize(); let face: any = bend;
  if (cut) { const inside = (frontFacing as any).not(); k = (inside as any).select(vec3(0.3, 0.19, 0.1).mul(two.a.mul(0.2).add(0.8)), k); face = (inside as any).select(vec3(0, 0.3, 0.954), bend); m.emissiveNode = (inside as any).select(vec3(0.05, 0.03, 0.015), k.mul(0.05)); } else m.emissiveNode = k.mul(0.06);
  m.colorNode = vec4(k, 1); m.normalNode = cameraViewMatrix.mul(vec4(face, 0)).xyz.normalize(); if (!cut) parts(m); return m;
}
