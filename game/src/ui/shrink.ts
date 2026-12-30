import * as THREE from 'three/webgpu';
import { cameraViewMatrix, float, mix, mx_noise_float, normalWorldGeometry, positionWorld, screenUV, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { View, type Quality } from '../core/view.ts';
import { Flock } from '../creature/kit.ts';
import { noise2, rng, smooth } from '../core/noise.ts';
import { $ } from './hud.ts';

/** Seconds the fall takes, and how far off the camera starts, in mm. */
const LAST = 12, FAR = 150, STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORDS: [number, string][] = [[0, 'We are not there yet. This is the tip of a finger.'], [3.4, 'These are grains of sand, about half a millimetre wide.'], [6.2, 'And this is how big you are.'], [8.4, 'At this size water feels as thick as syrup, and everything is quick. We have slowed time down to about a tenth, so that you can follow it.']];

/** The last part of the way down for animals about as small as a grain of sand: past a fingertip and the sand on it, down to the animal itself. One unit is a millimetre. */
export class Shrink {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(36, 1, 0.01, 900); private view: View | null = null; private built = false; private body: Flock | null = null; private length = 1; private time = 0; private said = -1; private done: (() => void) | null = null; private wide = uniform(100); private water = [uniform(new THREE.Color()), uniform(new THREE.Color())];
  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private environment: () => THREE.Texture | null) { $('past').onclick = () => this.finish(); addEventListener('keydown', (e) => { if (this.running && e.code === 'Escape') this.finish(); }); }
  get running(): boolean { return !!this.done; }

  private build(): void {
    const s = this.scene; s.environment = this.environment(); s.environmentIntensity = 0.75; s.backgroundNode = vec4(mix(this.water[0] as any, this.water[1] as any, smoothstep(0.05, 0.95, screenUV.y) as any) as any, 1); this.built = true;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.1); sun.position.set(-9, 14, 7); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.radius = 3; const c = sun.shadow.camera; c.left = c.bottom = -4; c.right = c.top = 4; c.near = 1; c.far = 40; sun.shadow.normalBias = 0.01; s.add(sun, new THREE.HemisphereLight(0xcfe8c8, 0x7a4632, 0.75));
    // The finger lies on its back, so the pad is on top, with its ridges running in loops.
    const skin = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.4 }), p = positionWorld as any, bend: any = mx_noise_float(p.mul(0.22)).mul(1.1).add(mx_noise_float(p.mul(0.7)).mul(0.18)) as any;
    const loop = (q: any) => { const x = q.x.mul(1.25), z = q.z.add(1.5), r = (x.mul(x).add(z.mul(z).mul(0.55)).sqrt() as any).add(bend); return sin(r.mul(6.283 / 0.48)); }, e = 0.03, height = (q: any) => mix(float(0.75), smoothstep(-0.75, 0.35, loop(q)), smoothstep(19, 8, q.z.add(mx_noise_float(q.mul(0.3)).mul(4)))), h = height(p), dx = height(p.add(vec3(e, 0, 0))).sub(h), dz = height(p.add(vec3(0, 0, e))).sub(h), pores = smoothstep(0.52, 0.75, mx_noise_float(p.mul(4.2)) as any), cells = mx_noise_float(p.mul(19)).mul(0.5).add(mx_noise_float(p.mul(47)).mul(0.3)) as any, up = smoothstep(0.2, 0.75, normalWorldGeometry.y);
    skin.colorNode = vec4(mix(vec3(0.6, 0.235, 0.15), vec3(0.78, 0.39, 0.27), h.mul(up).add(float(1).sub(up).mul(0.6))).mul(cells.mul(0.22).add(1)).mul(pores.mul(-0.25).add(1)), 1); skin.emissiveNode = vec3(0.12, 0.022, 0.01).mul(float(1).sub(normalWorldGeometry.y.abs()).pow(2)).add(vec3(0.05, 0.01, 0.005));
    const fine = vec3(mx_noise_float(p.mul(31)), 0, mx_noise_float(p.mul(31).add(9))).mul(0.22) as any; skin.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(dx, 0, dz).mul(up).mul(-1.7)).add(fine).normalize(), 0)).xyz.normalize();
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(8.2, 90, 48, 96), skin); finger.rotation.x = Math.PI / 2; finger.scale.set(1, 1, 0.86); finger.position.set(0, -8.2 * 0.86, 46 - 5); finger.receiveShadow = true; const shape = finger.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < shape.count; i++) { const along = 53.2 + shape.getY(i), k = 1 - 0.13 * smooth(16, 0, along) + 0.07 * Math.sin(Math.min(Math.PI, along / 26 * Math.PI)) + 0.1 * smooth(30, 60, along); shape.setX(i, shape.getX(i) * k); shape.setZ(i, shape.getZ(i) * (1 + (k - 1) * 0.3)); } finger.geometry.computeVertexNormals(); s.add(finger);
    // Quartz, rounded by the waves and frosted.
    const rand = rng(12), lift = (x: number) => 8.2 * 0.86 * (Math.sqrt(1 - (x / 8.2) ** 2) - 1), spots: [number, number, number][] = [[1.15, -0.45, 0.52], [-0.95, 0.55, 0.46], [-0.75, -0.85, 0.55], [0.6, -1.05, 0.5]]; for (let i = 0; i < 60; i++) { const a = rand() * 6.283, r = 1.7 + rand() ** 0.7 * 4.6; spots.push([Math.cos(a) * r, Math.sin(a) * r * 1.1 + 0.4, 0.34 + rand() * 0.34]); }
    for (let k = 0; k < 4; k++) {
      const g = mergeVertices(new THREE.IcosahedronGeometry(0.5, 9).deleteAttribute('uv').deleteAttribute('normal') as THREE.BufferGeometry), q = g.attributes.position as THREE.BufferAttribute, faces = Array.from({ length: 11 }, () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()), v = new THREE.Vector3();
      for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); let r = 0.62; for (const f of faces) { const d = v.dot(f); if (d > 0.05) r = Math.min(r, 0.4 / d); } r *= 0.96 + 0.09 * noise2(v.x * 6 + 20 + k * 9, v.y * 6 + v.z * 5 + 20, 9); q.setXYZ(i, v.x * r, v.y * r * 0.8, v.z * r); } g.computeVertexNormals();
      const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 }), tone = [[0.62, 0.5, 0.33], [0.72, 0.69, 0.6], [0.5, 0.31, 0.17], [0.58, 0.6, 0.55]][k], n = mx_noise_float(p.mul(3.1).add(k)) as any, frost = mx_noise_float(p.mul(26)) as any; m.colorNode = vec4(vec3(...(tone as [number, number, number])).mul(n.mul(0.4).add(frost.mul(0.16)).add(0.92)), 1); m.roughnessNode = float(0.34).add(frost.mul(0.3)); m.emissiveNode = vec3(...(tone as [number, number, number])).mul(0.07);
      const mine = spots.filter((_, i) => i % 4 === k), mesh = new THREE.InstancedMesh(g, m, mine.length), o = new THREE.Object3D(); mine.forEach(([x, z, d], i) => { o.position.set(x, lift(x) + d * 0.31, z); o.rotation.set((rand() - 0.5) * 0.7, rand() * 6.28, (rand() - 0.5) * 0.7); o.scale.setScalar(d); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; s.add(mesh);
    }
  }

  /** Makes everything ready to draw. `body` is the animal, and `length` its length in mm. */
  async prepare(body: Flock, length: number, water: [string, string]): Promise<void> {
    this.water[0].value.set(water[0]); this.water[1].value.set(water[1]); if (!this.built) this.build(); if (this.body) { this.body.mesh.removeFromParent(); this.body.mesh.geometry.dispose(); } this.body = body; this.length = length; this.scene.add(body.mesh); $('past-water').style.background = `linear-gradient(${water.join(', ')})`; this.set(0); await this.renderer.compileAsync(this.scene, this.camera);
  }
  /** Resolves at the moment the sea should appear. */
  play(): Promise<void> { this.time = 0; this.said = -1; document.body.classList.add('shrinking'); $('past').focus({ preventScroll: true }); return new Promise((r) => { this.done = r; }); }
  private finish(): void { const done = this.done; if (!done) return; this.done = null; const w = $('past-water').style; w.transition = 'none'; w.opacity = '1'; requestAnimationFrame(() => { document.body.classList.remove('shrinking'); w.transition = 'opacity 1.1s'; w.opacity = '0'; }); done(); }

  /** Puts the camera where it belongs at this moment. */
  set(time: number): void {
    this.time = time; const w = innerWidth, h = innerHeight, cam = this.camera, L = this.length, near = L * (w < h ? 5.6 : 3.7), part = STEADY ? [0.02, 0.62, 1, 1][Math.max(0, this.said)] : smooth(0.6, LAST - 3, time) * 0.94 + smooth(0, LAST, time) * 0.06, d = FAR * (near / FAR) ** part, tilt = 1.08 - 0.62 * smooth(0.45, 1, part), turn = 0.25 + part * 0.75; cam.aspect = w / h; cam.near = d * 0.03; cam.far = d * 6 + 120;
    const on = L * 0.17; cam.position.set(Math.sin(turn) * Math.cos(tilt) * d, on + Math.sin(tilt) * d, Math.cos(turn) * Math.cos(tilt) * d); cam.lookAt(0, on, 0); cam.updateProjectionMatrix(); this.wide.value = d; Flock.eye.x = 1e6; this.body!.set(0, { x: 0, y: L * 0.17, z: 0 }, L, 0.75, 0.04, time * 3.4, 0.6, 0, 0.03 * Math.sin(time)); if (this.view) { this.view.focus.value = d; this.view.scale.value = Math.max(0.02, d / 14); }
    $('past-water').style.transition = 'none'; $('past-water').style.opacity = String(Math.max(1 - smooth(0, 0.7, time), smooth(LAST - 0.6, LAST, time)));
  }
  update(dt: number): void {
    if (!this.running) return; const t = this.time + dt, n = WORDS.filter(([at]) => at <= t).length - 1; if (n !== this.said) { this.said = n; const el = $('past-words'); el.classList.remove('on'); void el.offsetWidth; el.textContent = WORDS[n][1]; el.classList.add('on'); } this.set(t); if (t >= LAST) this.finish();
  }
  render(): void { this.view ??= new View(this.renderer, this.scene, this.camera, this.quality); this.view.render(); }
}
