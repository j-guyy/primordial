import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { shaleFlock } from '../creature/cleveland.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import { mode } from '../game/mode.ts';
import { Eels, bed, CTENACANTHUS, gap, GORGONICHTHYS, Hunter, KINDS, LID, Loners, Logs, OLD_DUNK, SEA, Schools, SURFACE, Swarms, type Build, type Event, type Feared, type Fish, type Loner, type P, type Target } from '../game/shale-sea.ts';
import { Giant } from '../game/titan.ts';
import type { Body } from './apart.ts';
import { Driftwood, sunkenSkin, trunk } from './cleveland-growth.ts';
import type { Local } from './community.ts';
import { seen } from './coral.ts';
import { Dust } from './dust.ts';
import { ceiling } from './flats.ts';
import type { Obstacle } from './flora.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { pit, type Climate } from './water.ts';
import { hollow } from './wet.ts';

/** Green, living water over dead water. Chemical traces of bacteria that need light and poison water together are found all through the shale, so the dead water reached up to where there was still some light. Its colours are our guess. */
export const OPEN_SEA: Climate = {
  below: [0.008, 0.038, 0.046], level: [0.036, 0.2, 0.25], above: [0.4, 0.95, 1.0], haze: 0.0056, absorb: [1.75, 0.84, 0.8], glow: 0.6, sun: 0xfff0d2, sunlight: 6.4, sky: 0x94d4da, bounce: 0x2c4246, skylight: 0.9, fill: 0.5,
  mirror: [[0.015, 0.03, 0.03], [0.07, 0.24, 0.27], [1.0, 1.5, 1.45]], exposure: 1.12, ripple: 0.66, blur: [-90, 90, 0.25], shafts: 0.34, snow: [0.6, 0.72, 0.64], lamp: 0.5, deep: { dark: [0.0032, 0.0062, 0.005], thick: 1.9, fall: 210, mist: [0.2, 0.43, 0.3], deck: true },
};

