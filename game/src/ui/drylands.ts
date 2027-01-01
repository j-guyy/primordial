import * as THREE from 'three/webgpu';
import { attribute, mix, positionGeometry, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Kit } from '../creature/kit.ts';
import { Beast, BeastHide } from '../creature/redbed-beasts.ts';
import type { Sight } from '../data/passages.ts';
import { BEAST_COAT } from '../periods/texas-models.ts';
import { forked, seedfern, shaggy } from '../world/joggins-flora.ts';
import { auritifolia, comia, snag, taeniopteris, treefern, walchia } from '../world/texas-plants.ts';
import { shaped } from '../world/garden.ts';
import { floorAt, pause } from './glimpse.ts';
import { softNoise } from './globe.ts';

interface Plant { x: number; z: number; size: number; turn: number; /** When it falls or comes up, 0 to 1. */ at: number; /** How thick its stem is, for a scale tree. */ r: number }
interface Stand { mesh: THREE.InstancedMesh; list: Plant[] }
interface Walker { kind: 'dimetrodon' | 'edaphosaurus'; long: number; from: [number, number]; way: number; pace: number; /** How far it goes before it stops, in units, and how much it veers. */ goes: number; veer: number }
const WALKERS: Walker[] = [
  { kind: 'dimetrodon', long: 7.4, from: [-13, 5], way: 1.36, pace: 0.95, goes: 60, veer: 0.008 }, { kind: 'dimetrodon', long: 6.4, from: [27, -16], way: -1.75, pace: 1.5, goes: 60, veer: -0.04 },
  { kind: 'edaphosaurus', long: 7.6, from: [18, -5], way: -2, pace: 0.7, goes: 6, veer: 0 }, { kind: 'edaphosaurus', long: 6.6, from: [-15, -7], way: 1.5, pace: 0.8, goes: 8, veer: 0.03 },
];

/** The two looks on land in the film that leads to the Permian: a coal swamp that dries out, and the red land after it. One unit is half a metre. What they rest on is in data/passages.ts. */
export class Drylands {
  private trunks: Stand[] = []; private crowns: Stand[] = []; private after: Stand[] = []; private plain: Stand[] = []; private under: Stand[] = []; private beasts: { w: Walker; herd: Herd; slot: number; art: Beast; gone: number }[] = []; private o = new THREE.Object3D(); private rand = rng(307);
  constructor(private high: boolean) {}

