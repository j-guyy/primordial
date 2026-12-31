import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng } from '../core/noise.ts';
import { herefordshireFlock, herefordshireKit } from '../creature/herefordshire.ts';
import { STAND } from '../creature/herefordshire-parts.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import type { Diet } from '../game/needs.ts';
import { among, bed, closestPatch, FLASH, Hanger, layOut, REEF, START, Stir, type Game, type Reef, type Told } from '../game/stir.ts';
import type { Body } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { Corals, lookThrough, seen } from './coral.ts';
import { Dwellers, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { beds, Garden, rooted, shaped, stalklily } from './garden.ts';
import { shine, Sparks } from './glow.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Climate } from './water.ts';

/** Deep, dark blue, and never quite black. Whatever light there is comes from the water itself. */
export const NIGHT: Climate = {
  below: [0.0007, 0.0019, 0.0046], level: [0.0017, 0.0052, 0.0125], above: [0.0042, 0.0135, 0.031], haze: 0.0075, absorb: [1.6, 0.95, 0.8], glow: 0.1, sun: 0xc4d4f2, sunlight: 0.085, sky: 0x9db4d2, bounce: 0x2a2c33, skylight: 0.06, fill: 0.11,
  mirror: [[0.005, 0.008, 0.013], [0.012, 0.03, 0.06], [0.07, 0.17, 0.32]], exposure: 1.5, ripple: 0, shafts: 0, snow: [0.01, 0.02, 0.034], lamp: 0.22, stirred: 23,
};
/** Soft, cream-grey mud, and pale, bare limestone where the old reef comes through. */
const STRETCH = REEF * 2.2;
/** Darker mud at the foot of everything that stands on it, where little light gets in. */
function shade(): THREE.DataTexture {
  const n = 640, d = new Uint8Array(n * n).fill(255), cell = STRETCH / n, reef = layOut(), put = (x: number, z: number, r: number, reach: number, deep: number) => { const R = r + reach, a = Math.floor((x - R) / cell + n / 2), b = Math.ceil((x + R) / cell + n / 2), c = Math.floor((z - R) / cell + n / 2), e = Math.ceil((z + R) / cell + n / 2); for (let j = Math.max(0, c); j <= Math.min(n - 1, e); j++) for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) { const q = Math.hypot((i + 0.5 - n / 2) * cell - x, (j + 0.5 - n / 2) * cell - z), k = clamp((R - q) / reach); d[j * n + i] = Math.round(d[j * n + i] * (1 - deep * k * k * (3 - 2 * k))); } };
  for (const c of reef.colonies) put(c.x, c.z, c.r * 0.75, c.r * 0.6 + 3, 0.62); for (const p of reef.patches) put(p.x, p.z, p.r * 0.5, p.r * 0.6, 0.4);
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function mud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz, a = texture(grain, p.div(6.3)), b = texture(grain, p.yx.div(27).add(0.37)), c = texture(grain, p.div(143).add(0.2)), big = texture(mask, p.div(330)), mid = texture(mask, p.yx.div(47).add(0.31));
  const up = (normalWorldGeometry as any).y, dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), tone = a.a.mul(0.42).add(b.a.mul(0.36)).add(big.g.mul(0.3)), soft = mix(vec3(0.2, 0.19, 0.17), vec3(0.52, 0.49, 0.42), smoothstep(0.28, 0.9, tone)), bare = smoothstep(0.975, 0.87, up).max(smoothstep(0.58, 0.75, mid.r.add(b.a.sub(0.5).mul(0.6))).mul(0.5)), stone = mix(vec3(0.26, 0.21, 0.19), vec3(0.66, 0.58, 0.5), a.a.mul(0.6).add(mid.g.mul(0.5))), crust = smoothstep(0.55, 0.72, mid.g.add(a.a.sub(0.5).mul(0.4)));
  const foot = (texture(shade(), p.div(STRETCH).add(0.5)) as any).r, hole = smoothstep(0.8, 0.9, texture(mask, p.div(19).add(0.7)).g).mul(0.45).oneMinus();
  m.colorNode = vec4((mix(mix(soft, mix(stone, vec3(0.42, 0.24, 0.27), crust.mul(0.7)), bare), vec3(0.15, 0.14, 0.13).mul(a.a.mul(0.8).add(0.6)), dug.mul(0.8)) as any).mul(foot).mul(hole), 1); m.roughnessNode = mix(float(0.93), float(0.8), dug); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(1.05).add(b.xy.sub(0.5).yx.mul(0.85)).add(c.xy.sub(0.5).mul(0.6)); m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const REEF_FLOOR: Floor = { size: 230, cells: 460, deep: 0.8, heap: 0.4, height: bed, material: mud, span: 3200, coarse: 16 };