/** Black mud in the finest layers, which nothing ever stirred, with pale threads of bacteria lying over it. */
function blackMud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), p = (positionWorld as any).xz as any, a = texture(grain, p.div(9.7)) as any, b = texture(grain, p.yx.div(41).add(0.37)) as any, big = texture(mask, p.div(430)) as any, mid = texture(mask, p.yx.div(73).add(0.31).add(b.xy.sub(0.5).mul(0.06))) as any, small = texture(mask, p.div(17).add(0.6)) as any;
  const tone = a.a.mul(0.42).add(b.a.mul(0.36)).add(big.g.mul(0.34)) as any, mud = mix(vec3(0.024, 0.024, 0.026), vec3(0.105, 0.1, 0.09), smoothstep(0.3, 0.98, tone)) as any, film = smoothstep(0.5, 0.64, mid.r.mul(0.62).add(big.r.mul(0.3)).add(small.g.mul(0.16))) as any, thread = smoothstep(0.1, 0.02, small.r.sub(0.5).add(b.b.sub(0.5).mul(0.7)).abs()).mul(film) as any, dug = smoothstep(0.06, 0.6, attribute('dug', 'float')) as any;
  let c = mix(mud, mix(vec3(0.07, 0.075, 0.06), vec3(0.22, 0.215, 0.17), a.a), film.mul(0.55)) as any; c = mix(c, vec3(0.4, 0.38, 0.29), thread.mul(0.5)); m.colorNode = vec4(mix(c.mul(hollow(a.b, 0.9)), vec3(0.02, 0.02, 0.022), dug.mul(0.7)), 1); m.roughnessNode = float(0.86).sub(film.mul(0.14)); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(0.7).add(b.xy.sub(0.5).yx.mul(0.8)) as any; m.normalNode = (cameraViewMatrix as any).mul(vec4((normalWorldGeometry as any).add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const SHALE_FLOOR: Floor = { size: 300, cells: 300, deep: 0.8, heap: 0.4, height: bed, material: blackMud, span: 3900, coarse: 15 };

export type HunterId = 'ctenacanthus' | 'dunkleosteus' | 'gorgonichthys';
/** Whom each hunter takes besides the player, and how large a player it goes for. Bites of large armoured fish are found on others of their kind and on a shark of this shale; the rest is our guess. */
const TAKES: Record<HunterId, { menu: readonly string[]; from: number; to: number }> = { ctenacanthus: { menu: ['cladoselache', 'gymnotrachelus', 'tegeolepis'], from: 3, to: 16 }, dunkleosteus: { menu: ['gymnotrachelus', 'shalestethacanthus', 'cladoselache'], from: 8, to: 20 }, gorgonichthys: { menu: ['shalestethacanthus', 'cladoselache', 'gymnotrachelus'], from: 11, to: 28 } };
/** The player, as the hunters know it. */
export interface Quarry extends Target { open: boolean }
export interface Big { id: HunterId; mind: Hunter; slot: number; local: Local; keen: boolean; off: number; full: number; waits: number; onMe: boolean; prey: Loner | null; meal: { at: Loner; left: number } | null; look: number; /** Led by the life being played. */ led: boolean }
export type News = { what: Event | 'seen' | 'left' | 'caught'; who: HunterId; at: P };
const OFF = 24, PATIENCE = 26;
interface Mote extends P { vx: number; vy: number; vz: number; left: number; life: number; r: number; c: readonly number[]; a: number }

/** Everybody in the sea, whoever is being played. */
export class ShaleCompany implements Company {
  readonly root = new THREE.Group(); readonly logs: Logs; readonly schools: Schools; readonly loners: Loners; readonly swarms: Swarms; readonly eels: Eels; readonly giants: Giant[]; readonly hunters: Big[] = []; readonly news: News[] = []; quarry: Quarry | null = null; scale = 1; /** Hunters that leave the player alone. */ readonly peace = new Set<HunterId>(); /** What the smaller animals make of the player; null when it is not there. */ me: Feared | null = null; /** A giant that the life being played looks after. */ led: Giant | null = null; readonly dust: Dust;
  /** Old logs on the bottom. */ sunken: Spot[] = []; /** How far to glide from here, this way, to come to rest clear of them: `want`, or a little more. */ clear(x: number, z: number, yaw: number, want: number, room: number): number { for (let go = want; go < want + 130; go += 8) { const a = x + Math.sin(yaw) * go, b = z + Math.cos(yaw) * go; if (this.sunken.every((o) => Math.hypot(o.x - a, o.z - b) > o.size * 0.55 + room)) return go; } return want; }
  /** Seconds in which no hunter starts on the player, after one has let it be. */ truce = 0; private art: Record<string, Flock> = {}; private fish: Flock; private mites: Flock; private thin: Flock; private big: Record<HunterId, Flock>; private titans: Flock; private lens = uniform(2); private at = new THREE.Vector3(); private clock = 0; private motes: Mote[] = []; private far = 560; readonly low: boolean; lid = LID;
  constructor(low: boolean) {
    this.low = low; this.logs = new Logs(low ? 6 : 8); this.schools = new Schools(3, low ? 70 : 320); this.loners = new Loners(KINDS, low ? 1 : 1.6); this.swarms = new Swarms(low ? 3 : 5, low ? 18 : 30); this.eels = new Eels(3, low ? 5 : 9); this.thin = shaleFlock('shaleconodont', this.eels.list.length, low ? 0.35 : 0.7); this.thin.room = 0.4; this.root.add(this.thin.mesh); this.giants = [new Giant(39), new Giant(35)];
    this.fish = shaleFlock('kentuckia', this.schools.list.reduce((n, s) => n + s.list.length, 0), low ? 0.2 : 0.42); this.fish.room = 0.3; this.mites = shaleFlock('concavicaris', this.swarms.list.reduce((n, s) => n + s.list.length, 0), low ? 0.35 : 0.6); this.mites.room = 0.4; this.titans = shaleFlock('titanichthys', this.giants.length, low ? 0.7 : 1.4); this.titans.room = 0.22; this.root.add(this.fish.mesh, this.mites.mesh, this.titans.mesh);
    for (const k of KINDS) { const f = this.art[k.id] = shaleFlock(k.id, this.loners.list.filter((t) => t.id === k.id).length, low ? 0.55 : 1.1); f.room = 0.25; this.root.add(f.mesh); }
    const fine = low ? 0.65 : 1.4; this.big = { ctenacanthus: shaleFlock('ctenacanthus', 2, fine), dunkleosteus: shaleFlock('dunkleosteus', 1, fine), gorgonichthys: shaleFlock('gorgonichthys', 1, fine) }; for (const f of Object.values(this.big)) { f.room = 0.2; this.root.add(f.mesh); }
    const add = (id: HunterId, how: Build, slot: number, size = 1) => this.hunters.push({ id, mind: new Hunter(how, how.length * size), slot, local: { id, x: 0, y: -9999, z: 0, length: how.length * size }, keen: true, off: 0, full: 0, waits: 0, onMe: false, prey: null, meal: null, look: 0, led: false }); add('ctenacanthus', CTENACANTHUS, 0); add('ctenacanthus', CTENACANTHUS, 1, 0.84); add('dunkleosteus', OLD_DUNK, 0); add('gorgonichthys', GORGONICHTHYS, 0);
    this.dust = new Dust(low ? 420 : 900, { near: this.lens, soft: 0 }); this.root.add(this.dust.mesh);
  }
  *all(): Generator<Local> { for (const t of this.loners.list) if (t.gone <= 0) yield { id: t.id, x: t.x, y: t.y, z: t.z, length: t.length }; for (const h of this.hunters) yield h.local; for (const g of this.giants) yield { id: 'titanichthys', x: g.x, y: g.y, z: g.z, length: g.length }; for (const s of this.schools.list) { const f = s.list.find((o) => o.gone <= 0); if (f) yield { id: 'kentuckia', x: f.x, y: f.y, z: f.z, length: f.length * 2 }; } for (const s of this.swarms.list) { const f = s.list.find((o) => o.gone <= 0); if (f) yield { id: 'concavicaris', x: f.x, y: f.y, z: f.z, length: f.length * 2 }; } for (let i = 0; i < this.eels.list.length; i += this.eels.list.length / 3) { const e = this.eels.list[i]; yield { id: 'shaleconodont', x: e.x, y: e.y, z: e.z, length: e.length * 2 }; } }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.loners.list) if (t.gone <= 0 && !t.held) { const L = t.length; yield { at: t, x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch, front: L * 0.45, back: L * 0.4, wide: L * 0.07, tall: L * 0.08, turn: (by) => { t.yaw += by; } }; }
    for (const h of this.hunters) { const m = h.mind, L = m.length, hot = m.act === 'charge' || m.act === 'windup'; yield { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, front: L * 0.45, back: L * 0.4, wide: L * 0.1, tall: L * 0.11, touches: h.prey ? [h.prey] : hot && h.onMe ? [this.at] : [], rooted: hot || m.act === 'feed' }; }
    for (const g of this.giants) { const L = g.length; yield { at: g, x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: g.pitch, front: L * 0.45, back: L * 0.38, wide: L * 0.085, tall: L * 0.085, rooted: true, touches: g === this.led || g.dead ? true : [] }; }
  }
  gather(x: number, z: number, near: number, far: number): void {
    const me = { x, y: this.at.y, z }; this.far = far; this.news.length = this.motes.length = 0; this.logs.gather(me, far); this.schools.gather(me, far); this.loners.gather(me, near, far * 0.9); this.swarms.gather(me, far); this.eels.gather(me); this.giants.forEach((g, i) => { if (g === this.led) return; const a = Math.random() * 6.283, d = 210 + i * 130; g.place(x + Math.cos(a) * d, lerp(-34, -8, Math.random()), z + Math.sin(a) * d, Math.random() * 6.283); g.aim(me); this.titans.moved(i); });
    this.hunters.forEach((h, i) => { this.drop(h); h.keen = true; h.led = false; h.off = h.waits = 0; h.full = 9 + i * 7; this.bring(h, far * (0.55 + 0.1 * i)); });
  }
  /** Where the next life starts looking from. */ begin(me: THREE.Vector3): void { this.at.copy(me); }
  bring(h: Big, far: number): void { const a = Math.random() * 6.283; h.mind.place(this.at.x + Math.cos(a) * far, lerp(-20, 50, Math.random()), this.at.z + Math.sin(a) * far, a + Math.PI); this.big[h.id].moved(h.slot); this.round(h); }
  private round(h: Big): void { const near = h.keen && this.quarry?.open ? 90 : 300; for (let k = 0; k < 20; k++) { const x = this.at.x + (Math.random() - 0.5) * 2 * near, z = this.at.z + (Math.random() - 0.5) * 2 * near; if (Math.hypot(x, z) < SEA * 0.95) { h.mind.goal = { x, y: lerp(-36, 62, Math.random()), z }; return; } } h.mind.goal = { x: 0, y: 20, z: 0 }; }
  drop(h: Big): void { if (h.meal) { h.meal.at.held = false; h.meal = null; } h.prey = null; h.onMe = false; }
  leave(h: Big, seconds = OFF): void { h.keen = false; h.off = seconds * mode.peace; h.onMe = false; h.waits = PATIENCE; h.mind.calm(); this.round(h); this.truce = Math.max(this.truce, 26 * mode.peace); }
  /** All of them turn to others for a while, after one has bitten the player. */
  dismiss(): void { for (const h of this.hunters) if (h.keen) this.leave(h, 20); }
  /** Blood in the water: the nearest hunter comes to whoever bleeds. */
  smell(t: Loner): void { const h = this.hunters.filter((o) => o.id === 'ctenacanthus' && !o.onMe && !o.meal && !o.led).sort((a, b) => gap(a.mind, t) - gap(b.mind, t))[0]; if (h && gap(h.mind, t) < 260) { h.prey = t; h.full = 0; } }
  /** How close something is to biting the player, 0 to 1, and where it is. */
  get threat(): { level: number; at: P } { let level = 0, at: P = this.at; for (const h of this.hunters) if (h.onMe) { const k = h.mind.level(this.at); if (k > level) { level = k; at = h.mind; } } return { level, at }; }

  private hunt(dt: number, h: Big): void {
    const m = h.mind, me = this.quarry, T = TAKES[h.id], d = me ? gap(me, m) : 1e9, away = Math.hypot(m.x - this.at.x, m.z - this.at.z); if (h.led) { Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); return; } if (away > this.far * 1.15 && !h.meal) { this.drop(h); this.bring(h, this.far * 1.02); } h.full -= dt; if (!h.keen && (h.off -= dt) <= 0) h.keen = true;
    const fair = !!me && me.open && me.length >= T.from && me.length <= T.to && !this.peace.has(h.id), mine = fair && this.truce <= 0 && h.keen && h.full <= 0 && !h.meal && !this.hunters.some((o) => o !== h && o.onMe);
    if (h.meal) { const M = h.meal, q = m.mouth; M.left -= dt; Object.assign(M.at, { x: q.x, y: q.y - 0.4, z: q.z, yaw: m.yaw + 1.35 + 0.3 * Math.sin(this.clock * 8) * Math.max(0, Math.sin(this.clock * 1.4)) }); if (Math.random() < dt * 9) this.bleed(q, 1, 1.4); if (M.left <= 0) { this.loners.take(M.at); h.meal = null; h.full = 18 + Math.random() * 14; h.keen = true; h.waits = 0; } }
    else if (!h.onMe && !h.prey && h.full <= 0 && m.act === 'cruise') { h.waits += dt; if (mine && d < m.how.sight * mode.sight && me!.cover <= 0 && !me!.dark) { h.onMe = true; h.waits = 0; this.news.push({ what: 'seen', who: h.id, at: m }); } else if ((!mine || h.waits > PATIENCE) && (h.look -= dt) < 0) { h.look = 0.35; h.prey = this.loners.nearest(m, m.how.sight * 0.95, (t) => T.menu.includes(t.id) && t.length < m.length * 0.55); } }
    if (h.onMe && !fair) { h.onMe = false; m.calm(); } if (h.prey && (h.prey.gone > 0 || h.prey.held)) h.prey = null; if (m.act === 'cruise' && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < m.length * 1.4) this.round(h);
    const t = h.prey, event = m.update(dt, h.meal ? null : h.onMe ? me : t ? { x: t.x, y: t.y, z: t.z, length: t.length, cover: this.logs.shade(t).cover * (t.length < 9 ? 1 : 0), dark: false } : null, this.lid); if (h.onMe && event) this.news.push({ what: event, who: h.id, at: m });
    if (h.onMe) { if (event === 'quit') { this.leave(h); this.news.push({ what: 'left', who: h.id, at: m }); } }
    else if (t) { if (event === 'bite') { h.meal = { at: t, left: 5 }; t.held = true; h.prey = null; m.feed(5.5); this.bleed(t, 8, t.length * 0.3); this.news.push({ what: 'caught', who: h.id, at: m }); } else if (event === 'quit' || event === 'miss') { h.prey = null; h.full = 4 + Math.random() * 5; m.calm(); } }
    Object.assign(h.local, { x: m.x, y: m.y, z: m.z });
  }
  /** Blood, which spreads as it drifts. */
  bleed(at: P, count: number, r: number): void { for (let i = 0; i < count; i++) this.mote({ x: at.x + (Math.random() - 0.5) * r, y: at.y + (Math.random() - 0.5) * r, z: at.z + (Math.random() - 0.5) * r, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.3) * 4, vz: (Math.random() - 0.5) * 7, left: 2.6, life: 2.6, r: r * (0.5 + Math.random() * 0.7), c: [0.34, 0.035, 0.03], a: 0.26 }); }
  /** Scales and scraps that glint as they fall. */
  scales(at: P, count: number, r: number): void { for (let i = 0; i < count; i++) this.mote({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.2) * 12, vz: (Math.random() - 0.5) * 24, left: 2.4 + Math.random() * 1.6, life: 4, r: r * (0.5 + Math.random() * 0.8), c: [0.86, 0.9, 0.86], a: 1 }); }
  /** A burst of small bubbles and torn water where something hit or turned hard. */
  churn(at: P, count: number, r: number, c: readonly number[] = [0.75, 0.9, 0.92]): void { for (let i = 0; i < count; i++) this.mote({ x: at.x + (Math.random() - 0.5) * r, y: at.y + (Math.random() - 0.5) * r, z: at.z + (Math.random() - 0.5) * r, vx: (Math.random() - 0.5) * r * 3, vy: 5 + Math.random() * 12, vz: (Math.random() - 0.5) * r * 3, left: 0.9 + Math.random(), life: 1.9, r: 0.25 + Math.random() * 0.35, c, a: 0.7 }); }
  private mote(m: Mote): void { if (this.motes.length > (this.low ? 150 : 320)) this.motes.shift(); this.motes.push(m); }

  update(dt: number, me: THREE.Vector3, _dangers: Danger[], _near: number, far: number): void {
    this.clock += dt; this.truce = Math.max(0, this.truce - dt); this.at.copy(me); this.far = far; this.lid = LID + 3.5 * Math.sin(this.clock * 0.11); pit.lid.value = this.lid; pit.used.value = damp(pit.used.value, me.y < this.lid ? 1 : 0, me.y < this.lid ? 0.9 : 2.4, dt); this.lens.value = 1.2 + 1.3 * this.scale;
    const fears: Feared[] = this.hunters.map((h) => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, length: h.mind.length, speed: h.mind.speed })); if (this.me) fears.push(this.me); const all = [...fears, ...this.giants.map((g) => g.feared)];
    this.logs.update(dt, me, far); this.schools.update(dt, me, all, far, this.lid); this.loners.update(dt, me, fears, far, this.lid); this.swarms.update(dt, me, all, far, this.lid); this.eels.update(dt, me, this.scale, this.me?.speed ?? 0); const torn = this.loners.raid(dt, this.schools, me); if (torn) this.scales(torn, 8, 0.16); for (const g of this.giants) { if (g === this.led) continue; g.update(dt, null, this.lid); if (Math.hypot(g.x - me.x, g.z - me.z) > far * 1.3) { const a = Math.random() * 6.283; g.place(me.x + Math.cos(a) * far * 1.15, -20, me.z + Math.sin(a) * far * 1.15, a + Math.PI); g.aim(me); } } for (const h of this.hunters) this.hunt(dt, h); for (const t of this.loners.list) if (t.mood === 'limp' && t.gone <= 0 && Math.random() < dt * 7) this.bleed({ x: t.x - Math.sin(t.yaw) * t.length * 0.4, y: t.y, z: t.z - Math.cos(t.yaw) * t.length * 0.4 }, 1, t.length * 0.28); this.draw(dt);
  }
  private draw(dt: number): void {
    let i = 0; const lean = (t: number, k: number, most: number) => clamp(t * k, -most, most); for (const f of this.schools.all()) this.fish.set(i++, f, f.gone > 0 ? 0 : f.length * (1 + 0.35 * f.school.pack), f.yaw, f.pitch + f.school.pack * 0.55 * Math.sin(f.seed * 2.1 + this.clock * 1.3), f.phase * 1.3, 0.55 + 0.6 * clamp(f.speed / 60), 0.05, lean(f.turn, 0.07, 0.35), -lean(f.turn, 0.12, 0.7) + f.school.pack * 0.9 * Math.max(0, Math.sin(f.seed * 3.7 + this.clock * 2.2)) ** 6);
    i = 0; for (const m of this.swarms.all()) this.mites.set(i++, m, m.gone > 0 ? 0 : m.length, m.yaw, m.pitch * 0.6 + 0.1, this.clock * 9 + m.seed * 7, 0.8, 0, 0, 0.15 * Math.sin(this.clock + m.seed));
    this.eels.list.forEach((e, n) => this.thin.set(n, e, e.length, e.yaw, e.pitch, e.phase * 2 + e.seed, 0.8, 0.1, clamp(e.turn * 0.12, -0.4, 0.4), 0));
    for (const t of this.loners.list) { const limp = t.mood === 'limp', jaw = t.held ? 0.6 : limp ? 0.35 + 0.2 * Math.sin(this.clock * 3) : 0.05 + 0.04 * Math.sin(this.clock * 0.9 + t.seed); this.art[t.id].set(t.slot, t, t.gone > 0 ? 0 : t.length, t.yaw, t.pitch, t.phase, t.held || t.mood === 'stunned' ? 0.06 : limp ? 0.3 : 0.5 + 0.55 * clamp(t.speed / 70), jaw, lean(t.turn, 0.17, 0.42), (t.held ? 0.7 : limp ? 0.55 + 0.25 * Math.sin(this.clock * 1.7 + t.seed) : t.mood === 'stunned' ? 1.1 : 0) - lean(t.turn, 0.26, 0.6)); }
    for (const h of this.hunters) { const m = h.mind; this.big[h.id].set(h.slot, m, m.length, m.yaw, m.pitch, m.phase, 0.5 + 0.65 * clamp((m.speed / m.how.charge) * 1.3), m.jaw, lean(m.turn, 0.24, 0.4) + (m.act === 'windup' ? 0.09 * Math.sin(this.clock * 13) : m.act === 'feed' && h.meal ? 0.16 * Math.sin(this.clock * 8) * Math.max(0, Math.sin(this.clock * 1.4)) : 0), -lean(m.turn, 0.3, 0.5)); }
    this.giants.forEach((g, n) => this.titans.set(n, g, g.length, g.yaw, g.pitch, g.phase, g.dead ? 0.04 : 0.45 + 0.6 * clamp(g.speed / 66), g.jaw, lean(g.turn, 0.35, 0.3) + g.bend, g.roll - lean(g.turn, 0.3, 0.3)));
    for (let k = this.motes.length - 1; k >= 0; k--) { const c = this.motes[k]; if ((c.left -= dt) <= 0) { this.motes.splice(k, 1); continue; } const q = Math.exp(-2.2 * dt), u = 1 - c.left / c.life; c.vx *= q; c.vz *= q; c.vy *= q; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const cloud = c.a < 0.5; this.dust.add(c.x, c.y, c.z, cloud ? c.r * (1 + 2.4 * u) : c.r * (0.6 + 0.4 * Math.sin(this.clock * 9 + k)), c.c, c.a * (cloud ? smooth(0, 0.12, u) * (1 - u) : clamp(c.left * 1.5))); } this.dust.send();
  }
  /** What a mouth shuts on here. */
  fishAt(m: P, reach: number): Fish | null { return this.schools.nearest(m, reach); }
}

