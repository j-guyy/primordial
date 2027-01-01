import type { Basin, Roamer, Spot } from './basin.ts';
import type { Bug, Den, Drop, Runner } from './dimetrodon.ts';

/** Something tiny that swims: where it is, how high above the bed in cm, and how long until another takes its place. */
export interface Mite { x: number; z: number; high: number; yaw: number; L: number; phase: number; gone: number; rate: number }
/** Somebody in the mud under water, given away by its breath. */
export interface Buried { x: number; z: number; L: number; gone: number; /** Seconds until its next bubble. */ next: number; out: number }
/** What the company at the last pool needs to know of the life that is being played there. */
export interface PoolGame {
  readonly me: { x: number; y: number; z: number; yaw: number; L: number; speed: number; depth: number }; readonly basin: Basin; readonly dens: Den[]; readonly bugs: Bug[]; readonly drops: Drop[]; readonly runners: Runner[];
  /** Only in some lives: tiny swimmers, small ones that the river carries past, and those in the mud. */ readonly mites?: Mite[]; /** Anybody else who belongs to this life alone. */ readonly others?: Roamer[]; /** How deep somebody has dug itself in, and the cracks over it. */ readonly burrow?: { deep: number; dry: number; x: number; z: number; rain: number } | null; readonly buried?: Buried[]; /** Young fish. */ readonly fry?: Mite[]; /** Dead trees that the flood carries. */ readonly logs?: { x: number; z: number; yaw: number; L: number }[];
}
export type { Spot };
