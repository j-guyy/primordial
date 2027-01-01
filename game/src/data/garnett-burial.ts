import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of an animal at Garnett, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const REISZ: Source = ['Reisz, 1981', 'https://kuscholarworks.ku.edu/bitstream/1808/24948/1/Reisz_1981.pdf'], SITE: Source = ['Wehrbein, 2017', 'https://esirc.emporia.edu/handle/123456789/3564'], WIKI: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Petrolacosaurus'];
const KIN: Source = ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'], BLOCK: Source = ['Spindler and others, 2015', 'https://fr.copernicus.org/articles/18/17/2015/'];
/** Seconds: the last rest, the years, and when the words come up beside the open slab. */
export const REST = 12, YEARS = 25, TOLD = 6.8, GARNETT_AGE = 304;
/** When each part of the years begins. The pictures in `tide-years.ts` follow the same marks. */
export const MARKS = { layers: 0.14, deep: 0.36, land: 0.58, found: 0.76 };
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.layers ? 'The first days' : part < MARKS.deep ? 'Tide after tide' : `${Math.max(1, Math.round(GARNETT_AGE * (1 - smooth(0.5, MARKS.found + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is a shale near Garnett in Kansas. Its plants and insects are as well kept as its animals.', PLACE_SOURCE: Source = SITE;
export type Resting = 'petrolacosaurus';
export const BURIALS: Record<Resting, Burial> = {
  petrolacosaurus: {
    title: 'Whole, in the quietest mud', done: 'and outran the highest tide of the year', first: 'Many low tides later, you lie down on the cool mud. You are tired, and the swarms can wait.', then: 'The water comes in without a wave. This time you let it.',
    epochs: [
      [0, 'The water over you hardly moves. Nothing comes to pull you apart.'], [MARKS.layers, 'Every tide leaves a skin of mud, thinner than a fingernail. One after another, they cover you.'], [MARKS.deep, 'The sea rises over the wood and the flat. Your mud sinks deep, and is pressed to shale.'],
      [MARKS.land, 'The sea leaves for good. Grass grows where the channel was, and a creek cuts down towards you.'], [MARKS.found, 'Garnett, Kansas. A party from the University of Kansas found the first of your kind in 1932. Since then, others have come out of this rock, from very young to fully grown.'], [0.9, 'One place in the row is still empty. It is yours.'],
    ],
    splitting: [[0, '<b>A slab of shale</b> It splits along the thin layers that the tides laid down.'], [2.4, '<b>Every bone beside the next</b> Look at the long neck, and at the legs: front and back are equally long.'], [TOLD, '']],
    remains: { name: 'Petrolacosaurus kansensis', note: { text: 'The land animals of this rock were found almost entirely whole, with their bones still in place. That speaks for calm water, or for a quick burial.', evidence: 'fossil', source: SITE } },
    notes: [
      { text: 'Your kind was named in 1945 from a single hind leg of a grown animal. Much better fossils came later.', evidence: 'fossil', source: REISZ },
      { text: 'Frank Peabody dug here through two hot summers, 1953 and 1954, and died before he could finish his study of the finds. Robert Reisz described them in 1981.', evidence: 'fossil', source: REISZ },
      { text: 'How fast the mud covered them is argued over. Whole animals and fresh leaves speak for fast. The fine layers speak for slow.', evidence: 'inferred', source: SITE },
      { text: 'How they came to lie in this mud is not known. The row of slabs is our picture: these fossils are not shown side by side like this.', evidence: 'guess' },
    ],
    fades: 'Your bones are known, from animals of many ages. Your stripes and colours go: nobody has seen them.',
    truth: [
      { text: 'Your slender build, your long neck, and front legs as long as your back legs.', evidence: 'fossil', source: REISZ, about: 'petrolacosaurus' },
      { text: 'Your ages. Very young, half-grown and grown animals were all found here. Your hatchling is smaller than any of them.', evidence: 'fossil', source: REISZ },
      { text: 'Your tail of more than half your length. Its 60 to 65 bones are a count put together from two young animals.', evidence: 'inferred', source: REISZ },
      { text: 'Your place in the tree of life. You were long called the oldest relative of lizards and birds. A study of 2025 puts you outside of all living reptiles, and others disagree.', evidence: 'inferred', source: KIN },
      { text: 'Insects as food. Your teeth and jaw fit them, but no meal was ever found inside one of you.', evidence: 'inferred', source: WIKI },
      { text: 'The dry wood of conifers, and the winged insects.', evidence: 'fossil', source: SITE, about: 'walchia' },
      { text: 'Mud that lay open to the air. It has cracks from drying, and footprints of land animals.', evidence: 'fossil', source: SITE },
      { text: 'The tides. Most have read the fine layers as the work of tides. The newest study of the place prefers an estuary or a lagoon.', evidence: 'inferred', source: SITE },
      { text: '“<i>Haptodus</i>” as your neighbour. Its bones lay in one block with yours. That it hunted you is likely, but not shown.', evidence: 'fossil', source: BLOCK, about: 'haptodus' },
      { text: 'How you ran over mud that swallowed heavier animals, and how you lay safe under fallen trunks.', evidence: 'guess' },
      { text: 'Your last crossing. That the channel ever fell dry, how high the water rose, and that swarms danced on the far side are made up.', evidence: 'guess' },
      { text: 'How you died, and when.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as Resting].epochs.filter(([at]) => at <= part).pop()![1];
