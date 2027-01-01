import * as THREE from 'three/webgpu';
import { lerp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { NUWEVELD_COAT, NuweveldHide } from '../creature/nuweveld-beasts.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { HOLLOW } from '../game/leeukloof.ts';

/** How the group lies: five in a row, a little out of step. They were found side by side, back up, in a hollow. */
export const ROW: [aside: number, ahead: number, turn: number, size: number][] = [[0, 0, 0, 1], [0.2, 0.05, 0.05, 0.92], [-0.19, -0.05, -0.05, 0.95], [0.38, -0.05, 0.13, 0.88], [-0.37, 0.07, -0.11, 0.9]];
/**
 * The last sleep of Scyllacerta and its group in the hollow. They lie close together and breathe slowly, and then no more. The flood that ends the drought covers them with silt.
 * How they lay is known. How they died is our guess.
 */
export class Huddle {
  on = false; readonly yaw = 0.7; private art: Beast[] = []; private herd!: Herd; private part = 0; private clock = 0; private long = 20; private ground: (x: number, z: number) => number = () => 0; private root: THREE.Object3D; private low: boolean;
  constructor(root: THREE.Object3D, low: boolean) { this.root = root; this.low = low; }
  /** `part` is the share of the time that has passed; below 0 they are alive again. */
  lie(part: number, length: number, ground: (x: number, z: number) => number): void {
    if (part < 0) { this.on = false; if (this.art.length) this.herd.mesh.visible = false; return; } if (!this.art.length) { const h = new NuweveldHide('scyllacerta', this.low ? 0.5 : 1.2); this.art = ROW.map((_, i) => new Beast(h, i * 0.3)); this.herd = new Herd(h, ROW.length, { ...NUWEVELD_COAT.scyllacerta, lift: 0.04 }); this.herd.room = 0; this.herd.own = true; this.root.add(this.herd.mesh); }
    const first = !this.on; this.on = true; this.part = part; this.long = length; this.ground = ground; this.herd.mesh.visible = true; if (first) { for (let k = 0; k < 60; k++) this.pose(1 / 30); } else if (part >= 1) this.pose(1 / 30);
  }
  update(dt: number): void { if (this.on) this.pose(dt); }
  private pose(dt: number): void {
    this.clock += dt; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), calm = smooth(0.5, 0.8, this.part); this.art.forEach((a, i) => { const [u, v, turn, k] = ROW[i], L = this.long, x = HOLLOW.x + c * u * L + s * v * L, z = HOLLOW.z - s * u * L + c * v * L, wakes = (1 - calm) * smooth(0.75, 1, Math.sin(this.clock * 0.5 + i * 1.9)); a.stance.length = L * k; a.update(dt, { speed: 0, land: 1, crouch: lerp(0.95, 1.15, calm), nod: lerp(-0.15, -0.3, calm) + 0.5 * wakes + (1 - calm) * 0.03 * Math.sin(this.clock * 2.4 + i), look: wakes * (i % 2 ? 0.5 : -0.5), flat: true, hug: true, at: { x, y: this.ground(x, z), z, yaw: this.yaw + turn } }, this.ground); a.prints.length = 0; this.herd.show(i, a.stance, 1.7); });
  }
}