/** `rhamphoverritor0` is the larva of a barnacle's kin, `aquilonifer0` one without young. */
const FOLK: Species[] = [
  { id: 'rhamphoverritor0', style: 'zip', length: [2.3, 3.3], count: 17, high: [3, 13], pace: 2.2, kick: 17, beat: 2.1, side: 0 },
  { id: 'nymphatelina', style: 'zip', length: [4.6, 5.9], count: 12, high: [5, 20], pace: 5, kick: 15, beat: 1.5, side: 0 },
  { id: 'offacolus', style: 'walk', length: [3, 4.4], count: 44, high: [0, 0], pace: 5, kick: 0, beat: 2.6, side: 0, lift: STAND.offacolus },
  { id: 'kenostrychus', style: 'walk', length: [11, 16], count: 5, high: [0, 0], pace: 5, kick: 0, beat: 5, side: 0, lift: STAND.kenostrychus },
  { id: 'aquilonifer', style: 'walk', length: [8.5, 9.8], count: 3, high: [0, 0], pace: 5, kick: 0, beat: 4, side: 0, lift: STAND.aquilonifer },
  { id: 'sollasina', style: 'walk', length: [12, 15], count: 3, high: [0, 0], pace: 2.6, kick: 0, beat: 6, side: 0, lift: STAND.sollasina },
  { id: 'tanazios', style: 'walk', length: [24, 30], count: 2, high: [0, 0], pace: 9, kick: 0, beat: 5, side: 0, lift: STAND.tanazios },
  { id: 'platyceras', style: 'walk', length: [3.4, 5], count: 16, high: [0, 0], pace: 1.1, kick: 0, beat: 7, side: 0, lift: STAND.platyceras },
  // Only there for those who hunt them.
  { id: 'pauline2', style: 'zip', length: [8, 10.2], count: 9, high: [6, 22], pace: 5, kick: 17, beat: 1.7, side: 0 },
];
const DIETS: Record<string, Diet> = {
  rhamphoverritor0: { lasts: 60, fills: 10, range: 40, wakes: 200, rests: 6 }, nymphatelina: { lasts: 70, fills: 14, range: 60, wakes: 220, rests: 8 }, offacolus: { lasts: 55, fills: 12, range: 40, wakes: 190, rests: 9 }, kenostrychus: { lasts: 80, fills: 18, range: 50, wakes: 230, rests: 10 },
  aquilonifer: { lasts: 80, fills: 14, range: 60, wakes: 230, rests: 10 }, sollasina: { lasts: 90, fills: 22, range: 40, wakes: 260, rests: 10 }, tanazios: { lasts: 90, fills: 16, range: 90, wakes: 260, rests: 10 }, platyceras: { lasts: 90, fills: 30, range: 26, wakes: 260, rests: 12 }, pauline2: { lasts: 70, fills: 14, range: 60, wakes: 220, rests: 8 },
};
const REEFFOLK: Folk = { species: FOLK, diets: DIETS, flock: herefordshireFlock, dim: () => 0.5 }, PAGE: Record<string, string> = { rhamphoverritor0: 'rhamphoverritor', pauline2: 'pauline' };
const BULKS: Record<string, Bulk> = { rhamphoverritor0: { front: 0.5, back: 0.4, wide: 0.14, tall: 0.2 }, nymphatelina: { front: 0.5, back: 0.5, wide: 0.2, tall: 0.26 }, offacolus: { front: 0.5, back: 0.45, wide: 0.24, tall: 0.18 }, kenostrychus: { front: 0.5, back: 0.5, wide: 0.13, tall: 0.05 }, aquilonifer: { front: 0.5, back: 0.5, wide: 0.24, tall: 0.12 }, sollasina: { front: 0.6, back: 0.6, wide: 0.6, tall: 0.3 }, tanazios: { front: 0.5, back: 0.5, wide: 0.17, tall: 0.07 }, platyceras: { front: 0.5, back: 0.4, wide: 0.36, tall: 0.3 }, pauline2: { front: 0.5, back: 0.5, wide: 0.24, tall: 0.28 } };
/** Whom the sea spider takes besides the player. Living ones suck soft animals dry; what this one ate is not known. */
const MENU = ['rhamphoverritor0', 'nymphatelina', 'offacolus', 'kenostrychus'];

/** A crumb of food that the current has left beside the sponges. */
export interface Crumb { x: number; y: number; z: number; here: boolean; wait: number; seed: number; size: number }
/** A dead worm on the open mud. */
export interface Dead { x: number; z: number; yaw: number; left: number; whole: number; gone: number; length: number }
const EATEN = 5, PREY = 3; export const GOLD = 2;

