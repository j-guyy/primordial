import { bed as inView } from '../core/thrift.ts';
import * as THREE from 'three/webgpu';
import { beds, Garden, rooted, shaped, stalklily } from './garden.ts';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { BAY, bed, channel, cover, deep, GUIYU, layOut, MEGAMASTAX, nearest, Nests, Prowler, type Bay, type Event, type Target } from '../game/bay.ts';
import { Drifts, DRIFTS, LONGEST } from '../game/glide.ts';
import type { Company } from '../game/chapter.ts';
import type { Diet } from '../game/needs.ts';
import type { Body, Place } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { Corals, lookThrough, seen } from './coral.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import { Storm } from './storm.ts';
import { hashTexture, maskTexture, mudTexture } from './textures.ts';
import { hollow } from './wet.ts';
import type { Floor, Terrain } from './terrain.ts';
import type { Climate } from './water.ts';
import { mode } from '../game/mode.ts';

/** Warm, green, slightly cloudy water. The colour and how far one could see are our guess. */
export const BAY_WATER: Climate = {
  below: [0.022, 0.06, 0.042], level: [0.06, 0.178, 0.122], above: [0.34, 0.7, 0.46], haze: 0.0062, absorb: [1.4, 0.8, 1.05], glow: 0.7, sun: 0xffedc4, sunlight: 4.1, sky: 0x8fc7ac, bounce: 0x5a5638, skylight: 0.62, fill: 0.5,
  mirror: [[0.045, 0.05, 0.035], [0.1, 0.23, 0.17], [1, 1.35, 1]], exposure: 1.2, ripple: 0.85, shafts: 0.2, snow: [0.6, 0.7, 0.5], lamp: 0.5,
};
/**
 * Soft grey-green mud under patches of dark film, with bare limy ledges where it is steep. Where the water has swept it, bits of shell and sea lily lie
 * packed together. All of those lived here, but how much of the floor they covered is our guess.
 */
function mud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz, a = texture(grain, p.div(8.7)), b = texture(grain, p.yx.div(29).add(0.37)), big = texture(mask, p.div(460)), mid = texture(mask, p.yx.div(66).add(0.31)), bits = texture(hashTexture(size), p.div(17));
  const dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), slope = smoothstep(0.985, 0.93, (normalWorldGeometry as any).y), ragged = a.a.sub(0.5).mul(0.3).add(b.a.sub(0.5).mul(0.35));
  const film = smoothstep(0.5, 0.6, mid.r.mul(0.36).add(big.r.mul(0.7)).add(ragged.mul(1.5))).mul(float(1).sub(dug)), swept = smoothstep(0.55, 0.78, big.g.mul(0.55).add(mid.b.mul(0.5)).add(ragged.mul(0.5)));
  const shell = smoothstep(float(0.85), float(0.95), bits.a.mul(0.72).add(swept.mul(0.5))).mul(smoothstep(0.12, 0.24, bits.a)).mul(float(1).sub(dug)).mul(film.mul(0.75).oneMinus());
  const tone = a.a.mul(0.42).add(b.a.mul(0.36)).add(big.g.mul(0.38)), soft = mix(vec3(0.085, 0.085, 0.056), vec3(0.27, 0.245, 0.16), smoothstep(0.3, 0.9, tone)), lime = mix(vec3(0.2, 0.19, 0.15), vec3(0.56, 0.53, 0.42), a.a.mul(0.7).add(b.a.mul(0.3)));
  const ground = mix(mix(mix(soft, mix(vec3(0.034, 0.05, 0.026), vec3(0.115, 0.13, 0.055), smoothstep(0.35, 0.8, a.a)), film.mul(0.78)), lime, slope.mul(smoothstep(0.3, 0.62, b.a.mul(0.65).add(a.a.mul(0.35)))).mul(0.38)), vec3(0.085, 0.085, 0.06).mul(a.a.mul(0.8).add(0.6)), dug.mul(0.8)).mul(hollow(a.b, 0.9)).mul(hollow(b.b, 0.8));
  const bone = mix(vec3(0.4, 0.35, 0.25), vec3(0.2, 0.155, 0.11), smoothstep(0.35, 0.65, b.a)).mul(smoothstep(0.1, 0.9, bits.a).mul(0.8).add(0.45)).mul(hollow(bits.b, 0.8));
  m.colorNode = vec4(mix(ground, bone, shell.mul(0.72) /* food and fish have to stand out on it */), 1); m.roughnessNode = mix(mix(float(0.95), float(0.78), film.max(dug)), float(0.66), shell); m.metalness = 0;
  const rough = a.xy.sub(0.5).mul(1.1).add(b.xy.sub(0.5).yx.mul(0.95)).mul(mix(float(1.15), float(0.7), film)), bump = mix(rough, bits.xy.sub(0.5).mul(1.8), shell); m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const BAY_FLOOR: Floor = { size: 300, cells: 500, deep: 1.1, heap: 0.55, height: bed, material: mud, span: 5600, coarse: 28 };

