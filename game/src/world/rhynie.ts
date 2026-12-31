import * as THREE from 'three/webgpu';
import { clamp, smooth } from '../core/noise.ts';
import { rhynie, type RhynieAnimal } from '../creature/rhynie.ts';
import type { Company } from '../game/chapter.ts';
import { layOut, RHYNIE_TIDE, type RhynieStem } from '../game/rhynie-land.ts';
import type { Tail, Thicket } from '../game/thicket.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import { cross, Footing, unit, type V3 } from './footing.ts';
import { buildRhynieFlora } from './rhynie-flora.ts';
import { Loose } from './rhynie-ground.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Terrain } from './terrain.ts';

interface Hoop { p: V3; up: V3; age: number; life: number; wide: number; tint: THREE.Color; /** The stem it runs up, from where and to where. */ stem?: number; from?: number; to?: number }
const LIGHT = new THREE.Color(0.75, 1, 0.55), WARN = new THREE.Color(1, 0.42, 0.16);

/** Everybody in the thicket besides the player. The rules in `thicket.ts` say where they are, and this draws them. */
export class ThicketCompany implements Company {
  readonly root = new THREE.Group(); rules: Thicket | null = null; readonly tide: Tide; readonly footing: Footing; readonly hollow: (i: number) => boolean;
  private tails: { troupe: ReturnType<typeof rhynie>['troupe']; body: RhynieAnimal[] }; private slot = new Map<Tail, number>(); private hunter: RhynieAnimal; private hunterTroupe: ReturnType<typeof rhynie>['troupe']; private hoops: THREE.InstancedMesh; private list: Hoop[] = []; private beat = new Map<object, number>();
  constructor(terrain: Terrain, footing: Footing, tide: Tide, layout: { stems: RhynieStem[] }, low: boolean) {
    this.tide = tide; this.footing = footing; this.hollow = (n) => !!layout.stems[n].hollow; const n = low ? 9 : 14, t = rhynie('rhyniella', n, low ? 0.45 : 1); this.tails = { troupe: t.troupe, body: Array.from({ length: n }, () => t.animal()) }; const h = rhynie('crussolum', 1, low ? 0.45 : 1); this.hunterTroupe = h.troupe; this.hunter = h.animal();
    // Rings of what is felt. They show through stems, as they are felt and not seen.
    const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); this.hoops = new THREE.InstancedMesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), m, 70); this.hoops.frustumCulled = false; this.hoops.renderOrder = 4; this.hoops.count = 0; this.hoops.setColorAt(0, LIGHT); this.root.add(this.tails.troupe.mesh, this.hunterTroupe.mesh, this.hoops); void terrain;
  }
  *all(): Generator<Local> { const R = this.rules; if (!R) return; for (const t of R.tails) if (t.mood !== 'gone') yield { id: 'rhyniella', x: t.x, y: t.y, z: t.z, length: t.length }; const h = R.hunter; yield { id: 'crussolum', x: h.x, y: h.y, z: h.z, length: h.length }; }
  gather(): void { this.list.length = 0; } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  ring(p: V3, wide: number, life: number, warn = false, up: V3 = [0, 1, 0]): void { if (this.list.length > 68) this.list.shift(); this.list.push({ p, up, age: 0, life, wide, tint: warn ? WARN : LIGHT }); }
  /** A tremor that runs up the stem to whoever holds on to it. */ hum(stem: number, to: number, warn: boolean): void { if (this.list.length > 68) return; this.list.push({ p: [0, 0, 0], up: [0, 1, 0], age: 0, life: 0.7, wide: 1, tint: warn ? WARN : LIGHT, stem, from: 0, to }); }
  /** Steps that are felt become rings: small and quick for a springtail, large and rolling for the centipede. */
  private feel(dt: number): void {
    const R = this.rules!, b = R.body, tick = (o: object, every: number): boolean => { const t = (this.beat.get(o) ?? Math.random() * every) - dt; this.beat.set(o, t <= 0 ? every : t); return t <= 0; }, h = R.hunter; if (b.stem === null || !R.life.alive) return;
    for (const t of R.tails) { if (t.mood !== 'graze' || R.feels(t.x, t.z) < 0.15) continue; if (tick(t, t.speed > 0.3 ? 0.42 : 1.3)) { this.ring([t.x, t.y + 0.1, t.z], 1.9 + t.length, 0.75); if (Math.random() < 0.4) this.hum(b.stem, b.along, false); } }
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw); if (h.speed > 1 && R.feels(h.x, h.z) > 0.05 && tick(h, 0.13)) { const k = ((R.clock * 1.7) % 1) - 0.5; this.ring([h.x + s * h.length * k * 0.8, h.y + 0.2, h.z + c * h.length * k * 0.8], 6.5, 0.7, true); if (Math.random() < 0.5) this.hum(b.stem, b.along, true); }
  }
  update(dt: number, me: THREE.Vector3): void {
    const R = this.rules; if (!R) return; this.tide.set(R.level); const F = this.footing, ground = (p: V3): V3 => [p[0], R.floor(p[0], p[2]), p[2]];
    // Those nearest to the player are drawn, and each keeps its body as long as it is.
    const B = this.tails.body, near = R.tails.filter((t) => t.mood !== 'gone').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, B.length); for (const [t] of this.slot) if (!near.includes(t)) this.slot.delete(t); const used = new Set(this.slot.values());
    for (const t of near) { let i = this.slot.get(t), fresh = false; if (i === undefined) { i = 0; while (used.has(i)) i++; used.add(i); this.slot.set(t, i); fresh = true; } const a = B[i]; a.length = t.length; const held = t.mood === 'held', up: V3 = [0, 1, 0], way: V3 = [Math.sin(t.yaw), 0, Math.cos(t.yaw)], at: V3 = [t.x, t.y + (held ? 0 : t.length * 0.165), t.z]; if (fresh) a.place(at, way, up); [a.x, a.y, a.z] = at; a.ahead = way; a.up = up; const u = t.mood === 'hop' ? 1 - t.t / t.long : 0; a.jump = t.mood === 'hop' && u < 0.8 ? 1 : held ? 0.6 : 0; a.tumble = t.mood === 'hop' ? clamp(u) * Math.PI * 2 : 0; a.feed = t.mood === 'graze' && t.speed < 0.2 ? 1 : 0; a.update(dt, held ? undefined : ground); this.tails.troupe.show(i, a.pose); }
    for (let i = 0; i < B.length; i++) if (!used.has(i)) this.tails.troupe.hide(i);
    const h = R.hunter, H = this.hunter; H.length = h.length; const L = h.length, s = Math.sin(h.yaw), c = Math.cos(h.yaw), y1 = R.floor(h.x + s * L * 0.33, h.z + c * L * 0.33), y0 = R.floor(h.x - s * L * 0.33, h.z - c * L * 0.33), rise = Math.atan2(y1 - y0, L * 0.66), at: V3 = [h.x, Math.max((y0 + y1) / 2, h.y) + L * 0.1, h.z], ahead: V3 = [s * Math.cos(rise), Math.sin(rise), c * Math.cos(rise)], up = unit(cross(ahead, [c, 0, -s])); if (Math.hypot(H.x - at[0], H.z - at[2]) > L) H.place(at, ahead, up[1] > 0 ? up : [-up[0], -up[1], -up[2]]); [H.x, H.y, H.z] = at; H.ahead = ahead; H.up = up[1] > 0 ? up : [-up[0], -up[1], -up[2]]; H.search = h.mood === 'puzzled' ? 1 : 0.2; H.reach = h.mood === 'strike' ? 1 : 0; H.grip = h.mood === 'strike' && h.t < 0.12 ? 1 : 0; H.feed = h.mood === 'eat' ? 1 : 0; H.update(dt, ground); this.hunterTroupe.show(0, H.pose);
    this.feel(dt); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(); this.list = this.list.filter((o) => (o.age += dt) < o.life); this.list.forEach((o, i) => { const u = o.age / o.life; let p = o.p, wide = o.wide * Math.sqrt(u) + 0.02, n = o.up; if (o.stem !== undefined) { const g = F.stems.hold(o.stem, o.from! + (o.to! - o.from!) * u); p = g.middle; n = g.way; wide = g.r + 0.35 + 0.25 * Math.sin(u * Math.PI); } this.hoops.setMatrixAt(i, M.compose(new THREE.Vector3(...p), q.setFromUnitVectors(Y, new THREE.Vector3(...n)), new THREE.Vector3(wide, wide, wide))); this.hoops.setColorAt(i, C.copy(o.tint).multiplyScalar(smooth(1, 0.35, u) * 0.75)); }); this.hoops.count = this.list.length; this.hoops.visible = this.list.length > 0; this.hoops.instanceMatrix.needsUpdate = true; if (this.hoops.instanceColor) this.hoops.instanceColor.needsUpdate = true;
  }
}

