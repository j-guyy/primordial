import { clamp, smooth } from '../core/noise.ts';
import type { Burial as Common } from './bear-gulch-burial.ts';
import type { Note } from './creatures.ts';

/** What becomes of an animal in a hollow tree at Joggins, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string]; export type Burial = Omit<Common, 'mist'>;
const TREES: Source = ['Calder and others, 2026', 'https://doi.org/10.1016/j.pgeola.2026.101177'], KIN: Source = ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'], WIKI: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Hylonomus'], CLIFFS: Source = ['The Canadian Encyclopedia', 'https://www.thecanadianencyclopedia.ca/en/article/joggins-fossil-cliffs'], FIRE: Source = ['Scott and Glasspool, 2006', 'https://doi.org/10.1073/pnas.0604090103'], BEDS: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Joggins_Formation'];
/** Seconds: the last rest, the years, and when the words come up beside the open block. */
export const REST = 12, YEARS = 25, TOLD = 6.8, JOGGINS_AGE = 318;
/** When each part of the years begins. The pictures in `stump-years.ts` follow the same marks. */
export const MARKS = { bones: 0.15, flood: 0.3, press: 0.5, cliff: 0.69, found: 0.87 };
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.flood ? 'The first years' : part < MARKS.press ? 'Some decades later' : `${Math.max(1, Math.round(JOGGINS_AGE * (1 - smooth(0.62, MARKS.found + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is part of the sea cliffs at Joggins in Nova Scotia, a World Heritage site since 2008. The tide goes on uncovering new trunks there.', PLACE_SOURCE: Source = CLIFFS;
const unsure: Note = { text: 'How they came to lie in the trees is still argued over. For a long time it was said that they fell in from above and could not get out. The newest study prefers dens with a door that fire had burnt, and says that this is not proven.', evidence: 'inferred', source: TREES };
export const BURIALS: Record<'hylonomus', Burial> = {
  hylonomus: {
    title: 'Your bones, in a tree of stone', done: 'and came through the fire', first: 'It is quiet again. You lie down on the cool floor, deep inside the trunk.', then: 'You will not wake up from this sleep. Why your kind died in these trees, nobody knows.',
    epochs: [
      [0, 'Nobody finds you here. You lie on bits of charcoal, on the floor of the hollow.'], [MARKS.bones, 'Skin and flesh go. Your bones fall apart, and lie loose among the charcoal.'], [MARKS.flood, 'Floods come, season after season. Sand pours into the hollow and covers you. Within some decades, mud has buried the whole trunk.'],
      [MARKS.press, 'New forests grow on top, one after another. Bark and peat turn to coal, and the sand that fills your tree turns to stone.'], [MARKS.cliff, 'The land is lifted and tilted. Then the sea comes, with tides 12 metres high, and cuts a cliff.'], [MARKS.found, 'Joggins, Nova Scotia. In 1859, the first bones of your kind were found in a tree of stone like this one.'],
    ],
    splitting: [[0, '<b>A block from the foot of the trunk</b> It is the sand that once poured in.'], [2.4, '<b>Not a skeleton, but bones</b> They lie as they fell apart, with charcoal between them.'], [TOLD, '']],
    remains: { name: 'Hylonomus lyelli', note: { text: 'In these trees your kind is always found as loose bones, and always with charcoal. Nobody has found a skeleton there that still hung together.', evidence: 'fossil', source: TREES } },
    notes: [
      { text: 'One trunk held up to 13 animals. In all, about 140 to 150 were found in such trees, of at least 11 kinds.', evidence: 'fossil', source: TREES }, unsure,
      { text: 'The trunks were buried standing up, over several decades of seasonal floods. Sand often filled the hollow much faster.', evidence: 'inferred', source: TREES },
      { text: 'John William Dawson described your kind in 1860, and named it after the geologist Charles Lyell.', evidence: 'fossil', source: WIKI },
    ],
    fades: 'Your bones are known, from many animals put together. Your colours go: nobody has seen them.',
    truth: [
      { text: 'Your shape and your size, 20 to 25 cm with the tail, and your many small, sharp teeth.', evidence: 'fossil', source: WIKI, about: 'hylonomus' },
      { text: 'Your place in the tree of life. You were long called the oldest reptile. A study of 2025 puts you just outside the group of all reptiles, birds and mammals.', evidence: 'inferred', source: KIN },
      { text: 'The hollow trees, and bones of your kind and of <i>Dendrerpeton</i> in the same ones.', evidence: 'fossil', source: TREES, about: 'dendrerpeton' },
      { text: 'That a fire opened the door, and that you lived in there. The newest study prefers this to a fall into a trap, and calls it unproven.', evidence: 'inferred', source: TREES },
      { text: 'The fires. Charcoal is common in rocks of this time.', evidence: 'fossil', source: FIRE },
      { text: 'Your run from wet patch to wet patch, lying flat under the heat, and the one trunk that did not burn.', evidence: 'guess' },
      { text: 'The scale trees, the millipedes and the large winged insects. All are known from Joggins.', evidence: 'fossil', source: BEDS, about: 'joggins-millipede' },
      { text: 'What you ate at each size, that a millipede sprayed you, and that you slept to grow. No meal was ever found inside one of you.', evidence: 'guess' },
      { text: 'Who hunted you. Droppings in the trees hold bones of small four-legged animals, but nobody knows whose droppings they are.', evidence: 'guess' },
      { text: 'That dry scrub began right beside the wet forest. In the cliff they lie above one another, from different times.', evidence: 'guess' },
      { text: 'How you died, and when. That you never woke up is made up.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as 'hylonomus'].epochs.filter(([at]) => at <= part).pop()![1];
