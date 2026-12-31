import * as THREE from 'three/webgpu';
import { attribute, bool, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, screenCoordinate, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { Eased } from '../core/motion.ts';
import { clamp, damp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { craterFlock } from '../creature/iowa.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { mix3 } from '../creature/scorpions.ts';
import { pentecopterusTroupe, type PentecopterusBody } from '../creature/pentecopterus.ts';
import type { Troupe } from '../creature/rig.ts';
import type { Company } from '../game/chapter.ts';
import { ADULT, ARCHEOGNATHUS, bed, cover, Crags, CRATER, inside, layOut, lip, LONERS, Loners, lumps, Motes, Raptor, Strays, Swarms, Tide, type Block, type Crater, type Event, type Loner, type Target } from '../game/crater.ts';
import { Storm } from './storm.ts';
import type { Tuft } from '../game/crater-last.ts';
import { mode } from '../game/mode.ts';
import type { Diet } from '../game/needs.ts';
import type { Body, Place } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { beds, Garden, rooted, shaped } from './garden.ts';
import { Lying, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture, shaleTexture } from './textures.ts';
import { pit, type Climate } from './water.ts';
import { hollow } from './wet.ts';

/** Clear, warm water on top and black water below. That the bottom water held little or no oxygen is read from the rock; the colours, and how sharp the line between the two was, are our guess. */
export const CRATER_WATER: Climate = {
  below: [0.012, 0.045, 0.05], level: [0.045, 0.2, 0.215], above: [0.4, 0.86, 0.8], haze: 0.0056, absorb: [1.7, 0.82, 0.88], glow: 0.62, sun: 0xfff1d0, sunlight: 4.4, sky: 0x9fdcd8, bounce: 0x4c4a3a, skylight: 0.85, fill: 0.62,
  mirror: [[0.02, 0.03, 0.03], [0.09, 0.24, 0.25], [1.0, 1.5, 1.4]], exposure: 1.12, ripple: 0.62, shafts: 0.24, snow: [0.6, 0.72, 0.62], lamp: 0.55, deep: { dark: [0.0036, 0.0058, 0.0052], thick: 1.9, fall: 300, mist: [0.17, 0.27, 0.2] },
};

/** Colour and bumps of broken limestone and sandstone, laid on from three sides, so that a wall shows them as well as a floor. */
function stone(size: number, span: number): { colour: any; bump: any } {
  const p = positionWorld as any, n = (normalWorldGeometry as any).abs().pow(4) as any, w = n.div(n.x.add(n.y).add(n.z)), grain = mudTexture(size), slab = shaleTexture(size), on = (t: THREE.Texture, s: number, x: number) => (texture(t, p.zy.div(s).add(x)) as any).mul(w.x).add((texture(t, p.xz.div(s).add(x)) as any).mul(w.y)).add((texture(t, p.xy.div(s).add(x)) as any).mul(w.z)) as any, a = on(grain, span, 0), b = on(slab, span * 3.7, 0.37), c = size > 256 ? on(grain, span / 4.3, 0.71) : null, tone = a.a.mul(0.45).add(b.a.mul(0.6)).add(c ? c.a.sub(0.5).mul(0.42) : 0);
  return { colour: mix(vec3(0.095, 0.092, 0.078), vec3(0.47, 0.43, 0.33), smoothstep(0.24, 0.92, tone)).mul(hollow(a.b)).mul(hollow(b.b, 0.8)), bump: a.xy.sub(0.5).mul(1.0).add(b.xy.sub(0.5).mul(0.9)).add(c ? c.xy.sub(0.5).mul(0.7) : 0) };
}
/** Pale, gritty mud among broken rock above, bare rock where a wall stands, and black mud in even layers where nothing ever stirs it. */
function rubble(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), p = (positionWorld as any).xz, a = texture(grain, p.div(8.3)) as any, b = texture(grain, p.yx.div(39).add(0.37)) as any, big = texture(mask, p.div(410)) as any, mid = texture(mask, p.yx.div(63).add(0.31)) as any, y = (positionWorld as any).y;
  const dug = smoothstep(0.06, 0.6, attribute('dug', 'float')), tone = a.a.mul(0.4).add(b.a.mul(0.36)).add(big.g.mul(0.36)), pale = mix(vec3(0.13, 0.125, 0.095), vec3(0.44, 0.405, 0.3), smoothstep(0.26, 0.92, tone)), film = smoothstep(0.5, 0.72, mid.r.add(a.a.sub(0.5).mul(0.5))), rock = stone(size, 17), bare = smoothstep(0.5, 0.62, mid.g.mul(0.62).add(big.r.mul(0.5)).add(a.a.sub(0.5).mul(0.3))).mul(0.85), steep = smoothstep(0.9, 0.76, (normalWorldGeometry as any).y.add(a.a.sub(0.5).mul(0.08))).max(bare);
  const deep = smoothstep(-126, -172, y.add(mid.r.sub(0.5).mul(34))), soil = mix(mix(pale, pale.mul(vec3(0.55, 0.72, 0.5)), film.mul(0.5)), mix(vec3(0.02, 0.021, 0.022), vec3(0.075, 0.073, 0.066), smoothstep(0.4, 0.95, tone)), deep), wall = mix(rock.colour, rock.colour.mul(0.3), deep);
  m.colorNode = vec4(mix(mix(soil, wall, steep), vec3(0.03, 0.03, 0.03).mul(a.a.add(0.5)), dug.mul(0.7)), 1); m.roughnessNode = mix(float(0.94), float(0.78), deep); m.metalness = 0;
  const dent = a.xy.sub(0.5).mul(0.95).add(b.xy.sub(0.5).yx.mul(0.8)); m.normalNode = cameraViewMatrix.mul(vec4(mix(normalWorldGeometry.add(vec3(dent.x, 0, dent.y)), normalWorldGeometry.add(vec3(rock.bump.x, rock.bump.y, rock.bump.y.negate())), steep).normalize(), 0)).xyz.normalize(); return m;
}
export const CRATER_FLOOR: Floor = { size: 300, cells: 500, deep: 1, heap: 0.5, height: bed, material: rubble, span: 3900, coarse: 13 };

/** A block with flat, broken faces: a box from which slices were struck off, its beds of rock standing out by a little, and its edges chipped. It reaches one unit to every side and stands one unit high. */
export function block(seed: number, fine = 1): THREE.BufferGeometry {
  const r = rng(seed), n = Math.round(12 * fine), g = new THREE.BoxGeometry(2, 1, 2, n, Math.max(2, n), n).toNonIndexed(), p = g.attributes.position as THREE.BufferAttribute, q = new THREE.Vector3(), step = 1 + Math.floor(r() * 3);
  // Seen from below a block only narrows a little, or it would look as if it hung over the ground.
  const cuts = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4 + r() * 0.8, up = i < step ? 1.1 + r() * 1.6 : i < 6 ? 0.45 + r() * 0.8 : (r() - 0.12) * 0.8, v = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize(); return { v, d: (Math.abs(v.x) + Math.abs(v.z)) * lerp(0.62, 0.84, r()) + Math.abs(v.y) * 0.5 * lerp(0.55, 0.9, r()) }; });
  const beds = Array.from({ length: 12 }, () => (r() - 0.5) * 0.11), lean = (r() - 0.5) * 0.5, sx = r() * 90 + 50, chip = (x: number, y: number, z: number) => fbm(x * 3.1 + sx + y * 1.7, z * 3.1 + sx - y * 2.3, 2, seed) - 0.5;
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i); for (const c of cuts) { const over = q.dot(c.v) - c.d; if (over > 0) q.addScaledVector(c.v, -over); }
    if (fine >= 0.5) { const l = (q.y + 0.5 + q.x * lean * 0.2) * 7, side = 1 + beds[clamp(Math.floor(l), 0, 11)] * smooth(0.02, 0.2, q.y + 0.5) + chip(q.x, q.y, q.z) * 0.16; q.x *= side; q.z *= side; q.y += chip(q.z + 7, q.y, q.x) * 0.1 * smooth(-0.3, 0.3, q.y); }
    p.setXYZ(i, q.x, q.y + 0.5, q.z);
  }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
