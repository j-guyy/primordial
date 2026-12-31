import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, exp, float, Fn, fog, If, Loop, uniformArray, instancedBufferAttribute, mix, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4, sin, mod } from 'three/tsl';
import { damp, lerp, rng } from '../core/noise.ts';
import { rippleTexture } from './textures.ts';
import type { Ground } from '../creature/walker.ts';

type RGB = [number, number, number];
const PALE_SKY = new THREE.Color(0xf2eee2), PALE_MUD = new THREE.Color(0x9a8a70), PALE_SUN = new THREE.Color(0xfff3dd);
/** What the water of one level looks like. Colours are linear light. */
export interface Climate {
  /** Water seen looking down, level and up. */
  below: RGB; level: RGB; above: RGB;
  /** How quickly things fade with distance, per cm, for a trilobite a few centimetres long. */
  haze: number;
  sun: number; sunlight: number; sky: number; bounce: number; skylight: number; fill: number;
  /** What shiny things reflect: from below, from the side, and the glow from the surface. */
  mirror: [RGB, RGB, RGB]; exposure: number;
  /** How strongly the waves above throw moving light on the floor, and how bright the shafts of light are. 0 is none. */
  ripple: number; shafts: number; snow: RGB;
  /** Strength of the film crew's lamp. */
  lamp: number;
  /** A pale world without sight can be drawn over this sea (see `veil`): its colour. */ veil?: RGB;
}
/** Deep and dim: the foot of the Burgess Shale escarpment. */
export const DIM: Climate = {
  below: [0.006, 0.02, 0.026], level: [0.018, 0.068, 0.082], above: [0.055, 0.2, 0.225], haze: 0.0095, sun: 0x9fd8e0, sunlight: 2.1, sky: 0x6fb6bd, bounce: 0x4a3f30, skylight: 0.55, fill: 0.62,
  mirror: [[0.018, 0.02, 0.018], [0.03, 0.09, 0.105], [0.42, 0.85, 0.9]], exposure: 1.35, ripple: 0, shafts: 0, snow: [0.5, 0.62, 0.58], lamp: 1,
};
const below = uniform(new THREE.Vector3(...DIM.below)), level = uniform(new THREE.Vector3(...DIM.level)), above = uniform(new THREE.Vector3(...DIM.above));
/** Water colour by view direction: dim blue-green from above, near black below. */
const clearWater = (y: any) => mix(mix(below, level, smoothstep(-0.35, 0.12, y)), above, smoothstep(0.05, 0.95, y).pow(1.4));
/** How much stirred-up mud hangs in the water, and how much of the light it has taken, each 0 to 1. */
const mud = uniform(0), gloom = uniform(0);
/** How far heavy cloud above the sea has put out the moving light, 0 to 1. */
const dull = uniform(0);
/** How brown the daylight is, 0 to 1, under a lid of muddy water. */
const amber = uniform(0);
export const waterColor = (y: any) => mix(clearWater(y), mix(vec3(0.045, 0.036, 0.025), vec3(0.15, 0.12, 0.082), smoothstep(-0.6, 0.9, y)), mud).mul(gloom.oneMinus()).mul(mix(vec3(1), vec3(1.05, 0.68, 0.34), amber));

const RINGS = 12, none = () => Array.from({ length: RINGS }, () => new THREE.Vector4());
/**
 * What an animal without eyes knows of the world: only what it can touch is drawn, and everything beyond is a pale nothing through which
 * tremors run as rings. `on` fades it in. Each ring has a middle, a radius and a strength, and then how much it means danger and how broad it is.
 */
