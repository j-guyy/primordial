import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { damp, rng } from '../core/noise.ts';
import { parts } from '../core/veil.ts';
import { Herd } from '../creature/flesh.ts';
import { Roaches } from '../creature/garnett-small.ts';
import { Bugs } from '../creature/joggins-small.ts';
import { Sprawler, SKIN, WalkerHide, type WalkerKind } from '../creature/joggins-walkers.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import type { TideRunner } from '../game/tide-runner.ts';
import { BANK, beside, brow, EBB, GAP, height, LAND, LOGS, out, soft, TREES } from '../game/tide-wood.ts';
import { heaven, type OpenAir } from './air.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import { crackTexture } from './flats.ts';
import { beds, Garden, rooted, shaped } from './garden.ts';
import { bole, shed, tongues, track, walchia } from './garnett-flora.ts';
import { pieces } from './greenland-wild.ts';
import { calamite, cordaite, seedfern } from './joggins-flora.ts';
import { fell } from './joggins.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Silt } from './water.ts';

/** A dry, clear morning by the sea: hard warm sun on open ground, and a pale sky that lies in the wet mud. The weather of one morning is ours; that the land had a dry season is not. */
export const TIDE_AIR: OpenAir = {
  below: [0.03, 0.025, 0.018], level: [0.16, 0.15, 0.11], above: [0.45, 0.48, 0.42], haze: 0.004, sun: 0xffe2b4, sunlight: 5.2, sky: 0xbcd6e4, bounce: 0x8a6f4c, skylight: 0.85, fill: 0.32,
  mirror: [[0.1, 0.085, 0.06], [0.42, 0.45, 0.42], [0.36, 0.5, 0.6]], exposure: 1.3, ripple: 0, shafts: 0, snow: [0.35, 0.31, 0.22], lamp: 0.6,
  air: { zenith: [0.085, 0.215, 0.43], horizon: [0.46, 0.53, 0.52], low: [0.24, 0.23, 0.18], sun: [0.56, 0.6, 0.57], glow: 0.75, cloud: 0.34, haze: 0.00005, mist: { thick: 0.00004, high: 120, color: [0.52, 0.53, 0.46] }, water: { fade: [0.045, 0.052, 0.085], color: [0.12, 0.1, 0.056] }, shade: 34, tall: 300, far: 7000 },
};
const TAU = Math.PI * 2, /** How wet the flat still is from the last tide. */ DAMP = uniform(1), SPAN = 3200;
/** The map of soft and firm ground that the rules use, as a picture, so that what shines is what gives way. */
let map: THREE.DataTexture | null = null; function softMap(): THREE.DataTexture {
  if (map) return map; const N = 800, a = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (j * N + i) * 4, x = ((i + 0.5) / N - 0.5) * SPAN, z = ((j + 0.5) / N - 0.5) * SPAN; a[q] = out(x, z) < BANK - 30 ? 0 : soft(x, z) * 255; a[q + 3] = 255; }
  map = new THREE.DataTexture(a, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}
const softAt = (p: any): any => (texture(softMap(), p.div(SPAN).add(0.5)) as any).level(0).r;

