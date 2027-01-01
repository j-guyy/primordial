import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, mix, normalWorldGeometry, positionWorld, texture, vec3, vec4 } from 'three/tsl';
import { damp, lerp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { KAROO_COAT, KarooHide } from '../creature/karoo-beasts.ts';
import { Kit } from '../creature/kit.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { HOLES, HOME, type Lystrosaurus } from '../game/lystrosaurus.ts';
import { shaped } from './garden.ts';
import { burrow, cushion, horsetail, shoot, tuber } from './karoo-plants.ts';
import { glow } from './rift.ts';
import { mudTexture } from './textures.ts';
import type { Local } from './community.ts';

/** What the drawing needs of the valley. */
interface Ground { height(x: number, z: number): number; puff(x: number, y: number, z: number, size: number): void; ripple(x: number, z: number, wide: number, life?: number): void; tread(x: number, z: number, yaw: number, size: number, left: boolean, fast?: number): void; readonly tide: { level: number } }
/** How many centimeters in front of its mound the mouth of a burrow lies, for one of this width. */ const WIDE = 58, GREAT = 92, SMALL = 30;
/**
 * What only the life of Lystrosaurus needs: shoots, roots and cushions to eat, the holes of its kind, the young ones behind the door, and Proterosuchus in the wide river. The rules in
 * `lystrosaurus.ts` say where everything is.
 */
export class Later {
  readonly root = new THREE.Group(); private shoots: THREE.InstancedMesh; private roots: THREE.InstancedMesh; private stumps: THREE.InstancedMesh; private cushions: THREE.InstancedMesh; private pits: THREE.InstancedMesh; private mounds: THREE.InstancedMesh; private lair: THREE.Mesh; private young: { herd: Herd; art: Beast[] }; private beast: { herd: Herd; art: Beast }; private puffs = 0; private rings = 0; private w: Ground;
  constructor(w: Ground, low: boolean) {
    this.w = w; const K = (d: number) => new Kit(low ? d * 0.5 : d), tint = (attribute('tint', 'vec4') as any).xyz, P = positionWorld as any, grain = texture(mudTexture(256), P.xz.add(P.y.mul(0.3)).div(19)) as any, leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, side: THREE.DoubleSide }); leaf.colorNode = vec4(tint.mul(grain.a.mul(0.8).add(0.55)), 1); glow(leaf, tint, 0.5);
    const earth = new THREE.MeshStandardNodeMaterial({ roughness: 0.94, side: THREE.DoubleSide }); earth.colorNode = vec4(tint.mul(grain.a.mul(0.95).add(0.5)).mul(mix(0.8, 1.15, grain.b)), 1); { const n = normalWorldGeometry as any, k = texture(mudTexture(256), P.xz.add(P.y.mul(0.3)).div(47)) as any; earth.normalNode = cameraViewMatrix.mul(vec4(n.add((vec3 as any)(grain.x.sub(0.5).add(k.x.sub(0.5)), 0, grain.y.sub(0.5).add(k.y.sub(0.5))).mul(0.9)).normalize(), 0)).xyz.normalize(); } const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shade = true) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.visible = false; o.castShadow = shade; o.receiveShadow = true; this.root.add(o); return o; };
    this.shoots = many(shaped(shoot(K(1), 2)), leaf, 12); this.cushions = many(shaped(cushion(K(1), 3)), leaf, 6); this.roots = many(shaped(tuber(K(1), 4)), earth, 10); this.stumps = many(shaped(horsetail(K(1), 9, true)), earth, 10); this.mounds = many(shaped(burrow(K(1), 5)), earth, HOLES.length); this.pits = many(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c0f08, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 10, false);
    this.lair = new THREE.Mesh(shaped(burrow(new Kit(low ? 0.7 : 1.4), 6)), earth); this.lair.castShadow = this.lair.receiveShadow = true; this.lair.visible = false; this.root.add(this.lair); const M = new THREE.Matrix4();
    HOLES.forEach((h, i) => this.mounds.setMatrixAt(i, M.compose(new THREE.Vector3(h.x - Math.sin(h.yaw) * 6, w.height(h.x, h.z) - 2, h.z - Math.cos(h.yaw) * 6), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.yaw, 0)), new THREE.Vector3(WIDE, WIDE * 0.82, WIDE)))); this.mounds.instanceMatrix.needsUpdate = true; this.mounds.count = HOLES.length;
    const y = new KarooHide('laterlystrosaurus', low ? 0.06 : 0.7), yh = new Herd(y, 4, KAROO_COAT.laterlystrosaurus); yh.room = 0.05; this.young = { herd: yh, art: [0, 1, 2, 3].map((i) => new Beast(y, i * 0.31)) }; const p = new KarooHide('proterosuchus', low ? 0.5 : 1.1), ph = new Herd(p, 1, KAROO_COAT.proterosuchus); ph.far = 5000; ph.room = 0.05; this.beast = { herd: ph, art: new Beast(p) }; this.root.add(yh.mesh, ph.mesh);
  }
  /** Those with a page in the database. */
  *all(G: Lystrosaurus): Generator<Local> { const b = G.ford.beast; if (G.ford.on) yield { id: 'proterosuchus', x: b.x, y: b.y + 10, z: b.z, length: b.L }; if (G.stage === 2) for (const f of G.food) yield { id: 'clubmoss', x: f.x, y: this.w.height(f.x, f.z) + 8, z: f.z, length: f.size }; }
  hide(): void { this.root.visible = false; }
  private put(o: THREE.InstancedMesh, list: { x: number; z: number; y?: number; yaw: number; s: number; tip?: number; wide?: number }[]): void { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); list.slice(0, o.instanceMatrix.count).forEach((f, i) => o.setMatrixAt(i, M.compose(new THREE.Vector3(f.x, this.w.height(f.x, f.z) + (f.y ?? 0), f.z), q.setFromEuler(e.set(f.tip ?? 0, f.yaw, 0)), new THREE.Vector3(f.s * (f.wide ?? 1), f.s, f.s * (f.wide ?? 1))))); o.count = Math.min(list.length, o.instanceMatrix.count); o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }

  update(dt: number, G: Lystrosaurus, still: boolean): void {
    this.root.visible = true; const S = G.stage, { w } = this, food = still ? [] : G.food; this.put(this.shoots, S ? [] : food.map((f) => ({ x: f.x, z: f.z, yaw: f.yaw, s: f.size * smooth(0, 1, f.rest) * (0.45 + 0.55 * f.left) })));
    // A root comes up out of its pit as the earth is dug away, and its dry stump falls over.
    const dry = S === 1 ? food : []; this.put(this.stumps, dry.map((f) => ({ x: f.x, z: f.z, yaw: f.yaw, s: f.size * 1.15 * (f.left < 1 ? 0.75 : 1), tip: 1.25 * smooth(0.45, 1, f.dug) }))); this.put(this.roots, dry.filter((f) => f.dug > 0.2).map((f) => ({ x: f.x, z: f.z, y: lerp(-9, 0.5, smooth(0.2, 1, f.dug)), yaw: f.yaw, s: 46 * (0.4 + 0.6 * f.left) }))); this.put(this.pits, dry.filter((f) => f.dug > 0.03).map((f) => ({ x: f.x, z: f.z, y: 0.8, yaw: f.yaw, s: 36 * Math.sqrt(f.dug) }))); this.put(this.cushions, S === 2 ? food.map((f) => ({ x: f.x, z: f.z, yaw: f.yaw, s: f.size * 1.35 * (0.35 + 0.65 * f.left) })) : []); this.mounds.visible = S === 0;
    this.puffs -= dt; if (this.puffs <= 0) { const m = G.me; if (G.digging > 0.5) { this.puffs = 0.16; const c = G.mouth; w.puff(c.x, w.height(c.x, c.z) + 6, c.z, 16); } else if (G.hole >= 0 && G.passage > 0 && G.passage < 1) { this.puffs = 0.12; w.puff(m.x, w.height(m.x, m.z) + 3, m.z, 15); } }
    // The burrow of the last night, and the young in it.
    const Z = G.siege, home = S === 3; this.lair.visible = home; for (let i = 0; i < 4; i++) { const { art, herd } = this.young, a = art[i], carried = Z.carries && i === Z.young; if (!home || still || (i >= Z.young && !carried)) { herd.hide(i); continue; } const s = Math.sin(HOME.yaw), c = Math.cos(HOME.yaw), side = [-17, 15, -5, 22][i], deep = [-16, -20, -34, -38][i] + (Z.mood === 'dash' || Z.mood === 'crouch' ? -9 : 4 * Math.sin(Z.valley.clock * 0.7 + i * 2)), f = Z.foe.mouth, x = carried ? f.x : HOME.x + s * deep + c * side, z = carried ? f.z : HOME.z + c * deep - s * side; a.stance.length = SMALL; a.update(dt, { speed: 0, land: 1, jaw: carried ? 0.6 : 0.12 * Math.max(0, Math.sin(Z.valley.clock * 2.3 + i * 1.7)), look: 0.5 * Math.sin(Z.valley.clock * 0.9 + i * 2.1), nod: 0.12, crouch: 0.3, at: { x, y: w.height(x, z) + (carried ? 20 : 0), z, yaw: carried ? Z.foe.yaw + 1.5 : HOME.yaw + [0.3, -0.25, 0.1, -0.4][i] } }, w.height); a.prints.length = 0; herd.show(i, a.stance, 1.7); }
    if (home && !this.placed) { this.placed = true; this.lair.position.set(HOME.x - Math.sin(HOME.yaw) * 8, w.height(HOME.x, HOME.z) - 3, HOME.z - Math.cos(HOME.yaw) * 8); this.lair.rotation.y = HOME.yaw; this.lair.scale.set(GREAT, GREAT * 0.66, GREAT); }
    // The reptile floats low in the water, and walks on the bed where it is shallow.
    const b = G.ford.beast, B = this.beast; if (!G.ford.on || still) return B.herd.hide(0); const deep = w.tide.level - w.height(b.x, b.z), walk = 1 - smooth(b.L * 0.045, b.L * 0.085, deep); this.land = damp(this.land, walk, 4, dt); B.art.stance.length = b.L; B.art.update(dt, { speed: b.speed / b.L, land: this.land > 0.5 ? 1 : 0, turn: b.turn, jaw: b.jaw, nod: b.nod, look: 0, flat: true, at: { x: b.x, y: b.y + (this.land > 0.5 ? 0 : b.L * 0.03), z: b.z, yaw: b.yaw } }, w.height);
    for (const p of B.art.prints) w.tread(p.x, p.z, p.yaw, b.L * 0.035, p.left); B.art.prints.length = 0; B.herd.show(0, B.art.stance, 1); if ((this.rings -= dt) < 0) { this.rings = b.speed > 120 ? 0.14 : 0.55; w.ripple(b.x + Math.sin(b.yaw) * b.L * 0.3, b.z + Math.cos(b.yaw) * b.L * 0.3, 40 + b.speed * 0.28, 1.5); if (b.mood === 'lunge' || b.mood === 'feed') w.puff(b.x + Math.sin(b.yaw) * b.L * 0.42, w.tide.level + 6, b.z + Math.cos(b.yaw) * b.L * 0.42, 26); }
  }
  private placed = false; private land = 0;
}
