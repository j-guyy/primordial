import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the ash of Herefordshire does to an animal, how it was found, and what was real of the life. No graphics here. */
type Source = [string, string];
const PAPER: Source = ['Siveter and others, 2013', 'https://doi.org/10.1098/rspb.2012.2664'], TOLD: Source = ['The finders, in American Scientist', 'https://www.americanscientist.org/article/how-herman-hollerith-counted-america-and-the-world'], WHIPS: Source = ['Siveter and others, 2017', 'https://doi.org/10.1098/rspb.2017.0279'], LIGHT: Source = ['Ellis, Goodheart and others, 2023', 'https://doi.org/10.1093/sysbio/syac057'], HUNTER: Source = ['Briggs and others, 2023', 'https://doi.org/10.1098/rsos.230661'], SNAIL: Source = ['Sutton and others, 2006', 'https://doi.org/10.1098/rspb.2005.3403'], LISTED: Source = ['Wikipedia, Coalbrookdale Formation', 'https://en.wikipedia.org/wiki/Coalbrookdale_Formation'], OTHER: Source = ['Siveter and others, 2024', 'https://doi.org/10.1098/rsbl.2024.0097'];
/** How long the ash falls, how long the years last, and how long the grinding takes, in seconds. */
export const FALL = 11, YEARS = 21, GRIND = 13;
/** Years ago. The rock is given as about 430 million years old in the newer papers, and as 425 million in older ones. */
export const AGE = 430;
/** What happens to the body and the ash, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, 'The ash packs tight around you. Not one bristle is bent.'],
  [0.17, 'Clay forms round your body, almost at once. Then the body rots away, and leaves a hollow in your exact shape.'],
  [0.36, 'A pale mineral, calcite, fills the hollow. You are a cast now, made of crystal.'],
  [0.52, 'Lime glues the ash around you into a ball of stone. It keeps you from being crushed.'],
  [0.68, 'The ash bed lies between other rocks, under what is now England.'],
  [0.84, '1990. Robert King had seen these rocks on a summer holiday. Later that year he comes back, splits one of the stones, and sees what looks like a fossil inside.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.84 ? '1990' : part < 0.17 ? 'The first days' : `${Math.max(1, Math.round(AGE * (1 - smooth(0.4, 0.86, clamp(part)))))} million years ago`);
/** Said while the stone is ground away, by the second at which it appears. */
const grinding = (step: string, layers: string): [number, string][] => [[0, `<b>One of these stones is yours</b> Ordinary X-rays cannot tell the crystal from the rock. So the stone is ground away, ${step} of a millimetre at a time.`], [6.6, `<b>A photograph of every layer</b> For an animal of your size, that makes about ${layers} of them.`], [GRIND - 1.2, '<b>The stone is dust now</b> Only the pictures are left. Stacked up, they make you whole again.'], [GRIND + 4.2, '']];
export const GRINDING = grinding('a fiftieth', '500');

export const REMAINS = { name: 'Pauline avibella', note: { text: 'Only two have been found, 6.4 and 10.2 mm long. Shell, limbs, gills, eyes and gut were all kept.', evidence: 'fossil', source: PAPER } as Note };
export const NOTES: Note[] = [
  { text: 'Fossils from this ash really are ground to dust to study them. What is left is a set of photographs, and a model built from them.', evidence: 'fossil', source: TOLD },
  { text: 'The ash came down fast. The fine whips of another small animal from here were not even bent.', evidence: 'inferred', source: WHIPS },
  { text: 'Whether the ash fell on living animals, or a current along the sea floor brought it later, is not certain. The game shows a cloud of it.', evidence: 'inferred', source: TOLD },
  { text: 'That every grain left a thread of light as it fell is our guess.', evidence: 'guess' },
];
export const PLACE = 'The stones, from the size of a cherry to that of a grapefruit, lie in soft, cream-coloured ash in Herefordshire, near the border of Wales.';
export const PLACE_SOURCE = TOLD;

