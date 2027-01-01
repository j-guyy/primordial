import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { bertie } from '../creature/bertie.ts';
import { dudleyFlock } from '../creature/dudley.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import { Star } from '../creature/star.ts';
import { Prowler, type Bay, type Event, type Target } from '../game/bay.ts';
import type { Company } from '../game/chapter.ts';
import { bed, DAWSONOCERAS, Ground, Lamps, layOut, REEFS_EDGE, rise, rocky, ROUND, Snails, sway, Swell, WAY, type Layout, type Lily } from '../game/dudley.ts';
import { mode } from '../game/mode.ts';
import type { Diet } from '../game/needs.ts';
import type { Body, Place } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { builder, Builders, Lilies } from './dudley-reef.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Climate } from './water.ts';

/** Noon over a warm, clear shelf sea some way south of the equator. That the reef stood in sunlight follows from what built it; the colour of the water is that over lime sand today. */
export const NOON: Climate = {
  below: [0.014, 0.085, 0.11], level: [0.035, 0.235, 0.29], above: [0.32, 0.86, 0.92], haze: 0.0042, absorb: [1.7, 0.7, 0.62], glow: 0.5, sun: 0xfff3d6, sunlight: 4.1, sky: 0xa8dfe8, bounce: 0x8c8262, skylight: 0.85, fill: 0.62,
  mirror: [[0.07, 0.075, 0.06], [0.08, 0.27, 0.3], [1, 1.35, 1.35]], exposure: 1.1, ripple: 1, blur: [-80, 0, 0.3], shafts: 0.34, snow: [0.7, 0.8, 0.74], lamp: 0.2,
};
/** Pale lime sand full of broken shells, and the rock of the reef with living crusts on it. `cover` says which. */
function ground(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), w = positionWorld as any, N = normalWorldGeometry as any, grain = mudTexture(size), mask = maskTexture(size), q = w.xz.add(w.y.mul((vec3 as any)(0.55, 0.8, 0).xy)) as any, N0 = N.abs(), sx = smoothstep(0.35, 0.75, N0.x) as any, sz = smoothstep(0.35, 0.75, N0.z) as any, flat = texture(grain, w.xz.div(7.3)) as any, a = mix(mix(flat, texture(grain, w.zy.div(7.3)), sx), texture(grain, w.xy.div(7.3)), sz.mul(float(1).sub(sx.mul(0.6)))) as any, b = mix(texture(grain, w.zx.div(31).add(0.37)), a, sx.max(sz)) as any, big = texture(mask, q.div(330)) as any, mid = mix(mix(texture(mask, w.xz.div(47).add(0.31)), texture(mask, w.zy.div(47).add(0.11)), sx), texture(mask, w.xy.div(47).add(0.67)), sz.mul(float(1).sub(sx.mul(0.6)))) as any, small = texture(mask, q.div(13).add(0.6)) as any;
  const grit = a.a.sub(0.5).mul(0.5).add(b.a.sub(0.5).mul(0.4)) as any, stone = smoothstep(0.35, 0.62, attribute('cover', 'float').add(grit.mul(0.7))) as any, up = N.y, steep = smoothstep(0.95, 0.66, up) as any, dug = smoothstep(0.06, 0.6, attribute('dug', 'float')) as any;
  const tone = a.a.mul(0.5).add(b.a.mul(0.32)).add(big.g.mul(0.25)) as any, sand = mix(vec3(0.17, 0.14, 0.09), vec3(0.72, 0.62, 0.43), smoothstep(0.3, 0.78, tone)) as any, specks = smoothstep(0.66, 0.8, small.r.mul(0.5).add(a.a.mul(0.5))) as any, film = smoothstep(0.52, 0.74, mid.r.mul(0.7).add(big.r.mul(0.4))) as any, floor = mix(mix(sand, vec3(0.3, 0.13, 0.08), specks.mul(0.7)), vec3(0.2, 0.22, 0.085).mul(a.a.add(0.55)), film.mul(0.62)) as any;
  const lime = mix(vec3(0.13, 0.11, 0.085), vec3(0.62, 0.55, 0.41), a.a.mul(0.6).add(b.a.mul(0.38))) as any, pick = mid.g.add(big.r.mul(0.2).add(0.1)).add(grit.mul(0.7)) as any, crust = mix(mix(vec3(0.56, 0.15, 0.14), vec3(0.5, 0.31, 0.08), smoothstep(0.5, 0.64, pick)), vec3(0.15, 0.27, 0.1), smoothstep(0.74, 0.88, pick)) as any, grown = smoothstep(0.4, 0.58, small.g.mul(0.6).add(mid.b.mul(0.5)).add(grit)) as any, rock = mix(lime, crust.mul(a.a.mul(0.9).add(0.5)), grown.mul(0.75)).mul(mix(float(1), float(0.72), steep)) as any;
  m.colorNode = vec4(mix(mix(floor, rock, stone), vec3(0.3, 0.27, 0.2), dug.mul(0.6)), 1); m.roughnessNode = mix(float(0.95), float(0.8), stone.mul(grown)); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(mix(float(1.5), float(1.7), stone)).add(b.xy.sub(0.5).yx.mul(0.8)) as any; m.normalNode = (cameraViewMatrix as any).mul(vec4(N.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const REEF_FLOOR: Floor = { size: 240, cells: 464, deep: 0.5, heap: 0.3, height: bed, material: ground, cover: rocky, span: 2800, coarse: 12 };

/** Lengths in cm. None of them was measured on fossils from here for this, so they are estimates from the sizes usual for each. */
const FOLK: Species[] = [
  { id: 'calymene', style: 'walk', length: [3.2, 5.6], count: 8, high: [0, 0], pace: 2.6, kick: 0, beat: 4, side: 0, lift: 0.005 },
  { id: 'caudatus', style: 'walk', length: [4, 7], count: 5, high: [0, 0], pace: 3.4, kick: 0, beat: 4, side: 0, lift: 0.01 },
  { id: 'poleumita', style: 'walk', length: [3, 5], count: 6, high: [0, 0], pace: 0.5, kick: 0, beat: 6, side: 0, lift: 0 },
  { id: 'phragmoceras', style: 'zip', length: [9, 13], count: 5, high: [14, 42], pace: 3.5, kick: 6, beat: 3.5, side: 0 },
];
const DIETS: Record<string, Diet> = { calymene: { lasts: 70, fills: 18, range: 60, wakes: 220, rests: 12 }, caudatus: { lasts: 75, fills: 14, range: 60, wakes: 220, rests: 12 }, poleumita: { lasts: 60, fills: 40, range: 30, wakes: 240, rests: 14 }, phragmoceras: { lasts: 90, fills: 12, range: 70, wakes: 240, rests: 14 } };
const REEFFOLK: Folk = { species: FOLK, diets: DIETS, flock: dudleyFlock, dim: () => 0.5 }, bug: Bulk = { front: 0.48, back: 0.48, wide: 0.26, tall: 0.12 }, BULKS: Record<string, Bulk> = { calymene: bug, caudatus: bug, poleumita: { front: 0.45, back: 0.4, wide: 0.4, tall: 0.2 }, phragmoceras: { front: 0.45, back: 0.4, wide: 0.14, tall: 0.22 } };
/** Whom Dawsonoceras takes besides the player. */ const MENU = ['calymene', 'caudatus'];

type P = { x: number; y: number; z: number };
export interface Quarry extends Target { open: boolean; /** Lies hidden. */ hidden: boolean }
interface Hunter { mind: Prowler; slot: number; local: Local; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Dweller | null; meal: { fish: Dweller; left: number } | null; look: number; /** Seconds for which it holds on to the player. */ grips: number }
export type News = { what: Event | 'seen' | 'left' | 'lunge' | 'caught'; at?: P };
interface Kin { star: Star; x: number; z: number; way: number; goal: number; speed: number; size: number; timer: number; arms: { count: number; share: number[] }; local: Local }
const OFF = 38, PATIENCE = 24, NOBAY: Bay = { thickets: [], colonies: [] }, BONE = [0.95, 0.9, 0.74], SAND = [0.86, 0.79, 0.62], EGGS = [1, 0.72, 0.42];

/** Everybody on the reef, whoever is being played, and the swell that moves them all. */
export class ReefCompany implements Company {
  readonly root = new THREE.Group(); readonly swell = new Swell(); readonly layout: Layout; readonly walk: Ground; readonly small: Dwellers; readonly snails: Snails; readonly lamps: Lamps; readonly hunters: Hunter[] = []; readonly news: News[] = []; readonly kin: Kin[] = [];
  quarry: Quarry | null = null; /** Where the player is, how big and how fast, for those that feel or see it come. */ me = { x: 0, z: 0, length: 3, speed: 0, rush: 0 }; scale = 1; /** The shell it has its arms in. */ held: Lamps['list'][number] | null = null; /** Seconds since a shell last felt the player. */ felt = 99; private art: Record<string, Flock> = {}; private big: ReturnType<typeof bertie>; private bodies: any[]; private crowns: Lily[]; private dust: Dust; private near = uniform(1); private specks: (P & { vx: number; vy: number; vz: number; left: number; r: number; c: number[] })[] = []; private drift: P[] = []; /** An evening on top of the reef: how dark it is, and where the others of its kind gather and how far they have risen. */ dusk = 0; party: { x: number; z: number; up: number } | null = null; private eggs: (P & { vx: number; vy: number; vz: number; left: number; r: number })[] = []; private risen = 0; private at = new THREE.Vector3(); private clock = 0; private terrain: Terrain;
  constructor(terrain: Terrain, solids: Solids, layout: Layout, low: boolean) {
    this.terrain = terrain; this.layout = layout; this.walk = new Ground(layout.colonies, (x, z) => terrain.height(x, z)); const open = (x: number, z: number) => this.walk.near(x, z).every((c) => Math.hypot(c.x - x, c.z - z) > c.r * (ROUND.has(c.form) ? 1.02 : 0.95) + 1.2);
    this.small = new Dwellers(terrain, solids, low ? 0.45 : 0.9, low ? 0.75 : 1, rng(428), REEFFOLK); this.root.add(this.small.root); this.snails = new Snails(low ? 16 : 22, open); this.lamps = new Lamps(layout.shells, open); this.crowns = layout.lilies.filter((l) => l.grove >= 0);
    for (const [id, n, fine] of [['snail', this.snails.list.length, 0.6], ['lampshell', this.lamps.list.length, 0.55], ['platyceras', this.crowns.length, 0.5]] as const) { const f = this.art[id] = dudleyFlock(id, n, low ? fine * 0.6 : fine); f.room = 0.3; this.root.add(f.mesh); }
    this.big = bertie('dawsonoceras', 2, low ? 0.55 : 1.1); this.big.troupe.room = 0.14; this.root.add(this.big.troupe.mesh); this.bodies = [this.big.animal(), this.big.animal()]; for (let i = 0; i < 2; i++) this.hunters.push({ mind: new Prowler(DAWSONOCERAS), slot: i, local: { id: 'dawsonoceras', x: 0, y: -9999, z: 0, length: DAWSONOCERAS.length * (i ? 0.86 : 1) }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, look: 0, grips: 0 });
    for (let i = 0; i < (low ? 2 : 3); i++) { const star = new Star(low ? 0.4 : 0.62, false), size = [10.4, 8.2, 9.6][i]; this.root.add(star.root); this.kin.push({ star, x: 0, z: 0, way: 0, goal: 0, speed: 0, size, timer: 0, arms: { count: 13, share: Array.from({ length: 13 }, (_, k) => (k === i * 4 + 2 ? 0.45 : 1)) }, local: { id: 'lepidaster', x: 0, y: -999, z: 0, length: size } }); }
    this.dust = new Dust(low ? 200 : 460, { near: this.near, soft: 0.02 }); this.root.add(this.dust.mesh); for (let i = 0; i < (low ? 90 : 220); i++) this.drift.push({ x: (Math.random() - 0.5) * 150, y: Math.random() * 46, z: (Math.random() - 0.5) * 150 });
  }
  *all(): Generator<Local> { yield* this.small.locals(); for (const h of this.hunters) yield h.local; for (const k of this.kin) yield k.local; for (const s of this.snails.list) if (s.gone <= 0) yield { id: 'dudleysnail', x: s.x, y: this.walk.height(s.x, s.z), z: s.z, length: s.size }; for (const s of this.lamps.list) if (s.gone <= 0) yield { id: 'atrypa', x: s.x, y: this.terrain.height(s.x, s.z), z: s.z, length: s.size }; for (const l of this.crowns) if (l.snail) { const p = this.crown(l); yield { id: 'crownsnail', ...p, length: 2 }; } }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: FOLK[t.kind].style === 'walk' });
    for (const h of this.hunters) { const m = h.mind, L = h.local.length, hot = m.mood === 'charge' || m.mood === 'windup' || h.grips > 0, touches: Place[] = h.prey ? [h.prey] : hot && h.onMe ? [this.at] : []; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.48, back: L * 0.48, wide: L * 0.07, tall: L * 0.07, touches, rooted: hot || m.mood === 'feed' }; }
    for (const k of this.kin) yield { at: k, x: k.x, y: k.local.y, z: k.z, yaw: 0, pitch: 0, front: k.size * 0.4, back: k.size * 0.4, wide: k.size * 0.4, tall: k.size * 0.08, floor: true };
  }
  /** The middle of a crown now, where a snail or a starfish sits. */
  crown(l: Lily, up = 0.55): P { const p = sway(l, l.h + l.crown * up, this.swell); p.y += bed(l.x, l.z) - 0.4; return p; }

  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.at.set(x, bed(x, z), z); this.small.gather(x, z, near, far, edge); this.news.length = this.specks.length = this.eggs.length = 0; this.party = null; this.risen = 0; this.snails.gather({ x, z }, 46); for (const s of this.lamps.list) { s.gone = 0; s.shut = 0; s.open = 1; } for (const l of this.crowns) l.wait = 0;
    this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.off = 0; h.full = 16 + i * 22; h.waits = 0; h.grips = 0; this.bring(h, Math.random() * 6.283, 150 + i * 50); }); this.kin.forEach((k, i) => this.settle(k, 60 + i * 30));
  }
  private settle(k: Kin, far: number): void { for (let n = 0; n < 30; n++) { const a = Math.random() * 6.283, x = this.at.x + Math.cos(a) * far, z = this.at.z + Math.sin(a) * far; if (Math.hypot(x, z) > REEFS_EDGE - 20) continue; k.x = x; k.z = z; this.walk.push(k, k.size * 0.3); k.goal = k.way = Math.random() * 6.283; k.star.jump(); return; } }
  private bring(h: Hunter, a: number, far: number): void { const x = clamp(this.at.x + Math.cos(a) * far, -REEFS_EDGE, REEFS_EDGE), z = clamp(this.at.z + Math.sin(a) * far, -REEFS_EDGE, REEFS_EDGE); h.mind.place(x, z, bed(x, z)); this.round(h); }
  private round(h: Hunter): void { const near = h.keen && this.quarry?.open ? 75 : 170, a = Math.random() * 6.283; h.mind.goal = { x: clamp(this.at.x + Math.cos(a) * near * Math.random(), -REEFS_EDGE, REEFS_EDGE), z: clamp(this.at.z + Math.sin(a) * near * Math.random(), -REEFS_EDGE, REEFS_EDGE) }; if (!h.keen) { h.mind.goal.x = h.mind.x + Math.cos(a) * 120; h.mind.goal.z = h.mind.z + Math.sin(a) * 120; } }
  private drop(h: Hunter): void { if (h.meal) { h.meal.fish.held = false; h.meal = null; } h.prey = null; h.onMe = false; }
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.grips = 0; h.mind.calm(); }
  /** It lets go and swims off, and the others stay away as well for a while. */
  release(from: P): void { for (const h of this.hunters) { const held = h.grips > 0; this.leave(h); if (held) h.mind.flee(from, 1.6); } }

  private hunt(dt: number, h: Hunter): void {
    const m = h.mind, me = this.quarry, d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 1e9, L = h.local.length, seesMe = !!me && me.open && !me.hidden, body = this.bodies[h.slot]; if (Math.hypot(m.x - this.at.x, m.z - this.at.z) > 330 && !h.meal) { this.drop(h); this.bring(h, Math.random() * 6.283, 230); }
    if (h.grips > 0 && me) { // it holds an arm, and tugs
      h.grips -= dt; const a = Math.atan2(m.x - me.x, m.z - me.z), far = L * 0.48 + me.length * 0.42, tug = 0.8 * Math.sin(this.clock * 15); m.x = damp(m.x, me.x + Math.sin(a) * (far + tug), 12, dt); m.z = damp(m.z, me.z + Math.cos(a) * (far + tug), 12, dt); m.y = damp(m.y, me.y + L * 0.16, 9, dt); m.yaw = a + Math.PI; m.pitch = damp(m.pitch, -0.3, 8, dt); this.show(dt, h, body, 1); return;
    }
    h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true; const mine = seesMe && h.keen && h.full <= 0 && !h.meal && !this.hunters.some((o) => o !== h && o.onMe);
    if (h.meal) { const M = h.meal, q = m.mouth; M.left -= dt; this.small.hold(M.fish, q, clamp(M.left / 3, 0.1, 1), m.yaw + 1.4); if (M.left <= 0) { this.small.take(M.fish); h.meal = null; h.full = 14 + Math.random() * 12; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0 && m.mood === 'cruise') { h.waits += dt; if (mine && d < m.how.sight * mode.sight) { h.onMe = true; h.waits = 0; this.news.push({ what: 'seen', at: m }); } else if ((!mine || h.waits > PATIENCE) && (h.look -= dt) < 0) { h.look = 0.4; h.prey = this.pick(m); } }
    if (h.onMe && !me?.open) { h.onMe = false; m.calm(); } if (h.onMe && me?.hidden && m.mood !== 'charge' && m.mood !== 'lurk') { m.mood = 'lurk'; m.timer = lerp(...m.how.lurks, Math.random()); }
    if (h.prey && (h.prey.gone > 0 || h.prey.held)) h.prey = null; const t = h.prey; if (m.mood === 'cruise' && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < L * 1.4) this.round(h);
    const target: Target | null = h.onMe ? me : t ? { x: t.x, y: t.y, z: t.z, length: t.length, cover: 0 } : null, was = m.mood, event = m.update(dt, m.mood === 'feed' || m.mood === 'flee' ? null : target, NOBAY, this.roof, 1); m.x += WAY.x * this.swell.flow * 5 * dt; m.z += WAY.z * this.swell.flow * 5 * dt;
    if (h.onMe) { if (m.mood === 'windup' && was !== 'windup') this.news.push({ what: 'lunge', at: m }); if (event) this.news.push({ what: event, at: m }); if (event === 'bite') { h.grips = 9; h.onMe = true; } if (event === 'quit') { this.leave(h); this.news.push({ what: 'left' }); } }
    else if (target) { const near = m.mood === 'charge' ? this.small.quarry(MENU, m.mouth, 4) : null; if (event === 'bite' || near) { const f = near ?? t!; h.meal = { fish: f, left: 4.5 }; f.held = true; m.feed(5); h.prey = null; this.news.push({ what: 'caught', at: m }); this.stir(f, 6); } else if (event === 'quit' || event === 'miss') { h.prey = null; h.full = 4; m.calm(); } }
    this.show(dt, h, body, h.meal ? 0.6 : 0);
  }
  private show(dt: number, h: Hunter, b: any, feed: number): void { const m = h.mind; Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); b.x = m.x; b.y = m.y; b.z = m.z; b.yaw = m.yaw; b.pitch = m.pitch; b.length = h.local.length; b.swim = 1; b.feed = feed; b.reach = m.mood === 'windup' || m.mood === 'charge' || h.grips > 0 ? 1 : 0; b.update(dt); this.big.troupe.show(h.slot, b.pose); }
  private pick(m: Prowler): Dweller | null { let best: Dweller | null = null, d = m.how.sight * 0.9; for (const t of this.small.list) { if (t.gone > 0 || t.held || !MENU.includes(t.id)) continue; const k = Math.hypot(t.x - m.x, t.z - m.z); if (k < d && !this.walk.nook(t.x, t.z, t.length)) { d = k; best = t; } } return best; }
  /** How high the reef stands, for those that swim over it. */ private roof = (x: number, z: number): number => { let y = this.terrain.height(x, z); const g = y; for (const c of this.walk.near(x, z)) { const d = Math.hypot(c.x - x, c.z - z); y = Math.max(y, g + c.h * smooth(c.r + 8, c.r * 0.7, d)); } return y; };
  get threat(): { level: number; at: P } { let level = 0, at: P = this.at; for (const h of this.hunters) { const v = h.grips > 0 ? 1 : h.onMe ? h.mind.level : 0; if (v > level) { level = v; at = h.mind; } } return { level, at }; }

  /** Sand whirled up, or crumbs. */
  stir(at: P, count: number, c = SAND): void { for (let i = 0; i < count; i++) { if (this.specks.length > 90) this.specks.shift(); this.specks.push({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 9, vy: 2 + Math.random() * 6, vz: (Math.random() - 0.5) * 9, left: 1.6 + Math.random() * 1.6, r: (0.12 + 0.2 * Math.random()) * (0.6 + 0.4 * this.scale), c }); } }
  /** A starfish up on its arms lets its eggs or milt go, and the swell takes them. Living ones do so from pores beside the disc. */
  spawn(at: P, size: number, count = 46): void { for (let i = 0; i < count; i++) { if (this.eggs.length > 210) this.eggs.shift(); const a = Math.random() * 6.283, r = size * 0.16 * Math.sqrt(Math.random()); this.eggs.push({ x: at.x + Math.cos(a) * r, y: at.y, z: at.z + Math.sin(a) * r, vx: Math.cos(a) * 1.6, vy: 3 + Math.random() * 5, vz: Math.sin(a) * 1.6, left: 7 + Math.random() * 5, r: 0.16 + 0.2 * Math.random() }); } }
  /** The others on the crest let go as well. */ chorus(): void { for (const k of this.kin) if (this.party && Math.hypot(k.x - this.party.x, k.z - this.party.z) < 60) this.spawn({ x: k.x, y: k.local.y + k.size * 0.28, z: k.z }, k.size, 30); }
  /** Calls the others to the top of the reef, each to a place of its own round it. */
  assemble(x: number, z: number): void { this.party = { x, z, up: 0 }; this.kin.forEach((k, i) => { const a = 0.7 + i * 2.2; k.x = x + Math.cos(a) * (19 + i * 4); k.z = z + Math.sin(a) * (19 + i * 4); this.walk.push(k, k.size * 0.3); k.speed = 0; k.star.jump(); }); for (const h of this.hunters) { this.drop(h); this.leave(h, 900); this.bring(h, Math.random() * 6.283, 300); } }
  private kinfolk(dt: number): void {
    if (this.party) { const P = this.party; this.risen = damp(this.risen, P.up, 3.2, dt); this.kin.forEach((k, i) => { const y = this.walk.height(k.x, k.z), near = Math.hypot(k.x - this.at.x, k.z - this.at.z) < 200; Object.assign(k.local, { x: k.x, y, z: k.z }); k.star.root.visible = near; if (near) k.star.pose(dt, { x: k.x, y, z: k.z }, k.size, k.arms, { ground: (x, z) => this.walk.height(x, z) }, { way: k.way, pace: 0, hump: 0, flat: P.up < 0 ? 1 : 0, rise: clamp(this.risen - i * 0.06) }); }); return; }
    this.kin.forEach((k, i) => { const d = Math.hypot(k.x - this.at.x, k.z - this.at.z); if (d > 240) this.settle(k, 190); k.timer -= dt; if (k.timer <= 0) { k.timer = 5 + Math.random() * 9; k.goal = k.way + (Math.random() - 0.5) * 2.4; if (Math.hypot(k.x, k.z) > REEFS_EDGE - 50) k.goal = Math.atan2(-k.z, -k.x); } const rest = (Math.sin(this.clock * 0.13 + i * 2) > 0.45); k.way += clamp(wrapAngle(k.goal - k.way), -0.5 * dt, 0.5 * dt); k.speed = damp(k.speed, rest ? 0 : 3.4, 1.5, dt); k.x += Math.cos(k.way) * k.speed * dt; k.z += Math.sin(k.way) * k.speed * dt; if (this.walk.push(k, k.size * 0.3)) k.goal = k.way + 1.4; const y = this.walk.height(k.x, k.z); Object.assign(k.local, { x: k.x, y, z: k.z }); k.star.root.visible = d < 200; if (d < 200) k.star.pose(dt, { x: k.x, y, z: k.z }, k.size, k.arms, { ground: (x, z) => this.walk.height(x, z) }, { way: k.way, pace: k.speed / 3.4, hump: rest ? 0.3 : 0, flat: 0 }); });
  }
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.at.copy(me); const S = this.swell; if (S.update(dt)) for (const s of this.snails.list.slice(0, 5)) if (s.gone <= 0) this.stir({ x: s.x + 3, y: this.walk.height(s.x + 3, s.z), z: s.z }, 1); this.near.value = 0.9 * this.scale; this.me.x = me.x; this.me.z = me.z;
    this.small.update(dt, me, [...dangers, ...this.hunters.map((h): Danger => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: h.mind.speed, reach: h.local.length * (h.mind.mood === 'charge' ? 0.8 : 0.5) }))], near, far, edge); for (const t of this.small.list) if (t.id === 'phragmoceras' && t.gone <= 0 && !t.held) { t.x += WAY.x * S.flow * 11 * dt; t.z += WAY.z * S.flow * 11 * dt; }
    this.snails.update(dt, S, this.me, 52); this.felt += dt; if (this.lamps.update(dt, S, this.me, this.held)) this.felt = 0; for (const h of this.hunters) this.hunt(dt, h); this.kinfolk(dt); for (const l of this.crowns) if (!l.snail && l.wait > 0 && (l.wait -= dt) <= 0) { if (Math.hypot(l.x - me.x, l.z - me.z) > 40) l.snail = true; else l.wait = 4; }
    const reach = 60 + 50 * this.scale, far2 = reach * reach, H = (x: number, z: number) => this.walk.height(x, z); this.snails.list.forEach((s, i) => this.art.snail.set(i, { x: s.x, y: H(s.x, s.z) - 0.04, z: s.z }, s.gone > 0 ? 0 : s.size, s.yaw, 0, this.clock * 3 + i, s.shut < 0.3 ? 0.4 : 0, s.shut));
    this.lamps.list.forEach((s, i) => { const dx = s.x - me.x, dz = s.z - me.z, on = s.gone <= 0 && dx * dx + dz * dz < far2 * 2; this.art.lampshell.set(i, { x: s.x, y: this.terrain.height(s.x, s.z) + s.size * 0.06, z: s.z }, on ? s.size : 0, s.yaw, 0.1, this.clock, 0.2, s.open); });
    this.crowns.forEach((l, i) => { const on = l.snail && (l.x - me.x) ** 2 + (l.z - me.z) ** 2 < 150 * 150, p = on ? this.crown(l, 0.62) : this.at; this.art.platyceras.set(i, p, on ? 2.1 : 0, l.tone * 6.28, 0, 0, 0, 0, 0, 0.25); });
    // Motes in the water show which way it runs.
    const fx = WAY.x * S.flow * S.power * 15 * dt, fz = WAY.z * S.flow * S.power * 15 * dt, W = 24 + 40 * this.scale, wrap = (v: number, c: number) => c + ((((v - c + W) % (2 * W)) + 2 * W) % (2 * W)) - W; for (const q of this.drift) { q.x = wrap(q.x + fx, me.x); q.z = wrap(q.z + fz, me.z); this.dust.add(q.x, me.y + (q.y / 46) * W * 0.55 - 1, q.z, 0.1 + 0.07 * this.scale, BONE, 0.34); }
    this.eggs = this.eggs.filter((q) => (q.left -= dt) > 0); for (const q of this.eggs) { const k = Math.exp(-1.1 * dt); q.vx = q.vx * k + WAY.x * S.flow * S.power * 16 * (1 - k); q.vz = q.vz * k + WAY.z * S.flow * S.power * 16 * (1 - k); q.vy = q.vy * k + 1.5 * (1 - k); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; this.dust.add(q.x, q.y, q.z, q.r, EGGS, 0.95 * clamp(q.left / 2)); }
    this.specks = this.specks.filter((q) => (q.left -= dt) > 0); for (const q of this.specks) { const k = Math.exp(-2 * dt); q.vx = q.vx * k + WAY.x * S.flow * 12 * (1 - k); q.vz = q.vz * k + WAY.z * S.flow * 12 * (1 - k); q.vy = q.vy * k - 1.2 * dt; q.x += q.vx * dt; q.y = Math.max(H(q.x, q.z), q.y + q.vy * dt); q.z += q.vz * dt; this.dust.add(q.x, q.y, q.z, q.r, q.c, 0.75 * clamp(q.left)); } this.dust.send();
  }
}

