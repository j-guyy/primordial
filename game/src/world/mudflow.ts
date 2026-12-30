import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cross, exp, float, instancedBufferAttribute, mix, mx_noise_float, output, positionGeometry, positionWorld, smoothstep, uniform, uv, varying, vec3, vec4, sin } from 'three/tsl';
import { waterColor } from './water.ts';
import { rng } from '../core/noise.ts';

type Tone = [number, number, number];
/** The colours of the mud: in the creases, on the lobes, the light inside it, and the loose cloud. */
export interface Tones { fold: Tone; lobe: Tone; glow: Tone; dust: [Tone, Tone]; /** A loose cloud of stirred-up mud and not a thick slurry: finer billows, less shade, a foot lost in the haze. */ loose?: boolean }
const SLURRY: Tones = { fold: [0.03, 0.022, 0.014], lobe: [0.34, 0.25, 0.155], glow: [0.3, 0.2, 0.11], dust: [[0.1, 0.075, 0.048], [0.24, 0.18, 0.115]] };

/**
 * The front of a mud-rich slurry that broke loose from the escarpment: a rolling, billowing wall. Slope failure at the
 * Cathedral Escarpment carried the Burgess Shale animals (Gaines, 2014). Its height and speed here are guesses.
 */
export class Mudflow {
  readonly group = new THREE.Group(); private clock = uniform(0); private size = uniform(1);

  constructor(detail: number, tones: Tones = SLURRY) {
    // The profile from foot to crest to the cloud trailing behind, as [forwards, up] in units of its height.
    const nose: [number, number][] = [[-0.12, -0.2], [0.02, -0.02], [0.13, 0.1], [0.15, 0.24], [0.08, 0.42], [-0.02, 0.58], [-0.16, 0.76], [-0.42, 0.93], [-0.9, 1.03], [-1.8, 1.12], [-3.2, 1.2]];
    const curve = new THREE.CatmullRomCurve3(nose.map(([z, y]) => new THREE.Vector3(0, y, z))), nu = Math.round(230 * detail), nv = Math.round(64 * detail), pos: number[] = [], out: number[] = [], idx: number[] = [];
    const p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) { curve.getPoint(j / nv, p); curve.getTangent(j / nv, t); for (let i = 0; i <= nu; i++) { const f = (i / nu) * 2 - 1, x = Math.sign(f) * Math.abs(f) ** 1.6 * 6.5; // finer in the middle, where the player looks
      pos.push(x, p.y, p.z - x * x * 0.018); out.push(0, -t.z, t.y); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3)); g.setIndex(idx);

    const T = this.clock, n = attribute('normal', 'vec3') as any, g0 = positionGeometry as any;
    // Rounded lobes with sharp creases between them, rolling up and over the front.
    const lobes = (q: any) => { const w = q.mul(vec3(1, 1, 0.8)).add(vec3(0, T.mul(-0.55), T.mul(0.16))); return (mx_noise_float(w.mul(3.1)) as any).abs().mul(0.62).add((mx_noise_float(w.mul(7.3).add(4)) as any).abs().mul(0.27)).add((mx_noise_float(w.mul(16).add(vec3(9, T.mul(-0.6), 2))) as any).abs().mul(0.11)).add(tones.loose ? (mx_noise_float(w.mul(37).add(vec3(3, T.mul(-0.7), 5))) as any).abs().mul(0.09) : float(0)); };
    // The shape is worked out at the corners of the mesh, and the light on it again at every pixel, so that small lobes stay round.
    const amp = 0.42, side = vec3(1, 0, 0), e = 0.012, at0 = varying(g0) as any, out0 = (varying(n) as any).normalize(), up = (cross(out0, side) as any).normalize();
    const h = lobes(g0), hc = (lobes(at0) as any).toVar(), hx = lobes(at0.add(side.mul(e))), hy = lobes(at0.add(up.mul(e)));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, side: THREE.DoubleSide });
    m.positionNode = g0.add(n.mul(h.mul(amp)));
    const steep = (tones.loose ? 0.5 : 1) * amp / e, bent = out0.sub(side.mul(hx.sub(hc).mul(steep))).sub(up.mul(hy.sub(hc).mul(steep))), deep = hc;
    const face = cameraViewMatrix.mul(vec4(bent.normalize(), 0)).xyz.normalize(); m.normalNode = face;
    const grain = (mx_noise_float(positionWorld.div(this.size.mul(3.2)).add(vec3(0, T.mul(-1.3), 0))) as any).mul(0.12);
    m.colorNode = vec4(mix(vec3(...tones.fold), vec3(...tones.lobe), smoothstep(0.02, 0.42, deep.add(grain))), 1);
    m.emissiveNode = (m.colorNode as any).rgb.mul(vec3(...tones.glow)); // light scattered about inside the cloud
    // Dense and pale against the water, so it shows from further off than an animal would.
    m.fog = false; const away = (positionWorld as any).sub(cameraPosition), far = away.length(); m.outputNode = vec4(mix((output as any).rgb, waterColor(away.div(far).y), float(1).sub(exp(far.mul(-0.003).mul(48).div(this.size).mul(tones.loose ? mix(float(4.5), float(1), smoothstep(-0.05, 0.5, at0.y)) : float(1))))), 1);
    const wall = new THREE.Mesh(g, m); wall.frustumCulled = false; this.group.add(wall);

    // Loose cloud thrown out ahead, which hides the hard edge where the wall meets the floor.
    const count = Math.round(150 * detail), r = rng(31), seeds = new Float32Array(count * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = r();
    const s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4)) as any, age = T.mul(s.w.mul(0.25).add(0.3)).add(s.x.mul(17)).fract();
    const c = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const at = (vec3 as any)(s.x.sub(0.5).mul(7.5), s.y.mul(0.16).add(age.mul(s.z.mul(0.3).add(0.05))), age.mul(0.5).add(0.02)).toVar();
    c.positionNode = (vec3 as any)(at.x, at.y, at.z.sub(at.x.mul(at.x).mul(0.018))); c.scaleNode = age.mul(0.42).add(0.12);
    const d = uv().sub(0.5).length(), near = positionWorld.sub(cameraPosition).length().div(this.size);
    c.colorNode = vec4(mix(vec3(...tones.dust[0]), vec3(...tones.dust[1]), s.y), 1);
    c.opacityNode = smoothstep(0.5, 0, d).pow(1.4).mul(sin(age.mul(3.1416))).mul(0.75).mul(smoothstep(0.03, 0.25, near));
    const cloud = new THREE.Sprite(c as any); cloud.count = count; cloud.frustumCulled = false; cloud.renderOrder = 3; this.group.add(cloud);
    this.group.visible = false;
  }

  /** `x, z` is the point where the front crosses the animal's path; it moves along `heading`. */
  set(dt: number, x: number, y: number, z: number, heading: number, height: number, speed = 1): void {
    this.clock.value += dt * speed; this.size.value = height; this.group.position.set(x, y, z); this.group.rotation.y = heading; this.group.scale.setScalar(height); this.group.visible = true;
  }
}