/** Whatever stands between the lens and the player thins out in a fine grain, as the corals of the bay do. */
function parting(m: THREE.MeshStandardNodeMaterial): void {
  const p = positionWorld as any, eye = cameraPosition as any, to = (seen.at as any).sub(eye), far = to.dot(to).max(1e-3), along = p.sub(eye).dot(to).div(far), off = p.sub(eye.add(to.mul(along.clamp(0, 1)))).length(), W = seen.wide as any, open = smoothstep(W.mul(0.95), W.mul(0.6), off).mul(smoothstep(1.0, 0.85, along)).max(smoothstep(W.mul(1.0), W.mul(0.55), p.sub(eye).length())), s = screenCoordinate as any, dots = s.x.mul(0.06711056).add(s.y.mul(0.00583715)).fract().mul(52.9829189).fract();
  m.maskNode = open.mul(1.02).lessThan(dots.add(0.015)); m.maskShadowNode = bool(true);
}
function blockSkin(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }), k = attribute('hue', 'float') as any, rock = stone(size, 13), y = (positionWorld as any).y, up = smoothstep(0.55, 0.95, (normalWorldGeometry as any).y), mask = texture(maskTexture(size), (positionWorld as any).xz.div(47)) as any, deep = smoothstep(-124, -172, y), dust = up.mul(smoothstep(0.3, 0.7, mask.g)), tint = mix(vec3(1.12, 1.0, 0.82), vec3(0.72, 0.82, 0.88), k) as any;
  const wet = rock.colour.mul(tint).mul(k.mul(5.7).fract().mul(0.5).add(0.72)); m.colorNode = vec4(mix(mix(wet, vec3(0.31, 0.3, 0.22).mul(mask.a.mul(0.6).add(0.7)), dust.mul(0.55)), mix(wet.mul(0.22), vec3(0.03, 0.03, 0.03), dust.mul(0.8)), deep), 1);
  m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(rock.bump.x, rock.bump.y.mul(0.6), rock.bump.y.negate()).mul(0.8)).normalize(), 0)).xyz.normalize(); parting(m); return m;
}
/** Every block on the slope, of which those around the eye are drawn. */
class Blocks {
  readonly group = new THREE.Group(); private kinds: { mesh: THREE.InstancedMesh; list: Block[] }[]; private last = new THREE.Vector3(1e9, 0, 0); private reach = 0;
  constructor(list: Block[], size: number, low: boolean) { const skin = blockSkin(size); this.kinds = [0, 1, 2, 3, 4, 5].map((k) => { const mine = list.filter((o) => o.shape === k), g = block(17 + k * 7, low ? 0.5 : 1); g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(mine.length), 1)); const mesh = new THREE.InstancedMesh(g, skin, mine.length); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); return { mesh, list: mine }; }); }
  update(eye: THREE.Vector3, reach: number): void {
    if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 30 && Math.abs(reach - this.reach) < 40) return; this.last.copy(eye); this.reach = reach; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3();
    for (const { mesh, list } of this.kinds) { let n = 0; for (const o of list) { if (Math.hypot(o.x - eye.x, o.z - eye.z) > reach) continue; mesh.setMatrixAt(n, M.compose(at.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.yaw), s.set(o.a, o.h, o.b))); (mesh.geometry.attributes.hue as THREE.BufferAttribute).setX(n++, o.tone); } mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.hue.needsUpdate = true; }
  }
}
/** Small splinters of the same rock. */
function chips(size: number): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }), rock = stone(size, 5), deep = smoothstep(-124, -172, (positionWorld as any).y); m.colorNode = vec4(rock.colour.mul(mix(float(1.05), float(0.24), deep)), 1); return m; }

