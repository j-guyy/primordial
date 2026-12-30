import * as THREE from 'three/webgpu';
import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { Walker, type Input } from '../creature/walker.ts';
import { damp, wrapAngle } from '../core/noise.ts';
import type { Neighbours } from '../world/ohio.ts';
import type { Sea } from './chapter.ts';

/** What an Isotelus notices of the nautiloid above it. */
export interface Shadow { x: number; z: number; height: number; length: number; speed: number }
/** One Isotelus that nobody plays. A grown one ploughs along and fears nothing. A young one looks up, hurries away, and rolls up as a last resort. */
export interface Grazer { body: Walker; young: boolean; length: number; goal: number; timer: number; alarm: number; ball: number; held: boolean; ploughing: boolean; mark: { x: number; z: number; t: number }; turned: number }

export class Grazers {
  readonly root = new THREE.Group(); readonly list: Grazer[] = []; private order: Input = { x: 0, z: 0, run: false, swim: false, dig: false }; private sea: Sea<Neighbours>; private edge: number;
  constructor(sea: Sea<Neighbours>, edge: number) {
    this.sea = sea; this.edge = edge;
    for (const young of [false, true]) { const body = new Walker(isotelus, { height: (x, z) => sea.terrain.height(x, z), dig: (...a) => sea.terrain.dig(...a) }, sea.silt.puff, sea.texture); this.root.add(body.group); this.list.push({ body, young, length: 37, goal: 0, timer: 0, alarm: 0, ball: 0, held: false, ploughing: false, mark: { x: 0, z: 0, t: 0 }, turned: 0 }); }
  }
  get young(): Grazer { return this.list[1]; }
  get grown(): Grazer { return this.list[0]; }

  /** Puts one down on free ground about `r` away in the direction `way`. */
  settle(g: Grazer, x: number, z: number, way: number, r: number, length = g.length): void {
    g.length = length; g.body.size = length / ISOTELUS_LENGTH; Object.assign(g, { alarm: 0, ball: 0, held: false, ploughing: false, timer: 3, turned: 0 }); g.body.rolled = 0;
    for (let i = 0; i < 20; i++) { const a = way + i * 0.31, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, d = Math.max(1, Math.hypot(X, Z) / this.edge); g.goal = Math.random() * 6.28; g.body.place(X / d, Z / d, g.goal); if (this.sea.clear(g.body)) break; }
    g.mark = { x: g.body.position.x, z: g.body.position.z, t: 0 };
  }

  /** `flee` is whether the young one has anything to fear. Returns true at the moments when the grown one turns up a worm. */
  update(dt: number, me: Shadow, eye: THREE.Vector3, flee: boolean): boolean {
    let turned = false; const far = 95 + me.length * 6;
    for (const g of this.list) {
      const b = g.body, p = b.position, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), o = this.order; b.group.visible = !g.young || g.length > 4.5; if (!b.group.visible) continue;
      if (d > far && !g.held) { this.settle(g, me.x, me.z, Math.random() * 6.28, far * 0.8); continue; }
      Object.assign(o, { x: 0, z: 0, run: false, dig: false }); g.timer -= dt;
      if (g.timer <= 0) { // A new direction, more often than not towards where the player can see it.
        g.timer = 5 + Math.random() * 6; g.goal = d > far * 0.5 ? Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 1.2 : b.yaw + (Math.random() - 0.5) * 1.6; g.ploughing = !g.young && Math.random() < 0.75;
      }
      if (g.young) {
        const over = flee && !g.held && d < me.length * 0.35 + g.length && me.height < me.length * 1.1, hit = over && me.height < me.length * 0.15; g.alarm = over ? g.alarm + dt : Math.max(0, g.alarm - dt * 0.5); g.ball -= dt;
        // It takes a while to look up. Then it hurries off, and rolls up if that does not shake off the shadow.
        if (g.ball <= 0 && (g.alarm > 3.6 || (hit && g.alarm > 0.5))) { g.ball = 6; g.alarm = 0; } if (g.alarm > 1.8 && g.ball <= 0) { g.goal = Math.atan2(dx, dz); o.run = true; g.timer = 2; }
        b.rolled = damp(b.rolled, g.ball > 0 && !g.held ? 1 : 0, g.ball > 0 ? 7 : 3, dt); if (g.held) b.rolled = 0;
      }
      const still = g.held || b.rolled > 0.1, slow = o.run ? 1 : g.ploughing ? 0.8 : 0.45; if (!still) { const a = b.yaw + Math.max(-1.1, Math.min(1.1, wrapAngle(g.goal - b.yaw))); o.x = Math.sin(a) * slow; o.z = Math.cos(a) * slow; o.dig = g.ploughing; }
      b.tremble = g.held ? 1 : 0; b.update(dt, o, this.sea.near, p.distanceTo(eye) < 520, { sponges: this.sea.solids, others: [] });
      // Stopped by something solid: turn away from it.
      if (!still && (g.mark.t += dt) > 1.6) { if (Math.hypot(p.x - g.mark.x, p.z - g.mark.z) < g.length * 0.08) g.goal = b.yaw + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random()); g.mark = { x: p.x, z: p.z, t: 0 }; }
      if (g.ploughing && b.digging > 0.5 && (g.turned += dt) > 6) { g.turned = 0; turned = true; }
    }
    return turned;
  }
}
