import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the mud of the Gogo basin does to a fish, how it is found and freed from its stone, and what was real of each life. No graphics here. */
type Source = [string, string];
const PREY: Source = ['Long, 1991', 'https://museum.wa.gov.au/research/records-supplements/records/arthrodire-predation-oncychodus-pisces-crossopterygii-late-devo'], TUSKS: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Onychodus'];
const SIZE: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Eastmanosteus'], SHAPE: Source = ['Engelman and others, 2025', 'https://doi.org/10.1002/ar.70075'];
const BIRTH: Source = ['Long and others, 2008', 'https://doi.org/10.1038/nature06966'], REVIEW: Source = ['Trinajstic and others, 2022', 'https://doi.org/10.1144/jgs2021-105'], MUSEUM: Source = ['Western Australian Museum', 'https://museum.wa.gov.au/explore/articles/gogo-fish'], JAWS: Source = ['Mitchell and others, 2026', 'https://doi.org/10.1038/s41598-026-57261-3'], MATER: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Materpiscis'];
/** How long it sinks, how long the years last, and when the stone is open and when it has dissolved, in seconds. */
export const SINK = 12, YEARS = 20, STRIKES = [1.4, 2.5, 3.6], SPLIT = 3.6, BATH = 7.4, FREED = 16.5;
const AGE = 382;