const FOLK: Species[] = [
  { id: 'iowafish', style: 'zip', length: [13, 17], count: 6, high: [5, 16], pace: 9, kick: 20, beat: 2.6, side: -1 },
  { id: 'leperditicopid', style: 'walk', length: [0.8, 1.8], count: 46, high: [0, 0], pace: 1.5, kick: 0, beat: 3, side: 0, lift: 0.2 },
  { id: 'linguloid', style: 'stand', length: [2.4, 3.8], count: 52, high: [0, 0], pace: 0, kick: 0, beat: 3, side: -1, lift: 0.02 },
];
/** How they live is our guess. Fish like this had no jaws and probably sifted the mud. */
const DIETS: Record<string, Diet> = { iowafish: { lasts: 75, fills: 20, range: 80, wakes: 230, rests: 14 } };
/** A lampshell stands upright, its opening to the water. */
class Upright { private flock: Flock; readonly mesh: THREE.Mesh; room = 0; constructor(f: Flock) { this.flock = f; this.mesh = f.mesh; } moved(i: number): void { this.flock.moved(i); } set(i: number, p: { x: number; y: number; z: number }, size: number, yaw: number, pitch: number, phase: number, effort: number, act = 0, bend = 0, roll = 0): void { this.flock.set(i, p, size, yaw, pitch + 1.5, phase, effort, act > 0 ? 1 - act : 0, bend, roll); } }
const CRATERFOLK: Folk = { species: FOLK, diets: DIETS, flock: (id, count, detail) => { const f = craterFlock(id === 'iowafish' ? 'astraspis' : id, count, detail); return (id === 'linguloid' ? new Upright(f) : f) as Flock; }, dim: (x) => smooth(-130, 60, x) };
const BULKS: Record<string, Bulk> = { leperditicopid: { front: 0.45, back: 0.45, wide: 0.24, tall: 0.24 }, iowafish: { front: 0.46, back: 0.4, wide: 0.12, tall: 0.09 }, linguloid: { front: 0.12, back: 0.12, wide: 0.12, tall: 0.4 }, decoracaris: { front: 0.45, back: 0.42, wide: 0.13, tall: 0.12 }, iosuperstes: { front: 0.4, back: 0.4, wide: 0.12, tall: 0.14 }, winneshiekia: { front: 0.45, back: 0.45, wide: 0.13, tall: 0.07 }, iowagnathus: { front: 0.48, back: 0.44, wide: 0.05, tall: 0.07 } };

