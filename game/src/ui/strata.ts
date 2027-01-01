import * as THREE from 'three/webgpu';
import { float, fwidth, mix, mx_fractal_noise_float, mx_noise_float, positionWorld, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { Quality } from '../core/view.ts';
import { lerp, rng, smooth } from '../core/noise.ts';
import { EELJOINTS, gulchEel, gulchFlock } from '../creature/bear-gulch.ts';
import { Flock } from '../creature/kit.ts';
import { ABOVE, BEHIND, GAPE, HER } from '../game/bear-gulch-story.ts';

/** How long the animals are drawn. */
const LONG = 6.4;
/**
 * The years at Bear Gulch in one shot: limy mud falls on the animal, or on the pair, and presses it flat, sheet upon sheet turns to stone, the sea goes, and a creek cuts a hillside down to them.
 * In front is a cut through the ground. Behind its upper edge lies the floor of the bay, for as long as there is one.
 */
export class Strata {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 600); private part = 0; private cast: Record<string, Flock[]> = {}; private who = 'falcatus'; private fine: number; private two = new THREE.Group(); private floor: THREE.Mesh; private flakes: THREE.InstancedMesh; private seeds: number[][] = [];
  private top = uniform(0); private stone = uniform(0); private land = uniform(0); private shine = uniform(0);
  constructor(private renderer: THREE.WebGPURenderer, quality: Quality, environment: THREE.Texture | null) {
    const high = quality === 'high', s = this.scene; s.environment = environment; s.environmentIntensity = 0.45; const key = new THREE.DirectionalLight(0xfff0d8, 2.4); key.position.set(-5, 12, 9); s.add(key, new THREE.HemisphereLight(0xdff2e8, 0x4a4232, 0.9));
    this.fine = high ? 2 : 1.3; this.floor = this.mud(); this.flakes = this.snow(high ? 420 : 220); s.add(this.cut(), this.floor, this.two, this.flakes);
  }
  private tone(p: any): any { const cloud = mx_fractal_noise_float(p.mul(0.5), 3) as any; return cloud.mul(0.5).add(0.5).clamp(0, 1); }
  /** The cut, with water and later sky above its upper edge. */
  private cut(): THREE.Mesh {
    const m = new THREE.MeshBasicNodeMaterial(), p = positionWorld as any, wide = mx_noise_float((vec3 as any)(p.x.mul(0.035), p.y.mul(0.05), 3)) as any, wob = mx_noise_float((vec3 as any)(p.x.mul(0.5), p.y.mul(2.5), 7)) as any, fine = mx_noise_float(p.mul(vec3(3, 9, 1))) as any, y = p.y.add(wide.mul(0.3)).add(wob.mul(0.02)) as any;
    // Sheets of uneven thickness, each with its own shade. What is too thin to be drawn from afar blends into the next.
    const bed = y.mul(1.5).add(sin(y.mul(0.83) as any).mul(0.5)).add(sin(y.mul(2.9) as any).mul(0.14)) as any, one = bed.floor() as any, own = (sin(one.mul(12.99) as any) as any).mul(43.7).fract() as any, sub = bed.mul(4).floor() as any, leaf = (sin(sub.mul(78.2) as any) as any).mul(91.3).fract() as any, rim = (k: any, w: number): any => { const d = k.fract(), e = (fwidth(k) as any).max(0.001); return smoothstep(float(w).add(e.mul(1.5)), float(w), d).mul(float(w).div(e.add(w))); };
    const joint = smoothstep(0.03, 0.0, p.x.mul(0.2).add(own.mul(7.3)).add((mx_noise_float((vec3 as any)(p.x.mul(0.13), one.mul(3.7), 8)) as any).mul(0.9)).add((mx_noise_float((vec3 as any)(p.y.mul(3), one, 2)) as any).mul(0.03)).fract().sub(0.5).abs()).mul(this.stone as any).mul(smoothstep(0.05, 0.3, mx_noise_float((vec3 as any)(p.x.mul(0.17), one.mul(1.9), 31)) as any)) as any, gap = rim(bed, 0.12).mul(own.mul(0.7).add(0.3)).add(rim(bed.mul(4), 0.1).mul(smoothstep(0.35, 0.8, mx_noise_float((vec3 as any)(p.x.mul(0.22), sub, 5)) as any).mul(0.4))).add(joint.mul(0.6)).clamp(0, 1) as any, shade = own.mul(0.6).add(leaf.mul(0.28)).add(fine.mul(0.16)).add(wide.mul(0.14)).clamp(0, 1) as any;
    const soft = mix(vec3(0.026, 0.026, 0.017), vec3(0.085, 0.079, 0.052), shade) as any, hard = mix(vec3(0.12, 0.098, 0.066), vec3(0.47, 0.405, 0.29), shade) as any; let rock = mix(soft, hard, this.stone as any).mul(mix(vec3(0.84, 0.95, 1.02), vec3(1.14, 1.02, 0.84), leaf)).mul(gap.mul(0.8).oneMinus()) as any;
    // Crushed shells on some of the sheets, and cracks straight across them: without them the cut looked like sawn wood.
    const shells = smoothstep(0.5, 0.62, mx_noise_float((vec3 as any)(p.x.mul(5.5), y.mul(16), 11)) as any).mul(smoothstep(0.62, 0.7, leaf)) as any; rock = mix(rock, rock.mul(1.7).add(0.02), shells.mul(0.8));
    // The pair, seen edge on: a dark line between two sheets.
    const line = smoothstep(0.12, 0.05, p.y.sub(0.02).sub(wob.mul(0.03)).abs()).mul(smoothstep(3.4, 2.7, p.x.abs())).mul(this.shine as any) as any; rock = mix(rock, vec3(0.03, 0.014, 0.007), line); rock = rock.add(vec3(0.8, 0.5, 0.2).mul(smoothstep(0.9, 0.02, p.y.abs())).mul(smoothstep(4.6, 2.6, p.x.abs())).mul(this.shine as any).mul(0.08));
    const L = this.land as any, hill = (this.top as any).add((mx_noise_float((vec3 as any)(p.x.mul(0.045), 1, 9)) as any).mul(3.2).mul(L)).add((mx_noise_float((vec3 as any)(p.x.mul(0.5), 4, 2)) as any).mul(0.18).mul(L)) as any, turf = smoothstep(hill.sub(0.9), hill.sub(0.35), p.y.add(fine.mul(0.2))).mul(L) as any; rock = mix(rock, mix(vec3(0.035, 0.026, 0.014), vec3(0.15, 0.17, 0.04), smoothstep(hill.sub(0.4), hill, p.y)), turf);
    // Above it: green water, and in the end the big sky of Montana over far, grassy hills.
    const water = (mix as any)(vec3(0.012, 0.04, 0.036), vec3(0.075, 0.24, 0.2), smoothstep(-1, 40, p.y.sub((this.top as any).max(0)))) as any, sky = mix(vec3(0.5, 0.66, 0.78), vec3(0.07, 0.2, 0.47), smoothstep(0, 52, p.y)) as any, puff = smoothstep(0.05, 0.5, (mx_fractal_noise_float((vec3 as any)(p.x.mul(0.035), p.y.mul(0.09), 4), 4) as any)).mul(smoothstep(8, 20, p.y)) as any;
    const far = (n: number, h: number, seed: number): any => (this.top as any).add(h).add((mx_noise_float((vec3 as any)(p.x.mul(n), seed, 1)) as any).mul(h * 0.8)).add((mx_noise_float((vec3 as any)(p.x.mul(n * 5), seed, 4)) as any).mul(h * 0.1)); let air = mix(sky, vec3(0.86, 0.86, 0.84), puff.mul(0.85)) as any; air = mix(air, mix(vec3(0.12, 0.19, 0.23), vec3(0.18, 0.26, 0.25), this.tone(p)), smoothstep(0.15, -0.15, p.y.sub(far(0.02, 7, 7)))); air = mix(air, mix(vec3(0.1, 0.13, 0.035), vec3(0.3, 0.26, 0.09), this.tone(p.mul(0.8))), smoothstep(0.1, -0.1, p.y.sub(far(0.035, 3.6, 3))));
    m.colorNode = vec4((mix as any)(rock, mix(water, air, L), (smoothstep as any)((mix as any)(-2.2, -0.03, L), (mix as any)(1.6, 0.03, L), p.y.sub(hill).add(wide.mul(1.6).sub(0.8).mul(L.oneMinus())))), 1); const o = new THREE.Mesh(new THREE.PlaneGeometry(320, 200), m); o.frustumCulled = false; return o;
  }
  /** The floor of the bay, in front of the cut while it is young: the camera looks down on it. */
  private mud(): THREE.Mesh { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, transparent: true }), p = positionWorld as any, n = this.tone(p.mul(1.3)), f = mx_noise_float(p.mul(7)) as any, far = smoothstep(16, 5, p.xz.length()).mul(smoothstep(0.1, 3.4, p.z.add(mx_noise_float(p.mul(0.5)) as any))) as any, mud = (mix as any)(vec3(0.1, 0.096, 0.064), vec3(0.26, 0.24, 0.17), n).mul(f.mul(0.14).add(1)).mul(far) as any; m.colorNode = vec4(mud, 1); m.opacityNode = far; m.depthWrite = false; const o = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), m); o.rotation.x = -Math.PI / 2; o.position.z = 2; return o; }
  private snow(count: number): THREE.InstancedMesh { const r = rng(9), m = new THREE.MeshBasicNodeMaterial({ color: 0xb9b294, transparent: true, opacity: 0.75 }), o = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), m, count); this.seeds = Array.from({ length: count }, () => [r(), r(), r(), r()]); o.frustumCulled = false; return o; }
  /** Whoever is buried this time. */
  private call(id: string): void { this.who = id; if (!this.cast[id]) { const d = this.fine; this.cast[id] = id === 'falcatus' ? [gulchFlock('falcatusmale', 1, d), gulchFlock('falcatus', 1, d)] : id === 'thrinacodus' ? [gulchEel(d)] : [gulchFlock(id, 1, d)]; for (const f of this.cast[id]) { f.room = 0; f.exact.add(0); this.two.add(f.mesh); } } for (const k in this.cast) for (const f of this.cast[k]) f.mesh.visible = k === id; }
  async prepare(id = 'falcatus'): Promise<void> { this.call(id); this.part = 0; this.pose(); await this.renderer.compileAsync(this.scene, this.camera); }
  age(part: number): void { this.part = part; }
  private pose(): void {
    const q = this.part, bury = smooth(0.05, 0.24, q), flat = lerp(1, 0.1, smooth(0.08, 0.3, q)), seen = q < 0.3, pull = smooth(0.24, 0.5, q), out = smooth(0.66, 0.85, q), near = smooth(0.86, 1, q), M = new THREE.Matrix4();
    // They lie on their sides on the mud, she beyond him, as in the slab.
    this.two.visible = this.floor.visible = this.flakes.visible = seen; if (seen) { const yaw = Math.PI / 2, z = 4.4, up = LONG * 0.055; this.two.scale.y = flat; const [one, other] = this.cast[this.who]; if (this.who === 'thrinacodus') { const J = one.spine; for (let i = 0; i < EELJOINTS; i++) { const t = i / (EELJOINTS - 1); J[i].set(4.1 - 8 * t + 0.5 * Math.sin(t * 9), LONG * 0.03, z + 0.9 * Math.sin(t * 7.4 + 0.6) * (0.5 + 0.5 * t)); } one.set(0, J[0], LONG * 1.5, yaw, 0, 0, 0.01, 0.35, 0, LIE * 0.8); } else one.set(0, { x: 0.3, y: up, z }, LONG, yaw, 0, 0.5, 0.02, 0.1, 0.1, LIE); other?.set(0, { x: 0.3 - BEHIND * LONG, y: up + 0.06, z: z - ABOVE * LONG }, LONG * HER, yaw, 0, 2, 0.02, GAPE, -0.06, LIE); this.floor.position.y = lerp(0, LONG * 0.11 * 0.3 + 0.32, bury); (this.floor.material as THREE.MeshStandardNodeMaterial).opacity = smooth(0.3, 0.26, q); this.seeds.forEach(([a, b, c, d], i) => { const t = (b + q * (5 + 3 * d)) % 1; this.flakes.setMatrixAt(i, M.makeScale(0.018 + 0.035 * d * d, 0.018 + 0.03 * d * d, 0.018 + 0.035 * d * d).setPosition((a - 0.5) * 17, lerp(8, 0, t), -3 + c * 13)); }); this.flakes.instanceMatrix.needsUpdate = true; }
    this.top.value = seen && q < 0.24 ? -60 : lerp(lerp(0.4, 34, smooth(0.24, 0.6, q)), 2.2, out); this.stone.value = smooth(0.4, 0.62, q); this.land.value = smooth(0.6, 0.72, q); this.shine.value = smooth(0.28, 0.36, q) * lerp(1, 0.75, pull) + 0.2 * near;
    const tall = innerHeight > innerWidth ? 1.9 : 1, tilt = lerp(0.95, 0.03, smooth(0.16, 0.3, q)), d = lerp(lerp(15 - q * 8, 62, pull), 21, near) * tall, y = lerp(0, lerp(1.5, 0.8, near), pull), z = lerp(3.4, 0, smooth(0.16, 0.3, q)), cam = this.camera, x = lerp(0, 2, pull) * (1 - near); cam.aspect = innerWidth / innerHeight; cam.near = d * 0.02; cam.far = d * 8; cam.position.set(x, y + Math.sin(tilt) * d, z + Math.cos(tilt) * d); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  render(): void { Flock.eye.x = 1e6; this.pose(); this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); }
}
/** Rolled over onto the side. */ const LIE = -Math.PI / 2;
