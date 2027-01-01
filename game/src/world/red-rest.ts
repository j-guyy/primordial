import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { P3 } from '../creature/kit.ts';
import { Herd } from '../creature/flesh.ts';
import { Pieces } from '../creature/pieces.ts';
import { Beast, BeastHide } from '../creature/redbed-beasts.ts';
import { BEAST_COAT } from '../periods/texas-models.ts';
import type { Dead, LastFlood } from './last-rest.ts';

/** What this needs to know of the last pool. */
interface Pool { storm: LastFlood; still: boolean; readonly level: number; height(x: number, z: number): number; tread(x: number, z: number, yaw: number, size: number, left: boolean): void }
const limb = (n: string, q: string) => [0, 1, 2, 3].map((i) => `${n}${q}${i}`);
/** The pieces that a Dimetrodon falls into: its skull, its jaw, the back with its sail, hip and tail, and four limbs. */
export const RED_APART: string[][] = [['neck', 'head'], ['jaw'], ['chest', 'ribs', 'loin'], ['hip', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], limb('arm', 'L'), limb('arm', 'R'), limb('leg', 'L'), limb('leg', 'R')];
/** The whole sail stays with the back, whatever bone its skin hangs on. */
export const sailed = (p: P3, thin: number): number | undefined => (thin > 0.05 && p[1] > 0.065 && p[2] < 0.42 && Math.abs(p[0]) < 0.02 ? 2 : undefined);
/** When each lost tooth falls, and where, in lengths of the dead animal. */
export const SHED: [at: number, x: number, z: number][] = [[0.5, 0.13, 0.05], [0.54, 0.17, -0.04], [0.58, 0.1, -0.1], [0.62, 0.21, 0.02], [0.66, 0.15, 0.13], [0.7, 0.19, -0.13], [0.74, 0.24, 0.08]];
const COMES = 0.26, FEEDS = 0.46, LEAVES = 0.77;

/** A tooth, as long as 1, curved and sharp. */
export function tooth(n = 7): THREE.BufferGeometry { const g = new THREE.ConeGeometry(0.17, 1, n, 6), p = g.attributes.position; g.translate(0, 0.5, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * 1.25 - 0.26 * y * y); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g; }

/**
 * How Dimetrodon comes to lie in the red mudstone: it dies beside the pool, one of its own kind feeds on it and leaves teeth behind, and the flood
 * carries the bones apart. The teeth and the scattered bones are as they are found; the rest is our guess.
 */
