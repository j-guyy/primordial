import { flood } from './sea-changes.ts';
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, exp, faceDirection, float, mix, mx_noise_float, mx_worley_noise_float, normalMap, normalWorldGeometry, output, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { PRESETS, View, type Quality } from '../core/view.ts';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { makeFlock } from '../creature/fauna.ts';
import { treptocerasFlock } from '../creature/treptoceras.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import { gogoFlock } from '../creature/gogo.ts';
import { qujingFlock } from '../creature/qujing.ts';
import type { Flock } from '../creature/kit.ts';
import { horn, lily, mossy, plump, thicket, valve } from '../world/ohio.ts';
import { coral, coralSkin } from '../world/coral.ts';
import { texturesReady } from '../world/textures.ts';
import { marineSnow, Water } from '../world/water.ts';
import type { Sight } from '../data/passages.ts';
import { floorAt, layGround, pause, reef, SHALLOW } from './glimpse.ts';
import { softNoise } from './globe.ts';
import { Drylands } from './drylands.ts';
import { FirstBurrows } from './first-burrows.ts';
import { FirstSeeds } from './first-seeds.ts';

const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
type Spot = { x: number; z: number; size: number; turn: number; /** When it appears, 0 to 1, for what grows. */ at: number; fall: number };
interface Crop { mesh: THREE.InstancedMesh; spots: Spot[]; /** How tall it is, in its own units, if it falls over once the water has left it. */ tall: number }
interface Crawler { x: number; z: number; yaw: number; size: number; pace: number; phase: number; air: number; over: number; seed: number }