/** The player, as the hunters know it. */
export interface Quarry extends Target { open: boolean; kind: 'conodont' | 'scorpion' }
export interface Hunter { id: 'pentecopterus' | 'archeognathus'; mind: Raptor; local: Local; slot: number; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Loner | null; meal: { at: Loner; left: number } | null; body: PentecopterusBody | null; eased: Eased; /** Kept away, or led by the life being played. */ away: boolean; led: boolean }
export type News = { hunter: Hunter; what: Event | 'seen' | 'left' | 'caught'; id?: string };
const OFF = 26, PATIENCE = 34, STIRS = 14;

/** Everybody over the slope, whoever is being played. */
export class CraterCompany implements Company {
  /** Only the mud of the last storm needs it. */ readonly storm = new Storm(); readonly root = new THREE.Group(); readonly small: Dwellers; readonly tide = new Tide(); readonly swarms: Swarms; readonly loners: Loners; readonly motes: Motes; readonly strays: Strays; readonly hunters: Hunter[] = []; readonly news: News[] = []; readonly crater: Crater; readonly crags: Crags; readonly dust: Dust; quarry: Quarry | null = null; near: Local[] = []; scale = 1; /** Small swimmers that the player has raked out of the threads. */ stirs: { x: number; y: number; z: number; yaw: number; length: number; phase: number }[] = []; /** Tufts of threads that something can hide in. */ tufts: Tuft[] = []; /** Whether the current carries food that is worth seeing. */ streams = true; /** What the tide has just begun to do. */ turn: ReturnType<Tide['update']> = null; running = false;
  private ground: Terrain; private mites: Flock; private art: Record<string, Flock> = {}; private archeo: Flock; private troupe: Troupe; private lens = uniform(2); private me = new THREE.Vector3(); private look = 0; private clock = 0; private far = 200; private puffs: { x: number; y: number; z: number; r: number; left: number; dark: boolean }[] = [];
  floor = (x: number, z: number) => this.ground.height(x, z);
  constructor(terrain: Terrain, solids: Solids, crater: Crater, low: boolean) {
    this.storm.wait = 1e9;
    this.ground = terrain; this.crater = crater; this.crags = new Crags(crater.blocks, (x, z) => terrain.height(x, z)); this.small = new Dwellers(terrain, solids, low ? 0.6 : 1, low ? 0.75 : 1, rng(466), CRATERFOLK); this.root.add(this.small.root);
    this.swarms = new Swarms(low ? 4 : 5, low ? 20 : 28); this.loners = new Loners(LONERS, low ? 0.8 : 1); this.motes = new Motes(low ? 50 : 72); this.strays = new Strays(low ? 6 : 8); const total = this.swarms.list.reduce((n, s) => n + s.list.length, 0) + this.strays.list.length + STIRS; this.mites = craterFlock('ceratiocaris', total, low ? 0.45 : 0.7); this.mites.room = 0.5; this.root.add(this.mites.mesh);
    for (const k of LONERS) { const n = this.loners.list.filter((t) => t.id === k.id).length, f = this.art[k.id] = craterFlock(k.id, n, low ? 0.7 : 1.2); f.room = 0.3; this.root.add(f.mesh); }
    this.archeo = craterFlock('archeognathus', 2, low ? 0.8 : 1.3); this.archeo.room = 0.25; const giants = pentecopterusTroupe(3, low ? 0.6 : 1.2); this.troupe = giants.troupe; this.troupe.room = 0.12; this.root.add(this.archeo.mesh, this.troupe.mesh);
    const add = (id: Hunter['id'], slot: number, length: number, body: PentecopterusBody | null) => this.hunters.push({ id, slot, mind: new Raptor(id === 'pentecopterus' ? ADULT : ARCHEOGNATHUS, Math.random, length), local: { id, x: 0, y: -999, z: 0, length }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, body, eased: new Eased(), away: false, led: false });
    add('pentecopterus', 0, 94, giants.animal()); add('pentecopterus', 1, 81, giants.animal()); add('pentecopterus', 2, 168, giants.animal()); add('archeognathus', 0, 31, null); add('archeognathus', 1, 27, null); this.giant.away = true;
    this.dust = new Dust(low ? 420 : 760, { near: this.lens, soft: 0.02 }); this.root.add(this.dust.mesh);
  }
  /** The largest of all, who only comes in the last chapter. */
  get giant(): Hunter { return this.hunters[2]; }
  get water() { return { lid: this.tide.lid, floor: this.floor }; }
  covered(p: { x: number; y: number; z: number }): number { return cover(this.crater, p); }
  *all(): Generator<Local> { yield* this.near; yield* this.small.locals(); yield* this.loners.all(); for (const h of this.hunters) if (!h.away) yield h.local; for (const s of this.swarms.list) { const m = s.list.find((o) => o.gone <= 0); if (m) yield { id: 'iowaceratiocaris', x: m.x, y: m.y, z: m.z, length: m.length * 2 }; } }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) if (!away(t)) yield wanderer(t, BULKS[t.id], { floor: t.id === 'linguloid' || t.id === 'leperditicopid', rooted: t.id === 'linguloid' });
    for (const t of this.loners.list) if (t.gone <= 0 && !t.held) { const b = BULKS[t.id], L = t.length; yield { at: t, x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch, front: b.front * L, back: b.back * L, wide: b.wide * L, tall: b.tall * L }; }
    for (const h of this.hunters) if (!h.away) { const m = h.mind, L = h.local.length, hot = m.mood === 'spring' || m.mood === 'rear', big = h.id === 'pentecopterus', touches: Place[] = h.prey ? [h.prey] : hot && h.onMe ? [this.me] : []; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * (big ? 0.42 : 0.46), back: L * 0.42, wide: L * (big ? 0.09 : 0.05), tall: L * (big ? 0.045 : 0.07), touches, rooted: hot || big }; }
  }
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.me.set(x, 0, z); this.far = far; const w = this.water, me = { x, z }; this.small.gather(x, z, near, far, edge); this.swarms.gather(me, near + 20, Math.max(120, far * 0.8), w, this.tide.flow); this.loners.gather(me, near, far, w); this.motes.gather(me, this.wide, w.floor, this.tide.flow); this.news.length = this.puffs.length = 0; this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.off = h.waits = 0; h.full = 5 + i * 3; h.led = false; if (h !== this.giant) this.bring(h, far * (0.75 + 0.2 * (i % 2))); else h.away = true; });
  }
  private get wide(): number { return Math.min(260, 70 + this.far * 0.45); }
  /** Puts a hunter down out of sight: a sea scorpion on a rock above the dead water, the big conodont over the line. */
  bring(h: Hunter, r: number): void {
    const m = h.mind; h.eased.forget(); if (m.how.lies) { const all = this.crater.piles.filter((p) => p.top > this.tide.lid + 24 && inside(p.x, p.z) > -150 && this.hunters.every((o) => o === h || o.away || Math.hypot(o.mind.goal.x - p.x, o.mind.goal.z - p.z) > 60)).map((p) => ({ p, d: Math.hypot(p.x - this.me.x, p.z - this.me.z) })).sort((a, b) => Math.abs(a.d - r) - Math.abs(b.d - r)), at = all.length ? all[Math.floor(Math.random() * Math.min(3, all.length))].p.perch : null; if (at) { m.place(at.x, at.y + at.h + m.length * 0.085, at.z, Math.atan2(this.me.x - at.x, this.me.z - at.z)); m.mood = 'rest'; return; } }
    const a = Math.random() * 6.283, x = clamp(this.me.x + Math.sin(a) * r, -150, 420), z = this.me.z + Math.cos(a) * r; m.place(x, Math.max(this.floor(x, z) + 20, this.tide.lid + 14), z, a);
  }
  /** A sea scorpion whose rock is about to be drowned looks for a higher one. */
  private move(h: Hunter): void { const m = h.mind; let best = null, d = 1e9; for (const p of this.crater.piles) { if (p.top < this.tide.lid + 40 || inside(p.x, p.z) < -150 || this.hunters.some((o) => o !== h && !o.away && Math.hypot(o.mind.goal.x - p.x, o.mind.goal.z - p.z) < 60)) continue; const k = Math.hypot(p.x - m.x, p.z - m.z) + 0.55 * Math.hypot(p.x - this.me.x, p.z - this.me.z); if (k > 40 && k < d) { d = k; best = p; } } if (best) { const b = best.perch; Object.assign(m.goal, { x: b.x, y: b.y + b.h + m.length * 0.085, z: b.z }); if (m.mood === 'rest') m.mood = 'home'; } }
  drop(h: Hunter): void { if (h.meal) { h.meal.at.held = false; h.meal = null; } h.prey = null; h.onMe = false; }
  /** The player has got away, or has been bitten: it goes after somebody else for a while. */
  leave(h: Hunter, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); if (h.mind.how.lies) this.move(h); }
  puff(x: number, y: number, z: number, r: number, dark = false): void { this.puffs.push({ x, y, z, r, left: 1, dark }); if (this.puffs.length > 14) this.puffs.shift(); }

  private hunt(dt: number, h: Hunter): void {
    if (h.away) { h.local.y = -999; return; } h.local.length = h.mind.length; const m = h.mind, me = this.quarry, w = { lid: this.tide.lid, floor: h.id === 'pentecopterus' ? this.crags.height : this.floor }; if (h.led) { Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); return; }
    if (Math.hypot(m.x - this.me.x, m.z - this.me.z) > Math.max(420, this.far * 1.7)) { this.drop(h); this.bring(h, this.far * 0.95); } h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    const big = h.id === 'pentecopterus', fair = !!me && me.open && (big ? me.length > 9 && me.length < 75 : me.kind === 'conodont' && me.length < 12), mine = fair && h.keen && h.full <= 0 && !h.meal, d = me ? Math.hypot(me.x - m.x, me.y - m.y, me.z - m.z) : 1e9, sight = m.how.sight * mode.sight * (this.crater.piles.length && me && me.length < 20 && big ? 0.62 : 1);
    if (h.meal) { const M = h.meal, q = m.mouth; M.left -= dt; M.at.held = true; M.at.x = q.x; M.at.y = q.y; M.at.z = q.z; M.at.yaw = m.yaw + 1.4; if (m.mood !== 'feed') m.feed(M.left + 1); if (M.left <= 0) { this.loners.take(M.at); h.meal = null; h.full = 16 + Math.random() * 14; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0) {
      h.waits += dt; if (mine && d < sight && me!.cover < m.how.reach && !me!.dark) { h.onMe = true; h.waits = 0; this.news.push({ hunter: h, what: 'seen' }); }
      else if ((!mine || h.waits > PATIENCE) && (this.look -= dt) < 0) { this.look = 0.4; let k = m.how.sight * 0.95; for (const t of this.loners.list) if (t.gone <= 0 && !t.held && t.y > w.lid && (big ? t.length > 11 : t.length < 9)) { const q = Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z); if (q < k) { k = q; h.prey = t; } } }
    }
    if (h.onMe && !fair) { h.onMe = false; m.calm(); } const t = h.prey; if (t && (t.gone > 0 || t.held)) h.prey = null; if (big && m.resting && m.goal.y < this.tide.lid + 16) this.move(h);
    const target: Target | null = h.onMe ? me : h.prey ? { x: t!.x, y: t!.y, z: t!.z, length: t!.length, cover: this.covered(t!), dark: t!.y < w.lid - 6, stir: 0.4 } : null, event = m.update(dt, h.meal ? null : target, w, h.onMe ? mode.sight : 1); if (h.onMe && event) this.news.push({ hunter: h, what: event });
    if (h.onMe) { if (event === 'quit') { this.leave(h); this.news.push({ hunter: h, what: 'left' }); } }
    else if (target && t) { if (event === 'springs') this.loners.startle(t, m, w); if (event === 'bite') { h.meal = { at: t, left: big ? 8 : 4 }; h.prey = null; this.puff(t.x, t.y, t.z, t.length * 0.4); this.news.push({ hunter: h, what: 'caught', id: t.id }); } else if (event === 'quit' || (event === 'miss' && Math.random() < 0.5)) { h.prey = null; h.full = 6 + Math.random() * 6; m.calm(); } }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z });
  }
  /** Draws one hunter where its mind has got to. */
  private show(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length; if (!h.body) { this.archeo.set(h.slot, m, h.away ? 0 : L, m.yaw, m.pitch, m.phase, 0.5 + 0.7 * clamp(m.speed / m.how.spring * 1.6), m.reach, clamp(m.turn * 0.22, -0.4, 0.4), -clamp(m.turn * 0.2, -0.4, 0.4)); return; }
    if (h.away) { this.troupe.hide(h.slot); return; } const b = h.body, q = h.eased.follow([m.x, m.y, m.z, m.yaw, m.pitch, 0, 0, 0, 0, -clamp(m.turn * 0.25, -0.4, 0.4)], L, this.clock), stands = m.resting || (m.mood === 'feed' && m.vy > -3 && Math.abs(m.y - m.goal.y) < 6) || (m.mood === 'rear' && m.y - this.crags.height(m.x, m.z) < L * 0.14); b.length = L; b.swim = stands ? 0 : 1; b.reach = m.reach; b.grip = m.grip; b.feed = m.mood === 'feed' ? 1 : 0; if (Math.hypot(b.x - q[0], b.z - q[2]) > L * 1.5) b.place(q[0], q[1], q[2], q[3]); b.x = q[0]; b.y = q[1]; b.z = q[2]; b.yaw = q[3]; b.pitch = q[4]; b.roll = q[9]; b.update(dt, stands ? this.crags.height : undefined); this.troupe.show(h.slot, b.pose);
  }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.me.copy(me); this.far = far; this.clock += dt; this.storm.update(dt, false); this.turn = this.running ? this.tide.update(dt) : null; const w = this.water, flow = this.tide.flow; pit.lid.value = w.lid; pit.used.value = damp(pit.used.value, me.y < w.lid ? 1 : 0, me.y < w.lid ? 0.9 : 2.4, dt); this.lens.value = 1.2 + this.scale * 1.4;
    const fear: { x: number; y: number; z: number; reach: number; at?: unknown }[] = dangers.map((e) => ({ x: e.x, y: e.y, z: e.z, reach: e.reach * smooth(0, 14, e.speed + e.reach * 0.2) })); for (const h of this.hunters) if (!h.away) { const m = h.mind; fear.push({ x: m.x, y: m.y, z: m.z, reach: m.resting ? m.length * 0.35 : m.length * 0.75, at: h.prey }); } const crowd = [...fear]; for (const t of this.loners.list) if (t.id === 'iowagnathus' && t.gone <= 0) crowd.push({ x: t.x, y: t.y, z: t.z, reach: t.length * 0.5, at: t });
    this.small.update(dt, me, dangers, near, far, edge); this.swarms.update(dt, crowd, me, Math.max(170, far), w, flow); this.loners.update(dt, fear, me, far, w, this.swarms); if (this.streams) { this.motes.update(dt, me, this.wide, flow, { lid: w.lid, floor: this.crags.height }); this.strays.update(dt, me, this.wide * 0.8, flow, w); } for (const h of this.hunters) { this.hunt(dt, h); this.show(dt, h); } this.draw(dt);
  }
  private draw(dt: number): void {
    let i = 0; for (const s of this.swarms.list) for (const m of s.list) { this.mites.set(i++, m, m.gone > 0 ? 0 : m.length, m.yaw, m.pitch, m.phase, 0.5 + m.speed * 0.02, 0, 0); }
    for (const m of this.strays.list) this.mites.set(i++, m, m.gone > 0 || !this.streams ? 0 : m.length, m.yaw, m.pitch, m.phase, 0.6, 0, 0);
    for (let k = 0; k < STIRS; k++) { const m = this.stirs[k]; if (m) this.mites.set(i++, m, m.length, m.yaw, 0.2, m.phase, 1.4, 0, 0); else this.mites.set(i++, this.strays.list[0], 0, 0, 0, 0, 0, 0, 0); }
    for (const t of this.loners.list) this.art[t.id].set(t.slot, t, t.gone > 0 ? 0 : t.length, t.yaw, t.mood === 'torn' ? t.pitch - 0.4 : t.pitch, t.phase, 0.55 + clamp(t.speed / 70) * 0.6, t.act, clamp(t.bank * 0.16, -0.35, 0.35), t.mood === 'torn' ? 0.9 + 0.5 * Math.sin(t.phase) : -clamp(t.bank * 0.2, -0.4, 0.4));
    if (this.streams) for (const m of this.motes.list) if (m.live) { const g = 0.72 + 0.28 * Math.sin(m.seed * 3); this.dust.add(m.x, m.y, m.z, m.r * 2, [1.15 * g, 0.5 * g, 0.12], 0.95); }
    for (const t of this.loners.list) if (t.mood === 'torn' && t.gone <= 0) for (let k = 0; k < 7; k++) this.dust.add(t.x + Math.sin(t.phase * 0.9 + k * 2) * k * 0.8, t.y + k * 2.2, t.z + Math.cos(t.phase * 0.8 + k * 1.7) * k * 0.8, 1.6 + k * 0.5, [0.75, 0.32, 0.2], 0.4 * (1 - k / 7));
    this.puffs = this.puffs.filter((p) => (p.left -= dt * 0.55) > 0); for (const p of this.puffs) for (let k = 0; k < 9; k++) { const a = k * 2.4, r = p.r * (1.25 - p.left) * (0.4 + (k % 3) * 0.3); this.dust.add(p.x + Math.cos(a) * r, p.y + ((k % 4) - 1.2) * p.r * 0.25 + (1 - p.left) * p.r * 0.3, p.z + Math.sin(a) * r, p.r * (1.5 - p.left * 0.6), p.dark ? [0.03, 0.03, 0.035] : [0.4, 0.38, 0.29], 0.2 * p.left); } this.dust.send();
  }
}

