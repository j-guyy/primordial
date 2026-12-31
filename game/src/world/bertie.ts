import * as THREE from 'three/webgpu';
import { If, Fn, attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { Eased, Follow } from '../core/motion.ts';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { bertie, type BertieId, type Kind, type Living } from '../creature/bertie.ts';
import type { Flock } from '../creature/kit.ts';
import type { ScorpionBody } from '../creature/scorpions.ts';
import type { Company } from '../game/chapter.ts';
import { basin, bed, Day, drifts, GIANT, Herd, husk, inland, LAGOON, layOut, Lodgers, LURKER, POOLS, Raider, screened, Siege, Strandings, TOP, Vigil, type Event, type Fellow, type How, type Husk, type Lagoon, type Mode, type Prey } from '../game/lagoon.ts';
import type { Grazer, Youngster } from '../game/acutiramus.ts';
import { LAST } from '../game/flats.ts';
import type { Diet } from '../game/needs.ts';
import type { Body } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import { Storm } from './storm.ts';
import type { Floor, Terrain } from './terrain.ts';
import { Kit } from '../creature/kit.ts';
import { beds, brushweed, Garden, rooted, shaped } from './garden.ts';
import { maskTexture, mudTexture, rippleTexture } from './textures.ts';
import { Litter } from './litter.ts';
import { crackTexture, sheet, clear, tide } from './flats.ts';
import { air, waterColor, type Climate } from './water.ts';
import { mode } from '../game/mode.ts';

/** Shallow water over pale lime mud. The colour, and how far one could see, are our guess. */
export const LAGOON_WATER: Climate = {
  below: [0.115, 0.14, 0.098], level: [0.25, 0.4, 0.335], above: [0.62, 0.86, 0.72], haze: 0.0062, absorb: [1.45, 0.86, 1.02], glow: 0.5, sun: 0xfff0cf, sunlight: 3.5, sky: 0xbfe0d2, bounce: 0x9a9070, skylight: 0.8, fill: 0.55,
  mirror: [[0.17, 0.16, 0.12], [0.24, 0.38, 0.32], [1.1, 1.4, 1.15]], exposure: 1.02, ripple: 0.95, shafts: 0.14, snow: [0.75, 0.8, 0.68], lamp: 0.35,
};
/** How white the salt lies on the shelf, 0 to 1, for the floor and the mounds. */
const crust = uniform(0);
/** The cracks are only looked up while the lens is out of the water, as nobody else sees dry mud. */
const dryOnly = (look: () => any): any => (Fn(() => { const o = vec4(1, 0.5, 0.5, 0.5).toVar(); If(air.greaterThan(0.5), () => { o.assign(look()); }); return o; }) as any)();
/** Smooth lime mud with a thin film of microbes here and there. At noon a crust of salt grows on whatever lies shallow. */
function limeMud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz, a = texture(grain, p.div(9.3)), b = texture(grain, p.yx.div(41).add(0.37)), c = texture(grain, p.div(230).add(0.2)), big = texture(mask, p.div(520)), mid = texture(mask, p.yx.div(71).add(0.31)), fine = texture(grain, p.div(2.1).add(0.6));
  const dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), tone = a.a.mul(0.34).add(b.a.mul(0.36)).add(big.g.mul(0.38)), lime = mix(vec3(0.25, 0.245, 0.187), vec3(0.55, 0.525, 0.415), smoothstep(0.28, 0.92, tone)), film = smoothstep(0.52, 0.74, mid.r.add(a.a.sub(0.5).mul(0.45))), deep = smoothstep(-22, -75, positionWorld.y);
  // Salt starts in small stars, which grow until they meet.
  const star = fine.a.mul(0.55).add(a.a.mul(0.3)).add(mid.g.mul(0.4)), salt = smoothstep(float(1.05).sub(crust.mul(0.95)), float(1.2).sub(crust.mul(0.95)), star).mul(smoothstep(-26, -8, positionWorld.y)).mul(crust.mul(6).min(1));
  const mudColour = mix(mix(lime, lime.mul(vec3(0.5, 0.6, 0.4)), film.mul(0.66)), lime.mul(vec3(0.5, 0.52, 0.5)), deep.mul(0.75));
  // Out of the water: plates of drying mud with cracks between them, and a dark, shining rim round everything wet.
  const plates = dryOnly(() => texture(crackTexture(), p.div(47))), high = positionWorld.y.sub(TOP), dry = smoothstep(0.35, 1.5, high.add(a.a.sub(0.5).mul(0.9)).add(mid.r.sub(0.5).mul(1.2))), small = dryOnly(() => texture(crackTexture(), p.yx.div(12.7).add(0.23))), ragged = fine.a.sub(0.5).mul(0.09), hair = smoothstep(0.1, 0.02, small.r.add(ragged)).mul(dry).mul(smoothstep(0.4, 0.62, mid.g.add(plates.a.mul(0.35)))).mul(air), gap = smoothstep(0.115, 0.05, plates.r.add(ragged.mul(0.5))).mul(dry), curl = smoothstep(0.55, 0.14, plates.r).mul(dry).mul(gap.oneMinus()), wet = smoothstep(1.1, 0.1, positionWorld.y.sub(tide).add(a.a.sub(0.5).mul(0.5))).mul(air);
  const shore = (c: any) => mix(mix(c, c.mul(plates.a.mul(0.3).add(1.05)).mul(curl.mul(0.16).add(1)), dry), (vec3 as any)(0.05, 0.044, 0.033), gap.mul(0.88).max(hair.mul(0.5))).mul(mix(float(1), float(0.5), wet));
  m.colorNode = vec4(mix(mix(shore(mudColour), vec3(0.13, 0.125, 0.1), dug.mul(0.75)), vec3(0.6, 0.6, 0.57).mul(fine.a.mul(0.5).add(a.a.mul(0.35)).add(0.52)), salt.mul(0.86)), 1); m.roughnessNode = mix(mix(float(0.93), float(0.8), dug), float(0.42), salt.mul(0.8)).mul(mix(float(1), float(0.42), wet.mul(smoothstep(-0.1, 0.06, positionWorld.y.sub(tide))))); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(0.7).add(b.xy.sub(0.5).yx.mul(0.75)).add(c.xy.sub(0.5).mul(0.6)).add(fine.xy.sub(0.5).mul(salt.mul(1.7).add(0.2).add(dry.mul(0.35)))).add((small.gb as any).sub(0.5).mul(1.1).mul(hair)).add((plates.gb as any).sub(0.5).mul(-1.5).mul(curl)).add((plates.gb as any).sub(0.5).mul(2.2).mul(gap)); m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const LAGOON_FLOOR: Floor = { size: 300, cells: 500, deep: 1, heap: 0.5, height: bed, material: limeMud, span: 4200, coarse: 21 };