/** Everybody at the reef, whoever is being played, and all the light that they stir up. */
export class ReefCompany implements Company {
  readonly root = new THREE.Group(); readonly small: Dwellers; readonly stir = new Stir(24); readonly hunter = new Hanger(); readonly crumbs: Crumb[] = []; readonly dead: Dead[] = []; readonly sparks: Sparks; readonly news: Told[] = []; readonly drift: { x: number; y: number; z: number; yaw: number; length: number }[] = [];
  /** The player as the hunter may find it, and what it feeds on now: crumbs, larvae or dead worms. */ me: Game | null = null; eats = 0; scale = 1; /** How bright the lens sees the player's own surroundings. */ dim = 1; lens = new THREE.Vector3();
  /** Whether seed shrimps of the kind of Pauline are about, for whoever is not one. */ paulines = false; /** Those that have gone dark, and for how long yet. */ readonly hush = new Map<any, number>(); /** Others that the life being played has brought along. */ guests: () => Iterable<Local> = () => [];
  /** Few triangles and few sparks. */ readonly low: boolean; readonly reef: Reef; private ground: Terrain; private art: Flock; private worms: Flock; private colony: Flock; private flakes: THREE.InstancedMesh; private clock = 0; private held: { t: any; left: number } | null = null; private at = new THREE.Vector3(); private rate: number; private leftover = 0;
  constructor(terrain: Terrain, solids: Solids, reef: Reef, low: boolean) {
    this.ground = terrain; this.reef = reef; this.low = low; this.rate = low ? 0.55 : 1; this.small = new Dwellers(terrain, solids, low ? 0.42 : 1, low ? 0.75 : 1, rng(430), REEFFOLK); this.root.add(this.small.root); this.sparks = new Sparks(low ? 900 : 2200); this.root.add(this.sparks.mesh);
    this.art = herefordshireFlock('haliestes', 1, low ? 1 : 1.6); this.worms = herefordshireFlock('kenostrychus', 5, low ? 0.6 : 1); this.colony = herefordshireFlock('graptolite', 5, 1); this.art.room = 0.5; this.worms.room = this.colony.room = 0.2; lookThrough(this.art.mesh.material as any); this.root.add(this.art.mesh, this.worms.mesh, this.colony.mesh);
    const heap = new Kit(0.6), some = rng(31); for (let i = 0; i < 9; i++) { const a = some() * 6.283, r = some() * 0.45, q = 0.16 + some() * 0.2, tone = 0.7 + some() * 0.5; heap.ball([Math.cos(a) * r, 0.1 + some() * 0.25, Math.sin(a) * r], [q, q * 0.55, q * 0.8], { color: [0.95 * tone, 0.62 * tone, 0.2 * tone] }, 4, 6); }
    const film = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, side: THREE.DoubleSide }), hue = (attribute('tint', 'vec4') as any).xyz; film.colorNode = vec4(hue, 1); film.emissiveNode = hue.mul(0.22); this.flakes = new THREE.InstancedMesh(plain(heap), film, 130); this.flakes.frustumCulled = false; this.flakes.count = 0; this.root.add(this.flakes);
    // Scraps lie where the current has dropped them: behind each patch of sponges and just outside it.
    const r = rng(77); reef.patches.forEach((p, i) => { for (let k = 0; k < 6; k++) { const a = (r() - 0.5) * 2.9 + 0.4 + (k > 3 ? 3.1 : 0), d = p.r * (0.92 + r() * 0.75), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (reef.colonies.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 5)) continue; this.crumbs.push({ x, y: bed(x, z) + 0.7 + r() * 1.6, z, here: true, wait: 0, seed: i * 7 + k, size: 0.62 + r() * 0.35 }); } });
    // A few lie on the open mud, on the way from where a life begins to the first sponges.
    [[31, 246], [33, 240], [36, 234]].forEach(([x, z], i) => this.crumbs.push({ x, y: bed(x, z) + 1.4, z, here: true, wait: 0, seed: 900 + i, size: 0.85 }));
    for (let i = 0; i < 5; i++) this.dead.push({ x: 0, z: 0, yaw: 0, left: 0, whole: 2, gone: 1, length: 13 }); for (let i = 0; i < 5; i++) this.drift.push({ x: 0, y: -999, z: 0, yaw: 0, length: 26 + i * 3 });
  }
  private floor = (x: number, z: number) => this.ground.height(x, z);
  /** The height at which long legs clear what stands here. */
  readonly over = (x: number, z: number): number => { let h = this.floor(x, z); for (const c of this.reef.colonies) { const d = Math.hypot(c.x - x, c.z - z) - c.r; if (d < 7) h = Math.max(h, lerp(bed(c.x, c.z) + c.h * 0.9, h, clamp(d / 7))); } return h; };
  sheltered(p: { x: number; y: number; z: number }): number { return among(this.reef, p, this.floor(p.x, p.z)); }
  *all(): Generator<Local> { for (const t of this.small.locals()) yield PAGE[t.id] ? { ...t, id: PAGE[t.id] } : t; const h = this.hunter; if (h.glow > 0.3) yield { id: 'haliestes', x: h.x, y: h.y, z: h.z, length: h.length }; for (const g of this.drift) yield { id: 'graptolite', x: g.x, y: g.y, z: g.z, length: g.length }; yield* this.guests(); }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: FOLK[t.kind].style === 'walk' }); const h = this.hunter, L = h.length;
    yield { at: h, x: h.x, y: h.y, z: h.z, yaw: h.yaw, pitch: h.pitch, front: L * 0.5, back: L * 0.4, wide: L * 0.12, tall: L * 0.1, rooted: h.after, touches: this.held ? [this.held.t] : h.mood === 'lunge' ? [this.at] : [] };
  }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.at.set(x, this.floor(x, z), z); this.small.gather(x, z, near, far, edge); this.stir.clear(); this.news.length = 0; this.free(); for (const c of this.crumbs) { c.here = true; c.wait = 0; } for (const d of this.dead) { d.left = 0; d.gone = 0.01; }
    const h = this.hunter, a = Math.random() * 6.283; h.wakes = 0; h.off = 0; h.full = 5; this.post(a, 125); this.drift.forEach((g, i) => { const b = i * 1.3 + 0.4, d = 50 + i * 26; g.x = x + Math.cos(b) * d; g.z = z + Math.sin(b) * d; g.y = this.floor(g.x, g.z) + 24 + i * 9; g.yaw = i * 2; });
  }
  /** Puts the hunter down in the dark, out of sight. */
  private post(a: number, d: number): void { const h = this.hunter; let x = this.at.x + Math.cos(a) * d, z = this.at.z + Math.sin(a) * d; const r = Math.hypot(x, z); if (r > REEF * 0.9) { x *= (REEF * 0.85) / r; z *= (REEF * 0.85) / r; } this.art.moved(0); h.place(x, this.over(x, z) + h.length * 1.3 + 5, z); }
  private free(): void { if (this.held) { this.held.t.held = false; this.held = null; } }
  /** Another size of hunter for another size of player. It only changes while nobody can see it. */
  grow(length: number): void { const h = this.hunter; if (Math.abs(h.length - length) < 0.1 || h.after || h.mood === 'eat' || h.glow > 0.12 || Math.hypot(h.x - this.at.x, h.z - this.at.z) < 60) return; h.length = length; this.post(Math.random() * 6.283, 130); h.full = 4; }
  /** Brings it up out of the dark, on its way past the player. */
  summon(p: { x: number; y: number; z: number }): void { const a = Math.random() * 6.283, x = p.x + Math.sin(a) * 118, z = p.z + Math.cos(a) * 118, b = a + (Math.random() < 0.5 ? 1.5 : -1.5); this.free(); this.art.moved(0); this.hunter.summon(x, this.over(x, z) + this.hunter.length, z, { x: p.x + Math.sin(b) * 46, y: p.y, z: p.z + Math.cos(b) * 46 }); }
  /** Sends it off after a bite. */
  dismiss(): void { const h = this.hunter, w = Math.atan2(h.x - this.at.x, h.z - this.at.z), x = this.at.x + Math.sin(w) * 150, z = this.at.z + Math.cos(w) * 150; h.leave({ x, y: this.over(x, z) + 14, z }, 10); }

  /** Sparks that something leaves as it moves: how many a second, how wide they spread. */
  trail(dt: number, p: { x: number; y: number; z: number }, wide: number, many: number, hue: number, bright: number, size: number, life = 2.2): void { let n = many * this.rate * dt; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * wide, v = (Math.random() - 0.5) * wide; this.sparks.add(p.x + Math.cos(a) * r, p.y + (Math.random() - 0.5) * wide, p.z + Math.sin(a) * r, Math.cos(a) * wide * 0.4 + 0.8, v * 0.4, Math.sin(a) * wide * 0.4, size * (0.5 + Math.random() * 0.9), hue, bright, life * (0.6 + Math.random() * 0.7)); } }
  /** A puff of light that hangs in the water, brighter than anything else. */
  puff(p: { x: number; y: number; z: number }, L: number): void {
    this.stir.add(p.x, p.y, p.z, 3.2, 15 + L * 1.6, FLASH, 0, 3.6); const n = Math.round(150 * this.rate); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = (3 + L * 0.9) * Math.cbrt(Math.random()); this.sparks.add(p.x, p.y, p.z, Math.cos(a) * q * v * 1.4, u * v, Math.sin(a) * q * v * 1.4, 0.35 + Math.random() * 0.7 + L * 0.03, 0, 1.3, 2.6 + Math.random() * 2.6); }
    for (const t of this.small.list) if (Math.hypot(t.x - p.x, t.z - p.z) < 26 + L * 2 && t.fear <= 0 && t.id === 'rhamphoverritor0') { t.timer = 2.4; t.speed *= 0.2; this.dazed.set(t, 2.6); }
  }
  /** Larvae that a flash has dazzled hang still for a moment. */
  readonly dazed = new Map<any, number>();
  /** The nearest crumb. */
  crumb(p: { x: number; y: number; z: number }, reach = 1e9): Crumb | null { let best: Crumb | null = null, d = reach; for (const c of this.crumbs) { if (!c.here) continue; const k = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (k < d) { d = k; best = c; } } return best; }
  take(c: Crumb): void { c.here = false; c.wait = 38 + Math.random() * 25; for (let i = 0; i < 6; i++) this.sparks.add(c.x, c.y, c.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.4, GOLD, 1, 0.9); }
  /** Whether a place lies in a gap between corals that is too tight for a long shell. */
  wedged(p: { x: number; y: number; z: number }, wide: number): boolean { const ways: number[] = []; for (const c of this.reef.colonies) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d - c.r < wide && p.y < bed(c.x, c.z) + c.h * 0.95) ways.push(Math.atan2(c.x - p.x, c.z - p.z)); } return ways.some((a) => ways.some((b) => Math.cos(a - b) < -0.25)); }
  /** The nearest such gap. */
  gap(p: { x: number; z: number }): { x: number; y: number; z: number } | null { if (!this.gaps.length) { const L = this.reef.colonies; for (let i = 0; i < L.length; i++) for (let k = 0; k < i; k++) { const a = L[i], b = L[k], d = Math.hypot(a.x - b.x, a.z - b.z), g = d - a.r - b.r; if (g < 7 || g > 17 || Math.min(a.h, b.h) < 11) continue; const t = (a.r + g / 2) / d, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t); this.gaps.push({ x, y: bed(x, z) + 6, z }); } } let best = null, d = 1e9; for (const g of this.gaps) { const k = Math.hypot(g.x - p.x, g.z - p.z); if (k < d) { d = k; best = g; } } return best; } private gaps: { x: number; y: number; z: number }[] = [];
  /** How far a straight line at this height runs before coral stops it. */
  readonly clearTo = (x: number, y: number, z: number, yaw: number, far: number): number => { const s = Math.sin(yaw), c = Math.cos(yaw); let best = far; for (const k of this.reef.colonies) { if (y > bed(k.x, k.z) + k.h) continue; const on = (k.x - x) * s + (k.z - z) * c, off = Math.abs((k.x - x) * c - (k.z - z) * s); if (off < k.r * 0.9 && on > -k.r * 0.5) best = Math.min(best, Math.max(0, on - Math.sqrt(k.r * k.r - off * off))); } if (this.floor(x + s * far, z + c * far) > y) best = 0; return best; };
  worm(p: { x: number; z: number }): Dead | null { let best: Dead | null = null, d = 1e9; for (const w of this.dead) { if (w.left <= 0) continue; const k = Math.hypot(w.x - p.x, w.z - p.z); if (k < d) { d = k; best = w; } } return best; }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.at.copy(me); const h = this.hunter, L = h.length;
    for (const [t, left] of this.dazed) { if (left <= dt || t.gone > 0) this.dazed.delete(t); else { this.dazed.set(t, left - dt); t.speed *= Math.exp(-6 * dt); t.timer = Math.max(t.timer, 0.2); t.stroke = 4.7; } }
    for (const [t, left] of this.hush) if (left <= dt || t.gone > 0) this.hush.delete(t); else this.hush.set(t, left - dt); if (!this.paulines) for (const t of this.small.list) if (t.id === 'pauline2') t.gone = 9;
    this.small.update(dt, me, [...dangers, { x: h.x, y: h.y, z: h.z, speed: h.speed, reach: h.after ? L * 1.6 : L }], near, far, edge);
    // Whoever moves shines, each in its own way.
    for (const t of this.small.list) {
      if (t.gone > 0 || t.held || this.hush.has(t)) continue; const d = Math.hypot(t.x - me.x, t.z - me.z); if (d > far) continue; const go = clamp(t.speed / (t.id === 'rhamphoverritor0' ? 9 : 11)), larva = t.id === 'rhamphoverritor0', hue = larva && this.eats === 1 ? PREY : 0; if (go < 0.1) continue;
      const big = t.length > 10; this.trail(dt, t, t.length * (big ? 0.3 : 0.2), (larva ? 13 : t.id === 'sollasina' ? 11 : 7) * go * (t.fear > 0 ? 2.4 : 1), hue, 0.75, 0.2 + t.length * 0.016, larva ? 2.8 : big ? 3.4 : 1.8);
      if (d < 150 && go > 0.3) this.stir.add(t.x, t.y, t.z, (big ? 0.3 : 0.26) * go * (t.fear > 0 ? 1.9 : 1), 5 + t.length * 0.45, t, hue);
    }
    this.hunt(dt, far); this.current(dt); this.feast(dt); this.stir.update(dt); this.sparks.lens.value = Math.max(0.6, this.scale * 1.5); this.sparks.update(dt); this.hang(dt);
    shine(this.stir.list, this.lens, me, 16 + 11 * this.scale, 0.085 * this.dim, this.rate < 1 ? 5 : 24);
  }
  private hunt(dt: number, far: number): void {
    const h = this.hunter, L = h.length, m = this.me ?? { x: 0, y: -999, z: 0, length: 1, safe: true, open: false }; if (Math.hypot(h.x - this.at.x, h.z - this.at.z) > Math.max(260, far * 1.3) && !h.after) { this.free(); this.post(Math.random() * 6.283, 140 + Math.random() * 30); }
    const told = h.update(dt, this.stir, m, this.over, (x, y, z, r) => { const t = this.small.quarry(MENU, { x, y, z }, r + 1); if (t) { this.free(); this.held = { t, left: EATEN }; t.held = true; } return t; });
    if (told) this.news.push(told); if (this.held) { const q = h.mouth; this.held.left -= dt; if (this.held.left <= 0) { const t = this.held.t; this.held = null; this.small.take(t); } else this.small.hold(this.held.t, q, clamp(this.held.left / 2, 0.15, 1), h.yaw + 1.5); }
    // Its legs shine as they beat: red sparks along all eight of them.
    if (h.glow > 0.08) { const n = h.glow * 74 * this.rate * dt, k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0), c = Math.cos(h.yaw), s = Math.sin(h.yaw); for (let i = 0; i < k; i++) { const side = Math.random() < 0.5 ? -1 : 1, leg = Math.floor(Math.random() * 4), a = [0.62, 0.2, -0.22, -0.66][leg], u = 0.25 + Math.random() * 1.45, beat = Math.sin(h.phase - leg * 0.95) * 0.32 * u, X = side * Math.cos(a) * u * L, Z = ([0.27, 0.08, -0.11, -0.29][leg] + Math.sin(a) * u) * L, Y = (0.42 - Math.abs(u - 0.8) * 0.55 + beat) * L; this.sparks.add(h.x + X * c + Z * s, h.y + Y, h.z - X * s + Z * c, 0, -0.3, 0, 0.3 + L * 0.025, 1, 1.25 * h.glow, 0.55 + Math.random() * 0.5); } this.stir.add(h.x, h.y + L * 0.2, h.z, 0.75 * h.glow, 7 + L * 1.05, h, 1); }
    this.art.set(0, h, L, h.yaw, h.pitch * 0.6, h.phase * 2.1, 0.35 + 0.65 * clamp(h.speed / h.speedy), h.claw, clamp(h.turning * 0.08, -0.25, 0.25), -clamp(h.turning * 0.14, -0.35, 0.35));
  }
  /** The current draws thin, pale lines round every patch of sponges, and round the corals. */
  private current(dt: number): void {
    const near = this.reef.patches.filter((p) => Math.hypot(p.x - this.at.x, p.z - this.at.z) < 130), want = near.length * 5.5 * this.rate * dt + this.leftover, n = Math.floor(want); this.leftover = want - n;
    for (let i = 0; i < n; i++) { const p = near[Math.floor(Math.random() * near.length)], a = Math.random() * 6.283, r = p.r * Math.sqrt(Math.random()), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; this.sparks.add(x, this.floor(x, z) + 1 + Math.random() * 10, z, 4.5 + Math.random() * 3, 0.4, (z - p.z) * 0.12, 0.16 + Math.random() * 0.2, 0, 0.62, 3.4); }
    if (Math.random() < dt * 0.9 && near.length) { const p = near[Math.floor(Math.random() * near.length)]; this.stir.add(p.x + (Math.random() - 0.5) * p.r, this.floor(p.x, p.z) + 5, p.z + (Math.random() - 0.5) * p.r, 0.16, p.r * 0.8, p); }
  }
  /** What there is to eat at the player's size, with a golden twinkle over it. */
  private feast(dt: number): void {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), me = this.at; let n = 0;
    for (const c of this.crumbs) { if (!c.here) { if ((c.wait -= dt) <= 0) c.here = true; else continue; } if (this.eats !== 0) continue; const d = Math.hypot(c.x - me.x, c.z - me.z); if (d > 190 || n >= 130) continue; const y = c.y + 0.25 * Math.sin(this.clock * 0.9 + c.seed); this.flakes.setMatrixAt(n++, M.compose(new THREE.Vector3(c.x, y, c.z), q.setFromAxisAngle(up, this.clock * 0.25 + c.seed), new THREE.Vector3().setScalar(c.size))); if (d < 110 && Math.random() < dt * 1.5 * this.rate) this.sparks.add(c.x, y + 0.4, c.z, 0, 1.4, 0, 0.62, GOLD, 1.15, 1.5); }
    this.flakes.count = n; this.flakes.visible = n > 0; if (n) this.flakes.instanceMatrix.needsUpdate = true;
    this.dead.forEach((w, i) => {
      if (w.gone > 0 && (w.gone -= dt) <= 0) { for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283, d = 85 + Math.random() * 75, x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d, p = closestPatch(this.reef, { x, z }); if (Math.hypot(x, z) > REEF * 0.82 || Math.hypot(p.x - x, p.z - z) < p.r + 16 || this.reef.colonies.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 15) || this.dead.some((o) => o !== w && o.left > 0 && Math.hypot(o.x - x, o.z - z) < 70)) continue; Object.assign(w, { x, z, yaw: Math.random() * 6.283, left: w.whole, gone: 0 }); this.worms.moved(i); break; } if (w.left <= 0) w.gone = 2; }
      if (w.left > 0 && Math.hypot(w.x - me.x, w.z - me.z) > 260) { w.left = 0; w.gone = 0.5; } const here = w.left > 0 && this.eats >= 2, y = this.floor(w.x, w.z) + 0.6; this.worms.set(i, { x: w.x, y, z: w.z }, here ? w.length * (0.55 + 0.45 * w.left / w.whole) : 0, w.yaw, 0, i, 0, 0, 0.5, 2.7);
      if (here && Math.random() < dt * 9 * this.rate) this.sparks.add(w.x + (Math.random() - 0.5) * 8, y + 1, w.z + (Math.random() - 0.5) * 8, 0, 3.5, 0, 0.9, GOLD, 1.2, 2.2); if (here && Math.random() < dt * 1.2) this.stir.add(w.x, y + 3, w.z, 0.2, 12, w, GOLD);
    });
  }
  /** Colonies of graptolites drift by overhead and light up a little as they turn. */
  private hang(dt: number): void { this.drift.forEach((g, i) => { g.x += 3.2 * dt; g.z += Math.sin(this.clock * 0.1 + i) * dt; g.yaw += 0.08 * dt; if (Math.hypot(g.x - this.at.x, g.z - this.at.z) > 230) { g.x = this.at.x - 190 - i * 6; g.z = this.at.z + (Math.random() - 0.5) * 220; this.colony.moved(i); } g.y = damp(g.y, this.over(g.x, g.z) + 26 + i * 9 + 3 * Math.sin(this.clock * 0.2 + i), 0.3, dt); this.colony.set(i, g, g.length, g.yaw, 1.25 + 0.15 * Math.sin(this.clock * 0.3 + i), this.clock * 2, 1); this.trail(dt, { x: g.x, y: g.y, z: g.z }, g.length * 0.32, 5, 0, 0.6, 0.35, 3); }); }
}