export const veil = { on: uniform(0), here: uniform(new THREE.Vector3()), touch: uniform(4), /** Stronger colours for those who need them. */ clear: uniform(0), waves: uniformArray(none(), 'vec4'), kinds: uniformArray(none(), 'vec4'), rings: RINGS, /** A lane where the water is being pressed down: a place on it and its direction, half its width, and how strongly it is felt. */ lane: uniform(new THREE.Vector4()), half: uniform(1), press: uniform(0) };
function veiled(pale: any): { colour: any; beyond: any } {
  const felt = Fn(() => { const red = float(0).toVar(), blue = float(0).toVar(); If(veil.on.greaterThan(0.001), () => { Loop(RINGS, ({ i }: any) => { const w = veil.waves.element(i) as any, q = veil.kinds.element(i) as any, d = positionWorld.xz.sub(w.xy).length().sub(w.z), band = exp(d.mul(d).div(q.y.mul(q.y).max(1e-5)).negate()).mul(w.w); red.addAssign(band.mul(q.x)); blue.addAssign(band.mul(q.x.oneMinus())); }); }); return vec3(red.mul(2.4).min(1), blue.mul(1.7).min(1), 0); })() as any;
  const L = veil.lane as any, off = positionWorld.x.sub(L.x).mul(L.w).sub(positionWorld.z.sub(L.y).mul(L.z)).abs(), lane = smoothstep(veil.half.mul(1.12), veil.half.mul(0.86), off).mul(veil.press);
  const strong = veil.clear.mul(0.12).add(0.88), r = felt.x.mul(strong), b = felt.y.mul(strong), away = positionWorld.sub(veil.here).length();
  return { colour: mix(mix(mix(pale, vec3(0.13, 0.085, 0.08), lane.mul(0.62)), vec3(0.1, 0.2, 0.42), b), vec3(0.23, 0.012, 0), r), beyond: smoothstep(veil.touch, veil.touch.mul(2.1), away).max(r.max(b).mul(0.85)).max(lane.mul(0.45)) };
}

/**
 * The light. At the foot of the Burgess Shale escarpment, fossil algae suggest that some sunlight got through, but far
 * below the waves there would be no rippling light patterns, so the glow from above is soft and even. A shallow sea has both.
 * The warm lamp is the documentary crew's: it shows colour that daylight would lose at this depth.
 */
export class Water {
  readonly sun: THREE.DirectionalLight;
  readonly lamp = new THREE.SpotLight(0xffe2bd, 0, 0, 0.62, 0.85, 1.1);
  private readonly sky: THREE.HemisphereLight; private readonly climate: Climate; private readonly power = uniform(0); private shafts: ReturnType<typeof lightShafts> | null = null;
  lampOn = true;
  private level = 0; private haze = uniform(0);