const FOLK: Species[] = [
  { id: 'spinyfish', style: 'shoal', length: [4.5, 7.5], count: 42, high: [5, 22], pace: 13, kick: 42, beat: 1, side: 0, groups: 5 },
  { id: 'qilinyu', style: 'zip', length: [15, 21], count: 4, high: [3.4, 4.6], pace: 8, kick: 6, beat: 3, side: 0 },
  { id: 'dunyu', style: 'zip', length: [8, 18], count: 4, high: [2.4, 9], pace: 13, kick: 26, beat: 3.4, side: 0 },
  { id: 'entelognathus', style: 'zip', length: [7, 17], count: 5, high: [4, 13], pace: 11, kick: 11, beat: 2.4, side: 0 },
  { id: 'kuantitrilobite', style: 'walk', length: [4.4, 7.4], count: 15, high: [0, 0], pace: 3.2, kick: 0, beat: 4, side: 0, lift: 0.075 },
  { id: 'kuantibrachiopod', style: 'stand', length: [1.6, 3.6], count: 34, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0.38 },
];
/** How they live: all of it our guess, from the shape of their jaws and bodies. Qilinyu had its mouth underneath. */
const DIETS: Record<string, Diet> = {
  spinyfish: { lasts: 70, fills: 16, range: 90, wakes: 230, rests: 10 }, qilinyu: { lasts: 80, fills: 22, range: 80, wakes: 240, rests: 14 }, dunyu: { lasts: 75, fills: 18, range: 90, wakes: 210, rests: 22 }, entelognathus: { lasts: 90, fills: 20, range: 90, wakes: 240, rests: 12 }, kuantitrilobite: { lasts: 80, fills: 18, range: 40, wakes: 220, rests: 14 },
};
const BAYFOLK: Folk = { species: FOLK, diets: DIETS, flock: qujingFlock, dim: () => 0.5 };
const BULKS: Record<string, Bulk> = { spinyfish: { front: 0.46, back: 0.4, wide: 0.05, tall: 0.07 }, qilinyu: { front: 0.46, back: 0.4, wide: 0.11, tall: 0.07 }, dunyu: { front: 0.48, back: 0.4, wide: 0.18, tall: 0.05 }, entelognathus: { front: 0.44, back: 0.38, wide: 0.1, tall: 0.09 }, kuantitrilobite: { front: 0.5, back: 0.5, wide: 0.28, tall: 0.1 }, kuantibrachiopod: { front: 0.4, back: 0.4, wide: 0.16, tall: 0.42 } };
/** Whom each of the two hunters is after besides the player, and what length of player is worth its while. */
const MENU: Record<string, { eats: string[]; from: number; to: number }> = { megamastax: { eats: ['qilinyu', 'dunyu', 'entelognathus', 'spinyfish'], from: 8, to: 99 }, guiyu: { eats: ['spinyfish'], from: 0, to: 9.5 } };

/** The player, as the hunters of the bay know it. */
export interface Quarry extends Target { /** Whether it may be hunted at all just now. */ open: boolean; speed: number; /** How well it can be made out: 1 as usual, less for one that hardly stirs the water. */ loud?: number }
export interface Hunter { id: string; mind: Prowler; flock: Flock; slot: number; local: Local; /** Whether its mind is on the player, and for how long it leaves the player alone. */ keen: boolean; off: number; /** Seconds until it is hungry again, and how long it has been hungry. */ full: number; waits: number; onMe: boolean; prey: Dweller | null; other: Hunter | null; meal: { at: { x: number; y: number; z: number; held?: boolean }; fish: Dweller | null; other: Hunter | null; left: number } | null; /** Seconds until another one turns up in its place. */ gone: number; beat: number; /** On the teeth of the player, who says where it is. */ held?: boolean }
/** What happened between a hunter and the player, for whoever is being played to answer. */
export type News = { hunter: Hunter; what: Event | 'seen' | 'left' | 'caught'; id?: string };
export interface Scrap { x: number; y: number; z: number; left: number; r: number; vx: number; vz: number; spin: number; held: boolean }
/** One of the tiny animals that sit on the corals. */
export interface Mite { x: number; y: number; z: number; colony: number; gone: number; hop: number; fx: number; fy: number; fz: number; seed: number }
const OFF = 28, PATIENCE = 38, CROWD = 11, RING = [0.62, 0.95, 0.9], ALARM = [1, 0.5, 0.25];

