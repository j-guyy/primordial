import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What was left of the flood at Cairo, how it was found, and what was real of a life there. No graphics here. */
type Source = [string, string];
const FLOOR: Source = ['Stein and others, 2020', 'https://eprints.soton.ac.uk/438383'], POOL: Source = ['Khudadad and others, 2021', 'https://doi.org/10.1371/journal.pone.0255565'], FOUND: Source = ['Binghamton University, 2022', 'https://www.binghamton.edu/news/story/3780/the-first-trees-preserving-the-worlds-oldest-forest-in-upstate-new-york'];
const THESIS: Source = ['Deschenes, thesis', 'https://semaphore.uqar.ca/id/eprint/1643'], BODY: Source = ['Fitzpatrick and others, 2024', 'https://doi.org/10.7717/peerj.18759'], TEETH: Source = ['Potvin-Leduc and others, 2015', 'https://www.app.pan.pl/archive/published/app60/app20120101.pdf'], AIR: Source = ['Dahl and others, 2022', 'https://doi.org/10.1038/s41467-022-35085-9'], ENGLAND: Source = ['Davies and others, 2024', 'https://doi.org/10.1144/jgs2023-204'], SHRIMPS: Source = ['Frank and Tremblay, 2022', 'https://studio.m-anage.com/gsa/2022AM/webprogram/Paper383574.html'], COLOR: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Groenlandaspis'];
/** Seconds: the last look, the years, and when the words come up beside the open slab. */
export const REST = 13, YEARS = 26, TOLD = 6.8, CAIRO_AGE = 385;
/** When each part of the years begins. The pictures in `floor-years.ts` follow the same marks. */
export const MARKS = { silt: 0.13, deep: 0.33, ice: 0.52, found: 0.7 };
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.silt ? 'The first days' : part < MARKS.deep ? 'The first years' : part >= MARKS.ice ? 'The last ice age' : `${Math.max(1, Math.round(CAIRO_AGE * (1 - smooth(0.36, MARKS.ice + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The place is an old quarry at Cairo, New York. It is fenced in, to protect what may be the best map of so old a forest.', PLACE_SOURCE: Source = FOUND;
export const BURIALS: Record<'groenlandaspis', Burial> = {
  groenlandaspis: {
    title: 'The one that stayed behind', done: 'and found the way out of the falling flood', first: 'You reached the river. Back in the wood, the fish with two pale stripes is still searching.', then: 'The last of the flood slips between the roots. The striped fish cannot follow.',
    epochs: [
      [0, 'The water is gone by evening. The roots on both sides hold the fish where it is.'], [MARKS.silt, 'The flood has left fine, green-grey silt behind. It covers the fish, the roots, and the whole floor of the wood.'], [MARKS.deep, 'The trees rot, but the channels of their roots stay. River upon river lays sand and mud over them, hundreds of metres deep.'],
      [0.43, 'Mud and sand turn to stone. Mountains rise from it, and are worn down again.'], [MARKS.ice, 'Then the ice comes. A sheet as thick as a mountain is high grinds over the land, and melts.'], [MARKS.found, 'Cairo, New York, 2009. In an old quarry, a geologist sees gutters in the stone. He follows eleven of them, and they all lead to one point: a tree.'], [0.87, 'Strings are laid over the floor, and every root is drawn. Close to the largest trees lie fish.'],
    ],
    splitting: [[0, '<b>A slab of green-grey siltstone</b> It is the silt that the flood left behind.'], [2.4, '<b>Armour, and a shadow of a tail</b> The head and the front of the body were in plates of bone. Little of the rest is left.'], [TOLD, '']],
    remains: { name: 'Groenlandaspis', size: 'of your size. It is not you', note: { text: 'Armour of your kind was found in this quarry. A thesis names it as a new species, but that name has never been published.', evidence: 'fossil', source: THESIS } },
    notes: [
      { text: 'Well-kept fish lay close to the largest trees, as if the trees had held them back.', evidence: 'fossil', source: FLOOR },
      { text: 'Some were found between the roots of two trees that stood side by side. They were probably trapped there when a flood ran off.', evidence: 'inferred', source: POOL },
      { text: 'We could not confirm the species of the fish between the roots. We invented the stripes and the story of one fish growing up alongside you.', evidence: 'guess' },
      { text: 'Our picture shows your kind as good as whole. The real plates from here may lie apart.', evidence: 'guess' },
    ],
    fades: 'Your armour is known. Your fins and most of your tail go: they are borrowed from relatives. So are your colours.',
    truth: [
      { text: 'Your enemy’s body. Of the shark <i>Portalodus</i>, only teeth have been described. The rest is borrowed from <i>Doliodus</i>, an older relative.', evidence: 'guess', source: TEETH, about: 'portalodus' },
      { text: 'Salt or fresh water. The flood came through a forest on land, but it brought sharks and a trace of sea plankton. So some think that brackish water reached this far.', evidence: 'inferred', source: FLOOR },
      { text: 'The forest. The roots of its trees still lie where they grew, some 11 metres long and more.', evidence: 'fossil', source: FLOOR, about: 'archaeopteris' },
      { text: 'One of the oldest forests known, but not the oldest. A forest in Somerset, England, is a few million years older.', evidence: 'fossil', source: ENGLAND },
      { text: 'What forests did to the air. Many hold that such deep roots drew down carbon dioxide and cooled the Earth. A study of 2022 finds that there was not much of it in the air even before the forests.', evidence: 'inferred', source: AIR },
      { text: 'A green forest in the flood. One study reads the signs differently: the trees had died in standing water before the fish came.', evidence: 'guess', source: POOL },
      { text: 'Trees this close together. Most of the real ones stood farther apart.', evidence: 'guess', source: POOL },
      { text: 'Your shape. Armour over your front half, a tall pointed plate on your back, and a long tail, as in your relatives from Australia.', evidence: 'fossil', source: BODY, about: 'groenlandaspis' },
      { text: 'Your food. Small blunt teeth fit soft food from the bottom, but no meal was ever found in one of you.', evidence: 'inferred', source: BODY },
      { text: 'Your red and silver. Cells of colour were reported in a relative.', evidence: 'inferred', source: COLOR },
      { text: 'Clam shrimps. They are among the most common small animals of this rock.', evidence: 'fossil', source: SHRIMPS, about: 'clam-shrimp' },
      { text: 'How you lived. Lifting branches, lying under a current, and digging in leaves are our ideas, and so is a shark that runs into trees.', evidence: 'guess' },
      { text: 'Your way out. The gully, its sills, and how fast the water fell are made up.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as 'groenlandaspis'].epochs.filter(([at]) => at <= part).pop()![1];
