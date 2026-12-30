import * as THREE from 'three/webgpu';
import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { Walker, type Input } from '../creature/walker.ts';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { damp, wrapAngle } from '../core/noise.ts';
import type { Neighbours } from '../world/ohio.ts';
import type { Sea } from './chapter.ts';

/** What an Isotelus notices of the nautiloid above it. */
export interface Shadow { x: number; z: number; height: number; length: number; speed: number; /** It comes along the bottom instead, so that it is seen from afar. */ floor?: boolean }
/** Grown ones and young ones, young ones that have just moulted, and young sea scorpions. */
export type Kind = 'grown' | 'young' | 'soft' | 'kin';
/** One Isotelus that nobody plays. A grown one ploughs along and fears nothing. A young one looks up, hurries away, and rolls up as a last resort. */
export interface Grazer { body: Walker; kind: Kind; /** Seconds until one that was eaten is replaced. */ away: number; young: boolean; length: number; goal: number; timer: number; alarm: number; ball: number; held: boolean; ploughing: boolean; mark: { x: number; z: number; t: number }; turned: number }

export class Grazers {
  readonly root = new THREE.Group(); readonly list: Grazer[] = []; private order: Input = { x: 0, z: 0, run: false, swim: false, dig: false }; private sea: Sea<Neighbours>; private edge: number;
  constructor(sea: Sea<Neighbours>, edge: number, kinds: Kind[] = ['grown', 'young']) {
    this.sea = sea; this.edge = edge;
    for (const kind of kinds) { const young = kind !== 'grown', ground = { height: (x: number, z: number) => sea.terrain.height(x, z), dig: (...a: Parameters<typeof sea.terrain.dig>) => sea.terrain.dig(...a) }, body = kind === 'kin' ? new SeaScorpion(ground, sea.silt.puff, sea.texture) : new Walker(isotelus, ground, sea.silt.puff, sea.texture); if (kind === 'soft') { body.soft.value = 0.85; body.pace = 0.55; } this.root.add(body.group); this.list.push({ body, kind, away: 0, young, length: 37, goal: 0, timer: 0, alarm: 0, ball: 0, held: false, ploughing: false, mark: { x: 0, z: 0, t: 0 }, turned: 0 }); }
  }
  get young(): Grazer { return this.list[1]; }
  get grown(): Grazer { return this.list[0]; }

  /** Puts one down on free ground about `r` away in the direction `way`. */
  settle(g: Grazer, x: number, z: number, way: number, r: number, length = g.length): void {
    g.length = length; g.body.size = length / (g.kind === 'kin' ? megalograptus.half * 2 : ISOTELUS_LENGTH); Object.assign(g, { alarm: 0, ball: 0, held: false, ploughing: false, timer: 3, turned: 0 }); g.body.rolled = 0;
    for (let i = 0; i < 20; i++) { const a = way + i * 0.31, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, d = Math.max(1, Math.hypot(X, Z) / this.edge); g.goal = Math.random() * 6.28; g.body.place(X / d, Z / d, g.goal); if (this.sea.clear(g.body)) break; }
    g.mark = { x: g.body.position.x, z: g.body.position.z, t: 0 };
  }

  /** `flee` is whether the young one has anything to fear. Returns true at the moments when the grown one turns up a worm. */
  update(dt: number, me: Shadow, eye: THREE.Vector3, flee: boolean): boolean {
    let turned = false; const far = 95 + me.length * 6;
    for (const g of this.list) {
      const b = g.body, p = b.position, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), o = this.order; g.away -= dt; b.group.visible = (!g.young || g.length > 2) && g.away <= 0; if (!b.group.visible) continue;
      if (d > far && !g.held) { this.settle(g, me.x, me.z, Math.random() * 6.28, far * 0.8); continue; }
      Object.assign(o, { x: 0, z: 0, run: false, dig: false }); g.timer -= dt;
      if (g.timer <= 0) { // A new direction, more often than not towards where the player can see it.
        g.timer = 5 + Math.random() * 6; g.goal = d > far * 0.5 ? Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 1.2 : b.yaw + (Math.random() - 0.5) * 1.6; g.ploughing = !g.young && Math.random() < 0.75;
      }
      if (g.young) {
        if (me.floor) this.beware(dt, g, me, d, flee, o, dx, dz);
        else this.lookUp(dt, g, me, d, flee, o, dx, dz);
        if (g.kind !== 'kin') b.rolled = damp(b.rolled, g.ball > 0 && !g.held ? 1 : 0, g.ball > 0 ? 7 : 3, dt); if (g.held) b.rolled = 0;
      }
      const still = g.held || b.rolled > 0.1, slow = o.run ? 1 : g.ploughing ? 0.8 : 0.45; if (!still) { const a = b.yaw + Math.max(-1.1, Math.min(1.1, wrapAngle(g.goal - b.yaw))); o.x = Math.sin(a) * slow; o.z = Math.cos(a) * slow; o.dig = g.ploughing; }
      b.tremble = g.held ? 1 : 0; b.update(dt, o, this.sea.near, p.distanceTo(eye) < 520, { sponges: this.sea.solids, others: [] }); if (b instanceof SeaScorpion) b.pose2(dt);
      // Stopped by something solid: turn away from it.
      if (!still && (g.mark.t += dt) > 1.6) { if (Math.hypot(p.x - g.mark.x, p.z - g.mark.z) < g.length * 0.08) g.goal = b.yaw + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random()); g.mark = { x: p.x, z: p.z, t: 0 }; }
      if (g.ploughing && b.digging > 0.5 && (g.turned += dt) > 6) { g.turned = 0; turned = true; }
    }
    return turned;
  }
  /** Meeting a hunter on the bottom. It sees one that hurries from farther off, runs, and rolls up when it is nearly caught. One that has just moulted cannot. */
  private beware(dt: number, g: Grazer, me: Shadow, d: number, flee: boolean, o: Input, dx: number, dz: number): void {
    const L = me.length, over = flee && !g.held && me.height < L && d < L * (me.speed > 7.4 * Math.pow(L / 13, 0.35) ? 1.55 : 1.12) + g.length * 0.4; g.alarm = over ? g.alarm + dt : Math.max(0, g.alarm - dt * 0.4); g.ball -= dt;
    if (g.kind === 'young' && g.ball <= 0 && g.alarm > 1.7 && d < L * 1.05 + g.length * 0.4) { g.ball = 5; g.alarm = 0; } if (g.alarm > 0.45 && g.ball <= 0) { g.goal = Math.atan2(dx, dz); o.run = true; g.timer = 1.6; }
  }
  /** Under something that hangs in the water. It takes a while to look up. Then it hurries off, and rolls up if that does not shake off the shadow. */
  private lookUp(dt: number, g: Grazer, me: Shadow, d: number, flee: boolean, o: Input, dx: number, dz: number): void {
    const over = flee && !g.held && d < me.length * 0.35 + g.length && me.height < me.length * 1.1, hit = over && me.height < me.length * 0.15; g.alarm = over ? g.alarm + dt : Math.max(0, g.alarm - dt * 0.5); g.ball -= dt;
    if (g.ball <= 0 && (g.alarm > 3.6 || (hit && g.alarm > 0.5))) { g.ball = 6; g.alarm = 0; } if (g.alarm > 1.8 && g.ball <= 0) { g.goal = Math.atan2(dx, dz); o.run = true; g.timer = 2; }
  }
}