/** The story of one kind of animal in its stone. */
export interface Stone {
  name: string; /** Said in the sea as the end comes, and a moment later. */ first: string; then: string; /** The first lines of the years. */ still: string; /** What lies inside it. */ inside: string;
  note: Note; fades: string; truth: Truth[];
  /** Everything behind this place along the body is flesh, and gone: 0.5 is the snout and -0.5 the tip of the tail. */ flesh?: number;
  /** Where one side is taken away to show what lies inside, from and to along the body. */ cut?: [number, number];
  /** Other animals inside it, in lengths of the body. */ cargo: { id: string; long: number; at: [number, number, number]; yaw: number }[];
}
export const STONES: Record<string, Stone> = {
  austroptyctodus: {
    name: 'Austroptyctodus gardineri', first: 'Another year, and you carry young again. This dusk the poison climbs faster than ever before.', then: 'It closes over you, and there is nowhere left to go. You sink into the mud of the basin.',
    still: 'Black mud without a breath of oxygen. Nothing lives here that could pick you apart.', inside: 'Look behind your armour: three tiny skeletons. They are your unborn young.',
    note: { text: 'One mother of this kind was found with three unborn young inside her.', evidence: 'fossil', source: BIRTH },
    fades: 'Your armour, your tooth plates, your young and even traces of muscle are known. Most of your flesh, your fins and your colours go.', flesh: 0.235,
    cargo: [{ id: 'austroptyctodus', long: 0.25, at: [0.018, -0.006, 0.1], yaw: 0.12 }, { id: 'austroptyctodus', long: 0.23, at: [-0.02, -0.02, 0.045], yaw: -0.2 }, { id: 'austroptyctodus', long: 0.24, at: [0.004, 0.012, -0.03], yaw: 0.3 }],
    truth: [
      { text: 'The three young inside a mother. They show that her kind gave birth to live young, about 380 million years ago.', evidence: 'fossil', source: BIRTH, about: 'austroptyctodus' },
      { text: 'Your armour and your crushing tooth plates, and seed shrimps in the belly of one of your kind.', evidence: 'fossil', source: REVIEW },
      { text: 'Your size. We found no length for your kind. A near relative, <i>Materpiscis</i>, was about 28 cm long, and its unborn young about a quarter of that.', evidence: 'inferred', source: MATER },
      { text: 'That you ate shells. Your tooth plates were made for crushing.', evidence: 'inferred', source: BIRTH },
      { text: 'The poisoned water. Traces in the mud show that it reached up into the light. Some scientists think it lasted, others that it came in pulses. That it climbed the reef like a tide, and left shells dazed behind it, is our guess.', evidence: 'guess', source: REVIEW },
      { text: 'The swim with the male, the thickets, the birth with the tail first, and the eye at the edge. No fossil shows any of it.', evidence: 'guess' },
      { text: '<i>Kimberleyichthys</i> had jaws fit to break armour. That it hunted mothers like you is our guess.', evidence: 'guess', source: JAWS, about: 'kimberleyichthys' },
      { text: 'How your life ended. Nobody knows what killed the fish that lie in this mud.', evidence: 'guess' },
    ],
  },
  onychodus: {
    name: 'Onychodus jandemarrai', first: 'Another season, and another armoured fish half as long as you are. This time you cannot breathe past it.', then: 'You can neither swallow it nor spit it out. You sink down the wall, into the mud of the basin.',
    still: 'Black mud without a breath of oxygen. Your last meal stays inside you.', inside: 'There is a second fish inside you, and it faces the same way. One of your sides is left away here, so that you can see it.',
    note: { text: 'One of this kind was found with an armoured fish of about 31 cm inside its head. It faced the same way as its eater, which was at least 60 cm long.', evidence: 'fossil', source: PREY },
    fades: 'Your skull, your tusks, your scales and your last meal are known, from several fossils. Your colours and the outline of your fins go.',
    cargo: [{ id: 'incisoscutum', long: 0.5, at: [0.004, -0.004, 0.2], yaw: 0.02 }], cut: [-0.05, 0.42],
    truth: [
      { text: 'The fish inside your head. A fossil shows an armoured fish of about 31 cm there, facing the same way as its eater.', evidence: 'fossil', source: PREY, about: 'onychodus' },
      { text: 'Your whole body in one stone. In the real fossil of this meal mainly the head end was kept, already loosened by rot or by scavengers. Other fossils show the rest.', evidence: 'inferred', source: PREY },
      { text: 'The whorls of tusks at the tip of your lower jaw.', evidence: 'fossil', source: TUSKS },
      { text: 'Your length. It was worked out from the size of a jaw: at least 60 cm. Bigger skulls show that others of your kind grew longer.', evidence: 'inferred', source: PREY },
      { text: 'That it was swallowed whole, and that its eater choked on it. This is what the scientist who described the fossil suggested.', evidence: 'inferred', source: PREY },
      { text: 'That you lay in wait in the reef. The same scientist suggested it, while others place your kind in open water. Nobody has settled it.', evidence: 'inferred', source: TUSKS },
      { text: 'What kind of armoured fish it was is not known. We used <i>Incisoscutum</i>, which we reckon grew to about that size.', evidence: 'guess', about: 'incisoscutum' },
      { text: 'The holes, the fish that learn to avoid them, and the fight for the best one. No fossil shows any of it.', evidence: 'guess' },
      { text: 'The poisoned water. Traces in the mud show that it reached up into the light. Some scientists think it lasted, others that it came in pulses. That it climbed the reef like a tide is our guess.', evidence: 'guess', source: REVIEW },
    ],
  },
  eastmanosteus: {
    name: 'Eastmanosteus calliaspis', first: 'The poison climbs over the crest this time, and there is no shallow water left to flee to.', then: 'One of the largest hunters of the reef sinks down the wall like everybody else, into the mud of the basin.',
    still: 'Black mud without a breath of oxygen. Even your great body lies here untouched.', inside: 'Your armour is all here, plate by plate, and the blades of your jaws are still sharp. We know of no fossil that shows your tail.',
    note: { text: 'The biggest skull of your kind from here is about 27 cm long. From that, its length is put at about a metre and a half.', evidence: 'inferred', source: SIZE },
    fades: 'Your skull, the armour round your shoulders and your jaws are known, and traces of muscle and nerves. Nearly everything behind them, your fins and your colours go.', flesh: 0.155,
    cargo: [],
    truth: [
      { text: 'Your skull and armour. The biggest skull from here is about 27 cm long.', evidence: 'fossil', source: SIZE, about: 'eastmanosteus' },
      { text: 'Your jaws. Each had a single slicing edge, good for small armoured prey as well as soft flesh.', evidence: 'inferred', source: JAWS },
      { text: 'Your length of about a metre and a half. It is worked out from skulls.', evidence: 'inferred', source: SIZE },
      { text: 'That you lived as a reef shark does today. Scientists have made that comparison, but no fossil meal proves it.', evidence: 'inferred', source: SHAPE },
      { text: 'Your tail and the outline of your fins. We borrowed them from relatives.', evidence: 'guess' },
      { text: 'Every meal. We found no record of one of your kind with food inside. We chose fish from the same reef.', evidence: 'guess', about: 'incisoscutum' },
      { text: 'The shoal that hid you, the attack from below, the cuts in passing and the rival at your kill. No fossil shows any of it.', evidence: 'guess' },
      { text: 'The poisoned water. Traces in the mud show that it reached up into the light. Some scientists think it lasted, others that it came in pulses. That it climbed over the crest is our guess.', evidence: 'guess', source: REVIEW },
    ],
  },
};
/** What happens in the mud, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, ''], [0.2, 'Flesh rots away, and bone stays. Lime from the water begins to gather round it.'], [0.42, 'The lime sets hard around you, layer on layer, into a ball of stone. Whatever the mud above weighs, you are not crushed.'],
  [0.62, 'The sea goes. The reef becomes a range of limestone hills, and wind and rain wear the land down to your stone.'], [0.84, 'Gogo Station, in the Kimberley of Western Australia. Your stone lies on red earth, among thousands that are empty.'],
];
export const epoch = (s: Stone, part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1] || s.still;
export const dateText = (part: number): string => (part >= 0.84 ? 'Today' : part < 0.2 ? 'The first weeks' : `${Math.max(1, Math.round(AGE * (1 - smooth(0.56, 0.85, clamp(part)))))} million years ago`);
/** Said at the bench, by the second at which it appears. */
export const bench = (s: Stone): [number, string][] => [[0, '<b>A hammer</b> Most stones hold nothing at all.'], [SPLIT, '<b>Bone!</b> The stone has split right through somebody.'], [BATH - 1, '<b>A bath of weak acid</b> It eats the lime and leaves the bone. This takes months, with much rinsing and drying in between.'], [FREED - 3.6, `<b>Free</b> ${s.inside}`], [FREED + 2.6, '']];
export const NOTES: Note[] = [
  { text: 'Stones like this one formed around the skeletons of fish. Acid dissolves them slowly, over several months, and leaves the bones whole and uncrushed.', evidence: 'fossil', source: MUSEUM },
  { text: 'In some fish from here even muscle, nerves and a gut are kept.', evidence: 'fossil', source: REVIEW },
  { text: 'How long you lay in the mud before the stone closed round you is our guess.', evidence: 'guess' },
];
export const PLACE = 'The stones weather out of the ground on Gogo Station, on Gooniyandi Country, in front of the old reef, which still stands there as a range of hills.';
export const PLACE_SOURCE: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Gogo_Formation'];
