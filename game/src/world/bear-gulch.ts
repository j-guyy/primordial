import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalView, normalWorldGeometry, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { cover, Prowler, type Bay, type Build, type Event, type Target, type Thicket } from '../game/bay.ts';
import type { Company } from '../game/chapter.ts';
import { mode } from '../game/mode.ts';
import type { Diet } from '../game/needs.ts';
import { bed, down, GULCH, hangs, layOut, LOW, LOWDOWN, Milk, Rafts, shelters, Shoals, START, STETHACANTHUS, SURFACE, THRINACODUS, type Fish, type Raft, type Sponge, type Told } from '../game/rafts.ts';
import type { Body, Place } from './apart.ts';
import { Sponges, Weed } from './bear-gulch-growth.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import { ceiling } from './flats.ts';
import type { Obstacle } from './flora.ts';
import { clams, conulariids, spinyshells, starfish, twigbush } from './bear-gulch-floor.ts';
import { beds, brushweed, Garden, rooted, shaped, stalklily, threadweed } from './garden.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { layer, type Climate } from './water.ts';
import { hollow } from './wet.ts';

/** A shallow, sunlit bay not far north of the equator, green over pale lime mud. The layer is the milky water that sinks after heavy rain. */
export const SUNLIT: Climate = {
  below: [0.014, 0.062, 0.072], level: [0.03, 0.185, 0.212], above: [0.3, 0.82, 0.78], haze: 0.0056, absorb: [1.75, 0.86, 0.8], glow: 0.55, sun: 0xfff0cc, sunlight: 4.2, sky: 0xa6dcd0, bounce: 0x746c50, skylight: 0.8, fill: 0.6,
  mirror: [[0.06, 0.065, 0.05], [0.09, 0.25, 0.23], [0.95, 1.3, 1.1]], exposure: 1.12, ripple: 0.72, blur: [-80, 0, 0.3], shafts: 0.3, snow: [0.62, 0.72, 0.58], lamp: 0.3, layer: { deep: [0.27, 0.24, 0.165], edge: [0.6, 0.56, 0.42], thick: 0.024, slab: true },
};
/** Threads of algae that came loose and lie tangled on the mud, one unit across. */
function litter(k: Kit, seed: number): Kit {
  const r = rng(seed); for (let i = 0; i < 9; i++) { const a = r() * 6.283, x = (r() - 0.5) * 0.45, z = (r() - 0.5) * 0.45, turn = (r() - 0.5) * 5, l = 0.3 + r() * 0.34, tone = 0.7 + r() * 0.6, at = (t: number): P3 => { const q = a + turn * t; return [x + Math.sin(q) * l * t, 0.018 + 0.05 * Math.sin(t * 7 + i) ** 2, z + Math.cos(q) * l * t]; }; k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), (t) => 0.013 * (1.1 - 0.5 * t), { color: (t) => [0.2 * tone, (0.2 + 0.05 * t) * tone, 0.07 * tone] }, 16, 4); } return k;
}
/** A scrap of the film that came off the mud, its edges rolled up. */
function flake(k: Kit, seed: number): Kit {
  const r = rng(seed), p = [r() * 6, r() * 6, r() * 6]; k.surface(9, 26, (u, v) => { const a = v * 6.2832, R = u * (0.42 + 0.09 * Math.sin(a * 2 + p[0]) + 0.05 * Math.sin(a * 5 + p[1]) + 0.025 * Math.sin(a * 11 + p[2])), up = smooth(0.55, 1, u) * (0.1 + 0.09 * Math.sin(a * 3 + p[1])); return [Math.cos(a) * R, 0.02 + up, Math.sin(a) * R * 0.8]; }, { color: (u, v) => { const n = 0.8 + 0.3 * Math.sin(u * 13 + v * 40); return u > 0.9 ? [0.3 * n, 0.27 * n, 0.14 * n] : [0.115 * n, 0.12 * n, 0.05 * n]; } }); return k;
}
/** The mouth of a burrow in a low ring of dug-out mud. Burrowing fish were found all over the basin; who made which hole nobody knows. */
function burrow(k: Kit, seed: number): Kit {
  const r = rng(seed), p = r() * 6; k.surface(14, 26, (u, v) => { const a = v * 6.2832, w = 1 + 0.12 * Math.sin(a * 2 + p) + 0.06 * Math.sin(a * 5 + p * 2), R = lerp(0.045, 0.5, u) * w, h = -0.09 * smooth(0.16, 0, u) + 0.15 * smooth(0, 0.2, u) * smooth(1, 0.2, u) * (1 + 0.35 * Math.sin(a + p)); return [Math.cos(a) * R, h - 0.012, Math.sin(a) * R]; }, { color: (u, v) => { const d = smooth(0.05, 0.2, u), n = (0.86 + 0.12 * Math.sin(v * 31 + u * 9) * Math.sin(u * 27 + v * 12) + 0.12 * Math.sin(v * 88 + u * 40) * Math.sin(u * 61)) * lerp(1.12, 0.66, smooth(0.45, 1, u)); return [lerp(0.03, 0.31, d) * n, lerp(0.027, 0.28, d) * n, lerp(0.02, 0.2, d) * n]; } }); return k;
}
/** Where the sun breaks through: its place, its width and how bright it is. */
const patch = { at: uniform(new THREE.Vector3()), glow: uniform(0) };
/** Lime mud: rippled sand of broken shells in the shallows, soft mud with a green film on the slope, and fine, dull mud in even beds on the floor of the basin. */
function limeMud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), w = positionWorld as any, p = w.xz as any, a = texture(grain, p.div(8.3)) as any, b = texture(grain, p.yx.div(37).add(0.37)) as any, big = texture(mask, p.div(390)) as any, mid = texture(mask, p.yx.div(67).add(0.31).add(b.xy.sub(0.5).mul(0.07))) as any, small = texture(mask, p.div(15).add(0.6)) as any, coarse = texture(grain, p.div(23).add(0.13)) as any;
  const depth = smoothstep(-8, -66, w.y.add(big.g.sub(0.5).mul(26))) as any, slope = smoothstep(-4, -22, w.y).mul(smoothstep(-74, -50, w.y)) as any, dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), tone = a.a.mul(0.42).add(b.a.mul(0.36)).add(big.g.mul(0.3)) as any;
  const sand = mix(vec3(0.33, 0.29, 0.2), vec3(0.8, 0.74, 0.57), smoothstep(0.28, 0.9, tone)) as any, bits = smoothstep(0.62, 0.8, small.b.mul(0.6).add(mid.r.mul(0.4)).add(a.b.mul(0.2))).mul(0.6) as any, soft = mix(vec3(0.24, 0.22, 0.15), vec3(0.58, 0.54, 0.4), smoothstep(0.25, 0.95, tone)) as any, deep = mix(vec3(0.17, 0.155, 0.12), vec3(0.4, 0.365, 0.28), smoothstep(0.2, 1.0, tone.add(mid.r.mul(0.15)))) as any;
  // The basin: films of algae grow over the mud in broad sheets, wrinkle, and tear open to the pale mud beneath. A slow swell that never repeats decides where the sheets are thick and where the mud lies bare.
  const wide = p.x.mul(0.0091).add(p.y.mul(0.0057).sin().mul(1.7)).sin().mul(p.y.mul(0.0073).add(p.x.mul(0.0049).add(2).sin().mul(1.3)).sin()) as any, lay = big.r.mul(0.5).add(mid.r.mul(0.5)).add(wide.mul(0.17)).add(small.r.sub(0.5).mul(0.2)).add(a.b.sub(0.5).mul(0.14)).add(coarse.a.sub(0.5).mul(0.16)) as any;
  const thin = smoothstep(0.27, 0.56, lay).mul(depth) as any, mat = smoothstep(0.455, 0.52, lay).mul(smoothstep(0.26, 0.5, mid.r.mul(0.75).add(small.r.mul(0.25)).add(coarse.a.sub(0.45).mul(0.9)).add(b.a.sub(0.45).mul(0.7)))).mul(depth) as any, lip = mat.mul(mat.oneMinus()).mul(4) as any, crease = smoothstep(0.15, 0.03, small.g.sub(0.5).add(b.b.sub(0.5).mul(0.6)).abs()).mul(mat) as any, crumb = smoothstep(0.7, 0.8, a.b.mul(0.5).add(small.b.mul(0.5))).mul(depth) as any;
  // Trails of whatever crawled or dragged itself over the mud: narrow furrows with a low wall on both sides, each a stretch of a long, bending line.
  const trail = (x: any, y: any, gone: any): any => { const f = x.mul(0.017).add(y.mul(0.021).sin().mul(0.55)).add(y.mul(0.0083).add(x.mul(0.004)).sin().mul(1.3)), gy = y.mul(0.021).cos().mul(0.01155).add(y.mul(0.0083).add(x.mul(0.004)).cos().mul(0.01079)), gx = y.mul(0.0083).add(x.mul(0.004)).cos().mul(0.0052).add(0.017), long = gx.mul(gx).add(gy.mul(gy)).sqrt(), away = f.fract().sub(0.5).div(long).add(a.a.sub(0.5).mul(0.7)), e = away.div(0.62), bell = e.mul(e).negate().exp(), there = smoothstep(0.5, 0.66, gone).mul(depth).mul(coarse.a.mul(1.1).add(0.35).min(1)); return { low: bell.mul(there), wall: e.mul(e).mul(bell).mul(there), lean: e.mul(bell).mul(float(2).sub(e.mul(e).mul(1.1))).mul(there).div(long), gx, gy }; };
  const one = trail(p.x, p.y, mid.r), two = trail(p.y.mul(0.8).add(p.x.mul(0.6)).add(77), p.x.mul(0.8).sub(p.y.mul(0.6)).add(31), mid.b), low = one.low.add(two.low).min(1) as any, wall = one.wall.add(two.wall).min(1) as any, leanX = one.lean.mul(one.gx).add(two.lean.mul(two.gx.mul(0.6).add(two.gy.mul(0.8)))) as any, leanZ = one.lean.mul(one.gy).add(two.lean.mul(two.gx.mul(0.8).sub(two.gy.mul(0.6)))) as any;
  const film = smoothstep(0.46, 0.6, mid.g.mul(0.62).add(big.r.mul(0.34)).add(small.g.mul(0.16))).mul(depth.oneMinus().mul(0.75).add(slope.mul(0.25))) as any, clot = smoothstep(0.58, 0.7, mid.b.mul(0.6).add(small.r.mul(0.42))).mul(slope) as any;
  let c = mix(mix(sand, vec3(0.9, 0.85, 0.72), bits), soft, slope) as any; c = mix(c, deep, depth); c = mix(c, c.mul((mix as any)(vec3(0.62, 0.78, 0.5), vec3(0.86, 0.74, 0.48), smoothstep(0.3, 0.75, big.g.add(wide.mul(0.3))))), thin.mul(0.75));
  const old = mix(vec3(0.03, 0.045, 0.026), vec3(0.058, 0.044, 0.024), smoothstep(0.35, 0.7, big.g.add(wide.mul(0.25)))), young = mix(vec3(0.07, 0.092, 0.036), vec3(0.118, 0.093, 0.038), smoothstep(0.3, 0.7, mid.a)); c = mix(c, mix(old, young, smoothstep(0.3, 0.75, b.a.mul(0.5).add(coarse.a.mul(0.5)))), mat.mul(0.9)); c = mix(c, vec3(0.2, 0.17, 0.075), crease.mul(0.35)); c = c.mul(lip.mul(0.4).oneMinus()); c = mix(c, vec3(0.1, 0.07, 0.04), crumb.mul(0.45)); c = c.mul(low.mul(0.42).oneMinus()).mul(wall.mul(0.75).add(1)); c = c.mul(mix(float(1), hollow(a.b, 1.1).mul(hollow(coarse.b, 1)), depth.mul(0.75).add(0.25))); c = mix(c, vec3(0.2, 0.25, 0.095).mul(a.a.mul(0.9).add(0.5)), film.mul(0.8)); c = mix(c, vec3(0.34, 0.2, 0.115).mul(a.a.add(0.5)), clot.mul(0.5)); const near = (patch.at as any); const sunny = smoothstep(near.z, near.z.mul(0.55), p.sub(near.xy).length().add(mid.r.sub(0.5).mul(16))).mul(patch.glow as any) as any; m.colorNode = vec4(mix(c, vec3(0.16, 0.14, 0.1), dug.mul(0.75)).mul(sunny.mul((vec3 as any)(2.9, 2.6, 1.7)).add(1)), 1); m.roughnessNode = float(0.93).sub(mat.mul(0.16)); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(mix(float(1.0), float(0.95), depth)).add(b.xy.sub(0.5).yx.mul(mix(float(0.95), float(0.9), depth))).add(coarse.xy.sub(0.5).mul(depth).mul(mix(float(1.5), float(0.95), mat))).add((vec2 as any)(leanX, leanZ).mul(-0.62)) as any; m.normalNode = (cameraViewMatrix as any).mul(vec4((normalWorldGeometry as any).add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const BAY_FLOOR: Floor = { size: 300, cells: 460, deep: 0.8, heap: 0.4, height: bed, material: limeMud, span: 3200, coarse: 15 };

/** Lengths in cm. That of Squatinactis was not found, and is our guess. */
const FOLK: Species[] = [
  { id: 'harpagofututor', style: 'zip', length: [11, 16.5], count: 9, high: [4, 16], pace: 9, kick: 14, beat: 1.8, side: 0 },
  { id: 'allenypterus', style: 'zip', length: [11, 15], count: 9, high: [10, 34], pace: 7, kick: 9, beat: 2.2, side: 0 },
  { id: 'belantsea', style: 'zip', length: [19, 25], count: 4, high: [12, 26], pace: 8, kick: 11, beat: 2.6, side: 0 },
  { id: 'echinochimaera', style: 'zip', length: [11, 15], count: 6, high: [7, 20], pace: 7, kick: 9, beat: 2.4, side: 0 },
  { id: 'squatinactis', style: 'zip', length: [64, 76], count: 2, high: [5, 9], pace: 11, kick: 12, beat: 2.4, side: 0 },
  { id: 'falcatusmale', style: 'zip', length: [25, 29], count: 4, high: [34, 64], pace: 20, kick: 22, beat: 2, side: 0 },
];
const DIETS: Record<string, Diet> = { harpagofututor: { lasts: 75, fills: 18, range: 70, wakes: 220, rests: 12 }, allenypterus: { lasts: 80, fills: 16, range: 80, wakes: 220, rests: 12 }, belantsea: { lasts: 80, fills: 22, range: 90, wakes: 240, rests: 14 }, echinochimaera: { lasts: 75, fills: 18, range: 70, wakes: 220, rests: 12 }, squatinactis: { lasts: 90, fills: 26, range: 120, wakes: 260, rests: 24 } };
const BAYFOLK: Folk = { species: FOLK, diets: DIETS, flock: gulchFlock, dim: () => 0.5 }, slim: Bulk = { front: 0.46, back: 0.42, wide: 0.05, tall: 0.07 }, BULKS: Record<string, Bulk> = { harpagofututor: slim, allenypterus: { front: 0.46, back: 0.42, wide: 0.06, tall: 0.12 }, belantsea: { front: 0.44, back: 0.4, wide: 0.07, tall: 0.17 }, echinochimaera: { front: 0.44, back: 0.4, wide: 0.07, tall: 0.14 }, squatinactis: { front: 0.45, back: 0.1, wide: 0.24, tall: 0.05 }, falcatusmale: slim, kalops: { front: 0.45, back: 0.42, wide: 0.06, tall: 0.09 } };
/** Whom each hunter takes besides the player. Shrimp-like animals and small relatives of sharks were found in Thrinacodus; the meals of Stethacanthus are our guess. */
const MENU = { stethacanthus: ['allenypterus', 'kalops'], thrinacodus: ['harpagofututor', 'allenypterus'] } as const; export type HunterId = keyof typeof MENU;

/** The player, as the hunters of the bay know it: `cover` is the shade of a raft, `among` is how far it is inside a stand of sponges. */
export interface Quarry extends Target { open: boolean; among: number }
type P = { x: number; y: number; z: number }; type Prey = { at: Dweller; fish?: undefined } | { at: Fish; fish: true };
interface Hunter { id: HunterId; mind: Prowler; slot: number; local: Local; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Prey | null; meal: { prey: Prey; left: number } | null; look: number; bay: Bay; high: number }
export type News = { what: Event | 'seen' | 'left' | 'balk' | 'lunge' | 'caught'; who: HunterId; at?: P };
const OFF = 24, PATIENCE = 30;

/** Everybody in the bay, whoever is being played. */
export class GulchCompany implements Company {
  readonly root = new THREE.Group(); readonly milk = new Milk(); readonly rafts: Rafts; readonly shoals: Shoals; readonly small: Dwellers; readonly hunters: Hunter[] = []; readonly news: News[] = []; readonly told: Told[] = []; readonly tipped: Raft[] = [];
  quarry: Quarry | null = null; me: { speed: number; lurk: Raft | null; wary: number } = { speed: 0, lurk: null, wary: 50 }; scale = 1; /** Whether the weather goes on. */ running = true; /** A patch of sunlight between clouds, in which males show themselves off. */ sun: { x: number; z: number; r: number; glow: number } | null = null; readonly stands: Thicket[]; sponges: readonly Sponge[] = []; /** Hunters that leave the player alone, such as others of its own kind. */ readonly peace = new Set<HunterId>(); private ground: Terrain; private art: Record<HunterId, Flock>; private fishArt: Flock; private shrimps: Flock; private weed: Weed; private dust: Dust; private near = uniform(2); private clock = 0; private at = new THREE.Vector3(); private low: boolean; private bay: Bay; private crumbs: (P & { vx: number; vy: number; vz: number; left: number; r: number })[] = [];
  /** Everything that grows on the floor, for the last picture of a life. */ plants: readonly { x: number; z: number; size: number }[] = [];
  /** Which way a dying animal drifts, so that it comes to rest on open mud `far` from here and no weed hides it. */
  openWay(p: { x: number; z: number }, far: number, yaw: number): number {
    const near = [...this.plants, ...this.sponges.map((s) => ({ x: s.x, z: s.z, size: s.h }))].filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < far + 50); let best = yaw, most = -1e9;
    for (let i = 0; i < 36; i++) { const a = yaw + (i / 36) * 6.2832, x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far; let room = 30; for (const s of near) room = Math.min(room, Math.hypot(s.x - x, s.z - z) - s.size * 0.5); room -= Math.max(0, Math.hypot(x, z) - GULCH * 0.9) + Math.min(i, 36 - i) * 0.1; if (room > most) { most = room; best = a; } } return best;
  }
  constructor(terrain: Terrain, solids: Solids, stands: Thicket[], low: boolean) {
    this.ground = terrain; this.stands = stands; this.low = low; this.bay = { thickets: stands, colonies: [] }; this.rafts = new Rafts(low ? 9 : 11, low ? 11 : 14); this.shoals = new Shoals(2, low ? 8 : 10); this.small = new Dwellers(terrain, solids, low ? 0.42 : 0.9, low ? 0.72 : 1, rng(326), BAYFOLK); this.weed = new Weed(this.rafts.list.length, low);
    const big = low ? 0.6 : 1.3; this.art = { stethacanthus: gulchFlock('stethacanthus', 2, big), thrinacodus: gulchFlock('thrinacodus', 1, big) }; this.fishArt = gulchFlock('kalops', this.shoals.fish.length, low ? 0.45 : 0.9); this.shrimps = gulchFlock('shrimp', this.rafts.list.reduce((n, r) => n + r.list.length, 0), low ? 0.35 : 0.7); this.shrimps.room = 0.3;
    for (let i = 0; i < this.shrimps.count; i++) this.shrimps.exact.add(i); for (const f of Object.values(this.art)) f.room = 0.2;
    const add = (id: HunterId, how: Build, slot: number, size = 1) => this.hunters.push({ id, mind: new Prowler({ ...how, length: how.length * size }), slot, local: { id, x: 0, y: -9999, z: 0, length: how.length * size }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, look: 0, bay: { thickets: [], colonies: [] }, high: 0 }); add('stethacanthus', STETHACANTHUS, 0); add('stethacanthus', STETHACANTHUS, 1, 0.86); add('thrinacodus', THRINACODUS, 0);
    this.dust = new Dust(low ? 300 : 700, { near: this.near, soft: 0 }); this.root.add(this.small.root, this.weed.group, this.fishArt.mesh, this.shrimps.mesh, this.dust.mesh, ...Object.values(this.art).map((f) => f.mesh));
  }
  /** Whether something solid lies just ahead of a fish, and to which side it can turn. */
  blocked = (p: P): number => { for (const s of this.sponges) { const x = s.x - p.x, z = s.z - p.z; if (x * x + z * z < 30 && p.y < this.ground.height(s.x, s.z) + s.h) return (s.tone > 0.5 ? 1 : -1); } return 0; };
  private floor = (x: number, z: number) => this.ground.height(x, z);
  /** How far inside a stand of sponges a point is, or 0. */
  stand(p: P): number { return cover(this.bay, p, this.floor(p.x, p.z)); }
  /** What keeps a hunter of this kind from reaching somebody. */
  private sheltered(id: HunterId, p: P): number { return id === 'thrinacodus' ? 0 : Math.max(this.stand(p), this.rafts.shade(p).cover); }
  *all(): Generator<Local> { for (const t of this.small.locals()) yield t.id === 'falcatusmale' ? { id: 'falcatus', x: t.x, y: t.y, z: t.z, length: t.length } : t; for (const h of this.hunters) yield h.local; for (const f of this.shoals.fish) if (f.gone <= 0) yield { id: 'kalops', x: f.x, y: f.y, z: f.z, length: f.length }; for (const r of this.rafts.list) { yield { id: 'weed', x: r.x, y: r.y, z: r.z, length: r.r }; const s = r.list.find((o) => o.state !== 'gone'); if (s) yield { id: 'shrimp', x: s.x, y: s.y, z: s.z, length: s.length }; } }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id]);
    for (const h of this.hunters) { const m = h.mind, L = h.local.length, hot = m.mood === 'charge' || m.mood === 'lurk' || m.mood === 'windup', touches: Place[] = h.prey ? [h.prey.at] : hot && h.onMe ? [this.at] : [], thin = h.id === 'thrinacodus'; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.46, back: L * 0.4, wide: L * (thin ? 0.025 : 0.07), tall: L * (thin ? 0.03 : 0.09), touches, rooted: hot || m.mood === 'feed' }; }
  }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.at.set(x, bed(x, z) + 30, z); this.small.gather(x, z, near, far, edge); this.news.length = this.told.length = this.crumbs.length = this.tipped.length = 0; this.rafts.gather({ x, z }, far * 1.05); this.shoals.gather(this.rafts); for (const f of this.shoals.fish) f.gone = Math.hypot(f.x - x, f.z - z) < near ? 3 : 0;
    this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.off = 0; h.full = 12 + i * 9; h.waits = 0; this.bring(h, 290); });
  }
  /** Puts a hunter down out in the haze, in the part of the bay that it keeps to. */
  private bring(h: Hunter, far: number): void { let x = 0, z = 0; for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, d = far * (1 + Math.random() * 0.25); x = this.at.x + Math.cos(a) * d; z = this.at.z + Math.sin(a) * d; const q = down(x, z); if (Math.hypot(x, z) < GULCH * 0.95 && (h.id === 'stethacanthus' || (q > 0.25 && q < 0.85))) break; } this.art[h.id].moved(h.slot); h.mind.place(x, z, this.floor(x, z)); this.round(h); }
  private round(h: Hunter): void { const near = h.keen && this.quarry?.open ? 80 : 230; for (let k = 0; k < 20; k++) { const x = this.at.x + (Math.random() - 0.5) * 2 * near, z = this.at.z + (Math.random() - 0.5) * 2 * near, q = down(x, z); if (Math.hypot(x, z) < GULCH * 0.9 && (h.id === 'stethacanthus' || (q > 0.2 && q < 0.9) || k > 15)) { h.mind.goal = { x, z }; return; } } }
  private drop(h: Hunter): void { if (h.meal) { h.meal.prey.at.held = false; h.meal = null; } h.prey = null; h.onMe = false; }
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); }
  /** All of them turn to others for a while, after one has bitten the player. */
  dismiss(): void { for (const h of this.hunters) if (h.keen) this.leave(h, 20); }
  /** The player's mouth shuts here. */
  catchFish(m: P, reach: number): Fish | null { let best: Fish | null = null, d = reach; for (const f of this.shoals.fish) { if (f.gone > 0 || f.held) continue; const k = Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) - f.length * 0.3; if (k < d) { d = k; best = f; } } if (best) { best.gone = 22 + Math.random() * 10; this.shoals.scare(best.school, m); } return best; }

  private hunt(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length, eel = h.id === 'thrinacodus', me = this.quarry, d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 1e9, hidden = me ? (eel ? 0 : Math.max(me.cover, me.among)) : 0, milky = this.milk.phase === 'sink' && this.milk.low < m.y + 40 && this.milk.top > m.y - 10, high = eel && !!me && me.y - this.floor(me.x, me.z) > LOWDOWN * (h.onMe ? 1.15 : 0.8), fair = !!me && me.open && !high, mine = fair && !this.peace.has(h.id) && h.keen && !milky && this.milk.phase !== 'sink' && !this.hunters.some((o) => o !== h && o.onMe) && h.full <= 0 && !h.meal;
    if (Math.hypot(m.x - this.at.x, m.z - this.at.z) > 450 && !h.meal) { this.drop(h); this.bring(h, 350); } h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    const bay = eel ? h.bay : shelters(this.stands, this.rafts, m.y, this.floor, h.bay);
    if (h.meal) { const M = h.meal, q = m.mouth, share = clamp(M.left / 3, 0.1, 1), yaw = m.yaw + 1.4 + 0.25 * Math.sin(this.clock * 9) * Math.max(0, Math.sin(this.clock * 1.3)); M.left -= dt; if (M.prey.fish) { M.prey.at.held = true; Object.assign(M.prey.at, { x: q.x, y: q.y, z: q.z, yaw }); } else this.small.hold(M.prey.at, q, share, yaw); if (Math.random() < dt * 5) this.spill(q, 1, 0.3); if (M.left <= 0) { M.prey.at.held = false; if (M.prey.fish) M.prey.at.gone = 20; else this.small.take(M.prey.at); h.meal = null; h.full = 16 + Math.random() * 14; h.keen = true; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0 && m.mood === 'cruise') { h.waits += dt; if (mine && d < m.how.sight * mode.sight && hidden < 1) { h.onMe = true; h.waits = 0; this.news.push({ what: 'seen', who: h.id, at: m }); } else if (!mine || h.waits > PATIENCE) { if ((h.look -= dt) < 0) { h.look = 0.3; h.prey = this.pick(h); } } }
    if (h.onMe && (!fair || milky)) { if ((high || milky) && m.mood !== 'charge') { this.news.push({ what: 'balk', who: h.id }); this.leave(h, 14); m.flee(me!, 0.8); } else if (!me?.open) { h.onMe = false; m.calm(); } } if (milky && h.prey) { h.prey = null; m.calm(); }
    if (h.prey && (h.prey.at.gone > 0 || h.prey.at.held)) h.prey = null; const t = h.prey?.at; if (m.mood === 'cruise' && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < L * 1.4) this.round(h);
    // The milky water drives the hunters up over it as well.
    const roof = milky || (this.milk.phase === 'settle' && this.milk.thick > 8) ? (x: number, z: number) => Math.max(this.floor(x, z), Math.min(this.milk.top, SURFACE - 22) - m.how.high[0] * 0.8) : this.floor;
    const target: Target | null = h.onMe ? { ...me!, cover: hidden } : t ? { x: t.x, y: t.y, z: t.z, length: t.length, cover: this.sheltered(h.id, t) } : null, was = m.mood, event = m.update(dt, m.mood === 'feed' || m.mood === 'flee' ? null : target, bay, roof, h.onMe ? Math.max(mode.sight, 0.4) : 1); m.y = Math.min(m.y, SURFACE - 13); if (h.onMe && event) this.news.push({ what: event, who: h.id, at: m }); if (h.onMe && m.mood === 'windup' && was !== 'windup') this.news.push({ what: 'lunge', who: h.id, at: m });
    if (h.onMe) { if (event === 'quit') { this.leave(h); this.news.push({ what: 'left', who: h.id }); } } else if (target && h.prey) { const q = m.mouth, near = m.mood === 'charge' ? this.grab(h, q, L * 0.06 + 3) : null; if (event === 'bite' || near) { const f = near ?? h.prey; h.meal = { prey: f, left: 4 }; f.at.held = true; m.feed(4.5); h.prey = null; this.spill(q, 5, 0.5); this.news.push({ what: 'caught', who: h.id, at: m }); } else if (event === 'quit' || event === 'miss') { h.prey = null; h.full = 3 + Math.random() * 4; m.calm(); } }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); this.art[h.id].set(h.slot, m, L, m.yaw, m.pitch, m.phase, 0.5 + 0.6 * clamp((m.speed / m.how.charge) * 1.4), m.jaw, clamp(m.turn * 0.24, -0.4, 0.4), -clamp(m.turn * 0.22, -0.4, 0.4));
  }
  private *prey(id: HunterId): Generator<Prey> { const menu = MENU[id] as readonly string[]; for (const t of this.small.list) if (t.gone <= 0 && !t.held && menu.includes(t.id)) yield { at: t }; if (menu.includes('kalops')) for (const f of this.shoals.fish) if (f.gone <= 0 && !f.held) yield { at: f, fish: true }; }
  private grab(h: Hunter, q: P, reach: number): Prey | null { for (const p of this.prey(h.id)) if (Math.hypot(p.at.x - q.x, p.at.y - q.y, p.at.z - q.z) < reach + p.at.length * 0.3) return p; return null; }
  private pick(h: Hunter): Prey | null { const m = h.mind; let best: Prey | null = null, d = m.how.sight * 0.9; for (const p of this.prey(h.id)) { const k = Math.hypot(p.at.x - m.x, p.at.z - m.z); if (k < d && this.sheltered(h.id, p.at) < 2) { d = k; best = p; } } return best; }
  /** How close something is to biting the player, 0 to 1, and where it is. */
  get threat(): { level: number; at: P } { let level = 0, at: P = this.at; for (const h of this.hunters) if (h.onMe && h.mind.level > level) { level = h.mind.level; at = h.mind; } return { level, at }; }

  /** Crumbs in the water. */
  spill(at: P, count: number, r: number): void { for (let i = 0; i < count; i++) { if (this.crumbs.length > 70) this.crumbs.shift(); this.crumbs.push({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 16, vy: Math.random() * 9, vz: (Math.random() - 0.5) * 16, left: 2.5 + Math.random() * 2.5, r: r * (0.6 + Math.random() * 0.8) }); } }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.at.copy(me); const M = this.milk; if (this.running) { const n = M.update(dt); if (n) this.told.push(n); } const there = M.phase === 'sink' || (M.phase === 'settle' && M.thick > 1); layer.at.value = there ? M.top : -1e5; layer.from.value = there ? M.low : -2e5; layer.veil.value = M.veil; this.near.value = 1.4 * this.scale;
    const big = this.hunters.map((h): Danger => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: h.mind.speed, reach: h.local.length * (h.mind.mood === 'charge' ? 0.7 : 0.5) })); this.small.update(dt, me, [...dangers, ...big], near, far, edge);
    // Whoever feels the milky water coming rises through it, and sinks back when it has passed.
    if (M.phase === 'sink') for (const t of this.small.list) { if (t.gone > 0 || t.held) continue; const f = this.floor(t.x, t.z); if (M.low < t.y + 34 && M.top > t.y - 6) { t.high = Math.min(M.top + 12, SURFACE - 16) - f; t.timer = Math.max(t.timer, 0.6); t.fear = Math.max(t.fear, 0.25); } }
    for (const r of this.rafts.list) if (there && M.inside({ y: r.y - hangs(r) * 0.6 }) > 0) { r.dazed = 14; r.fright = 0; }
    const tipped = this.rafts.update(dt, { x: me.x, y: me.y, z: me.z, speed: this.quarry ? this.me.speed : 0 }, far); if (tipped) this.tipped.push(tipped); this.shoals.update(dt, { x: me.x, y: me.y, z: me.z, wary: this.me.wary, lurk: this.me.lurk }, this.rafts, this.floor, this.hunters.filter((h) => h.id === 'stethacanthus').map((h) => h.mind)); for (const h of this.hunters) this.hunt(dt, h); this.draw(dt);
  }
  private draw(dt: number): void {
    const me = this.at, M = this.milk; this.weed.update(this.rafts, me); let n = 0; const ill = (p: P) => clamp(M.inside(p) / 8);
    this.shoals.fish.forEach((f, i) => this.fishArt.set(i, f, f.gone > 0 ? 0 : f.length, f.yaw, f.pitch, f.phase, 0.5 + 0.6 * clamp(f.speed / 70), 0.05, clamp(f.turn * 0.1, -0.3, 0.3), -clamp(f.turn * 0.1, -0.35, 0.35)));
    // Only the shrimps near enough to be seen go to the graphics card, packed one after the other.
    for (const r of this.rafts.list) { if (Math.hypot(r.x - me.x, r.z - me.z) > 250 + r.r) continue; for (const s of r.list) { if (s.state === 'gone') continue; const on = s.state === 'on', w = this.clock * 1.6 + s.seed * 5, lax = r.dazed > 0 ? 1 : 0; this.shrimps.set(n++, s, s.length, s.yaw + r.yaw * (on ? 1 : 0) + 0.3 * Math.sin(w * 0.4), on ? 0.25 * Math.sin(w * 0.5) - lax * 0.9 : 0.1, w * (on ? 1.1 - lax * 0.8 : 5), on ? 0.25 - 0.18 * lax : 0.9, s.snap, 0, (on ? 2.6 + 0.3 * Math.sin(s.seed * 7) : 0) - lax * 0.8); } } const g = this.shrimps.mesh.geometry as THREE.InstancedBufferGeometry; g.instanceCount = Math.max(1, n); this.shrimps.mesh.visible = n > 0;
    for (let i = this.crumbs.length - 1; i >= 0; i--) { const c = this.crumbs[i]; if ((c.left -= dt) <= 0) { this.crumbs.splice(i, 1); continue; } const k = Math.exp(-2 * dt); c.vx *= k; c.vz *= k; c.vy = c.vy * k - 3 * dt; c.x += c.vx * dt; c.y = Math.max(this.floor(c.x, c.z) + 0.2, c.y + c.vy * dt); c.z += c.vz * dt; this.dust.add(c.x, c.y, c.z, c.r, [0.8, 0.62, 0.34], clamp(c.left)); }
    // Flakes hang in the milky water, and a few trail out of its underside before it arrives.
    if (M.phase === 'sink' || (M.phase === 'settle' && M.thick > 4)) { const many = this.low ? 130 : 320, mine = ill(me); for (let i = 0; i < many; i++) { const a = i * 2.4, d = 14 + ((i * 37.7) % 210), u = (i * 0.618 + this.clock * 0.03) % 1, x = Math.round(me.x / 40) * 40 + Math.cos(a) * d, z = Math.round(me.z / 40) * 40 + Math.sin(a) * d, y = lerp(M.low - 9, M.top + 2, u), e = smooth(0, 0.18, u) * smooth(1, 0.9, u); this.dust.add(x + 4 * Math.sin(this.clock * 0.5 + i), y, z, (i % 5 ? 0.7 : 5 + (i % 7)) * (1 + mine * 0.4), [0.74, 0.7, 0.55], (i % 5 ? 0.7 : 0.13) * e); } } if (this.sun) { const S = this.sun; for (let i = 0; i < (this.low ? 50 : 110); i++) { const a = i * 2.4 + this.clock * 0.02, d = S.r * 0.9 * Math.sqrt((i * 0.618) % 1), y = lerp(-60, 70, (i * 0.381 + this.clock * 0.004) % 1); this.dust.add(S.x + Math.cos(a) * d, y, S.z + Math.sin(a) * d, 0.22, [1, 0.96, 0.7], 0.5 * S.glow * (0.5 + 0.5 * Math.sin(this.clock * 1.4 + i))); } } this.dust.send();
  }
}