/** The surface of the water, seen from below: a bright window overhead, and a mirror of the floor all round it. */
function surface(size: number): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), net = rippleTexture(size), p = positionWorld.xz, way = positionWorld.sub(cameraPosition).normalize(), wave = (texture(net, p.div(96).add(vec2(time.mul(0.03), time.mul(0.021)))) as any).a.min((texture(net, p.yx.div(71).add(vec2(time.mul(-0.026), time.mul(0.031)))) as any).a), up = way.y.abs().add(wave.sub(0.25).mul(0.42)), open = smoothstep(0.34, 0.72, up);
  m.colorNode = vec4(mix((waterColor(float(0)) as any).mul(wave.mul(0.55).add(0.86)), (waterColor(float(0.95)) as any).mul(wave.mul(2.6).add(0.95)), open) as any, 1); const s = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(Math.PI / 2), m); s.frustumCulled = false; return s;
}

/** A jointed animal behind the plain face that `Dwellers` draws its animals through. */
let step = 1 / 60, sea = 0;
/** Shows a body where its mind has got to, as if on a spring, so that a shove or a change of mind never jolts it. Its feet work from that, so they stay where they stand. */
function carry(e: Eased, b: Living, at: { x: number; y: number; z: number }, yaw: number, pitch: number, roll: number, clock: number): void { const q = e.follow([at.x, at.y, at.z, yaw, pitch, 0, 0, 0, 0, roll], b.length, clock); if (Math.hypot(b.x - q[0], b.z - q[2]) > b.length * 2) b.place(q[0], q[1], q[2], q[3]); b.x = q[0]; b.y = q[1]; b.z = q[2]; b.yaw = q[3]; b.pitch = q[4]; b.roll = q[9]; }
class Herded {
  readonly mesh: THREE.Mesh; room = 0; private kind: Kind; private all: Living[]; private eased: Eased[]; private walks: boolean;
  constructor(id: BertieId, count: number, detail: number) { this.kind = bertie(id, count, detail); this.kind.troupe.room = 0.3; this.mesh = this.kind.troupe.mesh; this.all = Array.from({ length: count }, () => this.kind.animal()); this.eased = this.all.map(() => new Eased()); this.walks = id === 'naraoia'; }
  set(i: number, at: { x: number; y: number; z: number }, size: number, yaw: number, pitch: number, _phase: number, _effort: number, _act = 0, _bend = 0, roll = 0): void { const b = this.all[i]; if (size <= 0) { this.eased[i].forget(); this.kind.troupe.hide(i); return; } b.length = size; b.swim = this.walks ? 0 : 1; carry(this.eased[i], b, at, yaw, pitch, roll, sea); b.update(step); this.kind.troupe.show(i, b.pose); }
}
const FOLK: Species[] = [
  { id: 'ceratiocaris', style: 'zip', length: [6, 9.5], count: 9, high: [4, 20], pace: 8, kick: 24, beat: 1.8, side: 0 },
  { id: 'naraoia', style: 'walk', length: [2.4, 4], count: 9, high: [0, 0], pace: 2.6, kick: 0, beat: 4, side: 0, lift: 0.066 },
  { id: 'diploaspis', style: 'zip', length: [2, 2.9], count: 9, high: [0.5, 5], pace: 5, kick: 14, beat: 2, side: 0 },
];
/** How they live is our guess: small ones sift the mud and what drifts just over it. */
const DIETS: Record<string, Diet> = { ceratiocaris: { lasts: 80, fills: 20, range: 80, wakes: 230, rests: 12 }, naraoia: { lasts: 90, fills: 20, range: 40, wakes: 240, rests: 14 }, diploaspis: { lasts: 70, fills: 16, range: 50, wakes: 200, rests: 12 } };
const LAGOONFOLK: Folk = { species: FOLK, diets: DIETS, flock: (id, count, detail) => new Herded(id as BertieId, count, detail) as unknown as Flock, dim: () => 0.5 };
const BULKS: Record<string, Bulk> = { ceratiocaris: { front: 0.46, back: 0.42, wide: 0.05, tall: 0.09 }, naraoia: { front: 0.48, back: 0.48, wide: 0.24, tall: 0.07 }, diploaspis: { front: 0.45, back: 0.45, wide: 0.13, tall: 0.05 } };

/** A torn bit of food: a few flat scraps that hang together. */
function flakes(): THREE.BufferGeometry {
  const rand = rng(9), pos: number[] = []; for (let k = 0; k < 6; k++) { const g = new THREE.IcosahedronGeometry(1, 0), m = new THREE.Matrix4().compose(new THREE.Vector3((rand() - 0.5) * 1.5, (rand() - 0.5) * 0.9, (rand() - 0.5) * 1.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)), new THREE.Vector3(0.3 + rand() * 0.45, 0.1 + rand() * 0.14, 0.25 + rand() * 0.35)); g.applyMatrix4(m); const n = g.index ? g.toNonIndexed() : g; pos.push(...(n.attributes.position.array as unknown as number[])); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.computeVertexNormals(); return out;
}

/** The player, as the two hunters know it. */
/** A small animal under a skin, or on the run from one. */ interface Peek { kind: 'proscorpius' | 'diploaspis'; x: number; z: number; yaw: number; left: number; length: number }
export interface Quarry { x: number; y: number; z: number; length: number; open: boolean; /** Alive and in play, also when nothing may hunt it. */ here: boolean; /** Out of sight, whoever looks. */ hidden: boolean; /** How brisk it is: 1 on the move, 0 lying still, below 0 pressed flat. */ stir: number; /** The skin it lies under. */ under: Husk | null }
export interface Hunter { id: 'acutiramus' | 'dolichopterus'; how: How; raider: Raider; body: ScorpionBody; kind: Kind; local: Local; up: number; /** It rises and sinks as if on a spring. */ rise: Follow; /** Whether its mind is on the player, and for how long it leaves the player alone. */ keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Dweller | null; fellow: Fellow | null; meal: { fish: Dweller | null; fellow: Fellow | null; left: number } | null }
export type News = { hunter: Hunter; what: Event | 'left' | 'caught' | 'found' | 'comes' | 'takes' | 'goes' | 'circles' | 'charges' | 'regroup' | 'won'; id?: string };
export interface Crumb { x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; seed: number }
const OFF = 24, PATIENCE = 32;
/** What the giant is doing in the lagoon just now, as the life being played asks for it. */
export type Watch = 'away' | 'hunts' | 'vigil' | 'siege';

