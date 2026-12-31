import * as THREE from 'three/webgpu';
import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { Walker, type Input } from '../creature/walker.ts';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { damp, wrapAngle } from '../core/noise.ts';
import type { Neighbours } from '../world/ohio.ts';
import type { Sea } from './chapter.ts';
import { Need, type Diet } from './needs.ts';

/** A grown Isotelus ploughs the mud where it is rich, and moves on when it is worked over; the young pick about in it, and young sea scorpions rake it. The numbers are our guess. */
const PLOUGH: Diet = { lasts: 80, fills: 16, range: 90, wakes: 170, rests: 14 }, PICK: Diet = { lasts: 70, fills: 14, range: 45, wakes: 170, rests: 12 };

/** What an Isotelus notices of the nautiloid above it. */
export interface Shadow { x: number; z: number; height: number; length: number; speed: number; /** It comes along the bottom instead, so that it is seen from afar. */ floor?: boolean }
/** Grown ones and young ones, young ones that have just moulted, and young sea scorpions. */
export type Kind = 'grown' | 'young' | 'soft' | 'kin';
/** One Isotelus that nobody plays. A grown one ploughs along and fears nothing. A young one looks up, hurries away, and rolls up as a last resort. */
export interface Grazer { need: Need; /** Something other than the player is after it: where it is, and how long the fright lasts. */ chased: { x: number; z: number; left: number; for: number }; body: Walker; kind: Kind; /** Seconds until one that was eaten is replaced. */ away: number; young: boolean; length: number; goal: number; timer: number; alarm: number; ball: number; held: boolean; ploughing: boolean; mark: { x: number; z: number; t: number }; turned: number; /** How fast it means to walk just now, as a share of its best. */ go: number; /** How hard whoever caught it pulls it in. */ tug: number; /** The way it walks just now, which swings round to where it wants to go. */ way: number }

export class Grazers {
  readonly root = new THREE.Group(); readonly list: Grazer[] = []; private order: Input = { x: 0, z: 0, run: false, swim: false, dig: false }; private sea: Sea<Neighbours>; private edge: number;
  constructor(sea: Sea<Neighbours>, edge: number, kinds: Kind[] = ['grown', 'young']) {
    this.sea = sea; this.edge = edge;
    for (const kind of kinds) { const young = kind !== 'grown', ground = { height: (x: number, z: number) => sea.terrain.height(x, z), dig: (...a: Parameters<typeof sea.terrain.dig>) => sea.terrain.dig(...a) }, body = kind === 'kin' ? new SeaScorpion(ground, sea.silt.puff, sea.texture) : new Walker(isotelus, ground, sea.silt.puff, sea.texture); body.alone = true; if (kind === 'soft') { body.soft.value = 0.85; body.pace = 0.55; } this.root.add(body.group); this.list.push({ need: new Need(), chased: { x: 0, z: 0, left: 0, for: 0 }, body, kind, away: 0, young, length: 37, goal: 0, timer: 0, alarm: 0, ball: 0, held: false, ploughing: false, mark: { x: 0, z: 0, t: 0 }, turned: 0, go: 0, tug: 0, way: 0 }); }
  }
  get young(): Grazer { return this.list[1]; }
  get grown(): Grazer { return this.list[0]; }

  /** Puts one down on free ground about `r` away in the direction `way`. */
  settle(g: Grazer, x: number, z: number, way: number, r: number, length = g.length): void {
    g.length = length; g.body.size = length / (g.kind === 'kin' ? megalograptus.half * 2 : ISOTELUS_LENGTH); Object.assign(g, { alarm: 0, ball: 0, held: false, ploughing: false, timer: 3, turned: 0, go: 0, tug: 0, way: 0 }); g.need.reset(); g.chased.left = g.chased.for = 0; g.body.tremble = 0; g.body.rolled = 0;
    for (let i = 0; i < 20; i++) { const a = way + i * 0.31, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, d = Math.max(1, Math.hypot(X, Z) / this.edge); g.goal = Math.random() * 6.28; g.way = g.goal; g.body.place(X / d, Z / d, g.goal); if (this.sea.clear(g.body)) break; }
    g.mark = { x: g.body.position.x, z: g.body.position.z, t: 0 };
  }

  /** A hunter is closing in on it. */
  chase(g: Grazer, from: { x: number; z: number }): void { g.chased.x = from.x; g.chased.z = from.z; g.chased.left = 1; }

