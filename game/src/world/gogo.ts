import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { bed as sparing } from '../core/thrift.ts';
import { gogoFlock } from '../creature/gogo.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { cover, nearest, Prowler, type Bay, type Event, type Target } from '../game/bay.ts';
import type { Company } from '../game/chapter.ts';
import { mode } from '../game/mode.ts';
import type { Diet } from '../game/needs.ts';
import { bed, Clouds, Crack, EAST, KIMBER, layOut, ledge, Lurker, MCNAMARA, jets, Shells, SHELLS, START, Tide, WALL, type Builder, type Told, type Wall } from '../game/tide.ts';
import type { Body, Place } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { opening, REEF, reefSkin } from './gogo-reef.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { Offing } from './offing.ts';
import { layer, type Climate } from './water.ts';

/** Clear, blue-green water late in the day, and under it a violet layer with a sour green edge. Purple bacteria that live on light and sulphur left their mark in the mud of this basin; the colour and the sharp edge are drawn from lakes of today. */
export const DUSK: Climate = {
  below: [0.012, 0.05, 0.075], level: [0.045, 0.19, 0.235], above: [0.34, 0.6, 0.56], haze: 0.0044, absorb: [1.65, 0.85, 0.8], glow: 0.62, sun: 0xffdfae, sunlight: 3.7, sky: 0x8cc4cf, bounce: 0x4d4552, skylight: 0.85, fill: 0.62,
  mirror: [[0.03, 0.035, 0.05], [0.07, 0.2, 0.25], [0.95, 1.15, 0.95]], exposure: 1.18, ripple: 0.42, shafts: 0.12, snow: [0.6, 0.68, 0.6], lamp: 0.5, layer: { deep: [0.045, 0.01, 0.068], edge: [0.32, 0.44, 0.1], thick: 0.028 },
};
/** Pale lime with crusts of rose, ochre and olive where it is steep, and lime mud with dark specks on the ledges. */
function rock(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), w = positionWorld as any, up = (normalWorldGeometry as any).y, q = w.xz.sub(w.y.mul((vec3 as any)(0.3, 0.85, 0).xy)) as any, a = texture(grain, q.div(9.1)) as any, b = texture(grain, q.yx.div(39).add(0.37)) as any, big = texture(mask, q.div(410)) as any, mid = texture(mask, q.yx.div(61).add(0.31)) as any, small = texture(mask, q.div(17).add(0.6)) as any;
  const dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), steep = smoothstep(0.93, 0.72, up.add(a.a.sub(0.5).mul(0.12))) as any, tone = a.a.mul(0.45).add(b.a.mul(0.35)).add(big.g.mul(0.28)) as any, silt = mix(vec3(0.2, 0.185, 0.14), vec3(0.6, 0.56, 0.44), smoothstep(0.28, 0.92, tone)) as any;
  const layers = w.y.mul(1.15).add(b.a.mul(5)).sin().mul(0.5).add(0.5) as any, lime = mix(vec3(0.17, 0.15, 0.125), vec3(0.62, 0.56, 0.45), a.a.mul(0.55).add(b.a.mul(0.3)).add(layers.mul(0.16))) as any, /* grainy edges, so the crusts read as growth on rock, not as paint */ grit = a.a.sub(0.5).mul(0.5).add(b.a.sub(0.5).mul(0.45)) as any, pick = mid.g.add(big.r.mul(0.35)).add(grit.mul(0.8)) as any, crust = mix(mix(vec3(0.44, 0.17, 0.17), vec3(0.47, 0.34, 0.15), smoothstep(0.52, 0.66, pick)), vec3(0.17, 0.27, 0.16), smoothstep(0.72, 0.86, pick)) as any, grown = smoothstep(0.42, 0.6, small.g.mul(0.6).add(mid.r.mul(0.55)).add(grit)) as any;
  const wall = mix(lime, crust.mul(a.a.mul(0.9).add(0.45)), grown.mul(0.66)) as any, flat = mix(silt, crust.mul(a.a.mul(0.8).add(0.4)), grown.mul(smoothstep(0.985, 0.9, up)).mul(0.6)) as any;
  m.colorNode = vec4(mix(mix(flat, wall, steep), vec3(0.12, 0.11, 0.09), dug.mul(0.8)), 1); m.roughnessNode = mix(float(0.94), float(0.78), steep.mul(grown)); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(1.15).add(b.xy.sub(0.5).yx.mul(0.95)) as any; m.normalNode = (cameraViewMatrix as any).mul(vec4((normalWorldGeometry as any).add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const WALL_FLOOR: Floor = { size: 300, cells: 460, deep: 0.8, heap: 0.4, height: bed, material: rock, span: 2800, coarse: 14 };

/** Lengths in cm. Those of Moythomasia, Gogonasus, Ngamugawi and Bothriolepis were not found, and are our guess. */
const FOLK: Species[] = [
  { id: 'moythomasia', style: 'shoal', length: [8, 11], count: 18, high: [10, 34], pace: 14, kick: 44, beat: 1, side: 0, groups: 3 },
  { id: 'compagopiscis', style: 'zip', length: [24, 30], count: 3, high: [16, 40], pace: 15, kick: 20, beat: 2.2, side: 0 },
  { id: 'incisoscutum', style: 'zip', length: [22, 30], count: 4, high: [12, 26], pace: 13, kick: 16, beat: 2.4, side: 0 },
  { id: 'gogonasus', style: 'zip', length: [22, 32], count: 2, high: [8, 20], pace: 12, kick: 16, beat: 2.6, side: 0 },
  { id: 'ngamugawi', style: 'zip', length: [9, 12], count: 3, high: [6, 16], pace: 9, kick: 12, beat: 2, side: 0 },
  { id: 'montecaris', style: 'zip', length: [12, 19], count: 4, high: [5, 14], pace: 9, kick: 20, beat: 1.8, side: 0 },
  { id: 'gogonautiloid', style: 'zip', length: [12, 18], count: 3, high: [22, 48], pace: 6, kick: 9, beat: 3, side: 0 },
  { id: 'bothriolepis', style: 'walk', length: [18, 25], count: 3, high: [0, 0], pace: 5, kick: 0, beat: 4, side: 0, lift: 0.085 },
];
const DIETS: Record<string, Diet> = {
  moythomasia: { lasts: 70, fills: 15, range: 90, wakes: 220, rests: 10 }, compagopiscis: { lasts: 90, fills: 1, range: 0, hunts: ['montecaris'], sight: 95, chase: 6, wakes: 220, rests: 12 }, incisoscutum: { lasts: 80, fills: 20, range: 90, wakes: 230, rests: 12 }, gogonasus: { lasts: 100, fills: 1, range: 0, hunts: ['ngamugawi', 'moythomasia'], sight: 80, chase: 5, wakes: 220, rests: 14 },
  ngamugawi: { lasts: 70, fills: 14, range: 60, wakes: 200, rests: 10 }, montecaris: { lasts: 75, fills: 18, range: 70, wakes: 220, rests: 12 }, gogonautiloid: { lasts: 90, fills: 20, range: 80, wakes: 240, rests: 16 }, bothriolepis: { lasts: 75, fills: 22, range: 60, wakes: 230, rests: 14 },
};
const WALLFOLK: Folk = { species: FOLK, diets: DIETS, flock: gogoFlock, dim: () => 0.5 }, plated: Bulk = { front: 0.45, back: 0.4, wide: 0.08, tall: 0.09 }, scaled: Bulk = { front: 0.46, back: 0.42, wide: 0.06, tall: 0.09 };
const BULKS: Record<string, Bulk> = { moythomasia: scaled, compagopiscis: plated, incisoscutum: plated, gogonasus: scaled, ngamugawi: scaled, montecaris: { front: 0.45, back: 0.45, wide: 0.08, tall: 0.11 }, gogonautiloid: { front: 0.45, back: 0.45, wide: 0.09, tall: 0.09 }, bothriolepis: { front: 0.45, back: 0.4, wide: 0.12, tall: 0.08 } };
/** Whom Mcnamaraspis takes besides the player. No meal of it is known. */
const MENU = ['moythomasia', 'montecaris', 'ngamugawi', 'incisoscutum'];

/** The big ones that swim along the wall. Kimberleyichthys breaks into armour, so it takes other armoured fish. */
const BIG = [{ id: 'mcnamaraspis', how: MCNAMARA, size: 1, menu: MENU }, { id: 'mcnamaraspis', how: MCNAMARA, size: 0.88, menu: MENU }, { id: 'kimberleyichthys', how: KIMBER, size: 1, menu: ['incisoscutum', 'compagopiscis', 'bothriolepis'] }, { id: 'eastmanosteus', how: EAST, size: 1, menu: ['compagopiscis', 'incisoscutum', 'gogonasus', 'montecaris'] }];

/** The player, as the hunters of the wall know it. */
export interface Quarry extends Target { /** Which of the big ones hunt it at its size. */ foes: string[]; open: boolean; /** How well it is heard: 1 as usual, more while it cracks a shell. */ loud: number }
interface Hunter { mind: Prowler; art: Flock; menu: string[]; slot: number; local: Local; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Dweller | null; meal: { fish: Dweller; left: number } | null; look: number }
interface Thief { t: Dweller; left: number; swing: number }
export type News = { what: Event | 'seen' | 'left' | 'balk' | 'gape' | 'lunge' | 'dodge' | 'stolen' | 'caught' | 'thieves'; at?: P }; type P = { x: number; y: number; z: number };
const OFF = 24, PATIENCE = 30, /** How long the young ones among the stems are, as a share of a grown one. */ YOUNG = 0.34;

/** Everybody on the wall, whoever is being played, and the poison that drives them. */
export class WallCompany implements Company {
  readonly root = new THREE.Group(); readonly tide = new Tide(); readonly small: Dwellers; readonly hunters: Hunter[] = []; readonly lurkers: Lurker[]; readonly clouds: Clouds; readonly shells = new Shells(); readonly crack = new Crack(); readonly news: News[] = []; readonly told: Told[] = []; readonly thieves: Thief[] = [];
  quarry: Quarry | null = null; scale = 1; /** Whether the poison moves. */ running = true; readonly wall: Wall; private ground: Terrain; private roof: (x: number, z: number) => number; private holes: Flock; private nooks: Flock; /** Where a hunter is kept while it watches a birth: it moves there by itself. */ watcher: (P & { yaw: number; jaw: number }) | null = null; private shellArt: Record<string, Flock> = {}; private mites: THREE.InstancedMesh; private dust: Dust; private offing: Offing; private near = uniform(2); private clock = 0; private me = new THREE.Vector3(); private low: boolean; private crumbs: (P & { vx: number; vy: number; vz: number; left: number; r: number })[] = [];
  constructor(terrain: Terrain, solids: Solids, wall: Wall, roof: (x: number, z: number) => number, low: boolean) {
    this.ground = terrain; this.wall = wall; this.open = { thickets: wall.thickets.filter((t) => t.ways === 'wide'), colonies: [] }; this.roof = roof; this.low = low; this.small = new Dwellers(terrain, solids, low ? 0.42 : 0.85, low ? 0.72 : 1, rng(380), WALLFOLK); this.root.add(this.small.root); this.clouds = new Clouds(4, low ? 26 : 40);
    const arts: Record<string, Flock> = {}; for (const id of new Set(BIG.map((b) => b.id))) { const f = arts[id] = gogoFlock(id, BIG.filter((b) => b.id === id).length, low ? 0.6 : 1.3); f.room = 0.22; this.root.add(f.mesh); }
    BIG.forEach((b, i) => this.hunters.push({ mind: new Prowler(b.how), art: arts[b.id], menu: b.menu, slot: BIG.slice(0, i).filter((o) => o.id === b.id).length, local: { id: b.id, x: 0, y: -9999, z: 0, length: b.how.length * b.size }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, look: 0 }));
    this.lurkers = [...wall.dens.map((d) => new Lurker(d)), ...wall.nooks.map((d) => new Lurker(d, Math.random, YOUNG))]; this.holes = gogoFlock('onychodus', wall.dens.length, low ? 0.6 : 1.3); this.holes.room = 0.2; this.nooks = gogoFlock('onychodus', wall.nooks.length, low ? 0.4 : 0.8); this.nooks.room = 0.2; this.root.add(this.holes.mesh, this.nooks.mesh);
    for (const k of Object.keys(SHELLS)) { const f = this.shellArt[k] = gogoFlock(k === 'great' ? 'goniatite' : k, this.shells.list.length, low ? 0.3 : 0.7); f.room = 0.4; this.root.add(f.mesh); }
    // A seed shrimp is a bean with two dark eyes: at this size nothing more can be seen.
    const bean = new Kit(0.5); bean.surface(6, 9, (u, v) => { const a = v * 6.2832, e = u * Math.PI, w = Math.sin(e); return [Math.cos(a) * w * 0.26, Math.sin(a) * w * 0.34 + 0.05 * w, -Math.cos(e) * 0.5]; }, { color: (u) => (u > 0.72 && u < 0.86 ? [0.25, 0.1, 0.06] : [1, 0.74, 0.42]) }); const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, side: THREE.DoubleSide }), hue = (attribute('tint', 'vec4') as any).xyz; skin.colorNode = vec4(hue, 1); skin.emissiveNode = hue.mul(0.32); this.mites = new THREE.InstancedMesh(plain(bean), skin, this.clouds.list.length * this.clouds.list[0].list.length); this.mites.frustumCulled = false; this.root.add(this.mites);
    { const many = low ? 54 : 130, far = gogoFlock('moythomasia', many, low ? 0.3 : 0.6); this.offing = new Offing(far, low ? 3 : 5); this.root.add(far.mesh); } this.dust = new Dust(low ? 260 : 620, { near: this.near, soft: 0 }); this.root.add(this.dust.mesh);
  }
  private floor = (x: number, z: number) => this.ground.height(x, z);
  /** How far inside a thicket a point is, or 0. */
  covered(p: P, length = 0): number { return length > 24 ? cover(this.open, p, this.floor(p.x, p.z)) : cover(this.wall.bay, p, this.floor(p.x, p.z)); }
  skin: Builders['skin'] = (c) => c.r; /** The thickets that a grown fish fits into. */ readonly open: Bay;
  *all(): Generator<Local> { yield* this.small.locals(); for (const h of this.hunters) yield h.local; for (const l of this.lurkers) { if (l.idle) continue; const m = l.mouth; yield { id: 'onychodus', ...m, length: l.length }; } for (const s of this.shells.list) if (s.state !== 'gone') yield { id: s.kind === 'great' ? 'goniatite' : s.kind, x: s.x, y: s.y, z: s.z, length: SHELLS[s.kind].size }; for (const c of this.clouds.list) yield { id: 'ostracod', x: c.x, y: c.y, z: c.z, length: 6 }; }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: FOLK[t.kind].style === 'walk' });
    for (const h of this.hunters) { const m = h.mind, L = h.local.length, hot = m.mood === 'charge' || m.mood === 'lurk' || m.mood === 'windup', touches: Place[] = h.prey ? [h.prey] : hot && h.onMe ? [this.me] : []; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.46, back: L * 0.4, wide: L * 0.08, tall: L * 0.1, touches, rooted: hot || m.mood === 'feed' }; }
  }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.me.set(x, bed(x, z), z); this.small.gather(x, z, near, far, edge); this.news.length = this.told.length = this.crumbs.length = 0; this.crack.drop(8); this.release(); this.clouds.gather({ x, z }, this.tide); this.shells.gather({ x, z }, this.tide);
    this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.off = 0; h.full = 14 + i * 18; h.waits = 0; this.bring(h, x + (i % 2 ? -1 : 1) * (i > 1 ? 400 : 260)); }); this.watcher = null; for (const l of this.lurkers) { l.mood = 'wait'; l.timer = 3; }
  }
  private bring(h: Hunter, x: number): void { x = clamp(x, -WALL * 0.85, WALL * 0.85); const z = ledge(x, Math.max(-60, this.tide.level + 90) - 20); h.art.moved(h.slot); h.mind.place(x, z, this.roof(x, z)); this.round(h); }
  /** Its rounds lead it along the wall, above the poison and below the rim. */
  private round(h: Hunter): void { const m = h.mind, near = h.keen && this.quarry?.open ? 90 : 240, x = clamp(this.me.x + (Math.random() - 0.5) * 2 * near, -WALL * 0.8, WALL * 0.8), y = lerp(Math.min(-12, this.tide.level + 60), -8, Math.random() ** 1.6); m.goal = { x, z: ledge(x, y) }; }
  private drop(h: Hunter): void { if (h.meal) { h.meal.fish.held = false; h.meal.fish.fear = 2; h.meal = null; } h.prey = null; h.onMe = false; }
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); }
  /** All of them turn to others for a while, after one has bitten the player. */
  dismiss(): void { for (const h of this.hunters) if (h.keen) this.leave(h, 20); }

  private hunt(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length, w = h.local.id === 'kimberleyichthys' ? this.watcher : null; if (w) { this.drop(h); const was = { x: m.x, z: m.z }, far = Math.hypot(w.x - m.x, w.z - m.z); if (far > 320) { this.bring(h, w.x + 230); return; } const k = 1 - Math.exp(-1.6 * dt), step = Math.min(k, (90 * dt) / Math.max(far, 1)); m.x += (w.x - m.x) * step; m.z += (w.z - m.z) * step; m.y += (w.y - m.y) * k; m.yaw += clamp(wrapAngle((far > 70 ? Math.atan2(w.x - m.x, w.z - m.z) : w.yaw) - m.yaw) * 5, -2.6, 2.6) * dt; m.jaw = damp(m.jaw, w.jaw, 7, dt); const v = Math.hypot(m.x - was.x, m.z - was.z) / Math.max(dt, 1e-3); m.phase += dt * (1.4 + v * 0.07); Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); h.art.set(h.slot, m, L, m.yaw, 0, m.phase, 0.35 + clamp(v / 60) * 0.6, m.jaw, 0, 0); return; }
    const me = this.quarry, d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 1e9, under = me ? this.tide.under(me) > 1 : false, fair = !!me && me.open && !under, mine = fair && me!.foes.includes(h.local.id) && h.keen && !this.hunters.some((o) => o !== h && o.onMe) && h.full <= 0 && !h.meal, felt = (me?.loud ?? 1) * mode.sight;
    if (Math.abs(m.x - this.me.x) > 430 && !h.meal) { this.drop(h); this.bring(h, this.me.x + (Math.random() < 0.5 ? -1 : 1) * 340); }
    h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    if (h.meal) { const M = h.meal, q = m.mouth; M.left -= dt; this.small.hold(M.fish, q, clamp(M.left / 3, 0.1, 1), m.yaw + 1.4 + 0.25 * Math.sin(this.clock * 9) * Math.max(0, Math.sin(this.clock * 1.3))); if (Math.random() < dt * 5) this.spill(q, 1, 0.3); if (M.left <= 0) { this.small.take(M.fish); h.meal = null; h.full = 18 + Math.random() * 14; h.keen = true; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0 && m.mood === 'cruise') {
      h.waits += dt; if (mine && d < m.how.sight * felt && me!.cover < m.how.reach) { h.onMe = true; h.waits = 0; this.news.push({ what: 'seen', at: m }); } else if (!mine || h.waits > PATIENCE) { if ((h.look -= dt) < 0) { h.look = 0.3; h.prey = this.pick(m, h.menu); } }
    }
    // Neither the player in the poison nor any other prey is worth following there.
    if (h.onMe && !fair) { if (under && m.mood !== 'charge') { this.news.push({ what: 'balk' }); this.leave(h, 13); m.flee({ x: me!.x, z: me!.z + 40 }, 0.9); } else if (!me?.open) { h.onMe = false; m.calm(); } }
    if (this.tide.level > m.y - 12 && m.mood !== 'flee' && m.mood !== 'charge') { if (h.onMe) { this.news.push({ what: 'balk' }); this.leave(h, 13); } h.prey = null; m.flee({ x: m.x + (Math.random() - 0.5) * 60, z: m.z + 70 }, 1); }
    if (h.prey && (h.prey.gone > 0 || h.prey.held)) h.prey = null; const t = h.prey; if (m.mood === 'cruise' && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < L * 1.4) this.round(h);
    const target: Target | null = h.onMe ? me : t ? { x: t.x, y: t.y, z: t.z, length: t.length, cover: cover(this.wall.bay, t, this.floor(t.x, t.z)) } : null, was = m.mood, event = m.update(dt, m.mood === 'feed' || m.mood === 'flee' ? null : target, this.wall.bay, this.roof, h.onMe ? Math.max(felt, 0.4) : 1); if (h.onMe && event) this.news.push({ what: event, at: m }); if (h.onMe && m.mood === 'windup' && was !== 'windup') this.news.push({ what: 'lunge', at: m });
    if (h.onMe) { if (event === 'quit') { this.leave(h); this.news.push({ what: 'left' }); } }
    else if (target) { const q = m.mouth, near = m.mood === 'charge' ? this.small.quarry(h.menu, q, L * 0.06 + 3) : null; if (event === 'bite' || near) { const f = near ?? t!; h.meal = { fish: f, left: 4 }; f.held = true; m.feed(4.5); h.prey = null; this.spill(q, 5, 0.5); this.news.push({ what: 'caught', at: m }); } else if (event === 'quit' || event === 'miss') { h.prey = null; h.full = 3 + Math.random() * 4; m.calm(); } }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); h.art.set(h.slot, m, L, m.yaw, m.pitch, m.phase, 0.5 + 0.6 * clamp((m.speed / m.how.charge) * 1.4), m.jaw, clamp(m.turn * 0.24, -0.4, 0.4), -clamp(m.turn * 0.22, -0.4, 0.4));
  }
  private pick(m: Prowler, menu: string[]): Dweller | null { let best: Dweller | null = null, d = m.how.sight * 0.9; for (const t of this.small.list) { if (t.gone > 0 || t.held || !menu.includes(t.id) || this.tide.under(t) > -8) continue; const k = Math.hypot(t.x - m.x, t.z - m.z); if (k < d && cover(this.wall.bay, t, this.floor(t.x, t.z)) < 2) { d = k; best = t; } } return best; }
  /** How close something is to biting the player, 0 to 1, and where it is. */
  get threat(): { level: number; at: P } { let level = 0, at: P = this.me; for (const h of this.hunters) if (h.onMe && h.mind.level > level) { level = h.mind.level; at = h.mind; } for (const l of this.lurkers) if (l.mine && (l.mood === 'gape' || l.mood === 'strike')) { const v = l.mood === 'strike' ? 1 : 0.9; if (v > level) { level = v; at = l.den; } } return { level, at }; }

  private lurk(dt: number): void {
    const me = this.quarry; this.lurkers.forEach((l, n) => {
      const small = l.size < 1, art = small ? this.nooks : this.holes, i = small ? n - this.wall.dens.length : n; if (l.idle || Math.abs(l.den.x - this.me.x) > 420) { art.set(i, l.den, 0, 0, 0, 0, 0); return; }
      const other = this.small.list.find((t) => t.gone <= 0 && !t.held && t.length < 32 * l.size && l.within(t, 0.95)) ?? null, told = l.update(dt, me?.open && (small ? me.length < 12 : me.cover < 3 && me.length < 40) ? me : null, other), m = l.mouth; if (told === 'gape') this.news.push({ what: 'gape', at: l.den }); if (told === 'bite') this.news.push({ what: 'bite', at: l.den }); if (told === 'miss') this.news.push({ what: 'dodge', at: l.den }); if (told === 'caught' && other) { this.small.take(other); this.spill(m, 7, 0.6); this.news.push({ what: 'caught', at: l.den }); }
      // Its mouth is at the front of a body that reaches back into the rock.
      const L = l.length, c = Math.cos(l.pitch); art.set(i, { x: m.x - Math.sin(l.aim) * L * 0.46 * c, y: m.y - Math.sin(l.pitch) * L * 0.46, z: m.z - Math.cos(l.aim) * L * 0.46 * c }, L, l.aim, l.pitch, this.clock * (l.mood === 'strike' ? 16 : 1.6) + i, l.mood === 'strike' ? 1.1 : 0.12, l.jaw);
    });
  }

  /** Crumbs in the water. */
  spill(at: P, count: number, r: number): void { for (let i = 0; i < count; i++) { if (this.crumbs.length > 70) this.crumbs.shift(); this.crumbs.push({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 16, vy: Math.random() * 9, vz: (Math.random() - 0.5) * 16, left: 2.5 + Math.random() * 2.5, r: r * (0.6 + Math.random() * 0.8) }); } }
  /** A shell has cracked here, and the small fish nearby come for the crumbs. */
  crunch(at: P): void {
    this.spill(at, 7, 0.45); if (this.covered(at) > 4 || this.thieves.length) return; const near = this.small.list.filter((t) => t.id === 'moythomasia' && t.gone <= 0 && !t.held && Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z) < 230 && this.tide.under(t) < -4).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(0, 2);
    near.forEach((t, i) => { t.held = true; this.thieves.push({ t, left: 6.5, swing: i * 3 }); }); if (near.length) this.news.push({ what: 'thieves', at: near[0] });
  }
  private release(only?: Thief): void { for (const k of only ? [only] : [...this.thieves]) { k.t.held = false; k.t.fear = 1.6; k.t.goal = k.t.yaw + Math.PI * 0.8; k.t.timer = 1; this.thieves.splice(this.thieves.indexOf(k), 1); } }
  /** They dart in from both sides, take a bite out of the open shell and are off. A rush of the player scares them away. */
  private steal(dt: number, prize: P | null, scare: boolean): void {
    for (const k of [...this.thieves]) {
      const t = k.t; if (t.gone > 0) { this.thieves.splice(this.thieves.indexOf(k), 1); continue; } k.left -= dt; if (!prize || k.left <= 0 || this.covered(prize) > 4 || this.tide.under(prize) > 3 || (scare && Math.hypot(t.x - prize.x, t.z - prize.z) < 40)) { this.release(k); continue; }
      const dx = prize.x - t.x, dy = prize.y - t.y, dz = prize.z - t.z, d = Math.hypot(dx, dy, dz), want = Math.atan2(dx, dz) + 0.6 * Math.sin(this.clock * 3 + k.swing) * clamp(d / 60 - 0.2), v = lerp(30, 66, clamp(d / 60)); t.yaw += clamp(wrapAngle(want - t.yaw), -6 * dt, 6 * dt); t.goal = t.yaw; t.speed = damp(t.speed, v, 4, dt); t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; t.y = Math.max(this.floor(t.x, t.z) + 3, t.y + (dy / Math.max(d, 1)) * t.speed * dt); this.small.hold(t, t, 1, t.yaw);
      if (d < t.length * 0.5 + 3.5) { this.news.push({ what: 'stolen', at: t }); this.spill(t, 3, 0.4); this.release(k); }
    }
  }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.me.copy(me); const T = this.tide; if (this.running) { const n = T.update(dt); if (n) this.told.push(n); } layer.at.value = T.level; this.near.value = 1.4 * this.scale;
    const big = this.hunters.map((h): Danger => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: h.mind.speed, reach: h.local.length * (h.mind.mood === 'charge' ? 0.7 : 0.5) })); this.small.update(dt, me, [...dangers, ...big], near, far, edge);
    // Whoever feels the poison under it makes for the rim. One that hides from a hunter goes in among the stems.
    for (const t of this.small.list) {
      if (t.gone > 0 || t.held) continue; const u = T.under(t); if (u > -14) { t.goal = Math.PI + 0.7 * Math.sin(this.clock * 0.35 + t.length * 5); t.timer = 0.4; t.fear = Math.max(t.fear, u > 0 ? 0.8 : 0.35); if (u > 60) t.gone = 0.5; } else if (u > -50 && T.phase === 'rise' && t.fear <= 0) { t.goal = Math.PI + 0.9 * Math.sin(this.clock * 0.25 + t.length * 5); t.timer = 0.5; }
      else if (bed(t.x, t.z) > 4 && t.z < -230) t.goal = 0.6 * Math.sin(this.clock * 0.3 + t.length * 5); // back from the flat to the wall
      if (t.fear > 0.3 && u < -14 && t.length < 13) { const c = nearest(this.wall.bay, t), d = c ? Math.hypot(c.x - t.x, c.z - t.z) : 0; if (c && d > c.r * 0.6 && d < c.r + 110) t.goal = Math.atan2(c.x - t.x, c.z - t.z); }
    }
    const L = this.quarry?.length ?? 8, body = { x: me.x, y: me.y, z: me.z, r: 7 + L * 0.5 }; this.clouds.update(dt, this.clock, T, body); this.shells.update(dt, this.clock, T, this.floor, body); this.crack.update(dt); this.offing.update(dt, me, T.level); for (const h of this.hunters) this.hunt(dt, h); this.lurk(dt); const s = this.crack.shell; this.steal(dt, s && this.crack.bites > 0 ? s : null, dangers.some((e) => e.speed > 60)); this.draw(dt);
  }
  private draw(dt: number): void {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(), at = new THREE.Vector3(), me = this.me; let n = 0;
    for (const c of this.clouds.list) { if (Math.abs(c.x - me.x) > 330) continue; for (const m of c.list) { if (m.gone > 0) continue; const w = this.clock * 1.3 + m.seed * 5; this.mites.setMatrixAt(n++, M.compose(at.set(m.x, m.y, m.z), q.setFromEuler(e.set(0.4 * Math.sin(w * 1.7), w * 0.6 + m.seed, 0)), one.setScalar(1 + 0.35 * Math.sin(m.seed * 7)))); } } this.mites.count = n; this.mites.visible = n > 0; this.mites.instanceMatrix.needsUpdate = true;
    const used: Record<string, number> = {}; for (const s of this.shells.list) { const f = this.shellArt[s.kind], i = used[s.kind] = (used[s.kind] ?? -1) + 1; if (s.state === 'gone') { f.set(i, s, 0, 0, 0, 0, 0); continue; } const k = s.state === 'held' ? 0 : s.roll; f.set(i, s, SHELLS[s.kind].size, s.yaw, jets(s.kind) && s.jet > 0 ? -0.25 : 0, this.clock * (s.jet > 0 ? 8 : 1.5) + s.seed, k > 0.5 ? 0.02 : 0.4, k > 0.5 ? 0.7 : 0, 0, k * 1.35); }
    for (const [k, f] of Object.entries(this.shellArt)) for (let i = (used[k] ?? -1) + 1; i < f.count; i++) f.set(i, me, 0, 0, 0, 0, 0);
    for (let i = this.crumbs.length - 1; i >= 0; i--) { const c = this.crumbs[i]; if ((c.left -= dt) <= 0) { this.crumbs.splice(i, 1); continue; } const k = Math.exp(-2 * dt); c.vx *= k; c.vz *= k; c.vy = c.vy * k - 3 * dt; c.x += c.vx * dt; c.y = Math.max(this.floor(c.x, c.z) + 0.2, c.y + c.vy * dt); c.z += c.vz * dt; this.dust.add(c.x, c.y, c.z, c.r, [0.85, 0.72, 0.52], clamp(c.left)); }
    // Threads of violet curl up from the edge where it meets the wall, more while it climbs.
    const T = this.tide, wisps = this.low ? 60 : 150, wake = T.phase === 'rise' || T.phase === 'warn' ? 1 : 0.55; if (Math.abs(T.level - me.y) < 260) for (let i = 0; i < wisps; i++) { const u = (this.clock * 0.16 + i * 0.618) % 1, x = Math.round(me.x / 60) * 60 + ((i * 47.3) % 420) - 210, z = this.brim(x) + 4 + ((i * 29.7) % 40), r = (5 + ((i * 13) % 9)) * (0.6 + u); this.dust.add(x + 5 * Math.sin(u * 4 + i), T.level - 3 + u * 13 * wake, z, r, i % 3 ? [0.2, 0.09, 0.24] : [0.28, 0.36, 0.12], 0.17 * Math.sin(u * Math.PI) * wake); } this.dust.send();
  }
  /** Where the edge meets the wall, worked out a few places at a time. */
  private line = new Map<number, { z: number; at: number }>(); private brim(x: number): number { const k = Math.round(x / 30), o = this.line.get(k), y = this.tide.level; if (o && Math.abs(o.at - y) < 6) return o.z; const v = { z: ledge(k * 30, y), at: y }; this.line.set(k, v); return v.z; }
}

