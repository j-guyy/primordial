import * as THREE from 'three/webgpu';
import { cameraPosition, color, exp, float, fog, instancedBufferAttribute, mix, normalWorldGeometry, positionLocal, positionWorld, smoothstep, time, uniform, uv, vec3, vec4, sin, mod } from 'three/tsl';
import { damp, rng } from '../core/noise.ts';
import type { Ground } from '../creature/walker.ts';

/** Water colour by view direction: dim blue-green from above, near black below. */
const clearWater = (y: any) => mix(mix(vec3(0.006, 0.02, 0.026), vec3(0.018, 0.068, 0.082), smoothstep(-0.35, 0.12, y)), vec3(0.055, 0.2, 0.225), smoothstep(0.05, 0.95, y).pow(1.4));
/** How much stirred-up mud hangs in the water, and how much of the light it has taken, each 0 to 1. */
const mud = uniform(0), gloom = uniform(0);
export const waterColor = (y: any) => mix(clearWater(y), mix(vec3(0.045, 0.036, 0.025), vec3(0.15, 0.12, 0.082), smoothstep(-0.6, 0.9, y)), mud).mul(gloom.oneMinus());

/**
 * Light at the foot of the escarpment. Fossil algae suggest that some sunlight got here, but far
 * below the waves there would be no rippling light patterns, so the glow from above is soft and even.
 * The warm lamp is the documentary crew's: it shows colour that daylight would lose at this depth.
 */
export class Water {
  readonly sun = new THREE.DirectionalLight(0x9fd8e0, 2.1);
  readonly lamp = new THREE.SpotLight(0xffe2bd, 0, 0, 0.62, 0.85, 1.1);
  private readonly sky = new THREE.HemisphereLight(0x6fb6bd, 0x4a3f30, 0.55);
  lampOn = true;
  private level = 0; private haze = uniform(0.0095);

  constructor(private scene: THREE.Scene, renderer: THREE.WebGPURenderer, shadowSize: number) {
    scene.backgroundNode = vec4(waterColor(normalWorldGeometry.y), 1);
    const away = positionWorld.sub(cameraPosition), dist = away.length();
    scene.fogNode = fog(waterColor(away.div(dist).y), float(1).sub(exp(dist.mul(this.haze.negate()))));

    const heaven = new THREE.Scene(), dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    const up = normalWorldGeometry.y.negate();
    dome.colorNode = vec4(mix(vec3(0.018, 0.02, 0.018), vec3(0.03, 0.09, 0.105), smoothstep(-0.2, 0.2, up)).add(vec3(0.42, 0.85, 0.9).mul(smoothstep(0.35, 1, up).pow(2))), 1);
    heaven.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), dome));
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(heaven, 0.04).texture; scene.environmentIntensity = 0.62;

    const { sun, lamp } = this;
    sun.castShadow = true; sun.shadow.mapSize.setScalar(shadowSize); sun.shadow.radius = 5; sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0006;
    const c = sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 110;
    lamp.castShadow = true; lamp.shadow.mapSize.setScalar(shadowSize); lamp.shadow.radius = 4; lamp.shadow.normalBias = 0.03; lamp.shadow.bias = -0.0005;
    lamp.shadow.camera.near = 1; lamp.shadow.camera.far = 260;
    scene.add(this.sky);
    scene.add(sun, sun.target, lamp, lamp.target);
  }

  /** Tightens the daylight shadow around a small animal, so that its shadow stays crisp. */
  fit(scale: number): void { const c = this.sun.shadow.camera, r = Math.max(15, 26 * scale); if (Math.abs(c.top - r) < 0.2) return; c.left = c.bottom = -r; c.right = c.top = r; c.far = 110 * Math.max(1, scale); c.updateProjectionMatrix(); }

  /** Fills the water with mud and takes the light away, for the mudflow. */
  cloud(murk: number, dark: number): void { mud.value = murk; gloom.value = dark; }

  update(dt: number, focus: THREE.Vector3, camera: THREE.Camera, scale = 1): void {
    this.fit(scale); const big = Math.max(1, scale), light = (1 - gloom.value) * (1 - mud.value * 0.6);
    this.haze.value = 0.0095 / Math.pow(big, 0.65) + (0.13 / big) * mud.value ** 2; this.sun.intensity = 2.1 * light; const far = Math.max(1, scale);
    this.sun.position.copy(focus).add(new THREE.Vector3(14, 52, -9).multiplyScalar(far)); this.sun.target.position.copy(focus);
    this.level = damp(this.level, this.lampOn ? 1 : 0, 4, dt);
    const to = focus.clone().sub(camera.position), side = new THREE.Vector3(to.z, 0, -to.x).normalize(), d = to.length();
    // Set to one side and above the lens, so that it models the shell instead of flattening it.
    const want = camera.position.clone().addScaledVector(side, d * 0.95 + 3 * scale).add(new THREE.Vector3(0, d * 0.5 + 6 * scale, 0)).addScaledVector(to, 0.25);
    this.lamp.position.lerp(want, this.lamp.position.lengthSq() === 0 ? 1 : 1 - Math.exp(-3 * dt));
    this.lamp.target.position.copy(focus);
    this.lamp.intensity = light * this.level * 6.2 * Math.pow(Math.max(8 * scale, this.lamp.position.distanceTo(focus)), 1.1);
    this.scene.environmentIntensity = 0.62 * light; this.sky.intensity = 0.55 * light;
  }
}