export class RedRest {
  on = false; private me: Beast | null = null; private pieces!: Pieces; private other!: Beast; private guest!: Herd; /** The body while it is whole. */ private whole!: Herd; private teeth!: THREE.InstancedMesh; private at: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private part = 0; private went = RED_APART.map(() => ({ x: 0, z: 0, turn: 0 })); private time = 0; private root: THREE.Object3D; private low: boolean; private way = { x: 0, z: 0, yaw: 0 };
  constructor(root: THREE.Object3D, low: boolean) { this.root = root; this.low = low; }
  private make(): void {
    if (this.me) return; const h = new BeastHide('dimetrodon', this.low ? 0.6 : 1); this.me = new Beast(h); this.pieces = new Pieces(h, BEAST_COAT.dimetrodon, RED_APART, undefined, sailed, 0.1); this.other = new Beast(h, 3); this.guest = new Herd(h, 1, BEAST_COAT.dimetrodon); this.guest.room = 0; this.whole = new Herd(h, 1, BEAST_COAT.dimetrodon); this.whole.room = 0;
    this.teeth = new THREE.InstancedMesh(tooth(), new THREE.MeshStandardNodeMaterial({ color: 0xe9dcc0, roughness: 0.35 }), SHED.length); this.teeth.frustumCulled = false; this.teeth.castShadow = true; this.root.add(this.whole.mesh, this.pieces.herd.mesh, this.guest.mesh, this.teeth);
  }
  private seen(yes: boolean): void { if (this.me) for (const m of [this.whole.mesh, this.pieces.herd.mesh, this.guest.mesh, this.teeth]) m.visible = yes; }
  /** `part` is the share of the time that has passed; below 0 the animal is alive again. */
  lie(part: number, me: Dead, w: Pool): void {
    if (part < 0) { this.on = w.still = false; w.storm.end(); this.seen(false); return; }
    if (!this.on) { this.make(); this.on = w.still = true; this.seen(true); this.at = { x: me.x, z: me.z, yaw: me.yaw, length: me.length }; this.part = this.time = 0; for (const o of this.went) o.x = o.z = o.turn = 0; this.me!.stance.length = me.length; this.me!.put(me.x, w.height(me.x, me.z), me.z, me.yaw); const c = this.spot(1, 9); this.way = { x: c.x, z: c.z, yaw: 0 }; this.other.stance.length = me.length * 0.93; this.other.put(c.x, w.height(c.x, c.z), c.z, 0); }
    const step = clamp(part - this.part, 0, 0.02); this.part = part; this.draw(w, step);
  }
  /** A place beside the dead animal: along it, and out from its belly. */
  private spot(along: number, out: number): { x: number; z: number } { const { x, z, yaw, length: L } = this.at, s = Math.sin(yaw), c = Math.cos(yaw); return { x: x + (s * along * 0.1 + c * out * 0.25) * L, z: z + (c * along * 0.1 - s * out * 0.25) * L }; }
  /** Once the river is over it, the flood takes what it can carry. Call it every frame. */
  update(dt: number, w: Pool): void {
    if (!this.on || w.storm.phase === 'calm' && !w.storm.rise) return; const { x, z } = w.storm, L = this.at.length, wetted = smooth(0, 1, (w.level + w.storm.rise - w.height(this.at.x, this.at.z)) / (L * 0.16)), speed = (0.25 + 0.75 * w.storm.push) * wetted * L * 0.12; this.time += dt;
    this.went.forEach((o, i) => { const k = [0.55, 1, 0.3, 0.75, 1.25, 1.05, 0.9, 1.15][i], side = ((i * 5) % 8) / 8 - 0.45; o.x += (x + z * side) * k * speed * dt; o.z += (z - x * side) * k * speed * dt; o.turn += dt * k * (i % 2 ? 0.17 : -0.12) * (0.3 + w.storm.push) * wetted; }); this.draw(w, 0);
  }
  private draw(w: Pool, step: number): void {
    const p = this.part, { x, z, yaw, length: L } = this.at, a = this.me!, s = a.stance, P = this.pieces, pull = p > FEEDS && p < LEAVES && this.other ? Math.max(0, Math.sin(p * 190)) ** 2 : 0, v = new THREE.Vector3(), c = Math.cos(yaw), q = Math.sin(yaw);
    if (step || p >= 1 && !this.time) a.update(1 / 30, { speed: 0, land: 1, crouch: smooth(0, 0.05, p), down: p > 0.07 ? 1 : 0, nod: -0.5 * smooth(0, 0.07, p), jaw: 0.3 * smooth(0.1, 0.3, p), at: { x, y: 0, z, yaw } }, w.height);
    const intact = p < FEEDS + 0.06; this.whole.mesh.visible = intact; P.herd.mesh.visible = !intact; if (intact) this.whole.show(0, s, 1.35); this.visit(w, step, pull);
    // First it only comes loose where it lies, and what was pulled lies apart. Each piece settles onto the mud by itself.
    const loose = smooth(0.5, 0.95, p), out: [number, number, number][] = [[0.02, 0.05, 0.3], [0.1, 0.06, -0.7], [0, 0, 0], [-0.02, -0.05, 0.22], [0.13, 0.04, 0.8], [0.03, 0.05, -0.4], [0.2, -0.05, -0.9], [0.05, -0.05, 0.5]]; P.pale.value = 0.75 * smooth(0.45, 0.95, p);
    for (let i = 0; i < P.count; i++) { P.middle(i, s, v); const [ox, oz, t] = out[i], torn = i === 6 || i === 4 ? smooth(FEEDS + 0.06, LEAVES - 0.06, p) : loose, o = this.went[i], k = torn + 0.05 * pull * (1 - loose), mx = (ox * c + oz * q) * L * k + o.x, mz = (oz * c - ox * q) * L * k + o.z, far = Math.min(1, Math.hypot(o.x, o.z) / (L * 0.3)); P.show(i, s, { x: mx, y: w.height(v.x + mx, v.z + mz) - w.height(v.x, v.z) - (i === 2 || i === 3 ? 0 : i < 2 ? 0.012 * L * loose : Math.max(0, v.y - w.height(v.x, v.z) - 0.02 * L) * smooth(0, 0.35, torn)) + 0.02 * L * far * (1 + Math.sin(this.time * 1.7 + i * 2)) * 0.5, z: mz, yaw: t * k + o.turn, roll: (i % 2 ? 0.16 : -0.1) * loose }, 1.35); }
    const M = new THREE.Matrix4(), e = new THREE.Euler(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3(); let n = 0;
    for (const [when, tx, tz] of SHED) { if (p < when) break; const X = x + (tx * c + tz * q) * L, Z = z + (tz * c - tx * q) * L, fall = (1 - smooth(when, when + 0.012, p)) * 0.1 * L; this.teeth.setMatrixAt(n++, M.compose(at.set(X, w.height(X, Z) + L * 0.003 + fall, Z), turn.setFromEuler(e.set(0.08, when * 90, when * 50)), one.setScalar(L * 0.024))); } this.teeth.count = n; this.teeth.instanceMatrix.needsUpdate = true;
  }
  /** One of its own kind comes, feeds, and goes again. */
  private visit(w: Pool, step: number, pull: number): void {
    const p = this.part, o = this.other, L = this.at.length, from = this.spot(1, 9), to = this.spot(0.6, 2.25), off = this.spot(-7, 11), there = p < COMES ? 0 : p < FEEDS ? smooth(0, 1, (p - COMES) / (FEEDS - 0.02 - COMES)) : 1, gone = p < LEAVES ? 0 : clamp((p - LEAVES) / (1 - LEAVES)), x = gone ? lerp(to.x, off.x, gone ** 1.3) : lerp(from.x, to.x, there), z = gone ? lerp(to.z, off.z, gone ** 1.3) : lerp(from.z, to.z, there); this.guest.mesh.visible = p > COMES && p < 1; if (!step || p < COMES) return;
    const went = Math.hypot(x - this.way.x, z - this.way.z), want = gone ? Math.atan2(off.x - to.x, off.z - to.z) : Math.atan2(to.x - from.x, to.z - from.z), d = wrapAngle(want - o.yaw), yaw = this.way.yaw === 0 && !gone ? want : damp(o.yaw, o.yaw + d, 2.2, 1 / 30); this.way = { x, z, yaw }; const eats = p > FEEDS - 0.02 && p < LEAVES;
    o.update(1 / 30, { speed: (went * 30) / L, land: 1, turn: gone ? clamp(d, -1, 1) : 0, nod: eats ? -1 + 0.25 * pull : -0.15, jaw: eats ? 0.25 + 0.45 * Math.abs(Math.sin(p * 190 + 1.5)) : 0, shake: pull > 0.6 ? 0.8 : 0, crouch: eats ? 0.35 : 0, at: { x, y: 0, z, yaw } }, w.height); for (const f of o.prints) w.tread(f.x, f.z, f.yaw, L * (f.hind ? 0.058 : 0.05), f.left); o.prints.length = 0; this.guest.show(0, o.stance, 1.35);
  }
}