interface Batch { near: THREE.InstancedMesh; far: THREE.InstancedMesh; list: Standing[]; shown: [Standing[], Standing[]] }
type Standing = Builder & { y: number; tip: THREE.Quaternion; /** How far it has faded out of the player's way, 0 to 1. */ gone: number };
/** What the builders of a reef look like: their shapes, the floor they stand on, the kind that stands packed close, how far off they are drawn, and up to where in full (on the light setting, and otherwise). */
export interface Look { shapes: Record<string, (seed: number, fine: number) => THREE.BufferGeometry>; height(x: number, z: number): number; crowd: string; reach: [number, number]; fine: [number, number]; /** How far those of a thicket lean out from a slope, 0 to 1, and how many of them are drawn in full on the light setting. */ lean?: number; near?: number; /** How far out, in radii, the lowest ground under one of them is looked for: 1.05 unless given. */ foot?: number; /** See `reefSkin`. */ rugged?: boolean; /** Kinds with a skin of their own, such as those that sway. */ soft?: Record<string, (fine: boolean) => THREE.Material> }
const GOGO_LOOK: Look = { shapes: REEF, height: bed, crowd: 'thicket', reach: [400, 560], fine: [105, 170] };
/** Every colony on the wall, of which those around the eye are drawn: in full close by, and more simply from afar. */
export class Builders {
  readonly group = new THREE.Group(); private batches: Batch[] = []; private last = new THREE.Vector3(1e9, 0, 0); private low: boolean; private look: Look;
  constructor(colonies: Builder[], size: number, low: boolean, look: Look = GOGO_LOOK) {
    this.low = low; this.look = look; const bed = look.height, skin = reefSkin(size, true, 5, false, true, look.rugged), plainer = low ? reefSkin(size, true, 5, true, true, look.rugged) : skin, up = new THREE.Vector3(0, 1, 0);
    for (const m of [skin, plainer]) if (low) m.side = THREE.FrontSide; // No inner faces to paint: they are closed shapes, and it saves a sixth of the picture.
    for (const form of new Set(colonies.map((c) => c.form))) for (const seed of low ? [3] : [3, 8]) {
      const list = colonies.filter((c) => c.form === form).filter((_, n) => low || n % 2 === (seed === 3 ? 0 : 1)).map((c) => { const e = c.r * 0.8, dx = (bed(c.x + e, c.z) - bed(c.x - e, c.z)) / (2 * e), dz = (bed(c.x, c.z + e) - bed(c.x, c.z - e)) / (2 * e), lean = c.thicket >= 0 ? look.lean ?? 0.3 : 0.62, n = new THREE.Vector3(-dx * lean, 1, -dz * lean).normalize(); return { ...c, gone: 0, y: look.lean && c.thicket >= 0 ? Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => bed(c.x + Math.cos(i * 0.785) * c.r * (look.foot ?? 1.05), c.z + Math.sin(i * 0.785) * c.r * (look.foot ?? 1.05)))) - 1 : bed(c.x, c.z) - Math.hypot(dx, dz) * (1 - lean) * c.r * 0.55 - 0.3, tip: new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, c.yaw)) }; });
      const make = (fine: number, most: number) => { const g = look.shapes[form](seed, fine), soft = look.soft?.[form]; g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); const m = new THREE.InstancedMesh(g, soft ? soft(!!fine) : fine ? skin : plainer, most); m.frustumCulled = false; m.receiveShadow = !!fine || !low; m.castShadow = !!fine || !low; m.count = 0; this.group.add(m); sparing(m, ['hue']); return m; }, many = form === look.crowd;
      this.batches.push({ near: make(1, low ? (many ? look.near ?? 5 : 3) : many ? 22 : 9), far: make(0, low ? (many ? 200 : 110) : many ? 260 : 150), list, shown: [[], []] });
    }
  }
  /** How far from the middle of a colony its surface is, seen from this side at this height; 0 if there is nothing. */
  skin = (c: Builder, side: number, y: number): number => {
    for (const b of this.batches) { const o = b.list.find((e) => e.x === c.x && e.z === c.z); if (!o) continue; const g = b.near.geometry, p = g.attributes.position, idx = g.index, back = new THREE.Matrix4().compose(new THREE.Vector3(o.x, o.y, o.z), o.tip, new THREE.Vector3(o.r, o.h, o.r)).invert(), out = new THREE.Vector3(Math.sin(side), 0, Math.cos(side)), from = new THREE.Vector3(c.x, y, c.z).addScaledVector(out, c.r * 2.2), ray = new THREE.Ray(from.clone().applyMatrix4(back), from.clone().sub(out).applyMatrix4(back)); ray.direction.sub(ray.origin);
      const v = [0, 1, 2].map(() => new THREE.Vector3()), hit = new THREE.Vector3(); let near = 1e9; for (let i = 0, n = idx ? idx.count : p.count; i < n; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k)); if (ray.intersectTriangle(v[0], v[1], v[2], false, hit)) near = Math.min(near, hit.sub(ray.origin).length() / ray.direction.length()); } return near < c.r * 1.5 ? c.r * 2.2 - near : 0; }
    return 0;
  };
  private hue = (c: Standing) => c.tone * 0.999 + 2 * Math.round(c.gone * 32);
  /** Whatever stands between the lens and the player, or right at the lens, fades away as a whole and comes back: a hole cut into it would show its hollow inside. */
  reveal(eye: THREE.Vector3, me: THREE.Vector3, wide: number, dt: number): void {
    const X = me.x - eye.x, Z = me.z - eye.z, far = X * X + Z * Z || 1; for (const b of this.batches) b.shown.forEach((list, k) => { const a = (k ? b.far : b.near).geometry.attributes.hue as THREE.BufferAttribute; let fresh = false; list.forEach((c, i) => {
      const x = c.x - eye.x, z = c.z - eye.z; let want = 0; if (x * x + z * z < (Math.sqrt(far) + c.r + wide) ** 2) { const t = clamp((x * X + z * Z) / far), y = eye.y + (me.y - eye.y) * t, off = Math.hypot(x - X * t, z - Z * t); if (y > c.y - 4 && y < c.y + c.h + wide * 0.5 && ((t < 0.93 && off < c.r * 0.85 + wide * 0.45) || Math.hypot(x, z) < c.r + wide * 0.8)) want = 1; }
      if (c.gone === want) return; const was = this.hue(c); c.gone = want > c.gone ? Math.min(1, c.gone + dt * 5) : Math.max(0, c.gone - dt * 3); const h = this.hue(c); if (h !== was) { a.setX(i, h); fresh = true; } }); if (fresh) a.needsUpdate = true; });
  }
  update(eye: THREE.Vector3): void {
    if (this.last.distanceTo(eye) < 8) return; this.last.copy(eye); const reach = this.look.reach[this.low ? 0 : 1], M = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
    for (const b of this.batches) {
      const close = b.list.map((c) => ({ c, d: Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - c.r })).filter((e) => e.d < reach).sort((x, y) => x.d - y.d); let n = 0, f = 0; b.shown = [[], []];
      for (const { c, d } of close) { const m = d < this.look.fine[this.low ? 0 : 1] && n < b.near.instanceMatrix.count ? b.near : b.far, i = m === b.near ? n++ : f++; if (i >= m.instanceMatrix.count) break; M.compose(at.set(c.x, c.y, c.z), c.tip, size.set(c.r, c.h, c.r)); m.setMatrixAt(i, M); (m.geometry.attributes.hue as THREE.BufferAttribute).setX(i, this.hue(c)); b.shown[m === b.near ? 0 : 1][i] = c; }
      for (const [m, count] of [[b.near, n], [b.far, Math.min(f, b.far.instanceMatrix.count)]] as const) { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.hue.needsUpdate = true; }
    }
  }
}
/** The mouth of a hole in the wall: a rough lip of rock around a dark throat. It looks along +z. */
function hole(seed: number): THREE.BufferGeometry {
  const k = new Kit(0.8), r = rng(seed), p = Array.from({ length: 5 }, () => r() * 6), lump = (a: number) => 1 + 0.13 * Math.sin(a * 2 + p[0]) + 0.09 * Math.sin(a * 3 + p[1]) + 0.06 * Math.sin(a * 5 + p[2]) + 0.03 * Math.sin(a * 11 + p[3]);
  // From the dark inside, over the lip, and back along a hump of rock that sinks into the wall.
  const line: [number, number][] = [[9, -7], [10.5, 0], [13, 4.5], [17, 5], [21.5, 1], [27, -8], [33, -22], [38, -44]], at = (t: number, i: 0 | 1) => { const q = clamp(t) * (line.length - 1), n = Math.min(line.length - 2, Math.floor(q)), e = q - n; return lerp(line[n][i], line[n + 1][i], e * e * (3 - 2 * e) * 0.4 + e * 0.6); };
  k.surface(30, 60, (u, v) => { const a = v * 6.2832, l = lump(a), rough = smooth(0.1, 0.5, u), knob = 1 + rough * (0.07 * Math.sin(a * 7 + u * 9 + p[4]) + 0.06 * Math.sin(a * 11 - u * 14 + p[1]) + 0.04 * Math.sin(a * 17 + u * 23)), R = at(u, 0) * l * knob; return [Math.sin(a) * R * 1.12, Math.cos(a) * R * 0.88, at(u, 1) + rough * 1.6 * Math.sin(a * 5 + u * 12 + p[3])]; }, { color: (u, v) => { const n = 0.8 + 0.2 * Math.sin(v * 75 + u * 22) * Math.sin(u * 31 + v * 13), d = smooth(0.27, 0.03, u), c = smooth(-0.1, 0.35, Math.sin(v * 19 + u * 8 + p[0]) * Math.sin(u * 23 - v * 12.6 + p[1])), g = smooth(0.1, 0.5, Math.sin(v * 12.6 - u * 17 + p[2]) * Math.sin(u * 12 + v * 25 + p[3])); /* crusts of plum and gold on the bare rock */ return [lerp(lerp(lerp(0.54, 0.5, c), 0.66, g) * n, 0.02, d), lerp(lerp(lerp(0.45, 0.2, c), 0.42, g) * n, 0.017, d), lerp(lerp(lerp(0.34, 0.27, c), 0.13, g) * n, 0.02, d)] as P3; }, thin: 0.15 });
  k.surface(5, 32, (u, v) => { const a = v * 6.2832, R = 10.2 * lump(a) * (1 - u); return [Math.sin(a) * R * 1.12, Math.cos(a) * R * 0.88, -4 - u * 1.5]; }, { color: () => [0.012, 0.01, 0.014] as P3 }); return plain(k);
}

