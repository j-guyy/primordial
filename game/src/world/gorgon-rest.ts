import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { NUWEVELD_COAT, NuweveldHide } from '../creature/nuweveld-beasts.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import type { Dead, LastFlood } from './last-rest.ts';

interface Bank { storm: LastFlood; still: boolean; height(x: number, z: number): number; tread(x: number, z: number, yaw: number, size: number, left: boolean): void }
const DOWN = 0.34, COMES = 0.56, THERE = 0.76;
/**
 * The last evening of Gorgonops: it walks down to the river, drinks, and lies down on its belly. In the night Microwhaitsia comes and pulls at it. The skeleton that the animal is made
 * from lay with its back up, and something had torn at it before the mud came. Who that was is our guess.
 */
export class GorgonRest {
  on = false; private me: Beast | null = null; private guest!: Beast; private mine!: Herd; private other!: Herd; private at: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private part = 0; private was = { x: 0, z: 0 }; private step = { x: 0, z: 0, yaw: 0 }; private root: THREE.Object3D; private low: boolean; private gone = false;
  constructor(root: THREE.Object3D, low: boolean) { this.root = root; this.low = low; }
  private spot(along: number, out: number): { x: number; z: number } { const { x, z, yaw, length: L } = this.at, s = Math.sin(yaw), c = Math.cos(yaw); return { x: x + (s * along + c * out) * L, z: z + (c * along - s * out) * L }; }
  /** `part` is the share of the time that has passed; below 0 the animal is alive again. */
  lie(part: number, me: Dead, w: Bank): void {
    if (part < 0) { this.on = w.still = false; w.storm.end(); if (this.me) this.mine.mesh.visible = this.other.mesh.visible = false; return; }
    if (!this.me) { const d = this.low ? 0.6 : 1.2, h = new NuweveldHide('gorgonops', d), o = new NuweveldHide('microwhaitsia', d); this.me = new Beast(h); this.guest = new Beast(o, 3); this.mine = new Herd(h, 1, NUWEVELD_COAT.gorgonops); this.other = new Herd(o, 1, NUWEVELD_COAT.microwhaitsia); this.mine.room = this.other.room = 0; this.root.add(this.mine.mesh, this.other.mesh); }
    if (!this.on) { this.on = w.still = true; this.gone = false; this.mine.mesh.visible = true; this.at = { ...me }; this.part = 0; const a = this.spot(-1.5, 0), b = this.spot(-1.4, 2.6); this.was = a; this.step = { ...b, yaw: 0 }; this.me.stance.length = me.length; this.me.put(a.x, w.height(a.x, a.z), a.z, me.yaw); this.guest.stance.length = 100; this.guest.put(b.x, w.height(b.x, b.z), b.z, me.yaw); }
    const go = clamp(part - this.part, 0, 0.02); this.part = part; if (!go) return; const p = part, { yaw, length: L } = this.at, far = this.spot(-1.5, 0), t = 1 - (1 - clamp(p / 0.2)) ** 1.5, x = lerp(far.x, this.at.x, t), z = lerp(far.z, this.at.z, t), went = Math.hypot(x - this.was.x, z - this.was.z); this.was = { x, z }; const drinks = smooth(0.18, 0.22, p) * smooth(DOWN, DOWN - 0.04, p), lies = smooth(DOWN, DOWN + 0.1, p), pull = p > THERE + 0.02 ? Math.sin((p - THERE) * 260) : 0;
    this.me.update(1 / 30, { speed: went < 20 ? (went * 30) / L : 0, land: 1, crouch: 1.18 * lies, sprawl: lies, cling: true, hug: true, flat: true, look: 0.35 * smooth(DOWN + 0.06, DOWN + 0.16, p) + 0.07 * pull, nod: -0.95 * drinks - 0.42 * lies, jaw: 0.16 * drinks * (1 + Math.sin(p * 400)) + 0.1 * smooth(DOWN + 0.08, DOWN + 0.16, p), at: { x, y: 0, z, yaw } }, w.height); for (const f of this.me.prints) w.tread(f.x, f.z, f.yaw, L * 0.055, f.left); this.me.prints.length = 0; this.mine.show(0, this.me.stance, 1.7);
    const a = this.spot(-1.4, 2.6), b = this.spot(-0.02, 0.36), k = smooth(0, 1, (p - COMES) / (THERE - COMES)) * (1 - smooth(0.9, 1.04, p)), here = { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) }, want = k > 0.9 ? yaw - Math.PI / 2 : Math.atan2(b.x - a.x, b.z - a.z) + (p > 0.9 ? Math.PI : 0), s = this.step, face = s.yaw ? s.yaw + wrapAngle(want - s.yaw) * 0.08 : want, ran = Math.hypot(here.x - s.x, here.z - s.z); this.step = { ...here, yaw: face }; this.other.mesh.visible = p > COMES && !this.gone; if (p < COMES) return;
    this.guest.update(1 / 30, { speed: (ran * 30) / 100, land: 1, flat: true, hug: true, nod: k > 0.95 ? -0.75 + 0.2 * pull : -0.3, jaw: k > 0.95 ? 0.3 + 0.3 * pull : 0, shake: k > 0.97 ? 0.35 : 0, at: { ...here, y: 0, yaw: face } }, w.height); for (const f of this.guest.prints) w.tread(f.x, f.z, f.yaw, 5.5, f.left); this.guest.prints.length = 0; this.other.show(0, this.guest.stance, 1.7);
  }
  /** The flood drives the guest away. */ alone(): void { this.gone = true; if (this.on && this.me) this.other.mesh.visible = false; }
}