/** Stains and wear on whatever lies loose on the mud. */
const worn = (size: number): any => (texture(mudTexture(size), positionWorld.xz.add(positionWorld.y).div(2.3)) as any).a.mul(1.1).add(0.3);
/** Everybody in the bay, whoever is being played: the small ones among the corals and on the mud, the two hunters, what falls from their mouths, and the clouds of mud that drift through. */
export class BayCompany implements Company {
  readonly root = new THREE.Group(); readonly small: Dwellers; readonly hunters: Hunter[] = []; readonly scraps: Scrap[] = []; readonly mites: Mite[] = []; readonly storm = new Storm(); readonly news: News[] = []; quarry: Quarry | null = null; /** Others that belong to the life being played. */ near: Local[] = []; /** How large the player sees the world. */ scale = 1; /** Whether clouds of mud may come. */ running = false; /** Whether the tiny ones are drawn and hop about. */ lively = true; /** Whether the player can dig, so that there are mounds in the mud. */ digs = false; /** Whether ribbons of food lie on the mud. */ settles = false; readonly drifts: Drifts; private crumbs: THREE.InstancedMesh;
  readonly bay: Bay; readonly nests: Nests; private mounds: THREE.InstancedMesh; private bolters: Flock; /** How many were picked off each thicket, and how long it stays bare. */ private picked = new Map<number, { count: number; bare: number }>(); private ground: Terrain; private flocks: Record<string, Flock> = {}; private miteArt: Flock; private scrapArt: THREE.InstancedMesh; readonly felt: Dust; readonly dust: Dust; private lens = uniform(2); private clock = 0; private me = new THREE.Vector3(); private look = 0; private puffs: { x: number; y: number; z: number; r: number; left: number }[] = []; private hosts: number[];
  private floor = (x: number, z: number) => this.ground.height(x, z);
  constructor(terrain: Terrain, solids: Solids, bay: Bay, low: boolean) {
    this.ground = terrain; this.bay = bay; this.small = new Dwellers(terrain, solids, low ? 0.6 : 1, low ? 0.72 : 1, rng(423), BAYFOLK); this.root.add(this.small.root); this.storm.wait = 120;
    for (const [id, how, n] of [['megamastax', MEGAMASTAX, 1], ['guiyu', GUIYU, 3]] as const) { const flock = this.flocks[id] = qujingFlock(id, n, low ? 0.8 : 1.4); flock.room = 0.22; this.root.add(flock.mesh); for (let i = 0; i < n; i++) this.hunters.push({ id, mind: new Prowler(how), flock, slot: i, local: { id, x: 0, y: -999, z: 0, length: how.length * (i ? 0.92 : 1) }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, other: null, meal: null, gone: 0, beat: 0 }); }
    this.hosts = bay.colonies.flatMap((c, i) => (c.thicket >= 0 ? [i] : [])); const count = low ? 30 : 38; for (let i = 0; i < count; i++) this.mites.push({ x: 0, y: -999, z: 0, colony: -1, gone: 0, hop: 0, fx: 0, fy: 0, fz: 0, seed: i }); this.miteArt = qujingFlock('seedshrimp', count, 0.7); this.miteArt.room = 0.5; this.root.add(this.miteArt.mesh);
    const lump = new THREE.IcosahedronGeometry(1, 2), p = lump.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const n = 1 + 0.25 * Math.sin(p.getX(i) * 4 + 1) * Math.sin(p.getZ(i) * 5) + 0.15 * Math.sin(p.getY(i) * 9); p.setXYZ(i, p.getX(i) * n * 1.25, p.getY(i) * n * 0.7, p.getZ(i) * n); } lump.computeVertexNormals();
    const flesh = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.4, clearcoat: 0.3 }); flesh.colorNode = vec4(mix(vec3(0.42, 0.12, 0.09), vec3(0.86, 0.62, 0.5), texture(mudTexture(256), positionWorld.xz.add(positionWorld.y).div(1.7)).a), 1); this.scrapArt = new THREE.InstancedMesh(lump, flesh, 26); this.scrapArt.frustumCulled = false; this.scrapArt.castShadow = true; this.scrapArt.count = 0;
    this.drifts = new Drifts(bay); const heap = new Kit(0.6), some = rng(31); for (let i = 0; i < 46; i++) { const a = some() * 6.283, r = some() ** 0.7 * 1.25, live = i % 9 === 0, q = live ? 0.07 : 0.05 + some() ** 2 * 0.13, tone = 0.65 + some() * 0.6; heap.ball([Math.cos(a) * r, 0.015 + (live ? 0.07 : some() * 0.05), Math.sin(a) * r * 1.2], [q, q * (live ? 0.7 : 0.3), q * (0.5 + some())], { color: live ? [1, 0.42 * tone, 0.12] : [0.74 * tone, 0.5 * tone, 0.13 * tone] }, 4, 6); }
    const film = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide }), hue = (attribute('tint', 'vec4') as any).xyz; film.colorNode = vec4(hue, 1); film.emissiveNode = hue.mul(0.55); this.crumbs = new THREE.InstancedMesh(plain(heap), film, DRIFTS * LONGEST); this.crumbs.frustumCulled = false; this.crumbs.receiveShadow = true; this.crumbs.count = 0; this.root.add(this.crumbs);
    this.nests = new Nests(bay); this.bolters = qujingFlock('seedshrimp', 24, 1); this.bolters.room = 0.5; this.root.add(this.bolters.mesh);
    const mound = new THREE.LatheGeometry([[0, -0.1], [0.12, -0.08], [0.19, 0.1], [0.27, 0.24], [0.4, 0.22], [0.62, 0.1], [0.85, 0.01], [1, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 22), at = mound.attributes.position as THREE.BufferAttribute, tint = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)), a = Math.atan2(at.getZ(i), at.getX(i)), n = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7); at.setXYZ(i, at.getX(i) * n, at.getY(i) * (1 + 0.2 * Math.sin(a * 2)), at.getZ(i) * n); const k = r < 0.17 ? 0.12 : 0.85 + 0.15 * Math.sin(a * 9 + r * 20); tint.set([0.4 * k, 0.385 * k, 0.27 * k], i * 3); } mound.setAttribute('color', new THREE.BufferAttribute(tint, 3)); mound.computeVertexNormals();
    this.mounds = new THREE.InstancedMesh(mound, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 27); this.mounds.frustumCulled = false; this.mounds.receiveShadow = this.mounds.castShadow = true; this.mounds.count = 0; this.root.add(this.mounds);
    this.felt = new Dust(2200, { near: this.lens, soft: 0.05, fog: false }); this.dust = new Dust(low ? 150 : 300, { near: this.lens, soft: 0 }); this.root.add(this.scrapArt, this.felt.mesh, this.dust.mesh);
  }
  get giant(): Hunter { return this.hunters[0]; }
  covered(p: { x: number; y: number; z: number }): number { return cover(this.bay, p, this.ground.height(p.x, p.z)); }
  *all(): Generator<Local> { yield* this.near; yield* this.small.locals(); for (const h of this.hunters) if (h.gone <= 0) yield h.local; }
  stinging() { return null; }
  /** The tiny ones that can be seen, for the database. They are food, and no hunter looks for them. */
  *tiny(): Generator<Local> { if (this.lively) for (const m of this.mites) if (m.gone <= 0 && m.colony >= 0) yield { id: 'seedshrimp', x: m.x, y: m.y, z: m.z, length: 0.8 }; if (this.digs) for (const b of this.nests.loose) if (b) yield { id: 'seedshrimp', x: b.x, y: b.y, z: b.z, length: 1 }; }
  /** One of the hunters is taken or let go by the player. */
  seize(h: Hunter, on: boolean): void { this.drop(h); h.held = on; if (!on) { h.full = 12; h.mind.calm(); } }
  /** Draws a hunter that hangs on somebody's teeth. */
  hang(h: Hunter, at: { x: number; y: number; z: number }, share: number, yaw: number, effort: number): void { Object.assign(h.mind, { x: at.x, y: at.y, z: at.z, yaw }); h.flock.set(h.slot, h.mind, h.local.length * share, yaw, 0.1 * Math.sin(h.beat * 7), h.beat * 9, effort, 0.5, 0.2 * Math.sin(h.beat * 11), 0.5); }
  swallow(h: Hunter): void { h.held = false; this.drop(h); h.gone = 22; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) { const s = FOLK[t.kind]; if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: s.style === 'walk' || s.style === 'stand', rooted: s.style === 'stand' }); }
    for (const h of this.hunters) if (h.gone <= 0 && !h.held) { const m = h.mind, L = h.local.length, hot = m.mood === 'charge' || m.mood === 'lurk' || m.mood === 'windup', touches: Place[] = h.prey ? [h.prey] : h.other ? [h.other.mind] : hot && h.onMe ? [this.me] : []; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.46, back: L * 0.4, wide: L * 0.06, tall: L * 0.09, touches, rooted: hot || m.mood === 'feed' || L > 50 }; }
  }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.me.set(x, 0, z); this.small.gather(x, z, near, far, edge); this.scraps.length = this.puffs.length = this.news.length = 0; this.storm.end(); this.storm.wait = 100 + Math.random() * 40; for (const m of this.mites) { m.colony = -1; m.gone = 0; } this.picked.clear(); this.nests.gather({ x, z }, far); if (this.settles) this.drifts.gather({ x, z }, near * 1.4 + 10, far * 0.8);
    this.hunters.forEach((h, i) => { this.drop(h); h.gone = 0; h.keen = true; h.off = 0; h.full = i ? 4 + i * 5 : 14; h.waits = 0; this.bring(h, far * (i ? 1 : 1.5)); }); this.look = 0; this.settleMites(true);
  }
  /** Puts a hunter down out of sight; the giant comes along the channel if that is close. */
  private bring(h: Hunter, r: number): void {
    h.flock.moved(h.slot);
    for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, d = r * (1 + Math.random() * 0.25); let x = this.me.x + Math.cos(a) * d; const z = this.me.z + Math.sin(a) * d; if (h.id === 'megamastax' && Math.abs(channel(z) - this.me.x) > r * 0.8 && Math.abs(channel(z) - x) < 160) x = channel(z); if (Math.hypot(x, z) > BAY || Math.hypot(x - this.me.x, z - this.me.z) < r * 0.8) continue; h.mind.place(x, z, this.floor(x, z)); h.mind.goal = { x: this.me.x + (Math.random() - 0.5) * r * 0.9, z: this.me.z + (Math.random() - 0.5) * r * 0.9 }; h.mind.yaw = Math.atan2(h.mind.goal.x - x, h.mind.goal.z - z); return; }
    h.mind.place(this.me.x + r, this.me.z, this.floor(this.me.x + r, this.me.z));
  }
  private drop(h: Hunter): void { if (h.meal) { if (h.meal.fish) { h.meal.fish.held = false; h.meal.fish.fear = 2; } h.meal = null; } h.prey = null; h.other = null; h.onMe = false; }
  /** The player has got away, or has been bitten: it goes after somebody else for a while. */
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); }
  /** Bits of a meal, drifting down. */
  spill(at: { x: number; y: number; z: number }, count: number, r: number, wide: number): void { for (let i = 0; i < count; i++) { if (this.scraps.length > 25) this.scraps.shift(); const a = Math.random() * 6.283, v = wide * (0.3 + Math.random() * 0.7); this.scraps.push({ x: at.x, y: at.y, z: at.z, left: 45 + Math.random() * 10, r: r * (0.7 + Math.random() * 0.6), vx: Math.cos(a) * v, vz: Math.sin(a) * v, spin: Math.random() * 6, held: false }); } this.small.pasture.drop(at.x, at.z, wide); }
  puff(x: number, y: number, z: number, r: number): void { this.puffs.push({ x, y, z, r, left: 1 }); if (this.puffs.length > 12) this.puffs.shift(); }

  /** Whether one of the small ones is out in the open, where a big fish can get it. */
  private outside = (t: { x: number; y: number; z: number }, reach: number): boolean => cover(this.bay, t, this.floor(t.x, t.z)) < reach;
  private seek(h: Hunter, sight: number): void {
    const m = h.mind, eats = MENU[h.id].eats; let d = m.how.sight * sight * 0.9; for (const t of this.small.list) { if (t.gone > 0 || t.held || !eats.includes(t.id)) continue; const k = Math.hypot(t.x - m.x, t.z - m.z) * (t.id === 'spinyfish' && h.id === 'megamastax' ? 1.7 : 1); if (k < d && this.outside(t, 2)) { d = k; h.prey = t; } }
    if (h.id === 'megamastax') for (const g of this.hunters) { if (g === h || g.gone > 0) continue; const k = Math.hypot(g.mind.x - m.x, g.mind.z - m.z) * 0.8; if (k < d) { d = k; h.prey = null; h.other = g; } }
  }
  private hunt(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length, me = this.quarry, menu = MENU[h.id], sight = 1 - 0.62 * clamp(this.storm.murk * 2.4), far = Math.max(420, this.small.list.length ? 300 * this.scale : 0) + L * 4;
    if (h.held) { h.beat += dt; h.local.x = m.x; h.local.y = m.y; h.local.z = m.z; return; }
    if (this.hunters.some((o) => o.meal?.other === h)) { h.beat += dt; h.local.y = -999; return; } // it hangs in the mouth of a bigger one, which says where it is
    if (h.gone > 0) { h.gone -= dt; if (h.gone <= 0) { this.drop(h); this.bring(h, 380); } h.local.y = -999; h.flock.set(h.slot, m, 0, 0, 0, 0, 0); return; }
    if (Math.hypot(m.x - this.me.x, m.z - this.me.z) > far * 1.3) { this.drop(h); this.bring(h, far * 0.95); }
    h.full -= dt; h.beat += dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    const fair = !!me && me.open && me.length >= menu.from && me.length <= menu.to, mine = fair && h.keen && h.full <= 0 && !h.meal, d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 1e9, felt = sight * (me?.loud ?? 1) * mode.sight;
    if (h.meal) this.chew(dt, h);
    else if (!h.onMe && !h.prey && !h.other && h.full <= 0) {
      // The player comes first. Somebody else will do once the player has hidden or got away, or if it has waited long enough.
      h.waits += dt; if (mine && d < m.how.sight * felt && me!.cover < m.how.reach) { h.onMe = true; h.waits = 0; this.news.push({ hunter: h, what: 'seen' }); } else if (!mine || h.waits > PATIENCE) { if ((this.look -= dt) < 0) { this.look = 0.3; this.seek(h, sight); } }
      // A hungry one makes its rounds where the player is, as long as the player is out in the open.
      if (mine && !h.onMe && m.mood === 'cruise' && me!.cover <= m.how.reach && (h.beat % 5) < dt) { const a = Math.random() * 6.283; m.goal = { x: me!.x + Math.cos(a) * L * 0.7, z: me!.z + Math.sin(a) * L * 0.7 }; }
    }
    // Whoever it is after, the player close by and out in the open is the easier catch.
    if (mine && !h.onMe && (h.prey || h.other) && (m.mood === 'cruise' || m.mood === 'stalk') && d < m.how.sight * felt * 0.45 && me!.cover < m.how.reach) { h.prey = h.other = null; h.onMe = true; m.calm(); this.news.push({ hunter: h, what: 'seen' }); }
    if (h.onMe && !fair) { h.onMe = false; m.calm(); } const o = h.other, t = h.prey; if (t && (t.gone > 0 || t.held)) h.prey = null; if (o && o.gone > 0) h.other = null;
    const target: Target | null = h.onMe ? me : h.prey ? { x: t!.x, y: t!.y, z: t!.z, length: t!.length, cover: cover(this.bay, t!, this.floor(t!.x, t!.z)) } : h.other ? { x: o!.mind.x, y: o!.mind.y, z: o!.mind.z, length: o!.local.length, cover: 0 } : null;
    const was = m.mood, event = m.update(dt, m.mood === 'feed' ? null : target, this.bay, this.floor, h.onMe ? Math.max(felt, 0.3) : sight); if (h.onMe && event) this.news.push({ hunter: h, what: event });
    if (event === 'crash') { const q = m.mouth; this.puff(q.x, q.y, q.z, L * 0.3); } if (event === 'poke' && L > 50) { const q = m.mouth; this.puff(q.x, this.floor(q.x, q.z) + 3, q.z, L * 0.14); }
    if (h.onMe) { if (event === 'quit') { this.leave(h); this.news.push({ hunter: h, what: 'left' }); } }
    else if (target) {
      if (m.mood === 'charge' && was !== 'charge' && o) o.mind.goal = { x: o.mind.x * 2 - m.x, z: o.mind.z * 2 - m.z };
      if (event === 'bite' || (m.mood === 'charge' && t && this.snap(h))) { const f = h.prey; h.meal = { at: f ?? o!.mind, fish: f, other: f ? null : o, left: L > 50 ? 7 : 3 }; if (f) f.held = true; m.feed(h.meal.left + 0.5); this.news.push({ hunter: h, what: 'caught', id: f ? f.id : 'guiyu' }); const q = m.mouth; this.spill(q, L > 50 ? 6 : 2, L > 50 ? 0.85 : 0.35, L * 0.16); h.prey = null; h.other = null; }
      else if (event === 'quit' || (event === 'miss' && Math.random() < 0.4)) { h.prey = null; h.other = null; h.full = 4 + Math.random() * 5; m.calm(); }
    }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); h.flock.set(h.slot, m, L, m.yaw, m.pitch, m.phase, 0.5 + 0.6 * clamp(m.speed / m.how.charge * 1.4), m.jaw, clamp(m.turn * 0.24, -0.4, 0.4), -clamp(m.turn * 0.22, -0.4, 0.4));
  }
  /** A rush into a shoal closes on whoever is in the way. */
  private snap(h: Hunter): boolean { const q = h.mind.mouth, r = h.local.length * 0.055 + 2, t = this.small.quarry(MENU[h.id].eats, q, r); if (t) h.prey = t; return !!t; }
  private chew(dt: number, h: Hunter): void {
    const M = h.meal!, q = h.mind.mouth, k = clamp(M.left / 5, 0.05, 1); M.left -= dt; const shake = Math.sin(h.beat * 9) * 0.25 * Math.max(0, Math.sin(h.beat * 1.3)) ** 2; /* it shakes its catch now and then, not all the time */ if (M.fish) this.small.hold(M.fish, q, clamp(k * 1.4, 0.1, 1), h.mind.yaw + 1.4 + shake); if (M.other) { const g = M.other; g.gone = Math.max(g.gone, 0.0001); Object.assign(g.mind, q); g.mind.phase += dt * 2; g.flock.set(g.slot, { x: q.x, y: q.y, z: q.z }, g.local.length * clamp(k * 1.3, 0.1, 1), h.mind.yaw + 1.5 + shake, 0.2, g.mind.phase, 0.2); }
    if (h.local.length > 50 && Math.random() < dt * 1.1) this.spill(q, 1, 0.8, h.local.length * 0.12); if (M.left > 0) return; if (M.fish) this.small.take(M.fish); if (M.other) { M.other.gone = 30; this.drop(M.other); } h.meal = null; h.full = h.id === 'megamastax' ? 13 + Math.random() * 11 : 6 + Math.random() * 8; h.keen = true; h.waits = 0;
  }

  /** The tiny ones sit on the corals around the player, mostly inside the thickets. */
  private settleMites(now = false): void {
    // The closest thickets fill up first, each with only so many. One that has been picked bare stays empty for a while.
    const me = this.me, r = 260, away = (t: { x: number; z: number; r: number }) => Math.hypot(t.x - me.x, t.z - me.z) - t.r, own = new Map<number, number>(); for (const m of this.mites) { const t = this.bay.colonies[m.colony]?.thicket ?? -1; if (t < 0) continue; if (away(this.bay.thickets[t]) > r) m.colony = -1; else own.set(t, (own.get(t) ?? 0) + 1); }
    const open = this.bay.thickets.map((t, i) => ({ i, d: away(t) })).filter((t) => t.d < r && !this.bare(t.i)).sort((a, b) => a.d - b.d);
    for (const m of this.mites) { if (m.gone > 0 || m.colony >= 0) continue; const t = open.find((o) => (own.get(o.i) ?? 0) < CROWD); if (!t) return; own.set(t.i, (own.get(t.i) ?? 0) + 1); const all = this.hosts.filter((i) => this.bay.colonies[i].thicket === t.i); this.seat(m, all[Math.floor(Math.random() * all.length)], now ? 0 : 1); }
  }
  /** Whether hardly any of the tiny ones are left in this thicket. */
  bare(thicket: number): boolean { return (this.picked.get(thicket)?.bare ?? 0) > this.clock; }
  /** One has been eaten. Returns true if that was the last that is worth staying for. */
  pick(m: Mite): boolean { const t = this.bay.colonies[m.colony].thicket, p = this.picked.get(t) ?? { count: 0, bare: 0 }; m.gone = 12 + Math.random() * 10; p.count++; this.picked.set(t, p); if (p.count < CROWD - 1) return false; p.count = 0; p.bare = this.clock + 150; return true; }
  /** The nearest thicket that still has some. */
  stocked(p: { x: number; z: number }): { x: number; z: number; r: number } | null { return nearest(this.bay, p, (t) => { const i = this.bay.thickets.indexOf(t); return !this.bare(i) && this.mites.some((m) => m.gone <= 0 && m.colony >= 0 && this.bay.colonies[m.colony].thicket === i); }); }
  /** Mud has been stirred up here, and the giant comes to see who did it. */
  alarm(x: number, z: number): void { const h = this.giant; if (h.gone > 0 || h.meal || h.onMe) return; if (!h.keen) { h.off = Math.min(h.off, 14); return; } h.full = Math.min(h.full, 2.5); if (h.mind.mood === 'cruise') h.mind.goal = { x, z }; }
  private seat(m: Mite, i: number, hop: number): void { const c = this.bay.colonies[i], a = Math.random() * 6.283, u = 0.12 + Math.random() * 0.55, out = c.form === 'dome' ? Math.cos(u) * 1.02 : 1.02; m.fx = m.x; m.fy = m.y; m.fz = m.z; m.colony = i; m.x = c.x + Math.cos(a) * (c.r * out + 0.35); m.z = c.z + Math.sin(a) * (c.r * out + 0.35); m.y = this.floor(c.x, c.z) + Math.max(0.9, u * c.h); m.hop = hop && m.fy > -500 && Math.hypot(m.x - m.fx, m.z - m.fz) < 40 ? 1 : 0; }
  /** The closest one within reach of a mouth. */
  mite(p: { x: number; y: number; z: number }, reach: number): Mite | null { let best: Mite | null = null, d = reach; for (const m of this.mites) if (m.gone <= 0 && m.colony >= 0) { const k = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z); if (k < d) { d = k; best = m; } } return best; }
  /** Now and then one gets out of the way in time, to the next coral. */
  spook(m: Mite): void { const c = this.bay.colonies[m.colony], next = this.hosts.filter((i) => i !== m.colony && Math.hypot(this.bay.colonies[i].x - c.x, this.bay.colonies[i].z - c.z) < c.r * 4 + 6); if (next.length) this.seat(m, next[Math.floor(Math.random() * next.length)], 1); }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.me.copy(me); this.storm.update(dt * 0.55 /* about a minute from first to last */, this.running || this.storm.phase !== 'calm'); this.lens.value = 1.6 * this.scale;
    const big = this.hunters.filter((h) => h.gone <= 0).map((h): Danger => { const m = h.mind, L = h.local.length; return { x: m.x, y: m.y, z: m.z, speed: m.speed, reach: m.mood === 'charge' ? L * 0.62 : m.after ? L * 0.5 : L * 0.55 }; });
    this.small.update(dt, me, [...dangers, ...big], near, far, edge);
    for (const t of this.small.list) {
      if (t.gone > 0 || t.held) continue;
      // Frightened fish make for the corals, the small ones into the tight thickets.
      if (t.fear > 0.2 && t.id !== 'kuantitrilobite' && t.id !== 'kuantibrachiopod') { const c = nearest(this.bay, t, (o) => o.ways !== 'tight' || t.length < 9); const d = c ? Math.hypot(c.x - t.x, c.z - t.z) : 0; if (c && d > c.r * 0.6 /* once well inside it swims on, and does not spin about the middle */ && d < c.r + 170) t.goal += wrapAngle(Math.atan2(c.x - t.x, c.z - t.z) - t.goal) * (1 - Math.exp(-5 * dt)); /* round to them in a bow, not from one frame to the next */ }
      if (t.id === 'kuantitrilobite' && t.act > 0) { t.act = t.fear > 0 || t.ox > 0 ? Math.min(1, t.act + dt * 3) : Math.max(0, t.act - dt * 0.8); t.ox = Math.max(0, t.ox - dt); t.speed = Math.max(0, t.speed - 45 * dt); t.timer = 1; }
    }
    for (const h of this.hunters) this.hunt(dt, h);
    // What falls from their mouths sinks and tumbles, and small fish take it if nobody else does.
    for (const s of this.scraps) { s.left -= dt; if (s.held) continue; const f = this.floor(s.x, s.z) + s.r * 0.5, k = Math.exp(-1.6 * dt); s.vx *= k; s.vz *= k; s.x += s.vx * dt; s.z += s.vz * dt; if (s.y > f) { s.y = Math.max(f, s.y - 9 * dt); s.spin += dt * 1.4; } else s.y = f; }
    for (let i = this.scraps.length - 1; i >= 0; i--) if (this.scraps[i].left <= 0) this.scraps.splice(i, 1);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); this.scraps.forEach((s, i) => this.scrapArt.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromEuler(e.set(s.spin, s.spin * 1.7, 0)), new THREE.Vector3().setScalar(s.r * clamp(s.left / 4))))); this.scrapArt.count = this.scraps.length; this.scrapArt.visible = this.scraps.length > 0; this.scrapArt.instanceMatrix.needsUpdate = true;
    this.crawl(dt); this.dig(dt, far); this.strew(dt, far); this.feel(dt);
  }
  private wait = 0;
  private crawl(dt: number): void {
    if ((this.wait -= dt) < 0) { this.wait = 0.4; if (this.lively) this.settleMites(); }
    this.mites.forEach((m, i) => { if (m.gone > 0) { m.gone -= dt; if (m.gone <= 0) m.colony = -1; } const show = this.lively && m.gone <= 0 && m.colony >= 0; if (!show) { this.miteArt.set(i, m, 0, 0, 0, 0, 0); return; } m.hop = Math.max(0, m.hop - dt * 2.2); const k = smooth(0, 1, m.hop), t = this.clock * 1.7 + m.seed * 2.1, at = { x: lerp(m.x, m.fx, k) + Math.sin(t) * 0.12, y: lerp(m.y, m.fy, k) + Math.sin(k * 3.14) * 2 + Math.sin(t * 1.3) * 0.14, z: lerp(m.z, m.fz, k) + Math.cos(t * 0.8) * 0.12 }; this.miteArt.set(i, at, 0.8 + 0.25 * Math.sin(m.seed * 5), t * 0.6 + m.seed, 0.2 * Math.sin(t), t * 6, 1); });
  }
  /** The ribbons of food. A Qilinyu that finds one works its way along it. */
  private strew(dt: number, far: number): void {
    this.crumbs.visible = this.settles; if (!this.settles) return; const D = this.drifts, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = D.lay.gap * 0.36; D.update(dt, this.me, far); this.nip -= dt; const bite = this.nip <= 0; if (bite) this.nip = 0.9;
    for (const t of this.small.list) { if (t.id !== 'qilinyu' || t.gone > 0 || t.held || t.fear > 0) continue; const c = D.start(t); if (!c) continue; const d = Math.hypot(c.x - t.x, c.z - t.z); if (d < 150 && t.need.doing !== 'rest') { if (d > t.length * 0.35) t.goal += wrapAngle(Math.atan2(c.x - t.x, c.z - t.z) - t.goal) * (1 - Math.exp(-2.2 * dt)); /* round to it in a bow */ t.high = damp(t.high, t.length * 0.5, 2, dt); t.timer = Math.max(t.timer, 0.3); if (d < t.length && t.speed > 7) t.speed = damp(t.speed, 7, 5, dt); } if (bite) D.steal(t, t.length * 0.55); }
    let n = 0; D.list.forEach((d, i) => d.crumbs.forEach((c, k) => { const s = size * (0.85 + 0.3 * Math.sin(i * 3 + k * 2.1)) * (c.here ? 1 : Math.max(0, 1 - c.gone * 5)); if (s < 0.05 || n >= DRIFTS * LONGEST) return; this.crumbs.setMatrixAt(n++, M.compose(new THREE.Vector3(c.x, this.floor(c.x, c.z) + 0.05 + (c.here ? 0 : c.gone * 9), c.z), q.setFromAxisAngle(up, i + k * 2.4), new THREE.Vector3(s, s, s))); })); this.crumbs.count = n; if (n) this.crumbs.instanceMatrix.needsUpdate = true;
  }
  private nip = 0;
  /** The mounds, what breathes in them, and whatever has just been dug out. */
  private dig(dt: number, far: number): void {
    const N = this.nests, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); let n = 0; if (this.digs) N.update(dt, this.me, far, this.floor, (o) => Math.hypot(o.x - this.me.x, o.z - this.me.z) < far); this.mounds.visible = this.digs;
    if (this.digs) N.list.forEach((o, i) => { if (!o.many) return; const vents = o.many > 3 ? 3 : 1; for (let k = 0; k < vents; k++) { const a = i * 2.3 + k * 2.09, r = vents > 1 ? 4.6 : 0, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, s = 4.4 + ((i * 7 + k * 5) % 5) * 0.22, y = this.floor(x, z); this.mounds.setMatrixAt(n++, M.compose(new THREE.Vector3(x, y - s * 0.24 * o.stir, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s * (1 - 0.5 * o.stir), s)));
      const u = (this.clock * 0.42 + i * 0.37 + k * 0.29) % 1; if (Math.hypot(x - this.me.x, z - this.me.z) < 150) for (let j = 0; j < 3; j++) this.dust.add(x + Math.sin(u * 5 + j * 2) * u * 1.4, y + 1 + u * 8 - j * 0.7, z + Math.cos(u * 4 + j) * u * 1.4, 1.2 + u * 3, [0.55, 0.53, 0.37], 0.6 * (1 - u) * Math.min(1, u * 8)); } });
    this.mounds.count = n; if (n) this.mounds.instanceMatrix.needsUpdate = true; for (let i = 0; i < 24; i++) { const b = N.loose[i]; if (b) this.bolters.set(i, b, 2.3 * clamp(b.age * 5, 0.3, 1), b.yaw + 0.7 * Math.sin(b.left * 5 + b.seed), 0, b.age * 26, 1.2); else this.bolters.set(i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); }
  }
  /** In a cloud of mud, whoever moves is felt: rings in the water, and orange ones for whatever hunts here. How far this reached is stretched for the game. */
  private feel(dt: number): void {
    const blind = clamp((this.storm.murk - 0.12) * 4), S = this.scale, me = this.me; if (blind > 0.02) {
      const ring = (x: number, y: number, z: number, L: number, seed: number, c: readonly number[], a: number) => { const u = (this.clock * 0.9 + seed * 0.37) % 1, r = L * (0.25 + u * 0.95), n = Math.round(clamp(L * 1.4, 26, 90)); for (let i = 0; i < n; i++) { const w = (i / n) * 6.283; this.felt.add(x + Math.cos(w) * r, y, z + Math.sin(w) * r, 0.24 * Math.max(0.7, S) + L * 0.012, c, a * (1 - u) * blind); } };
      this.near.forEach((t, i) => ring(t.x, t.y, t.z, t.length * 1.2, i * 5, ALARM, 1)); this.small.list.forEach((t, i) => { if (t.gone > 0 || t.held || t.speed < 1.2 || t.id === 'kuantibrachiopod') return; const d = Math.hypot(t.x - me.x, t.z - me.z); if (d < 75 + 45 * S) ring(t.x, t.y, t.z, t.length, i, RING, 0.6 * smooth(75 + 45 * S, 30, d)); }); this.hunters.forEach((h, i) => { if (h.gone > 0) return; const d = Math.hypot(h.mind.x - me.x, h.mind.z - me.z); if (d < 240) ring(h.mind.x, h.mind.y, h.mind.z, h.local.length * 0.8, i, ALARM, 0.9 * smooth(260, 120, d)); });
    }
    this.felt.send(); for (const p of this.puffs) { p.left -= dt / 2.6; for (let i = 0; i < 20; i++) { const a = i * 2.4, u = Math.sqrt((i + 0.5) / 20), g = 1.4 - 0.7 * p.left; this.dust.add(p.x + Math.cos(a) * u * p.r * g, p.y + ((i * 7) % 20) / 20 * p.r * 0.6 * g, p.z + Math.sin(a) * u * p.r * g, p.r * 0.75 * g, [0.36, 0.35, 0.24], 0.42 * clamp(p.left)); } } while (this.puffs[0]?.left <= 0) this.puffs.shift(); this.dust.send();
  }
}

