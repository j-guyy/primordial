import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import { BENT, FAT, GUT, IKARIA, LIFTED, TENUIS } from './nilpena.ts';
import type { Truth } from './qujing-burial.ts';

/** What the sandstone of Nilpena teaches, and the years between the last storm and today. No graphics here. */
export type Mats = 'dickinsonia' | 'kimberella' | 'ikaria';
const PARK: [string, string] = ['UC Riverside, 2023', 'https://news.ucr.edu/articles/2023/04/26/australian-fossil-goldmine-opens-permanently'], FANS: [string, string] = ['Gehling and others, 2014', 'https://doi.org/10.1666/13-054'], WIKI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Kimberella'], NASA: [string, string] = ['NASA Astrobiology', 'https://astrobiology.nasa.gov/news/australias-nilpena-ediacara-national-park-a-site-for-astrobiology/'], LOSS: [string, string] = ['Evans and others, 2022', 'https://doi.org/10.1073/pnas.2207475119'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });
const note = (text: string, evidence: Note['evidence'], source?: [string, string]): Note => ({ text, evidence, ...(source ? { source } : {}) } as Note);

export const NILPENA_AGE = 555e6, TURNED = 0.82;
const FIRST: Record<Mats, string> = { dickinsonia: 'Sand lies on you and on the mat all around. It takes the shape of both.', kimberella: 'This time the sand lies too thick. It takes the shape of your back, and of your last fans.', ikaria: 'Sand lies on your sheet of sand. At the end of your groove you are a lump no larger than a grain of rice.' };
const LAST: Record<Mats, [string, string]> = {
  dickinsonia: ['21st century', 'At Nilpena, in the Flinders Ranges of South Australia, a team lifts whole beds of stone piece by piece and turns them over. You are on the underside.'],
  kimberella: ['2014', 'In 2014, researchers describe beds from the Flinders Ranges with fans of scratches, some of them next to animals like you. The fans are on the underside of the stone.'],
  ikaria: ['2020', 'Your grooves have been known for decades, but nobody knew who made them. In 2020 a laser scans tiny lumps from the same beds. They have a wider and a narrower end, and they fit the grooves.'],
};
export const nilpenaEpochs = (id: Mats): [number, string][] => [[0, FIRST[id]], [0.17, 'Microbes grow over the new sand and seal it. Your soft body rots away below, but by then the sand has set hard and keeps its shape.'], [0.33, 'Within some ten million years most of the animals of your sea are gone. Why is not known. Falling oxygen is one suspect.'], [0.48, 'The Cambrian begins. Animals dig, grow shells and hunt each other, and the living skin of the sea floor is eaten up.'], [0.64, 'The sand is stone. It is buried, folded, and lifted into a range of hills in the dry south of Australia.'], [TURNED, LAST[id][1]]];
export const nilpenaEpoch = (id: Mats) => (part: number): string => nilpenaEpochs(id).filter(([at]) => at <= part).pop()![1];
export const nilpenaDate = (id: Mats) => (part: number): string => (part >= 0.97 ? 'Today' : part >= TURNED ? LAST[id][0] : `${Math.max(1, Math.round((NILPENA_AGE * (1 - smooth(0, TURNED + 0.02, clamp(part)))) / 1e6))} million years ago`);

