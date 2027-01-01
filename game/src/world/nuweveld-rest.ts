import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { NUWEVELD_COAT, NuweveldHide } from '../creature/nuweveld-beasts.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import type { Burrow } from '../game/burrow.ts';

/** What this needs of the world: the height of the ground, with the cut in it, and without. */
interface World { still: boolean; cut: { silt: number }; height(x: number, z: number): number }
/** How far from its door it starts to walk. */ const FROM = 46;
/**
 * The last evening of Diictodon: it walks down into its burrow, turns round in the chamber at the end, curls up and falls asleep. Later the silt of a flood runs down the tunnel and covers it.
 * Curled skeletons in filled burrows are how they were found. How they died is our guess.
 */
export class BurrowRest {
  on = false; readonly at = { x: 0, z: 0, yaw: 0, run: 0 }; private me: Beast | null = null; private mine!: Herd; private part = 0; private den!: Burrow; private filling = -60; private root: THREE.Object3D; private low: boolean;
  constructor(root: THREE.Object3D, low: boolean) { this.root = root; this.low = low; }
  /** `part` is the share of the time that has passed; below 0 the animal is alive again. */
  lie(part: number, den: Burrow, length: number, w: World, ground: (x: number, z: number) => number): void {
    if (part < 0) { this.on = w.still = false; w.cut.silt = -60; if (this.me) this.mine.mesh.visible = false; den.rev++; return; }
    if (!this.me) { const h = new NuweveldHide('diictodon', this.low ? 0.5 : 1.2); this.me = new Beast(h); this.mine = new Herd(h, 1, { ...NUWEVELD_COAT.diictodon, lift: 0.05, rim: 0.3 }); this.mine.room = 0; this.mine.own = true; this.root.add(this.mine.mesh); }
    if (!this.on) { this.on = w.still = true; this.mine.mesh.visible = true; this.den = den; this.me.stance.length = length; this.part = 0; this.filling = -60; w.cut.silt = -60; const p = den.along(FROM, den.nest); Object.assign(this.at, { x: p.x, z: p.z, yaw: p.yaw, run: FROM }); this.me.put(p.x, ground(p.x, p.z) - p.deep, p.z, p.yaw); }
    const dt = part > this.part ? 1 / 30 : 0, jump = part - this.part > 0.05; this.part = part; if (!dt) return; const end = den.nodes[den.nest], stop = end.run - length * 0.05, run = lerp(FROM, stop, 1 - (1 - clamp(part / 0.44)) ** 1.5), p = den.along(run, den.nest), a = this.at, went = Math.hypot(p.x - a.x, p.z - a.z); /* It lies so that the ring of its body is in the middle of the chamber. */ const aside = length * 0.17 * smooth(0.4, 0.6, part), side = p.yaw + 0.9; a.x = p.x - Math.cos(side) * aside; a.z = p.z + Math.sin(side) * aside; a.run = run; a.yaw += wrapAngle(p.yaw + 0.9 * smooth(0.42, 0.56, part) - a.yaw) * (jump ? 1 : 1 - Math.exp(-6 * dt));
    const curl = smooth(0.44, 0.6, part), calm = smooth(0.6, 0.72, part); for (let i = jump ? 90 : 1; i > 0; i--) this.pose(dt, jump ? 0 : (went / dt / length) * (part < 0.44 ? 1 : 0), curl, calm, ground);
  }
  private pose(dt: number, speed: number, curl: number, calm: number, ground: (x: number, z: number) => number): void {
    const a = this.at, floor = (x: number, z: number) => { const q = this.den.at(x, z); return ground(x, z) - q.deep; }; this.me!.update(dt, { speed: Math.min(speed, 2), land: 1, crouch: lerp(0.35, 1.05, curl), curl: 1.25 * curl, nod: -0.25 * curl - 0.12 * calm, jaw: 0, flat: true, at: { x: a.x, y: 0, z: a.z, yaw: a.yaw } }, floor); this.me!.prints.length = 0; this.mine.show(0, this.me!.stance, 1.7);
  }
  /** Once the rain has come, silt runs in. Call it every frame; `flood` is how high the river has risen. */
  update(dt: number, w: World, flood: number): void {
    if (!this.on || flood < 20) return; const goal = this.den.nodes[this.den.nest].run + 90; this.filling = Math.min(goal, this.filling + dt * goal * 0.1); w.cut.silt = damp(w.cut.silt, this.filling, 8, dt); this.den.rev++;
  }
}