export const PAULINE_FADES = 'Nearly all of your body is known, so it stays. What goes is your colour, and the light.';
/** What is known of the place, whoever is played. */
export const REEF_TRUTH: Truth[] = [
  { text: 'The dark. No seaweed is found in this ash, and the sea floor is thought to have lain 100 to 200 metres down. How black it was there is not known, and we made it black.', evidence: 'inferred', source: WHIPS },
  { text: 'The dead reef lies under the ash, and corals like these are in the limestone near by. That they still stood up out of the mud in your time is our guess.', evidence: 'guess' },
];
export const PAULINE_TRUTH: Truth[] = [
  { text: 'Your shell with its wing-like lobes, your gills, your limbs with their long bristles, and your eyes on short stalks.', evidence: 'fossil', source: PAPER, about: 'pauline' },
  { text: 'Two of your sizes, 6.4 and 10.2 mm. They are the lengths of the two fossils.', evidence: 'fossil', source: PAPER },
  { text: 'That the smaller one was still growing. The two differ a little, which may be a matter of age.', evidence: 'inferred', source: PAPER },
  { text: 'That you swam close to the sea floor, and ate dead animals, prey or scraps.', evidence: 'inferred', source: PAPER },
  { text: 'The light. No fossil shows that anything in this sea shone. Some seed shrimps shine today. A study of living ones puts the start of that at about 267 million years ago, and even its oldest estimate, about 360 million, is later than you.', evidence: 'guess', source: LIGHT },
  { text: 'The gathering, and the strings of light. Some living seed shrimps court that way.', evidence: 'guess', source: LIGHT },
  { text: '<i>Haliestes</i> really lived here. That it hunted you, that it grew twice as long as its largest fossil, and that its legs glowed red, we made up.', evidence: 'guess', about: 'haliestes' },
  { text: 'Your smallest size, how you grew, and your colours. No fossil shows them.', evidence: 'guess' },
  { text: 'Five kinds of seed shrimp from this ash belong to your group. A sixth, described in 2024, comes from another one.', evidence: 'fossil', source: OTHER },
  ...REEF_TRUTH,
];

export const CARIMERSA_TRUTH: Truth[] = [
  { text: 'Your eyes on their stalks, your two feelers that split in three, your flat limbs with toothed bases, and your raised tail end with its long spine.', evidence: 'fossil', source: HUNTER, about: 'carimersa' },
  { text: 'Your full size, about 30 mm without the spine. It is the length of the only fossil.', evidence: 'fossil', source: HUNTER },
  { text: 'How long your spine was. Its end lay outside the stone and was lost, so we drew the rest.', evidence: 'guess' },
  { text: 'What you ate. A cluster of radiolarians and two small snails lay between your limbs, which is unlikely to be chance. Your toothed limbs could have crushed them.', evidence: 'inferred', source: HUNTER },
  { text: 'That you swam, on and above the sea floor. Your flat limbs point to it.', evidence: 'inferred', source: HUNTER },
  { text: 'That you hunted seed shrimps and <i>Offacolus</i>, glided in the dark, and struck at what your feelers touched. The feelers were probably for sensing, but nothing shows how you hunted.', evidence: 'guess', about: 'offacolus' },
  { text: 'The light. No fossil shows that anything in this sea shone, and the only study of when seed shrimps began to shine puts it long after you.', evidence: 'guess', source: LIGHT },
  { text: 'The snail. One was found here with its soft body in stone. Others of its family lived on sea lilies, and we let it crawl on the mud.', evidence: 'inferred', source: SNAIL, about: 'platyceras' },
  { text: 'The long, dark shell. Relatives of <i>Nautilus</i> are listed from this ash, but none has been described. Its shape, its size, its shining eyes and how it hunts are made up.', evidence: 'guess', source: LISTED, about: 'nautiloid' },
  { text: 'The cloud of falling lights, and that others of your kind came to it. Your smaller sizes and your colours too.', evidence: 'guess' },
  ...REEF_TRUTH,
];
/** What the last screens say of each animal that can be played, which model is cut into slices, and how. */
export interface Burial { model: string; remains: { name: string; note: Note }; notes: Note[]; place: string; from: Source; fades: string; truth: Truth[]; grinding: [number, string][] }
export const BURIALS: Record<string, Burial> = {
  pauline: { model: 'pauline2', remains: REMAINS, notes: NOTES, place: `${PLACE} <i>Pauline</i> was named by David Siveter for his late wife.`, from: PLACE_SOURCE, fades: PAULINE_FADES, truth: PAULINE_TRUTH, grinding: GRINDING },
  carimersa: {
    model: 'carimersa1', remains: { name: 'Carimersa neptuni', note: { text: 'Only one has been found. The end of its tail spine lay outside the stone, and is lost.', evidence: 'fossil', source: HUNTER } },
    notes: [{ text: 'Between its limbs lay a cluster of radiolarians and two small snails. It is the first find from this ash that ties a hunter to what it ate. Look for them under your model.', evidence: 'fossil', source: HUNTER }, ...NOTES], place: PLACE, from: PLACE_SOURCE,
    fades: 'Nearly all of your body is known, and so are the shells between your limbs. What goes is your colour, and the light.', truth: CARIMERSA_TRUTH, grinding: grinding('a thirtieth', '1,000'),
  },
};