const SETTING = note('These fossils lie on the underside of sandstone beds. Each bed is the sand of one storm, and its underside is a cast of the sea floor as it was that day. At Nilpena whole beds are dug out, flipped and pieced together again.', 'fossil', PARK), AGE = note('No layer at Nilpena itself has been dated directly. About 560 to 550 million years comes from comparing its animals with dated rocks elsewhere.', 'inferred', BENT), OWN = note('Real slabs seldom show an animal right beside its own marks. That yours lie next to you is our choice.', 'guess');
export const NILPENA_NOTES: Record<Mats, Note[]> = {
  dickinsonia: [note('Your prints are known from real slabs: shallow shapes of your size, in groups and overlapping rows.', 'fossil', TENUIS), note('Some of your kind have an edge that is lifted or folded back. A current did that, before the sand came.', 'fossil', LIFTED), SETTING, AGE, OWN],
  kimberella: [note('The fans are made of scratches in pairs. Some lie right beside bodies of your kind.', 'fossil', FANS), note('Your kind was first taken for a jellyfish. Better fossils from Russia showed in 1997 that it had a front, a back and two like sides.', 'fossil', WIKI), SETTING, AGE, OWN],
  ikaria: [note('On one bed alone 108 of your kind were counted. They are 2 to 7 millimetres long.', 'fossil', IKARIA), note('The groove has low banks of sand on both sides. So you did not slide over the sand, but pushed through it.', 'fossil', IKARIA), SETTING, AGE, OWN],
};
export const NILPENA_REMAINS: Record<Mats, { name: string; note: Note }> = { dickinsonia: { name: 'Dickinsonia tenuis', note: note('Your outline with every rib, cast in sand, and your last prints beside it.', 'fossil', TENUIS) }, kimberella: { name: 'Kimberella quadrata', note: note('Your back and its frilled rim, pressed into the stone, with your last fans in front of you.', 'fossil', FANS) }, ikaria: { name: 'Ikaria wariootia', note: note('You as a lump, and your winding groove. Nobody has found a body lying at the end of its trail. That you do is our invention.', 'guess') } };
export const NILPENA_PLACE = 'The rock is a red-brown sandstone from Nilpena in South Australia, once a farm station and today a national park.';
export const NILPENA_PROOF: Record<Mats, [string, string]> = { dickinsonia: ['About the park', NASA[1]], kimberella: ['About the park', NASA[1]], ikaria: ['The study of 2020', IKARIA[1]] };

const QUIET = likely('That nobody hunted you. No animal that took large prey is known from here. The first clear signs of hunting come a little later in time.', LOSS), HUES = guess('Every color. No pigment of any animal from this sea is known.'), STORMS = fossil('That storms swept over the sea floor again and again. Every bed of sand here is one of them.', PARK);
export const NILPENA_TRUTH: Record<Mats, Truth[]> = {
  dickinsonia: [
    fossil('Your shape, your ribs, and that you could reach 80 centimeters.', TENUIS, 'dickinsonia'), fossil('That you were an animal. Rocks in Russia kept a fat of yours that is the main one in animals, and not in lichens or most algae.', FAT),
    likely('That you lay down on the mat and took it in through your underside. Your prints speak for it, and no mouth has been found.', TENUIS), QUIET, STORMS,
    guess('How fast you moved. Real ones may have stayed in one place for hours or days.'), guess('That neat rows feed you better, and that others cut you off. We made that up for the game.'), guess('The ride on the storm. Fossils show that currents lifted your kind, but not that one came down alive.'),
    guess('That you hid between the tubes of <i>Funisia</i>. Models show only that the water stands still in there.', 'funisia'), HUES,
  ],
  kimberella: [
    fossil('Your stiff back with its knobs, and the frilled rim around it.', WIKI, 'kimberella'), fossil('That you raked the mat into fans.', FANS, 'kimberella'), fossil('That your gut was full of algae and bacteria.', GUT),
    likely('That the two rakes sat at the end of a neck. Only what they scratched is known, and a hint of the neck in some fossils.', WIKI), likely('Which way you moved while you fed. Most say backwards, others forwards. Here you go where you like.', WIKI), QUIET, STORMS,
    guess('That you grew to 15 centimeters in Australia. The largest come from Russia.'), guess('That you climbed out of the sand alive. Burrows in Russia show that some tried, and some young ones did not make it.'), guess('The fights over mat with others of your kind.'), HUES,
  ],
  ikaria: [
    fossil('Your size, and that one end of you was wider than the other.', IKARIA, 'ikaria'), fossil('That your trails run only through thin sand. Where it was thicker than about 15 millimeters there are none.', IKARIA), likely('That you made them. The widths fit, but the study itself does not claim every trail for you.', IKARIA),
    likely('That you ate what lay dead under the sand. A few trails run right through buried bodies.', IKARIA), likely('That you crawled with rings of muscle, as an earthworm does. The trails have ridges that fit.', IKARIA), likely('That you are close to the root of nearly all later animals, from snails to people. You are one of the oldest known with a front and a back. Older ones may yet turn up.', IKARIA), QUIET,
    guess('That you could taste your way from afar, and how that looks.'), guess('That <i>Dickinsonia</i> crushed you when it lay down.', 'dickinsonia'), guess('How fast the sand around rotting bodies ran out of oxygen.'), HUES,
  ],
};
