import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of an animal at Garnett, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const REISZ: Source = ['Reisz, 1981', 'https://kuscholarworks.ku.edu/bitstream/1808/24948/1/Reisz_1981.pdf'], SITE: Source = ['Wehrbein, 2017', 'https://esirc.emporia.edu/handle/123456789/3564'], WIKI: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Petrolacosaurus'];
const KIN: Source = ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'], BLOCK: Source = ['Spindler and others, 2015', 'https://fr.copernicus.org/articles/18/17/2015/'];
const HAP: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/%22Haptodus%22_garnettensis'], KENO: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Kenomagnathus'], TEETH: Source = ['Huttenlocker and others, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8672069'], SPINES: Source = ['Huttenlocker and others, 2011', 'https://www.palass.org/publications/palaeontology-journal/archive/54/3/article_pp573-590'], IAN: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Ianthasaurus'], MELA: Source = ['Mann and others, 2023', 'https://doi.org/10.1038/s41598-023-30626-8'], COEL: Source = ['Echols, 1963', 'https://www.gutenberg.org/files/33560/33560-h/33560-h.htm'];
/** Seconds: the last rest, the years, and when the words come up beside the open slab. */
export const REST = 12, YEARS = 25, TOLD = 6.8, GARNETT_AGE = 304;
/** When each part of the years begins. The pictures in `tide-years.ts` follow the same marks. */
export const MARKS = { layers: 0.14, deep: 0.36, land: 0.58, found: 0.76 };
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.layers ? 'The first days' : part < MARKS.deep ? 'Tide after tide' : `${Math.max(1, Math.round(GARNETT_AGE * (1 - smooth(0.5, MARKS.found + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is a shale near Garnett in Kansas. Its plants and insects are as well kept as its animals.', PLACE_SOURCE: Source = SITE;
export type Resting = 'petrolacosaurus' | 'haptodus' | 'ianthasaurus';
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
  haptodus: {
    title: 'At the end of its own trail', done: 'and ate first on the closing island', first: 'Many tides later, you walk out over the wet flat once more. Your feet sink in a little, and every step stays.', then: 'You lie down. Behind you runs a line of footprints, and the water comes in without a wave.',
    epochs: [
      [0, 'The water over you hardly moves. Your footprints are still there.'], [MARKS.layers, 'The first tide fills them with fine mud. The next one covers them, and then it covers you.'], [MARKS.deep, 'The sea rises over the wood and the flat. Your mud sinks deep, and is pressed to shale.'],
      [MARKS.land, 'The sea leaves for good. Grass grows where the channel was, and a creek cuts down towards you.'], [MARKS.found, 'Garnett, Kansas. Frank Peabody finds trails of footprints in this rock in 1953 and 1954. Somebody walked here while the mud lay open.'], [0.9, 'At the end of this one lies somebody. In truth, no trail here was found with its maker.'],
    ],
    splitting: [[0, '<b>A slab of shale</b> It splits along the thin layers that the tides laid down.'], [2.4, '<b>Every bone beside the next</b> Look at the deep skull, the long ribs and the strong legs.'], [TOLD, '']],
    remains: { name: '“Haptodus” garnettensis', note: { text: 'More than sixteen good fossils of your kind come from this one quarry, from young to grown.', evidence: 'fossil', source: HAP } },
    notes: [
      { text: 'Philip Currie named your kind in 1977, from the skeleton of a young animal that is not complete. Michel Laurin described better and older ones in 1993.', evidence: 'fossil', source: HAP },
      { text: 'Two kinds of trails of land animals are known from this rock. They become more common in its upper layers, where the mud dried and cracked more often.', evidence: 'fossil', source: SITE },
      { text: 'A name can be wrong. Yours was borrowed from an animal of France, and your kind will probably get a new one. One jaw from here that was counted as yours already has: <i>Kenomagnathus</i>, in 2020.', evidence: 'inferred', source: KENO },
      { text: 'That a body ever lay at the end of its own trail here is our picture. We do not know who made the trails.', evidence: 'guess' },
    ],
    fades: 'Your bones are known, from animals of many ages. Your colours and your smooth skin go: nobody has seen them.',
    truth: [
      { text: 'Your deep skull, your pointed teeth and your strong legs. Many good skeletons show them.', evidence: 'fossil', source: HAP, about: 'haptodus' },
      { text: 'Your ages. Young and grown animals were found side by side. Your hatchling is smaller than any of them.', evidence: 'fossil', source: HAP },
      { text: 'Your place in the tree of life. You look like a lizard, but you belong to the group that later led to mammals, near the start of it.', evidence: 'inferred', source: HAP },
      { text: 'Your food. Teeth without cutting edges fit a hunter of small animals, but no meal was found in one of you.', evidence: 'inferred', source: TEETH },
      { text: '<i>Petrolacosaurus</i> as your neighbour. Its bones lay in one block with yours. That you hunted it is likely, but not shown.', evidence: 'fossil', source: BLOCK, about: 'petrolacosaurus' },
      { text: 'The larger hunter. Bones of a relative of <i>Ophiacodon</i> were found here, but nobody has described them.', evidence: 'fossil', source: BLOCK, about: 'garnett-ophiacodont' },
      { text: 'The little coelacanth. It comes from the same shale, about ten kilometres away.', evidence: 'fossil', source: COEL, about: 'synaptotylus' },
      { text: 'Footprints of land animals in mud that dried and cracked.', evidence: 'fossil', source: SITE },
      { text: 'The tides. Most have read the fine layers as the work of tides. The newest study of the place prefers an estuary or a lagoon.', evidence: 'inferred', source: SITE },
      { text: 'Your full length of 95 cm. No source that we read gives one.', evidence: 'guess' },
      { text: 'How you hunted: the stolen scraps, the wait beside fallen trunks, and the islands that the tide made.', evidence: 'guess' },
      { text: 'Your last island, and everybody on it. How you died, and when.', evidence: 'guess' },
    ],
  },
  ianthasaurus: {
    title: 'In pieces, and in a slice', done: 'and answered another sail across the bare ground', first: 'Years later, you walk along the edge of the wood in the evening light. Your shadow is as tall as the reeds.', then: 'You lie down on the cool mud. When the tide comes, your sail is the last of you above the water.',
    epochs: [
      [0, 'The water tips you gently on your side. Your sail lies flat on the mud, as wide as a fan.'], [MARKS.layers, 'Every tide leaves a skin of mud. It fills the gaps between the spines, one after another.'], [MARKS.deep, 'The sea rises over the wood and the flat. Your mud sinks deep, and is pressed to shale.'],
      [MARKS.land, 'The sea leaves for good. A creek cuts down towards you, and frost and rain take some of your bones.'], [MARKS.found, 'Garnett, Kansas. Part of a skeleton lies in the shale: a back, and long thin spines with knobs on them. In 1986 your kind gets its name.'], [0.885, 'A slice of a spine, thinner than a hair, under the microscope. What you were for may be written inside your bones.'],
    ],
    splitting: [[0, '<b>A slab of shale</b> It splits along the thin layers that the tides laid down.'], [2.4, '<b>Part of a skeleton</b> Look at the spines: each carries small knobs on both sides.'], [TOLD, '']],
    remains: { name: 'Ianthasaurus hardestiorum', note: { text: 'Several fossils of your kind come from this rock, each of them only a part. The best skull is 8 cm long.', evidence: 'fossil', source: IAN } },
    notes: [
      { text: 'Robert Reisz and David Berman named your kind in 1986. Better fossils were described in 1990 and 2010.', evidence: 'fossil', source: IAN },
      { text: 'In 2011, three researchers cut spines of sail-backed animals, yours among them, into thin slices. They found little that fits a sail for warming up, and some things that fit showing off.', evidence: 'inferred', source: SPINES },
      { text: 'The knobs grew slowly and step by step, as the slices show.', evidence: 'fossil', source: SPINES },
      { text: 'Our picture of the slice is a drawing of ours, not the real one. So is the choice of bones that are missing here.', evidence: 'guess' },
    ],
    fades: 'Your skull, your back and your spines are known, from several animals. The skin of your sail, its stripes and its height go: nobody has seen them.',
    truth: [
      { text: 'Your slender build, your small skull, and the long spines with their knobs.', evidence: 'fossil', source: IAN, about: 'ianthasaurus' },
      { text: 'Your food. Slender, pointed teeth that bend back fit an eater of insects, but no meal was found in one of you.', evidence: 'inferred', source: IAN },
      { text: 'Your family. You belong to the edaphosaurids, and most of them ate plants. You had none of their crushing teeth.', evidence: 'inferred', source: MELA },
      { text: 'An early one, but not the oldest. <i>Melanedaphodon</i> from Ohio lived about three million years before you, and is the oldest known of your family.', evidence: 'fossil', source: MELA },
      { text: 'Your sail as a sign to others of your kind. The inside of the spines speaks for it, but nobody can be sure.', evidence: 'inferred', source: SPINES },
      { text: 'Your scorpions. One kind, <i>Garnettius</i>, was found in this rock. We made up its size, and that it lived under bark.', evidence: 'fossil', source: SITE, about: 'garnettius' },
      { text: 'The cockroaches and the large insects. Their wings are found in this rock.', evidence: 'fossil', source: SITE },
      { text: '“<i>Haptodus</i>” and the relative of <i>Ophiacodon</i>. Both lived here. That they hunted you is not shown.', evidence: 'fossil', source: BLOCK, about: 'haptodus' },
      { text: 'Mud that dried and cracked. The rock shows it. That it lay dry for weeks, and how far, is made up.', evidence: 'fossil', source: SITE },
      { text: 'How high your sail stood when it was whole, and its colours.', evidence: 'guess' },
      { text: 'That you hid by turning its edge, and that hunters backed off from its side.', evidence: 'guess' },
      { text: 'How you died, and when.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as Resting].epochs.filter(([at]) => at <= part).pop()![1];