/** Dry, needle-strewn earth in the wood, pale sand on the bank, and the flat: cracked and rippled where it is firm, and dark, slick and full of sky where it is soft. */
function ground(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), fine = size > 512, p = positionWorld.xz as any, y = (positionWorld as any).y, off = (positionWorld as any).sub(cameraPosition).length(), close = smoothstep(420, 60, off), a = texture(grain, p.div(19)) as any, b = texture(grain, p.yx.div(67).add(0.37)) as any, k = texture(mask, p.div(150).add(0.2)) as any, big = texture(mask, p.yx.div(690).add(0.6)) as any, bits = (fine ? texture(grain, p.div(5.9).add(0.11)) : a) as any;
  const u = p.x.add(330).sub(sin(p.y.div(410)).mul(80)).sub(sin(p.y.div(150).add(1)).mul(28)), rough = k.r.sub(0.5).mul(46).add(b.a.sub(0.5).mul(30)), flat = smoothstep(BANK - 34, BANK + 22, u.add(rough)), sandy = smoothstep(-62, 12, u.add(rough)).mul(flat.oneMinus()), tone = a.a.mul(0.5).add(b.a.mul(0.3)).add(bits.a.mul(0.25)).clamp(0, 1), give = softAt(p).add(a.a.sub(0.5).mul(0.1)).add(k.g.sub(0.5).mul(0.1)).clamp(0, 1), wet = DAMP as any, rim = smoothstep(3.2, 0.3, y.sub(EBB).add(k.r.mul(1.5)));
  // The wood: reddish earth under a thin cover of needles, which gather in hollows and leave bare patches.
  const earth = mix(vec3(0.13, 0.075, 0.042), vec3(0.37, 0.25, 0.155), smoothstep(0.22, 0.85, tone)), strewn = smoothstep(0.34, 0.6, k.b.mul(0.55).add(big.b.mul(0.35)).add(a.a.mul(0.2))), q = p.mul(0.72), pins = (sin(q.x.mul(9).add(q.y.mul(4)).add(a.r.mul(22))).mul(sin(q.y.mul(11).sub(q.x.mul(3)).add(b.r.mul(25)))) as any).mul(0.5).add(0.5), needles = mix(vec3(0.075, 0.036, 0.018), vec3(0.34, 0.185, 0.085), smoothstep(0.3, 1, pins.mul(0.55).add(tone.mul(0.55)))), wood = mix(earth, needles, strewn.mul(0.82));
  const sand = mix(vec3(0.3, 0.225, 0.145), vec3(0.62, 0.5, 0.345), smoothstep(0.15, 0.95, b.a.mul(0.5).add(a.a.mul(0.18)).add(0.16).add(k.g.sub(0.5).mul(0.4)))), wrack = smoothstep(9, 2.5, u.add(rough.mul(0.35)).sub(18).abs()).mul(smoothstep(0.42, 0.62, k.b.add(a.a.sub(0.5).mul(0.5)))); // a line of washed-up bits at the top of the tide
  // The flat, from a firm strip to mud that holds nobody.
  const plates = texture(crackTexture(), p.div(43)) as any, firm = smoothstep(0.3, 0.12, give), dry = firm.mul(wet.mul(0.75).oneMinus()), crack = smoothstep(0.1, 0.035, plates.r.add(bits.a.sub(0.5).mul(0.06))).mul(firm).mul(smoothstep(0.45, 0.62, big.g.mul(0.5).add(k.b.mul(0.5)))).mul(close);
  const wave = p.x.mul(0.86).add(p.y.mul(0.5)).add(b.r.mul(9)).add(k.g.mul(16)), crest = sin(wave.mul(1.55)), rippled = smoothstep(0.58, 0.4, give).mul(smoothstep(0.34, 0.52, big.r.mul(0.6).add(k.r.mul(0.4)))).mul(crack.oneMinus()).mul(close);
  const mud = mix(vec3(0.05, 0.036, 0.022), vec3(0.19, 0.14, 0.09), smoothstep(0.2, 0.9, tone)), silt = mix(vec3(0.115, 0.092, 0.062), vec3(0.24, 0.195, 0.135), smoothstep(0.2, 0.9, tone)), pale = mix(vec3(0.3, 0.245, 0.165), vec3(0.58, 0.48, 0.34), smoothstep(0.15, 0.9, tone)), film = smoothstep(0.53, 0.66, k.g.mul(0.5).add(big.b.mul(0.5))).mul(smoothstep(0.16, 0.34, give)).mul(smoothstep(0.7, 0.45, give));
  let f: any = mix(mix(silt, pale, dry), mud, smoothstep(0.3, 0.58, give)); f = mix(f, vec3(0.1, 0.105, 0.032).mul(tone.add(0.5)), film.mul(0.6)); f = f.mul(crest.mul(0.17).mul(rippled).add(1)).mul(crack.mul(0.72).oneMinus()); f = f.mul(mix(float(1), float(0.45), rim));
  let c: any = mix(mix(wood, sand, sandy), f, flat); c = mix(c, vec3(0.06, 0.036, 0.02).mul(tone.add(0.6)), wrack.mul(0.85).mul(flat.oneMinus())); c = c.mul(mix(a.b.mul(0.5).add(0.72), float(0.97), sandy.mul(0.75))).mul(mix(float(1), float(0.55), smoothstep(6, 0, y.sub(FULL_LINE)).mul(sandy).mul(wet).mul(0.7)));
  // Water lies only in the hollows of soft mud. Between them it is wet, but brown.
  const pools = smoothstep(0.5, 0.36, a.a.mul(0.45).add(b.a.mul(0.35)).add(k.r.mul(0.35)).sub(0.05)).max(rim.mul(flat));
  const slick = smoothstep(0.34, 0.6, give.add(k.r.sub(0.5).mul(0.24)).add(wet.mul(0.1))).mul(flat).max(rim.mul(flat).mul(0.8)), bump = a.xy.sub(0.5).mul(0.9).add(b.xy.sub(0.5).yx.mul(0.55)).add(fine ? bits.xy.sub(0.5).mul(0.6) : vec2(0, 0)).mul(mix(sandy.mul(0.62).add(flat.mul(0.42)).oneMinus(), mix(float(0.75), float(0.12), pools), slick)).add(vec2(0.86, 0.5).mul(sin(wave.mul(1.55).add(1.57))).mul(rippled).mul(-0.36)) as any, n = (normalWorldGeometry as any).add((vec3 as any)(bump.x, 0, bump.y)).normalize();
  const way = (positionWorld as any).sub(cameraPosition).normalize(), face = way.dot(n).abs().clamp(0, 1), back = way.sub(n.mul(way.dot(n).mul(2))) as any, sky = heaven((vec3 as any)(back.x, back.y.abs().max(0.03), back.z)).min(vec3(0.75)), shine = face.oneMinus().pow(4).mul(0.8).add(0.045).mul(slick).mul(mix(float(0.3), float(1), pools));
  c = c.mul(shine.mul(0.8).oneMinus()); m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05).add(sky.mul(shine)); m.roughnessNode = mix(float(0.94), mix(float(0.46), float(0.22), pools), slick); m.metalness = 0; m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); return m;
}
const FULL_LINE = 15;
export const GARNETT_FLOOR: Floor = { size: 780, cells: 480, deep: 1, heap: 0.5, height, material: ground, span: 6600, coarse: 24 };

