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

const HEAD: [string, string] = ['Shan and others, 2024', 'https://doi.org/10.7717/peerj.18760'], SIDES: [string, string] = ['Gai and others, 2022', 'https://doi.org/10.1038/s41586-022-04897-6'], NAMED: [string, string] = ['Phys.org, 2012', 'https://phys.org/news/2012-02-genus-eugaleaspidiforms-china.html'];
export const DUNYU_EPOCHS: [number, string][] = [
  [0, 'The bank of mud comes to rest. What is left of you lies inside it: a shield, and little else.'], [0.2, 'Limy mud piles up on top. Scales and fins are scattered and gone. Bone stays.'], [0.42, 'The mud hardens into limestone.'], [0.64, 'The bay is long gone. Its floor is pushed up, and becomes the hills of Yunnan in southern China.'],
  [0.82, 'Scientists give the head shield from the rocks at Qujing a name: Dunyu, the shield fish.'],
];
export const dunyuEpoch = (part: number): string => DUNYU_EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dunyuDate = (part: number): string => (part >= 0.82 ? '2012' : qujingDate(part));
export const DUNYU_RESTING: [number, string][] = [[0, 'You have grown old. One evening your strength runs out, and you sink to the mud among your kind.'], [0.3, 'Night comes and goes. Nothing big finds you.'], [0.58, 'Skin and muscle rot, and little holds you together any more.'], [0.82, 'Your body drifts away from under your shield. Nobody will ever find it.']];
export const DUNYU_NOTES: Note[] = [
  { text: 'Whenever a <i>Dunyu</i> is found, it is only the shield of its head. No body, no fin and no tail has ever turned up.', evidence: 'fossil', source: HEAD },
  { text: 'It was named in 2012, from a shield out of this rock.', evidence: 'fossil', source: NAMED },
  { text: 'How the fish of this bay were buried has not been worked out. That a bank of mud slid over you is our guess.', evidence: 'guess' },
];
export const DUNYU_REMAINS = { name: 'Dunyu longiforus', note: { text: 'The shield is a single piece of bone. It shows the two eyes, the slit between them, and the fine lines that felt the water move.', evidence: 'fossil', source: HEAD } as Note };
export const DUNYU_TRUTH: Truth[] = [
  { text: 'Your shield: its shape, its horns, the eyes on top and the long slit between them.', evidence: 'fossil', source: HEAD, about: 'dunyu' },
  { text: 'Everything behind the shield. It is borrowed from <i>Tujiaaspis</i>, a relative that lived about 13 million years earlier and was found whole.', evidence: 'guess', source: SIDES },
  { text: 'That you could glide. A computer model of <i>Tujiaaspis</i> showed that its long side fins gave it lift. Whether you had such fins is not known, and the game stretches how far they carry you.', evidence: 'inferred', source: SIDES },
  { text: 'That you had no jaws, and a mouth underneath. What you ate is not known.', evidence: 'inferred', source: HEAD },
  { text: 'That you hid in the mud, crossed the channel, and gathered with others. Your colours and your size as a young fish are made up too.', evidence: 'guess' },
  { text: '<i>Megamastax</i> really lived in this bay. That it could feel the beat of your tail is a guess. Fish today do feel moving water.', evidence: 'guess', about: 'megamastax' },
];

const JAWS: [string, string] = ['Choo and others, 2014', 'https://doi.org/10.1038/srep05242'], WHOLE: [string, string] = ['Nature, 2026', 'https://doi.org/10.1038/s41586-025-10008-y'];
export const MEGA_EPOCHS: [number, string][] = [
  [0, 'The bank of mud comes to rest. Your head lies in one place, and your lower jaw in another.'], [0.2, 'Limy mud piles up on top. Skin and flesh are gone. Bone and teeth stay.'], [0.42, 'The mud hardens into limestone.'], [0.64, 'The bay is long gone. Its floor is pushed up, and becomes the hills of Yunnan in southern China.'],
  [0.82, 'Scientists describe a few jaw bones from the rocks at Qujing. They belong to the largest fish anyone has seen from this time.'],
];
export const megaEpoch = (part: number): string => MEGA_EPOCHS.filter(([at]) => at <= part).pop()![1];
export const megaDate = (part: number): string => (part >= 0.82 ? '2014' : qujingDate(part));
export const MEGA_JOINING: [number, string][] = [[6, '<b>2014</b> Only jaws are known, with blunt knobs on them. The fish is drawn as a crusher of shells.'], [11.2, '<b>2026</b> A whole head turns up. The knobs held cushions of fangs. It was no crusher of shells at all.'], [15, '']];
export const MEGA_RESTING: [number, string][] = [[0, 'You have grown old. One evening your strength runs out, and you sink to the floor of your channel.'], [0.3, 'Night comes and goes. The small ones come, and pick at you.'], [0.58, 'Skin and muscle rot, and little holds you together any more.'], [0.82, 'Your lower jaw drops away from your head.']];
export const MEGA_NOTES: Note[] = [
  { text: 'In 2014 <i>Megamastax</i> was named from its jaws alone. Knobs on the inside of them looked like teeth for cracking shells, and pictures showed it that way.', evidence: 'fossil', source: JAWS },
  { text: 'In 2026 a head with part of the body was described. The knobs turned out to be what cushions of sharp teeth stood on. It comes from another fish of the same kind. In the game, both pieces are yours.', evidence: 'fossil', source: WHOLE },
  { text: 'How the fish of this bay were buried has not been worked out. That a bank of mud slid over you is our guess.', evidence: 'guess' },
];
export const MEGA_REMAINS = { name: 'Megamastax amblyodus', note: { text: 'Jaws, skull and the front of the body are known. Of the tail and most fins nothing is certain.', evidence: 'fossil', source: WHOLE } as Note };
export const MEGA_TRUTH: Truth[] = [
  { text: 'Your long, narrow head, your small eyes, your hooked snout, and the fangs on their cushions.', evidence: 'fossil', source: WHOLE, about: 'megamastax' },
  { text: 'Your length of about 1 m. It is worked out from the jaws, with estimates from 65 to 122 cm.', evidence: 'inferred', source: JAWS },
  { text: 'That you held on to soft prey, and that shells broke your teeth. Fangs like yours suit slippery animals, but no last meal has been found.', evidence: 'inferred', source: WHOLE },
  { text: 'That your teeth grew back. The bone shows that old ones were dissolved and shed.', evidence: 'inferred', source: WHOLE },
  { text: 'Your tail and the outline of your fins. They follow other early bony fish.', evidence: 'guess' },
  { text: 'That you rushed from hiding, stole from others, and locked jaws over the channel. Your colours and your size as a young fish are made up too.', evidence: 'guess' },
  { text: '<i>Guiyu</i>, <i>Qilinyu</i>, <i>Dunyu</i> and <i>Entelognathus</i> really lived here with you. That you ate them is our guess.', evidence: 'guess', about: 'guiyu' },
];