const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Sponges without a name: a vase, a cluster of fingers and a pitted cushion. More than twenty kinds lived here and few have been described, so their shapes are our guess. */
function sponge(k: Kit, kind: number): Kit {
  const r = rng(kind * 7 + 3), pale: P3 = [0.72, 0.64, 0.46], deep: P3 = [0.34, 0.27, 0.2]; if (kind === 0) {
    const net = (u: number, v: number) => Math.pow(Math.abs(Math.sin(u * 40) * Math.sin(v * TAU * 11)), 0.5); for (const inner of [0, 1]) k.surface(k.detail < 0.8 ? 14 : 26, k.detail < 0.8 ? 18 : 34, (u, v) => { const a = v * TAU, w = (0.1 + 0.27 * u ** 1.5 + 0.03 * Math.sin(u * 9)) * (inner ? 0.84 : 1) * (1 + 0.05 * Math.sin(a * 3)); return [Math.sin(a) * w + 0.06 * u, u * (0.97 + 0.03 * Math.sin(a * 4)) - 0.03, Math.cos(a) * w]; }, { color: (u, v) => mix3(deep, pale, (inner ? 0.3 : 0.45 + 0.55 * u) * (0.5 + 0.5 * net(u, v))) });
  } else if (kind === 1) for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * 0.3, top = lerp(1, 0.5, i / 9) * (0.85 + r() * 0.2), w = 0.075 + r() * 0.03; const lean = q * 0.85, bend = (r() - 0.5) * 0.12, U = (u: number) => 1 - (1 - u) ** 1.7, at = (t: number): P3 => [Math.cos(a) * (q * 0.5 + lean * t) + bend * Math.sin(t * 3), -0.05 + t * (top + 0.05), Math.sin(a) * (q * 0.5 + lean * t) - bend * Math.sin(t * 2.4)];
    // Each finger ends in a round, dimpled tip with an opening where the water leaves it.
    k.surface(k.detail < 0.8 ? 17 : 34, k.detail < 0.8 ? 9 : 18, (u, v) => { const t = Math.min(1, U(Math.min(1, u / 0.72))), e = clamp((u - 0.72) / 0.28) * 2.5, g = v * TAU, body = w * (0.8 + 0.35 * t) * (1 + 0.07 * Math.sin(t * 17 + i) + 0.05 * Math.sin(g * 3 + t * 8 + i)), R = e > 0 ? body * (e < 1.1 ? 1 - 0.42 * (1 - Math.cos(e * 1.43)) : lerp(0.58, 0.2, (e - 1.1) / 1.4)) : body, y = e > 0 ? body * (e < 1.1 ? 0.55 * Math.sin(e * 1.43) : lerp(0.55, -0.9, ((e - 1.1) / 1.4) ** 1.4)) : 0, c = at(t); return [c[0] + Math.cos(g) * R, c[1] + y, c[2] + Math.sin(g) * R]; }, { color: (u, v) => u > 0.86 ? mix3([0.7, 0.5, 0.36], [0.07, 0.05, 0.04], (u - 0.86) / 0.1) : mix3(deep, [0.7, 0.5, 0.36], (0.4 + 0.6 * u) * (0.6 + 0.4 * Math.abs(Math.sin(u * 40) * Math.sin(v * TAU * 4)))) }); }
  else k.surface(k.detail < 0.8 ? 13 : 20, k.detail < 0.8 ? 20 : 34, (u, v) => { const a = v * TAU, e = u * 1.7, l = 1 + 0.12 * Math.sin(a * 3 + 1) * Math.sin(e) + 0.06 * Math.sin(a * 7 + e * 5); return [Math.sin(e) * Math.sin(a) * 0.55 * l, Math.cos(e) * 0.6 * l, Math.sin(e) * Math.cos(a) * 0.5 * l]; }, { color: (u, v) => mix3([0.2, 0.14, 0.14], [0.68, 0.5, 0.47], 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(u * 27) * Math.sin(v * TAU * Math.max(2, Math.round(13 * Math.sin(u * 1.7))))), 0.6)) });
  return k;
}

