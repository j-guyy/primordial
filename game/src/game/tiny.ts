import { clamp } from '../core/noise.ts';
import type { Stage } from './life.ts';
import type { Hunting } from './stalker.ts';
import { mode } from './mode.ts';

/** The rules of a life about a millimetre long, free of graphics. One unit is a tenth of a millimetre. */
export const mm = (length: number): string => `${Number((length / 10).toPrecision(2))} mm`;

export const HENNINGSMOENICARIS_STAGES: Stage[] = [{ name: 'Very young', length: 6, food: 4 }, { name: 'Young', length: 10, food: 6 }, { name: 'Nearly grown', length: 16, food: 8 }, { name: 'Adult', length: 25, food: 0 }];
/** Rehbachiella is known from about thirty stages, from 0.16 to 1.7 mm. Six of them are lived here. */
export const REHBACHIELLA_STAGES: Stage[] = [{ name: 'First larva', length: 1.6, food: 4 }, { name: 'Larva', length: 3, food: 6 }, { name: 'Late larva', length: 4.8, food: 7 }, { name: 'Young', length: 8, food: 6 }, { name: 'Nearly grown', length: 12, food: 8 }, { name: 'Largest known', length: 17, food: 0 }];
export const AGNOSTUS_STAGES: Stage[] = [{ name: 'Very young', length: 6, food: 6 }, { name: 'Young', length: 12, food: 7 }, { name: 'Growing', length: 25, food: 8 }, { name: 'Nearly grown', length: 50, food: 9 }, { name: 'Adult', length: 100, food: 0 }];

/** The hunters of this place, and the size of prey each goes for. */
export const HUNTERS: Record<string, Hunting & { most: number; least: number }> = {
  cambropachycope: { length: 15, sight: 62, pace: 10, leap: 120, grasp: 3.4, stare: 1.5, high: [14, 60], tries: 2, coils: true, least: 0, most: 11 },
  henningsmoenicaris: { length: 27, sight: 85, pace: 13, leap: 135, grasp: 5, stare: 1.7, high: [24, 80], tries: 2, coils: true, least: 3.5, most: 18 },
  shadow: { length: 190, sight: 190, pace: 34, leap: 270, grasp: 11, stare: 2.1, high: [120, 190], tries: 1, coils: true, least: 7, most: 60 },
};
export const hunts = (id: string, length: number): boolean => { const h = HUNTERS[id]; return length >= h.least && length <= h.most; };

/** Below this share the rest of the oxygen lasts twice as long, so that a warning still leaves time to rise. */
export const LOW = 0.35;
/** Oxygen: how long it lasts in the fluff, in bad water and in the mud, in seconds, and how fast it comes back in clean water. */
export const LASTS = { fluff: 30, stale: 15, mud: 9, tumbling: 26 }, REFILL = 5;
export class Air {
  level = 1; /** Set while it is falling. */ falling = false;
  /** `tough` is the share of the loss that an animal used to bad mud is spared. Returns true at the moment it runs out. */
  update(dt: number, where: { fluff: boolean; stale: number; mud: number; tumbling: boolean }, tough = 0): boolean {
    const loss = ((where.fluff ? 1 / LASTS.fluff : 0) + where.stale / LASTS.stale + where.mud / LASTS.mud + (where.tumbling ? 1 / LASTS.tumbling : 0)) * (1 - tough) * mode.air * (this.level < LOW ? 0.5 : 1), was = this.level;
    this.falling = loss > 0.004; this.level = clamp(this.level + (this.falling ? -loss : 1 / REFILL) * dt); return was > 0 && this.level <= 0;
  }
}

/** Holding still to look: the picture sharpens while the animal is still, fades slowly while it creeps, and is lost at once when it darts. */
/** Below this speed it still sees what it was looking at. */
export const CREEP = 45;
export class Stare {
  sharp = 0;
  /** `dim` is how dark it is here, 0 to 1. Returns how far it can judge distances now, as a share of the best. */
  update(dt: number, speed: number, dim: number): number { this.sharp = clamp(this.sharp + (speed < 3 ? dt / (0.7 + dim * 1.1) : -dt * (speed < CREEP ? 0.4 : 3.5))); return this.sharp * (1 - 0.55 * dim); }
}