export function buildWall(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: WallCompany; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number } } {
  const group = new THREE.Group(), low = density < 1, wall = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], builders = new Builders(wall.colonies, size, low), rand = rng(79); group.add(builders.group);
  for (const c of wall.colonies) { const y = bed(c.x, c.z), lumps: number[] = [], flat = c.h < c.r * 1.05; if (flat) { lumps.push(c.x, y + c.h * 0.35, c.z, Math.min(c.h * 0.62, c.r * 0.9)); for (let k = 0; k < 6; k++) lumps.push(c.x + Math.cos(k * 1.047) * c.r * 0.55, y + c.h * 0.36, c.z + Math.sin(k * 1.047) * c.r * 0.55, Math.min(c.h * 0.5, c.r * 0.42)); } else for (let h = c.r * 0.5; ; h += c.r * 0.72) { const top = Math.min(h, c.h - c.r * 0.7); lumps.push(c.x, y + top, c.z, c.r * (top < h ? 0.86 : 0.93)); if (top < h) break; } solids.add(c.x, c.z, lumps); if (c.thicket < 0) obstacles.push({ x: c.x, z: c.z, r: c.r, wide: c.r, h: c.h, top: y + c.h, slim: false }); }
  // The lip of each hole stops the player; its throat is the hunter's own.
  for (const d of wall.dens) { const lumps: number[] = []; for (let k = 0; k < 8; k++) { const a = k * 0.785, c = Math.cos(d.yaw), s = Math.sin(d.yaw), R = 15; lumps.push(d.x + Math.sin(a) * R * c, d.y + 6 + Math.cos(a) * R * 0.8, d.z - Math.sin(a) * R * s, 6.5); } solids.add(d.x, d.z, lumps); }
  const rim = reefSkin(size, false, 5, false, true), bits = low ? reefSkin(size, false, 5, true, true) : rim, lips = [0, 1, 2].map((i) => { const own = wall.dens.filter((_, n) => n % 3 === i), m = new THREE.InstancedMesh(hole(i + 2), rim, own.length); own.forEach((d, n) => m.setMatrixAt(n, new THREE.Matrix4().compose(new THREE.Vector3(d.x, d.y + 7, d.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, d.yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)))); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; return m; }); group.add(...lips);
  if (low) bits.side = THREE.FrontSide;
  // The same, small, where a young one fits.
  const nests = [...wall.nooks, ...wall.cracks], small = new THREE.InstancedMesh(hole(7), rim, nests.length); nests.forEach((d, n) => small.setMatrixAt(n, new THREE.Matrix4().compose(new THREE.Vector3(d.x, d.y + 2.6, d.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, d.yaw, 0, 'YXZ')), new THREE.Vector3(0.32, 0.32, 0.32)))); small.receiveShadow = true; small.frustumCulled = false; group.add(small);
  // Rubble: broken stems and shells, thickest on the ledges below the rim.
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); opening(skin);
  const up = new THREE.Vector3(0, 1, 0), strew = (count: number, size: () => number, tilt: number, sink: number): Spot[] => Array.from({ length: count }, () => { const x = (rand() - 0.5) * WALL * 1.8, y = lerp(-385, 5, rand() ** 0.8), s = size(), z = ledge(x, y) + (rand() - 0.5) * 30, e = s * 0.6, dx = (bed(x + e, z) - bed(x - e, z)) / (2 * e), dz = (bed(x, z + e) - bed(x, z - e)) / (2 * e); return { x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * (sink + 0.08 * Math.hypot(dx, dz)), lean: new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-dx * 0.9, 1, -dz * 0.9).normalize()) }; });
  const twig = new Kit(0.7), end = (t: number) => Math.sqrt(clamp(1 - Math.abs(t * 2 - 1) ** 6)) + 0.02; twig.tube([[0, 0.03, -0.5], [0.05, 0.06, -0.1], [0, 0.04, 0.2], [-0.08, 0.08, 0.5]], (t) => (0.075 - 0.02 * t) * end(t), { color: (t) => [0.4 + 0.08 * Math.sin(t * 40), 0.33, 0.24] }, 12, 8); twig.tube([[0.03, 0.05, 0], [0.18, 0.1, 0.18], [0.27, 0.16, 0.36]], (t) => (0.06 - 0.02 * t) * end(t * 0.5 + 0.5), { color: [0.42, 0.34, 0.25] }, 8, 7);
  const stone = new Kit(0.8); stone.surface(12, 18, (u, v) => { const a = v * 6.2832, e = u * Math.PI, w = 1 + 0.1 * Math.sin(a * 2 + e * 3) + 0.05 * Math.sin(e * 5 + a * 3); return [Math.sin(e) * Math.cos(a) * 0.5 * w, 0.06 + Math.cos(e) * 0.24 * w, Math.sin(e) * Math.sin(a) * 0.4 * w]; }, { color: (u, v) => { const n = 0.75 + 0.25 * Math.sin(u * 17) * Math.sin(v * 31); return [0.46 * n, 0.38 * n, 0.28 * n]; } });
  const little = (form: string, seed: number, from: number, more: number) => new Lying(terrain, REEF[form](seed, 0), bits, low ? 40 : 130, strew(1700, () => from + rand() ** 2 * more, 0.5, 0.06), !low), things = [little('crust', 11, 2.4, 4), little('honeycomb', 5, 2, 3), little('columns', 6, 2, 3), little('leaves', 4, 2.2, 3.5), little('glove', 7, 1.8, 3), new Lying(terrain, plain(twig), skin, low ? 90 : 280, strew(2300, () => 2 + rand() ** 2 * 4.5, 0.5, 0), !low), new Lying(terrain, plain(stone), skin, low ? 90 : 280, strew(2300, () => 1 + rand() ** 3 * 3.2, 0.5, 0.05), !low)]; for (const t of things) { t.every = 24; group.add(t.mesh); }
  // How high the reef stands at every place, for big fish that swim over it.
  const STEP = 9, W = Math.ceil((WALL * 2) / STEP), tops = new Float32Array(W * W); for (const c of wall.colonies) { const q = c.r + 9, y = Math.min(16, c.h * (c.thicket >= 0 ? 0.45 : 0.9)); for (let i = Math.floor((c.x - q + WALL) / STEP); i <= (c.x + q + WALL) / STEP; i++) for (let j = Math.floor((c.z - q + WALL) / STEP); j <= (c.z + q + WALL) / STEP; j++) if (i >= 0 && j >= 0 && i < W && j < W) { const e = Math.hypot(i * STEP - WALL - c.x, j * STEP - WALL - c.z); tops[j * W + i] = Math.max(tops[j * W + i], y * smooth(q + 6, c.r * 0.7, e)); } }
  const roof = (x: number, z: number) => { const a = clamp((x + WALL) / STEP, 0, W - 1.01), b = clamp((z + WALL) / STEP, 0, W - 1.01), i = Math.floor(a), j = Math.floor(b), t = (p: number, q: number) => tops[(j + q) * W + i + p]; return terrain.height(x, z) + lerp(lerp(t(0, 0), t(1, 0), a - i), lerp(t(0, 1), t(1, 1), a - i), b - j); };
  const company = new WallCompany(terrain, solids, wall, roof, low); company.skin = builders.skin; const T = company.tide; let inside = 0, roar = 0;
  return { group, obstacles, solids, company,
    update(eye, me) { company.scale = me.scale; seen.at.value.copy(me.position); seen.wide.value = 1.3 * Math.pow(Math.max(0.4, me.scale), 1.05) + 0.35; builders.update(eye); for (const t of things) t.update(eye, low ? 190 : 280); inside = T.under(me.position) > 0 ? 1 : 0; const d = Math.abs(T.level - me.position.y); roar = (T.phase === 'warn' ? 0.75 : T.phase === 'rise' ? 0.55 : T.phase === 'high' ? 0.3 : 0.12) * clamp(1.25 - d / 260) + inside * 0.25; },
    weather: () => ({ murk: 0, dark: inside * 0.22, roar, x: 0, z: 0 }) };
}
export { START };