  /** `flee` is whether the young one has anything to fear. Returns true at the moments when the grown one turns up a worm. */
  update(dt: number, me: Shadow, eye: THREE.Vector3, flee: boolean): boolean {
    let turned = false; const far = 95 + me.length * 6;
    for (const g of this.list) {
      const b = g.body, p = b.position, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), o = this.order; g.away -= dt; b.group.visible = (!g.young || g.length > 2) && g.away <= 0; if (!b.group.visible) continue;
      if (d > far && !g.held) { this.settle(g, me.x, me.z, Math.random() * 6.28, far * 0.8); continue; }
      Object.assign(o, { x: 0, z: 0, run: false, dig: false }); g.timer -= dt;
      const N = g.need, feeds = N.doing === 'feed'; if (!g.held) { N.update(dt, p, g.young ? PICK : PLOUGH, { pasture: this.sea.community.small.pasture }); if (N.doing === 'seek' && N.goal) { g.goal = Math.atan2(N.goal.x - p.x, N.goal.z - p.z); g.timer = Math.max(g.timer, 0.5); } } g.ploughing = feeds && (!g.young || g.kind === 'kin'); b.feeding = damp(b.feeding, feeds ? 0.5 : 0, 3, dt);
      if (g.timer <= 0) { // A new direction, more often than not towards where the player can see it.
        g.timer = 5 + Math.random() * 6; g.goal = d > far * 0.5 ? Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 1.2 : b.yaw + (Math.random() - 0.5) * 1.6;
      }
      if (g.young) {
        if (me.floor) this.beware(dt, g, me, d, flee, o, dx, dz);
        else this.lookUp(dt, g, me, d, flee, o, dx, dz);
        // Chased by somebody else it runs, and rolls up if that does not help.
        const C = g.chased; C.left -= dt; C.for = C.left > 0 ? C.for + dt : 0; if (C.left > 0 && g.ball <= 0 && !g.held) { N.startle(); g.goal = Math.atan2(p.x - C.x, p.z - C.z); g.timer = 1; o.run = true; if (g.kind === 'young' && C.for > 1.6) { g.ball = 5; C.for = 0; } }
        if (g.kind !== 'kin') b.rolled = damp(b.rolled, g.ball > 0 && !g.held ? 1 : 0, g.ball > 0 ? 7 : 3, dt); if (g.held) b.rolled = damp(b.rolled, 0, 12, dt);
      }
      const still = g.held || b.rolled > 0.1, slow = o.run ? 1 : N.doing === 'rest' ? 0 : g.ploughing ? 0.8 : feeds ? 0.2 : 0.45; g.go = still ? 0 : damp(g.go, slow, o.run ? 9 : 2.5, dt); if (!g.held) g.tug = 0; if (!still) { g.way = o.run ? g.goal : g.way + wrapAngle(this.round(g) - g.way) * (1 - Math.exp(-1.8 * dt)); const a = b.yaw + Math.max(-1.1, Math.min(1.1, wrapAngle(g.way - b.yaw))); o.x = Math.sin(a) * g.go; o.z = Math.cos(a) * g.go; o.dig = g.ploughing; }
      b.tremble = damp(b.tremble, g.held ? 1 : 0, 9, dt); b.update(dt, o, this.sea.near, p.distanceTo(eye) < 520, { sponges: this.sea.solids, others: [] }); if (b instanceof SeaScorpion) b.pose2(dt);
      // Stopped by something solid: turn away from it.
      if (!still && slow > 0.3 && (g.mark.t += dt) > 1.6) { if (Math.hypot(p.x - g.mark.x, p.z - g.mark.z) < g.length * 0.08) g.goal = b.yaw + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random()); g.mark = { x: p.x, z: p.z, t: 0 }; }
      if (g.ploughing && b.digging > 0.5 && (g.turned += dt) > 6) { g.turned = 0; turned = true; }
    }
    return turned;
  }
  /** The way for one that walks at its ease: it begins to go round a rock before it runs into it, on the side that it already faces. */
  private round(g: Grazer): number {
    const { x, z } = g.body.position, L = g.length, s = Math.sin(g.goal), c = Math.cos(g.goal); let way = g.goal, least = 1e9;
    for (const o of this.sea.rocks ?? []) { const w = o.wide + L * 0.34, dx = o.x - x, dz = o.z - z; if (Math.abs(dx) > w + L || Math.abs(dz) > w + L) continue; const d = Math.hypot(dx, dz), on = dx * s + dz * c; if (on <= 0 || Math.abs(dx * c - dz * s) >= w || d > w + L || d >= least) continue; least = d; const at = Math.atan2(dx, dz), side = Math.sign(wrapAngle(g.body.yaw - at)) || 1; way = at + side * (d > w ? Math.asin(w / d) : Math.PI / 2 + 0.3); } return way;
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
