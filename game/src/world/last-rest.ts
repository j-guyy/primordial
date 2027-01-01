import * as THREE from 'three/webgpu';
import { clamp, damp, rng, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { Limbed, LimbedHide } from '../creature/greenland-limbed.ts';
import { APART, Pieces } from '../creature/pieces.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';
import { SHARK_COAT } from '../periods/texas-models.ts';
import { Storm } from './storm.ts';

/** The last flood. It is a storm to the ending, and here it lifts the river over the plain; `sink` is how far a pool has dried up before. */
export class LastFlood extends Storm {
  rise = 0; sink = 0; private gone = false;
  constructor() { super(); this.wait = 1e9; }
  override start(): void { super.start(); this.gone = true; }
  override end(): void { super.end(); this.wait = 1e9; this.rise = this.sink = 0; this.gone = false; }
  /** Nothing starts it but the ending. The water comes up fast and stays up until the ending is over. */
  flow(dt: number): void { this.update(dt, this.phase !== 'calm'); if (this.gone) { this.rise = Math.min(130, this.rise + dt * 11); this.sink = damp(this.sink, 0, 0.7, dt); } }
}
/** What this needs to know of the animal and its world. */
export interface Dead { x: number; z: number; yaw: number; length: number }
interface World { level: number; storm: LastFlood; still: boolean; height(x: number, z: number): number }

type Resting = 'ichthyostega' | 'acanthostega' | 'eusthenodon' | 'orthacanthus'; const fishy = (id: Resting) => id === 'eusthenodon' || id === 'orthacanthus';
/**
 * How an animal of the river plain comes to lie in the rock. Ichthyostega dries on the mud and falls to pieces, which the flood carries apart. A school of young
 * Acanthostega is shut in a pool that dries up. Eusthenodon comes apart in the river, and the flood takes all but its skull. All of it is our guess, after how they were found.
 * A life calls `lie` from its own, `update` with each frame, and draws nothing of itself while `on`.
 */
export class LastRest {
  on = false; private id: Resting; private art: (Limbed | Fish)[] = []; private herd: Herd | null = null; private pieces: Pieces | null = null; private at: Dead = { x: 0, z: 0, yaw: 0, length: 1 }; private bed: (Dead & { from: Dead })[] = []; private part = 0; private went: { x: number; z: number; turn: number }[] = []; private deep = 0; private time = 0; private root: THREE.Object3D; private low: boolean;
  constructor(id: Resting, root: THREE.Object3D, low: boolean) { this.id = id; this.root = root; this.low = low; }
  private make(): void {
    if (this.art.length) return; const { id, low } = this, d = low ? 0.5 : 0.9;
    if (id === 'eusthenodon' || id === 'orthacanthus') { const h = new FishHide(id, d); this.art = [new Fish(h, id)]; this.pieces = new Pieces(h, id === 'orthacanthus' ? SHARK_COAT : FISH[id], APART.eusthenodon); } else if (id === 'ichthyostega') { const h = new LimbedHide(id, 'grown', d); this.art = [new Limbed(h, id)]; this.pieces = new Pieces(h, COAT[id], APART[id]); }
    else { const h = new LimbedHide(id, 'half', d * 0.8); this.art = Array.from({ length: 9 }, () => new Limbed(h, id)); this.herd = new Herd(h, 9, COAT[id]); this.herd.room = 0; }
    this.root.add((this.pieces?.herd ?? this.herd!).mesh);
  }
  /** `part` is the share of the time that has passed; below 0 the animal is alive again. `mates` is where the others of its school are. */
  lie(part: number, me: Dead, w: World, mates: Dead[] = []): void {
    if (part < 0) { this.on = false; w.still = false; w.storm.end(); if (this.art.length) (this.pieces?.herd ?? this.herd!).mesh.visible = false; return; }
    if (!this.on) {
      this.make(); this.on = w.still = true; (this.pieces?.herd ?? this.herd!).mesh.visible = true; this.at = { x: me.x, z: me.z, yaw: me.yaw, length: me.length }; this.part = 0; this.went = (this.pieces ? fishy(this.id) ? APART.eusthenodon : APART[this.id as 'ichthyostega'] : []).map(() => ({ x: 0, z: 0, turn: 0 })); this.deep = Math.max(0, w.level - w.height(me.x, me.z)); const r = rng(31), L = me.length;
      // The school ends up packed together, side by side and across each other.
      this.bed = this.art.map((_, i) => { const a = i * 2.399, d = i ? L * (0.34 + 0.13 * i ** 0.8) : 0, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, from = mates[i - 1] ?? { x: me.x + Math.sin(a) * L * 2.6, z: me.z + Math.cos(a) * L * 2.6, yaw: a + 2, length: 0 }; return { x, z, yaw: me.yaw + (r() - 0.5) * 1.5 + (i % 3 === 2 ? Math.PI : 0), length: i ? from.length || L * (0.82 + r() * 0.24) : L, from: i ? from : { ...this.at } }; });
      this.art.forEach((a, i) => { const f = this.bed[i].from; Object.assign(a, { x: f.x, z: f.z, y: w.height(f.x, f.z) + L * 0.1, yaw: f.yaw }); });
    }
    const step = clamp(part - this.part, 0, 0.02); this.part = part; this.draw(w, step);
  }
  /** Once the river is over it, the flood takes what it can carry. Call it every frame. */
  update(dt: number, w: World): void {
    if (!this.on || w.storm.phase === 'calm' && !w.storm.rise) return; const k0 = fishy(this.id) ? [0.02, 1.5] : [0.4, 0.9, 0.16, 1.1, 1.05, 0.75, 0.9, 1.2], { x, z } = w.storm, wetted = smooth(0, 1, (w.level + w.storm.rise - w.storm.sink - w.height(this.at.x, this.at.z)) / (this.at.length * 0.16)), speed = (0.25 + 0.75 * w.storm.push) * wetted * this.at.length * 0.13; this.time += dt;
    this.went.forEach((o, i) => { const k = k0[i] ?? 1, side = fishy(this.id) ? 0 : ((i * 5) % 7) / 7 - 0.45; o.x += (x + z * side) * k * speed * dt; o.z += (z - x * side) * k * speed * dt; o.turn += dt * k * (i % 2 ? 0.16 : -0.11) * (0.3 + w.storm.push) * wetted; }); this.draw(w, 0);
  }
  private draw(w: World, step: number): void {
    const p = this.part, L = this.at.length, dt = step ? 1 / 30 : 0, wet = 1 + 0.9 * smooth(0.05, 0.6, p);
    if (this.id === 'acanthostega') {
      w.storm.sink = Math.max(w.storm.sink, smooth(0.08, 0.62, p) * Math.max(0, this.deep - L * 0.02)); const life = 1 - smooth(0.4, 0.66, p), dry = smooth(0.55, 0.66, p);
      this.art.forEach((a, i) => { const b = this.bed[i], u = smooth(0, 0.42, p + (i % 3) * 0.03), x = b.from.x + (b.x - b.from.x) * u, z = b.from.z + (b.z - b.from.z) * u, g = w.height(x, z), d = Math.max(0, w.level - w.storm.sink - g), turn = b.yaw - b.from.yaw, s = a.stance; s.length = b.length; const y = g + b.length * (0.055 - 0.027 * (1 - life) + (0.018 - 0.012 * (1 - life)) * (i % 4)) + Math.max(0, d - b.length * 0.2) * 0.4 * life; Object.assign(a, { x, z, y, yaw: b.from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * u }); (a as Limbed).update(dt || 1e-4, { speed: 0.55 * life * (0.6 + 0.4 * Math.sin(p * 90 + i * 2)), land: 0, jaw: life * smooth(0.3, 0.5, p) * (0.5 + 0.5 * Math.sin(p * 70 + i)) }, w.height); s.place.set(x, y, z); s.aim.setFromEuler(new THREE.Euler(0, a.yaw, (i % 2 ? 1 : -1) * 0.35 * (1 - life), 'YXZ')); this.herd!.show(i, s, dry * (1 + 0.4 * smooth(0.66, 0.86, p))); }); return;
    }
    const a = this.art[0], s = a.stance, P = this.pieces!, { x, z, yaw } = this.at, g = w.height(x, z), loose = 0.34 * smooth(0.55, 0.95, p); s.length = L; P.pale.value = 0.6 * smooth(0.4, 0.95, p);
    if (a instanceof Fish) { // on its side at the bottom, or on the mud if it died there
      Object.assign(a, { x, z, y: g, yaw }); a.update(dt || 1e-4, { speed: 0, jaw: 0.5 }); const over = 1.35 * smooth(0, 0.14, p), slope = Math.atan2(w.height(x + Math.sin(yaw) * L * 0.3, z + Math.cos(yaw) * L * 0.3) - w.height(x - Math.sin(yaw) * L * 0.3, z - Math.cos(yaw) * L * 0.3), L * 0.6); s.place.set(x, g + L * (0.055 - 0.03 * smooth(0.02, 0.14, p) + 0.2 * (1 - smooth(0, 0.12, p)) * clamp(this.deep / (L * 0.3))), z); s.aim.setFromEuler(new THREE.Euler(-slope, yaw, over, 'YXZ'));
      const under = this.deep > L * 0.05; P.show(0, s, { x: this.went[0].x + Math.sin(yaw) * L * 0.05 * loose, y: -L * 0.012 * loose, z: this.went[0].z + Math.cos(yaw) * L * 0.05 * loose, yaw: 0.35 * loose + this.went[0].turn }, under ? 0 : wet); const lift = Math.min(1, Math.hypot(this.went[1].x, this.went[1].z) / L); P.show(1, s, { x: this.went[1].x - Math.sin(yaw) * L * 0.03 * loose, y: lift * L * 0.05, z: this.went[1].z - Math.cos(yaw) * L * 0.03 * loose, yaw: this.went[1].turn, roll: lift * 0.3 }, under ? 0 : wet); return;
    }
    Object.assign(a, { x, z, yaw }); for (let i = this.part <= step ? 30 : 1; i > 0; i--) a.update(1 / 30, { speed: 0, land: 1, prop: 0, jaw: 0.35 * smooth(0.2, 0.5, p) }, w.height); s.place.y -= L * (0.012 * smooth(0, 0.1, p) + 0.014 * loose); const v = new THREE.Vector3();
    // First it only comes loose where it lies; each piece settles onto the mud by itself.
    const out = [[0.02, 0.1, 0.22], [0.075, 0.1, -0.5], [0, 0, 0.05], [0.03, -0.07, -0.16], [0.05, 0.02, 0.35], [-0.045, 0.03, -0.3], [0.035, -0.03, 0.3], [-0.05, -0.02, -0.45]]; P.herd.mesh.visible = true;
    for (let i = 0; i < P.count; i++) { P.middle(i, s, v); const [ox, oz, t] = out[i], o = this.went[i], c = Math.cos(yaw), q = Math.sin(yaw), mx = (ox * c + oz * q) * L * loose + o.x, mz = (oz * c - ox * q) * L * loose + o.z, far = Math.min(1, Math.hypot(o.x, o.z) / (L * 0.3)); P.show(i, s, { x: mx, y: w.height(v.x + mx, v.z + mz) - w.height(v.x, v.z) - (i === 1 ? 0.006 * L * loose : 0) + 0.02 * L * far * (1 + Math.sin(this.time * 1.7 + i * 2)) * 0.5, z: mz, yaw: t * loose + o.turn, roll: (i % 2 ? 0.2 : -0.12) * loose }, wet); }
  }
}