/** Drifting organic specks that wrap around the camera, so the water always has depth. */
export function marineSnow(count: number): { mesh: THREE.Sprite; centre: any; scale: any } {
  const rand = rng(8), seeds = new Float32Array(count * 4), centre = uniform(new THREE.Vector3()), scale = uniform(1), box = 46;
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4)) as any;
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const span = scale.max(1).mul(box);
  const drift = (vec3 as any)(sin(time.mul(0.21).add(s.w.mul(40))).mul(0.9).add(time.mul(0.35)), time.mul(-0.32).mul(s.w.add(0.4)), sin(time.mul(0.17).add(s.x.mul(50))).mul(0.9));
  const p = (mod as any)(s.xyz.mul(span).add(drift).sub(centre), span).sub(span.div(2));
  m.positionNode = p.add(centre);
  m.scaleNode = s.w.pow(5).mul(0.085).add(0.018).mul(scale.mul(0.6).add(0.4));
  const d = uv().sub(0.5).length(), edge = p.length().div(span.div(2));
  m.colorNode = vec4(vec3(0.5, 0.62, 0.58), 1);
  m.opacityNode = smoothstep(0.5, 0.1, d).mul(0.34).mul(smoothstep(1, 0.7, edge)).mul(smoothstep(3, 8, p.add(centre).sub(cameraPosition).length().div(scale)));
  const mesh = new THREE.Sprite(m as any); mesh.count = count; mesh.frustumCulled = false;
  return { mesh, centre, scale };
}

/** Clouds of disturbed mud that swell, hang and settle. */
export class Silt {
  readonly mesh: THREE.InstancedMesh;
  private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private size: Float32Array;
  private fade: THREE.InstancedBufferAttribute;

  constructor(count: number, private ground: Ground) {
    this.n = count; this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3);
    this.life = new Float32Array(count).fill(1); this.size = new Float32Array(count);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const m = new THREE.MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
    const d = uv().sub(0.5).length().mul(2), a = instancedBufferAttribute(this.fade) as any;
    m.colorNode = vec4(color(0x6f624d), 1); m.normalNode = vec3(0, 1, 0).toVar();
    m.opacityNode = smoothstep(1, 0, d).pow(1.6).mul(a);
    m.positionNode = positionLocal;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, count); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }

  puff = (x: number, y: number, z: number, strength: number): void => {
    for (let k = 0; k < (strength > 0.6 ? 3 : 1); k++) {
      const i = this.next; this.next = (i + 1) % this.n;
      this.p.set([x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5], i * 3);
      this.v.set([(Math.random() - 0.5) * 1.8 * strength, (0.5 + Math.random() * 1.5) * strength, (Math.random() - 0.5) * 1.8 * strength], i * 3);
      this.life[i] = 0; this.size[i] = (0.5 + Math.random() * 0.9) * (0.5 + strength * 0.5);
    }
  };

  update(dt: number, camera: THREE.Camera): void {
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3(), slow = Math.exp(-1.7 * dt);
    for (let i = 0; i < this.n; i++) {
      this.life[i] = Math.min(1, this.life[i] + dt / 3.6);
      const t = this.life[i];
      for (let k = 0; k < 3; k++) { this.v[i * 3 + k] *= slow; this.p[i * 3 + k] += this.v[i * 3 + k] * dt; }
      if (t > 0.3) this.p[i * 3 + 1] -= dt * 0.16;
      this.p[i * 3 + 1] = Math.max(this.p[i * 3 + 1], this.ground.height(this.p[i * 3], this.p[i * 3 + 2]) + 0.1);
      this.fade.setX(i, t >= 1 ? 0 : 0.3 * Math.min(1, t * 12) * (1 - t) ** 1.4);
      s.setScalar(t >= 1 ? 0 : this.size[i] * (0.6 + 2.6 * Math.sqrt(t)));
      this.mesh.setMatrixAt(i, m.compose(p.fromArray(this.p, i * 3), camera.quaternion, s));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true;
  }
}
