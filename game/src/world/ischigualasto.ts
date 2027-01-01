import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cross, float, hash, instanceIndex, mix, mod, normalView, normalWorld, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { herrerasaurus, HERRERASAURUS_COAT } from '../creature/herrerasaurus.ts';
import { plainHide, PLAIN_COAT, type PlainKind } from '../creature/ischigualasto-beasts.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { Strider, StriderHide } from '../creature/strider.ts';
import type { Company } from '../game/chapter.ts';
import type { Herrerasaurus } from '../game/herrerasaurus.ts';
import { ashore, channel, FLOW, HALF, nearest, PANS, plain, REACH, river, STANDS } from '../game/ischigualasto.ts';
import { near, RAIN, type Id, type Walker } from '../game/open-plain.ts';
import type { OpenAir } from './air.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import { lookThrough, seen } from './coral.ts';
import { crackTexture } from './flats.ts';
import type { Obstacle } from './flora.ts';
import { Garden, rooted, shaped } from './garden.ts';
import { Meadow } from './meadow.ts';
import type { Spot } from './orsten.ts';
import { tuft, jointed, mat, rosette, shrub, stalks } from './plain-plants.ts';
import { pinions, sitter } from './rift-plants.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { print } from './texas.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { TIDE } from './tide.ts';
import type { Silt } from './water.ts';

const TAU = Math.PI * 2, MUD: P3 = [0.36, 0.22, 0.13];
/** The pan or river closest to the player: its middle, how wide it is, and how high its water stands. Only that one wets the ground around it in the picture, as all others are too far off to tell. */
const POOL = uniform(new THREE.Vector4(1e6, 1e6, 1, -1e6));
const middle = (z: any) => sin(z.div(5200)).mul(900).add(sin(z.div(1900).add(1)).mul(350)).add(18600) as any;
/** How high water stands over a place, and far below the ground where there is none. */
const stands = (xz: any): any => xz.x.sub(middle(xz.y)).abs().lessThan(HALF + 260).select(float(FLOW), xz.sub((POOL as any).xy).length().lessThan((POOL as any).z).select((POOL as any).w, float(-1e6)));

/** A wide, dry plain under a high sky. The place lay about as far south as New Zealand does today. The light is ours. */
export const PLAIN_AIR: OpenAir = {
  below: [0.03, 0.026, 0.014], level: [0.13, 0.1, 0.06], above: [0.42, 0.42, 0.4], haze: 0.003, sun: 0xffe2bd, sunlight: 6.1, sky: 0xb9c6d4, bounce: 0x8d6242, skylight: 0.62, fill: 0.34,
  mirror: [[0.17, 0.1, 0.055], [0.6, 0.56, 0.48], [0.34, 0.45, 0.6]], exposure: 0.94, ripple: 0, shafts: 0, snow: [0.42, 0.3, 0.17], lamp: 0.5,
  air: { zenith: [0.09, 0.2, 0.42], horizon: [0.58, 0.57, 0.52], low: [0.36, 0.24, 0.15], sun: [0.8, 0.4, -0.45], glow: 1.1, cloud: 0.34, haze: 0.000014, mist: { thick: 0.00001, high: 500, color: [0.72, 0.56, 0.4] }, water: { fade: [0.011, 0.014, 0.026], color: [0.12, 0.088, 0.046], level: stands }, shade: 34, tall: 500, far: 60000 },
};

/** What the ground needs to know about the whole plain: how close a channel is, how much grows there now, and how wet the rain has left it. One point of it is nearly two metres wide. */
const SIDE = 256;
export class Field {
  readonly map: THREE.DataTexture; private data = new Uint8Array(SIDE * SIDE * 4); private row = 0; private wet = new Float32Array(SIDE * SIDE);
  constructor() {
    this.map = new THREE.DataTexture(this.data, SIDE, SIDE); this.map.minFilter = this.map.magFilter = THREE.LinearFilter; this.map.wrapS = this.map.wrapT = THREE.ClampToEdgeWrapping;
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const [x, z] = this.place(i, j); this.data[(j * SIDE + i) * 4] = 255 * (1 - channel(x, z) / 700); this.data[(j * SIDE + i) * 4 + 3] = 255; } this.map.needsUpdate = true;
  }
  private place(i: number, j: number): [number, number] { return [((i + 0.5) / SIDE - 0.5) * 2 * REACH, ((j + 0.5) / SIDE - 0.5) * 2 * REACH]; }
  /** Works out a few rows in each frame, and all of them when `whole`. */
  update(P: Herrerasaurus['plain'], whole = false): void {
    for (let n = 0; n < (whole ? SIDE : 3); n++) { const j = this.row; for (let i = 0; i < SIDE; i++) { const [x, z] = this.place(i, j), k = j * SIDE + i, rain = P.wetness({ x, z }); this.data[k * 4 + 1] = 255 * clamp(P.lush(x, z)); this.wet[k] = Math.max(rain, this.wet[k] - 0.045); this.data[k * 4 + 2] = 255 * this.wet[k]; } if (++this.row >= SIDE) { this.row = 0; this.map.needsUpdate = true; } }
  }
}
const FIELD = new Field();
/**
 * The ground: reddish-brown muddy sand, and broad sheets of greenish-grey sand between, with specks of white lime that grew in the soil (Burrows and others 2012). Where it has rained a thin green skin and low plants
 * cover it. The floors of the pans are dark mud that cracks as it dries, and the beds of the channels are pale sand.
 */
