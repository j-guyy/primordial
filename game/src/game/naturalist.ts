import * as THREE from 'three/webgpu';
import type { Company } from './chapter.ts';
import type { Local } from '../world/community.ts';
import type { Journal } from './journal.ts';

interface Rooted { near(p: { x: number; z: number }, r: number): Iterable<Local> }
/** Notices what the player is looking at, and fills in the database: first a sighting, then a while spent watching. */
export class Naturalist {
  private quiet = 4; private wait = 0; private at = new THREE.Vector3(); private held = new Map<string, number>();
  private journal: Journal; private community: Company; private onScreen: (p: THREE.Vector3) => boolean; private garden?: Rooted;
  constructor(journal: Journal, community: Company, onScreen: (p: THREE.Vector3) => boolean, garden?: Rooted) { this.journal = journal; this.community = community; this.onScreen = onScreen; this.garden = garden; }

  private *around(me: THREE.Vector3, r: number): Generator<Local> { yield* this.community.all(); if (this.garden) yield* this.garden.near(me, r); }
  update(dt: number, me: THREE.Vector3, scale: number, as: string): void {
    // It looks about ten times a second: that is often enough to notice somebody, and looking at everybody in the sea takes time.
    this.wait += dt; if (this.wait < 0.1) return; dt = this.wait; this.wait = 0;
    this.quiet -= dt; const near = new Map<string, number>();
    for (const a of this.around(me, 40 + scale * 14)) { this.at.set(a.x, a.y, a.z); const d = this.at.distanceTo(me) - a.length; if (d < (a.length < 1 ? 14 : 12 + scale * 14) && // something a few millimetres long is only made out from close by
       d < (near.get(a.id) ?? 1e9) && this.onScreen(this.at)) near.set(a.id, d); }
    for (const id of this.held.keys()) if (!near.has(id)) this.held.delete(id);
    for (const [id, d] of near) {
      const t = (this.held.get(id) ?? 0) + dt; this.held.set(id, t);
      // One discovery at a time, so that each gets its moment.
      if (this.journal.of(id) === 0) { if (t > 0.7 && this.quiet <= 0) { this.journal.learn(id, 1); this.quiet = 6; } }
      else if (d < 8 + scale * 11 && this.quiet <= 0) { const before = this.journal.of(id); this.journal.watch(id, as, dt); if (this.journal.of(id) !== before) this.quiet = 6; }
    }
  }
}
