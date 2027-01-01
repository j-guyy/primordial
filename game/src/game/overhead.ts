import * as THREE from 'three/webgpu';
import { Radiodont, anomalocarisFins } from '../creature/anomalocaris.ts';
import { Swimmer } from '../creature/swimmer.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import { clamp, damp } from '../core/noise.ts';
import { sheltered } from '../world/shoal.ts';
import { closeMiss, inGrasp, Raptor, sightRange, type Target } from './raptor.ts';
import type { Sea } from './chapter.ts';
import { ARMOURED, type Local } from '../world/community.ts';
import { HOME } from '../world/bounds.ts';

/** Soft animals big enough to be worth a stoop, by length in cm. That it took just these is our guess. */
const BITE = 3.4, REACH = 58;
/** An Anomalocaris run by the game: the shadow above the other two animals. It hunts them, and whatever soft animal is closer. */
export class Overhead {
  readonly body: Radiodont; readonly move: Swimmer; readonly mind = new Raptor(); private hold = 0; /** How often the player got away from it. */ escaped = 0; /** The other animal it is after, and what it is eating. */ after: Local | null = null; meal: Local | null = null; /** For one hunt it goes for the player and nobody else. */ bound = false; private eat = 0; private full = 6; private keen = true; private look = 0; private probe = new THREE.Vector3(); /** Told when it catches somebody else. */ onCatch: (id: string) => void = () => {};
  constructor(private sea: Sea, length = 30, edge = HOME) { this.mind.edge = edge; this.body = new Radiodont(sea.texture); this.move = new Swimmer({ ...anomalocarisFins, cruise: 21, dash: 34, turn: 1.15 }, sea.terrain, sea.solids); this.move.size = length / ANOMALOCARIS.length.value; this.move.heavy = true; }

  begin(x: number, z: number, away: number): void { const a = Math.random() * 6.28, d = Math.max(1, Math.hypot(x + Math.cos(a) * away, z + Math.sin(a) * away) / this.mind.edge); this.move.place((x + Math.cos(a) * away) / d, (z + Math.sin(a) * away) / d, Math.atan2(x, z), 26); this.mind.begin(); this.hold = 0; this.after = this.meal = null; }
  /** Whether it is after the player at this moment. */ get aimed(): boolean { const m = this.mind.mood; return !this.after && (m === 'notice' || m === 'stoop' || m === 'strike'); }
  /** For how long it passes over the others. */ private bent = 0; /** Turns its mind back to the player, for a life in which it is the only danger. A player in hiding does not hold it up. */ seek(): void { if (this.after || this.meal) return; this.keen = true; this.bent = 8; this.full = Math.min(this.full, 4); this.mind.again(0); }
  private where(a: Local): { x: number; y: number; z: number } { return a.fish ?? a.loner ?? a; }
  private there(a: Local): boolean { return a.fish ? a.fish.alive && !a.fish.held : !!a.loner && a.loner.gone <= 0 && !a.loner.held; }
  /** The closest soft animal ahead that is not in among the stems. */
  private quarry(b: { x: number; z: number; yaw: number }): Local | null { let best: Local | null = null, d = REACH; for (const a of this.sea.community.all()) { if (a.length < BITE || !this.there(a) || ARMOURED.has(a.id) || a.id === 'burgessomedusa') continue; const x = a.x - b.x, z = a.z - b.z, l = Math.hypot(x, z); if (l < d && (l < 12 || x * Math.sin(b.yaw) + z * Math.cos(b.yaw) > 0) && !this.sea.community.hidden(a)) { d = l; best = a; } } return best; }
  covered(p: THREE.Vector3): boolean { return sheltered(this.sea.rocks, p.x, p.y, p.z); }

