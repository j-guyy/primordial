import * as THREE from 'three/webgpu';
import { float, exp, fog, mix, mx_noise_float, positionView, positionWorld, screenUV, smoothstep, vec3, vec4 } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import { fbm, lerp, rng, smooth } from '../core/noise.ts';
import { horn, lily, mossy, plump, thicket, valve } from '../world/ohio.ts';

const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
interface Crop { mesh: THREE.InstancedMesh; spots: { x: number; y: number; z: number; size: number; turn: number; tip: number; at: number }[]; quick: number }
/** Life multiplies: a bare sea floor that fills with moss animals, corals, sea lilies and shells while millions of years go by. */
export class Flourish {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(36, 1, 0.5, 700); private view: View | null = null; private crops: Crop[] = []; private o = new THREE.Object3D(); private built = false;
  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private environment: () => THREE.Texture | null) {}

  private ground(x: number, z: number): number { return (fbm(x / 60 + 40, z / 60 + 40, 4, 11) - 0.5) * 9; }
  private build(): void {
    this.built = true; const s = this.scene, high = this.quality === 'high', fine = high ? 1 : 0.6, tex = high ? 512 : 256, rand = rng(1846); s.environment = this.environment(); s.environmentIntensity = 0.6;
    const deep = vec3(0.03, 0.13, 0.125), bright = vec3(0.2, 0.52, 0.45); s.backgroundNode = vec4(mix(bright, deep, smoothstep(0.02, 0.62, screenUV.y)), 1); s.fogNode = fog(mix(bright, deep, smoothstep(0.02, 0.62, screenUV.y)), float(1).sub(exp((positionView as any).length().mul(-0.0068))));
    const sun = new THREE.DirectionalLight(0xfff0cf, 3.4); sun.position.set(-60, 130, 40); sun.castShadow = true; sun.shadow.mapSize.setScalar(high ? 2048 : 1024); sun.shadow.radius = 4; sun.shadow.normalBias = 0.3; const c = sun.shadow.camera; c.left = c.bottom = -120; c.right = c.top = 120; c.near = 10; c.far = 320; s.add(sun, new THREE.HemisphereLight(0x9adfcf, 0x80714f, 0.9));
    const mud = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), p = positionWorld as any, g = new THREE.PlaneGeometry(900, 900, 180, 180).rotateX(-Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, this.ground(q.getX(i), q.getZ(i))); g.computeVertexNormals();
    mud.colorNode = vec4(mix(vec3(0.17, 0.15, 0.115), vec3(0.33, 0.3, 0.23), (mx_noise_float(p.mul(0.06)) as any).mul(0.5).add((mx_noise_float(p.mul(0.7)) as any).mul(0.25)).add(0.5)), 1); const floor = new THREE.Mesh(g, mud); floor.receiveShadow = true; s.add(floor);

    /** `from` and `till`: when the first and the last of them appear, 0 to 1. */
    const crop = (shape: THREE.BufferGeometry, material: THREE.Material, count: number, size: [number, number], from: number, till: number, near: number, sink = 0, tip = 0, quick = 0.12) => {
      const n = Math.round(count * (high ? 1 : 0.6)), mesh = new THREE.InstancedMesh(shape, material, n), spots: Crop['spots'] = []; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      for (let i = 0; i < n; i++) { let x = 0, z = 0; do { x = (rand() - 0.5) * 300; z = 40 - rand() * 270; } while (Math.hypot(x, z - 62) < near || (Math.abs(x) < near * 0.42 && z > -10)); const k = lerp(size[0], size[1], rand()); spots.push({ x, y: this.ground(x, z) - sink * k, z, size: k, turn: rand() * 6.28, tip: (rand() - 0.5) * tip + (tip > 0.3 && rand() < 0.35 ? Math.PI : 0), at: lerp(from, till, rand() ** 0.8) }); }
      this.crops.push({ mesh, spots, quick }); s.add(mesh);
    };
    const bone = (colour: number) => new THREE.MeshPhysicalNodeMaterial({ color: colour, roughness: 0.55, clearcoat: 0.3, side: THREE.DoubleSide }), painted = () => new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    // The colours of the moss animals differ a little from bush to bush through a value that the sea gives each of them.
    const seeded = (g: THREE.BufferGeometry, v: number) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a[i * 4 + 3] = v; g.setAttribute('root', new THREE.BufferAttribute(a, 4)); return g; };
    crop(plump(), bone(0x9c8a6a), 60, [1.6, 3.2], 0, 0.5, 14, 0.05, 0.9);
    crop(valve(), bone(0xc9b993), 900, [2, 4.6], 0.08, 1, 10, 0.03, 0.5, 0.05);
    crop(valve(0.45), bone(0x8f816a), 900, [1.6, 3.8], 0.16, 1, 10, 0.03, 0.6, 0.05);
    [0, 1, 2].forEach((i) => crop(seeded(thicket(60 + i * 7, fine), 0.2 + i * 0.3), mossy(tex, i % 2 ? [0.4, 0.19, 0.2] : [0.5, 0.25, 0.12], i % 2 ? [0.34, 0.27, 0.3] : [0.5, 0.36, 0.17]), 30, [0.8, 1.9], 0.1 + i * 0.1, 0.85, 34, 0.1, 0.1, 0.2));
    [0, 1].forEach((i) => crop(horn(40 + i), painted(), 24, [0.8, 1.7], 0.62, 0.96, 24, 0.1, 0.2, 0.16));
    [0, 1, 2].forEach((i) => crop(lily(20 + i, fine, i === 1), painted(), 34, [0.6, 1.25], 0.28 + i * 0.08, 0.92, 40, 0.2, 0.1, 0.2));
  }
  async prepare(): Promise<void> { if (!this.built) this.build(); this.set(0); await this.renderer.compileAsync(this.scene, this.camera); this.view ??= new View(this.renderer, this.scene, this.camera, this.quality); this.view.scale.value = 5; }
  /** `part` runs from 0, an almost empty floor, to 1, a crowded one. */
  set(part: number): void {
    const o = this.o; for (const { mesh, spots, quick } of this.crops) { spots.forEach((s, i) => { const k = smooth(s.at * (1 - quick), s.at * (1 - quick) + quick, part), pop = k * (1 + 0.12 * Math.sin(k * Math.PI)); o.position.set(s.x, s.y - (1 - k) * 0.8, s.z); o.rotation.set(s.tip, s.turn, s.tip > 1 ? 0 : s.tip * 0.6, 'YXZ'); o.scale.setScalar(Math.max(1e-4, s.size * pop)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
    const w = innerWidth, h = innerHeight, c = this.camera, t = STEADY ? 0.5 : part; c.aspect = w / h; c.fov = w < h ? 50 : 36; c.updateProjectionMatrix(); c.position.set(lerp(-26, 16, t), lerp(24, 17, t), lerp(92, 62, t)); c.lookAt(lerp(6, -6, t), lerp(1, 9, t), -40); if (this.view) this.view.focus.value = 85;
  }
  render(): void { this.view?.render(); }
}
