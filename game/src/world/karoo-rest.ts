import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { KAROO_COAT, KarooHide } from '../creature/karoo-beasts.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import type { Dead, LastFlood } from './last-rest.ts';

interface Pool { storm: LastFlood; still: boolean; height(x: number, z: number): number; tread(x: number, z: number, yaw: number, size: number, left: boolean): void }
/** The flattest dry ground round a place, with room for two. */
export function flattest(g: (x: number, z: number) => number, by: { x: number; z: number }, level: number): { x: number; z: number } { let best = { x: by.x, z: by.z }, least = 1e9; for (let i = 0; i < 260; i++) { const a = i * 2.4, d = 42 * Math.sqrt(i), x = by.x + Math.sin(a) * d, z = by.z + Math.cos(a) * d; let lo = 1e9, hi = -1e9; for (let k = 0; k < 17; k++) { const b = k * 1.3, e = k ? 60 + (k % 3) * 55 : 0, y = g(x + Math.sin(b) * e, z + Math.cos(b) * e); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (lo < level + 3) continue; const bad = hi - lo + d * 0.02; if (bad < least) { least = bad; best = { x, z }; } } return best; }
const COMES = 0.36, LIES = 0.66;
/**
 * How two hunters come to lie side by side in one layer of mud: the larger one lies down at the last pool, and the smaller one comes, drinks and lies down next to it. That they lay about 15 cm
 * apart is how they were found. All the rest is our guess.
 */
export class KarooRest {
  on = false; private me: Beast | null = null; private mine!: Herd; private other!: Beast; private guest!: Herd; private at: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private part = 0; private way = { x: 0, z: 0, yaw: 0 };
  constructor(private root: THREE.Object3D, private low: boolean) {}
  private make(): void { if (this.me) return; const d = this.low ? 0.6 : 1.1, h = new KarooHide('inostrancevia', d), o = new KarooHide('moschorhinus', d); this.me = new Beast(h); this.other = new Beast(o, 3); this.mine = new Herd(h, 1, KAROO_COAT.inostrancevia); this.guest = new Herd(o, 1, KAROO_COAT.moschorhinus); this.mine.room = this.guest.room = 0; this.root.add(this.mine.mesh, this.guest.mesh); }
  private spot(along: number, out: number): { x: number; z: number } { const { x, z, yaw, length: L } = this.at, s = Math.sin(yaw), c = Math.cos(yaw); return { x: x + (s * along + c * out) * L, z: z + (c * along - s * out) * L }; }
  /** `part` is the share of the time that has passed; below 0 the animal is alive again. */
  lie(part: number, me: Dead, w: Pool): void {
    if (part < 0) { this.on = w.still = false; w.storm.end(); if (this.me) this.mine.mesh.visible = this.guest.mesh.visible = false; return; }
    if (!this.on) { this.make(); this.on = w.still = true; this.mine.mesh.visible = true; this.at = { ...me }; this.part = 0; this.me!.stance.length = me.length; this.me!.put(me.x, w.height(me.x, me.z), me.z, me.yaw); const c = this.spot(-1.5, 2.6); this.way = { ...c, yaw: 0 }; this.other.stance.length = 138; this.other.put(c.x, w.height(c.x, c.z), c.z, 0); }
    const step = clamp(part - this.part, 0, 0.02); this.part = part; if (!step) return; const p = part, { x, z, yaw } = this.at, tired = smooth(0.06, 0.2, p);
    this.me!.update(1 / 30, { speed: 0, land: 1, crouch: smooth(0, 0.14, p), down: p > 0.2 ? 1 : 0, flat: true, look: -0.75 * smooth(0.2, 0.3, p), nod: -0.5 * tired * (1 - 0.7 * smooth(0.2, 0.3, p)), jaw: 0.12 * smooth(0.2, 0.3, p), at: { x, y: 0, z, yaw } }, w.height); this.mine.show(0, this.me!.stance, 1.6);
    const from = this.spot(-1.5, 2.6), to = this.spot(0.06, 0.37), t = smooth(0, 1, (p - COMES) / (LIES - 0.05 - COMES)), here = { x: lerp(from.x, to.x, t), z: lerp(from.z, to.z, t) }, want = t > 0.86 ? yaw + 0.25 : Math.atan2(to.x - from.x, to.z - from.z), face = !this.way.yaw ? want : damp(this.way.yaw, this.way.yaw + wrapAngle(want - this.way.yaw), 2, 1 / 30), went = Math.hypot(here.x - this.way.x, here.z - this.way.z); this.way = { ...here, yaw: face }; this.guest.mesh.visible = p > COMES; if (p < COMES) return;
    this.other.update(1 / 30, { speed: (went * 30) / 138, land: 1, flat: true, look: -0.75 * smooth(LIES + 0.05, LIES + 0.1, p), nod: (-0.45 - 0.2 * smooth(LIES - 0.06, LIES, p)) * (1 - 0.7 * smooth(LIES + 0.05, LIES + 0.1, p)), crouch: smooth(LIES - 0.04, LIES + 0.05, p), down: p > LIES + 0.05 ? 1 : 0, at: { ...here, y: 0, yaw: face } }, w.height); for (const f of this.other.prints) w.tread(f.x, f.z, f.yaw, 138 * 0.055, f.left); this.other.prints.length = 0; this.guest.show(0, this.other.stance, 1.6);
  }
}

/** The last of the line lies down on its belly in a dry year, with its legs to the sides, and dries out in the sun. Bodies like that were found elsewhere in the Karoo. */
export class LystroRest {
  on = false; private me: Beast | null = null; private mine!: Herd; private at: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private part = 0;
  constructor(private root: THREE.Object3D, private low: boolean, private kind: 'laterlystrosaurus' | 'daptocephalus' = 'laterlystrosaurus') {}
  lie(part: number, me: Dead, w: Pool): void {
    if (part < 0) { this.on = w.still = false; w.storm.end(); if (this.me) this.mine.mesh.visible = false; return; }
    if (!this.me) { const h = new KarooHide(this.kind, this.low ? 0.7 : 1.2); this.me = new Beast(h); this.mine = new Herd(h, 1, KAROO_COAT[this.kind]); this.mine.room = 0; this.root.add(this.mine.mesh); }
    if (!this.on) { this.on = w.still = true; this.mine.mesh.visible = true; this.at = { ...me, x: me.x - Math.sin(me.yaw) * 260, z: me.z - Math.cos(me.yaw) * 260 }; this.goal = { ...me }; this.part = 0; this.me.stance.length = me.length; this.me.put(this.at.x, w.height(this.at.x, this.at.z), this.at.z, me.yaw); }
    // It walks the last steps, ever slower, and then goes down.
    const heavy = this.kind === 'daptocephalus' ? 1 : 0, step = clamp(part - this.part, 0, 0.02); this.part = part; if (!step) return; const p = part, t = 1 - (1 - clamp(p / 0.42)) ** 1.6, x = lerp(this.at.x, this.goal.x, t), z = lerp(this.at.z, this.goal.z, t), went = Math.hypot(x - this.was.x, z - this.was.z); this.was = { x, z };
    this.me.update(1 / 30, { speed: went < 20 ? (went * 30) / this.at.length : 0, land: 1, crouch: (1.25 - 0.13 * heavy) * smooth(0.42, 0.56, p), sag: heavy * smooth(0.54, 0.72, p), hug: true, flat: true, look: -0.35 * smooth(0.56, 0.66, p), nod: -0.3 * smooth(0.02, 0.2, p) - 0.25 * smooth(0.42, 0.6, p) + heavy * 0.5 * smooth(0.5, 0.66, p), jaw: 0.12 * smooth(0.56, 0.66, p), at: { x, y: 0, z, yaw: this.at.yaw } }, w.height); for (const f of this.me.prints) w.tread(f.x, f.z, f.yaw, this.at.length * 0.055, f.left); this.me.prints.length = 0; this.mine.show(0, this.me.stance, 1.7);
  }
  private goal: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private was = { x: 0, z: 0 };
}