export function buildQujing(terrain: Terrain, density: number, texture: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: BayCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; warm: number; fall: number } } {
  const group = new THREE.Group(), low = density < 1, bay = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(77), corals = new Corals(terrain, bay.colonies, texture, low); group.add(corals.group);
  for (const c of bay.colonies) {
    const y = bed(c.x, c.z), lumps: number[] = []; if (c.form === 'dome') lumps.push(c.x, y + c.h * 0.2, c.z, Math.min(c.r, c.h) * 0.98); else for (let h = c.r * 0.5; ; h += c.r * 0.72) { const top = Math.min(h, c.h - c.r * 0.7); lumps.push(c.x, y + top, c.z, c.r * (top < h ? 0.9 : 0.97)); if (top < h) break; } solids.add(c.x, c.z, lumps);
    if (c.thicket < 0) obstacles.push({ x: c.x, z: c.z, r: c.r, wide: c.r, h: c.h, top: y + c.h, slim: false });
  }
  // Loose valves of lampshells and broken bits of coral on the mud.
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; skin.colorNode = vec4(tint.mul(worn(texture)), 1); skin.emissiveNode = tint.mul(0.03);
  const strew = (count: number, size: () => number, tilt: number, sink: number): Spot[] => { const list: Spot[] = []; let cx = 0, cz = 0; for (let i = 0; i < count; i++) { if (i % 9 === 0) { if (rand() < 0.6) { const t = bay.thickets[Math.floor(rand() * bay.thickets.length)], a = rand() * 6.283, r = t.r + 4 + rand() * 40; cx = t.x + Math.cos(a) * r; cz = t.z + Math.sin(a) * r; } else { const a = rand() * 6.283, r = Math.sqrt(rand()) * BAY; cx = Math.cos(a) * r; cz = Math.sin(a) * r; } } const s = size(), a = rand() * 6.283, q = 3 + rand() * 20; list.push({ x: cx + Math.cos(a) * q, z: cz + Math.sin(a) * q, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * sink }); } return list; };
  const valve = new Kit(0.7); valve.surface(9, 24, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u; return [Math.sin(a) * 0.52 * r, 0.15 * Math.sqrt(Math.max(0, 1 - r ** 2.4)), Math.cos(a) * 0.45 * r]; }, { color: (u, v) => { const k = 0.66 + 0.34 * u - 0.32 * Math.pow(Math.abs(Math.cos(v * 6.2832 * 11)), 6) * u; return [0.5 * k, 0.46 * k, 0.35 * k]; } });
  const twig = new Kit(0.7); twig.tube([[0, 0, -0.5], [0.05, 0.03, -0.1], [0, 0.02, 0.2], [-0.08, 0.05, 0.5]], (t) => 0.11 - 0.03 * t, { color: (t) => [0.34 + 0.05 * Math.sin(t * 40), 0.255, 0.165] }, 10, 7); twig.tube([[0.03, 0.02, 0], [0.18, 0.06, 0.18], [0.26, 0.08, 0.36]], (t) => 0.08 - 0.02 * t, { color: [0.35, 0.265, 0.175] }, 6, 6);
  // Broken stems of sea lilies, which are known from the layer under the fish, and small cup corals, a shape many corals of this age had.
  const stem = new Kit(0.7); stem.tube([[0, 0.05, -0.5], [0.03, 0.05, -0.1], [-0.01, 0.05, 0.2], [0.06, 0.05, 0.5]], (t) => 0.05 + 0.012 * Math.sign(Math.sin(t * 88)), { color: (t) => { const k = 0.72 + 0.28 * Math.sin(t * 88); return [0.6 * k, 0.45 * k, 0.32 * k]; } }, low ? 14 : 28, 7); stem.tube([[0.2, 0.05, 0.1], [0.27, 0.05, 0.22]], () => 0.06, { color: [0.55, 0.42, 0.3] }, 3, 7);
  const cups = new Kit(0.7), sets = rng(19); for (let i = 0; i < 4; i++) { const a = i * 1.7, d = i ? 0.42 : 0, h = 0.75 - i * 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d, lean = 0.16 + sets() * 0.12, w = 0.24 - i * 0.025; cups.surface(low ? 9 : 14, low ? 18 : 30, (u, v) => { const t = Math.min(1, u * 1.5), sunk = Math.max(0, u * 1.5 - 1) * 2, q = v * 6.2832, R = w * (0.35 + 0.65 * t ** 0.7) * (1 - sunk * 0.92) * (1 + 0.035 * Math.cos(q * 14)); return [x + Math.cos(a) * lean * t * t + Math.sin(q) * R, t * h - 0.1 - 0.2 * Math.min(1, sunk * 1.6), z + Math.sin(a) * lean * t * t + Math.cos(q) * R]; }, { color: (u, v) => { const t = u * 1.5, rib = 0.8 + 0.2 * Math.cos(v * 88), k = lerp(0.45, 1, smooth(0.1, 0.9, t)) * rib; return t > 1 ? [0.62 * rib * (2.2 - t), 0.44 * rib * (2 - t), 0.3 * rib * (2 - t)] : [0.5 * k, 0.4 * k, 0.29 * k]; } }); }
  const things = [new Lying(terrain, plain(valve), skin, low ? 260 : 460, strew(4200, () => 0.7 + rand() ** 2 * 1.8, 0.9, 0.02), !low), new Lying(terrain, plain(twig), skin, low ? 160 : 300, strew(2600, () => 1.4 + rand() ** 2 * 4, 0.5, 0), !low), new Lying(terrain, plain(stem), skin, low ? 170 : 320, strew(3400, () => 1.2 + rand() ** 2 * 3.4, 0.3, -0.02), !low), new Lying(terrain, plain(cups), skin, low ? 90 : 170, strew(2000, () => 1.3 + rand() * 2.2, 0.4, 0.05), !low)]; for (const t of things) { group.add(t.mesh); inView(t.mesh); }
  // Sea lilies in loose stands on the mud and beside the thickets, clear of the corals themselves.
  const garden = new Garden(terrain), lilies = beds(4231, { clumps: low ? 130 : 210, each: [3, 9], apart: 13, size: [8, 21], mostly: 1.3, tilt: 0.16, at: (r, i) => { const t = bay.thickets[Math.floor(r() * bay.thickets.length)], a = r() * 6.283, d = i % 3 ? t.r + 6 + r() * 30 : Math.sqrt(r()) * BAY; return i % 3 ? [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d] : [Math.cos(a) * d, Math.sin(a) * d]; }, ok: (x, z) => bay.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 1.2) });
  garden.add([1, 2, 3].map((s) => shaped(stalklily(new Kit(low ? 0.6 : 1), s))), lookThrough(rooted([0.15, 0.17, 0.11], 1, 20)), low ? 120 : 230, lilies, { id: 'kuanticrinoid' }); group.add(garden.group);
  const company = new BayCompany(terrain, solids, bay, low), S = company.storm; let sunk = 0; garden.live = () => company.tiny();
  return { group, obstacles, solids, company, garden,
    update(eye, me) { company.scale = me.scale; garden.update(eye, me, clamp(170 + 70 * me.scale, 180, 420)); seen.at.value.copy(me.position); seen.wide.value = 1.35 * Math.pow(Math.max(0.4, me.scale), 1.05) + 0.35; corals.update(eye, me.scale); const r = clamp(110 * Math.pow(Math.max(0.4, me.scale), 0.6), 70, 260); for (const t of things) t.update(eye, r); sunk = 0.55 * deep(me.position.x, me.position.z); },
    weather() { const m = clamp(S.murk * 1.5); return { murk: m * 0.88, dark: clamp(S.dark * 0.55 + sunk * 0.22), roar: S.roar * 0.55, x: S.x * S.push * 7, z: S.z * S.push * 7, warm: m * 0.12, fall: m * 1.5 }; } };
}
