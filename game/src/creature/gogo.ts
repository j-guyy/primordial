import { Flock, Kit, type Habit } from './kit.ts';
import { armoured } from './gogo-armoured.ts';
import { lobefins } from './gogo-lobefins.ts';
import { shells } from './gogo-shells.ts';

/** How an animal is built, how it moves, and how it is shown on the turntable. `act` opens its jaws, or does its one special movement. */
export interface Make { build: (k: Kit) => Kit; habit: Habit; /** Strokes on the turntable. */ beat?: number; effort?: number; long?: number; pitch?: number; act?: 'gape' | 'still' }

/**
 * The animals of the reef at Gogo, Western Australia, about 380 million years ago. What fossils show of each, and what is borrowed or guessed, is written
 * beside its model. No fossil there keeps its colour, so every colour is ours.
 */
export const GOGO: Record<string, Make> = { ...armoured, ...lobefins, ...shells };
export function gogoFlock(id: string, count: number, detail = 1): Flock { const m = GOGO[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
