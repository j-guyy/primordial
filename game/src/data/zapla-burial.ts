import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of the plant at Zapla, how its spores are found, and what was real of its life. No graphics here. */
type Source = [string, string];
const ZAPLA: Source = ['Rubinstein and others, 2010', 'https://doi.org/10.1111/j.1469-8137.2010.03433.x'], CLOCK: Source = ['Hooper and others, 2026', 'https://doi.org/10.1038/s41477-026-02432-3'], DOUBT: Source = ['Strother and Taylor, 2024', 'https://www.mdpi.com/1424-2818/16/7/428'], OMAN: Source = ['Wellman and others, 2003', 'https://eprints.whiterose.ac.uk/id/eprint/106'], MUD: Source = ['Astini and Marengo, 2006', 'https://www.andeangeology.cl/index.php/revista1/article/view/V33n2-a03'], TRADE: Source = ['Field and others, 2015', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4303992'], SPLASH: Source = ['Australian National Botanic Gardens', 'https://www.anbg.gov.au/bryophyte/splash-cups.html'];
/** Seconds: the last evening, the years, and when the words come up beside the microscope's picture. */
export const REST = 12, YEARS = 26, TOLD = 6.8, ZAPLA_AGE = 472;
/** When each part of the years begins. The pictures in `spore-years.ts` follow the same marks. */
export const MARKS = { layers: 0.17, deep: 0.37, land: 0.56, found: 0.75 };
/** The mountains rise only in the last 20 million years or so, as the Andes did here. */
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.layers ? 'The same night' : part < MARKS.deep ? 'Year after year' : `${Math.max(1, Math.round(part < MARKS.land ? ZAPLA_AGE + (20 - ZAPLA_AGE) * smooth(MARKS.deep, MARKS.land, clamp(part)) : 20 * (1 - smooth(MARKS.land, MARKS.found + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The rocks are mudstones of the Sierra de Zapla in Jujuy, in the far north of Argentina.', PLACE_SOURCE: Source = ZAPLA;
export const FINE = 'Nearly every plant of this time left nothing at all. This slide is made from the game’s own models, after the descriptions of the real spores. It is not a picture of one.';
export const BURIALS: Record<'sprout', Burial> = {
  sprout: {
    title: 'Four cells, still together', done: 'and left a flat of bare mud green', first: 'Weeks later, sun and rain have worn you out. You turn brown, and the young green around you lives on.', then: 'Your last spores are on the wind. This time nobody steers them, and they drift out over the bay.',
    epochs: [
      [0, 'They sink through the water of the bay, each packet still four cells stuck together. Here they can never grow.'], [MARKS.layers, 'Mud settles on them, flake by flake. On land your green body rots away, and nothing of it will ever be found.'], [MARKS.deep, 'The mud turns to stone. The heat of the deep slowly browns your golden walls, but they do not break.'],
      [MARKS.land, 'Mountains rise and lift the rock into the light. Forest grows over it, and rivers cut down to it.'], [MARKS.found, 'In a laboratory, strong acid eats the rock away, grain by grain. It cannot harm the walls of a spore.'], [0.89, 'A pinch of dark dust is left. One drop of it goes under the microscope.'],
    ],
    splitting: [[0, '<b>Dust from the rock</b> Scraps of life from the bay and the land, far smaller than a grain of sand.'], [2.6, '<b>Four cells, stuck together</b> One of your spores, just like the packet you began as.'], [TOLD, '']],
    remains: { name: 'A spore packet', size: 'about 0.05 mm wide', note: { text: 'Spores of five kinds were found in these rocks, some single and some in packets of four. They are about 472 million years old.', evidence: 'fossil', source: ZAPLA } },
    notes: [
      { text: 'Claudia Rubinstein and four others described them in 2010. They are the oldest known spores that are thought to come from land plants.', evidence: 'fossil', source: ZAPLA },
      { text: 'Not everybody agrees that land plants made them. Spores that nearly all accept are 463 to 461 million years old.', evidence: 'inferred', source: DOUBT },
      { text: 'Five kinds at once suggest that plants had been on land for some time already.', evidence: 'inferred', source: ZAPLA },
      { text: 'That this packet fell from your own spore case is our story.', evidence: 'guess' },
    ],
    fades: 'Only your spores are known. Your whole body goes: the green flaps, the stalks and the spore cases. Nobody has ever seen them.',
    truth: [
      { text: 'Your packets of four spores, with walls that last in rock.', evidence: 'fossil', source: ZAPLA, about: 'sprout' },
      { text: 'Mud that dried and cracked between the tides, up to 10 cm deep.', evidence: 'fossil', source: MUD },
      { text: 'That a land plant made these spores. Many think so, and some doubt it.', evidence: 'inferred', source: DOUBT },
      { text: 'Your place in the tree of life. A study of 2026 puts the last shared ancestor of all living land plants later than you. You would then be an earlier relative of them all.', evidence: 'inferred', source: CLOCK },
      { text: 'Spores that ripen many together in a case. Scraps of plant skin packed with them were found in Oman, about 20 million years younger than you.', evidence: 'fossil', source: OMAN },
      { text: 'Films of microbes as your only neighbours in sight. They were on land long before plants.', evidence: 'inferred', about: 'zapla-mat', source: ['Strother and others, 2011', 'https://doi.org/10.1038/nature09943'] },
      { text: 'The fungus in the mud. Such partners are thought to be very old, but none was found here.', evidence: 'inferred', source: TRADE, about: 'zapla-fungus' },
      { text: 'The swim to the eggs. Mosses, liverworts and ferns still do it today, so the first land plants probably did too. Your flasks, your hairs and the waves are ours.', evidence: 'inferred' },
      { text: 'Rain that throws pieces of you to new places. Some liverworts do this today. That you did is a guess.', evidence: 'guess', source: SPLASH },
      { text: 'The stalks, and cases that burst in the wind. They are borrowed from plants of today.', evidence: 'guess' },
      { text: 'Days that pass in two minutes, and a tip that goes where you steer it.', evidence: 'guess' },
      { text: 'A whole flat turned green. How much of the land such plants covered is not known.', evidence: 'guess' },
    ],
  },
};
export const epoch = (_id: string, part: number): string => BURIALS.sprout.epochs.filter(([at]) => at <= part).pop()![1];
