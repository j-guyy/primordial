import * as THREE from 'three/webgpu';
import type { Hud } from '../ui/hud.ts';
import { Chapter, type Company, type Sea } from './chapter.ts';
import { Life, type Stage } from './life.ts';

/** An adult that never grows. Nothing hunts it and it never goes hungry, so its life is only ever `alive`. */
export const grownUp = (length: number): Stage[] => [{ name: 'Playing freely', length, food: 0 }];
export const STAGES_OF = { cambroraster: grownUp(24), sidneyia: grownUp(12.6), hallucigenia: grownUp(3), omnidens: grownUp(130), endocerid: grownUp(200) };

/** What the corner of the screen shows for an animal that is played freely: its size, what it is doing, and its breath. */
export function panel(hud: Hud, life: Life, state: string, good: boolean, breath: number): void {
  const L = life.length; hud.text('stage', `${life.now.name}, ${L < 10 ? L.toFixed(1).replace('.0', '') : Math.round(L)} cm`); hud.text('state', state); hud.flag('state', 'bad', false); hud.flag('state', 'good', good); hud.flag('moult', 'show', true); hud.flag('growbar', 'ready', false); hud.bar('stamina', breath); hud.flag('effort', 'show', breath < 0.98);
}
/** What a player is told one after the other while nothing else is going on: first how to use its special move, then what is known about it. */
export class Lessons {
  private wait = 3; private next = 0; private list: string[];
  constructor(list: string[]) { this.list = list; }
  /** `ready` is false while the first thing to learn has not been done yet. */
  update(dt: number, hud: Hud, ready: boolean): void { if (!ready || hud.busy || this.next >= this.list.length || (this.wait -= dt) > 0) return; hud.tip(this.list[this.next++], 9); this.wait = 24; }
}

/** An animal of the sandbox: it lives in its own sea with everybody else there, for as long as the player likes. */
export abstract class FreeLife<C extends Company> extends Chapter<C> {
  override readonly free = true; readonly life: Life; protected time = 0; private was = false; /** How often the special move has worked. */ protected done = 0;
  protected abstract readonly lessons: Lessons; protected probe = new THREE.Vector3();
  constructor(sea: Sea<C>, id: keyof typeof STAGES_OF) { super(sea); this.life = new Life(null, STAGES_OF[id]); }
  /** Somewhere open to start, away from anything it could be stuck in. */
  protected open(room: number, x0 = 0, z0 = 0, wide = 220): { x: number; z: number; yaw: number } {
    let x = x0, z = z0; for (let k = 0; k < 80; k++) { const a = Math.random() * 6.283, r = Math.random() * wide; x = x0 + Math.cos(a) * r; z = z0 + Math.sin(a) * r; if (!this.sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + room)) break; }
    return { x, z, yaw: Math.random() * 6.283 };
  }
  /** Whether the button of the special move was pressed just now, and whether it is held. */
  protected press(): { now: boolean; held: boolean } { const held = this.sea.controls.holding('KeyF', 'moult'), now = held && !this.was; this.was = held; return { now, held }; }
  protected found(): void { this.done++; this.life.eat(); this.sea.sound.cue('eat'); }
}
