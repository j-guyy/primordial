import * as THREE from 'three/webgpu';
import { Walker, type Anatomy, type Input } from '../creature/walker.ts';
import { Hunter, type Prey } from './hunter.ts';
import type { Sea } from './chapter.ts';
import { HOME, SMALL } from '../world/bounds.ts';

export interface Neighbour { body: Walker; mind: Hunter; order: Input; soft: boolean; gone: number }

/** Walking animals that get on with their own lives around a swimming player. */
export class Crowd {
  readonly root = new THREE.Group(); readonly list: Neighbour[] = [];
  constructor(private sea: Sea) {}

  add(anatomy: Anatomy, length: number, soft = false): Neighbour {
    const body = new Walker(anatomy, this.sea.terrain, this.sea.silt.puff, this.sea.texture); body.size = length / (anatomy.half * 2); body.soft.value = soft ? 0.95 : 0; this.root.add(body.group);
    const n = { body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, soft, gone: 0 }; body.nimble = 0.6; this.list.push(n); return n;
  }
  settle(n: Neighbour, x: number, z: number, near: number, far: number, edge = HOME): void {
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * 6.28, r = near + Math.random() * (far - near), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, d = Math.max(1, Math.hypot(X, Z) / edge);
      n.body.place(X / d, Z / d, Math.random() * 6.28); if (this.sea.clear(n.body)) break;
    }
    n.mind.edge = edge; n.mind.begin(n.body.position.x, n.body.position.z); n.body.group.visible = true; n.gone = 0;
  }
  /** The walkers as solid shapes for a swimmer to bump into. */
  lumps(except?: Neighbour): Float32Array[] {
    return this.list.filter((n) => n.gone <= 0 && n !== except).map((n) => n.body.lumps());
  }
  update(dt: number, player: THREE.Vector3, eye: THREE.Vector3, far: number, edge = HOME): void {
    const none: Prey = { x: player.x, z: player.z, altitude: 9, length: 1, speed: 0, digging: false, hidden: true, soft: false, wanted: false };
    for (const n of this.list) {
      const b = n.body; if (n.gone > 0) { n.gone -= dt; b.group.visible = false; if (n.gone <= 0) this.settle(n, player.x, player.z, far * 0.4, far, edge); continue; }
      if (Math.hypot(b.position.x - player.x, b.position.z - player.z) > far * 1.4) this.settle(n, player.x, player.z, far * 0.6, far, edge);
      const o = n.mind.update(dt, { x: b.position.x, z: b.position.z, yaw: b.yaw, half: b.anatomy.half * b.size, radius: b.anatomy.width * b.size }, none, [...this.sea.rocks, ...this.list.filter((m) => m !== n && m.gone <= 0).map((m) => ({ x: m.body.position.x, z: m.body.position.z, r: m.body.anatomy.half * m.body.size * 0.6 }))]);
      n.order.back = o.back; n.order.x = o.x * (n.soft ? 0.35 : 0.8); n.order.z = o.z * (n.soft ? 0.35 : 0.8); b.group.visible = b.position.distanceTo(eye) < 40 + far * 0.6; b.update(dt, n.order, edge > SMALL ? this.sea.far : this.sea.near, b.group.visible, { sponges: this.sea.solids, others: this.lumps(n) });
    }
  }
}