/** Thin grey-brown bark that splits into long flakes. No bark of a grown walchian tree was found described, so this is ours. `long` is for a trunk that lies along z. */
export function bark(size: number, long = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), g = positionGeometry as any, w = positionWorld as any, turn = (long ? g.y.atan(g.x) : g.x.atan(g.z)) as any, along = (long ? attribute('run', 'float') : w.y) as any, off = w.sub(cameraPosition).length(), near = smoothstep(700, 90, off), N = mudTexture(size), one = texture(N, vec2(turn.mul(1.9), along.div(52))) as any, two = texture(N, vec2(turn.mul(5.4).add(along.div(140)), along.div(21))) as any, patch = texture(maskTexture(size), vec2(turn.mul(0.5), along.div(120))) as any;
  const v = turn.mul(26 / TAU).add(one.r.sub(0.5).mul(1.5)).add(along.div(64)), split = smoothstep(0.24, 0.02, v.fract().sub(0.5).abs()).mul(smoothstep(0.3, 0.52, two.b.mul(0.5).add(one.a.mul(0.5)))), step = along.div(11).add(v.floor().mul(0.37)).add(one.g).fract(), lip = smoothstep(0.1, 0, step), tone = one.a.mul(0.55).add(two.a.mul(0.5)); let c: any = mix(vec3(0.085, 0.058, 0.04), vec3(0.37, 0.28, 0.2), smoothstep(0.25, 0.88, tone)); c = mix(c, vec3(0.29, 0.13, 0.065).mul(tone.add(0.4)), smoothstep(0.52, 0.68, patch.g).mul(0.6)); c = mix(c, vec3(0.032, 0.022, 0.016), split.max(lip.mul(0.6)).mul(near).mul(0.85)); if (!long) c = c.mul(mix(float(0.7), float(1), smoothstep(0, 30, w.y.sub(40)))); c = c.mul((attribute('tint', 'vec4') as any).x); m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05);
  const n = normalWorldGeometry as any, side = (long ? n.cross(vec3(0, 1, 0)) : (vec3 as any)(n.z, 0, n.x.negate())) as any; m.normalNode = cameraViewMatrix.mul(vec4(n.add(side.mul(two.x.sub(0.5).mul(1.1).add(v.fract().sub(0.5).mul(split).mul(2.4)).mul(near))).add((vec3 as any)(0, two.y.sub(0.5).mul(near).mul(0.7), 0)).normalize(), 0)).xyz.normalize(); parts(m); return m;
}