  async build(): Promise<[Sight, THREE.Object3D][]> {
    const out: [Sight, THREE.Object3D][] = [], fine = this.high ? 1 : 0.5, K = () => new Kit(fine), leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; leaf.colorNode = vec4(tint.mul(1.1), 1); leaf.emissiveNode = tint.mul(0.2); const few = (n: number) => Math.round(n * (this.high ? 1 : 0.6));
    const stand = (sight: Sight, into: Stand[], g: THREE.BufferGeometry, m: THREE.Material, list: Plant[]) => { const mesh = new THREE.InstancedMesh(g, m, list.length); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; into.push({ mesh, list }); out.push([sight, mesh]); };
    // Near trees are placed by hand, so that the lens has a clear way through.
    const wood = this.scatter(few(74), 20, 190, 6.5, [34, 60], [[-13, 8], [15, 1], [-6, -14], [7, -20], [-22, -6], [24, -16], [-15, -30], [1, -38]]); wood.forEach((p) => { p.r = p.size * lerp(0.02, 0.027, this.rand()); });
    for (const [i, top] of [forked, shaggy].entries()) { const list = wood.filter((_, j) => (j % 3 === 1 ? 1 : 0) === i); stand('coal', this.trunks, trunk(this.high), bark(i === 1), list); for (let f = 0; f < 2; f++) { stand('coal', this.crowns, shaped(top(new Kit(this.high ? 0.7 : 0.3), f + 1)), leaf, list.filter((_, j) => j % 2 === f)); await pause(); } }
    const under = this.scatter(few(120), 12, 120, 2.6, [2.6, 5.4], [[-8, 9], [9, 9], [-15, 1], [12, 3], [2, -5], [-3, -18]]); for (let f = 0; f < 2; f++) { stand('coal', this.under, shaped(seedfern(K(), f + 3)), leaf, under.filter((_, j) => j % 2 === f)); await pause(); }
    const ferns = this.scatter(few(46), 17, 120, 5, [8, 15], [[-10, 3], [11, 5], [-4, -7], [5, -12], [17, -6]]), firs = this.scatter(few(54), 30, 190, 7, [20, 38], [[-19, -12], [14, -24], [-3, -32], [27, -20]]);
    for (let f = 0; f < 2; f++) { stand('coal', this.after, shaped(treefern(K(), f + 2)), leaf, ferns.filter((_, j) => j % 2 === f)); await pause(); stand('coal', this.after, shaped(walchia(K(), f + 1)), leaf, firs.filter((_, j) => j % 2 === f)); await pause(); }
    // Nothing grows where an animal is going to walk.
    const free = (x: number, z: number) => WALKERS.every((w) => { const f = Math.sin(w.way), c = Math.cos(w.way), on = clamp((x - w.from[0]) * f + (z - w.from[1]) * c, -3, w.goes + 3); return Math.hypot(x - w.from[0] - f * on, z - w.from[1] - c * on) > 2.6; });
    const trees = this.scatter(few(70), 42, 240, 9, [18, 40], [[-26, -24], [22, -34], [-8, -48], [36, -28]], free), low = this.scatter(few(150), 11, 110, 1.6, [1.1, 2.6], [[-9, 9], [8.4, 8], [-12, 2], [14, -6], [3, -9], [-5, -14]], free), dead = this.scatter(3, 30, 60, 9, [16, 24], [[9, -21], [-31, -14]], free);
    for (let f = 0; f < 2; f++) { stand('sails', this.plain, shaped(walchia(K(), f + 4)), leaf, trees.filter((_, j) => j % 2 === f)); await pause(); } for (const [i, form] of [comia, taeniopteris, auritifolia].entries()) { stand('sails', this.plain, shaped(form(K(), i + 3)), leaf, low.filter((_, j) => j % 3 === i)); await pause(); } stand('sails', this.plain, shaped(snag(K(), 2)), leaf, dead);
    for (const kind of ['dimetrodon', 'edaphosaurus'] as const) { const hide = new BeastHide(kind, this.high ? 1 : 0.6), mine = WALKERS.filter((w) => w.kind === kind), herd = new Herd(hide, mine.length, BEAST_COAT[kind]); mine.forEach((w, slot) => { const art = new Beast(hide, slot + 0.3); art.stance.length = w.long; this.beasts.push({ w, herd, slot, art, gone: -1 }); }); out.push(['sails', herd.mesh]); await pause(); }
    for (const s of this.plain) this.place(s, () => 1, 0); return out;
  }
  /** Spots that keep their distance from each other and from the lens. The first ones are given. */
  private scatter(count: number, clear: number, far: number, apart: number, size: [number, number], first: [number, number][], free: (x: number, z: number) => boolean = () => true): Plant[] {
    const rand = this.rand, list: Plant[] = [], add = (x: number, z: number) => list.push({ x, z, size: lerp(size[0], size[1], rand()), turn: rand() * 6.28, at: rand(), r: 1 }); first.forEach(([x, z]) => { if (free(x, z)) add(x, z); });
    for (let i = 0; list.length < count && i < count * 40; i++) { const x = (rand() - 0.5) * far * 1.3, z = 22 - far * rand() ** 1.3; if (Math.hypot(x, z - 29) < clear || (Math.abs(x) < clear * 0.3 && z > -6) || !free(x, z) || list.some((p) => Math.hypot(p.x - x, p.z - z) < apart)) continue; add(x, z); } return list;
  }
  private place(s: Stand, tall: (p: Plant) => number, clock: number): void {
    const o = this.o; s.list.forEach((p, i) => { const k = Math.max(1e-4, p.size * tall(p)), sway = 0.012 * Math.sin(clock * 0.9 + p.x * 0.1 + p.turn); o.position.set(p.x, floorAt(p.x, p.z) - 0.02 * k, p.z); o.rotation.set(sway, p.turn, sway * 0.6, 'YXZ'); o.scale.setScalar(k); o.updateMatrix(); s.mesh.setMatrixAt(i, o.matrix); }); s.mesh.instanceMatrix.needsUpdate = true;
  }
  /** The swamp loses its water, its trees fall one after another, and others come up between them. */
  coal(t: number, clock: number): void {
    const o = this.o, up = new THREE.Vector3(), lie = (p: Plant) => { const at = 10.5 + p.at * 8.5, down = Math.min(1, Math.max(0, (t - at) / 2.6)) ** 2.4, sway = 0.006 * Math.sin(clock * 0.7 + p.turn), foot = floorAt(p.x, p.z); o.position.set(p.x, foot - 0.5 - 4.5 * smooth(at + 3.2, at + 8, t), p.z); o.rotation.set(0, p.turn > 3.14 ? p.turn * 0.3 : -p.turn * 0.3, (p.x > 0 ? -1 : 1) * (down * 1.53) + sway, 'YXZ'); };
    for (const { mesh, list } of this.trunks) { list.forEach((p, i) => { lie(p); o.scale.set(p.r, p.size, p.r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
    for (const { mesh, list } of this.crowns) { list.forEach((p, i) => { lie(p); up.set(0, p.size, 0).applyEuler(o.rotation); o.position.add(up); o.scale.setScalar(p.r * 10.5); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
    for (const s of this.under) this.place(s, () => 1, clock);
    for (const [i, s] of this.after.entries()) this.place(s, (p) => { const at = (i % 2 ? 16 : 13.5) + p.at * 6; return smooth(at, at + 5, t); }, clock);
  }
  /** Two kinds with sails go about their day: one hunts, one goes from plant to plant. */
  sails(t: number, clock: number, dt: number): void {
    for (const s of this.plain) this.place(s, () => 1, clock);
    for (const b of this.beasts) {
      const { w, art } = b, path = (s: number) => { const d = Math.min(w.goes, w.pace * s), ease = d < w.goes - 2 ? d : w.goes - 2 + 2 * (1 - Math.exp(-(w.pace * s - w.goes + 2) / 2)), a = w.way + w.veer * ease; return { x: w.from[0] + Math.sin(a - w.veer * ease * 0.5) * ease, z: w.from[1] + Math.cos(a - w.veer * ease * 0.5) * ease, yaw: a }; };
      if (b.gone < 0 || t < b.gone || t - b.gone > 0.5) { const p = path(Math.max(0, t - 0.6)); art.put(p.x, floorAt(p.x, p.z), p.z, p.yaw); for (let s = 12; s > 0; s--) this.step(b, path(t - s * 0.05 > 0 ? t - s * 0.05 : 0), t, 0.05); }
      this.step(b, path(t), t, Math.max(dt, 1e-3)); b.gone = t;
    }
  }
  private step(b: Drylands['beasts'][number], p: { x: number; z: number; yaw: number }, t: number, dt: number): void {
    const { w, art, herd, slot } = b, still = w.pace * t > w.goes - 1, graze = w.kind === 'edaphosaurus' && still; const s = Math.hypot(p.x - art.x, p.z - art.z) / dt / w.long; art.update(dt, { speed: Math.min(1, s), land: 1, at: { ...p, y: floorAt(p.x, p.z) }, nod: graze ? -0.75 - 0.25 * Math.sin(t * 1.7) : 0, jaw: graze ? 0.25 + 0.25 * Math.sin(t * 5) : 0, look: still && !graze ? 0.6 * Math.sin(t * 0.8) : 0.16 * Math.sin(t * 0.7 + slot) } as Parameters<Beast['update']>[1], floorAt); art.prints.length = 0; herd.show(slot, art.stance, 0);
  }
}
/** The stem of a scale tree, one unit tall and one in radius, with a foot that spreads into its roots. */
function trunk(high: boolean): THREE.BufferGeometry {
  const A = high ? 28 : 14, N = high ? 16 : 9, p: number[] = [], index: number[] = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) { const t = (j / N) ** 2.2, a = (i / A) * Math.PI * 2, R = (1 - 0.45 * t) * (1 + 0.75 * Math.exp(-t * 60) * (0.7 + 0.5 * Math.cos(a * 4))); p.push(Math.sin(a) * R, t, Math.cos(a) * R); if (i < A && j < N) { const q = j * (A + 1) + i; index.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Bark with the scars of fallen leaves: diamonds in a spiral, or upright ribs. It is worked out from the place on the stem, so that it goes along when the tree falls. */
function bark(ribs: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, side: THREE.DoubleSide }), g = positionGeometry as any, turn = g.x.atan(g.z).div(Math.PI * 2), high = g.y.mul(44), grain = (texture(softNoise(), vec2(turn.mul(3), high.mul(0.11))) as any), patch = texture(softNoise(), vec2(turn, high.mul(0.03))) as any;
  const a = ribs ? turn.mul(22).fract().sub(0.5).abs().mul(2) : turn.mul(16).add(high.mul(1.15)).fract().sub(0.5).abs().max(turn.mul(16).sub(high.mul(1.15)).fract().sub(0.5).abs()).mul(2), groove = smoothstep(0.98, 0.66, a), c = mix(vec3(0.07, 0.055, 0.04), vec3(0.3, 0.245, 0.175), grain.r.mul(0.6).add(grain.g.mul(0.5))).mul(groove.mul(0.62).add(0.38)), moss = smoothstep(0.5, 0.64, patch.g).mul(smoothstep(0.6, 0, g.y)).mul(0.65);
  const done = mix(c, vec3(0.09, 0.13, 0.035).mul(grain.r.add(0.4)), moss) as any; m.colorNode = vec4(done, 1); m.emissiveNode = done.mul(0.06); return m;
}
