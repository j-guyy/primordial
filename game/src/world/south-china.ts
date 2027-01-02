import { FishMotion } from '../creature/fish-motion.ts';
import { AmbushMotion, AmmonoidMotion, strikePitch } from '../creature/reef-motion.ts';
import { reefBodies } from './reef-bodies.ts';
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { emptyShells, reefFlock } from '../creature/south-china.ts';
import { cover, Prowler, type Event, type Target } from '../game/bay.ts';
import type { Company } from '../game/chapter.ts';
import { mode } from '../game/mode.ts';
import { Lurkers, Ribbons, type Leap } from '../game/reef-pup.ts';
import { shellRock } from '../ui/sea-changes.ts';
import { SkyFall } from '../game/sky-fall.ts';
import type { Diet } from '../game/needs.ts';
import { bed, Coils, CTENACANTH, down, EDGE, lane, layOut, ledge, RIVAL, SOFT, solid, START, type Coil, type Edge } from '../game/reef-edge.ts';
import type { Body, Place } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import { Flakes } from './flakes.ts';
import type { Obstacle } from './flora.ts';
import { Builders, type Look } from './gogo.ts';
import { opening, pores, reefSkin } from './gogo-reef.ts';
import { Offing } from './offing.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import { PERMIAN, swaying } from './south-china-reef.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { clearWater, type Climate } from './water.ts';

/** Clear, warm water over white sand at midday: turquoise above, and a deep blue where the slope goes down. */
export const BLOOM: Climate = {
  below: [0.008, 0.085, 0.16], level: [0.045, 0.3, 0.4], above: [0.3, 0.58, 0.57], haze: 0.0029, absorb: [1.6, 0.8, 0.76], glow: 0.4, sun: 0xfff0cf, sunlight: 5.4, sky: 0x8fd6e4, bounce: 0x6e7466, skylight: 0.9, fill: 0.34,
  mirror: [[0.05, 0.09, 0.11], [0.08, 0.34, 0.42], [0.95, 1.2, 1.15]], exposure: 1.08, ripple: 0.42, shafts: 0.14, snow: [0.75, 0.85, 0.82], lamp: 0.3,
};
/** White lime sand in the lanes and on the crest, a built-up, pitted reef rock with crusts where it is steep, and grey mud at the foot. */
function ground(size: number): THREE.MeshStandardNodeMaterial {
  const light = size <= 512, /* the light setting looks once, from one side */ m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), w = positionWorld as any, n = normalWorldGeometry as any, up = n.y, q = w.xz as any, a = texture(grain, q.div(11)) as any, b = light ? a : texture(grain, q.yx.div(43).add(0.37)) as any, big = texture(mask, q.div(430)) as any;
  const dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), tone = a.a.mul(0.5).add(b.a.mul(0.3)).add(big.g.mul(0.25)) as any, deep = smoothstep(-300, -450, w.y.add(big.r.mul(60))) as any;
  // The rock is laid on from the side that a slope faces most, so that nothing is drawn out into streaks.
  const east = smoothstep(0.4, 0.6, n.x.abs().div(n.x.abs().add(n.z.abs()).max(1e-3))) as any, flatly = smoothstep(0.62, 0.86, up) as any, one = (flatly as any).greaterThan(0.5).select(q, (east as any).greaterThan(0.5).select(w.zy, w.xy)) as any;
  const lay = (map: THREE.Texture, span: number, by = 0): any => light ? texture(map, one.div(span).add(by)) as any : mix(mix(texture(map, w.xy.div(span).add(by)) as any, texture(map, w.zy.div(span).add(by)) as any, east), texture(map, q.div(span).add(by)) as any, flatly) as any;
  const mid = (light ? lay(mask, 37, 0.31) : texture(mask, q.yx.div(37).add(0.31))) as any;
  const pit = lay(pores(), 31) as any, rock = lay(grain, 23, 0.2) as any, rough = light ? mid : lay(mask, 61, 0.6) as any, high = mix(float(0.55), pit.z, smoothstep(0.35, 0.65, rough.b.mul(0.5).add(rough.a.mul(0.5)))).mul(0.42).add(rock.a.mul(0.66)) as any;
  const steep = smoothstep(0.97, 0.86, up.add(high.sub(0.5).mul(0.11)).add(mid.g.sub(0.5).mul(0.07))) as any;
  // Ripples run across the lanes, and fade where the sand is steep or turns to mud. Coarse bits gather between them.
  const wave = w.z.mul(0.34).add(big.g.mul(26)).add(mid.r.mul(6)).add(w.x.mul(0.05)) as any, calm = steep.oneMinus().mul(deep.oneMinus()) as any, ripple = wave.sin().mul(0.5).add(0.5).pow(1.5).mul(calm) as any;
  const mats = big.r.mul(0.55).add(mid.g.mul(0.25)).add(a.a.mul(0.2)) as any; // Where dark mats of algae and rubble lie on the mud, and tongues of pale sand that ran down from the reef.
  const coarse = smoothstep(0.56, 0.7, a.a.add(mid.g.sub(0.5).mul(0.5)).sub(ripple.mul(0.2))) as any, sand = mix(mix(vec3(0.5, 0.44, 0.33), vec3(0.74, 0.67, 0.51), smoothstep(0.25, 0.85, tone).mul(0.75).add(ripple.mul(0.25))), vec3(0.36, 0.28, 0.2), coarse.mul(0.6)) as any, mud = mix(vec3(0.13, 0.13, 0.11), vec3(0.34, 0.32, 0.26), smoothstep(0.25, 0.9, tone)).mul(mix(vec3(0.5, 0.58, 0.4), vec3(1.2, 1.15, 1.02), smoothstep(0.42, 0.5, mats))).add((vec3 as any)(0.3, 0.26, 0.18).mul(smoothstep(0.6, 0.72, big.g.mul(0.7).add(mid.r.mul(0.3))).mul(0.7))) as any;
  // Crusts of algae and microbes grow over each other with clear borders, and each keeps to the knobs and leaves the pits dark.
  const grow = (from: number, v: any) => smoothstep(from, from + 0.045, v.add(high.sub(0.5).mul(0.3))) as any, lime = mix(vec3(0.15, 0.125, 0.1), vec3(0.58, 0.49, 0.36), high.mul(1.5).sub(0.3).clamp(0, 1)) as any;
  const region = big.r.sub(0.5).mul(0.55) as any, crust = mix(mix(mix(lime, vec3(0.42, 0.16, 0.17), grow(0.5, rough.r.add(region)).mul(0.72)), vec3(0.5, 0.33, 0.13), grow(0.56, rough.g.sub(region)).mul(0.7)), vec3(0.2, 0.22, 0.11), grow(0.6, rough.a.add(region.mul(0.5))).mul(0.65)) as any, wall = crust.mul(smoothstep(0.2, 0.85, high).mul(0.95).add(0.3)) as any;
  const patch = smoothstep(0.52, 0.6, rough.r.mul(0.7).add(rough.g.mul(0.35)).add(high.sub(0.5).mul(0.3))).mul(smoothstep(0.995, 0.95, up)).mul(deep.oneMinus()) as any, rocky = steep.max(patch) as any;
  m.colorNode = vec4(mix(mix(mix(sand, mud, deep), wall, rocky), vec3(0.3, 0.27, 0.21), dug.mul(0.7)), 1); m.roughnessNode = mix(float(0.95), float(0.74), rocky); m.metalness = 0;
  const loose = a.xy.sub(0.5).mul(1.15).add(b.xy.sub(0.5).yx.mul(0.8)) as any, hard = pit.xy.sub(0.5).mul(1.1).add(rock.xy.sub(0.5).mul(2.6)) as any, sands = vec3(loose.x, 0, loose.y.add(wave.cos().mul(0.22).mul(calm))), walls = mix(mix((vec3 as any)(hard.x, hard.y, 0), (vec3 as any)(0, hard.y, hard.x), east), (vec3 as any)(hard.x, 0, hard.y), flatly) as any;
  // Far out the mud melts into the color of the water, so that the floor has no sharp end.
  const far = smoothstep(260, 900, w.xz.sub((cameraPosition as any).xz).length()).mul(deep) as any, seen = (m.colorNode as any).xyz; m.colorNode = vec4(seen.mul(far.oneMinus()), 1); m.emissiveNode = (clearWater((w as any).sub(cameraPosition).normalize().y) as any).mul(far);
  m.normalNode = (cameraViewMatrix as any).mul(vec4(n.add(mix(sands, walls, rocky)).normalize(), 0)).xyz.normalize(); return m;
}
export const REEF_FLOOR: Floor = { size: 420, cells: 460, deep: 1, heap: 0.5, height: bed, material: ground, span: 3000, coarse: 15 };

