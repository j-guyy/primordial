import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/**
 * What the red rock of East Greenland teaches, and the years between the river plain and today. No graphics here.
 * The three animals come from the same rocks and were buried in three ways: pieces scattered over a plain, a school in one dried pool, and a skull.
 */
const FOUND: [string, string] = ['Blom and others, 2005', 'https://doi.org/10.7146/moggeosci.v43i.140286'], SCHOOL: [string, string] = ['Sanchez and others, 2016', 'https://doi.org/10.1038/nature19354'], TIN: [string, string] = ['Uppsala University, 2016', 'https://www.uu.se/en/news/2016/2016-09-08-new-findings-on-acanthostega-fossils-rewrite-tetrapod-move-to-land'], FISH: [string, string] = ['Downs, 2025', 'https://doi.org/10.1017/S1755691025000015'], RIVER: [string, string] = ['Astin and others, 2010', 'https://orca.cardiff.ac.uk/8513'], JOINTS: [string, string] = ['Pierce and others, 2012', 'https://doi.org/10.1038/nature11124'], JAWS: [string, string] = ['University of Bristol, 2014', 'https://www.bristol.ac.uk/news/2014/february/jaw-mechanics.html'], SALT: [string, string] = ['Goedert and others, 2025', 'https://doi.org/10.1130/B37631.1'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type River = 'ichthyostega' | 'acanthostega' | 'eusthenodon';
export const GREENLAND_AGE = 360e6, FIND = 0.8;
const FIRST: Record<River, string> = { ichthyostega: 'The flood runs off. What is left of you lies scattered under a blanket of silt.', acanthostega: 'The silt comes to rest. Under it lies the whole school, side by side.', eusthenodon: 'The flood runs off. Your skull lies alone in the silt, upright and nearly whole.' };
/** How each was found: when, and by whom. */
const LAST: Record<River, [string, string]> = {
  ichthyostega: ['1931', 'Summer of 1931. High on a bare mountain, a team led by Gunnar Säve-Söderbergh collects the first good skulls of your kind.'],
  acanthostega: ['1987', 'Summer of 1987. High on Stensiö Bjerg, an expedition digs out one small bed of rock. It is full of your kind.'],
  eusthenodon: ['Between 1929 and 1949', 'Expeditions come by ship, summer after summer. One of them takes a large skull from the mountain where many Ichthyostega lie.'],
};
export const greenlandEpochs = (id: River): [number, string][] => [[0, FIRST[id]], [0.17, 'Flood after flood spreads more silt and fine sand on top.'], [0.34, 'Under all that weight the silt hardens into dark red rock.'], [0.5, 'The land that will be Greenland drifts from near the equator to the Arctic.'], [0.66, 'It rises, and ice, frost and rivers cut deep valleys into it. The red layers come back to the light, high on the slopes.'], [FIND, LAST[id][1]]];
export const greenlandEpoch = (id: River) => (part: number): string => greenlandEpochs(id).filter(([at]) => at <= part).pop()![1];
export const greenlandDate = (id: River) => (part: number): string => (part >= 0.97 ? 'Today' : part >= FIND ? LAST[id][0] : `${Math.max(1, Math.round((GREENLAND_AGE * (1 - smooth(0, FIND + 0.02, clamp(part)))) / 1e6))} million years ago`);

/** The dead animal, before the river comes back, by the share of that time that has passed. */
export const LYING: Record<River, [number, string][]> = {
  ichthyostega: [[0, 'You live on for years, at home in the river and on the mud. Then, in a dry season, you lie down and do not get up.'], [0.32, 'Day after day the sun dries your skin.'], [0.6, 'Your body comes loose at the joints.'], [0.85, 'Then it rains, far away in the hills.']],
  acanthostega: [[0, 'The flood that carried your school out here has run off, and the stream has broken up into pools.'], [0.26, 'No rain comes. Your pool shrinks, and you crowd together in what is left of it.'], [0.58, 'The last of the water goes. Not one of you is fully grown.'], [0.86, 'Then the river comes back. It is too late for you, and it is thick with silt.']],
  eusthenodon: [[0, 'Nothing in this river could hunt you. But one day you sink to the bottom, and do not rise again.'], [0.32, 'Week after week your body falls apart.'], [0.6, 'Your heavy skull comes loose, and stays where it lies.'], [0.86, 'Then it rains, far away in the hills.']],
};

const SETTING: Note = { text: 'The rock was laid down by rivers that often flooded, on land that dried out in between. The soils in it are of a kind that forms in a dry climate.', evidence: 'inferred', source: RIVER };
export const GREENLAND_NOTES: Record<River, Note[]> = {
  ichthyostega: [
    { text: 'More than 300 pieces of your kind have been collected, most of them loose among the broken rock on the slopes. One level, 1,174 metres up on Sederholm Bjerg, gave almost 50 good ones.', evidence: 'fossil', source: FOUND },
    { text: 'The first pieces were already picked up in 1929, but nobody saw what they were until good skulls were found two years later.', evidence: 'fossil', source: FOUND }, SETTING,
    { text: 'That you died in a dry season, and that the next flood carried your pieces apart, is our guess.', evidence: 'guess' },
  ],
  acanthostega: [
    { text: 'One small bed gave more than 200 bones of at least 20 animals, and next to nothing else. Fourteen skulls were whole enough to be measured, and six of them still had part of the skeleton with them.', evidence: 'fossil', source: SCHOOL },
    { text: 'They probably died together. A flood seems to have washed them out into a river system that then dried up around them.', evidence: 'inferred', source: SCHOOL },
    { text: 'One of the scientists said that they were packed together like sardines in a tin.', evidence: 'fossil', source: TIN },
    { text: 'The first skull of your kind was picked up in 1932, on another mountain. It was not recognised as an animal with legs until 1952.', evidence: 'fossil', source: FOUND },
    { text: 'That the next flood brought the silt that covered you is our guess.', evidence: 'guess' },
  ],
  eusthenodon: [
    { text: 'The skull that gave your kind its name is nearly complete, with its lower jaws. Much of it is only an imprint in the rock.', evidence: 'fossil', source: FISH },
    { text: 'It comes from the level on Sederholm Bjerg that is famous for <i>Ichthyostega</i>. The hunter and the animal with legs lie in the same rock.', evidence: 'fossil', source: FISH },
    { text: 'Your kind was named after Erik Wängsjö, a collector on those expeditions, and after its large, stout tusks.', evidence: 'fossil', source: FISH }, SETTING,
    { text: 'That your skull stayed where it lay while the flood took the rest of you is our guess. The rest was simply not found with it.', evidence: 'guess' },
  ],
};
export const GREENLAND_REMAINS: Record<River, { name: string; note: Note }> = {
  ichthyostega: { name: 'Ichthyostega', note: { text: 'Your skull, a jaw, part of your ribs and one hind foot with seven toes. No hand has ever been found, so there is none in the rock.', evidence: 'fossil', source: JOINTS } },
  acanthostega: { name: 'Acanthostega gunnari', note: { text: 'You lie among others of your school, all of nearly the same age. Fossils of your kind show eight fingers and a deep tail fin.', evidence: 'fossil', source: SCHOOL } },
  eusthenodon: { name: 'Eusthenodon wangsjoi', note: { text: 'Only your skull, pressed into the red rock. Your body behind it is not known.', evidence: 'fossil', source: FISH } },
};
export const GREENLAND_PLACE: Record<River, string> = {
  ichthyostega: 'The rock is a dark red siltstone from Sederholm Bjerg in East Greenland, far beyond the last town. Today it stands more than a kilometre above the sea.',
  acanthostega: 'The rock is a hard, sandy siltstone with glittering mica from Stensiö Bjerg in East Greenland, about 800 metres above the sea.',
  eusthenodon: 'The rock is a dark red siltstone from Sederholm Bjerg in East Greenland, from the same level as almost 50 good fossils of <i>Ichthyostega</i>.',
};
export const GREENLAND_PROOF: Record<River, [string, string]> = { ichthyostega: ['The study of where they were found', FOUND[1]], acanthostega: ['The study of how they grew up', SCHOOL[1]], eusthenodon: ['The newest study of its skull', FISH[1]] };

export const GREENLAND_TRUTH: Record<River, Truth[]> = {
  ichthyostega: [
    fossil('Your shape: a broad flat skull with the eyes on top, wide ribs that overlap, very strong upper arms, and seven toes on each hind foot.', JOINTS, 'ichthyostega'),
    fossil('That you could not walk like a salamander. Your shoulders and hips did not turn far enough.', JOINTS),
    likely('That you hauled yourself along with both arms at once. It fits your joints, but no track shows it.', JOINTS),
    guess('Your hands. None has been found, so our five fingers are borrowed.'),
    guess('Your size. Published lengths run from half a metre to one and a half, and no young one has been described whole. How you grew up is ours.'),
    likely('That you fed in the water. A study of jaws suggests that early limbed animals still did. That you hunted fish cut off in hollows is made up.', JAWS),
    guess('How fast your skin dried in the sun.'),
    likely('The river that floods and dries out. The timing, one flood in each part of your life, is ours.', RIVER),
    fossil('<i>Eusthenodon</i> really lived here, and its first skull lies in the same level as many of your kind.', FISH, 'eusthenodon'),
    guess('That it hunted you, threw itself onto the bank, and could be stranded there.', 'eusthenodon'),
    likely('That the river was fresh water. A study of the chemistry of these bones argues for some sea water, and that is still open.', SALT),
    guess('Which plants grew here. None is known with certainty from this rock, so the trees, bushes and jointed reeds are ones found elsewhere from about this time. So are the big mussels on the river bed. The green, rusty and dark pools are our idea too.'),
    guess('Your colours, your speed, and your end.'),
  ],
  acanthostega: [
    fossil('Your shape: eight fingers on each hand, a deep tail fin with rays, and the bones of gills like those of a fish.', SCHOOL, 'acanthostega'),
    fossil('That you never grew up. All four upper arms that could be tested come from young animals, and one had grown for at least six years.', SCHOOL),
    likely('That you lived in a school of young ones. So many of one kind died together, and hardly anything else with them. Where the grown ones lived is not known.', SCHOOL),
    likely('The flood, the dry season and the shrinking pool. The rock and the bones fit that story best.', SCHOOL),
    likely('That you stayed in the water. Young ones had upper arms of gristle, which could hardly have carried them on land.', SCHOOL),
    guess('How many toes your feet had, and the skin between your fingers.'),
    guess('What you ate, and that you caught it from between the weeds.'),
    guess('That you held on to stems, and that the whole school came up to breathe together.'),
    fossil('<i>Holoptychius</i> is one of the common fish of these rocks.', FOUND, 'holoptychius'),
    guess('That one was shut in with you, and that it hunted young limbed animals.', 'holoptychius'),
    guess('Which plants grew here. None is known with certainty from this rock, so the trees, bushes and jointed reeds are ones found elsewhere from about this time. So are the big mussels on the river bed. The green, rusty and dark pools are our idea too.'),
    guess('Your colours, your speed, and how small you were at first.'),
  ],
  eusthenodon: [
    fossil('Your skull, with its lower jaws and its large, stout tusks.', FISH, 'eusthenodon'),
    guess('Your body and your fins. They follow relatives that are known whole. A few bones of your front fins are known from other finds.'),
    likely('Your length. About two and a half metres is an old estimate from 1952, worked out from the skull.', FISH),
    likely('That you hunted large animals. Your tusks say so, but no meal of yours has been found.', FISH),
    guess('That you lay in wait in the weed when you were small, and struck upwards from below when you were large.'),
    guess('That you felt the ripples of your prey in the brown water of a flood.'),
    guess('That you threw yourself onto the bank after <i>Ichthyostega</i>. Some killer whales hunt seals like that today.', 'ichthyostega'),
    fossil('<i>Ichthyostega</i> did live here. Almost 50 good fossils of it come from the level of your skull.', FOUND, 'ichthyostega'),
    likely('The winding river with its wide plain that floods and dries out.', FISH),
    guess('Which plants grew here. None is known with certainty from this rock, so the trees, bushes and jointed reeds are ones found elsewhere from about this time. So are the big mussels on the river bed. The green, rusty and dark pools are our idea too.'),
    guess('Your colours, your speed, and how small you were at first.'),
  ],
};