/** The skin of small growth: its own paint, and a little light from within at the living tips. */ function living(): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }), t = attribute('tint', 'vec4') as any; m.colorNode = vec4(t.xyz, 1); m.emissiveNode = t.xyz.mul(t.w.mul(0.14)); const p = positionLocal as any, near = trodden(); m.positionNode = p.sub((vec3 as any)(0, 1, 0).mul((positionGeometry as any).y.max(0).mul(2.6).mul(near))); return m; }
/** 1 under the player, where small growth is pressed down and litter sinks into the sand. */ const trodden = (): any => { const p = positionLocal as any; return smoothstep((PRESS as any).mul(1.25), (PRESS as any).mul(0.7), p.xz.sub((seen.at as any).xz).length()).mul(smoothstep(4, 2, p.y.sub((seen.at as any).y).abs())); };
/** How far round the player that goes. */ const PRESS = uniform(2);

export function buildReef(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ReefCompany; garden: { near(p: { x: number; z: number }, r: number): Iterable<Local> }; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; warm: number; overcast: number; moon: number } } {
  const group = new THREE.Group(), low = density < 1, layout = layOut(), solids = new Solids(), obstacles: Obstacle[] = [], builders = new Builders(layout.colonies, size, low), lilies = new Lilies(layout.lilies, low), rand = rng(81); group.add(builders.group, lilies.group);
  for (const c of layout.colonies) { const y = bed(c.x, c.z), lumps: number[] = []; if (c.h < c.r * 1.05) { lumps.push(c.x, y + c.h * 0.3, c.z, Math.min(c.h * 0.65, c.r * 0.9)); for (let k = 0; k < 6; k++) lumps.push(c.x + Math.cos(k * 1.047) * c.r * 0.55, y + c.h * 0.3, c.z + Math.sin(k * 1.047) * c.r * 0.55, Math.min(c.h * 0.5, c.r * 0.42)); } else for (let h = c.r * 0.5; h < c.h; h += c.r * 0.7) lumps.push(c.x, y + h, c.z, c.r * 0.88); solids.add(c.x, c.z, lumps); obstacles.push({ x: c.x, z: c.z, r: c.r, wide: c.r, h: c.h, top: y + c.h, slim: false }); }
  // What lies about: single discs of sea lily stems, which quarrymen called screw stones, lengths of stem, valves of lamp shells, twigs of bryozoans and broken coral.
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }); skin.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1);
  skin.positionNode = (positionLocal as any).sub((vec3 as any)(0, 0.6, 0).mul(trodden())); const ends = (t: number) => Math.sqrt(clamp(Math.min(t, 1 - t) / 0.035)), worn = (t: number, v: number): [number, number, number] => { const n = 0.62 + 0.38 * Math.sin(t * 31 + 5 * Math.sin(v * 12.57)) * Math.sin(v * 18.8 + t * 9); return [0.58 * n, 0.44 * n, 0.29 * n]; };
  const disc = new Kit(0.8); disc.surface(6, 18, (u, v) => { const a = v * 6.2832, e = u * 3.1416, w = Math.min(1, Math.sin(e) * 1.5); return [Math.cos(a) * 0.5 * w, 0.1 - Math.cos(e) * -0.1, Math.sin(a) * 0.5 * w]; }, { color: (u) => (u < 0.13 || u > 0.87 ? [0.35, 0.28, 0.2] : [0.66, 0.55, 0.37]) }); const stem = new Kit(0.8); stem.tube([[0, 0.07, -0.5], [0.05, 0.07, -0.1], [-0.02, 0.07, 0.2], [0.04, 0.07, 0.5]], (t) => 0.07 * (1 + 0.14 * Math.sin(t * 120)) * ends(t), { color: (t) => { const n = 0.72 + 0.28 * Math.sin(t * 120); return [0.64 * n, 0.5 * n, 0.34 * n]; } }, 46, 8);
  const valve = new Kit(0.7); valve.surface(8, 24, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u, rib = 1 + 0.035 * Math.sin(a * 22) * u; return [Math.sin(a) * 0.5 * r * rib, 0.2 * Math.sqrt(Math.max(0, 1 - r ** 2.4)) + 0.01, Math.cos(a) * 0.44 * r * rib]; }, { color: (u, v) => { const n = 0.7 + 0.3 * Math.sin(u * 24 + Math.sin(v * 6.28)); return [0.58 * n, 0.46 * n, 0.33 * n]; } }); const twig = new Kit(0.7); twig.tube([[0, 0.05, -0.5], [0.05, 0.08, -0.1], [0, 0.06, 0.2], [-0.08, 0.1, 0.5]], (t) => 0.06 * (1.1 - 0.3 * t) * ends(t), { color: worn }, 22, 8); twig.tube([[0.03, 0.06, 0], [0.18, 0.12, 0.18], [0.27, 0.18, 0.36]], (t) => 0.05 * (1.1 - 0.3 * t) * ends(t), { color: worn }, 16, 7);
  const strew = (count: number, big: () => number, thick: (s: number) => number): Spot[] => { const out: Spot[] = []; for (let i = 0; i < count * 14 && out.length < count; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * (REEFS_EDGE + 60), x = Math.cos(a) * d, z = Math.sin(a) * d, patch = Math.sin(x / 23 + 1.7 * Math.sin(z / 31)) * Math.sin(z / 19 + 1.3 * Math.sin(x / 27)); if (Math.hypot(bed(x + 1.5, z) - bed(x - 1.5, z), bed(x, z + 1.5) - bed(x, z - 1.5)) > 1.5 || rand() > thick(rise(x, z)) * (0.2 + 0.9 * smooth(-0.1, 0.6, patch))) continue; const s = big(); out.push({ x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.4, sink: s * 0.03 }); } return out; }, foot = (s: number) => lerp(0.35, 1, smooth(0, 0.08, s)) * smooth(0.9, 0.3, s);
  const things = [new Lying(terrain, plain(disc), skin, low ? 220 : 520, strew(9000, () => 0.35 + rand() ** 2 * 0.75, foot), !low), new Lying(terrain, plain(stem), skin, low ? 60 : 150, strew(2000, () => 1.2 + rand() ** 2 * 3, foot), !low), new Lying(terrain, plain(valve), skin, low ? 90 : 220, strew(3400, () => 0.8 + rand() ** 2 * 2, foot), !low), new Lying(terrain, plain(twig), skin, low ? 60 : 160, strew(2200, () => 1.1 + rand() ** 2 * 2.4, foot), !low)]; // Small growth between the big colonies: branching and lace bryozoans, each no taller than a finger is wide. They bend under whoever walks over them.
  const sprouts = [['twigs', 1.2, 3], ['lace', 1, 2.6]] as const; sprouts.forEach(([form, a, b], n) => { const g = builder(form, 5 + n, form === 'lace' ? 0 : low ? 0 : 1); things.push(new Lying(terrain, g, living(), low ? 50 : 130, strew(2600, () => lerp(a, b, rand() ** 2), (s) => 0.5 + 0.5 * smooth(0, 0.1, s)), !low)); });
  for (const t of things) { t.every = 14; t.flat = true; group.add(t.mesh); }
  const company = new ReefCompany(terrain, solids, layout, low), S = company.swell, PAGE: Record<string, string> = { honeycomb: 'favosites', chain: 'halysites', sun: 'heliolites', horn: 'ketophyllum', lace: 'fenestella', dome: 'stromatoporoid', crust: 'stromatoporoid' };
  return { group, obstacles, solids, company,
    garden: { *near(p, r) { for (const c of layout.colonies) { const id = PAGE[c.form]; if (id && Math.hypot(c.x - p.x, c.z - p.z) < r + c.r) yield { id, x: c.x, y: bed(c.x, c.z) + c.h * 0.6, z: c.z, length: c.r * 2 }; } for (const l of layout.lilies) if (l.h > 16 && Math.hypot(l.x - p.x, l.z - p.z) < r) yield { id: 'gissocrinus', ...company.crown(l, 0.3), length: l.h }; } },
    update(eye, me) { company.scale = me.scale; PRESS.value = company.me.length * 0.5; seen.at.value.copy(me.position); seen.wide.value = Math.min(4, 1.1 * Math.pow(Math.max(0.3, me.scale), 0.9) + 0.25); builders.update(eye); lilies.update(eye, S); for (const t of things) t.update(eye, low ? 75 : 120); },
    weather: () => { const d = company.dusk, f = S.flow * S.power; return { murk: 0, dark: 0.62 * d, warm: 0.75 * d, overcast: 0.7 * d, moon: 0.15 * d, roar: 0.08 + 0.3 * Math.min(1.6, Math.abs(f)), x: WAY.x * f * 9, z: WAY.z * f * 9 }; } };
}
