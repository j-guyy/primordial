import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { RIFT_COAT, RiftHide } from '../creature/rift-beasts.ts';
import { rift } from '../game/rift.ts';
import { RiftFolk, type FolkId, type Threat } from '../game/rift-folk.ts';
import { footing } from '../game/rift-logs.ts';
import type { Local } from './community.ts';

/** The neighbours that `game/rift-folk.ts` moves, drawn. They keep away on the nights that end a life. */
export class FolkCast {
  readonly root = new THREE.Group(); folk: RiftFolk | null = null; private cast = new Map<FolkId, { herd: Herd; art: Beast[] }>(); on = false;
  constructor(low: boolean) { for (const [id, n, far, fine] of [['claudiosaurus', 3, 2200, 0.9], ['barasaurus', 5, 1100, 0.8], ['acerosodontosaurus', 1, 2200, 0.9], ['oudenodon', 2, 4000, 1]] as [FolkId, number, number, number][]) { const hide = new RiftHide(id, low ? 0.45 : fine), herd = new Herd(hide, n, RIFT_COAT[id]); herd.far = far; herd.room = 0.06; this.root.add(herd.mesh); this.cast.set(id, { herd, art: Array.from({ length: n }, (_, i) => new Beast(hide, i / n)) }); } this.root.visible = false; }
  hide(): void { this.on = this.root.visible = false; } fresh(): void { this.folk = null; }
  *all(): Generator<Local> { if (this.on && this.folk) for (const f of this.folk.all) yield { id: f.id, x: f.x, y: f.y + (f.swims ? 0 : f.L * 0.25), z: f.z, length: f.L }; }
  update(dt: number, me: Threat, others: Threat[], level: number, eye: THREE.Vector3, ripple: (x: number, z: number, wide: number, life?: number) => void): void {
    this.on = this.root.visible = true; this.folk ??= new RiftFolk(me.x); this.folk.update(Math.min(dt, 0.1), me, others, level); const seat = new Map<FolkId, number>(), flat = (x: number, z: number) => rift(x, z) - 1e3;
    for (const f of this.folk.all) { const i = seat.get(f.id) ?? 0, { herd, art } = this.cast.get(f.id)!, A = art[i]; seat.set(f.id, i + 1); if (f.y < -5000 || Math.hypot(f.x - eye.x, f.z - eye.z) > herd.far) { herd.hide(i); continue; }
      const wet = f.swims && level - rift(f.x, f.z) > f.L * 0.13; A.stance.length = f.L; A.update(dt, { speed: f.speed / f.L, land: wet ? 0 : 1, turn: f.turn, nod: f.nod, jaw: f.jaw, crouch: f.mood === 'bask' && f.left > 0 ? 0.8 : f.mood === 'drink' && f.left > 0 ? 0.5 : 0, look: f.mood === 'listen' || (f.mood === 'bask' && f.left > 0) ? 0.8 * Math.sin(this.folk.clock * 0.7 + f.seed * 9) : 0, at: { x: f.x, y: f.y, z: f.z, yaw: f.yaw } }, wet ? flat : footing); A.prints.length = 0; if (wet) { A.stance.place.y = f.y; if (f.y > level - f.L * 0.1 && Math.random() < dt * 1.4) ripple(f.x, f.z, f.L * 0.5, 1.5); } herd.show(i, A.stance, 1.3); }
  }
}