/** Lengths in cm. None of them was found in what we could open, so each is our guess from relatives. */
const FOLK: Species[] = [
  { id: 'sinoplatysomus', style: 'shoal', bank: true, length: [8, 15], count: 30, high: [26, 70], pace: 17, kick: 50, beat: 1.1, side: 0, groups: 4 },
  { id: 'changxingia', style: 'zip', bank: true, length: [34, 42], count: 3, high: [18, 40], pace: 9, kick: 12, beat: 2.8, side: 0 },
  { id: 'nautilid', style: 'zip', length: [8, 12], count: 6, high: [8, 22], pace: 5, kick: 8, beat: 3, side: 0 },
  { id: 'pseudophillipsia', style: 'walk', length: [2.6, 4], count: 14, high: [0, 0], pace: 1.7, kick: 0, beat: 4, side: 0, lift: 0.006, rolls: true },
];
const DIETS: Record<string, Diet> = {
  sinoplatysomus: { lasts: 70, fills: 16, range: 110, wakes: 220, rests: 10 }, changxingia: { lasts: 90, fills: 1, range: 0, hunts: ['sinoplatysomus'], sight: 110, chase: 5, wakes: 220, rests: 16 }, nautilid: { lasts: 90, fills: 24, range: 90, wakes: 240, rests: 14 }, pseudophillipsia: { lasts: 60, fills: 30, range: 40, wakes: 240, rests: 9 },
};
const REEFFOLK: Folk = { species: FOLK, diets: DIETS, flock: reefFlock, dim: () => 0.5 };
const BULKS: Record<string, Bulk> = { sinoplatysomus: { front: 0.44, back: 0.4, wide: 0.06, tall: 0.2 }, changxingia: { front: 0.46, back: 0.42, wide: 0.08, tall: 0.11 }, nautilid: { front: 0.4, back: 0.45, wide: 0.22, tall: 0.36 }, pseudophillipsia: { front: 0.45, back: 0.45, wide: 0.18, tall: 0.1 } };
/** The large shark takes whatever it can swallow. A grown one of the player's own kind shears through soft fish, and through smaller ones of its kind. What either ate is not known. */
const BIG = [{ id: 'ctenacanth', how: CTENACANTH, size: 1, menu: ['changxingia', 'sinoplatysomus'] }, { id: 'ctenacanth', how: CTENACANTH, size: 0.86, menu: ['sinoplatysomus', 'changxingia'] }, { id: 'sinohelicoprion', how: RIVAL, size: 1, menu: ['sinoplatysomus'] }];