function soil(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), fine = size > 512, grain = mudTexture(size), mask = maskTexture(size), crack = crackTexture(512), p = positionWorld.xz as any, y = (positionWorld as any).y, a = texture(grain, p.div(61)) as any, b = texture(grain, p.yx.div(223).add(0.37)) as any, away = positionWorld.sub(cameraPosition).length() as any, /* Far off the small patches even out, and only broad ones are left, so that nothing repeats on the hills. */ mid = mix(texture(mask, p.yx.div(610).add(0.31)), vec4(0.5), smoothstep(2500, 9000, away)) as any, big = mix(texture(mask, p.div(3700).add(0.17)), texture(mask, p.yx.div(23000).add(p.div(61000)).add(0.4)), smoothstep(4000, 13000, away)) as any, close = smoothstep(420, 40, away);
  const field = texture(FIELD.map, p.div(2 * REACH).add(0.5)) as any, off = p.x.sub(middle(p.y)).abs().sub(HALF) as any, high = stands(p), above = y.sub(high).add(mid.r.sub(0.5).mul(7)) as any, under = smoothstep(0.6, -2.5, above) as any, damp_ = smoothstep(17, 1.5, above).max(field.b.mul(0.85)) as any, pan = smoothstep(30, 12, y.add(mid.g.sub(0.5).mul(9))).mul(smoothstep(60, 420, off)) as any, bank = smoothstep(330, 20, off) as any, run = smoothstep(0.8, 0.9, field.r.add(mid.g.sub(0.5).mul(0.07))) as any;
  const tone = a.a.mul(0.45).add(b.a.mul(0.35)).add(mid.g.mul(0.25)) as any, red = mix(vec3(0.15, 0.07, 0.038), vec3(0.47, 0.275, 0.155), smoothstep(0.25, 0.85, tone)), grey = mix(vec3(0.15, 0.135, 0.09), vec3(0.45, 0.405, 0.28), smoothstep(0.25, 0.85, tone)), which = smoothstep(0.44, 0.62, big.g.mul(0.72).add(mid.b.mul(0.0)).add(mid.r.mul(0.2)).add(b.a.sub(0.5).mul(0.16))) as any, mottle = smoothstep(0.56, 0.72, mid.a.mul(0.6).add(b.b.mul(0.4))) as any;
  const open = mix(mix(red, grey, which), mix(grey.mul(0.9), red.mul(1.05), which), mottle.mul(0.5)) as any, sand = mix(vec3(0.3, 0.205, 0.115), vec3(0.66, 0.5, 0.32), tone).mul(p.x.mul(0.4).add(p.y.mul(0.9)).add(mid.g.mul(60)).mul(6.283 / 13).sin().mul(0.07).add(1)), slick = mix(vec3(0.06, 0.038, 0.023), vec3(0.21, 0.135, 0.082), tone), floor = mix(vec3(0.115, 0.07, 0.045), vec3(0.37, 0.25, 0.165), tone);
  const c1 = texture(crack, p.div(520).add(mid.xy.sub(0.5).mul(0.03))) as any, c2 = (fine ? texture(crack, p.yx.div(171).add(0.4).add(b.xy.sub(0.5).mul(0.012))) : vec4(1, 0.5, 0.5, 1)) as any, parched = pan.max(smoothstep(0.52, 0.68, mid.r.mul(0.6).add(big.r.mul(0.4))).mul(0.55)).mul(smoothstep(5, 15, above)).mul(field.b.oneMinus()).mul(run.oneMinus()).mul(smoothstep(0.55, 0.3, field.r)).mul(smoothstep(0.75, 0.3, field.g).max(pan)) as any, seams = smoothstep(0.02, 0.1, c1.r).mul(smoothstep(0.03, 0.2, c2.r).mul(0.45).add(0.55)) as any;
  // A green skin and creeping plants: patches where little grows, and nearly closed where it has rained.
  const grows = field.g.mul(smoothstep(-2, 12, above)).mul(run.mul(0.7).oneMinus()) as any, cover = smoothstep(grows.oneMinus().mul(0.5).add(0.47), grows.oneMinus().mul(0.5).add(0.6), mid.g.mul(0.5).add(big.a.mul(0.16)).add(b.a.mul(0.24)).add(a.a.mul(0.16))).mul(smoothstep(0.06, 0.3, grows)).mul(0.86) as any, green = mix(vec3(0.045, 0.07, 0.02), vec3(0.235, 0.285, 0.085), smoothstep(0.2, 0.85, a.a.mul(0.6).add(b.a.mul(0.4)))).mul(mix(vec3(1.15, 0.95, 0.8), vec3(0.85, 1.05, 0.9), mid.b.min(mid.r))) as any;
  const tiny = texture(grain, p.div(9.3).add(0.6)) as any, speck = smoothstep(0.79, 0.86, tiny.a).mul(close).mul(smoothstep(0.45, 0.6, mid.a)) as any, land = mix(mix(mix(open, floor, pan), sand, run.max(bank.mul(0.75))), green, cover) as any, dry = land.mul(mix(float(1), seams.mul(0.78).add(0.22), parched)).mul(c1.a.mul(0.24).mul(parched).add(0.9)) as any;
  const dug = smoothstep(0.1, 1.2, attribute('dug', 'float') as any), base = mix(mix(dry, mix(slick, dry.mul(0.52), smoothstep(3, 15, above)), damp_.mul(0.85)), slick.mul(1.25), under).mul(tiny.a.sub(0.5).mul(close).mul(0.8).add(1)).mul(b.b.sub(0.5).mul(0.35).add(1)) as any;
  m.colorNode = vec4(mix(mix(base, vec3(0.62, 0.56, 0.46), speck.mul(cover.oneMinus()).mul(0.65)), vec3(0.11, 0.06, 0.036), dug.mul(0.6)), 1); m.emissiveNode = base.mul(under).mul(vec3(0.3, 0.26, 0.18)); m.metalness = 0; m.roughnessNode = mix(float(0.96), mix(float(0.24), float(0.6), a.a), damp_.mul(under.oneMinus()).mul(0.9));
  const lip = c1.gb.sub(0.5).mul(smoothstep(0.16, 0.02, c1.r)).mul(-1.8).add(c2.gb.sub(0.5).mul(smoothstep(0.22, 0.03, c2.r)).mul(-0.9)).mul(parched), bump = a.xy.sub(0.5).mul(cover.mul(-0.45).add(0.9)).add(tiny.xy.sub(0.5).mul(close).mul(0.9)).add(b.xy.sub(0.5).yx.mul(0.6)).add(lip) as any;
  m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(bump.x, 0, bump.y).mul(under.mul(-0.6).add(1)).mul(smoothstep(7000, 900, away))).normalize(), 0)).xyz.normalize(); return m;
}
export const PLAIN_FLOOR: Floor = { size: 2400, cells: 400, deep: 2, heap: 1.4, height: plain, material: soil, span: 72000, coarse: 160 };