  constructor(private scene: THREE.Scene, renderer: THREE.WebGPURenderer, shadowSize: number, climate: Climate = DIM, texSize = 512) {
    this.climate = climate; below.value.set(...climate.below); level.value.set(...climate.level); above.value.set(...climate.above); this.haze.value = climate.haze;
    this.sun = new THREE.DirectionalLight(climate.sun, climate.sunlight); this.sky = new THREE.HemisphereLight(climate.sky, climate.bounce, climate.skylight); renderer.toneMappingExposure = climate.exposure;
    if (climate.ripple) {
      // Two copies of the net slide over each other, and only where both are bright does the floor light up.
      const net = rippleTexture(texSize), p = positionWorld.xz.add(positionWorld.y.mul(0.27)), a = texture(net, p.div(172).add(vec2(time.mul(0.013), time.mul(0.009)))).a, b = texture(net, p.yx.div(137).add(vec2(time.mul(-0.011), time.mul(0.014)))).a;
      const tint = vec3(...new THREE.Color(climate.sun).toArray()), glint = a.min(b).mul(4.2).add(a.mul(b).mul(1.5)); (this.sun as any).colorNode = tint.mul(mix(vec3(1), vec3(1, 0.62, 0.3), amber)).mul(this.power).mul(mix(float(1), glint.add(0.62), dull.oneMinus().mul(climate.ripple)));
    }
    if (climate.shafts) { this.shafts = lightShafts(climate); scene.add(this.shafts.mesh); }
    scene.backgroundNode = vec4(waterColor(normalWorldGeometry.y), 1);
    const away = positionWorld.sub(cameraPosition), dist = away.length();
    const thick = float(1).sub(exp(dist.mul(this.haze.negate())));
    if (climate.veil) { const pale = vec3(...climate.veil), v = veiled(pale); scene.backgroundNode = vec4(mix(waterColor(normalWorldGeometry.y), pale, veil.on), 1); scene.fogNode = fog(mix(waterColor(away.div(dist).y), v.colour, veil.on), mix(thick, v.beyond, veil.on)); } else scene.fogNode = fog(waterColor(away.div(dist).y), thick);

    const heaven = new THREE.Scene(), dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    const up = normalWorldGeometry.y.negate();
    dome.colorNode = vec4(mix(vec3(...climate.mirror[0]), vec3(...climate.mirror[1]), smoothstep(-0.2, 0.2, up)).add(vec3(...climate.mirror[2]).mul(smoothstep(0.35, 1, up).pow(2))), 1);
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
  cloud(murk: number, dark: number, warm = 0, overcast = 0): void { dull.value = overcast; mud.value = murk; gloom.value = dark; amber.value = warm; }

  update(dt: number, focus: THREE.Vector3, camera: THREE.Camera, scale = 1): void {
    this.fit(scale); const big = Math.max(1, scale), light = (1 - gloom.value) * (1 - mud.value * 0.6) * (1 - dull.value * 0.3);
    const W = this.climate; this.haze.value = W.haze / Math.pow(big, 0.65) + (0.13 / big) * mud.value ** 2; const v = W.veil ? veil.on.value : 0; this.sun.intensity = this.power.value = lerp(W.sunlight * light, 2.6, v); if (this.shafts) { this.shafts.centre.value.copy(focus); this.shafts.scale.value = scale; this.shafts.power.value = light * (1 - dull.value); } const far = Math.max(1, scale);
    this.sun.position.copy(focus).add(new THREE.Vector3(14, 52, -9).multiplyScalar(far)); this.sun.target.position.copy(focus);
    this.level = damp(this.level, this.lampOn ? 1 : 0, 4, dt);
    const to = focus.clone().sub(camera.position), side = new THREE.Vector3(to.z, 0, -to.x).normalize(), d = to.length();
    // Set to one side and above the lens, so that it models the shell instead of flattening it.
    const want = camera.position.clone().addScaledVector(side, d * 0.95 + 3 * scale).add(new THREE.Vector3(0, d * 0.5 + 6 * scale, 0)).addScaledVector(to, 0.25);
    this.lamp.position.lerp(want, this.lamp.position.lengthSq() === 0 ? 1 : 1 - Math.exp(-3 * dt));
    this.lamp.target.position.copy(focus);
    this.lamp.intensity = (1 - v) * light * this.level * 6.2 * W.lamp * Math.pow(Math.max(8 * scale, this.lamp.position.distanceTo(focus)), 1.1);
    this.scene.environmentIntensity = lerp(W.fill * light, 0.7, v); this.sky.intensity = lerp(W.skylight * light, 1.25, v); if (W.veil) { this.sky.color.set(W.sky).lerp(PALE_SKY, v); this.sky.groundColor.set(W.bounce).lerp(PALE_MUD, v); this.sun.color.set(W.sun).lerp(PALE_SUN, v); }
  }
}

/** Pale shafts of sunlight that lean with the sun and fade in and out. They stay around the player like the specks do. */
function lightShafts(climate: Climate): { mesh: THREE.Mesh; centre: any; scale: any; power: any } {
  const count = 26, rand = rng(31), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 6) as any) as THREE.InstancedBufferGeometry, seeds = new Float32Array(count * 4), centre = uniform(new THREE.Vector3()), scale = uniform(1), power = uniform(1);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand(); g.instanceCount = count; g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const s = attribute('seed', 'vec4') as any, span = scale.mul(64), lean = vec3(14, 52, -9).normalize(), at = (mod as any)(s.xy.mul(span).sub(centre.xz), span).sub(span.div(2)), foot = vec3(at.x.add(centre.x), centre.y.sub(scale.mul(3)), at.y.add(centre.z));
  const along = foot.add(lean.mul(uv().y.mul(scale).mul(46))), side = lean.cross(along.sub(cameraPosition)).normalize(), wide = s.z.mul(s.z).mul(3.4).add(0.7).mul(scale).mul(uv().y.mul(0.5).add(0.8));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  m.positionNode = along.add(side.mul(uv().x.sub(0.5).mul(wide)));
  const across = smoothstep(0, 0.5, uv().x).mul(smoothstep(1, 0.5, uv().x)), breath = sin(time.mul(s.w.mul(0.35).add(0.2)).add(s.x.mul(40))).mul(0.5).add(0.5), far = positionWorld.sub(cameraPosition).length().div(scale);
  m.colorNode = vec4(vec3(...climate.above).mul(1.4), 1); m.opacityNode = across.mul(across).mul(smoothstep(0, 0.35, uv().y)).mul(smoothstep(1, 0.6, uv().y)).mul(breath).mul(smoothstep(4, 12, far)).mul(smoothstep(1, 0.72, at.length().div(span.mul(0.5)))).mul(power).mul(climate.shafts);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return { mesh, centre, scale, power };
}

