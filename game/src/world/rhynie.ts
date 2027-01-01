import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { rhynie, type RhynieAnimal, type RhynieId } from '../creature/rhynie.ts';
import type { Company } from '../game/chapter.ts';
import { layOut, RHYNIE_TIDE, type RhynieStem } from '../game/rhynie-land.ts';
import type { Tail, Thicket } from '../game/thicket.ts';
import type { Kin, Reaper } from '../game/thicket-others.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import { add, cross, Footing, unit, type V3 } from './footing.ts';
import { buildRhynieFlora, Floats } from './rhynie-flora.ts';
import { Loose } from './rhynie-ground.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Terrain } from './terrain.ts';

interface Hoop { p: V3; up: V3; age: number; life: number; wide: number; tint: THREE.Color; /** The stem it runs up, from where and to where. */ stem?: number; from?: number; to?: number }
/** Bodies for the nearest few of many small animals. Each keeps its body for as long as it is among them. */
class Few<T extends { x: number; y: number; z: number; length: number }> {
  readonly troupe: ReturnType<typeof rhynie>['troupe']; private body: RhynieAnimal[]; private slot = new Map<T, number>();
  constructor(id: RhynieId, n: number, detail: number) { const k = rhynie(id, n, detail); this.troupe = k.troupe; this.body = Array.from({ length: n }, () => k.animal()); }
  show(list: readonly T[], me: THREE.Vector3, far: number, pose: (t: T, a: RhynieAnimal, fresh: boolean) => void): void {
    const B = this.body, d = (t: T) => Math.hypot(t.x - me.x, t.z - me.z), near = list.filter((t) => d(t) < far).sort((a, b) => d(a) - d(b)).slice(0, B.length); for (const [t] of this.slot) if (!near.includes(t)) this.slot.delete(t); const used = new Set(this.slot.values());
    for (const t of near) { let i = this.slot.get(t); const fresh = i === undefined; if (i === undefined) { i = 0; while (used.has(i)) i++; used.add(i); this.slot.set(t, i); } const a = B[i]; a.length = t.length; pose(t, a, fresh); this.troupe.show(i, a.pose); }
    for (let i = 0; i < B.length; i++) if (!used.has(i)) this.troupe.hide(i);
  }
}
const LIGHT = new THREE.Color(0.75, 1, 0.55), WARN = new THREE.Color(1, 0.42, 0.16);