/** The player, as the others of the reef know it. */
export interface Quarry extends Target { foes: string[]; open: boolean; speed: number }
interface Hunter { motion: FishMotion; mind: Prowler; art: Flock; menu: string[]; slot: number; local: Local; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Dweller | null; meal: { fish: Dweller; left: number } | null; look: number }
type P = { x: number; y: number; z: number };
export type News = { what: Event | 'seen' | 'left' | 'lunge' | 'caught' | `hole ${Leap}`; at?: P; who: string };
const OFF = 34, /** How long the other big ones leave the player alone as well, seconds. */ LULL = 24, PATIENCE = 30, EMPTY = 6;

/** Everybody on the reef edge, whoever is being played. */
export class ReefCompany implements Company {
  private shellMotion: AmmonoidMotion[] = [];
  private fishMotion: AmbushMotion[] = [];
  readonly root = new THREE.Group(); readonly small: Dwellers; readonly coils = new Coils(); readonly ribbons: Ribbons; readonly lurkers: Lurkers; readonly sky = new SkyFall(); /** Ash is falling. */ ash = false; /** How far the player's last glide has gone: it lets some light through, so that the animal can be seen. */ rest = 0; /** Somebody small enough for a coelacanth. */ pup = false; private flicks: Flock; private lurk: Flock; private rain: Flock; private flakes: Flakes; private seeds: number[][]; readonly hunters: Hunter[] = []; readonly news: News[] = []; readonly edge: Edge;
  quarry: Quarry | null = null; scale = 1; /** Whether ammonoids come in strings. */ strings = false; /** Whether somebody would see a place now. */ inView: (p: P) => boolean = () => false;
  private ground: Terrain; private roof: (x: number, z: number) => number; private me = new THREE.Vector3(); private clock = 0; private shells: Flock; private husks: Flock; private left: (P & { yaw: number; roll: number; size: number; vx: number; vz: number; age: number })[] = []; private offing: Offing; private dust: Dust; private near = uniform(2); /** How much ash lies on the shells. They catch what light is left. */ private pale = uniform(0); private crumbs: (P & { vx: number; vy: number; vz: number; left: number; r: number; cloud: boolean })[] = [];
  constructor(terrain: Terrain, solids: Solids, edge: Edge, roof: (x: number, z: number) => number, low: boolean) {
    this.ground = terrain; this.edge = edge; this.roof = roof; this.small = new Dwellers(terrain, solids, low ? 0.38 : 0.85, low ? 0.72 : 1, rng(252), REEFFOLK); this.root.add(this.small.root);
    const arts: Record<string, Flock> = {}; for (const id of new Set(BIG.map((b) => b.id))) { const f = arts[id] = reefFlock(id, BIG.filter((b) => b.id === id).length, low ? 0.42 : 1.2); f.room = 0.22; this.root.add(f.mesh); }
    BIG.forEach((b, i) => { const how = { ...b.how, length: b.how.length * b.size }; this.hunters.push({ motion: new FishMotion('shark'), mind: new Prowler(how), art: arts[b.id], menu: b.menu, slot: BIG.slice(0, i).filter((o) => o.id === b.id).length, local: { id: b.id, x: 0, y: -9999, z: 0, length: how.length }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, look: 0 }); });
    this.shells = reefFlock('pseudotirolites', this.coils.list.length, low ? 0.45 : 0.9); this.husks = emptyShells(EMPTY, low ? 0.45 : 0.9); for (const f of [this.shells, this.husks]) { f.room = 0.4; for (let i = 0; i < f.count; i++) f.exact.add(i); this.root.add(f.mesh); }
    this.ribbons = new Ribbons(edge.groves, edge.colonies); this.lurkers = new Lurkers(edge.groves, edge.colonies); this.flicks = reefFlock('clarkina', this.ribbons.list.length, low ? 0.4 : 0.9); this.lurk = reefFlock('changxingia', this.lurkers.list.length, low ? 0.5 : 1.1); for (const f of [this.flicks, this.lurk]) { f.room = 0.3; for (let i = 0; i < f.count; i++) f.exact.add(i); this.root.add(f.mesh); }
    // Shells that sink farther off on the last day, out of reach and only there to be seen.
    const r = rng(25); this.rain = reefFlock('pseudotirolites', low ? 170 : 380, low ? 0.26 : 0.5); this.rain.room = 0.4; this.seeds = Array.from({ length: this.rain.count }, () => [r(), r(), r(), r()]); for (let i = 0; i < this.rain.count; i++) this.rain.exact.add(i); this.rain.mesh.visible = false; for (const f of [this.shells, this.rain]) { const m = f.mesh.material as any; m.colorNode = mix(m.colorNode, (vec4 as any)(0.86, 0.8, 0.68, 1), (this.pale as any).mul(0.5)); m.emissiveNode = (vec3 as any)(0.5, 0.44, 0.34).mul(this.pale as any).mul(0.16); } this.root.add(this.rain.mesh); this.flakes = new Flakes(low ? 2000 : 5200); this.root.add(this.flakes.mesh);
    const far = reefFlock('sinoplatysomus', low ? 48 : 130, low ? 0.2 : 0.6); this.offing = new Offing(far, low ? 3 : 5, ledge); this.root.add(far.mesh); this.dust = new Dust(low ? 140 : 260, { near: this.near, soft: 0 }); this.root.add(this.dust.mesh);
  }
  private floor = (x: number, z: number) => this.ground.height(x, z);
  /** How far inside a grove a place is, or 0. */
  covered(p: P): number { return cover(this.edge.bay, p, this.floor(p.x, p.z)); }
  *all(): Generator<Local> { yield* this.small.locals(); for (const h of this.hunters) yield h.local; for (const q of this.lurkers.list) yield { id: 'changxingia', x: q.x, y: q.y, z: q.z, length: q.length }; for (const f of this.ribbons.list) if (f.state !== 'gone' && f.slot % 3 === 0) yield { id: 'clarkina', x: f.x, y: f.y, z: f.z, length: f.size }; for (const c of this.coils.list) if (c.state !== 'gone') yield { id: 'pseudotirolites', x: c.x, y: c.y, z: c.z, length: c.size }; }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    yield* reefBodies(this.coils.list, this.lurkers.list);
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id]);
    for (const h of this.hunters) { const m = h.mind, L = h.local.length, hot = m.mood === 'charge' || m.mood === 'lurk' || m.mood === 'windup', touches: Place[] = h.prey ? [h.prey] : hot && h.onMe ? [this.me] : []; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.46, back: L * 0.4, wide: L * 0.07, tall: L * 0.09, touches, rooted: hot || m.mood === 'feed' }; }
  }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.shellMotion.length = this.fishMotion.length = 0;
    this.me.set(x, bed(x, z), z); this.small.gather(x, z, near, far, edge); this.news.length = this.crumbs.length = this.left.length = 0; this.coils.gather({ x, z }, this.strings, this.edge.groves, this.clock); this.ribbons.gather({ x, z }); this.lurkers.reset(); this.sky.reset(); if (this.ash) this.coils.rain();
    this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.off = 0; h.full = [12, 40, 8][i]; h.waits = 0; this.bring(h, x + (i % 2 ? -1 : 1) * 430); });
  }
  private bring(h: Hunter, x: number): void { x = clamp(x, -EDGE * 0.8, EDGE * 0.8); const z = ledge(x, clamp(this.me.y, -330, -40)) + 30; h.motion.reset(); h.art.moved(h.slot); h.mind.place(x, z, this.roof(x, z)); this.round(h); }
  /** Its rounds lead it along the wall, nearer to the player while it is looking for something that size. */
  private round(h: Hunter): void { const m = h.mind, near = h.keen && this.quarry?.open ? 120 : 330, x = clamp(this.me.x + (Math.random() - 0.5) * 2 * near, -EDGE * 0.75, EDGE * 0.75), y = lerp(-340, -20, Math.random()); m.goal = { x, z: ledge(x, h.keen && this.quarry?.open ? clamp(this.me.y - 40 + (Math.random() - 0.5) * 90, -340, -20) : y) + 20 }; }
  private drop(h: Hunter): void { if (h.meal) { h.meal.fish.held = false; h.meal.fish.fear = 2; h.meal = null; } h.prey = null; h.onMe = false; }
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); for (const o of this.hunters) if (o !== h && !o.onMe) { o.off = Math.max(o.keen ? 0 : o.off, Math.min(seconds, LULL) * mode.peace); o.keen = false; } }
  /** The day the ash comes. */
  darken(): void { this.ash = true; this.sky.reset(); this.coils.rain(); }
  /** The large shark in this cloud has found the player. It comes from where nobody sees it. */
  hail(at: P): void {
    const l = this.hunters.filter((h) => h.local.id === 'ctenacanth'), h = l.sort((a, b) => Math.hypot(a.mind.x - at.x, a.mind.z - at.z) - Math.hypot(b.mind.x - at.x, b.mind.z - at.z))[0]; this.drop(h); h.keen = true; h.full = h.off = 0;
    if (Math.hypot(h.mind.x - at.x, h.mind.z - at.z) > 300) { const a = Math.random() * 6.283; let x = at.x, z = at.z; for (let i = 0; i < 12; i++) { x = at.x + Math.cos(a + i) * 235; z = at.z + Math.sin(a + i) * 235; if (!this.inView({ x, y: at.y, z })) break; } h.motion.reset(); h.art.moved(h.slot); h.mind.place(x, z, this.roof(x, z)); h.mind.y = Math.max(h.mind.y, at.y - 50); }
    h.onMe = true; this.news.push({ what: 'seen', at: h.mind, who: 'ctenacanth' });
  }
  /** Out of the cloud, and out of its reach. */
  slip(): void { for (const h of this.hunters) if (h.onMe) { this.leave(h, 5); this.news.push({ what: 'left', at: h.mind, who: h.local.id }); } }
  /** All of them turn to others for a while, after one has bitten the player. */
  dismiss(): void { for (const h of this.hunters) if (h.keen) this.leave(h, 20); }

  private hunt(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length, who = h.local.id, me = this.quarry, d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 1e9, fair = !!me && me.open, mine = fair && me!.foes.includes(who) && h.keen && !this.hunters.some((o) => o !== h && o.onMe) && h.full <= 0 && !h.meal, tell = (what: News['what']) => this.news.push({ what, at: m, who });
    if (Math.hypot(m.x - this.me.x, m.z - this.me.z) > 620 && !h.meal && !this.inView(m)) { this.drop(h); this.bring(h, this.me.x + (Math.random() < 0.5 ? -1 : 1) * 460); }
    h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    if (h.meal) { const M = h.meal, q = m.mouth; M.left -= dt; this.small.hold(M.fish, q, clamp(M.left / 3, 0.1, 1), m.yaw + 1.4 + 0.25 * Math.sin(this.clock * 9) * Math.max(0, Math.sin(this.clock * 1.3))); if (Math.random() < dt * 5) this.spill(q, 1, 0.4); if (M.left <= 0) { this.small.take(M.fish); h.meal = null; h.full = 16 + Math.random() * 12; h.keen = true; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0 && m.mood === 'cruise') {
      h.waits += dt; if (mine && d < m.how.sight * mode.sight && me!.cover < m.how.reach) { h.onMe = true; h.waits = 0; tell('seen'); } else if (!mine || h.waits > PATIENCE) { if ((h.look -= dt) < 0) { h.look = 0.3; h.prey = this.pick(m, h.menu); } }
    }
    if (h.onMe && !fair) { h.onMe = false; m.calm(); } if (h.prey && (h.prey.gone > 0 || h.prey.held)) h.prey = null; const t = h.prey; if (m.mood === 'cruise' && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < L * 0.8) this.round(h);
    const target: Target | null = h.onMe ? me : t ? { x: t.x, y: t.y, z: t.z, length: t.length, cover: this.covered(t) } : null, was = m.mood, event = m.update(dt, m.mood === 'feed' || m.mood === 'flee' ? null : target, this.edge.bay, this.roof, h.onMe ? Math.max(mode.sight, 0.4) : 1); if (h.onMe && event) tell(event); if (h.onMe && m.mood === 'windup' && was !== 'windup') tell('lunge');
    if (h.onMe) { if (event === 'quit') { this.leave(h); tell('left'); } }
    else if (target) { const q = m.mouth, near = m.mood === 'charge' ? this.small.quarry(h.menu, q, L * 0.06 + 4) : null; if (event === 'bite' || near) { const f = near ?? t!; h.meal = { fish: f, left: 4 }; f.held = true; m.feed(4.5); h.prey = null; this.spill(q, 5, 0.6); tell('caught'); } else if (event === 'quit' || event === 'miss') { h.prey = null; h.full = 3 + Math.random() * 4; m.calm(); } }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z });
    h.motion.update(dt, m.speed / m.how.charge, m.turn);
    h.art.set(h.slot, m, L, m.yaw, m.pitch, m.phase, h.motion.effort, m.jaw, h.motion.bend, h.motion.roll);
  }
  private pick(m: Prowler, menu: string[]): Dweller | null { let best: Dweller | null = null, d = m.how.sight * 0.8; for (const t of this.small.list) { if (t.gone > 0 || t.held || !menu.includes(t.id)) continue; const k = Math.hypot(t.x - m.x, t.z - m.z); if (k < d && this.covered(t) < 2) { d = k; best = t; } } return best; }
  /** How close something is to biting the player, 0 to 1, and where it is. */
  get threat(): { level: number; at: P; who: string } { let level = 0, at: P = this.me, who = ''; for (const h of this.hunters) if (h.onMe && h.mind.level > level) { level = h.mind.level; at = h.mind; who = h.local.id; } return { level, at, who }; }

  /** Crumbs in the water, or a cloud that spreads. */
  spill(at: P, count: number, r: number, cloud = false): void { for (let i = 0; i < count; i++) { if (this.crumbs.length > 110) this.crumbs.shift(); this.crumbs.push({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.3) * 16, vz: (Math.random() - 0.5) * 26, left: 1.6 + Math.random() * 2, r: r * (0.6 + Math.random() * 0.8), cloud }); } }
  /** The animal is gone, and its shell goes down. */
  husk(c: Coil, yaw: number): void { if (this.left.length >= EMPTY) this.left.shift(); this.left.push({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, roll: 0.3, size: c.size, vx: Math.sin(yaw) * 40, vz: Math.cos(yaw) * 40, age: 0 }); this.spill(c, 12, 0.5, true); this.spill(c, 5, 0.3); }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.me.copy(me); this.near.value = 1.4 * this.scale; const big = this.hunters.map((h): Danger => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: h.mind.speed, reach: h.local.length * (h.mind.mood === 'charge' ? 0.7 : 0.5) }));
    this.small.update(dt, me, [...dangers, ...big], near, far, edge); this.coils.update(dt, this.clock, this.quarry, this.edge.groves, this.inView); this.offing.room = this.rest; this.offing.update(dt, me, -430); this.ribbons.update(dt, this.clock, this.quarry, this.inView); this.lurkers.update(dt, this.pup && this.quarry?.open ? this.quarry : null, (what, q) => this.news.push({ what: `hole ${what}`, at: q, who: 'changxingia' })); for (const h of this.hunters) this.hunt(dt, h);
    // Those that stray over the flat behind the reef, or down into the mud, turn back to the wall.
    for (const t of this.small.list) { if (t.gone > 0 || t.held) continue; const q = down(t.x, t.z); if (q < -0.25 || q > 1.05) { t.goal = (q < 0 ? 0 : Math.PI) + 0.7 * Math.sin(this.clock * 0.3 + t.length * 5); t.timer = 0.4; } } this.draw(dt);
  }
  private draw(dt: number): void {
    const t = this.clock;
    this.coils.list.forEach((c, i) => {
      const motion = this.shellMotion[i] ??= new AmmonoidMotion();
      motion.update(dt, t, c);
      if (c.state === 'gone') { this.shells.set(i, this.me, 0, 0, 0, 0, 0); return; }
      const rock = c.state === 'fall' && c.fall && !this.rest ? shellRock(c.fall.scent, c.y, t) : 0;
      this.shells.set(i, c, c.size, c.yaw, motion.pitch, motion.phase, motion.effort, motion.tuck, 0, c.tilt + rock);
    });
    this.ribbons.list.forEach((f, i) => this.flicks.set(i, f, f.state === 'gone' ? 0 : f.size, f.yaw, f.pitch, t * 11 + f.seed, 1));
    this.lurkers.list.forEach((q, i) => {
      const motion = this.fishMotion[i] ??= new AmbushMotion();
      motion.update(dt, q);
      this.lurk.set(i, q, q.length, q.yaw, strikePitch(q), q.phase, motion.effort, q.jaw, motion.bend, motion.roll);
    });
    const gloom = this.ash ? this.sky.dark : 0; this.pale.value = gloom; this.flakes.update(dt, gloom, 1 - 0.55 * gloom); this.rain.mesh.visible = this.ash && this.sky.t > 5 && this.rest < 1; if (this.rain.mesh.visible) this.seeds.forEach(([a, b, c, d], i) => { const S = 1150, wrap = (v: number, o: number) => ((((v * S - o) % S) + S * 1.5) % S) - S / 2 + o, x = wrap(a, this.me.x), z = wrap(b, this.me.z), low = this.floor(x, z), y = 40 - ((t * (13 + 8 * d) + c * 420) % 420), D = Math.hypot(x - this.me.x, z - this.me.z); this.rain.set(i, { x, y, z }, y < low + 4 ? 0 : (12 + 6 * d) * (1 - this.rest) * smooth(150, 200, D) * smooth(5, 9, this.sky.t), t * (0.4 + d) + i, 0.2, 0, 0.05, 0, 0, 0.3 + 0.4 * Math.sin(t + i)); });
    for (let i = 0; i < EMPTY; i++) { const s = this.left[i]; if (!s) { this.husks.set(i, this.me, 0, 0, 0, 0, 0); continue; } s.age += dt; const low = this.floor(s.x, s.z) + s.size * 0.2, k = Math.exp(-1.4 * dt); s.vx *= k; s.vz *= k; s.x += s.vx * dt; s.z += s.vz * dt; if (s.y > low) { s.y = Math.max(low, s.y - 17 * smooth(0, 1.2, s.age) * dt); s.yaw += 1.4 * dt; s.roll = damp(s.roll, 0.9 + 0.5 * Math.sin(s.age * 2.3), 2, dt); } else s.roll = damp(s.roll, 1.45, 4, dt); this.husks.set(i, s, s.size * smooth(40, 36, s.age), s.yaw, 0, 0, 0, 0, 0, s.roll); }
    for (let i = this.crumbs.length - 1; i >= 0; i--) { const c = this.crumbs[i]; if ((c.left -= dt) <= 0) { this.crumbs.splice(i, 1); continue; } const k = Math.exp(-2 * dt); c.vx *= k; c.vz *= k; c.vy = c.vy * k - (c.cloud ? 0 : 3) * dt; c.x += c.vx * dt; c.y = Math.max(this.floor(c.x, c.z) + 0.3, c.y + c.vy * dt); c.z += c.vz * dt; if (c.cloud) { c.r += 1.6 * dt; this.dust.add(c.x, c.y, c.z, c.r * 2.4, [0.5, 0.2, 0.16], 0.22 * clamp(c.left)); } else this.dust.add(c.x, c.y, c.z, c.r, [0.95, 0.62, 0.45], clamp(c.left)); } this.dust.send();
  }
}