interface Crowd { herd: Herd; art: Sprawler[] }
/** Everybody at Garnett besides the player. The rules in `tide-runner.ts` say where they are, and this draws them. */
export class TideCompany implements Company {
  readonly root = new THREE.Group(); rules: TideRunner | null = null; tide: Tide | null = null; private kin: Crowd; private low: Crowd; private great: Crowd; private small: Bugs; private large: Bugs; private roaches: Roaches; private marks: THREE.InstancedMesh; private drawn = -1; private clock = 0; private eye = new THREE.Vector3(); private terrain: Terrain; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(terrain: Terrain, low: boolean) {
    this.terrain = terrain; const crowd = (kind: WalkerKind, n: number, detail: number): Crowd => { const hide = new WalkerHide(kind, 0, detail), herd = new Herd(hide, n, SKIN[kind]); parts(herd.mesh.material as THREE.NodeMaterial); this.root.add(herd.mesh); return { herd, art: Array.from({ length: n }, () => new Sprawler(hide)) }; };
    this.kin = crowd('petrolacosaurus', 7, low ? 0.35 : 0.9); this.low = crowd('haptodus', 3, low ? 0.4 : 1.1); this.great = crowd('ophiacodon', 1, low ? 0.5 : 1.4); this.small = new Bugs(170, true, low); this.large = new Bugs(18, true, low); this.roaches = new Roaches(26, low); this.root.add(this.small.group, this.large.group, this.roaches.mesh);
    const ink = new THREE.MeshStandardNodeMaterial({ roughness: 0.3, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), p = (positionWorld as any).xz; ink.colorNode = vec4(0.03, 0.024, 0.016, smoothstep(0.02, 0.4, softAt(p)).mul(0.55).add(0.27)); this.marks = new THREE.InstancedMesh(shaped(track(new Kit(1))), ink, 900); this.marks.frustumCulled = false; this.marks.receiveShadow = true; this.marks.renderOrder = 1; this.marks.count = 0; this.root.add(this.marks);
  }
  height = (x: number, z: number): number => this.terrain.height(x, z);
  /** Where a foot comes down: in soft mud a little below the top of it. */
  tread = (x: number, z: number): number => this.terrain.height(x, z) - 0.9 * soft(x, z);
  *all(): Generator<Local> {
    const R = this.rules; if (!R) return; const g = this.height; for (const t of TREES) if (Math.hypot(t.x - R.me.x, t.z - R.me.z) < 110) yield { id: 'walchia', x: t.x, y: g(t.x, t.z), z: t.z, length: t.r * 2 }; for (const b of R.bugs) if (b.gone <= 0) yield { id: b.kind === 'bark' ? 'garnett-roach' : b.kind === 'drink' ? 'euchoroptera' : 'garnett-swarm', x: b.x, y: b.y, z: b.z, length: b.size };
    for (const h of R.beasts) yield { id: h.kind === 'haptodus' ? 'haptodus' : 'garnett-ophiacodont', x: h.x, y: g(h.x, h.z), z: h.z, length: h.length }; for (const k of R.kin) if (k.gone <= 0) yield { id: 'petrolacosaurus', x: k.x, y: g(k.x, k.z), z: k.z, length: k.length };
  }
  gather(): void { for (const c of [this.kin, this.low, this.great]) for (const a of c.art) a.reset(); this.drawn = -1; } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  look(eye: THREE.Vector3): void { this.eye.copy(eye); }
  update(dt: number): void {
    const R = this.rules; if (!R) return; this.clock += dt; const t = this.clock, e = this.eye, near = (x: number, z: number, d: number) => Math.abs(x - e.x) < d && Math.abs(z - e.z) < d; this.tide?.set(R.level); DAMP.value = damp(DAMP.value, R.level > -5 ? 1 : 0.12, R.level > -5 ? 3 : 0.035, dt); const wade = (x: number, z: number) => Math.max(this.tread(x, z), R.level - 6);
    this.small.begin(); this.large.begin(); this.roaches.begin(); for (const b of R.bugs) { if (b.gone > 0) continue; if (b.kind === 'bark') { if (near(b.x, b.z, 500)) this.roaches.show(b.x, b.y, b.z, b.turn, b.size, 0.4 * Math.sin(b.seed)); } else if (b.kind === 'drink') { if (near(b.x, b.z, 900)) this.large.show(b.x, b.y + b.size * 0.07, b.z, b.yaw, b.size, b.up > 0 ? 1 : 0, t + b.seed); } else if (near(b.x, b.z, 650)) { const fly = b.kind === 'dance' || b.up > 0, shake = fly ? 0 : Math.max(0, Math.sin(t * 1.7 + b.seed)) * 0.05 + b.alarm * 0.1; this.small.show(b.x, b.y + b.size * 0.07, b.z, b.yaw + shake * Math.sin(t * 47 + b.seed), b.size, fly ? 1 : 0, t + b.seed); } } this.small.end(); this.large.end(); this.roaches.end();
    R.kin.forEach((k, i) => { const a = this.kin.art[i]; if (k.gone > 0) { this.kin.herd.hide(i); a.reset(); return; } a.stance.length = k.length; a.update(dt, { x: k.x, y: 0, z: k.z, yaw: k.yaw, jaw: k.snap > 0 ? 1 : 0, reach: k.snap > 0 ? 1 : 0, crouch: k.sunk }, wade); this.kin.herd.show(i, a.stance, 0.7); });
    let n = 0; for (const h of R.beasts) { const big = h.kind === 'ophiacodon', c = big ? this.great : this.low, i = big ? 0 : n++, a = c.art[i]; a.stance.length = h.length; a.update(dt, { x: h.x, y: 0, z: h.z, yaw: h.yaw, jaw: h.jaw, crouch: h.mood === 'aim' ? 1 : h.sunk * 1.6 }, (x, z) => wade(x, z) - h.sunk * h.length * 0.035); c.herd.show(i, a.stance, 1); }
    if (this.drawn !== R.printed) { this.drawn = R.printed; let j = 0; R.prints.forEach((p, i) => { if (p.deep <= 0 || j >= 900) return; const s = i % 2 ? 1 : -1, x = p.x + Math.cos(p.yaw) * s * p.size * 0.1, z = p.z - Math.sin(p.yaw) * s * p.size * 0.1; this.marks.setMatrixAt(j++, this.M.compose(this.at.set(x, this.height(x, z) + 0.16, z), this.q.setFromEuler(this.e.set(0, p.yaw, 0)), this.s.set(s * p.size * 0.85, 1, p.size * 0.85))); }); this.marks.count = j; this.marks.instanceMatrix.needsUpdate = true; }
  }
}

export function buildGarnett(terrain: Terrain, _silt: Silt, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: TideCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number } } {
  const low = density < 1; Herd.light = low; const group = new THREE.Group(), surface = sheet({ span: 7400, ripple: 7, deep: [0.035, 0.03, 0.018], rough: 0.3, soft: true }, tex), tide = new Tide(terrain, EBB, surface), company = new TideCompany(terrain, low), garden = new Garden(terrain), EARTH: P3 = [0.19, 0.12, 0.07]; group.add(surface); company.tide = tide;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), one = new THREE.Vector3(), r = rng(3040), D = low ? 0.34 : 1;
  // The living conifers, and more of them behind and over on the far shore.
  const far: { x: number; z: number; r: number; tall: number; form: number }[] = []; for (let i = 0; far.length < (low ? 190 : 420) && i < 12000; i++) { const over = i % 5 < 2, a = r() * TAU, d = LAND + 60 + 1750 * r() ** 1.2, x = over ? 3010 + 260 * r() : Math.sin(a) * d, z = over ? (r() - 0.5) * 6200 : Math.cos(a) * d, u = out(x, z); if ((u > -70 && u < 3330) || far.some((t) => Math.hypot(t.x - x, t.z - z) < (over ? 52 : 75))) continue; const w = 6 + r() * 7; far.push({ x, z, r: w, tall: 260 + w * 44 + r() * 120, form: Math.floor(r() * 3) }); }
  const stuff = bark(low ? 256 : 512), leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; leaf.colorNode = vec4(tint.mul(1.1), 1); leaf.emissiveNode = tint.mul(0.2); parts(leaf); const crowns = [0, 1, 2].map((s) => shaped(walchia(new Kit(low ? 0.4 : 1), s, 0.3 + s * 0.05))), distant = [0, 1, 2].map((s) => shaped(walchia(new Kit(0.4), s, 0.2 + s * 0.05)));
  for (const [list, shape, tops, close] of [[TREES, bole(low), crowns, true], [far, bole(true), distant, false]] as const) { const o = new THREE.InstancedMesh(shape, stuff, list.length), ground = list.map((t) => height(t.x, t.z) - t.r * 0.35), turn = list.map(() => r() * TAU); list.forEach((t, i) => o.setMatrixAt(i, M.compose(at.set(t.x, ground[i], t.z), q.setFromEuler(e.set(0, turn[i], 0)), one.set(t.r, t.tall, t.r)))); o.castShadow = close; o.receiveShadow = true; group.add(pieces(o, close ? 700 : 1800)); tops.forEach((g, f) => { const own = list.map((t, i) => ({ t, i })).filter((w) => w.t.form === f), c = new THREE.InstancedMesh(g, leaf, own.length); own.forEach(({ t, i }, n) => c.setMatrixAt(n, M.compose(at.set(t.x, ground[i], t.z), q.setFromEuler(e.set(0, turn[i], 0)), one.setScalar(t.tall)))); c.castShadow = close; group.add(pieces(c, close ? 700 : 1800)); }); }
  const lying = bark(low ? 256 : 512, true); for (const l of LOGS) { const m = new THREE.Mesh(fell(l.long, l.r, low), lying); m.position.set(l.x, l.y + l.r * 0.95, l.z); m.rotation.y = l.yaw; m.castShadow = m.receiveShadow = true; group.add(m); }
  // What grows between them. Nothing stands in the gap under a trunk or on the way to it.
  const free = (x: number, z: number, gap = 6) => TREES.every((t) => Math.hypot(t.x - x, t.z - z) > t.r * 1.2 + gap) && LOGS.every((l) => { const b = beside(l, x, z); return Math.abs(b.side) > l.r + gap && !(Math.abs(b.along - l.hole) < GAP + 8 && Math.abs(b.side) < l.r + 60) || Math.abs(b.along) > l.long / 2 + gap; }), wood = (k: () => number): [number, number] => { const z = (k() - 0.5) * 2 * LAND; return [brow(z) - 20 - k() * 1150, z]; }, skin = (give: number) => { const m = rooted(EARTH, give, 24); parts(m); return m; };
  garden.add([1, 2].map((s) => shaped(walchia(new Kit(D), s + 4, 0.06))), skin(0.35), low ? 34 : 90, beds(1101, { clumps: 150, each: [1, 2], apart: 50, size: [34, 130], at: wood, ok: (x, z) => free(x, z, 22) && out(x, z) < -45, tilt: 0.08 }), { far: 3, shadow: !low, id: 'walchia' });
  garden.add([1, 2, 3].map((s) => shaped(seedfern(new Kit(D), s, low ? 5 : 8))), skin(0.8), low ? 40 : 110, beds(1102, { clumps: 130, each: [1, 3], apart: 40, size: [22, 62], at: wood, ok: (x, z) => free(x, z, 20) && out(x, z) < -40 }), { far: 2.4, shadow: !low, id: 'neuropteris' });
  garden.add([1, 2, 3].map((s) => shaped(tongues(new Kit(D), s))), skin(0.9), low ? 50 : 150, beds(1103, { clumps: 210, each: [1, 4], apart: 26, size: [9, 26], at: wood, ok: (x, z) => free(x, z, 10) && out(x, z) < -34 }), { far: 1.4, shadow: !low, id: 'taeniopteris' });
  garden.add([1, 2, 3].map((s) => shaped(cordaite(new Kit(D), s))), skin(0.35), low ? 24 : 60, beds(1104, { clumps: 52, each: [1, 2], apart: 50, size: [60, 170], at: (k) => { const z = (k() - 0.5) * 2 * LAND; return [brow(z) - 60 - k() * 420, z]; }, ok: (x, z) => free(x, z, 26) && out(x, z) < -50 }), { far: 2.6, shadow: !low, id: 'cordaites' });
  garden.add([1, 2].map((s) => shaped(calamite(new Kit(D), s))), skin(0.3), low ? 30 : 80, beds(1105, { clumps: 26, each: [3, 7], apart: 30, size: [60, 190], at: (k) => { const z = (k() - 0.5) * 2 * LAND; return [brow(z) - 24 + 30 * k(), z]; }, ok: (x, z) => free(x, z, 30) && Math.sin(z / 130) > 0.3 && !LOGS.some((l) => Math.hypot(l.x - x, l.z - z) < l.long * 0.62), tilt: 0.14 }), { far: 2.6, shadow: !low, id: 'calamites' });
  const flat = skin(0), litter = [1, 2, 3, 4].map((s) => shaped(shed(new Kit(low ? 0.49 : 1), s))); garden.add(litter, flat, low ? 190 : 620, beds(1106, { clumps: 1900, each: [1, 3], apart: 24, size: [8, 24], at: wood, ok: (x, z) => out(x, z) < -20 && TREES.every((t) => Math.hypot(t.x - x, t.z - z) > t.r * 1.2), tilt: 0.05 }), { far: 0.8, shadow: false });
  garden.add(litter, flat, low ? 60 : 200, beds(1107, { clumps: 420, each: [1, 3], apart: 12, size: [6, 20], at: (k) => { const z = (k() - 0.5) * 2 * LAND; return [brow(z) + 8 + 26 * k(), z]; }, tilt: 0.1 }), { far: 0.9, shadow: false }); // washed up at the top of the tide
  group.add(garden.group); return { group, obstacles: [], solids: new Solids(), company, garden, update(eye, me) { company.look(eye); garden.update(eye, me, Math.min(900, 260 + 70 * me.scale)); }, weather: () => { const w = company.rules?.word; return { murk: 0, dark: 0, roar: w === 'rising' || w === 'falling' ? 0.16 : 0.05, x: 0, z: 0 }; } };
}