export function buildThicket(terrain: Terrain, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: ThicketCompany; update(eye: THREE.Vector3, me: { position: THREE.Vector3; scale: number }, camera?: THREE.PerspectiveCamera): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number } } {
  const layout = layOut(7, density), flora = buildRhynieFlora(terrain, layout, { density }, tex), loose = new Loose(terrain, density), surface = sheet({ span: 2600, ripple: 30, deep: [0.02, 0.028, 0.018], rough: 0.3 }, tex), tide = new Tide(terrain, RHYNIE_TIDE, surface), footing = new Footing(terrain, flora.stems), company = new ThicketCompany(terrain, footing, tide, layout, density < 1), group = new THREE.Group(); group.add(flora.group, loose.group, surface); const obstacles: Obstacle[] = [], tall = layout.stems.map((s, i) => ({ s, i })).filter(({ s }) => !s.lies && s.radii[0] > 0.5);
  return { group, obstacles, solids: new Solids(), company, update(eye, me, camera) {
      flora.update(eye, me.position, camera); loose.update(eye);
      // The camera keeps clear of the stems round about, but not of the one that the player holds on to.
      obstacles.length = 0; const p = me.position, own = company.rules?.stem; for (const { s, i } of tall) { const f = s.points[0], top = s.points[s.points.length - 1]; if (i === own || Math.abs(f[0] - p.x) > 45 || Math.abs(f[2] - p.z) > 45 || p.y < Math.min(f[1], top[1]) - 2 || p.y > Math.max(f[1], top[1])) continue; let q = f, k = 0; s.points.forEach((v, n) => { if (Math.abs(v[1] - p.y) < Math.abs(q[1] - p.y)) { q = v; k = n; } }); obstacles.push({ x: q[0], z: q[2], r: s.radii[k], top: 1e3 } as Obstacle); }
    }, weather() { const R = company.rules, k = R?.tremble ?? 0; return { murk: k * 0.22, dark: 0, roar: k * 0.5, x: 0, z: 0 }; } };
}