/** Everybody in the lagoon, whoever is being played: the crowd of grown Eurypterus and the skins they leave, the two hunters, and the small ones. */
export class LagoonCompany implements Company {
  readonly root = new THREE.Group(); readonly lagoon: Lagoon; readonly day = new Day(); readonly herd: Herd; readonly husks: Husk[]; readonly lodgers: Lodgers; readonly strand = new Strandings(); readonly vigil = new Vigil(); readonly siege = new Siege(); readonly small: Dwellers; readonly storm = new Storm(); readonly hunters: Hunter[] = []; readonly crumbs: Crumb[] = []; readonly news: News[] = [];
  /** Set by the life that is being played: the hour to be at by now, what the crowd is up to, what the giant does, and itself. */ want = 7; /** How many hours pass in a second, at most. */ rate = 0.55; /** How sharply the giant looks out for the player at night, 1 at first, less for whoever has already been caught at it. */ sharp = 1; mode: Mode = 'day'; watch: Watch = 'away'; quarry: Quarry | null = null; me: { x: number; z: number; length: number; shove?: boolean } = { x: 0, z: 120, length: 4 }; /** How far the crowd has shoved the player since the last frame. */ readonly push = { x: 0, z: 0 }; /** Whether the hollows hold somebody. */ stranded = false; /** Groups at the mud and young ones on the run, set by a life that hunts them. */ grazers: Grazer[] = []; young: Youngster[] = []; /** Whether the lens may leave the water. Then only those of the mudflat are about, whom the life being played brings along. */ open = false; others: () => Iterable<Local> = () => []; beached: { x: number; z: number; yaw: number; length: number; flop: number; gone: number }[] = []; scale = 1; /** Frozen in time, for the ending. */ still = false; /** How deep its water is, for a view that must stay below the surface. */ get level(): number { return this.day.level; }
  private ground: Terrain; private most: number; private kinds: Record<string, Kind> = {}; private bodies: ScorpionBody[] = []; private eased: Eased[] = []; private husk: ScorpionBody; private drawn: string[] = []; private runners: Record<string, Living[]> = {}; private fish: Living[]; private kids: Living[]; private crumbArt: THREE.InstancedMesh; readonly dust: Dust; private lens = uniform(2); private puffs: { x: number; y: number; z: number; r: number; left: number }[] = []; private clock = 0; private focus = new THREE.Vector3(); private mark: Fellow | 'me' | null = null; private flecks = rng(5); private look = 0;
  private floor = (x: number, z: number) => this.ground.height(x, z);
  constructor(terrain: Terrain, solids: Solids, lagoon: Lagoon, low: boolean) {
    this.ground = terrain; this.lagoon = lagoon; this.herd = new Herd(lagoon, low ? 20 : 27, low ? 9 : 13); this.herd.strand = this.strand; this.husks = drifts(lagoon, low ? 46 : 56); this.most = low ? 68 : 86; this.lodgers = new Lodgers(this.husks); this.storm.wait = 1e9;
    this.small = new Dwellers(terrain, solids, low ? 0.35 : 0.6, low ? 0.6 : 1, rng(420), LAGOONFOLK); this.root.add(this.small.root); const add = (name: string, id: BertieId, n: number, detail: number, empty = false) => { const k = this.kinds[name] = bertie(id, n, detail, empty); this.root.add(k.troupe.mesh); for (let i = 0; i < n; i++) k.troupe.hide(i); return k; };
    const crowd = add('crowd', 'eurypterus', this.herd.list.length, low ? 0.24 : 0.5); crowd.troupe.room = 0.36; this.bodies = this.herd.list.map(() => crowd.animal() as ScorpionBody); this.eased = this.bodies.map(() => new Eased());
    const skins = add('skins', 'eurypterus', this.most, low ? 0.16 : 0.32, true); skins.troupe.room = 0; this.husk = skins.animal() as ScorpionBody; this.husk.dead = true;
    for (const [id, how] of [['acutiramus', GIANT], ['dolichopterus', LURKER]] as const) { const kind = add(id, id, 1, low ? 0.6 : 1.3); kind.troupe.room = 0.12; this.hunters.push({ id, how, raider: new Raider(how), body: kind.animal() as ScorpionBody, kind, local: { id, x: 0, y: -999, z: 0, length: how.length }, up: 0, rise: new Follow(), keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, fellow: null, meal: null }); }
    for (const id of ['proscorpius', 'diploaspis'] as const) { const k = add(`run ${id}`, id, 6, low ? 0.5 : 1); k.troupe.room = 0.2; this.runners[id] = Array.from({ length: 6 }, () => k.animal()); }
    const stuck = add('stuck', 'ceratiocaris', 12, low ? 0.4 : 0.7); this.fish = Array.from({ length: 12 }, () => stuck.animal());
    const soft = add('young', 'eurypterus', 3, low ? 0.5 : 0.9); soft.troupe.room = 0.2; this.kids = Array.from({ length: 3 }, () => soft.animal());
    const lump = flakes(), food = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 }); food.colorNode = vec4(0.85, 0.3, 0.07, 1); food.emissiveNode = vec3(0.4, 0.105, 0.014); this.crumbArt = new THREE.InstancedMesh(lump, food, 110); this.crumbArt.frustumCulled = false; this.crumbArt.count = 0; this.dust = new Dust(low ? 260 : 520, { near: this.lens, soft: 0 }); this.root.add(this.crumbArt, this.dust.mesh);
  }
  get giant(): Hunter { return this.hunters[0]; }
  get lurker(): Hunter { return this.hunters[1]; }
  *all(): Generator<Local> { if (this.open) { yield* this.others(); return; } yield* this.small.locals(); for (const f of this.herd.list) if (!f.gone) yield { id: 'eurypterus', x: f.x, y: f.y, z: f.z, length: f.length }; for (const h of this.hunters) if (h.local.y > -900) yield h.local; for (const r of this.lodgers.loose) yield { id: r.kind, x: r.x, y: this.floor(r.x, r.z) + 0.4, z: r.z, length: r.length }; for (const g of this.grazers) if (g.gone <= 0) yield { id: 'ceratiocaris', x: g.x, y: this.floor(g.x, g.z) + 1, z: g.z, length: g.length }; for (const y of this.young) if (y.out && !y.gone) yield { id: 'eurypterus', x: y.x, y: this.floor(y.x, y.z) + 0.6, z: y.z, length: y.length }; if (this.stranded) for (const s of this.strand.list) if (s.gone <= 0) yield { id: 'ceratiocaris', x: s.x, y: this.floor(s.x, s.z) + 1, z: s.z, length: s.length }; }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    if (this.open) return;
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: t.id === 'naraoia' });
    // In the great gathering they shove each other by rules of their own.
    if (this.mode !== 'mass') for (const f of this.herd.list) if (!f.gone) { const L = f.length; yield { at: f, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: 0, front: L * 0.46, back: L * 0.38, wide: L * 0.1, tall: L * 0.04, floor: f.up < 1, rooted: f.mood === 'still' || f.soft > 0.1, turn: (by) => { f.nudged += (by / step - f.nudged) * 0.07; } }; }
    for (const h of this.hunters) if (h.local.y > -900 && this.mode !== 'mass') { const r = h.raider, L = h.how.length; yield { at: h.local, x: h.local.x, y: h.local.y, z: h.local.z, yaw: r.yaw, pitch: 0, front: L * 0.45, back: L * 0.42, wide: L * 0.1, tall: L * 0.045, rooted: true, touches: h.prey ? [h.prey] : h.fellow ? [h.fellow] : h.onMe || h.id === 'acutiramus' ? true : [] }; }
  }

  /** Puts everybody in place for a new start at this hour. */
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.focus.set(x, 0, z); this.small.gather(x, z, near, far, edge); this.crumbs.length = this.news.length = this.puffs.length = this.lodgers.loose.length = 0; this.storm.end(); this.storm.wait = 1e9; this.vigil.stop(); this.siege.stop(); this.mark = null; this.strand.fill(); this.herd.gather(this.herd.to.x, this.herd.to.z);
    for (const h of this.hunters) { this.drop(h); h.keen = true; h.off = 0; h.waits = 0; h.full = h.id === 'acutiramus' ? 6 : 9; } this.send(); this.bring(this.lurker, 170); this.drawn.length = 0;
  }
  /** The giant goes back to the far side of the deep. */
  send(): void { const g = this.giant; this.drop(g); g.raider.place(60, -760, 0); Object.assign(g.raider.goal, { x: 60, z: -760 }); }
  /** Puts a hunter down out of sight. */
  private bring(h: Hunter, r: number): void { for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, x = this.focus.x + Math.cos(a) * r, z = this.focus.z + Math.sin(a) * r; if (Math.hypot(x, z) > LAGOON * 0.85 || inland(x, z) > -150) continue; h.raider.place(x, z, a); Object.assign(h.raider.goal, { x: this.focus.x, z: this.focus.z }); return; } h.raider.place(this.focus.x, this.focus.z - r, 0); }
  private drop(h: Hunter): void { if (h.meal?.fish) { h.meal.fish.held = false; h.meal.fish.fear = 2; } if (h.meal?.fellow) h.meal.fellow.gone = true; h.meal = null; h.prey = null; h.fellow = null; h.onMe = false; }
  /** The player has got away, or has been bitten: it goes after somebody else for a while. */
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.raider.calm(); }
  private frame = 0;
  puff(x: number, y: number, z: number, r: number): void { this.puffs.push({ x, y, z, r, left: 1 }); if (this.puffs.length > 14) this.puffs.shift(); }
  /** Leaves an empty skin, in place of the one that lies farthest off if there are too many. */
  shed(x: number, z: number, yaw: number, length: number): Husk { const h = husk(x, z, yaw, length); h.wait = 40; if (this.husks.length < this.most) { this.husks.push(h); return h; } let i = 0, d = -1; this.husks.forEach((o, k) => { const l = Math.hypot(o.x - this.focus.x, o.z - this.focus.z); if (l > d && o !== this.quarry?.under) { d = l; i = k; } }); return Object.assign(this.husks[i], h); }
  /** Bits that a raking animal throws up. */
  private rake(f: Fellow): void { const a = f.yaw + (Math.random() - 0.5) * 1.6, x = f.x + Math.sin(f.yaw) * f.length * 0.42, z = f.z + Math.cos(f.yaw) * f.length * 0.42, n = Math.hypot(f.x - this.focus.x, f.z - this.focus.z) < 60 * Math.max(1, this.scale) ? 2 : 1; for (let i = 0; i < n; i++) { if (this.crumbs.length > 105) this.crumbs.shift(); this.crumbs.push({ x: x + (Math.random() - 0.5) * 3, y: this.floor(x, z) + 0.8, z: z + (Math.random() - 0.5) * 3, vx: Math.sin(a) * (3 + Math.random() * 5), vy: 6 + Math.random() * 6, vz: Math.cos(a) * (3 + Math.random() * 5), left: 7.5, seed: Math.random() * 9 }); } this.puff(x, this.floor(x, z) + 1, z, f.length * 0.2); }

  private prey(h: Hunter): Prey | null { const q = this.quarry; if (!q) return null; return { x: q.x, z: q.z, length: q.length, plain: !q.hidden && !screened(this.lagoon, h.raider, q, q.length * 0.3), stir: q.stir, me: true }; }
  private hunt(dt: number, h: Hunter): void {
    const r = h.raider, q = this.quarry, big = h.id === 'acutiramus', L = h.how.length, watch = big ? this.watch : 'hunts'; h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true; const d = q ? Math.hypot(q.x - r.x, q.z - r.z) : 1e9;
    let target: Prey | null = null, event: Event | null = null; const me = this.prey(h), fair = !!q && q.open && (big ? q.length > 8 && !(this.day.salt > 0.4 && basin(q.x, q.z) < 0.1) : q.length < 12 && this.watch !== 'vigil');
    if (watch === 'away') { if (r.mood !== 'roam') r.calm(); h.onMe = false; h.fellow = h.prey = null; Object.assign(r.goal, { x: 60, z: -780 }); r.update(dt, null); }
    else if (watch === 'siege') event = this.besiege(dt, h, me);
    else if (watch === 'vigil') {
      // At night it goes from skin to skin. It drops that as soon as it makes out the player.
      const busy = r.mood === 'lift', near = !!me && fair && this.vigil.on && !busy && me.plain && d < (q!.stir > 0.3 ? 185 : q!.stir < 0 ? 62 : 95) * this.sharp * mode.sight; if (near && !h.onMe && h.keen) { h.onMe = true; r.hunt(); this.news.push({ hunter: h, what: 'seen' }); }
      if (h.onMe && !fair) this.leave(h, 5); if (!h.onMe) { const e = this.vigil.update(dt, r, this.husks, q ?? this.me, q?.under ?? null, this.herd); if (e === 'comes') { this.arrive(h); this.news.push({ hunter: h, what: 'comes' }); } if (e === 'takes') { const f = this.vigil.victim!; h.meal = { fish: null, fellow: f, left: 12 }; this.news.push({ hunter: h, what: 'takes' }); Object.assign(r.goal, { x: 40, z: -700 }); r.calm(); } if (e === 'gone') { this.news.push({ hunter: h, what: 'goes' }); r.calm(); } if (this.vigil.phase === 'away' || this.vigil.phase === 'wait' || this.vigil.phase === 'none') Object.assign(r.goal, { x: 40, z: -700 }); }
      event = r.update(dt, h.onMe ? me : null); if (this.vigil.on) this.herd.hush = 0.6;
      if (event === 'lifted') { const s = this.vigil.next; if (s) { this.puff(s.x, this.floor(s.x, s.z) + 2, s.z, 7); this.lodgers.nudge(s, r, 5); s.tip = 1; if (q && q.under === s && fair) { this.news.push({ hunter: h, what: 'found' }); event = null; } else this.news.push({ hunter: h, what: 'lifted' }); } }
      if (h.onMe && event) { this.news.push({ hunter: h, what: event }); if (event === 'bite' || event === 'lost' || event === 'quit') this.leave(h, 5); }
    } else {
      const mine = fair && h.keen && h.full <= 0 && !h.meal; if (h.meal) { /* busy with it */ }
      else if (!h.onMe && !h.prey && !h.fellow && h.full <= 0) {
        // The player comes first. Somebody else will do once the player has hidden or got away, or if it has waited long enough.
        h.waits += dt; if (mine && r.sees(me!) && Math.abs(wrapAngle(Math.atan2(q!.x - r.x, q!.z - r.z) - r.yaw)) < 1.9) { h.onMe = true; h.waits = 0; } else if ((!mine || h.waits > PATIENCE) && (this.look -= dt) < 0) { this.look = 0.3; if (big) { let best = h.how.sight * 0.95; for (const f of this.herd.list) { if (f.gone || f.mood === 'flee') continue; const k = Math.hypot(f.x - r.x, f.z - r.z); if (k < best) { best = k; h.fellow = f; } } } else h.prey = this.small.quarry(['ceratiocaris', 'diploaspis', 'naraoia'], { x: r.x, y: h.local.y, z: r.z }, 110); }
      }
      if (h.onMe && !fair) { h.onMe = false; r.calm(); } if (h.prey && (h.prey.gone > 0 || h.prey.held)) h.prey = null; if (h.fellow?.gone) h.fellow = null; target = h.onMe ? me : h.prey ? { x: h.prey.x, z: h.prey.z, length: h.prey.length, plain: true, stir: 1 } : h.fellow ? { x: h.fellow.x, z: h.fellow.z, length: h.fellow.length, plain: true, stir: 1 } : null;
      if (r.mood === 'roam' && (this.clock % 4.5) < dt) { /* now and then it makes for somewhere else, rather ahead of it than behind */ const wide = big ? 190 : 85, c = big ? (this.mode === 'salt' ? this.herd.at : { x: 0, z: -330 }) : this.focus, near = mine && h.waits > 5 ? { x: q!.x, z: q!.z } : c; let least = 9; for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283, x = near.x + Math.cos(a) * wide * (mine ? 0.6 : 1), z = near.z + Math.sin(a) * wide * (mine ? 0.6 : 1), off = Math.abs(wrapAngle(Math.atan2(x - r.x, z - r.z) - r.yaw)); if (off < least) { least = off; Object.assign(r.goal, { x, z }); } } } const was = r.mood; event = r.update(dt, target);
      if (big && was !== 'lunge' && r.mood === 'lunge' && h.fellow) this.herd.scatter(r, 190, 2.2);
      if (h.onMe && event) { this.news.push({ hunter: h, what: event }); if (event === 'bite' || event === 'lost' || event === 'quit') { this.leave(h, big ? 13 : OFF); if (event !== 'bite') this.news.push({ hunter: h, what: 'left' }); } }
      else if (event === 'bite') this.seize(h); else if (event === 'quit' || event === 'lost' || (event === 'miss' && Math.random() < 0.5)) { h.prey = null; h.fellow = null; h.full = 4 + Math.random() * 4; r.calm(); }
    }
    // The small one keeps within reach of the player, or nobody would ever meet it; the giant has its own errands.
    if (!big && Math.hypot(r.x - this.focus.x, r.z - this.focus.z) > 330 + 60 * this.scale) { this.drop(h); this.bring(h, 260 + 40 * this.scale); }
    this.show(dt, h, L);
  }
  /** Comes up from the deep, out of sight, towards the player. */
  private arrive(h: Hunter): void { const q = this.me, a = Math.atan2(q.x - 0, q.z + 380) + (Math.random() - 0.5) * 0.9; h.raider.place(q.x - Math.sin(a) * 330, q.z - Math.cos(a) * 330, a); h.keen = true; h.off = 0; h.full = 0; }
  private besiege(dt: number, h: Hunter, me: Prey | null): Event | null {
    const r = h.raider, H = this.herd, S = this.siege, q = this.quarry, lone = () => { if (!q || !q.open) return false; const c = H.middle, dq = Math.hypot(q.x - c.x, q.z - c.z), off = Math.abs(wrapAngle(Math.atan2(q.x - c.x, q.z - c.z) - Math.atan2(r.x - c.x, r.z - c.z))); return dq > 88 || (H.depth(q) < S.need && off < 1.75); };
    const e = S.update(dt, r, H, !!q?.here); if (e) this.news.push({ hunter: h, what: e }); if (e === 'charges') this.mark = null;
    if (e === 'regroup' || e === 'won') { h.meal = null; const p = Herd.PLACES[(Herd.PLACES.findIndex((o) => Math.hypot(o.x - H.to.x, o.z - H.to.z) < 70) + 1) % 3], k = 150 / Math.max(150, Math.hypot(p.x - H.at.x, p.z - H.at.z)); if (e === 'regroup') Object.assign(H.to, { x: lerp(H.at.x, p.x, k), z: lerp(H.at.z, p.z, k) }); }
    if (S.phase === 'charge' && (r.mood === 'rear' || !this.mark)) this.mark = lone() ? 'me' : H.loner(r); const m = this.mark, target: Prey | null = S.phase !== 'charge' ? null : m === 'me' ? { ...me!, plain: true, stir: 1 } : m && !m.gone ? { x: m.x, z: m.z, length: m.length, plain: true, stir: 1 } : null, was = r.mood; const event = r.update(dt, target);
    if (was === 'rear' && r.mood === 'lunge') { const c = H.middle, a = Math.atan2(c.x - r.x, c.z - r.z); H.scatter({ x: r.x + Math.sin(a) * 60, z: r.z + Math.cos(a) * 60 }, 118, 0.9); H.at.x += Math.sin(a) * 45; H.at.z += Math.cos(a) * 45; }
    const hit = event === 'bite' ? m : r.mood === 'lunge' && q?.open && Math.hypot(r.claws.x - q.x, r.claws.z - q.z) < h.how.reach * 0.75 ? 'me' : null; if (!hit) return event; this.mark = null; r.mood = 'spent'; r.t = 0;
    if (hit === 'me') this.news.push({ hunter: h, what: 'bite' }); else { h.meal = { fish: null, fellow: hit, left: 9 }; this.news.push({ hunter: h, what: 'caught', id: 'eurypterus' }); } return null;
  }
  /** Those that look out from under the skins near the player, so that it can be seen where somebody lives. They duck when it comes close. */
  private peeking(id: Peek['kind'], me: { x: number; z: number }, most: number): Peek[] {
    return this.husks.map((h, i) => ({ h, i, d: Math.hypot(h.x - me.x, h.z - me.z) })).filter((o) => o.h.lodger && o.d < 170 && this.lodgers.kind(o.h) === id).sort((a, b) => a.d - b.d).slice(0, most).sort((a, b) => a.i - b.i).map(({ h, i, d }) => {
      /* on the side that the player can see */ const across = (me.x - h.x) * Math.cos(h.yaw) - (me.z - h.z) * Math.sin(h.yaw), side = across > 0 ? 1 : -1, out = clamp(0.6 + 1.1 * Math.sin(this.clock * 0.8 + i * 1.9)) * clamp((d - 11) / 9) * clamp(Math.abs(across) / 5), way = h.yaw + side * 1.35, r = h.length * (0.05 + 0.11 * out), f = h.length * 0.16; return { kind: id, x: h.x + Math.sin(h.yaw) * f + Math.sin(way) * r, z: h.z + Math.cos(h.yaw) * f + Math.cos(way) * r, yaw: way + 0.25 * Math.sin(this.clock * 1.1 + i), left: 1, length: id === 'diploaspis' ? 2.6 : 3.4 };
    });
  }
  private seize(h: Hunter): void { const t = h.prey, f = h.fellow; h.meal = { fish: t, fellow: f, left: h.id === 'acutiramus' ? 9 : 3.5 }; if (t) t.held = true; this.news.push({ hunter: h, what: 'caught', id: t ? t.id : 'eurypterus' }); h.prey = h.fellow = null; h.raider.calm(); Object.assign(h.raider.goal, { x: h.raider.x + (Math.random() - 0.5) * 300, z: h.raider.z - 220 }); }
  private show(dt: number, h: Hunter, L: number): void {
    const r = h.raider, b = h.body, hot = r.mood === 'lunge' || r.mood === 'rear' || r.mood === 'lift', floor = Math.max(this.floor(r.x, r.z), this.floor(r.claws.x, r.claws.z) - L * 0.02), q = this.quarry, high = h.id === 'acutiramus' ? (hot || r.mood === 'spent' ? 2 : 13) : hot ? 0.6 : 3.5; h.up = h.rise.to(h.onMe && hot && q ? clamp(q.y - floor - b.ride * L, 0.5, 40) : high, hot ? 9 : 2.6, dt);
    const y = Math.min(floor + b.ride * L + h.up, this.level - L * 0.06); if (Math.hypot(b.x - r.x, b.z - r.z) > L * 2) b.place(r.x, y, r.z, r.yaw); Object.assign(b, { x: r.x, y, z: r.z, yaw: r.yaw, length: L, swim: r.mood === 'lift' ? 0.6 : 1, reach: r.reach, grip: h.meal || r.mood === 'spent' ? 0.9 : 0.12 }); b.roll = damp(b.roll, clamp(-r.turn * 0.24, -0.4, 0.4), 3, dt); b.pitch = damp(b.pitch, r.mood === 'rear' ? 0.16 : r.mood === 'lift' ? -0.12 : 0, 4, dt);
    const seen = Math.hypot(r.x - this.focus.x, r.z - this.focus.z) < 560 + 120 * this.scale; if (seen) { b.update(dt, this.floor); h.kind.troupe.show(0, b.pose); } else h.kind.troupe.hide(0); Object.assign(h.local, seen ? { x: r.x, y, z: r.z } : { x: r.x, y: -999, z: r.z });
    const M = h.meal; if (!M) return; M.left -= dt; const c = r.claws, at = { x: c.x, y: y - L * 0.02, z: c.z }; if (M.fish) this.small.hold(M.fish, at, clamp(M.left / 2, 0.15, 1), r.yaw + 1.4 + 0.2 * Math.sin(this.clock * 9)); if (M.fellow) { const f = M.fellow; f.x = c.x; f.z = c.z; f.up = Math.max(0, at.y - this.floor(c.x, c.z)); f.yaw = r.yaw + 1.5; f.mood = 'still'; f.gx = f.x; f.gz = f.z; }
    if (M.left <= 0) { if (M.fish) this.small.take(M.fish); if (M.fellow) { M.fellow.gone = true; M.fellow.shed = 0; } h.meal = null; h.full = h.id === 'acutiramus' ? 14 + Math.random() * 8 : 9 + Math.random() * 8; h.keen = true; h.waits = 0; }
  }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    step = Math.max(dt, 1e-3); this.clock += dt; this.frame++; sea = this.clock; this.focus.copy(me); this.lens.value = 1.4 * this.scale; this.storm.update(dt, false); if (!this.still) this.day.update(dt, this.want, this.rate); crust.value = damp(crust.value as number, Math.max(this.day.salt, 0.2 * smooth(12, 15, this.day.hour)), 1.2, dt);
    const D = this.day; if (!this.still) { Object.assign(this.push, this.herd.update(dt, this.mode, this.me)); for (const n of this.herd.news.splice(0)) { if (n.what === 'crumbs') this.rake(n.who); if (n.what === 'shed') this.shed(n.who.x, n.who.z, n.who.yaw, n.who.length); } }
    this.lodgers.update(dt, me); if (this.stranded) this.strand.update(dt, me); this.small.root.visible = !this.open; if (this.open) for (const h of this.hunters) { h.kind.troupe.hide(0); h.local.y = -999; } else if (!this.still) for (const h of this.hunters) this.hunt(dt, h);
    const big = this.hunters.map((h): Danger => ({ x: h.raider.x, y: h.local.y, z: h.raider.z, speed: h.raider.speed, reach: h.how.length * (h.raider.after ? 0.4 : 0.6) })); if (!this.open) this.small.update(dt, me, [...dangers, ...big], near, far, edge);
    // When the shelf gets too salty the small ones leave it.
    if (D.salt > 0.35) for (const t of this.small.list) if (t.gone <= 0 && !t.held && basin(t.x, t.z) < 0.3) { t.goal = Math.atan2(-t.x * 0.4, -330 - t.z); t.timer = Math.max(t.timer, 0.5); t.speed = Math.max(t.speed, (t.id === 'naraoia' ? 5 : 14) * smooth(0.35, 0.7, D.salt)); }
    this.draw(dt); this.drift(dt);
  }
  private draw(dt: number): void {
    const me = this.focus, K = this.kinds, wide = 330 + 90 * this.scale; this.herd.list.forEach((f, i) => {
      const b = this.bodies[i], T = K.crowd.troupe, d = Math.hypot(f.x - me.x, f.z - me.z); if (f.gone || d > wide) { T.hide(i); this.eased[i].forget(); f.y = -999; return; } const y = this.floor(f.x, f.z) + b.ride * f.length + f.up; f.y = y; // All of them move on in every picture: one that is left out even now and then is seen to stutter.
      b.length = f.length; b.swim = f.swim; b.feed = f.feed; carry(this.eased[i], b, f, f.yaw, 0, clamp(-f.turn * 0.16, -0.3, 0.3) * clamp(f.up / 6), this.clock); b.update(dt, this.floor); T.show(i, b.pose, Math.max(f.soft, f.shed > 0 ? 0.55 * smooth(2.8, 0.6, f.shed) : 0)); /* whoever is about to shed turns pale */
    });
    // Skins do not move by themselves, so each is only laid out again after somebody has touched it.
    for (let i = 0; i < this.most; i++) { const h = this.husks[i], T = K.skins.troupe; if (!h || Math.hypot(h.x - me.x, h.z - me.z) > wide) { if (this.drawn[i] !== '') { T.hide(i); this.drawn[i] = ''; } continue; } const u = this.quarry?.under === h ? 1 : 0; h.lift = damp(h.lift, u, 7, dt); const shake = h.lodger && Math.hypot(h.x - me.x, h.z - me.z) < 170 ? Math.max(0, Math.sin(this.clock * 1.7 + i * 2) - 0.3) * 0.17 * Math.sin(this.clock * 31 + i) : 0; if (shake && !this.still && (this.frame + i * 5) % 70 === 0) this.puff(h.x + Math.sin(h.yaw) * h.length * 0.16, this.floor(h.x, h.z) + 0.5, h.z + Math.cos(h.yaw) * h.length * 0.16, h.length * 0.15); const key = `${h.x.toFixed(1)} ${h.z.toFixed(1)} ${h.length} ${h.tip.toFixed(2)} ${h.lift.toFixed(2)} ${shake.toFixed(3)}`; if (key === this.drawn[i]) continue; this.drawn[i] = key;
      const b = this.husk, L = h.length, up = this.quarry ? this.quarry.length * 0.07 : 0; b.length = L; b.place(h.x, this.floor(h.x, h.z) + L * 0.036 + h.lift * up + h.tip * L * 0.05, h.z, h.yaw); b.roll = h.tip * 0.42 * Math.sin(h.yaw * 3 + 1) + shake; b.pitch = h.lift * 0.08 + h.tip * 0.12 + ((i * 7) % 5 - 2) * 0.012; b.update(1 / 60); T.show(i, b.pose); }
    for (const id of ['proscorpius', 'diploaspis'] as const) { const T = K[`run ${id}`].troupe, own: Peek[] = this.lodgers.loose.filter((r) => r.kind === id); if (own.length < 6) own.push(...this.peeking(id, me, 6 - own.length)); this.runners[id].forEach((b, i) => { const r = own[i]; if (!r) { T.hide(i); return; } const y = this.floor(r.x, r.z) + b.ride * r.length + (id === 'diploaspis' ? 0.5 : 0); if (Math.hypot(b.x - r.x, b.z - r.z) > r.length * 3) b.place(r.x, y, r.z, r.yaw); Object.assign(b, { x: r.x, y, z: r.z, yaw: r.yaw, length: r.length * clamp(r.left * 3, 0.1, 1), swim: id === 'diploaspis' ? 1 : 0 }); b.update(dt, this.floor); T.show(i, b.pose); }); }
    this.kids.forEach((b, i) => { const y = this.young[i], T = K.young.troupe; if (!y || (!y.held && (y.gone || !y.out))) { T.hide(i); return; } const h = this.floor(y.x, y.z) + b.ride * y.length + (y.held ? y.up ?? 0 : 0); if (Math.hypot(b.x - y.x, b.z - y.z) > y.length * 2) b.place(y.x, h, y.z, y.yaw); Object.assign(b, { x: y.x, y: h, z: y.z, yaw: y.yaw, length: y.length, youth: 0.8, swim: 0, roll: y.held ? 0.7 : 0 }); b.update(dt, y.held ? undefined : this.floor); T.show(i, b.pose, y.soft ?? 0.9); });
    if (this.grazers.length) this.fish.forEach((b, i) => { const g = this.grazers[i], T = K.stuck.troupe; if (!g || g.gone > 0 || Math.hypot(g.x - me.x, g.z - me.z) > wide) { T.hide(i); return; } if (g.held) { Object.assign(b, { x: g.x, y: this.floor(g.x, g.z) + (g.up ?? 2), z: g.z, yaw: g.yaw, pitch: 0.1, roll: 0.9, swim: 1 }); b.update(dt); T.show(i, b.pose); return; } const L = g.length, y = this.floor(g.x, g.z) + L * (0.24 + 0.2 * (1 - g.nod)) + clamp(g.speed / 60) * 5; if (Math.hypot(b.x - g.x, b.z - g.z) > L * 2) b.place(g.x, y, g.z, g.yaw); Object.assign(b, { x: g.x, y, z: g.z, yaw: g.yaw, pitch: -0.62 * g.nod, roll: clamp(-g.turn * 0.12, -0.4, 0.4), length: L, swim: 0.35 + clamp(g.speed / 40) }); b.update(dt, this.floor); T.show(i, b.pose); });
    else this.fish.forEach((b, i) => { const s = (this.beached.length ? this.beached : this.stranded ? this.strand.list : [])[i], T = K.stuck.troupe; if (!s || s.gone > 0 || Math.hypot(s.x - me.x, s.z - me.z) > wide) { T.hide(i); return; } const y = this.floor(s.x, s.z) + s.length * 0.09 + s.flop * 1.4; if (Math.hypot(b.x - s.x, b.z - s.z) > s.length * 2) b.place(s.x, y, s.z, s.yaw); Object.assign(b, { x: s.x, y, z: s.z, yaw: s.yaw, length: s.length, swim: 0.25 + s.flop * 0.75, roll: 0.75 * (1 - s.flop) * Math.sin(i * 3 + this.clock * 0.5) }); b.update(dt, this.floor); T.show(i, b.pose); });
  }
  private drift(dt: number): void {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), size = 0.2 + 0.16 * Math.min(1.4, this.scale); for (const c of this.crumbs) { c.left -= dt; const f = this.floor(c.x, c.z) + 0.25, k = Math.exp(-1.5 * dt); c.vx *= k; c.vz *= k; c.vy = damp(c.vy, -2.1, 1.6, dt); c.x += c.vx * dt; c.y = Math.max(f, c.y + c.vy * dt); c.z += c.vz * dt; } for (let i = this.crumbs.length - 1; i >= 0; i--) if (this.crumbs[i].left <= 0) this.crumbs.splice(i, 1);
    this.crumbs.forEach((c, i) => this.crumbArt.setMatrixAt(i, M.compose(new THREE.Vector3(c.x, c.y, c.z), q.setFromEuler(e.set(c.seed + this.clock, c.seed * 3, 0)), new THREE.Vector3(1.3, 0.75, 1).multiplyScalar(size * (0.75 + 0.5 * ((c.seed * 7) % 1)) * clamp(c.left))))); this.crumbArt.count = this.crumbs.length; this.crumbArt.visible = this.crumbs.length > 0; this.crumbArt.instanceMatrix.needsUpdate = true;
    for (const p of this.puffs) { p.left -= dt / 2.2; for (let i = 0; i < 12; i++) { const a = i * 2.4, u = Math.sqrt((i + 0.5) / 12), g = 1.5 - 0.8 * p.left; this.dust.add(p.x + Math.cos(a) * u * p.r * g, p.y + ((i * 7) % 12) / 12 * p.r * 0.5 * g, p.z + Math.sin(a) * u * p.r * g, p.r * 0.85 * g, [0.62, 0.58, 0.44], (this.open ? 0.13 : 0.3) * clamp(p.left)); } } while (this.puffs[0]?.left <= 0) this.puffs.shift();
    // Salt falls out of the water in glittering flakes where it is shallow.
    const S = this.day.salt * (1 - basin(this.focus.x, this.focus.z)); if (S > 0.03) { this.flecks = rng(5); const R = 26 * Math.max(0.6, this.scale), wrap = (v: number, c: number) => ((((v - c) % (2 * R)) + 3 * R) % (2 * R)) - R + c; for (let i = 0; i < 90; i++) { const a = this.flecks(), b = this.flecks(), c = this.flecks(), k = this.flecks(), x = wrap(a * 2 * R + this.clock * 0.6, this.focus.x), z = wrap(b * 2 * R, this.focus.z), h = R * 0.8, y = h - ((c * h + this.clock * (2 + 2 * k)) % h); this.dust.add(x, this.floor(x, z) + y, z, (0.1 + 0.16 * k) * Math.max(0.6, this.scale), [1, 1, 0.96], S * (0.35 + 0.65 * Math.abs(Math.sin(this.clock * (2 + 3 * k) + i)))); } }
    this.dust.send();
  }
}