export function buildReef(terrain: Terrain, density: number, texture: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ReefCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void } {
  const group = new THREE.Group(), low = density < 1, reef = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], rand = rng(78), corals = new Corals(terrain, reef.colonies, texture, low, true); corals.most = low ? 250 : 420; group.add(corals.group);
  for (const c of reef.colonies) {
    const y = bed(c.x, c.z), lumps: number[] = []; if (c.form === 'dome') lumps.push(c.x, y + c.h * 0.2, c.z, Math.min(c.r, c.h) * 0.98); else for (let h = c.r * 0.5; ; h += c.r * 0.72) { const top = Math.min(h, c.h - c.r * 0.7); lumps.push(c.x, y + top, c.z, c.r * (top < h ? 0.88 : 0.95)); if (top < h) break; } if (c.form === 'dome') for (let k = 0; k < 6; k++) lumps.push(c.x + Math.cos(k * 1.047) * c.r * 0.55, y + c.h * 0.12, c.z + Math.sin(k * 1.047) * c.r * 0.55, c.r * 0.4); solids.add(c.x, c.z, lumps);
    obstacles.push({ x: c.x, z: c.z, r: c.r, wide: c.r, h: c.h, top: y + c.h, slim: false });
  }
  const clear = (x: number, z: number, gap: number) => reef.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + gap), garden = new Garden(terrain), MUD: P3 = [0.33, 0.31, 0.27];
  // Sponges crowd in their patches, mostly the little thistle that was found most often.
  const grown: { x: number; z: number; size: number }[] = [];
  const inside = (seed: number, each: [number, number], size: [number, number], most = 1.2) => { const r = rng(seed), list: Spot[] = []; for (const p of reef.patches) { const n = Math.round(lerp(...each, r()) * (p.r / 14) ** 2); for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * p.r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; const big = lerp(...size, r() ** most); if (clear(x, z, 0.6) && !(p === reef.patches[0] && seed === 2 && z > p.z) && grown.every((o) => Math.hypot(o.x - x, o.z - z) > (o.size + big) * 0.3)) { grown.push({ x, z, size: big }); list.push({ x, z, size: big, yaw: r() * TAU, tilt: (r() - 0.5) * 0.24, sink: 0 }); } } } return list; };
  garden.add([shaped(herefordshireKit('carduispongia', low ? 0.22 : 1.1))], lookThrough(rooted(MUD, 0.55, 9)), low ? 44 : 170, inside(1, [10, 15], [7, 11.5]), { id: 'carduispongia', shadow: !low });
  garden.add([0, 1, 2].map((s) => shaped(sponge(new Kit(low ? 0.7 : 1), s))), lookThrough(rooted(MUD, 0.4, 9)), low ? 42 : 150, inside(2, [7, 11], [5, 13], 1.6), { shadow: !low });
  // Sea lilies on hard ground along the gap and round the mound, where the current is strong.
  garden.add([1, 2].map((s) => shaped(stalklily(new Kit(low ? 0.6 : 1), s))), lookThrough(rooted(MUD, 1, 26)), low ? 20 : 46, beds(4301, { clumps: 46, each: [2, 5], apart: 14, size: [38, 78], mostly: 1.2, tilt: 0.2, at: (r) => { const a = r() * TAU, d = Math.sqrt(r()) * 215; return [Math.cos(a) * d, Math.sin(a) * d]; }, ok: (x, z) => clear(x, z, 1.5) && Math.hypot(x - START.x, z - START.z) > 20 }), { far: 1.2, shadow: !low });
  group.add(garden.group);
  // Broken branches, loose valves, and the winding trails of worms on the mud.
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1);
  const strew = (count: number, size: () => number, tilt: number, sink: number, onReef: number): Spot[] => { const list: Spot[] = []; for (let i = 0; i < count; i++) { const reefy = rand() < onReef, a = rand() * TAU, d = reefy ? 30 + Math.sqrt(rand()) * 190 : Math.sqrt(rand()) * REEF, s = size(); list.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, size: s, yaw: rand() * TAU, tilt: (rand() - 0.5) * tilt, sink: s * sink }); } return list; };
  const twig = new Kit(0.7); const knob = (from: number, to: number) => (t: number) => lerp(from, to, t) * (1 + 0.13 * Math.sin(t * 23) + 0.08 * Math.sin(t * 51)) * Math.sqrt(clamp(Math.min(t, 1 - t) / 0.035, 0.02, 1)), pored = (t: number, v: number): P3 => { const q = Math.pow(Math.abs(Math.sin(t * 58 + v * 3) * Math.sin(v * TAU * 4 + Math.floor(t * 18.5) * 1.6)), 0.5), g = (0.55 + 0.45 * q) * (0.85 + 0.15 * Math.sin(t * 9 + v * 6)); return [0.54 * g, 0.47 * g, 0.38 * g]; };
  twig.tube([[0, 0.005, -0.5], [0.05, 0.02, -0.1], [0, 0.01, 0.2], [-0.08, 0.03, 0.5]], knob(0.062, 0.045), { color: pored }, 34, 12); twig.tube([[0.03, 0.02, 0], [0.18, 0.05, 0.18], [0.26, 0.1, 0.36]], knob(0.052, 0.034), { color: pored }, 20, 10);
  const valve = new Kit(0.7); valve.surface(9, 24, (u, v) => { const a = v * TAU, r = 0.02 + 0.98 * u; return [Math.sin(a) * 0.52 * r, 0.17 * Math.sqrt(Math.max(0, 1 - r ** 2.4)), Math.cos(a) * 0.42 * r]; }, { color: (u, v) => { const k = 0.66 + 0.34 * u - 0.32 * Math.pow(Math.abs(Math.cos(v * TAU * 11)), 6) * u; return [0.62 * k, 0.56 * k, 0.46 * k]; } });
  const wind = (seed: number): Kit => { const k = new Kit(0.7), way = (t: number): P3 => [0.16 * Math.sin(t * 9 + seed) + 0.07 * Math.sin(t * 21), 0, t - 0.5], w = 0.021; for (const s of [-1, 1]) k.surface(44, 4, (u, v) => { const p = way(u), h = Math.sin(v * Math.PI) * 0.0045 * Math.sqrt(Math.sin(Math.PI * clamp(u, 0.01, 0.99))); return [p[0] + s * (w * 0.45 + v * w), h - 0.0015, p[2]]; }, { color: (u) => { const q = 0.85 + 0.15 * Math.sin(u * 150); return [0.27 * q, 0.255 * q, 0.225 * q]; } }); return k; };
  const things = [new Lying(terrain, plain(twig), skin, low ? 170 : 330, strew(5200, () => 1.6 + rand() ** 2 * 9, 0.4, 0, 0.6), !low), new Lying(terrain, plain(valve), skin, low ? 110 : 210, strew(3600, () => 0.9 + rand() ** 2 * 3.4, 0.7, 0.01, 0.3), false), new Lying(terrain, plain(wind(1)), skin, low ? 26 : 44, strew(620, () => 26 + rand() * 34, 0, -0.002, 0), false)]; for (const t of things) { t.every = 16; group.add(t.mesh); }
  const company = new ReefCompany(terrain, solids, reef, low);
  return { group, obstacles, solids, company, garden,
    update(eye, me) { company.scale = me.scale; company.lens.copy(eye); garden.update(eye, me, 130 + (low ? 24 : 55) * me.scale); seen.at.value.copy(me.position); seen.wide.value = 2 * me.scale + 1.9; corals.update(eye, me.scale); for (const t of things) t.update(eye, 100 + 55 * me.scale); } };
}