/** A dead and sunken sea floor: old logs, and nothing that crawled. */
export function buildShale(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ShaleCompany; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; overcast: number } } {
  const group = new THREE.Group(), low = density < 1, rand = rng(361), company = new ShaleCompany(low), wood = new Driftwood(company.logs.list.length, low); group.add(wood.group);
  const spots: Spot[] = []; for (let i = 0; i < 900 && spots.length < 70; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * SEA, s = 34 + rand() * 62, x = Math.cos(a) * d, z = Math.sin(a) * d; if (spots.every((o) => Math.hypot(o.x - x, o.z - z) > 90)) spots.push({ x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.1, sink: -s * 0.02 }); } const old = new Lying(terrain, plain(trunk(new Kit(low ? 0.5 : 0.8), 31, 0, false)), sunkenSkin(), low ? 16 : 30, spots, false); company.sunken = spots; old.every = 60; group.add(old.mesh);
  const lid = ceiling(size); lid.position.y = SURFACE; group.add(lid); let then = performance.now(), deep = 0;
  return { group, obstacles: [], solids: new Solids(), company, update(eye, me) { const now = performance.now(), dt = Math.min(0.05, (now - then) / 1000); then = now; company.scale = me.scale; seen.at.value.copy(me.position); seen.wide.value = Math.min(9, 1.5 * Math.pow(Math.max(0.4, me.scale), 0.85) + 0.4); wood.update(dt, company.logs, eye, 900); old.update(eye, eye.y < LID + 90 ? 420 : 60); old.mesh.visible = eye.y < LID + 90; lid.position.x = eye.x; lid.position.z = eye.z; lid.visible = eye.y < SURFACE - 0.5; deep = smooth(LID + 8, LID - 14, eye.y); }, weather: () => ({ murk: 0, dark: 0, roar: deep * 0.25, x: 0.6, z: 0.3, overcast: 0 }) };
}