/** The skin of mats that lie flat on the ground: dark and a little shiny where they are wet. The farthest ones sink into the ground. */
function creep(): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, side: THREE.DoubleSide }), edge = (m.userData.edge = uniform(1e6)) as any, p = positionLocal as any, t = (texture(mudTexture(256), (positionWorld as any).xz.div(17)) as any).a, grow = attribute('grow', 'float') as any; m.colorNode = vec4((attribute('tint', 'vec4') as any).xyz.mul(t.mul(1.3).add(0.3)).mul(mix(vec3(0.8, 0.82, 0.9), vec3(1.5, 1.02, 0.95), grow.mul(917.31).fract())), 1); m.positionNode = vec3(p.x, p.y.sub(grow.mul(0.2).mul(smoothstep(edge.mul(0.68), edge, p.xz.sub((cameraPosition as any).xz).length()))), p.z) as any; return m; }
/** One kind of animal: a few in full for those close by, and many simple ones for the herds in the distance. */
class Crew {
  readonly fine: Herd; readonly plain: Herd; private arts: (Beast | Strider)[]; private crowd: (Beast | Strider)[]; private who: (Walker | null)[]; private reach: number; private turn = 0;
  constructor(make: (detail: number) => Beast['hide'], coat: (typeof PLAIN_COAT)[PlainKind], detail: [number, number], few: number, all: number, reach: number) {
    const a = make(detail[0]), b = make(detail[1]), body = (h: Beast['hide'], i: number) => (h instanceof StriderHide ? new Strider(h, i * 0.37) : new Beast(h as never, i * 0.37)); this.fine = new Herd(a, few, coat); this.plain = new Herd(b, all, coat); this.fine.room = this.plain.room = 0.05; this.fine.far = 1e5; this.plain.far = 1e5; this.arts = Array.from({ length: few }, (_, i) => body(a, i)); this.crowd = Array.from({ length: all }, (_, i) => body(b, i)); this.who = Array(few).fill(null); this.reach = reach;
  }
  get meshes(): THREE.Mesh[] { return [this.fine.mesh, this.plain.mesh]; }
  update(list: Walker[], eye: { x: number; z: number }, dt: number, C: PlainCompany): void {
    this.turn++; for (let i = 0; i < this.who.length; i++) { const w = this.who[i]; if (w && (w.gone || near(w, eye) > this.reach * 1.25)) { this.who[i] = null; this.fine.hide(i); } }
    list.forEach((w, i) => {
      if (w.gone) { const k = this.who.indexOf(w); if (k >= 0) { this.who[k] = null; this.fine.hide(k); } return this.plain.hide(i); } const d = near(w, eye); let k = this.who.indexOf(w); if (k < 0 && d < this.reach) { k = this.who.indexOf(null); if (k >= 0) { this.who[k] = w; this.arts[k].put(w.x, w.y, w.z, w.yaw); } }
      if (k >= 0) { this.plain.hide(i); this.pose(this.fine, this.arts[k], k, w, dt, C, true); return; }
      // Far off one step in two or in four is enough.
      const skip = d > 9000 ? 4 : d > 4000 ? 2 : 1; if ((this.turn + i) % skip) return; this.pose(this.plain, this.crowd[i], i, w, dt * skip, C, d < 3000);
    });
  }
  private pose(herd: Herd, a: Beast | Strider, i: number, w: Walker, dt: number, C: PlainCompany, prints: boolean): void {
    a.stance.length = w.L; a.update(dt, { speed: w.speed / w.L, land: 1, turn: w.turn, jaw: w.jaw, nod: w.nod, look: w.look, crouch: w.crouch, shake: w.shake, down: w.down, flat: true, hug: true, back: false, at: { x: w.x, y: w.y, z: w.z, yaw: w.yaw } } as never, C.height);
    if (prints) for (const p of a.prints) C.tread(p.x, p.z, p.yaw, w.L * (p.hind ? 0.058 : 0.052), p.left, w.speed / w.L); a.prints.length = 0; herd.show(i, a.stance, C.depth(w.x, w.z) > w.L * 0.03 ? 1 : 1.75);
  }
}
interface Mark { x: number; z: number; yaw: number; size: number; age: number; left: boolean }
interface Wisp { x: number; y: number; z: number; age: number; life: number; long: number; warm: number; bend: number }
type Weather = { murk: number; dark: number; roar: number; x: number; z: number; warm: number; overcast: number; moon: number; fall: number; sun: [number, number, number] };
const WISPS = 90;