/** Rhabdinopora, one of the first graptolites to drift: a colony like a bell of thin branches tied together by cross threads, hanging from one thread. About one unit tall. */
function net(seed: number, fine: number): THREE.BufferGeometry {
  const rand = rng(seed), pos: number[] = [], idx: number[] = [], nema = 0.42, wide = (t: number) => 0.03 + 0.46 * t ** 0.82;
  const tube = (pts: THREE.Vector3[], r: number, sides = 4) => {
    const at = pos.length / 3, side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3();
    pts.forEach((p, i) => { dir.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); side.set(dir.z, 0, -dir.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up.crossVectors(dir, side); for (let k = 0; k < sides; k++) { const a = k / sides * 6.2832; pos.push(p.x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * r, p.y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * r, p.z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * r); if (i < pts.length - 1) { const q = at + i * sides + k, n = at + i * sides + (k + 1) % sides; idx.push(q, q + sides, n, n, q + sides, n + sides); } } });
  };
  const N = fine < 1 ? 26 : 38, rows = fine < 1 ? 11 : 17, bend = Array.from({ length: N }, () => (rand() - 0.5) * 0.05), at = (i: number, t: number) => { const a = i / N * 6.2832 + bend[(Math.floor(i) + N) % N] * Math.sin(t * 5 + i), r = wide(t) * (1 + 0.03 * Math.sin(t * 9 + i * 1.7)); return new THREE.Vector3(Math.cos(a) * r, -t, Math.sin(a) * r); };
  // Branches fork on the way down, so fewer of them reach the top.
  for (let i = 0; i < N; i++) { const from = i % 4 === 0 ? 0 : i % 2 === 0 ? 0.13 : 0.32, long = 0.93 + rand() * 0.09, n = 14; tube(Array.from({ length: n + 1 }, (_, k) => { const t = from + (long - from) * k / n, p = at(i, t); if (k < 3 && from) p.lerp(at(i - (i % 2 ? 1 : 2), t), (1 - k / 3) * 0.95); return p; }), 0.0056); }
  for (let r = 1; r <= rows; r++) for (let i = 0; i < N; i++) { const t = 0.12 + 0.84 * (r + (rand() - 0.5) * 0.5) / rows; if ((t < 0.36 && i % 2) || (t < 0.17 && i % 4)) continue; const step = t < 0.17 ? 4 : t < 0.36 ? 2 : 1; tube([at(i, t), at(i + step / 2, t + 0.004), at(i + step, t)], 0.0024, 3); }
  tube([new THREE.Vector3(0, 0.0, 0), new THREE.Vector3(0.01, nema * 0.5, 0), new THREE.Vector3(-0.012, nema, 0.01)], 0.0045);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** How high the water stands along the first green shore. */
const SHORE = -0.35;
/** Small plants of the end of the Silurian, one unit tall: 0 forks evenly and carries round spore cases at its tips, as Cooksonia did; 1 the same but taller and with more forks; 2 carries its spore cases along the sides of the stem, as the zosterophylls did. No leaves and no true roots. */
function sprig(kind: 0 | 1 | 2, seed: number, fine: number): THREE.BufferGeometry {
  const rand = rng(seed * 91), pos: number[] = [], col: number[] = [], idx: number[] = [], sides = fine < 1 ? 4 : 6;
  const ring = (p: THREE.Vector3, r: number, c: number[]) => { for (let k = 0; k < sides; k++) { const a = k / sides * 6.2832; pos.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r); col.push(...c); } }, tie = () => { const n = pos.length / 3; for (let k = 0; k < sides; k++) { const a = n - 2 * sides + k, b = n - 2 * sides + (k + 1) % sides; idx.push(a, a + sides, b, b, a + sides, b + sides); } };
  const green = (y: number) => [lerp(0.045, 0.13, y), lerp(0.085, 0.24, y), lerp(0.02, 0.05, y)], pod = [0.2, 0.17, 0.05], cap = (p: THREE.Vector3, r: number) => { for (let j = 0; j <= 4; j++) { const a = -Math.PI / 2 + j / 4 * Math.PI; ring(new THREE.Vector3(p.x, p.y + Math.sin(a) * r * 0.85, p.z), Math.max(0.001, Math.cos(a) * r), pod); if (j) tie(); } };
  const grow = (from: THREE.Vector3, lean: number, way: number, long: number, r: number, forks: number): void => {
    const p = from.clone(), n = 5; ring(p, r, green(p.y)); for (let i = 1; i <= n; i++) { const l = lean * (1 - 0.55 * i / n); p.add(new THREE.Vector3(Math.sin(l) * Math.cos(way), Math.cos(l), Math.sin(l) * Math.sin(way)).multiplyScalar(long / n)); ring(p, r * (1 - 0.16 * i / n), green(clamp(p.y))); tie(); if (kind === 2 && forks < 2 && i > 1) for (const s of [0, Math.PI]) cap(new THREE.Vector3(p.x + Math.cos(way + 1.57 + s) * r * 2, p.y, p.z + Math.sin(way + 1.57 + s) * r * 2), 0.015); }
    if (!forks) { if (kind !== 2) cap(p.clone().add(new THREE.Vector3(0, 0.02, 0)), kind ? 0.019 : 0.032); return; } const w = way + 1.2 + rand() * 0.8; for (const s of [0, Math.PI]) grow(p, 0.42 + rand() * 0.2, w + s, long * (0.68 + rand() * 0.16), r * 0.82, forks - 1);
  };
  const stems = kind === 0 ? 3 : kind === 1 ? 2 : 4; for (let i = 0; i < stems; i++) { const a = i / stems * 6.28 + rand(); grow(new THREE.Vector3(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09), 0.1 + rand() * 0.2, a, (kind === 1 ? 0.34 : 0.42) * (0.75 + rand() * 0.3), kind ? 0.013 : 0.02, kind === 1 ? 3 : kind === 0 ? 2 : 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * Looks at the sea floor for the films between two periods: bad water creeping over a Cambrian shelf, the first nets that drift, a sea that drains away, and life coming back.
 * What the scenes rest on, and what we made up in them, is in data/passages.ts.
 */
export class Shallows {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(38, 1, 0.3, 700); private view!: View; private water!: Water; private snow!: ReturnType<typeof marineSnow>;
  private crops: Crop[] = []; private o = new THREE.Object3D(); private rand = rng(4431); private sets: Partial<Record<Sight, THREE.Object3D[]>> = {}; private now: Sight | null = null; private clock = 0;
  private crowd: { flock: Flock; list: Crawler[]; first: Crawler[] } | null = null; private mounds: [number, number, number][] = []; private billows: { mesh: THREE.InstancedMesh; seeds: number[][]; power: any } | null = null; private nets: { mesh: THREE.InstancedMesh; list: { x: number; y: number; z: number; size: number; seed: number }[] }[] = []; private squids: Flock | null = null; private fish: Record<string, Flock> = {}; private corals: Crop[] = []; private sheet: THREE.Mesh | null = null; /** The few lilies that came through the cold, and then fall in the bad water. */ private last: THREE.InstancedMesh | null = null;
  /** The bank of bad water: how far it has come (its front lies at this z), how high it reaches, how thick it is. */ private front = uniform(-400); private top = uniform(6); private thick = uniform(0);
  /** How high the sea stands, whether the lens is out of it, and how far the floor has dried. */ private sea = uniform(400); private air = uniform(0); private dry = uniform(0); /** How dark with peat the wet ground is, how red the dry ground, how clear and blue the sky, and how thick the air. */ private peat = uniform(0); private red = uniform(0); private fair = uniform(0); private mist = uniform(0.0022); /** 1 where things stand high against the sky, so that they fade into the sky behind them and not into the horizon. */ private tall = uniform(0); private lands: Drylands | null = null; private firsts: FirstSeeds | null = null; private burrows: FirstBurrows | null = null;

  /** Built a little at a time, behind a dark screen. `sights` are the ones this film needs. */
  static async make(renderer: THREE.WebGPURenderer, quality: Quality, sights: Sight[]): Promise<Shallows> {
    const s = new Shallows(renderer, quality), high = quality === 'high', was = renderer.toneMappingExposure, n = high ? 280 : 170, ground = await layGround(n); s.scene.add(ground); s.mud(ground); await pause();
    if (sights.includes('smother') || sights.includes('nets')) { await s.cambrian(high); await s.roll(high); }
    if (sights.includes('ebb')) await s.meadow(high, n);
    if (sights.includes('return') || sights.includes('jaws')) await s.recovery(high);
    if (sights.includes('armour')) { await s.roll(high); s.sets.armour = [s.billows!.mesh]; }
    if (sights.includes('armour') || sights.includes('heirs')) await s.bottleneck(high);
    if (sights.includes('stems')) { if (!s.sheet) await s.surface(n); s.sets.stems = [s.sheet!]; await s.shore(high); }
    if (sights.includes('quilts') || sights.includes('burrows')) { const b = s.burrows = await FirstBurrows.make(high, ground); s.own('quilts', ...b.quilts); s.own('burrows', ...b.worms); }
    if (sights.includes('seeds')) { s.firsts = await FirstSeeds.make(high); s.own('seeds', ...s.firsts.parts); }
    if (sights.includes('coal') || sights.includes('sails')) { if (!s.sheet) await s.surface(n); s.sets.coal = [s.sheet!]; s.lands = new Drylands(high); for (const [sight, o] of await s.lands.build()) s.own(sight, o); }
    const p = PRESETS[quality]; s.water = new Water(s.scene, renderer, p.shadow / (high ? 1 : 2), SHALLOW, p.texture / 2); renderer.toneMappingExposure = was; s.haze(); s.snow = marineSnow(high ? 1100 : 400, SHALLOW.snow); s.scene.add(s.snow.mesh); await pause();
    await texturesReady(); s.view = new View(renderer, s.scene, s.camera, quality); s.view.scale.value = 2.2;
    // Everything is shown once in the dark, so that nothing stops when its turn comes.
    for (const w of sights) { s.set(w, 0.01, 0.01); await renderer.compileAsync(s.scene, s.camera); s.render(); await pause(); } s.now = null; return s;
  }
  private constructor(private renderer: THREE.WebGPURenderer, private quality: Quality) {}
  private own(sight: Sight, ...what: THREE.Object3D[]): void { (this.sets[sight] ??= []).push(...what); this.scene.add(...what); }

  /** Dries the ground where the sea has left it: paler, and torn into plates. */
  private mud(ground: THREE.Mesh): void {
    const m = ground.material as THREE.MeshStandardNodeMaterial, p = positionWorld as any, wet = m.colorNode as any, rough = m.roughnessNode as any, bare = p.y.sub(this.sea), left = smoothstep(0, 0.8, bare), dried = smoothstep(0.35, 0.75, this.dry.mul(1.25).add(mx_noise_float(p.xz.mul(0.05)) as any).mul(left).sub(0.05));
    const cell = (mx_worley_noise_float as any)(vec2(p.x, p.z).mul(0.42).add((mx_noise_float(p.xz.mul(0.5)) as any).mul(0.35))), split = smoothstep(0.44, 0.66, cell), clay = mix(vec3(0.36, 0.3, 0.215), vec3(0.5, 0.43, 0.32), mx_noise_float(p.xz.mul(0.13)) as any).mul(split.mul(-0.62).add(1)).mul(mix(vec3(1), vec3(1.02, 0.56, 0.4), this.red));
    m.colorNode = vec4(mix(mix(wet.rgb, wet.rgb.mul(vec3(0.34, 0.26, 0.2)).add(vec3(0.02, 0.013, 0.007)), this.peat).mul(left.mul(-0.38).add(1)), clay, dried), 1); m.roughnessNode = mix(mix(rough, float(0.24), left.mul(dried.oneMinus()).mul(0.9)), float(0.96), dried);
  }

  /** Lays the bank of bad water, and the open air, over what the water does to every colour. */
  private haze(): void {
    const s = this.scene, noise = softNoise(), inSea = s.fogNode as any, seaBack = s.backgroundNode as any, p = positionWorld as any, cam = cameraPosition as any, off = p.sub(cam), dist = off.length();
    // Along the line from the lens to a point, only the stretch that lies within the bank darkens it.
    const n = (texture(noise, p.xz.mul(0.011).add(vec2(time.mul(0.006), time.mul(-0.012)))) as any).r.sub(0.5), m = (texture(noise, p.xz.mul(0.045).add(vec2(p.y.mul(0.03), time.mul(-0.03)))) as any).g.sub(0.5), edge = this.front.add(n.mul(46)).add(m.mul(15)), into = edge.sub(p.z).div(cam.z.sub(p.z).max(1)).clamp(0, 1), high = this.top.add(n.mul(13)).add(m.mul(7));
    const murk = exp(dist.mul(into).mul(this.thick).negate()).oneMinus().mul(smoothstep(high.add(6), high.sub(5), p.y)), foul = vec3(0.0105, 0.0165, 0.0125).mul(m.mul(1.6).add(1)), way = normalWorldGeometry as any;
    const sky = (d: any) => { const y = d.y.max(0.012), c = (texture(noise, d.xz.div(y.add(0.16)).mul(0.07).add(vec2(time.mul(0.0012), 0))) as any), cloud = smoothstep(0.36, 0.72, c.r.mul(0.7).add(c.g.mul(0.3))).mul(this.fair.mul(-0.72).add(1)); return mix(mix(vec3(0.27, 0.285, 0.29), vec3(0.5, 0.4, 0.3), this.fair), mix(mix(vec3(0.05, 0.105, 0.185), vec3(0.07, 0.17, 0.34), this.fair), mix(vec3(0.33, 0.33, 0.33), vec3(0.1, 0.115, 0.135), smoothstep(0.55, 0.85, c.r)), cloud.mul(0.92)), smoothstep(0, 0.13, y)).add(vec3(0.24, 0.165, 0.08).mul(d.dot(vec3(-0.42, 0.13, -0.9).normalize()).max(0).pow(7))); };
    const seen = mix(inSea.rgb, foul, murk), clear = exp(dist.mul(this.mist).negate()), low = this.sea.sub(p.y).max(0), damp = mix((output as any).rgb, vec3(0.03, 0.085, 0.08), exp(low.mul(-0.4)).oneMinus());
    s.fogNode = vec4(mix(seen, mix(sky(off.div(dist).mul(vec3(1, this.tall, 1)).normalize()), damp, clear), this.air), inSea.a);
    const reached = smoothstep(-230, -10, this.front).mul(smoothstep(0, 0.02, this.thick)); s.backgroundNode = vec4(mix(mix(seaBack.rgb, foul, reached.mul(smoothstep(this.top.mul(0.011).add(0.03), -0.02, way.y))), sky(way), this.air), 1);
  }

  /** Mounds, trilobites, and the nets that come later. */
  private async cambrian(high: boolean): Promise<void> {
    const mounds = new THREE.Group(), rand = this.rand; this.mounds = reef(mounds, high ? 120 : 64, [[-11, -3, 4.4], [12.5, -8, 5.2], [9.4, 6.5, 1.7], [-8.6, 8.5, 1.3], [-2.5, -15, 2.2], [3.5, -26, 3]], 8); this.own('smother', mounds); this.sets.nets = [mounds]; await pause();
    const count = high ? 60 : 36, flock = makeFlock('elrathina', count, high ? 1 : 0.7); const list = Array.from({ length: count }, (_, i): Crawler => { const near = i < 13; return { x: near ? (i - 6) * 2.1 + rand() * 1.5 : (rand() - 0.5) * 62, z: near ? 3 + rand() * 11 : 4 - rand() * 50, yaw: rand() * 6.28, size: near ? lerp(3.4, 4.6, rand()) : lerp(2.6, 4.8, rand()), pace: 0, phase: rand() * 9, air: 1, over: 0, seed: rand() }; }); this.crowd = { flock, list, first: list.map((a) => ({ ...a })) }; this.own('smother', flock.mesh); this.sets.nets.push(flock.mesh); await pause();
    const noise = softNoise(), m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.42, side: THREE.DoubleSide, sheen: 0.3 }), grain = (texture(noise, (positionWorld as any).xy.mul(0.23)) as any).r; m.colorNode = vec4(mix(vec3(0.17, 0.085, 0.035), vec3(0.42, 0.25, 0.1), grain), 1); m.emissiveNode = vec3(0.085, 0.05, 0.022);
    for (let k = 0; k < 3; k++) { const n = high ? 7 : 4, mesh = new THREE.InstancedMesh(net(12 + k * 5, high ? 1 : 0.6), m, n); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.nets.push({ mesh, list: Array.from({ length: n }, (_, i) => i === 0 ? { x: [-6.5, 5.2, 0.6][k], y: [13.2, 11.2, 17.5][k], z: [7, 3, -7][k], size: [6, 4.6, 5.4][k], seed: k * 2.1 } : { x: (rand() - 0.5) * 80, y: 10 + rand() * 20, z: -6 - rand() * 60, size: lerp(3.4, 7, rand()), seed: rand() * 9 }) }); this.sets.nets.push(mesh); this.scene.add(mesh); await pause(); }
    this.squids = treptocerasFlock(5, high ? 1 : 0.7); this.sets.nets.push(this.squids.mesh); this.scene.add(this.squids.mesh); await pause();
  }

  /** The rolling front of the bad water: soft dark clouds that turn over as they come. */
  private async roll(high: boolean): Promise<void> {
    const rand = this.rand, n = high ? 210 : 110, seeds = Array.from({ length: n }, () => [rand(), rand(), rand(), rand()]), tone = new Float32Array(n), power = uniform(0); seeds.forEach((s, i) => { tone[i] = s[3]; }); const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('tone', new THREE.InstancedBufferAttribute(tone, 1));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), t = attribute('tone', 'float') as any, u = uv() as any, r = u.sub(0.5).length().mul(2), a = texture(softNoise(), u.mul(0.32).add(vec2(t.mul(7.3), t.mul(3.1).add(time.mul(0.012))))) as any, b = texture(softNoise(), u.mul(0.9).add(vec2(t.mul(2.3), time.mul(-0.02)))) as any;
    m.colorNode = vec4(mix(vec3(0.007, 0.012, 0.009), vec3(0.036, 0.05, 0.036), smoothstep(0.35, 0.75, a.r.mul(0.7).add(b.g.mul(0.3))).mul(u.y)), 1); m.opacityNode = smoothstep(1, 0.25, r.add(a.g.sub(0.5).mul(0.9)).add(b.r.sub(0.5).mul(0.35))).mul(0.62).mul(power);
    const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.renderOrder = 4; this.billows = { mesh, seeds, power }; this.own('smother', mesh); await pause();
  }
  private tumble(t: number): void {
    const { mesh, seeds, power } = this.billows!, o = this.o, front = this.front.value, high = this.top.value; power.value = smooth(5, 8, t) * smooth(70, 26, front);
    seeds.forEach(([a, b, c, d], i) => { const turn = (t * 0.16 + c) % 1, big = lerp(9, 19, d) * (0.65 + 0.35 * high / 20), x = (a - 0.5) * 150, z = front + 6 - b * 44 + Math.cos(turn * 6.28) * 3; o.position.set(x, floorAt(x, z) + big * 0.12 + high * 0.62 * (0.5 - 0.5 * Math.cos(turn * 6.28)) * (1 - b * 0.3), z); o.quaternion.copy(this.camera.quaternion); o.scale.set(big * 1.5, big * 0.85, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true;
  }

  private crop(shape: THREE.BufferGeometry, material: THREE.Material, spots: Spot[], tall = 0): Crop { const mesh = new THREE.InstancedMesh(shape, material, spots.length); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const c = { mesh, spots, tall }; this.crops.push(c); return c; }
  private spread(count: number, size: [number, number], near: number, far = 130): Spot[] {
    const rand = this.rand, n = Math.round(count * (this.quality === 'high' ? 1 : 0.6)), out: Spot[] = []; while (out.length < n) { const x = (rand() - 0.5) * far * 1.5, z = 30 - rand() * far; if (Math.hypot(x, z - 34) < near || (Math.abs(x) < near * 0.36 && z > 0)) continue; out.push({ x, z, size: lerp(size[0], size[1], rand()), turn: rand() * 6.28, at: rand(), fall: rand() }); } return out;
  }
  /** The crowded floor of the late Ordovician, and the surface of its sea. */
  private async meadow(high: boolean, n: number): Promise<void> {
    const tex = high ? 512 : 256, fine = high ? 1 : 0.6, bone = (c: number) => new THREE.MeshPhysicalNodeMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }), painted = () => new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    const seeded = (g: THREE.BufferGeometry, v: number) => { const k = g.attributes.position.count, a = new Float32Array(k * 4); for (let i = 0; i < k; i++) a[i * 4 + 3] = v; g.setAttribute('root', new THREE.BufferAttribute(a, 4)); return g; }, put = (c: Crop) => { this.own('ebb', c.mesh); return c; };
    const shells = [this.crop(plump(), bone(0x9c8a6a), this.spread(70, [0.7, 1.5], 9)), this.crop(valve(), bone(0xc9b993), this.spread(420, [0.8, 1.9], 6)), this.crop(valve(0.45), bone(0x8f816a), this.spread(420, [0.7, 1.6], 6))]; shells.forEach((c) => put(c)); (this.sets.return ??= []).push(...shells.map((c) => c.mesh)); await pause();
    for (let i = 0; i < 3; i++) { put(this.crop(seeded(thicket(60 + i * 7, fine), 0.2 + i * 0.3), mossy(tex, i % 2 ? [0.4, 0.19, 0.2] : [0.5, 0.25, 0.12], i % 2 ? [0.34, 0.27, 0.3] : [0.5, 0.36, 0.17]), this.spread(20, [0.35, 0.85], 20))); await pause(); }
    for (let i = 0; i < 2; i++) put(this.crop(horn(40 + i), painted(), this.spread(26, [0.4, 0.9], 12))); await pause();
    for (let i = 0; i < 3; i++) { const spots = this.spread(26, [0.42, 0.8], 21, 110); spots.unshift({ x: [-8.5, 8.2, -2.6][i], z: [6, 2, -9][i], size: [0.62, 0.7, 0.8][i], turn: i * 2, at: 0, fall: 0.3 + i * 0.2 }); put(this.crop(lily(20 + i, fine, i === 1), painted(), spots, 24)); await pause(); }
    await this.surface(n);
    this.sets.return!.push(this.sheet!);
  }
  /** The top of the sea, seen from below and from above. */
  private async surface(n: number): Promise<void> {
    // The surface follows the same squares as the ground and knows how deep the water is over each, so that it ends in a soft edge on the mud.
    const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute, bed = new Float32Array(p.count), far = (v: number) => Math.sign(v) * (Math.abs(v) * 26 + Math.abs(v) ** 4 * 270); for (let i = 0; i < p.count; i++) { const x = far(p.getX(i)), z = far(p.getZ(i)); bed[i] = floorAt(x, z); p.setXYZ(i, x, 0, z); } g.setAttribute('bed', new THREE.BufferAttribute(bed, 1));
    const m = new THREE.MeshPhysicalNodeMaterial({ transparent: true, side: THREE.DoubleSide, roughness: 0.1, depthWrite: false }), noise = softNoise(), q = (positionWorld as any).xz, a = texture(noise, q.mul(0.03).add(vec2(time.mul(0.012), time.mul(0.006)))) as any, b = texture(noise, q.mul(0.11).add(vec2(time.mul(-0.02), time.mul(0.013)))) as any, deep = this.sea.sub(attribute('bed', 'float') as any), below = smoothstep(0.1, -0.1, faceDirection as any), glint = smoothstep(0.52, 0.72, a.g.mul(0.55).add(b.r.mul(0.5))), foam = smoothstep(0.5, 0.1, deep).mul(smoothstep(0, 0.08, deep)).mul(smoothstep(0.42, 0.6, b.g));
    m.colorNode = vec4(mix(vec3(0.03, 0.07, 0.07), vec3(0.6, 0.6, 0.55), foam), 1); const look = (positionWorld as any).sub(cameraPosition).normalize(), slant = float(1).sub(look.y.abs()).pow(5); m.emissiveNode = mix(mix(vec3(0.012, 0.034, 0.034), vec3(0.3, 0.32, 0.335), slant).mul(glint.mul(0.45).add(0.75)), vec3(0.16, 0.5, 0.46).mul(glint.mul(1.6).add(0.35)), below); m.opacityNode = smoothstep(0, 1.6, deep).mul(0.93).max(foam);
    (m as any).normalNode = normalMap(vec3(a.b.sub(0.5).add(b.b.sub(0.5)).mul(0.5).add(0.5), a.a.sub(0.5).add(b.a.sub(0.5)).mul(0.5).add(0.5), 1) as any); this.sheet = new THREE.Mesh(g, m); this.sheet.frustumCulled = false; this.sheet.renderOrder = 2; this.own('ebb', this.sheet); await pause();
  }
  /** The last lilies, corals that grow, and fish. */
  private async recovery(high: boolean): Promise<void> {
    const few = this.spread(high ? 14 : 20, [0.4, 0.7], 21, 70); ([[-7, 7, 0.52], [6.5, 3, 0.6], [0.5, -4, 0.66]] as const).forEach(([x, z, size], i) => { few[i] = { x, z, size, turn: 1 + i * 2, at: 0, fall: 0.15 + i * 0.3 }; }); this.last = this.crop(lily(31, high ? 1 : 0.6), new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), few, 24).mesh; this.own('return', this.last); await pause();
    const skin = coralSkin(high ? 512 : 256, false), put = (form: 'bush' | 'fence' | 'dome', seed: number, count: number, size: [number, number]) => { const spots = this.spread(count, size, 17, 100); const c = this.crop(coral(form, seed, high ? 1 : 0), skin, spots); this.corals.push(c); this.own('return', c.mesh); return c; };
    const [b] = [put('bush', 3, 26, [2.6, 5.6]), put('bush', 8, 22, [2.2, 4.6]), put('fence', 5, 24, [2.4, 5.2]), put('dome', 7, 30, [1.6, 4.6])]; b.spots[0] = { x: -9, z: 6, size: 5, turn: 1, at: 0.1, fall: 0 }; this.corals[2].spots[0] = { x: 9.5, z: 3, size: 5, turn: 0.4, at: 0.25, fall: 0 }; this.corals[3].spots[0] = { x: -3.4, z: 13, size: 2.2, turn: 0, at: 0.4, fall: 0 }; await pause();
    for (const [id, count] of [['spinyfish', high ? 16 : 10], ['guiyu', 3], ['entelognathus', 1], ['dunyu', 2]] as const) { this.fish[id] = qujingFlock(id, count, high ? 1 : 0.7); this.own('return', this.fish[id].mesh); await pause(); }
    this.sets.jaws = this.sets.return!.filter((o) => o !== this.last && o !== this.sheet);
  }

  /** The first green on land: stands of bare forking stems on wet mud, at the edge of the water. */
  private greens: Crop[] = [];
  private async shore(high: boolean): Promise<void> {
    const skin = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.5, sheen: 0.2 }); skin.emissiveNode = (attribute('color', 'vec3') as any).mul(0.16); const rand = this.rand;
    const beds = Array.from({ length: 34 }, (_, i) => (i < 6 ? [[-9, 5, 4.5], [9, 2, 5], [-3, -7, 6], [4, 11, 2.6], [15, -14, 8], [-17, -12, 8]][i] : [(rand() - 0.5) * 120, 4 - rand() * 90, 4 + rand() * 8]) as number[]);
    for (const [k, count, size] of [[0, 620, [2.2, 4.2]], [1, 460, [3, 5.6]], [2, 300, [4.6, 8.4]]] as [0 | 1 | 2, number, [number, number]][]) {
      const n = Math.round(count * (high ? 1 : 0.45)), spots: Spot[] = []; for (let tries = 0; spots.length < n && tries < n * 30; tries++) { const b = beds[Math.floor(rand() ** 1.15 * beds.length)], a = rand() * 6.28, f = Math.sqrt(rand()) * b[2], x = b[0] + Math.sin(a) * f, z = b[1] + Math.cos(a) * f; if (floorAt(x, z) < SHORE + 0.15 || Math.hypot(x, z - 28) < 17) continue; spots.push({ x, z, size: lerp(size[0], size[1], rand()), turn: rand() * 6.28, at: clamp(k * 0.32 + rand() * 0.34 - (1 - f / b[2]) * 0.1), fall: rand() }); }
      const c = this.crop(sprig(k, 5 + k, high ? 1 : 0.6), skin, spots); this.crops.pop(); this.greens.push(c); this.own('stems', c.mesh); await pause();
    }
  }
  private sprout(t: number): void {
    const o = this.o; for (const { mesh, spots } of this.greens) { spots.forEach((s, i) => { const at = 2 + s.at * 14, k = smooth(at, at + 4, t), wind = Math.sin(this.clock * 1.3 + s.x * 0.22 + s.z * 0.1) * 0.05 + Math.sin(this.clock * 2.9 + s.turn) * 0.02, h = Math.max(1e-4, s.size * k); o.position.set(s.x, floorAt(s.x, s.z) - 0.06 * h, s.z); o.rotation.set(wind + (s.fall - 0.5) * 0.24, s.turn, wind * 0.6, 'YXZ'); o.scale.set(h * (0.7 + 0.3 * k), h, h * (0.7 + 0.3 * k)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
  }

  /** Goes on with one look. `t` is in seconds from its start, and `long` is how long it lasts. */
  set(sight: Sight, t: number, long: number, dt = 0): void {
    if (sight !== this.now) { this.now = sight; this.clock = 0; const mine = new Set(this.sets[sight]); for (const list of Object.values(this.sets)) for (const o of list!) o.visible = mine.has(o); this.front.value = -400; this.thick.value = this.air.value = this.dry.value = this.peat.value = this.red.value = this.fair.value = this.tall.value = 0; this.mist.value = 0.0022; this.sea.value = 400; if (this.crowd) this.crowd.list.forEach((a, i) => Object.assign(a, this.crowd!.first[i])); if (sight === 'nets') this.few(); }
    this.clock += dt; const part = clamp(t / long), k = STEADY ? 0.55 : smooth(0, 1, part) * 0.6 + part * 0.4, tall = innerWidth < innerHeight, c = this.camera, at = new THREE.Vector3(), to = new THREE.Vector3(); let focus = 24, murk = 0, dark = 0, cloudy = 0;
    if (sight === 'smother') {
      this.front.value = lerp(-120, 46, clamp((t - 5) / 12.5) ** 0.85); this.top.value = lerp(7, 22, smooth(6, 17, t)); this.thick.value = 0.06 * smooth(5, 8, t) * lerp(1, 0.5, smooth(14, 18, t)); dark = 0.2 * smooth(12, 18, t); cloudy = smooth(9, 16, t);
      at.set(lerp(-6, 4, k), lerp(7.4, 6.2, k), lerp(26, 23.5, k)); to.set(lerp(-1, 0.6, k), 1.8, 0); this.crawl(dt); this.tumble(t);
    } else if (sight === 'nets') {
      this.thick.value = 0.03 * smooth(4, 0, t); this.front.value = 60; this.top.value = lerp(16, 2, smooth(0, 4, t)); dark = 0.45 * smooth(4.5, 0, t); cloudy = smooth(4, 0, t);
      at.set(lerp(6, -4, k), lerp(6, 9.5, k), lerp(27, 25, k)); to.set(lerp(-1, 0.5, k), lerp(5, 12.5, smooth(0.08, 0.5, part)), 0); focus = 21; this.crawl(dt); this.drift(t);
    } else if (sight === 'ebb') {
      const fall = smooth(2.5, 9.5, t) * 0.62 + smooth(6, 19, t) * 0.38, sea = lerp(64, -1.9, fall); this.sea.value = sea; this.dry.value = smooth(12, 20, t); at.set(lerp(-9, 5, k), lerp(12.5, 9, smooth(0.3, 0.9, part)), lerp(38, 30, k)); to.set(lerp(3, -1, k), lerp(9, 3.2, smooth(0.25, 0.8, part)), -6); const out = smooth(at.y + 1.4, at.y - 0.6, sea); this.air.value = out; cloudy = out; focus = 34; this.stand(sea);
      this.sheet!.position.y = sea;
    } else if (sight === 'stems') {
      this.air.value = 1; cloudy = 1; const sea = SHORE + Math.sin(t * 0.5) * 0.05; this.sea.value = sea; this.sheet!.position.y = sea; at.set(lerp(-7, 5, k), lerp(5, 7.2, k), lerp(29, 25, k)); to.set(lerp(-2, 1, k), lerp(1.6, 2.6, k), -2); focus = 26; this.sprout(t);
    } else if (sight === 'coal') {
      const dries = smooth(6, 15, t), sea = lerp(0.55, -2.2, dries); this.air.value = 1; this.sea.value = sea; this.sheet!.position.y = sea; this.dry.value = smooth(11, 21, t); this.peat.value = 1; this.red.value = 0.35 * dries; this.mist.value = lerp(0.0062, 0.0036, dries); this.tall.value = 1; this.fair.value = 0.15 + 0.4 * smooth(9, 22, t); cloudy = 1;
      at.set(lerp(-9, 7, k), lerp(4.6, 8.5, smooth(0.2, 0.9, part)), lerp(33, 29, k)); to.set(lerp(3, -1, k), lerp(11, 6, smooth(0.1, 0.55, part)), -8); focus = 34; this.lands!.coal(t, this.clock);
    } else if (sight === 'sails') {
      this.air.value = 1; this.sea.value = -9; this.dry.value = 1; this.red.value = 1; this.fair.value = 1; this.mist.value = 0.0026; this.tall.value = 1; cloudy = 1; at.set(lerp(-8, 6, k), lerp(4.2, 5.6, k), lerp(25, 22, k)); to.set(lerp(1, -1, k), lerp(3, 3.6, k), 0); focus = 24; this.lands!.sails(t, this.clock, dt);
    } else if (sight === 'quilts') {
      dark = 0.2 * smooth(7, 17, t); cloudy = 0.5 * smooth(7, 17, t); at.set(lerp(-6, 5, k), lerp(8.6, 6.6, k), lerp(25, 22.5, k)); to.set(lerp(-1, 0.6, k), lerp(1.6, 2.2, k), 2); focus = 20; this.burrows!.fade(t, this.clock);
    } else if (sight === 'burrows') {
      dark = 0.16 * smooth(5, 0, t); cloudy = 0.4 * smooth(5, 0, t); at.set(lerp(5, -4, k), lerp(5.4, 4.6, k), lerp(23, 20.5, k)); to.set(lerp(0.8, -0.8, k), lerp(0.6, 0.9, k), 5); focus = 15; this.burrows!.dig(t, this.clock);
    } else if (sight === 'seeds') {
      this.air.value = 1; this.sea.value = -9; this.dry.value = 0.55; this.red.value = 0.12; this.fair.value = 0.8; this.mist.value = 0.006; this.tall.value = 1; cloudy = 1; focus = this.firsts!.look(t, k, at, to); this.firsts!.set(t, this.clock);
    } else if (sight === 'armour') {
      this.front.value = lerp(-130, 50, clamp((t - 6) / 13) ** 0.85); this.top.value = lerp(8, 30, smooth(7, 18, t)); this.thick.value = 0.05 * smooth(6, 9, t); dark = 0.22 + 0.09 * smooth(12, 20, t); cloudy = smooth(9, 17, t);
      at.set(lerp(7, -3, k), lerp(5.6, 7.4, k), lerp(31, 27, k)); to.set(lerp(-3, 1, k), lerp(7.2, 5.4, smooth(0.4, 0.9, part)), 0); focus = 27; this.stand(400, 99); this.tumble(t - 1); this.rule(t);
    } else if (sight === 'heirs') {
      const over = smooth(0, 5, t); this.front.value = 70; this.thick.value = 0.03 * (1 - over); this.top.value = lerp(24, 3, over); dark = 0.3 * (1 - over); cloudy = 1 - over;
      at.set(lerp(-8, 5, k), lerp(6.2, 9.4, k), lerp(29, 25, k)); to.set(lerp(1, -0.6, k), lerp(5, 7, k), 0); focus = 25; this.stand(400, 99); this.inherit(t);
    } else if (sight === 'jaws') {
      this.thick.value = 0; at.set(lerp(-7, 6, k), lerp(7, 9, k), lerp(28, 25, k)); to.set(lerp(1, -0.6, k), lerp(5, 6.4, k), 0); focus = 25; this.stand(400, 99); this.grow(99); this.swim(t + 15.5);
    } else {
      const over = smooth(9, 15.5, t); this.front.value = 70; this.thick.value = 0.04 * (1 - over); this.top.value = lerp(30, 3, over); dark = 0.3 * (1 - over); cloudy = 1 - over;
      const { sea, dry, move, collapse } = flood(t);
      this.sea.value = sea; this.dry.value = dry;
      if (this.sheet) this.sheet.position.y = sea;
      at.set(lerp(5, 8 - 13 * k, move), lerp(9, 6.4 + 3.2 * k, move), lerp(30, 29 - 4 * k, move));
      to.set(lerp(-1, -2 + 2.8 * k, move), lerp(3.2, 2.5 + 3.9 * smooth(0.3, 0.7, part), move), lerp(-6, 0, move));
      this.air.value = smooth(at.y + 1.4, at.y - 0.6, sea);
      focus = lerp(34, 25, move); this.stand(sea, collapse); this.grow(t); this.swim(t);
    }
    at.y += floorAt(at.x, at.z) * 0.5; if (tall) { at.sub(to).multiplyScalar(1.1).add(to); to.y -= 1.5; } c.aspect = innerWidth / innerHeight; c.fov = tall ? 54 : 38; c.updateProjectionMatrix(); c.position.copy(at); c.lookAt(to); c.updateMatrixWorld();
    this.water.cloud(murk, dark, 0, cloudy); this.water.update(dt, to, c, 1.7); this.snow.mesh.visible = this.air.value < 0.5; this.snow.centre.value.copy(at).lerp(to, 0.4); this.view.focus.value = damp(this.view.focus.value, focus, 2, dt || 1);
  }

  /** Trilobites feed until the bad water is close, run, and give out within it. */
  private crawl(dt: number): void {
    const { flock, list } = this.crowd!, front = this.front.value, bad = this.thick.value > 0.02 && this.now === 'smother';
    list.forEach((a, i) => {
      const gap = a.z - front, flee = bad && gap < 34 && a.air > 0.25, inside = bad && gap < 2; if (inside) a.air = Math.max(0, a.air - dt / (2.6 + a.seed * 2.4)); a.pace = damp(a.pace, (flee ? 5.4 : a.air > 0.25 ? (a.seed < 0.35 ? 0.2 : 0.9) : 0) * smooth(0, 0.6, a.air), 2.4, dt);
      const want = flee ? Math.sin(a.seed * 31) * 0.55 : a.yaw + Math.sin(this.clock * 0.35 + a.seed * 20) * 0.5, turn = ((want - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (a.air > 0.2) a.yaw += clamp(turn, -1, 1) * Math.min(1, dt * (flee ? 2.6 : 0.5)); a.x += Math.sin(a.yaw) * a.pace * dt; a.z += Math.cos(a.yaw) * a.pace * dt; a.phase += a.pace * dt * 3.4;
      for (const [mx, mz, r] of this.mounds) { const dx = a.x - mx, dz = a.z - mz, d = Math.hypot(dx, dz), room = r * 1.12 + a.size * 0.4; if (d < room && d > 0.01) { a.x = mx + dx / d * room; a.z = mz + dz / d * room; if (!flee && a.air > 0.2) a.yaw += dt * 0.9; } }
      for (let j = 0; j < i; j++) { const b = list[j], dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), room = (a.size + b.size) * 0.36; if (d < room && d > 0.01 && b.size > 0) { const w = (room - d) * Math.min(1, dt * 5) / d; a.x += dx * w; a.z += dz * w; } }
      if (a.air <= 0) a.over = damp(a.over, a.seed > 0.55 ? 1 : 0, 2.2, dt); const e = a.size * 0.3, y = floorAt(a.x, a.z), slope = Math.atan2(floorAt(a.x + Math.sin(a.yaw) * e, a.z + Math.cos(a.yaw) * e) - floorAt(a.x - Math.sin(a.yaw) * e, a.z - Math.cos(a.yaw) * e), 2 * e), hidden = !(a.size > 0);
      flock.set(i, { x: a.x, y: y + a.size * (0.085 + 0.03 * a.over), z: a.z }, hidden ? 0 : a.size, a.yaw, slope, a.phase, Math.min(1, a.pace / 2.2) * a.air, 0, 0, a.over * Math.PI * 0.94);
    });
  }
  /** After the bad water: most lie still, and only some of another size walk between them. */
  private few(): void { const rand = rng(77); this.crowd!.list.forEach((a, i) => { const alive = i % 5 === 2; a.x = alive ? (rand() - 0.5) * 22 : (rand() - 0.5) * 54; a.z = alive ? 2 + rand() * 9 : 8 - rand() * 40; a.air = alive ? 1 : 0; a.over = alive ? 0 : a.seed > 0.45 ? 1 : 0; a.pace = 0; if (alive) a.size = 2.3; else if (i % 2) a.size = 0; }); }
  private drift(t: number): void {
    const o = this.o; for (const { mesh, list } of this.nets) { list.forEach((n, i) => { const bob = Math.sin(t * 0.55 + n.seed), rise = (1 - smooth(0, 9, t)) * 9; o.position.set(n.x + t * 0.32 + Math.sin(t * 0.3 + n.seed * 3) * 0.5, n.y + bob * 0.6 + rise, n.z + Math.cos(t * 0.24 + n.seed) * 0.5); o.rotation.set(Math.sin(t * 0.42 + n.seed) * 0.13, t * 0.09 + n.seed, Math.cos(t * 0.37 + n.seed * 2) * 0.13); o.scale.set(n.size * (1 + bob * 0.03), n.size, n.size * (1 + bob * 0.03)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
    // The swimmers go backwards in slow pushes, shell first.
    for (let i = 0; i < 5; i++) { const s = i * 1.9, on = t - 10.5 + i * 0.6, push = Math.sin(t * 2.1 + s), way = [1.25, -1.45, 1.1, -1.2, 1.4][i], go = on * 2.1 - 9 + push * 0.18, x = [-7, 9, -20, 22, -6][i] + Math.sin(way) * go, z = [8, 1, -9, -18, -28][i] + Math.cos(way) * go * 0.5; this.squids!.set(i, { x, y: [5.9, 12.5, 15, 11, 18][i] + push * 0.12, z }, on > -4 ? [4.4, 3.6, 5, 5, 6][i] : 0, way + Math.PI, 0.05 + push * 0.03, t * 3 + s, 0.6, 0.12 + 0.1 * push); }
  }
  /** Lilies stand while there is water to hold them up, and lie down as it leaves them. */
  private stand(sea: number, t = 0): void {
    const o = this.o; for (const { mesh, spots, tall } of this.crops) { if (!mesh.visible || this.corals.some((c) => c.mesh === mesh)) continue; spots.forEach((s, i) => {
      const y = floorAt(s.x, s.z), h = s.size * tall, limp = mesh === this.last, gone = limp ? smooth(9, 12, t) : 0, down = limp ? smooth(1.5 + s.fall * 3, 5.5 + s.fall * 3, t) ** 2 : tall ? smooth(y + h * lerp(0.98, 0.72, s.fall), y + h * 0.16, sea) ** 1.5 : 0, sway = tall ? Math.sin(this.clock * 0.8 + s.x * 0.05 + s.turn) * 0.05 * (1 - down) : (s.fall - 0.5) * 0.4;
      o.position.set(s.x, y - 0.05 * s.size + down * 0.25 - gone * 1.6, s.z); o.rotation.set(sway + down * (1.5 - 0.06 * s.fall), s.turn, sway * 0.5, 'YXZ'); o.scale.setScalar(s.size * (limp ? Math.max(0.0001, smooth(0, 14, sea)) : 1)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }); mesh.instanceMatrix.needsUpdate = true; }
  }
  private grow(t: number): void { const o = this.o; for (const { mesh, spots } of this.corals) { spots.forEach((s, i) => { const at = 11.5 + s.at * 8, k = smooth(at, at + 3.6, t); o.position.set(s.x, floorAt(s.x, s.z) - 0.15 * s.size, s.z); o.rotation.set(0, s.turn, 0, 'YXZ'); o.scale.set(s.size * Math.max(1e-4, k), s.size * Math.max(1e-4, k) * lerp(0.75, 1.15, s.fall), s.size * Math.max(1e-4, k)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; } }
  /** The sea floor on both sides of the end of the Devonian: a few small lilies and armoured fish before it, a meadow of lilies and the heirs of the sea after it. */
  private async bottleneck(high: boolean): Promise<void> {
    const painted = () => new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), bone = new THREE.MeshPhysicalNodeMaterial({ color: 0x9c8f72, roughness: 0.6, side: THREE.DoubleSide }), fine = high ? 1 : 0.6;
    const shells = this.crop(valve(), bone, this.spread(260, [0.5, 1.2], 6)); this.own('armour', shells.mesh, this.crop(lily(44, fine), painted(), this.spread(34, [0.16, 0.26], 15, 90), 24).mesh); (this.sets.heirs ??= []).push(shells.mesh); await pause();
    for (let i = 0; i < 3; i++) { const spots = this.spread(44, [0.3, 0.62], 19, 100); spots.unshift({ x: [-9, 9.4, 3][i], z: [5, 3, -7][i], size: [0.5, 0.56, 0.66][i], turn: i * 2, at: 0, fall: 0.3 }, { x: [-12, 12.5, -3][i], z: [0, -2, -12][i], size: 0.52, turn: i, at: 0, fall: 0.6 }); this.own('heirs', this.crop(lily(50 + i, fine, i === 1), painted(), spots, 24).mesh); await pause(); }
    for (const [id, count] of [['eastmanosteus', 3], ['goniatite', high ? 12 : 7]] as const) { this.fish[id] = gogoFlock(id, count, high ? 1.3 : 0.7); this.own('armour', this.fish[id].mesh); await pause(); }
    for (const [id, count] of [['stethacanthus', 1], ['falcatus', 3], ['falcatusmale', 2], ['echinochimaera', 2], ['belantsea', 1], ['kalops', high ? 18 : 11]] as const) { this.fish[id] = gulchFlock(id, count, high ? 1.3 : 0.7); this.own('heirs', this.fish[id].mesh); await pause(); }
    for (const id in this.fish) { this.fish[id].room = 0; for (let i = 0; i < this.fish[id].count; i++) this.fish[id].exact.add(i); }
  }
  /** One fish on its way: where it is comes from `path`, and where it looks from where it goes next. `limp` rolls it over. */
  private lead(t: number, id: string, i: number, start: number, path: (s: number) => [number, number, number], length: number, beat: number, act = 0, limp = 0): void {
    const s = t - start, f = this.fish[id]; if (s < 0) { f.set(i, { x: 0, y: -90, z: 0 }, 0, 0, 0, 0, 0); return; } const a = path(s), b = path(s + 0.05), c = path(s + 0.6), d = path(s + 0.55), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), next = Math.atan2(c[0] - d[0], c[2] - d[2]);
    f.set(i, { x: a[0], y: a[1], z: a[2] }, length, yaw, clamp(Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])), -0.5, 0.5) * (1 - limp), t * beat * (1 - 0.6 * limp) + i * 2, lerp(0.65, 0.04, limp), act, clamp((((next - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 0.5, -0.4, 0.4), limp * 1.35);
  }
  /** Armoured hunters cruise, until the bad water takes them. */
  private rule(t: number): void {
    const out = (from: number, way: number, slow: number) => (s: number) => from + way * (1 - Math.exp(-s / slow)), sink = (at: number) => smooth(at, at + 7, t), x0 = out(-27, 31, 8), x1 = out(30, -25, 9), x2 = out(-44, 60, 11);
    this.lead(t, 'eastmanosteus', 0, 0, (s) => [x0(s), 10.5 - 6.5 * smooth(13.5, 21, s) + Math.sin(s * 0.5) * 0.5, 5 + Math.sin(s * 0.22) * 4], 15, 4, 0.25 * Math.max(0, Math.sin(t * 0.8)), sink(13.5)); this.lead(t, 'eastmanosteus', 1, 0, (s) => [x1(s), 14 - 9 * smooth(11, 20, s), -14 + Math.sin(s * 0.3) * 3], 12, 4.4, 0, sink(11.5)); this.lead(t, 'eastmanosteus', 2, 0, (s) => [x2(s), 19 - 9 * smooth(10, 20, s), -32], 14, 4, 0, sink(10));
    for (let i = 0; i < this.fish.goniatite.count; i++) { const r = rng(i * 17 + 3), x = r() * 44 - 22, y = 3 + r() * 9, z = 8 - r() * 30, w = r() * 6, v = (r() - 0.5) * 1.4, down = smooth(12 + r() * 3, 21, t); this.lead(t, 'goniatite', i, 0, (s) => [x + v * s + 0.04 * s, lerp(y + Math.sin(s * 0.9 + w) * 0.5, 0.6 + floorAt(x, z), down), z + 0.5 * Math.sin(s * 0.3 + w)], lerp(1.3, 2.3, r()), 3, 0, down * 0.9); }
  }
  /** Sharks small and strange, and a shoal of fish with rayed fins. */
  private inherit(t: number): void {
    this.lead(t, 'stethacanthus', 0, 5.5, (s) => [25 - s * 3, 10.4 + Math.sin(s * 0.5) * 0.6, 3 + Math.sin(s * 0.34) * 5], 11.5, 5, 0.1); for (let i = 0; i < 3; i++) this.lead(t, 'falcatus', i, 7 + i * 0.5, (s) => [-22 + s * 3.1 - i * 1.6, 7 + i * 1.5 + Math.sin(s * 0.7 + i) * 0.4, 7 - i * 3.4 + Math.sin(s * 0.4 + i) * 1.4], 4.6, 7); for (let i = 0; i < 2; i++) this.lead(t, 'falcatusmale', i, 7.6 + i, (s) => [-25 + s * 3.2 - i * 2, 9.6 + i * 1.2 + Math.sin(s * 0.6 + i * 2) * 0.4, 2 - i * 6], 4.8, 7);
    for (let i = 0; i < 2; i++) this.lead(t, 'echinochimaera', i, 8.5 + i * 1.4, (s) => [14 - s * 1.5 + i * 3, 4.2 + i * 1.2 + Math.sin(s * 0.8 + i) * 0.3, 11 - i * 5 - s * 0.3], 3.4, 7); this.lead(t, 'belantsea', 0, 9.5, (s) => [-14 + s * 1.3, 3.4 + Math.sin(s * 0.7) * 0.3, 10 - s * 0.4], 4.2, 5);
    for (let i = 0; i < this.fish.kalops.count; i++) { const r = rng(i * 13 + 5), ox = r() * 12 - 6, oy = r() * 5 - 2.5, oz = r() * 8 - 4, w = r() * 6; this.lead(t, 'kalops', i, 11.5, (s) => [-29 + s * 4.1 + ox, 11 + Math.sin(s * 0.5) * 1.1 + oy * 0.9 + Math.sin(s * 1.1 + w) * 0.3, 9 + Math.sin(s * 0.42) * 3 + oz * 0.7], lerp(2.6, 3.5, r()), 8); }
  }
  private swim(t: number): void {
    const put = (id: string, i: number, start: number, path: (s: number) => [number, number, number], length: number, beat: number, act = 0) => {
      const s = t - start, f = this.fish[id]; if (s < 0) { f.set(i, { x: 0, y: -90, z: 0 }, 0, 0, 0, 0, 0); return; } const a = path(s), b = path(s + 0.05), c = path(s + 0.6), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), next = Math.atan2(c[0] - path(s + 0.55)[0], c[2] - path(s + 0.55)[2]);
      f.set(i, { x: a[0], y: a[1], z: a[2] }, length, yaw, Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])), t * beat + i, 0.65, act, clamp(((next - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.5, -0.4, 0.4));
    };
    for (let i = 0; i < this.fish.spinyfish.count; i++) { const r = rng(i * 13 + 5), ox = r() * 11 - 5.5, oy = r() * 5 - 2.5, oz = r() * 8 - 4, w = r() * 6; put('spinyfish', i, 15.5, (s) => [-38 + s * 5.6 + ox, 13 + Math.sin(s * 0.5) * 1.3 + oy + Math.sin(s * 1.1 + w) * 0.3, -9 + Math.sin(s * 0.42) * 6 + oz], lerp(2.2, 3, r()), 9); }
    put('entelognathus', 0, 17.2, (s) => [17 - s * 2.6, 8.4 + Math.sin(s * 0.6) * 0.6, 4 + Math.sin(s * 0.4) * 6], 7.2, 5, Math.max(0, Math.sin(t * 0.9)) * 0.4); put('guiyu', 0, 16.4, (s) => [30 - s * 3, 14, -16 + s * 0.8], 6.5, 6); put('guiyu', 1, 17.6, (s) => [-28 + s * 3.4, 7.6, -20 + s * 0.6], 6, 6); put('guiyu', 2, 20, (s) => [34 - s * 3.2, 9, -30], 6, 6);
    for (let i = 0; i < 2; i++) put('dunyu', i, 16.8 + i * 1.3, (s) => [-17 + s * 2.2 - i * 3, 3.4 + i * 1.4 + Math.sin(s * 0.7 + i) * 0.4, 9 - i * 5 - s * 0.55], 4.6, 6);
  }

  render(): void { const was = this.renderer.toneMappingExposure; this.renderer.toneMappingExposure = lerp(SHALLOW.exposure, 1.05, this.air.value); this.view.render(); this.renderer.toneMappingExposure = was; }
  /** Lets go of everything, and leaves the water of the next sea clear. */
  dispose(): void { this.water.cloud(0, 0); this.scene.environment?.dispose(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
