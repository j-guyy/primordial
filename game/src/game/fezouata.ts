import { smooth } from '../core/noise.ts';
import type { Stage } from './life.ts';
import type { Hunting } from './stalker.ts';

/** The rules of the Moroccan level that need no graphics. Lengths are cm. How fast anything grew, and in how many steps, is chosen for play. */
export const AGE = 478;
/** Its fossils reach more than 2 m (doi.org/10.1038/nature14256). No young one has ever been found. */
export const AEGIROCASSIS_STAGES: Stage[] = [{ name: 'Very young', length: 20, food: 16 }, { name: 'Young', length: 70, food: 28 }, { name: 'Nearly grown', length: 150, food: 30 }, { name: 'Adult', length: 210, food: 0 }];
/** Bodies of 16 to 22 mm walked in the lines (doi.org/10.1038/s41598-019-51012-3). */
export const AMPYX_STAGES: Stage[] = [{ name: 'Very young', length: 0.6, food: 7 }, { name: 'Young', length: 1.1, food: 10 }, { name: 'Nearly grown', length: 1.6, food: 9 }, { name: 'Adult', length: 2, food: 0 }];
/** Estimated from pieces at up to 20 to 30 cm (doi.org/10.1098/rspb.2025.2061). */
export const CARCINOSOMA_STAGES: Stage[] = [{ name: 'Very young', length: 3, food: 9 }, { name: 'Young', length: 7, food: 17 }, { name: 'Nearly grown', length: 14, food: 24 }, { name: 'Adult', length: 25, food: 0 }];

/** Who goes after the player, at which lengths, and how. All of it is our guess. */
export const PROWLERS: Record<string, { how: Hunting; from: number; to: number }> = {
  falciscaris: { how: { length: 95, sight: 210, pace: 34, leap: 150, grasp: 15, stare: 1.7, high: [24, 70], tries: 2 }, from: 5, to: 45 },
  scorpion: { how: { length: 160, sight: 520, pace: 62, leap: 330, grasp: 30, stare: 1.9, high: [60, 300], tries: 2 }, from: 45, to: 120 },
  elder: { how: { length: 24, sight: 62, pace: 11, leap: 74, grasp: 4.5, stare: 1.4, high: [3, 16], tries: 2 }, from: 2, to: 12 },
};
export const after = (id: string, length: number): boolean => { const p = PROWLERS[id]; return length >= p.from && length < p.to; };
/** What each of them takes when it is not after the player. */
export const MENU: Record<string, string[]> = { falciscaris: ['asaphellus', 'anacheirurus', 'plumulites', 'cephalopod', 'ampyx'], scorpion: ['cephalopod', 'drepanoistodus'], elder: ['ampyx', 'marrellid', 'setapedites', 'selkirkia'] };

/** What a pounce comes to: how steeply it came down decides whether the mud stays where it is. `flat` and `drop` are the way it went. */
export function clean(flat: number, drop: number): boolean { return drop > flat * 0.55; }
/** What the young sea scorpion can hold at each size: the smallest and the largest prey, in shares of its own length. */
export const worth = (prey: number, own: number): boolean => prey <= own * 0.75 && prey >= own * 0.05;

export const EPOCHS: [number, string][] = [
  [0, 'The storm has laid its silt over the sea floor, in a layer only a few centimetres thick. You lie under it.'],
  [0.16, 'There is no oxygen in the mud beneath. Bacteria work on what is left, and a mineral called pyrite grows there.'],
  [0.34, 'The land drifts away from the pole. About 445 million years ago, ice covers what is now the Sahara.'],
  [0.52, 'More than a kilometre of rock may lie on top by now. The mud has become shale and siltstone.'],
  [0.68, 'Africa pushes against Europe, and the rock is lifted into the light. Water turns the pyrite to rust, red and yellow.'],
  [0.84, 'About the year 2000. Mohamed Ou Said Ben Moula finds soft-bodied animals in the hills near Zagora, and shows them to scientists.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.96 ? 'Today' : part >= 0.84 ? 'About 2000' : `${Math.max(1, Math.round(AGE * (1 - smooth(0, 0.86, part))))} million years ago`);