/** Everybody on the plain besides the player. The rules in `open-plain.ts` say where they are and what they do. */
export class PlainCompany implements Company {
  readonly root = new THREE.Group(); game: Herrerasaurus | null = null; readonly tide: Tide; private crews: Record<Id, Crew>; private bugs: THREE.InstancedMesh; private wings: THREE.InstancedMesh; private marks: Mark[] = []; private trod: THREE.InstancedMesh; private blood: THREE.InstancedMesh; private wisps: Wisp[] = []; private air: THREE.InstancedMesh; private hue: THREE.InstancedBufferAttribute; private rings: { x: number; z: number; age: number; life: number; wide: number }[] = []; private hoops: THREE.InstancedMesh; private silt: Silt | null = null; private wake = 0; private low: boolean; private ground: Terrain;
  constructor(terrain: Terrain, tide: Tide, low: boolean) {
    this.ground = terrain; this.tide = tide; this.low = low; const beast = (k: PlainKind, fine: number, all: number, few: number, reach: number, rest = low ? 0.03 : 0.08) => new Crew((d) => plainHide(k, d), PLAIN_COAT[k], [low ? fine * 0.34 : fine, rest], few, all, reach);
    this.crews = { hyperodapedon: beast('hyperodapedon', 0.5, 34, low ? 3 : 6, low ? 900 : 1500), younghyperodapedon: beast('younghyperodapedon', 0.42, 12, 3, low ? 700 : 1100), exaeretodon: beast('exaeretodon', 0.55, 10, low ? 2 : 3, low ? 1100 : 1800), ischigualastia: beast('ischigualastia', 0.42, 11, low ? 2 : 4, low ? 1500 : 2600), saurosuchus: beast('saurosuchus', 0.7, 2, low ? 1 : 2, low ? 2400 : 4000), herrerasaurus: new Crew((d) => new StriderHide(herrerasaurus(0), d), HERRERASAURUS_COAT, [low ? 0.25 : 0.6, 0.06], 1, 1, low ? 1800 : 3000) };
    const dark = (color: number, opacity: number, roughness: number, lift: number) => new THREE.MeshStandardMaterial({ color, roughness, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -lift, polygonOffsetUnits: -lift }), flat = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), tint = (attribute('tint', 'vec4') as any).xyz;
    this.trod = new THREE.InstancedMesh(print(), dark(0x2f180c, 0.5, 0.9, 4), low ? 240 : 620); const soaked = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), wp = positionWorld as any, soak = texture(mudTexture(256), wp.xz.div(61)) as any, thick = smoothstep(0.1, -0.5, (positionGeometry as any).xz.length().add(soak.a.sub(0.5).mul(1.5)).sub(0.72)); soaked.colorNode = vec4(mix(vec3(0.085, 0.022, 0.012), vec3(0.03, 0.005, 0.004), thick), 1); soaked.opacityNode = thick.mul(0.92); this.blood = new THREE.InstancedMesh(flat, soaked, 40);
    // A wisp of dust or of scent is a flat ribbon that fades at its ends and edges.
    const ribbon = new THREE.PlaneGeometry(1, 1, 1, 14).rotateX(-Math.PI / 2); this.hue = new THREE.InstancedBufferAttribute(new Float32Array(WISPS * 2), 2); ribbon.setAttribute('breath', this.hue); const thin = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), g = positionGeometry as any, br = attribute('breath', 'vec2') as any, run = g.z.add(0.5), body = smoothstep(0.5, 0.05, g.x.abs()).mul(smoothstep(0, 0.35, run)).mul(smoothstep(1, 0.6, run)), fleck = (texture(mudTexture(256), wp.xz.div(90).add(wp.y.div(40))) as any).a; thin.colorNode = vec4(mix(vec3(0.8, 0.66, 0.48), vec3(1.25, 0.36, 0.12), br.y), 1); thin.opacityNode = body.mul(br.x).mul(fleck.mul(0.9).add(0.35));
    this.air = new THREE.InstancedMesh(ribbon, thin, WISPS); this.air.renderOrder = 4; this.hoops = new THREE.InstancedMesh(new THREE.RingGeometry(0.955, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0dfc0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }), 40); this.hoops.renderOrder = 2;
    const winged = (rough: number, clear: number) => { const o = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: THREE.DoubleSide, transparent: clear < 1, opacity: clear }); o.colorNode = vec4(tint.mul(clear < 1 ? 0.7 : 0.8), 1); return o; }, K = () => new Kit(low ? 0.5 : 1); this.bugs = new THREE.InstancedMesh(shaped(sitter(K())), winged(0.45, 1), 12); this.wings = new THREE.InstancedMesh(shaped(pinions(K())), winged(0.3, 0.8), 24); this.bugs.castShadow = true;
    for (const m of [this.bugs, this.wings, this.trod, this.blood, this.air, this.hoops]) { m.frustumCulled = false; m.count = 0; this.root.add(m); } this.trod.receiveShadow = this.blood.receiveShadow = true; this.root.add(...Object.values(this.crews).flatMap((c) => c.meshes));
  }
  stir(s: Silt): void { this.silt = s; } height = (x: number, z: number): number => this.ground.height(x, z); depth = (x: number, z: number): number => (this.game ? this.game.plain.depth(x, z) : -1);
  puff(x: number, y: number, z: number, size: number): void { this.silt?.puff(x, y, z, size); }
  ripple(x: number, z: number, wide: number, life = 1.4): void { if (this.depth(x, z) < 1) return; if (this.rings.length > 38) this.rings.shift(); this.rings.push({ x, z, age: 0, life, wide }); }
  /** Presses a foot into the ground, and raises dust where that is dry. */
  tread(x: number, z: number, yaw: number, size: number, left: boolean, fast = 0): void { const P = this.game?.plain, h = this.height(x, z); if (!P) return; if (P.depth(x, z) > 2) return this.ripple(x, z, size * 2.4, 1); this.marks.push({ x, z, yaw, size, age: 0, left }); if (this.marks.length > this.trod.instanceMatrix.count + 700) this.marks.splice(0, 200); if (fast > 1.1 && h > 26 && P.wetness({ x, z }) < 0.1) this.puff(x, h + size * 0.3, z, size * 1.1); }
  *all(): Generator<Local> { const G = this.game; if (!G) return; const P = G.plain; for (const b of [...P.walkers, ...P.hunters.map((h) => h.body)]) if (!b.gone && b.harm < 1) yield { id: b.id === 'younghyperodapedon' ? 'hyperodapedon' : b.id, x: b.x, y: b.y + b.L * 0.12, z: b.z, length: b.L }; }
  gather(): void { this.marks.length = this.rings.length = this.wisps.length = 0; } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  /** The sun comes up over the river, stands in the north at noon and goes down over the plain. At night the moon takes the same way. */
  weather(): Weather {
    const P = this.game?.plain; if (!P) return { murk: 0, dark: 0, roar: 0, x: 0, z: 0, warm: 0, overcast: 0, moon: 0, fall: 0, sun: [0.6, 0.6, -0.5] }; const t = P.hour, moon = t > 0.755, a = Math.PI * clamp(moon ? (t - 0.755) / 0.245 : t / 0.755, 0.045, 0.955), m = this.game!.me, wet = P.wetness(m), over = P.storm.force * smooth(RAIN * 1.9, RAIN * 0.5, near(m, P.storm)), w = P.wind, k = 30 + 130 * over;
    return { murk: 0.25 * P.heat * (1 - over), dark: 0.1 * over, moon: 0.8 * P.night, warm: P.dusk * (1 - 0.8 * over), overcast: 0.72 * over, roar: 0.3 * wet, x: Math.sin(w) * k, z: Math.cos(w) * k, fall: 0, sun: [Math.cos(a), 0.1 + 0.82 * Math.sin(a), -0.42 - 0.25 * Math.sin(a)] };
  }
  update(dt: number, me: THREE.Vector3): void {
    const G = this.game; if (!G) return; const P = G.plain, m = G.me, g = this.height, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), one = new THREE.Vector3(); seen.at.value.set(m.x, m.y + m.L * 0.16, m.z); seen.wide.value = m.L * 0.3;
    const { n: pan, out } = nearest(m.x, m.z), p = PANS[pan], holds = P.holds(pan), by = ashore(m.x, m.z) < (out - 1) * p.r; POOL.value.set(p.x, p.z, p.r * 1.04, holds ? P.stands(pan) : -1e6); this.tide.set(by ? FLOW : holds ? P.stands(pan) : p.low - 8); Herd.line.value = by || holds ? this.tide.level : -1e9;
    for (const id of Object.keys(this.crews) as Id[]) this.crews[id].update(id === 'saurosuchus' || id === 'herrerasaurus' ? P.hunters.filter((h) => h.body.id === id).map((h) => h.body) : P.walkers.filter((w) => w.id === id), me, dt, this);
    let bn = 0, wn = 0; for (const b of P.bugs) { if (b.gone || near(b, me) > 1700) continue; const y = g(b.x, b.z) + b.long * 0.1 + 46 * b.up; this.bugs.setMatrixAt(bn++, M.compose(at.set(b.x, y, b.z), q.setFromEuler(e.set(b.air < 0 ? 0 : -0.35, b.yaw, 0)), one.setScalar(b.long * 1.25))); if (b.air >= 0) for (const s of [1, -1]) this.wings.setMatrixAt(wn++, M.compose(at.set(b.x, y + b.long * 0.05, b.z), q.setFromEuler(e.set(-0.35, b.yaw, s * 0.9 * Math.sin(b.air * 52 + b.seed))), one.set(s * b.long * 1.25, b.long, b.long * 1.25))); } this.done(this.bugs, bn); this.done(this.wings, wn);
    const tilt = (x: number, z: number, yaw: number, s: number) => { const f = Math.sin(yaw), c = Math.cos(yaw); return q.setFromEuler(e.set(-Math.atan2(g(x + f * s, z + c * s) - g(x - f * s, z - c * s), 2 * s), yaw, Math.atan2(g(x + c * s, z - f * s) - g(x - c * s, z + f * s), 2 * s))); };
    let n = 0; const most = this.trod.instanceMatrix.count, far = Math.max(1400, 11 * m.L); this.marks = this.marks.filter((o) => (o.age += dt) < 120); for (let i = this.marks.length - 1; i >= 0 && n < most; i--) { const o = this.marks[i], s = o.size * clamp((120 - o.age) / 30); if (near(o, me) > far) continue; this.trod.setMatrixAt(n++, M.compose(at.set(o.x, g(o.x, o.z) + 0.3 + o.size * 0.012, o.z), tilt(o.x, o.z, o.yaw, Math.max(6, o.size)), one.set(o.left ? s : -s, 1, s))); } this.done(this.trod, n);
    n = 0; for (const w of P.dead) if (near(w, me) < 4000) for (let i = 0; i < 4 && n < 40; i++) { const a = w.seed * 30 + i * 2.1, d = w.L * (0.1 + 0.08 * i), s = w.L * (0.16 - 0.022 * i); this.blood.setMatrixAt(n++, M.compose(at.set(w.x + Math.sin(a) * d, g(w.x + Math.sin(a) * d, w.z + Math.cos(a) * d) + 0.5, w.z + Math.cos(a) * d), tilt(w.x, w.z, a, 20), one.set(s, 1, s * 1.35))); } this.done(this.blood, n);
    this.blow(dt, me, G); n = 0; for (const r of this.rings) r.age += dt; this.rings = this.rings.filter((r) => r.age < r.life); for (const r of this.rings) this.hoops.setMatrixAt(n++, M.compose(at.set(r.x, P.level(r.x, r.z) + 0.4, r.z), q.identity(), one.setScalar(r.wide * (0.25 + 0.75 * Math.sqrt(r.age / r.life))))); this.done(this.hoops, n); if (m.depth > 2 && (this.wake -= dt) < 0) { const moves = m.speed > m.L * 0.2; this.wake = moves ? 0.45 : 1.3; this.ripple(m.x, m.z, m.L * (moves ? 0.5 : 0.42), moves ? 1.5 : 2.2); } if (G.busy === 'drinks' && Math.random() < dt * 3) this.ripple(G.mouth.x, G.mouth.z, m.L * 0.22, 1.2);
  }
  /** What the wind carries: dust, and where a kill lies, its smell in warm threads. That smell is what brings the big hunters. */
  private blow(dt: number, me: THREE.Vector3, G: Herrerasaurus): void {
    const P = G.plain, w = P.wind, sx = Math.sin(w), cz = Math.cos(w), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), one = new THREE.Vector3(), g = this.height, L = G.me.L, fast = 120 + L * 0.5, want = this.low ? 16 : 30, dry = 1 - P.wetness(G.me), kill = P.dead.find((d) => d.meat > 0 && near(d, me) < 2200);
    for (let i = 0; i < 2 && this.wisps.length < want; i++) { const warm = kill && Math.random() < 0.55, a = Math.random() * TAU, d = warm ? kill.L * 0.3 : L * (0.8 + 4.5 * Math.random()), c = warm ? kill : me, x = c.x + Math.sin(a) * d - (warm ? 0 : sx * L), z = c.z + Math.cos(a) * d - (warm ? 0 : cz * L); this.wisps.push({ x, z, y: g(x, z) + (warm ? 30 + 50 * Math.random() : L * (0.04 + 0.3 * Math.random() ** 1.6)), age: 0, life: (warm ? 3.4 : 1.6) + 1.6 * Math.random(), long: (warm ? 150 : L) * (0.5 + 0.7 * Math.random()), warm: warm ? 1 : 0, bend: Math.random() * 9 }); }
    this.wisps = this.wisps.filter((o) => (o.age += dt) < o.life); let n = 0; for (const o of this.wisps) { o.x += sx * fast * dt; o.z += cz * fast * dt; const s = Math.sin((o.age / o.life) * Math.PI), wide = o.warm ? 9 : L * 0.033; this.hue.setXY(n, s * (o.warm ? 0.42 : 0.07 * dry * (1 - 0.7 * P.night)), o.warm); this.air.setMatrixAt(n++, M.compose(at.set(o.x, Math.max(o.y, g(o.x, o.z) + 2) + 4 * Math.sin(o.bend + o.age * 2), o.z), q.setFromEuler(e.set(0.05 * Math.sin(o.bend + o.age * 3), w + 0.16 * Math.sin(o.bend + o.age * 1.3), 0.9 + 0.5 * Math.sin(o.bend))), one.set(wide, 1, o.long))); } this.hue.needsUpdate = true; this.done(this.air, n);
  }
  private done(m: THREE.InstancedMesh, n: number): void { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
}