/** A lampshell, shut or with its two valves a little apart: fluted, and hinged at the back. */
export function lampshell(): THREE.BufferGeometry {
  const k = new Kit(0.7); for (const s of [1, -1]) k.surface(7, 20, (u, v) => { const a = v * 6.2832, c = Math.cos(a), R = Math.sin(u * 1.5708), rib = 1 + 0.07 * Math.cos(a * 9) * u; return [Math.sin(a) * 0.52 * R * rib, 0.2 + s * (0.2 * Math.cos(u * 1.5708) + 0.03 + 0.05 * u * (c + 1)), c * 0.42 * R * rib]; }, { color: (u, v) => { const n = 0.78 + 0.22 * Math.cos(v * 6.2832 * 9), g = 0.85 + 0.15 * Math.sin(u * 22); return [0.74 * n * g, 0.55 * n * g, 0.38 * n * g] as P3; } }); return plain(k);
}

export function buildReef(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ReefCompany; garden: { near(p: { x: number; z: number }, r: number): Iterable<Local> }; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; warm: number; fall: number; x: number; z: number } } {
  const group = new THREE.Group(), low = density < 1, edge = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(79);
  const sway = (tall: number) => (fine: boolean) => { const m = swaying(size, tall, low && !fine); m.side = THREE.DoubleSide; return m; }, look: Look = { shapes: PERMIAN, height: bed, crowd: 'trunk', reach: [500, 760], fine: [90, 230], lean: 0.1, near: 4, rugged: true, soft: { lily: sway(0.9), lace: sway(0.35) } }, builders = new Builders(edge.colonies, size, low, look); group.add(builders.group);
  for (const c of edge.colonies) { if (SOFT.has(c.form)) continue; const y = bed(c.x, c.z); solids.add(c.x, c.z, solid(c)); if (c.thicket < 0) obstacles.push({ x: c.x, z: c.z, r: c.r, wide: c.r, h: c.h, top: y + c.h, slim: false }); }
  // What lies about: lampshells in clumps, broken sponge, stalks of sea lilies and knobs of crust, thickest at the foot of each step.
  const up = new THREE.Vector3(0, 1, 0), at = (x: number, z: number, s: number, tilt: number, sink: number): Spot => { const e = s * 0.6, dx = (bed(x + e, z) - bed(x - e, z)) / (2 * e), dz = (bed(x, z + e) - bed(x, z - e)) / (2 * e); return { x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * (sink + 0.08 * Math.hypot(dx, dz)), lean: new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-dx * 0.9, 1, -dz * 0.9).normalize()) }; };
  const strew = (count: number, size: () => number, tilt: number, sink: number, sand = 0.35): Spot[] => { const l: Spot[] = []; while (l.length < count) { const x = (rand() - 0.5) * EDGE * 1.7, z = ledge(x, lerp(-400, 10, rand() ** 0.8)) + (rand() - 0.5) * 90 - (rand() < 0.2 ? rand() * 200 : 0); if (lane(x, z) > 0.4 && rand() > sand) continue; l.push(at(x, z, size(), tilt, sink)); } return l; };
  const clumps = (count: number): Spot[] => { const l: Spot[] = []; while (l.length < count) { const x = (rand() - 0.5) * EDGE * 1.7, z = ledge(x, lerp(-380, -10, rand())) + rand() * 40; for (let i = 0, n = 5 + rand() * 14; i < n; i++) { const a = rand() * 6.283, d = rand() * 17; l.push(at(x + Math.cos(a) * d, z + Math.sin(a) * d, 2.2 + rand() * 2.6, 1.1, 0.04)); } } return l; };
  const feet = (each: number, size: () => number, sink: number): Spot[] => edge.colonies.filter((c, i) => c.form === 'trunk' && (!low || i % 2)).flatMap((c) => Array.from({ length: each }, () => { const a = rand() * 6.283, d = c.r * (0.95 + rand() ** 2 * 1.3); return at(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, size(), 0.6, sink); }));
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); opening(skin, true); const bits = reefSkin(size, false, 5, low, true, true); if (low) bits.side = THREE.FrontSide;
  const twig = new Kit(0.7); twig.tube([[0, 0.03, -0.5], [0.04, 0.05, -0.1], [0, 0.04, 0.2], [-0.06, 0.06, 0.5]], (t) => 0.05 * (1 + 0.16 * Math.cos(t * 100)) * (Math.sqrt(clamp(1 - Math.abs(t * 2 - 1) ** 6)) + 0.02), { color: (t) => { const n = 0.8 + 0.2 * Math.cos(t * 100); return [0.78 * n, 0.64 * n, 0.48 * n]; } }, 26, 7);
  const stone = new Kit(0.8); stone.surface(12, 18, (u, v) => { const a = v * 6.2832, e = u * Math.PI, w = 1 + 0.1 * Math.sin(a * 2 + e * 3) + 0.05 * Math.sin(e * 5 + a * 3); return [Math.sin(e) * Math.cos(a) * 0.5 * w, 0.06 + Math.cos(e) * 0.24 * w, Math.sin(e) * Math.sin(a) * 0.4 * w]; }, { color: (u, v) => { const n = 0.75 + 0.25 * Math.sin(u * 17) * Math.sin(v * 31); return [0.66 * n, 0.57 * n, 0.44 * n]; } });
  const clumpsAt = clumps(5200);
  const little = (form: string, seed: number, from: number, more: number, many: number, foot = 0) => new Lying(terrain, PERMIAN[form](seed, 0), bits, low ? 150 : 260, [...strew(many, () => from + rand() ** 2 * more, 0.5, 0.06, 0.12), ...feet(foot, () => from * 1.3 + rand() * more, 0.1)], !low), things = [little('crust', 11, 4, 8, 4200, 5), little('beads', 5, 4, 7, 4000, 3), little('tubes', 9, 3, 6, 1500, 2), little('glove', 7, 3, 5, 2400, 3), new Lying(terrain, lampshell(), skin, low ? 160 : 400, clumpsAt, !low), new Lying(terrain, plain(twig), skin, low ? 80 : 240, strew(2400, () => 3 + rand() ** 2 * 7, 0.4, 0), !low), new Lying(terrain, plain(stone), skin, low ? 80 : 240, strew(2600, () => 1.4 + rand() ** 3 * 5, 0.5, 0.05), !low)]; for (const t of things) { t.every = 30; group.add(t.mesh); }
  // How high the reef stands at every place, for big fish that swim over it.
  const STEP = 12, W = Math.ceil((EDGE * 2) / STEP), tops = new Float32Array(W * W); for (const c of edge.colonies) { if (SOFT.has(c.form)) continue; const q = c.r + 12, y = Math.min(44, c.h * (c.thicket >= 0 ? 0.3 : 0.95)); for (let i = Math.floor((c.x - q + EDGE) / STEP); i <= (c.x + q + EDGE) / STEP; i++) for (let j = Math.floor((c.z - q + EDGE) / STEP); j <= (c.z + q + EDGE) / STEP; j++) if (i >= 0 && j >= 0 && i < W && j < W) { const e = Math.hypot(i * STEP - EDGE - c.x, j * STEP - EDGE - c.z); tops[j * W + i] = Math.max(tops[j * W + i], y * smooth(q + 6, c.r * 0.7, e)); } }
  const roof = (x: number, z: number) => { const a = clamp((x + EDGE) / STEP, 0, W - 1.01), b = clamp((z + EDGE) / STEP, 0, W - 1.01), i = Math.floor(a), j = Math.floor(b), t = (p: number, q: number) => tops[(j + q) * W + i + p]; return terrain.height(x, z) + lerp(lerp(t(0, 0), t(1, 0), a - i), lerp(t(0, 1), t(1, 1), a - i), b - j); };
  const company = new ReefCompany(terrain, solids, edge, roof, low); let roar = 0, before = 0;
  const PAGE: Record<string, string> = { trunk: 'sphinctozoan', tubes: 'sphinctozoan', beads: 'sphinctozoan', shelf: 'sphinctozoan', glove: 'sphinctozoan', lily: 'permianlily', lace: 'fenestrate' }, lamps = clumpsAt.filter((_, i) => i % 12 === 0);
  return { group, obstacles, solids, company,
    garden: { *near(p, r) { for (const c of edge.colonies) { const id = PAGE[c.form]; if (id && Math.hypot(c.x - p.x, c.z - p.z) < r + c.r) yield { id, x: c.x, y: bed(c.x, c.z) + Math.min(c.h * 0.6, 60), z: c.z, length: Math.max(c.r * 2, c.h * 0.4) }; } for (const l of lamps) if (Math.hypot(l.x - p.x, l.z - p.z) < r) yield { id: 'permianlamp', x: l.x, y: bed(l.x, l.z), z: l.z, length: 4 }; } },
    update(eye, me) { company.scale = me.scale; seen.at.value.copy(me.position); seen.wide.value = 1.3 * Math.pow(Math.max(0.4, me.scale), 1.05) + 0.35; builders.update(eye); { const now = performance.now(); builders.reveal(eye, me.position, seen.wide.value, clamp((now - before) / 1000, 0, 0.05)); before = now; } for (const t of things) t.update(eye, low ? 150 : 300); /* the surf on the crest */ roar = 0.1 + 0.4 * smooth(0.5, -0.1, down(me.position.x, me.position.z)); },
    weather: () => { const d = company.ash ? company.sky.dark * (1 - 0.55 * company.rest) : 0, t = company.sky.t; return { murk: 0.66 * d, dark: 0.34 * d + (company.ash ? 0.04 * d * Math.sin(t * 0.9) : 0), warm: 0.3 * d, fall: 14 * d, roar: roar + (company.ash ? 0.5 * smooth(0.8, 2, t) * smooth(16, 6, t) + 0.12 * d : 0), x: 0, z: 0 }; } };
}
export { START };