export function buildBertie(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: LagoonCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; warm: number; fall: number; overcast: number; moon: number } } {
  const group = new THREE.Group(), low = density < 1, lagoon = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(11);
  // Mounds never move, so they are laid out once.
  const heaps = bertie('mound', lagoon.mounds.length, low ? 0.26 : 0.5), one = heaps.animal(); heaps.troupe.room = 0; group.add(heaps.troupe.mesh);
  lagoon.mounds.forEach((m, i) => { const y = bed(m.x, m.z) - 0.6, size = m.r / 0.47; one.length = size; one.place(m.x, y, m.z, m.yaw); one.update(1 / 60); const w = one.pose.world, tall = clamp(m.h / (size * 0.25), 0.8, 1.7); for (let b = 0; b < one.pose.shape.bones; b++) { const o = b * 12; for (let k = 4; k < 7; k++) w[o + k] *= tall; } heaps.troupe.show(i, one.pose); const R = (m.r * m.r + m.h * m.h) / (2 * m.h); solids.add(m.x, m.z, [m.x, y + m.h - R, m.z, R]); obstacles.push({ x: m.x, z: m.z, r: m.r * 0.8, wide: m.r, h: m.h, top: y + m.h, slim: false }); });
  // The first small plants stand where the mud stays wet, right at the edge of the water.
  const shore = low ? 40 : 90, plants = shore + (low ? 26 : 44), green = bertie('cooksonia', plants, low ? 0.25 : 0.5), stems = Array.from({ length: plants }, () => green.animal()); green.troupe.room = 0; group.add(green.troupe.mesh);
  stems.forEach((s, i) => { let x = 0, z = 0; if (i >= shore) { const a = i * 2.4 + rand() * 0.5, d = LAST.r * (0.86 + 0.42 * rand()); x = LAST.x + Math.sin(a) * d; z = LAST.z + Math.cos(a) * d; } else for (let k = 0; k < 400; k++) { const c = Math.floor(i / 5), wide = 190; x = ((c * 0.381966) % 1) * 1100 - 550 + (rand() - 0.5) * wide * 0.25; for (z = 480; z < LAGOON && bed(x, z) < TOP - 5; z += 2); z += (rand() - 0.35) * 14; if (Math.hypot(x, z) < LAGOON + 40) break; } s.length = 9 + rand() * 9; s.place(x, bed(x, z) - 0.2, z, rand() * 6.283); s.update(1 / 60); green.troupe.show(i, s.pose); });
  // Brushes of green seaweed, holding on round the foot of the mounds and in beds on the open shelf, but not in the hollows, which turn to brine.
  const garden = new Garden(terrain), hold = lagoon.mounds.filter((m) => basin(m.x, m.z) < 0.5), weeds = beds(4201, { clumps: low ? 330 : 520, each: [2, 8], apart: 8, size: [4, 11], mostly: 1.4, tilt: 0.3, at: (r, i) => { const a = r() * 6.283; if (i % 5 < 3) { const m = hold[Math.floor(r() * hold.length)], d = m.r + 3 + r() * 4; return [m.x + Math.sin(a) * d, m.z + Math.cos(a) * d]; } const d = Math.sqrt(r()) * LAGOON * 0.95, x = Math.sin(a) * d, z = Math.cos(a) * d; return inland(x, z) > -190 || basin(x, z) > 0.3 ? null : [x, z]; }, ok: (x, z) => lagoon.mounds.every((m) => Math.hypot(m.x - x, m.z - z) > m.r * 0.98) && POOLS.every((p) => Math.hypot(p.x - x, p.z - z) > p.r * 1.15) });
  garden.add([1, 2, 3].map((s) => shaped(brushweed(new Kit(low ? 0.5 : 1), s))), rooted([0.42, 0.4, 0.3], 1, 12), low ? 108 : 220, weeds, { id: 'medusaegraptus', shadow: !low }); group.add(garden.group);
  const litter = new Litter((x, z) => terrain.height(x, z), lagoon.mounds, low); group.add(litter.root); const lid = surface(size), top_ = sheet(size); group.add(lid, top_); const company = new LagoonCompany(terrain, solids, lagoon, low), S = company.storm; let sunk = 0;
  return { group, obstacles, solids, company, garden,
    update(eye, me) { company.scale = me.scale; litter.update(me.position, me.scale); garden.update(eye, me, clamp(170 + 80 * me.scale, 190, 420)); const top = company.level; lid.position.set(me.position.x, top, me.position.z); top_.position.copy(lid.position); tide.value = top; clear.value = Math.max(1, eye.distanceTo(me.position)); if (company.open) { const up = eye.y > top; if (Math.abs(eye.y - top) < 0.12) eye.y = top + (up ? 0.12 : -0.12); air.value = up ? 1 : 0; } else air.value = 0; lid.visible = air.value < 0.5; top_.visible = !lid.visible; if (!company.open) { const floor = bed(eye.x, eye.z); eye.y = Math.min(eye.y, Math.max(top - 4 - me.scale * 2, floor + (top - floor) * 0.72)); } if (Math.hypot(me.position.x, me.position.z) > 260 && me.position.z > 200) stems.forEach((s, i) => { if (Math.hypot(s.x - eye.x, s.z - eye.z) < 420) { s.update(1 / 60); green.troupe.show(i, s.pose); } }); sunk = basin(me.position.x, me.position.z); },
    weather() { const D = company.day, m = clamp(S.murk * 1.5), night = D.night; return { murk: m * 0.88, dark: clamp(S.dark * 0.55 + night * 0.56 + sunk * 0.2 * (1 - night) + D.glow * 0.14), roar: S.roar * 0.55, x: S.x * S.push * 7, z: S.z * S.push * 7, warm: D.glow * 0.72 * (1 - night), fall: m * 1.5, overcast: Math.max(night * 0.9, D.glow * (company.open ? 0.1 : 0.45), sunk * 0.35), moon: night }; } };
}