/** Rain on the plain: a grey column under a dark cloud that one sees from the other end, lightning in it, and drops round the lens of whoever stands under it. */
class Squall {
  readonly group = new THREE.Group(); private tall = new THREE.Group(); private force = uniform(0); private flash = uniform(0); private here = uniform(0); private at = uniform(new THREE.Vector3()); private wide = uniform(10); private mid = uniform(new THREE.Vector2()); private drops: THREE.Mesh; private dim = uniform(1);
  constructor(low: boolean) {
    const p = positionWorld as any, t = time, mask = maskTexture(low ? 256 : 512), R = RAIN * 0.86, H = 2700, facing = (normalView as any).dot(positionViewDirection).abs() as any, veil = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide }), h = (positionGeometry as any).y.div(H) as any, turn = (positionGeometry as any).x.atan((positionGeometry as any).z).div(TAU) as any;
    /* How close to its middle the eye looks through it, so that its sides fade into the air. */ const way = p.xz.sub((cameraPosition as any).xz).normalize() as any, to = (this.mid as any).sub((cameraPosition as any).xz) as any, side_ = way.x.mul(to.y).sub(way.y.mul(to.x)).div(R) as any, deep = side_.mul(side_).oneMinus().clamp(0, 1) as any;
    const streak = texture(mask, vec2(turn.mul(9), h.mul(0.5).add(t.mul(0.16)))) as any, sweep = texture(mask, vec2(turn.mul(3).add(0.3), h.mul(0.22).add(t.mul(0.07)))) as any; veil.colorNode = vec4((vec3(0.12, 0.14, 0.17) as any).mul(this.dim).add(vec3(0.7, 0.75, 0.9).mul(this.flash).mul(0.5)), 1); veil.opacityNode = smoothstep(0.02, 0.8, deep).mul(streak.r.mul(0.5).add(sweep.g.mul(0.55)).add(0.38)).mul(smoothstep(0, 0.05, h).mul(0.25).add(0.75)).mul(this.force).mul((this.here as any).oneMinus()).min(0.86);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.25, R, H, 48, 1, true).translate(0, H / 2, 0), veil); column.frustumCulled = false; column.renderOrder = 5;
    // The cloud: many round heads that hold together, dark below and bright where the sun reaches them.
    const puff = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), up = (normalWorld as any).y, n1 = texture(mask, p.xz.add(p.y.mul(0.7)).div(4200)) as any, lit = smoothstep(-0.5, 0.9, up.add(n1.r.sub(0.5).mul(1.1))); puff.colorNode = vec4(mix(vec3(0.105, 0.12, 0.145), vec3(0.72, 0.71, 0.69), lit.mul(lit)).mul(this.dim).add(vec3(0.75, 0.8, 1).mul(this.flash).mul(lit.oneMinus())), 1); puff.opacityNode = smoothstep(0.1, 0.62, facing.add(n1.g.sub(0.5).mul(0.5))).mul(this.force).mul((this.here as any).mul(0.9).oneMinus()).mul(0.94);
    const r = rng(77), many = low ? 15 : 26, cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, low ? 3 : 4), puff, many), M = new THREE.Matrix4(); for (let i = 0; i < many; i++) { const a = i * 2.399, k = Math.sqrt((i + 0.5) / many), top = i % 3 === 0 ? 1 : 0, d = k * (top ? 2300 : 4300), s = (top ? 2400 : 1900) * (0.75 + 0.5 * r()) * (1.15 - 0.4 * k); M.compose(new THREE.Vector3(Math.sin(a) * d, H + 300 + (top ? 2600 * (1 - 0.5 * k) : 300 * r()), Math.cos(a) * d), new THREE.Quaternion(), new THREE.Vector3(s, s * (top ? 0.95 : 0.55), s)); cloud.setMatrixAt(i, M); } cloud.frustumCulled = false; cloud.renderOrder = 6; this.tall.add(column, cloud);
    // Drops: thin streaks that fall through a box round the lens.
    const count = low ? 1300 : 3000, drop = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as never) as unknown as THREE.InstancedBufferGeometry; drop.instanceCount = count; const d = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), i = float(instanceIndex as any), s3 = (vec3 as any)(hash(i), hash(i.add(311.7)), hash(i.add(743.1))), W = this.wide as any, box = (vec3 as any)(W, W.mul(0.7), W), fall = (vec3 as any)(0, t.mul(hash(i.add(97)).mul(0.5).add(1.5)).mul(W.mul(-1)), 0), c = this.at as any, q = (mod as any)(s3.mul(box).add(fall).sub(c), box).sub(box.div(2)).add(c), g = positionGeometry as any, side = (cross as any)(vec3(0, 1, 0), q.sub(cameraPosition)).normalize();
    d.positionNode = q.add(side.mul(g.x).mul(W.mul(0.0008))).add((vec3 as any)(0, g.y.mul(W.mul(0.07)), 0)); d.colorNode = vec4((vec3(0.62, 0.68, 0.74) as any).mul((this.dim as any).mul(0.8).add(0.2)), 1); d.opacityNode = smoothstep(0.5, 0.1, g.y.abs()).mul(0.34).mul(this.here).mul(smoothstep(W.mul(0.14), W.mul(0.3), q.sub(cameraPosition).length())); this.drops = new THREE.Mesh(drop, d); this.drops.frustumCulled = false; this.drops.renderOrder = 7; this.group.add(this.tall, this.drops);
  }
  update(P: Herrerasaurus['plain'], eye: THREE.Vector3, scale: number, dt: number): void {
    const s = P.storm, in_ = s.mood === 'none' ? 0 : s.force * smooth(RAIN * 1.15, RAIN * 0.7, near(eye, s)); this.here.value = damp(this.here.value, in_, 2, dt); this.force.value = s.mood === 'none' ? 0 : s.force; this.tall.visible = this.force.value > 0.01; if (s.mood !== 'none') this.tall.position.set(s.x, plain(s.x, s.z) - 60, s.z); this.mid.value.set(s.x, s.z); this.flash.value = s.flash < 0.5 ? Math.exp(-s.flash * 9) * (0.6 + 0.4 * Math.sin(s.flash * 60)) : 0; this.dim.value = (1 - 0.9 * P.night) * (1 - 0.35 * P.dusk); this.drops.visible = this.here.value > 0.02; this.at.value.copy(eye); this.wide.value = 260 + scale * 42;
  }
}