/** Limp, hair-thin threads that sway up, lean over and hang down again, and fork now and then. Threads like these lie in the shale; how they stood is a guess. */
function wisps(k: Kit, seed: number, count: number): Kit {
  const r = rng(seed * 77 + 5); for (let i = 0; i < count; i++) {
    const a = r() * 6.283, foot = r() * 0.16, top = 0.35 + r() * 0.65, out = 0.12 + r() * 0.5, limp = r() * 0.55, w1 = (r() - 0.5) * 0.16, w2 = r() * 6.283, turn = (r() - 0.5) * 2.4, old = 0.7 + r() * 0.6, gold = r() * r();
    const at = (t: number): P3 => { const q = a + turn * t, d = foot + out * t ** 1.5; return [Math.cos(q) * d + Math.sin(t * 7 + w2) * w1 * t, top * (t - limp * t ** 3) - 0.02, Math.sin(q) * d + Math.cos(t * 6 + w2) * w1 * t]; };
    const color = (t: number): P3 => mix3([0.07 * old, 0.1 * old, 0.035], mix3([0.24 * old, 0.33 * old, 0.1], [0.42 * old, 0.36 * old, 0.13], gold), t), line = (from: number, side: number): P3[] => [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => { const p = at(lerp(from, 1, u)); return [p[0] + side * u * 0.16, p[1] + Math.abs(side) * u * 0.06, p[2] - side * u * 0.11]; });
    k.tube(line(0, 0), (t) => 0.0052 * (1 - 0.6 * t), { color }, 14, 4); if (r() < 0.45) k.tube(line(0.45 + r() * 0.25, r() < 0.5 ? 1 : -1), (t) => 0.0036 * (1 - 0.6 * t), { color: (t) => color(0.5 + 0.5 * t) }, 8, 3);
  } return k;
}