/** Everybody in the thicket besides the player. The rules in `thicket.ts` say where they are, and this draws them. */
export class ThicketCompany implements Company {
  readonly root = new THREE.Group(); rules: Thicket | null = null; readonly tide: Tide; readonly footing: Footing; readonly hollow: (i: number) => boolean;
  private tails: Few<Tail>; private mites: Few<Tail>; private kin: Few<Kin>; private reapers: Few<Reaper>; private giant: RhynieAnimal; private giantTroupe: ReturnType<typeof rhynie>['troupe']; private floats: Floats; private hunter: RhynieAnimal; private hunterTroupe: ReturnType<typeof rhynie>['troupe']; private hoops: THREE.InstancedMesh; private readonly land: Terrain; private list: Hoop[] = []; private beat = new Map<object, number>();
  constructor(terrain: Terrain, footing: Footing, tide: Tide, layout: { stems: RhynieStem[] }, low: boolean, tex: number) {
    this.tide = tide; this.footing = footing; this.hollow = (n) => !!layout.stems[n].hollow; const fine = low ? 0.45 : 1; this.tails = new Few('rhyniella', low ? 9 : 14, fine); this.mites = new Few('protacarus', low ? 12 : 20, low ? 0.35 : 0.6); this.kin = new Few('palaeocharinus', 3, low ? 0.6 : 1); this.reapers = new Few('eophalangium', low ? 3 : 5, fine); const g = rhynie('giant', 1, low ? 0.5 : 1); this.giantTroupe = g.troupe; this.giant = g.animal(); this.floats = new Floats(tex, 90, low); const h = rhynie('crussolum', 1, low ? 0.45 : 1); this.hunterTroupe = h.troupe; this.hunter = h.animal();
    // Rings of what is felt. They show through stems, as they are felt and not seen.
    const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); this.hoops = new THREE.InstancedMesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), m, 70); this.hoops.frustumCulled = false; this.hoops.renderOrder = 4; this.hoops.count = 0; this.hoops.setColorAt(0, LIGHT); this.root.add(this.tails.troupe.mesh, this.mites.troupe.mesh, this.kin.troupe.mesh, this.reapers.troupe.mesh, this.giantTroupe.mesh, this.floats.mesh, this.hunterTroupe.mesh, this.hoops); this.land = terrain;
  }
  *all(): Generator<Local> { const R = this.rules; if (!R) return; for (const t of R.tails) if (t.mood !== 'gone') yield { id: 'rhyniella', x: t.x, y: t.y, z: t.z, length: t.length }; const h = R.hunter; if (h.length) yield { id: 'crussolum', x: h.x, y: h.y, z: h.z, length: h.length }; for (const m of R.mites) if (m.mood !== 'gone') yield { id: 'protacarus', x: m.x, y: m.y, z: m.z, length: m.length }; for (const o of R.reapers.list) if (o.mood !== 'gone') yield { id: 'eophalangium', x: o.x, y: o.y, z: o.z, length: o.length }; const g = R.giant.it; if (R.perils.giantOut) yield { id: 'giant', x: g.x, y: g.y, z: g.z, length: g.length }; }
  gather(): void { this.list.length = 0; } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  ring(p: V3, wide: number, life: number, warn = false, up: V3 = [0, 1, 0]): void { if (this.list.length > 68) this.list.shift(); this.list.push({ p, up, age: 0, life, wide, tint: warn ? WARN : LIGHT }); }
  /** A tremor that runs up the stem to whoever holds on to it. */ hum(stem: number, to: number, warn: boolean): void { if (this.list.length > 68) return; this.list.push({ p: [0, 0, 0], up: [0, 1, 0], age: 0, life: 0.7, wide: 1, tint: warn ? WARN : LIGHT, stem, from: 0, to }); }
  /** Steps that are felt become rings: small and quick for a springtail, large and rolling for the centipede. */
  private feel(dt: number): void {
    const R = this.rules!, b = R.body, tick = (o: object, every: number): boolean => { const t = (this.beat.get(o) ?? Math.random() * every) - dt; this.beat.set(o, t <= 0 ? every : t); return t <= 0; }, h = R.hunter; if (b.stem === null || !R.life.alive) return;
    for (const t of R.tails) { if (t.mood !== 'graze' || R.feels(t.x, t.z) < 0.15) continue; if (tick(t, t.speed > 0.3 ? 0.42 : 1.3)) { this.ring([t.x, t.y + 0.1, t.z], 1.9 + t.length, 0.75); if (Math.random() < 0.4) this.hum(b.stem, b.along, false); } }
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw); if (h.speed > 1 && R.feels(h.x, h.z) > 0.05 && tick(h, 0.13)) { const k = ((R.clock * 1.7) % 1) - 0.5; this.ring([h.x + s * h.length * k * 0.8, h.y + 0.2, h.z + c * h.length * k * 0.8], 6.5, 0.7, true); if (Math.random() < 0.5) this.hum(b.stem, b.along, true); }
    const g = R.giant.it; if (R.perils.giant && g.speed > 1 && R.feels(g.x, g.z) > 0.05 && tick(g, 0.34)) { this.ring([g.x + Math.sin(g.yaw) * 3, g.y + 0.2, g.z + Math.cos(g.yaw) * 3], 11, 0.9, true); this.hum(b.stem, b.along, true); }
  }
  /** The bare ground. In the last chapter those that walk there are lost under the water. */ private bed(x: number, z: number): number { return this.land.height(x, z); }
  /** The giant on the ground, or climbing the stem at which it listened. */
  private stalker(dt: number): void {
    const R = this.rules!, F = this.footing, g = R.giant.it, G = this.giant; if (!R.perils.giantOut) { this.giantTroupe.hide(0); return; } const L = g.length, floor = (x: number, z: number) => (R.rising ? this.bed(x, z) : R.floor(x, z)), s = Math.sin(g.yaw), c = Math.cos(g.yaw), y1 = floor(g.x + s * L * 0.3, g.z + c * L * 0.3), y0 = floor(g.x - s * L * 0.3, g.z - c * L * 0.3), rise = Math.atan2(y1 - y0, L * 0.6);
    G.length = L; let at: V3 = [g.x, (y0 + y1) / 2 + L * G.ride, g.z], ahead: V3 = [s * Math.cos(rise), Math.sin(rise), c * Math.cos(rise)], up = unit(cross(ahead, [c, 0, -s])); if (up[1] < 0) up = [-up[0], -up[1], -up[2]]; const k = g.stem >= 0 ? smooth(0, 0.45, g.climb) : 0, stem = k > 0 ? R.upright(g.stem) : null;
    if (stem !== null) { const h = F.stems.hold(stem, 3 + g.climb * 13), to = add(h.middle, g.up, h.r + L * G.ride); at = [lerp(at[0], to[0], k), lerp(at[1], to[1], k), lerp(at[2], to[2], k)]; ahead = unit([lerp(ahead[0], h.way[0], k), lerp(ahead[1], h.way[1], k), lerp(ahead[2], h.way[2], k)]); up = unit([lerp(up[0], g.up[0], k), lerp(up[1], g.up[1], k), lerp(up[2], g.up[2], k)]); }
    if (Math.hypot(G.x - at[0], G.y - at[1], G.z - at[2]) > L) G.place(at, ahead, up); [G.x, G.y, G.z] = at; G.ahead = ahead; G.up = up; G.search = g.mood === 'come' || g.mood === 'listen' ? 1 : 0.2; G.crouch = g.mood === 'listen' ? 1 : 0; G.reach = g.mood === 'lunge' ? 1 : 0; G.grip = g.mood === 'lunge' && g.t < 0.2 ? 1 : 0; G.feed = g.mood === 'eat' ? 1 : 0;
    G.update(dt, (p) => (stem !== null && k > 0.3 ? F.foot(p, L * 0.5, stem) : [p[0], floor(p[0], p[2]), p[2]])); this.giantTroupe.show(0, G.pose);
  }
  /** Dead stems that the last flood brings along. They come up with the water, and are left lying when it has gone. */
  private straws(): void {
    const R = this.rules!, S = R.rising; if (!S || (!S.wet && S.part !== 'done')) { this.floats.show(0); return; }
    S.rafts.forEach((o, i) => { const s = Math.sin(o.yaw) * o.long * 0.5, c = Math.cos(o.yaw) * o.long * 0.5, top = S.skin(o), bob = o.low ? 0 : 0.12, end = (k: number): V3 => { const x = o.x + s * k, z = o.z + c * k, y = top - o.r * 0.95 + bob * Math.sin(R.clock * 1.3 + o.seed + k); return [x, S.part === 'done' ? Math.max(y, this.bed(x, z) + o.r * 0.5) : y, z]; }; this.floats.set(i, end(-1), end(1), o.r, (o.seed / 100) % 1, o.low); }); this.floats.show(Math.min(90, S.rafts.length));
  }
  update(dt: number, me: THREE.Vector3): void {
    const R = this.rules; if (!R) return; this.tide.set(R.level); const F = this.footing, ground = (p: V3): V3 => [p[0], R.floor(p[0], p[2]), p[2]];
    // Those nearest to the player are drawn.
    const small = (t: Tail, a: RhynieAnimal, fresh: boolean) => { const held = t.mood === 'held', up: V3 = [0, 1, 0], way: V3 = [Math.sin(t.yaw), 0, Math.cos(t.yaw)], at: V3 = [t.x, t.y + (held ? 0 : t.length * a.ride), t.z]; if (fresh) a.place(at, way, up); [a.x, a.y, a.z] = at; a.ahead = way; a.up = up; const u = t.mood === 'hop' ? 1 - t.t / t.long : 0; a.jump = t.mood === 'hop' && u < 0.8 ? 1 : held ? 0.6 : 0; a.tumble = t.mood === 'hop' && !t.mite ? clamp(u) * Math.PI * 2 : 0; a.feed = t.mood === 'graze' && t.speed < 0.2 ? 1 : 0; a.update(dt, held ? undefined : ground); };
    this.tails.show(R.tails.filter((t) => t.mood !== 'gone'), me, 170, small); this.mites.show(R.mites.filter((t) => t.mood !== 'gone'), me, 60, small);
    this.kin.show(R.kin.list.filter((k) => k.stem >= 0), me, 150, (k, a, fresh) => { const at: V3 = [k.x, k.y, k.z], on = R.owns(k) || k.mood === 'wait' || k.mood === 'aim' || (k.mood === 'back' && k.along > 0) ? k.stem : null; if (fresh || Math.hypot(a.x - k.x, a.y - k.y, a.z - k.z) > 12) a.place(at, k.ahead, k.up); [a.x, a.y, a.z] = at; a.ahead = k.ahead; a.up = k.up; a.crouch = k.mood === 'aim' ? 1 : 0; a.jump = k.mood === 'drop' ? 1 : 0; a.reach = k.mood === 'drop' || k.mood === 'run' ? 1 : 0; a.feed = k.mood === 'eat' ? 1 : 0; a.groom = k.mood === 'wait' && k.t < 1.2 ? 1 : 0; a.tuck = k.mood === 'held' ? 0.6 : 0; a.update(dt, k.mood === 'drop' || k.mood === 'held' ? undefined : on === null ? ground : (p) => F.foot(p, k.length * 0.5, on)); });
    this.reapers.show(R.reapers.list.filter((o) => o.mood !== 'gone'), me, 190, (o, a, fresh) => { a.youth = 1; const at: V3 = [o.x, o.y, o.z]; if (fresh || Math.hypot(a.x - o.x, a.y - o.y, a.z - o.z) > 12) a.place(at, o.ahead, o.up); [a.x, a.y, a.z] = at; a.ahead = o.ahead; a.up = o.up; const held = o.mood === 'held'; a.tuck = held ? (o === R.catch ? 1 : 0.55) : 0; a.search = held ? 1 : o.mood === 'graze' && o.speed < 0.3 ? 0.6 : 0; a.jump = o.mood === 'fall' ? 1 : 0; a.crouch = o.mood === 'graze' ? clamp(o.alarm * 1.4) : 0; a.update(dt, held || o.mood === 'fall' ? undefined : o.mood === 'graze' ? (p) => F.foot(p, o.length, o.stem) : ground); });
    this.stalker(dt); this.straws();
    const h = R.hunter, H = this.hunter; if (!h.length) this.hunterTroupe.hide(0); else { H.length = h.length; const L = h.length, s = Math.sin(h.yaw), c = Math.cos(h.yaw), bed = (x: number, z: number) => (R.rising ? this.bed(x, z) : R.floor(x, z)), y1 = bed(h.x + s * L * 0.33, h.z + c * L * 0.33), y0 = bed(h.x - s * L * 0.33, h.z - c * L * 0.33), rise = Math.atan2(y1 - y0, L * 0.66), at: V3 = [h.x, (R.rising ? (y0 + y1) / 2 : Math.max((y0 + y1) / 2, h.y)) + L * 0.1, h.z], ahead: V3 = [s * Math.cos(rise), Math.sin(rise), c * Math.cos(rise)], up = unit(cross(ahead, [c, 0, -s])); if (Math.hypot(H.x - at[0], H.z - at[2]) > L) H.place(at, ahead, up[1] > 0 ? up : [-up[0], -up[1], -up[2]]); [H.x, H.y, H.z] = at; H.ahead = ahead; H.up = up[1] > 0 ? up : [-up[0], -up[1], -up[2]]; H.search = h.mood === 'puzzled' ? 1 : 0.2; H.reach = h.mood === 'strike' ? 1 : 0; H.grip = h.mood === 'strike' && h.t < 0.12 ? 1 : 0; H.feed = h.mood === 'eat' ? 1 : 0; H.update(dt, (p) => [p[0], bed(p[0], p[2]), p[2]]); this.hunterTroupe.show(0, H.pose); }
    this.feel(dt); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(); this.list = this.list.filter((o) => (o.age += dt) < o.life); this.list.forEach((o, i) => { const u = o.age / o.life; let p = o.p, wide = o.wide * Math.sqrt(u) + 0.02, n = o.up; if (o.stem !== undefined) { const g = F.stems.hold(o.stem, o.from! + (o.to! - o.from!) * u); p = g.middle; n = g.way; wide = g.r + 0.35 + 0.25 * Math.sin(u * Math.PI); } this.hoops.setMatrixAt(i, M.compose(new THREE.Vector3(...p), q.setFromUnitVectors(Y, new THREE.Vector3(...n)), new THREE.Vector3(wide, wide, wide))); this.hoops.setColorAt(i, C.copy(o.tint).multiplyScalar(smooth(1, 0.35, u) * 0.75)); }); this.hoops.count = this.list.length; this.hoops.visible = this.list.length > 0; this.hoops.instanceMatrix.needsUpdate = true; if (this.hoops.instanceColor) this.hoops.instanceColor.needsUpdate = true;
  }
}

