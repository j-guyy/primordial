import type { Note } from './creatures.ts';
import { clamp, smooth } from '../core/noise.ts';

/** What the rock at Qujing teaches, and the years between the bay and today. No graphics here. */
const FIRST: [string, string] = ['Zhu and others, 2013', 'https://doi.org/10.1038/nature12617'], BODY: [string, string] = ['Nature Communications, 2023', 'https://doi.org/10.1038/s41467-023-43557-9'];
export const QUJING_AGE = 423e6;
export const QUJING_EPOCHS: [number, string][] = [
  [0, 'The bank of mud comes to rest. What is left of you lies inside it, in two pieces.'],
  [0.2, 'Limy mud piles up on top. Skin and flesh are gone. Bone and scales stay.'],
  [0.42, 'The mud hardens into limestone.'],
  [0.64, 'The bay is long gone. Its floor is pushed up, and becomes the hills of Yunnan in southern China.'],
  [0.82, 'Scientists describe a new fish from the rocks at Qujing. They have the front of it, and nothing else.'],
];
export const qujingEpoch = (part: number): string => QUJING_EPOCHS.filter(([at]) => at <= part).pop()![1];
/** The date shown at this point in the count: it races through the middle, and stops where the first piece is described. */
export const qujingDate = (part: number): string => (part >= 0.82 ? '2013' : `${Math.max(1, Math.round((QUJING_AGE * (1 - smooth(0, 0.84, clamp(part)))) / 1e6))} million years ago`);

/** What is said while the pieces come together, by the second at which it appears. */
export const JOINING: [number, string][] = [[6, '<b>2013</b> Only the head and shoulders are known. Nobody can say what the rest of the fish looked like.'], [11.2, '<b>2023</b> Ten years on, the scaly rear half turns up as well.'], [15, '']];
/** The bay on the mud, before anything covers the body, by the share of that time that has passed. */
export const RESTING: [number, string][] = [[0, 'You have grown old. One evening your strength runs out, and you sink to the mud beside your corals.'], [0.3, 'Night comes and goes. Nothing big finds you.'], [0.58, 'Skin and muscle rot, and little holds you together any more.'], [0.82, 'Your tail half comes away from your head.']];

export const QUJING_NOTES: Note[] = [
  { text: 'In 2013 only the head and shoulders of <i>Entelognathus</i> were known. Even so they changed the story of jaws, because its jaw bones match ours.', evidence: 'fossil', source: FIRST },
  { text: 'In 2023 a rear half was described, with scales and two spines. It comes from another fish of the same kind. Scientists put the two together to work out the whole. In the game, both halves are yours.', evidence: 'fossil', source: BODY },
  { text: 'How the fish of this bay were buried has not been worked out. That a bank of mud slid over you is our guess.', evidence: 'guess' },
];
export const QUJING_REMAINS: Record<string, { name: string; note: Note }> = {
  entelognathus: { name: 'Entelognathus primordialis', note: { text: 'Bone and scales are left, and little of the fins. The rear half shows small scales where the fins began, but not how far they reached.', evidence: 'fossil', source: BODY } },
};
export const QUJING_PLACE = 'The rock is a muddy limestone near the city of Qujing, in Yunnan. Whole fish are rare there. Most are found in pieces.';

/** The last screen: which parts of the life were real. `about` is the animal whose card says more. */
export interface Truth extends Note { about?: string }
export const QUJING_TRUTH: Truth[] = [
  { text: 'The armour on your head and shoulders, your jaws, your scales, the groove along your side, and the spines in front of the fins on your back and under your tail.', evidence: 'fossil', source: BODY, about: 'entelognathus' },
  { text: 'Your length. Head and rear half together make a fish of about 21 cm.', evidence: 'inferred', source: BODY },
  { text: 'The outline of your fins and of your tail fin. They are borrowed from other early fish with jaws.', evidence: 'guess' },
  { text: 'Your colours, how fast you grew, and how small you were at first.', evidence: 'guess' },
  { text: '<i>Megamastax</i> really lived in this bay, and was the biggest animal with a backbone known from its time. That it hunted you is likely, but no last meal has been found.', evidence: 'inferred', source: ['Choo and others, 2014', 'https://doi.org/10.1038/srep05242'], about: 'megamastax' },
  { text: '<i>Guiyu</i> really lived here too. That it waited beside the corals is made up.', evidence: 'guess', about: 'guiyu' },
  { text: 'That you hid in corals, dug in the mud, and fought for a place of your own. Many fish on today’s reefs do.', evidence: 'guess' },
];
