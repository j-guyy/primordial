import * as THREE from 'three/webgpu';
import { Walker, type Anatomy, type Input } from '../creature/walker.ts';
import { Hunter, type Prey } from './hunter.ts';
import type { Sea } from './chapter.ts';
import { damp } from '../core/noise.ts';
import { HOME, SMALL } from '../world/bounds.ts';
import type { Loner } from '../world/community.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { Appetite, SCENT } from './hunting.ts';
import { Need, type Diet } from './needs.ts';

/** How a walking Olenoides lives: it digs in rich mud, as if for worms, and rests now and then. The numbers are our guess. */
const DIGS: Diet = { lasts: 70, fills: 9, range: 40, wakes: 150, rests: 14 };
/** Somebody that a Sidneyia can eat: a small trilobite, or a freshly moulted Olenoides. */
export interface Dish { x: number; z: number; length: number; loner?: Loner; walker?: Neighbour }

/** What Sidneyia hunts besides the player. Small trilobites like Elrathina were found in its gut; that it took soft Olenoides too is our guess. */
export class Table {
  readonly hunger = new Appetite<Dish>(); private sea: Sea; private walkers: Neighbour[];
  constructor(sea: Sea, walkers: Neighbour[] = []) { this.sea = sea; this.walkers = walkers; }
  private there = (t: Dish): boolean => (t.loner ? t.loner.gone <= 0 && !t.loner.held : !!t.walker && t.walker.gone <= 0 && !t.walker.held);
  private as = (t: Dish): Prey => { const s = t.loner ?? t.walker!.body.position; return { x: s.x, z: s.z, altitude: 0, length: t.length, speed: 1, digging: false, hidden: false, soft: false, wanted: true }; };
  private find(b: Walker): Dish | null {
    const p = b.position, l = this.sea.community.quarry(['elrathina'], p, SCENT) as Loner | null; let best: Dish | null = l && { x: l.x, z: l.z, length: l.length, loner: l }, d = l ? Math.hypot(l.x - p.x, l.z - p.z) : SCENT;
    for (const n of this.walkers) { if (!n.soft || n.gone > 0 || n.held) continue; const q = n.body.position, k = Math.hypot(q.x - p.x, q.z - p.z); if (k < d) { d = k; best = { x: q.x, z: q.z, length: n.body.anatomy.half * 2 * n.body.size, walker: n }; } } return best;
  }
  aim(dt: number, mind: Hunter, b: Walker, player: Prey): Prey { return this.hunger.aim(dt, mind, b.position, player, () => this.find(b), this.there, this.as); }
  /** To be called when its jaws close, and then every frame. Returns true at the moment it has caught somebody. */
  feed(dt: number, mind: Hunter, b: Walker, strike: boolean): boolean {
    const H = this.hunger; let got = false; if (strike && H.after && mind.mood === 'chase') { const t = H.bite(mind)!; if (t.loner) { t.loner.held = true; } else t.walker!.held = true; got = true; }
    const done = H.chew(dt), t = done ?? H.meal; if (!t) return got; const r = sidneyia.half * b.size * 1.04, at = { x: b.position.x + Math.sin(b.yaw) * r, y: this.sea.terrain.height(b.position.x, b.position.z) + 1.1 * b.size, z: b.position.z + Math.cos(b.yaw) * r }, web = this.sea.community.web;
    if (t.loner) { if (!t.loner.held) H.reset(); else if (done) web.take(t.loner); else web.hold(t.loner, at, H.left, b.yaw + 1.5); }
    if (t.walker) { const w = t.walker; if (!w.held) H.reset(); else if (done) { w.held = false; w.gone = 25; this.sea.community.pasture.drop(at.x, at.z, 4); } else { w.body.position.x = damp(w.body.position.x, at.x, 6, dt); w.body.position.z = damp(w.body.position.z, at.z, 6, dt); w.body.tremble = 1; } }
    return got;
  }
  /** Lets go of everything, as when it is put down somewhere else. */
  drop(): void { const t = this.hunger.reset(); if (t?.loner) t.loner.held = false; if (t?.walker) t.walker.held = false; }
}

export interface Neighbour { body: Walker; mind: Hunter; order: Input; soft: boolean; gone: number; need: Need; /** For one that hunts. */ table: Table | null; /** In somebody's jaws. */ held: boolean }