/** Drifting organic specks that wrap around the camera, so the water always has depth. */
export function marineSnow(count: number, tint: RGB = DIM.snow): { mesh: THREE.Sprite; centre: any; scale: any; flow: any } {
  const rand = rng(8), seeds = new Float32Array(count * 4), centre = uniform(new THREE.Vector3()), scale = uniform(1), flow = uniform(new THREE.Vector3()), box = 46;
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4)) as any;
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const span = scale.max(1).mul(box);
  const drift = (vec3 as any)(sin(time.mul(0.21).add(s.w.mul(40))).mul(0.9).add(time.mul(0.35)), time.mul(-0.32).mul(s.w.add(0.4)), sin(time.mul(0.17).add(s.x.mul(50))).mul(0.9));
  const p = (mod as any)(s.xyz.mul(span).add(drift).add(flow).sub(centre), span).sub(span.div(2));
  m.positionNode = p.add(centre);
  m.scaleNode = s.w.pow(5).mul(0.085).add(0.018).mul(scale.mul(0.6).add(0.4));
  const d = uv().sub(0.5).length(), edge = p.length().div(span.div(2));
  m.colorNode = vec4(vec3(...tint), 1);
  m.opacityNode = smoothstep(0.5, 0.1, d).mul(veil.on.oneMinus()).mul(0.34).mul(smoothstep(1, 0.7, edge)).mul(smoothstep(3, 8, p.add(centre).sub(cameraPosition).length().div(scale)));
  const mesh = new THREE.Sprite(m as any); mesh.count = count; mesh.frustumCulled = false;
  return { mesh, centre, scale, flow };
}

/** Clouds of disturbed mud that swell, hang and settle. */
export class Silt {
  readonly mesh: THREE.InstancedMesh;
  /** A current that carries the clouds along, in cm/s. */
  readonly wind = { x: 0, z: 0 };
  private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private size: Float32Array; private thick: Float32Array;
  private fade: THREE.InstancedBufferAttribute;

  constructor(count: number, private ground: Ground, tint = 0x6f624d, /** The colour of the mud in a dim half, towards +x, if a level has one. */ dim = tint) {
    this.n = count; this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3);
    this.life = new Float32Array(count).fill(1); this.size = new Float32Array(count); this.thick = new Float32Array(count).fill(1);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const m = new THREE.MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
    const d = uv().sub(0.5).length().mul(2), a = instancedBufferAttribute(this.fade) as any;
    m.colorNode = vec4(dim === tint ? color(tint) : mix(color(tint), color(dim), smoothstep(-110, 150, positionWorld.x)), 1); m.normalNode = vec3(0, 1, 0).toVar();
    m.opacityNode = smoothstep(1, 0, d).pow(1.6).mul(a);
    m.positionNode = positionLocal;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, count); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }

  /** `thick` makes a denser cloud than a small animal does. */
  puff = (x: number, y: number, z: number, strength: number, thick = 1): void => {
    for (let k = 0; k < (strength > 0.6 ? 3 : 1); k++) {
      const i = this.next; this.next = (i + 1) % this.n;
      this.p.set([x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5], i * 3);
      this.v.set([(Math.random() - 0.5) * 1.8 * strength, (0.5 + Math.random() * 1.5) * strength, (Math.random() - 0.5) * 1.8 * strength], i * 3);
      this.life[i] = 0; this.thick[i] = thick; this.size[i] = (0.5 + Math.random() * 0.9) * (0.5 + strength * 0.5);
    }
  };

  update(dt: number, camera: THREE.Camera): void {
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3(), slow = Math.exp(-1.7 * dt);
    for (let i = 0; i < this.n; i++) {
      this.life[i] = Math.min(1, this.life[i] + dt / 3.6);
      const t = this.life[i];
      for (let k = 0; k < 3; k++) { this.v[i * 3 + k] *= slow; this.p[i * 3 + k] += this.v[i * 3 + k] * dt; }
      this.p[i * 3] += this.wind.x * dt; this.p[i * 3 + 2] += this.wind.z * dt;
      if (t > 0.3) this.p[i * 3 + 1] -= dt * 0.16;
      this.p[i * 3 + 1] = Math.max(this.p[i * 3 + 1], this.ground.height(this.p[i * 3], this.p[i * 3 + 2]) + 0.1);
      this.fade.setX(i, t >= 1 ? 0 : 0.3 * this.thick[i] * Math.min(1, t * 12) * (1 - t) ** 1.4);
      s.setScalar(t >= 1 ? 0 : this.size[i] * (0.6 + 2.6 * Math.sqrt(t)));
      this.mesh.setMatrixAt(i, m.compose(p.fromArray(this.p, i * 3), camera.quaternion, s));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true;
  }
}
