import * as THREE from 'three/webgpu';
import { Radiodont, anomalocarisFins } from '../creature/anomalocaris.ts';
import { Swimmer } from '../creature/swimmer.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import { damp } from '../core/noise.ts';
import { sheltered } from '../world/shoal.ts';
import { inGrasp, Raptor, type Target } from './raptor.ts';
import type { Sea } from './chapter.ts';
import { HOME } from '../world/bounds.ts';

/** An Anomalocaris run by the game: the shadow above the other two animals. */
export class Overhead {
  readonly body: Radiodont; readonly move: Swimmer; readonly mind = new Raptor(); private hold = 0;
  constructor(private sea: Sea, length = 30) { this.body = new Radiodont(sea.texture); this.move = new Swimmer({ ...anomalocarisFins, cruise: 21, dash: 34, turn: 1.15 }, sea.terrain, sea.solids); this.move.size = length / ANOMALOCARIS.length.value; }

  begin(x: number, z: number, away: number): void { const a = Math.random() * 6.28, d = Math.max(1, Math.hypot(x + Math.cos(a) * away, z + Math.sin(a) * away) / HOME); this.move.place((x + Math.cos(a) * away) / d, (z + Math.sin(a) * away) / d, Math.atan2(x, z), 26); this.mind.begin(); this.hold = 0; }
  covered(p: THREE.Vector3): boolean { return sheltered(this.sea.rocks, p.x, p.y, p.z); }

  update(dt: number, target: Target, eye: THREE.Vector3): { near: number; noticed: boolean; caught: boolean; level: number; angle: number } {
    const m = this.move, p = m.position, length = m.size * ANOMALOCARIS.length.value, before = this.mind.mood;
    const b = { x: p.x, y: p.y, z: p.z, yaw: m.yaw, length, floor: this.sea.terrain.height(p.x, p.z) }, w = this.mind.update(dt, b, target);
    m.update(dt, w, this.sea.near);
    const caught = w.grab && target.wanted && !target.hidden && !target.sheltered && inGrasp(b, target.x, target.y, target.z);
    if (w.grab) this.hold = caught ? 4 : 0.5; this.hold -= dt; if (caught) this.mind.leave();
    this.body.grab = damp(this.body.grab, this.hold > 0 ? 1 : 0, 16, dt); this.body.reach = damp(this.body.reach, this.mind.mood === 'stoop' ? 1 : this.mind.mood === 'strike' ? 0.6 : 0.1, 5, dt);
    this.body.group.visible = p.distanceTo(eye) < 170; if (this.body.group.visible) this.body.pose(dt, { position: p, yaw: m.yaw, pitch: m.pitch, turn: m.turn, size: m.size, phase: m.phase, effort: m.dashing ? 1 : 0.55 });
    const mood = this.mind.mood, near = Math.hypot(p.x - target.x, p.z - target.z);
    return { near, noticed: before !== 'notice' && mood === 'notice', caught, level: mood === 'strike' || mood === 'stoop' ? 1 : mood === 'notice' ? 0.75 : 0, angle: Math.atan2(p.x - target.x, p.z - target.z) };
  }
}