export function buildIowa(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: CraterCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; overcast: number } } {
  const group = new THREE.Group(), low = density < 1, crater = layOut(), solids = new Solids(); for (const o of crater.blocks) solids.add(o.x, o.z, lumps(o)); const blocks = new Blocks(crater.blocks, size, low); group.add(blocks.group);
  const rand = rng(12), splinters: Spot[] = []; for (let k = 0; k < 11000; k++) { const p = rand() < 0.62 ? crater.piles[Math.floor(rand() * crater.piles.length)] : null, a = rand() * 6.283, d = p ? p.r * (0.25 + 1.15 * Math.sqrt(rand())) : 0, z = p ? p.z + Math.sin(a) * d : (rand() - 0.5) * 1780, x = p ? p.x + Math.cos(a) * d : lip(z) + lerp(-600, 1000, rand()); if (Math.hypot(x, z) > CRATER + 80) continue; const s = 0.4 + rand() ** 2.4 * 1.9; splinters.push({ x, z, yaw: rand() * 6.283, size: s, sink: s * 0.3, tilt: (rand() - 0.5) * 0.7 } as Spot); }
  const grit = [3, 9].map((s, i) => new Lying(terrain, block(s, 0.3), chips(size / 2), low ? 240 : 1150, splinters.filter((_, n) => n % 2 === i), !low)); for (const g of grit) { g.every = 14; group.add(g.mesh); }
  // Threads of green seaweed hold on to rocks in the light. Such threads are found in the shale, and may have drifted in from shallows like these.
  const garden = new Garden(terrain), lit = crater.piles.filter((p) => inside(p.x, p.z) < 175), weeds = beds(4651, { clumps: low ? 420 : 760, each: [2, 5], apart: 8, size: [4, 14], mostly: 2, tilt: 0.3, at: (r, i) => { const a = r() * 6.283; if (i % 5 < 3) { const p = lit[Math.floor(r() * lit.length)], d = p.r * (0.75 + r() * 0.6); return [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d]; } const z = (r() - 0.5) * 1700, x = lip(z) + lerp(-330, 150, Math.sqrt(r())); return Math.hypot(x, z) > CRATER ? null : [x, z]; }, ok: (x, z) => inside(x, z) < 200 && crater.blocks.every((o) => Math.hypot(o.x - x, o.z - z) > Math.min(o.a, o.b) * 0.96) });
  const thread = rooted([0.33, 0.31, 0.23], 1.25, 11, false, true); parting(thread);
  garden.add([1, 2, 3].map((s) => shaped(wisps(new Kit(low ? 0.6 : 1.1), s, low ? 16 : 34))), thread, low ? 90 : 420, weeds, { id: 'iowathreads', shadow: !low }); group.add(garden.group);
  const company = new CraterCompany(terrain, solids, crater, low), obstacles: Obstacle[] = []; let deep = 0; for (const s of weeds) if (s.size > 8 && terrain.height(s.x, s.z) > -120 && company.tufts.every((t) => Math.hypot(t.x - s.x, t.z - s.z) > 34)) company.tufts.push({ x: s.x, y: terrain.height(s.x, s.z), z: s.z, size: s.size, left: 3, rest: 0 });
  return { group, obstacles, solids, company, garden,
    update(eye, me) { seen.at.value.copy(me.position); seen.wide.value = 1.1 + 2.4 * me.scale; company.scale = me.scale; const reach = clamp(320 + 170 * me.scale, 420, 1150) * (low ? 0.68 : 1); blocks.update(eye, reach); for (const g of grit) g.update(eye, clamp(90 + 70 * me.scale, 130, 380)); garden.update(eye, me, clamp(170 + 70 * me.scale, 190, 400)); deep = smooth(10, -50, me.position.y - company.tide.lid); },
    weather() { const T = company.tide; return { murk: 0, dark: 0, roar: 0.05 + 0.12 * Math.abs(T.flow) * (1 - deep) + 0.3 * T.sign * (1 - deep), x: T.flow * 11 * (1 - deep), z: 0, overcast: deep }; } };
}