export function buildIschigualasto(terrain: Terrain, silt: Silt, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: PlainCompany; garden: Garden; weather(): Weather; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void } {
  const low = density < 1; Herd.light = low; const group = new THREE.Group(), K = (d: number) => new Kit(low ? d * 0.34 : d);
  // The river, and a pool for each pan, all with one skin.
  const strip = new THREE.PlaneGeometry(1, 1, 1, 160).rotateX(-Math.PI / 2), v = strip.attributes.position; for (let i = 0; i < v.count; i++) { const z = v.getZ(i) * 64000; v.setXYZ(i, river(z) + v.getX(i) * 2 * (HALF + 240), 0, z); } strip.computeBoundingSphere();
  const flow = sheet({ span: 1, ripple: 16, deep: [0.1, 0.072, 0.036], rough: 0.3, soft: true, clear: 420 }, tex, strip); flow.position.y = FLOW; const pools = PANS.map((p) => { const o = new THREE.Mesh(new THREE.CircleGeometry(p.r, 48).rotateX(-Math.PI / 2), flow.material); o.position.set(p.x, 0, p.z); o.renderOrder = 1; return o; });
  const tide = new Tide(terrain, -1e6, null), company = new PlainCompany(terrain, tide, low), garden = new Garden(terrain), squall = new Squall(low), meadow = new Meadow(terrain.height.bind(terrain)); company.stir(silt); TIDE.murk.value = 1; TIDE.brown.value = TIDE.silty.value = 0; group.add(flow, ...pools, garden.group, meadow.group, squall.group);
  // The shrubs that the rules let animals hide behind.
  const r = rng(2530), spots: Spot[] = STANDS.flatMap((c) => Array.from({ length: low ? 4 : 7 }, (_, i) => { const a = i * 2.399 + c.x, d = c.r * 0.86 * Math.sqrt((i + 0.2) / (low ? 4 : 7)); return { x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, size: c.tall * 1.12 * (0.8 + 0.34 * r()), yaw: r() * TAU, tilt: (r() - 0.5) * 0.12, sink: 1 }; }));
  garden.add([1, 2, 3].map((s) => shaped(shrub(K(1), s))), lookThrough(rooted(MUD, 0.5, 70), true), low ? 110 : 420, spots, { far: low ? 3 : 5, shadow: !low, id: 'plainshrub' });
  // What covers the ground. How much of it stands changes with the rain.
  const P = () => company.game?.plain, lush = (x: number, z: number) => P()?.lush(x, z) ?? 0.3, free = (x: number, z: number) => (P()?.depth(x, z) ?? -1) < 1, patchy = (x: number, z: number, s: number) => fbm((x + 90000) / s, (z + 90000) / s, 2, 9), skin = (give: number, span: number) => rooted(MUD, give, span), edge: [THREE.MeshStandardNodeMaterial, number][] = [], sown = (m: THREE.MeshStandardNodeMaterial, far: number) => { edge.push([m, far]); return m; };
  meadow.add({ shapes: [1, 2, 3].map((s) => shaped(rosette(K(1), s))), skin: lookThrough(sown(skin(0.8, 40), low ? 1000 : 1500), true), each: low ? 13 : 24, cell: 250, reach: low ? 4 : 6, shadow: !low, renew: 24, size: (q, x, z) => { const k = q(), g = lush(x, z); return k < (g - 0.12) * 1.15 * smooth(0.3, 0.6, patchy(x, z, 420)) && free(x, z) ? (9 + 26 * q() ** 2.2) * (0.5 + 0.5 * g) : 0; } });
  meadow.add({ shapes: [shaped(rosette(K(1.2), 4)), shaped(tuft(K(1.2), 5)), shaped(tuft(K(1.2), 6))], skin: lookThrough(sown(skin(0.7, 60), low ? 3000 : 5600), true), each: low ? 6 : 11, cell: 800, reach: low ? 4 : 7, shadow: !low, renew: 24, size: (q, x, z) => { const k = q(), g = lush(x, z); return k < (g - 0.3) * 1.1 * smooth(0.4, 0.62, patchy(x, z, 900)) && free(x, z) ? (28 + 34 * q() ** 2) * (0.4 + 0.6 * g) : 0; } });
  meadow.add({ shapes: [1, 2].map((s) => shaped(mat(K(1), s))), skin: sown(creep(), low ? 560 : 1000), each: low ? 8 : 15, cell: 200, reach: low ? 3 : 5, renew: 24, size: (q, x, z) => (q() < (lush(x, z) - 0.25) * 1.1 && free(x, z) ? 9 + 20 * q() : 0) });
  // Along the wet rim of a pan stand upright, jointed stems.
  meadow.add({ shapes: [1, 2, 3].map((s) => shaped(jointed(K(1), s))), skin: lookThrough(sown(skin(0.5, 90), low ? 3600 : 6000), true), each: low ? 9 : 17, cell: 700, reach: low ? 5 : 8, shadow: !low, renew: 24, size: (q, x, z) => { const k = q(), h = plain(x, z); return k < 1.1 * smooth(0.42, 0.6, patchy(x - 9000, z, 700)) * smooth(0.25, 0.5, lush(x, z)) && h > 5 && h < 29 && free(x, z) ? 42 + 58 * q() : 0; } });
  meadow.add({ shapes: [1, 2, 3].map((s) => shaped(stalks(K(1), s))), skin: lookThrough(sown(skin(0.35, 50), low ? 3000 : 4500), true), each: low ? 6 : 10, cell: 750, reach: low ? 4 : 6, shadow: !low, size: (q, x, z) => (q() < 0.75 * smooth(0.36, 0.62, patchy(x + 7000, z, 1300)) && free(x, z) && plain(x, z) > 26 ? 16 + 34 * q() ** 2 : 0) });
  const stone = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }), W = positionWorld as any, kind = hash(float(instanceIndex as any)) as any, spotty = (texture(maskTexture(256), W.xz.div(310)) as any).r; stone.colorNode = vec4(mix(vec3(0.3, 0.165, 0.1), vec3(0.64, 0.58, 0.47), smoothstep(0.45, 0.55, spotty)).mul((texture(mudTexture(256), W.xz.add(W.y).div(13)) as any).a.mul(1.2).add(0.35)), 1); void kind;
  const lump = (seed: number) => { const g = new THREE.IcosahedronGeometry(1, low ? 1 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 3 + seed) * Math.cos(z * 2.6) + 0.1 * Math.sin(y * 6 + x * 4 + seed); p.setXYZ(i, x * k, y * k * 0.66, z * k); } const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const o = new THREE.Vector3(p.getX(i), p.getY(i) * 1.5, p.getZ(i)).normalize(); n.setXYZ(i, o.x, o.y, o.z); } return g; };
  meadow.add({ shapes: [lump(1), lump(4)], skin: stone, each: low ? 7 : 16, cell: 260, reach: low ? 3 : 6, shadow: !low, sunk: 0.25, tilt: 0.6, size: (q, x, z) => (q() < 0.85 * smooth(0.3, 0.6, patchy(x, z + 5000, 500)) + 0.1 ? 0.9 + 6.5 * q() ** 4 : 0), form: (q) => [1, 0.8 + 0.4 * q(), 0.8 + 0.4 * q()] });
  /** What the lens keeps clear of: the big bodies close by. */ const bodies: Obstacle[] = [];
  group.add(company.root); let fresh = true, last = 0;
  return { ...({ land: { PANS, STANDS, river } } as object), group, obstacles: bodies, solids: new Solids(), company, garden, weather: () => company.weather(), update(e, me) {
    const G = company.game; if (!G) return; const now = G.plain.clock, dt = clamp(now - last, 0, 0.1); last = now; FIELD.update(G.plain, fresh); bodies.length = 0; for (const w of [...G.plain.walkers, ...G.plain.hunters.map((h) => h.body)]) if (!w.gone && w.L > 100 && near(w, me.position) < 2200) for (const k of [-0.2, 0.05, 0.3]) bodies.push({ x: w.x + Math.sin(w.yaw) * w.L * k, z: w.z + Math.cos(w.yaw) * w.L * k, r: w.L * 0.15, wide: w.L * 0.15, h: w.L * 0.45, top: w.y + w.L * (w.harm >= 1 ? 0.2 : 0.47), slim: false }); fresh = false; PANS.forEach((p, n) => { pools[n].visible = G.plain.holds(n); pools[n].position.y = G.plain.stands(n); void p; }); for (const [m, far] of edge) m.userData.edge.value = far; meadow.update(e, dt, low ? 5 : 9); garden.update(e, me, 560 + 62 * me.scale); squall.update(G.plain, e, me.scale, dt);
  } };
}
void lerp;