  update(dt: number, target: Target, eye: THREE.Vector3): { near: number; noticed: boolean; caught: boolean; level: number; angle: number } {
    const m = this.move, p = m.position, length = m.size * ANOMALOCARIS.length.value, before = this.mind.mood, lost = this.escaped;
    const b = { x: p.x, y: p.y, z: p.z, yaw: m.yaw, length, floor: this.sea.terrain.height(p.x, p.z) }, C = this.sea.community; this.full -= dt; this.bent -= dt;
    // It goes for the player first, and for somebody else when the player is hidden, far off or has just got away; and when it has just eaten, for nobody.
    if (before === 'cruise' && (this.look -= dt) < 0) { this.look = 0.4; const seen = Math.hypot(p.x - target.x, p.z - target.z) < sightRange(target); this.after = this.full <= 0 && !this.bound && (!this.keen || !seen) && (this.bent <= 0 || target.hidden || target.sheltered) ? this.quarry(b) : null; }
    if (this.after && !this.there(this.after)) this.after = null;
    const other = this.after, gone = this.mind.escaped, at = other && this.where(other), prey: Target = other ? { x: at!.x, y: at!.y, z: at!.z, speed: 7, hidden: false, sheltered: C.hidden({ ...other, ...{ x: at!.x, y: at!.y, z: at!.z } }), wanted: true, quick: true } : { ...target, wanted: target.wanted && (this.full <= 0 || this.bound) }, w = this.mind.update(dt, b, prey);
    m.update(dt, w, this.mind.edge > HOME ? this.sea.far : this.sea.near);
    const caught = w.grab && !other && prey.wanted && !target.hidden && !target.sheltered && inGrasp(b, target.x, target.y, target.z);
    // One low pulse when the hunter commits to its aim. This is the player's window to dart.
    if (!other && target.wanted && before !== 'strike' && this.mind.mood === 'strike' && this.sea.controls.enabled) {
      const yaw = this.sea.controls.yaw;
      const side = (b.x - target.x) * Math.cos(yaw) - (b.z - target.z) * Math.sin(yaw);
      this.sea.sound.thud(0.43, clamp(side / (length * 0.5), -1, 1), 49);
    }
    if (this.sea.controls.enabled && closeMiss(b, target, w.grab, !!other, caught)) {
      // Sound and sediment at the snapping limbs, using the body pose that decided the hit.
      const x = b.x + 0.6 * length * Math.sin(b.yaw), z = b.z + 0.6 * length * Math.cos(b.yaw);
      const floor = this.sea.terrain.height(x, z), yaw = this.sea.controls.yaw;
      const side = ((x - target.x) * Math.cos(yaw) - (z - target.z) * Math.sin(yaw)) / (0.2 * length);
      this.sea.sound.thud(0.65, clamp(side, -1, 1), 78);
      if (Math.abs(b.y - floor) < length * 0.25) {
        for (let i = -1; i <= 1; i++) {
          const u = x + i * length * 0.09 * Math.cos(b.yaw), v = z - i * length * 0.09 * Math.sin(b.yaw);
          this.sea.silt.puff(u, this.sea.terrain.height(u, v) + 0.15, v, i ? 0.55 : 0.85);
        }
      }
    }
    if (w.grab) this.hold = caught ? 4 : 0.5; this.hold -= dt; if (caught) this.mind.leave();
    if (other && w.grab) { for (const a of C.all()) if (a.length >= BITE && this.there(a) && !ARMOURED.has(a.id) && a.id !== 'burgessomedusa' && inGrasp(b, a.x, a.y, a.z, 1.5)) { this.meal = a; this.eat = this.hold = 4; this.mind.leave(); this.onCatch(a.id); break; } if (!this.meal) this.mind.again(5); }
    if (this.mind.escaped > gone || w.grab) { if (!other) this.escaped += this.mind.escaped - gone; else if (!w.grab) this.mind.again(5); this.after = null; this.keen = other ? w.grab || this.keen || Math.random() < 0.5 : caught; } // once the player has got away, it looks for somebody else
    if (this.escaped > lost || caught) this.bound = false;
    if (this.meal) { this.eat -= dt; C.hold(this.meal, this.body.mouth(this.probe), clamp(this.eat / 1.5, 0.05, 1), m.yaw + 1.4, this.eat * 5); if (this.eat <= 0) { C.take(this.meal); this.meal = null; this.full = 12 + Math.random() * 10; } }
    this.body.grab = damp(this.body.grab, this.hold > 0 ? 1 : 0, this.hold > 0 ? 16 : 5, dt); /* shut like a trap, open at leisure */ this.body.reach = damp(this.body.reach, this.mind.mood === 'stoop' ? 1 : this.mind.mood === 'strike' ? 0.6 : this.mind.mood === 'notice' ? 0.35 : 0.1, 4, dt);
    this.body.group.visible = p.distanceTo(eye) < 170; if (this.body.group.visible) this.body.pose(dt, { position: p, yaw: m.yaw, pitch: m.pitch, turn: m.turn, size: m.size, phase: m.phase, effort: m.dashing ? 1 : 0.38 + 0.28 * clamp(m.speed / 18) });
    const mood = other ? 'cruise' : this.mind.mood, near = Math.hypot(p.x - target.x, p.z - target.z);
    return { near, noticed: before !== 'notice' && mood === 'notice', caught, level: mood === 'strike' || mood === 'stoop' ? 1 : mood === 'notice' ? 0.75 : 0, angle: Math.atan2(p.x - target.x, p.z - target.z) };
  }
}