/** Walking animals that get on with their own lives around a swimming player. */
export class Crowd {
  readonly root = new THREE.Group(); readonly list: Neighbour[] = [];
  constructor(private sea: Sea) {}

  add(anatomy: Anatomy, length: number, soft = false): Neighbour {
    const body = new Walker(anatomy, this.sea.terrain, this.sea.silt.puff, this.sea.texture); body.size = length / (anatomy.half * 2); body.soft.value = soft ? 0.95 : 0; this.root.add(body.group);
    const n = { body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, soft, gone: 0, need: new Need(), table: anatomy === sidneyia ? new Table(this.sea, this.list) : null, held: false }; body.nimble = 0.6; body.alone = true; this.list.push(n); return n;
  }
  settle(n: Neighbour, x: number, z: number, near: number, far: number, edge = HOME): void {
    n.table?.drop(); n.need.reset(); n.held = false; n.body.tremble = 0;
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
  /** Runs from a Sidneyia that is out hunting close by. Changes the order and returns true if it does. */
  private flee(n: Neighbour, o: { x: number; z: number; back: boolean }): boolean {
    const p = n.body.position; for (const m of this.list) { if (!m.table || m.gone > 0 || m.mind.mood !== 'chase') continue; const q = m.body.position, x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z) || 1; if (d > 20) continue; o.x = x / d; o.z = z / d; o.back = false; n.order.back = false; return true; } return false;
  }
  update(dt: number, player: THREE.Vector3, eye: THREE.Vector3, far: number, edge = HOME): void {
    const none: Prey = { x: player.x, z: player.z, altitude: 9, length: 1, speed: 0, digging: false, hidden: true, soft: false, wanted: false };
    for (const n of this.list) {
      const b = n.body; if (n.gone > 0) { n.gone -= dt; b.group.visible = false; if (n.gone <= 0) this.settle(n, player.x, player.z, far * 0.4, far, edge); continue; }
      if (Math.hypot(b.position.x - player.x, b.position.z - player.z) > far * 1.4) this.settle(n, player.x, player.z, far * 0.6, far, edge);
      if (n.held) { b.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}, b.group.visible); continue; }
      const prey = n.table ? n.table.aim(dt, n.mind, b, none) : none;
      const o = n.mind.update(dt, { x: b.position.x, z: b.position.z, yaw: b.yaw, half: b.anatomy.half * b.size, radius: b.anatomy.width * b.size }, prey, [...this.sea.rocks, ...this.list.filter((m) => m !== n && m.gone <= 0).map((m) => ({ x: m.body.position.x, z: m.body.position.z, r: m.body.anatomy.half * m.body.size * 0.6 }))]);
      n.order.back = o.back; n.order.run = n.order.dig = false; let pace = n.soft ? 0.35 : 0.8;
      if (n.table) { n.table.feed(dt, n.mind, b, o.strike); b.feeding = damp(b.feeding, n.mind.mood === 'eat' ? 1 : 0, 5, dt); b.nimble = damp(b.nimble, o.run ? 1 : 0.6, 3, dt); if (o.run) { pace = 1; n.order.run = true; } } else if (this.flee(n, o)) { pace = n.soft ? 0.6 : 1; n.order.run = !n.soft; n.need.startle(); }
      else { // It digs where the mud is rich, and lies still when it is tired.
        const N = n.need; N.update(dt, b.position, DIGS, { pasture: this.sea.community.pasture }); if (N.doing === 'seek' && N.goal) n.mind.seek(N.goal.x, N.goal.z); if (N.doing === 'feed') { n.order.dig = !n.soft; pace *= 0.45; } if (N.doing === 'rest') pace = 0; b.feeding = damp(b.feeding, N.doing === 'feed' ? 0.6 : 0, 3, dt);
      }
      // Unless something is after it, it comes round as it walks, and does not spin where it stands.
      if (!n.table) b.nimble = damp(b.nimble, o.x || o.z ? (n.order.run ? 1 : 0.6) * Math.min(1, 0.4 + (1.2 * Math.hypot(b.velocity.x, b.velocity.z)) / (b.anatomy.half * 2 * b.size) + +n.order.run) : 0.3, 4, dt);
      n.order.x = o.x * pace; n.order.z = o.z * pace; b.group.visible = b.position.distanceTo(eye) < 40 + far * 0.6; b.update(dt, n.order, edge > SMALL ? this.sea.far : this.sea.near, b.group.visible, { sponges: this.sea.solids, others: this.lumps(n) });
    }
  }
}