export function buildThicket(terrain: Terrain, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ThicketCompany; update(eye: THREE.Vector3, me: { position: THREE.Vector3; scale: number }, camera?: THREE.PerspectiveCamera): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number } } {
  const layout = layOut(7, density), flora = buildRhynieFlora(terrain, layout, { density }, tex), loose = new Loose(terrain, density), surface = sheet({ span: 2600, ripple: 30, deep: [0.02, 0.028, 0.018], rough: 0.3 }, tex), tide = new Tide(terrain, RHYNIE_TIDE, surface), footing = new Footing(terrain, flora.stems), company = new ThicketCompany(terrain, footing, tide, layout, density < 1, tex), group = new THREE.Group(); group.add(flora.group, loose.group, surface); const obstacles: Obstacle[] = [], tall = layout.stems.map((s, i) => ({ s, i })).filter(({ s }) => !s.lies && s.radii[0] > 0.5);
  return { group, obstacles, solids: new Solids(), company, update(eye, me, camera) {
      flora.update(eye, me.position, camera); loose.update(eye, me.position, me.scale * 5);
      // The camera keeps clear of the stems round about, but not of the one that the player holds on to.
      obstacles.length = 0; const p = me.position, own = company.rules?.stem; for (const { s, i } of tall) { const f = s.points[0], top = s.points[s.points.length - 1]; if (i === own || Math.abs(f[0] - p.x) > 45 || Math.abs(f[2] - p.z) > 45 || p.y < Math.min(f[1], top[1]) - 2 || p.y > Math.max(f[1], top[1])) continue; let q = f, k = 0; s.points.forEach((v, n) => { if (Math.abs(v[1] - p.y) < Math.abs(q[1] - p.y)) { q = v; k = n; } }); obstacles.push({ x: q[0], z: q[2], r: s.radii[k], top: 1e3 } as Obstacle); }
    }, weather() { const R = company.rules, k = R?.tremble ?? 0; return { murk: k * 0.22, dark: 0, roar: k * 0.5, x: 0, z: 0 }; } };
}