/** A shaft of sunlight, one unit wide, that reaches from the surface down to the mud. */
function sunbeam(): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), w = positionWorld as any, g = positionGeometry as any, a = g.x.atan(g.z) as any, face = (normalView as any).dot(positionViewDirection).abs() as any, rays = sin(a.mul(9).add(time.mul(0.21))).mul(sin(a.mul(23).sub(time.mul(0.13)))).mul(0.26).add(0.62) as any;
  m.colorNode = vec4(vec3(0.85, 1, 0.72).mul(rays).mul(face.pow(1.6)).mul(smoothstep(LOW - 14, 70, w.y).mul(0.85).add(0.15)).mul(patch.glow as any).mul(0.085), 1); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1, SURFACE - LOW + 20, 48, 1, true).translate(0, (SURFACE + LOW) / 2 - 8, 0), m); o.frustumCulled = false; o.renderOrder = 3; return o;
}

export function buildBay(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: GulchCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; overcast: number } } {
  const group = new THREE.Group(), low = density < 1, { stands, sponges } = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(79), trees = new Sponges(sponges, size, low), garden = new Garden(terrain); group.add(trees.group, garden.group);
  for (const s of sponges) { const y = bed(s.x, s.z), lumps: number[] = []; for (const [h, r] of [[0.1, 0.085], [0.28, 0.07], [0.45, 0.1], [0.62, 0.15], [0.8, 0.16]]) lumps.push(s.x, y + s.h * h, s.z, Math.max(1.2, s.h * r * 0.72)); solids.add(s.x, s.z, lumps); }
  const fine = low ? 0.6 : 1, in_ = (x: number, z: number) => Math.hypot(x, z) < GULCH + 120, clear = (x: number, z: number) => in_(x, z) && sponges.every((s) => Math.abs(s.x - x) > 7 || Math.abs(s.z - z) > 7), zone = (from: number, to: number, tries = 1) => (r: () => number): [number, number] | null => { void tries; const a = r() * 6.283, d = Math.sqrt(r()) * (GULCH + 60), x = Math.cos(a) * d, z = Math.sin(a) * d, q = down(x, z); return q >= from && q <= to ? [x, z] : null; };
  // It grows in meadows with bare sand between them, tall in the middle and low at the rim.
  const lush = (x: number, z: number, k: number) => Math.sin(x / 41 + k + 1.4 * Math.sin(z / 57 + k)) * Math.sin(z / 37 + 1.5 * Math.sin(x / 49 - k)) + 0.25 * Math.sin(x / 13 + z / 17), meadow = (from: number, to: number, k: number) => { const at = zone(from, to); return (r: () => number): [number, number] | null => { const c = at(r); return c && lush(c[0], c[1], k) > 0.16 - 0.5 * r() ** 5 ? c : null; }; }, tall = (spots: Spot[], k: number): Spot[] => { for (const s of spots) s.size *= lerp(0.55, 1.35, smooth(0, 0.75, lush(s.x, s.z, k))); return spots; };
  // Small green algae like bottle brushes in the sunlit shallows, and threads of others all the way down the slope.
  garden.add([1, 4, 9].map((s) => shaped(brushweed(new Kit(low ? 0.55 : 0.8), s))), rooted([0.44, 0.4, 0.28], 1, 7), low ? 130 : 330, tall(beds(31, { clumps: 300, each: [3, 24], apart: 13, size: [4, 14], at: meadow(0, 0.3, 0.7), ok: clear, mostly: 1.3, tilt: 0.45 }), 0.7), { shadow: !low }).add([2, 5].map((s) => shaped(threadweed(new Kit(fine), s))), rooted([0.38, 0.35, 0.24], 1, 7, false, true), low ? 110 : 270, tall(beds(32, { clumps: 290, each: [2, 16], apart: 13, size: [5, 16], at: meadow(0.1, 0.75, 2.9), ok: clear, mostly: 1.4 }), 2.9), { shadow: !low });
  // Among the sponges and at their feet: spiny brachiopods, clams, conulariids, and beside them bryozoans and a few sea lilies. The open mud of the basin has none of them.
  const feet = (near: number, far: number) => (r: () => number): [number, number] | null => { const s = sponges[Math.floor(r() * sponges.length)], a = r() * 6.283, d = lerp(near, far, r()); return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d]; }, off = (gap: number) => (x: number, z: number) => in_(x, z) && sponges.every((s) => Math.hypot(s.x - x, s.z - z) > gap), edge = (r: () => number): [number, number] | null => { const t = stands[Math.floor(r() * stands.length)], a = r() * 6.283, d = t.r + lerp(-4, 14, r()); return [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d]; }, hard = rooted([0.42, 0.38, 0.27], 0, 6), limp = rooted([0.42, 0.38, 0.27], 0.5, 8);
  garden.add([3, 8].map((s) => shaped(spinyshells(new Kit(fine), s))), hard, low ? 60 : 130, beds(41, { clumps: 300, each: [2, 5], apart: 7, size: [3, 7.5], at: feet(3, 13), ok: off(2.6), mostly: 1.4 }), { shadow: !low, far: 0.7, id: 'spinyshells' }).add([2, 6].map((s) => shaped(clams(new Kit(fine), s))), hard, low ? 44 : 100, beds(42, { clumps: 210, each: [1, 4], apart: 8, size: [4, 9], at: feet(3, 18), ok: off(2.8), mostly: 1.3 }), { shadow: !low, far: 0.7 })
    .add([4].map((s) => shaped(conulariids(new Kit(fine), s))), hard, low ? 24 : 60, beds(43, { clumps: 120, each: [1, 3], apart: 6, size: [5, 10], at: feet(3, 9), ok: off(2.4), mostly: 1 }), { shadow: !low, far: 0.8 }).add([5, 9].map((s) => shaped(twigbush(new Kit(fine), s))), hard, low ? 46 : 100, beds(44, { clumps: 130, each: [2, 5], apart: 11, size: [4, 11], at: edge, ok: off(3.4), mostly: 1.5 }), { shadow: !low, far: 0.9 })
    .add([7].map((s) => shaped(stalklily(new Kit(low ? 0.55 : 0.8), s))), limp, low ? 16 : 40, beds(45, { clumps: 46, each: [2, 5], apart: 12, size: [10, 19], at: edge, ok: off(4), mostly: 1 }), { shadow: !low });
  // Broken shells and pebbles, thick in the shallows and rare in the basin.
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); const valve = new Kit(0.7); valve.surface(8, 20, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u, rib = 1 + 0.035 * Math.sin(a * 18) * u; return [Math.sin(a) * 0.52 * r * rib, 0.17 * Math.sqrt(Math.max(0, 1 - r ** 2.4)) + 0.02, Math.cos(a) * 0.42 * r * rib]; }, { color: (u, v) => { const n = 0.72 + 0.28 * Math.sin(u * 24 + Math.sin(v * 6.28)); return [0.74 * n, 0.66 * n, 0.52 * n]; } });
  const stone = new Kit(0.7); stone.surface(10, 16, (u, v) => { const a = v * 6.2832, e = u * Math.PI, w = 1 + 0.1 * Math.sin(a * 2 + e * 3) + 0.05 * Math.sin(e * 5 + a * 3); return [Math.sin(e) * Math.cos(a) * 0.5 * w, 0.06 + Math.cos(e) * 0.26 * w, Math.sin(e) * Math.sin(a) * 0.4 * w]; }, { color: (u, v) => { const n = 0.75 + 0.25 * Math.sin(u * 17) * Math.sin(v * 31); return [0.5 * n, 0.45 * n, 0.33 * n]; } }); const twig = new Kit(0.6); twig.tube([[0, 0.05, -0.5], [0.06, 0.08, -0.1], [-0.02, 0.06, 0.2], [0.07, 0.1, 0.5]], (t) => 0.085 * Math.sqrt(clamp(1 - Math.abs(t * 2 - 1) ** 6)) + 0.004, { color: [0.27, 0.19, 0.105] }, 9, 7); twig.tube([[0.03, 0.06, 0.02], [0.18, 0.1, 0.16], [0.24, 0.14, 0.34]], (t) => 0.06 * Math.sqrt(1.02 - t ** 5), { color: [0.3, 0.215, 0.12] }, 7, 6);
  const thickly = (x: number, z: number): boolean => { const n = Math.sin(x / 31 + 1.7 * Math.sin(z / 47)) * Math.sin(z / 27 + 1.3 * Math.sin(x / 39)); return rand() < 0.22 + 0.9 * smooth(0.05, 0.6, n); };
  const strew = (count: number, big: () => number, thick: (q: number) => number): Spot[] => { const out: Spot[] = []; for (let i = 0; i < count * 12 && out.length < count; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * (GULCH + 90), x = Math.cos(a) * d, z = Math.sin(a) * d; if (rand() > thick(down(x, z))) continue; const s = big(); if (!thickly(x, z)) continue; out.push({ x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.5, sink: s * 0.05 }); } return out; }, shore = (q: number) => lerp(1, 0.16, smooth(0.1, 0.85, q)), slope = (q: number) => smooth(0.15, 0.4, q) * lerp(1, 0.55, smooth(0.7, 0.95, q)), deep = (q: number) => smooth(0.62, 0.95, q);
  const things = [new Lying(terrain, plain(valve), skin, low ? 190 : 420, strew(5200, () => 1 + rand() ** 2 * 3.4, shore), !low), new Lying(terrain, plain(stone), skin, low ? 130 : 280, strew(3000, () => 0.9 + rand() ** 3 * 6, shore), !low), new Lying(terrain, plain(twig), skin, low ? 90 : 200, strew(1700, () => 2.5 + rand() ** 2 * 6, slope), !low)]; 
  // The basin has nothing that is rooted in its mud, but much that lies on it: tangles of algae, scraps of their film, and the mouths of burrows.
  things.push(...[3, 8].map((n) => new Lying(terrain, plain(litter(new Kit(fine), n)), skin, low ? 60 : 130, strew(1100, () => 5 + rand() ** 2 * 10, deep), !low)), ...[5, 11].map((n) => new Lying(terrain, plain(flake(new Kit(fine), n)), skin, low ? 45 : 110, strew(900, () => 3 + rand() ** 2 * 9, deep), !low)), new Lying(terrain, plain(burrow(new Kit(fine), 4)), skin, low ? 26 : 70, strew(620, () => 7 + rand() ** 2 * 10, (q) => smooth(0.45, 0.8, q)), !low));
  // Starfish on the slope and the mud.
  things.push(new Lying(terrain, plain(starfish(new Kit(fine), 3)), skin, low ? 14 : 36, strew(150, () => 7 + rand() * 6, (q) => smooth(0.2, 0.5, q) * 0.9), !low)); garden.note('starfish', things[things.length - 1].spots); for (const t of things) { t.every = 24; t.flat = true; group.add(t.mesh); }
  const beam = sunbeam(); group.add(beam); let sunny = 0;
  const lid = ceiling(size); lid.position.y = SURFACE; group.add(lid); garden.note('arborispongia', sponges.map((s) => ({ x: s.x, z: s.z, size: s.h, yaw: 0, tilt: 0, sink: 0 }))); const company = new GulchCompany(terrain, solids, stands, low), M = company.milk; company.sponges = sponges; company.plants = garden.grown; let inside = 0, roar = 0;
  let clouds = 0; const cloudy = () => (clouds += ((company.sun ? 1 : 0) - clouds) * 0.02);
  return { group, obstacles, solids, company, garden,
    update(eye, me) { company.scale = me.scale; seen.at.value.copy(me.position); seen.wide.value = Math.min(6, 1.3 * Math.pow(Math.max(0.4, me.scale), 0.85) + 0.35); trees.update(eye, me.position, seen.wide.value); garden.update(eye, me, low ? 170 : 250); for (const t of things) t.update(eye, low ? 180 : 270); const S = company.sun; sunny = S ? S.glow : Math.max(0, sunny - 0.03); if (S) { patch.at.value.set(S.x, S.z, S.r); beam.position.set(S.x, 0, S.z); beam.scale.set(S.r, 1, S.r); } patch.glow.value = sunny; beam.visible = sunny > 0.02; lid.position.x = eye.x; lid.position.z = eye.z; lid.visible = eye.y < SURFACE - 0.5; inside = smooth(-4, 6, M.inside(eye)); roar = M.rain * clamp(0.35 + me.position.y / 130, 0.25, 0.9) + inside * 0.2; },
    weather: () => ({ murk: 0, dark: M.rain * 0.3 + inside * 0.2 + cloudy() * 0.16, roar, x: 0, z: -4, overcast: Math.max(M.rain * 0.85, cloudy() * 0.4) }) };
}
export { START };
