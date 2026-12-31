import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';
import { clamp, smooth } from '../core/noise.ts';

/** What the rock at Passage Gulf teaches, and the years between the lagoon and today. No graphics here. */
const SKINS: [string, string] = ['Vrazo and Braddy, 2011', 'https://webcentral.uc.edu/eprof/media/attachment/eprofmediafile_2500.pdf'], EYES: [string, string] = ['Anderson and others, 2014', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4126633/'], BIG: [string, string] = ['Ruebenstahl and others, 2024', 'https://doi.org/10.1098/rspb.2024.1184'], SETTING: [string, string] = ['Burrow and Rudkin, 2014', 'https://doi.org/10.1371/journal.pone.0104171'];
export const BERTIE_AGE = 420e6;
export const BERTIE_EPOCHS: [number, string][] = [
  [0, 'The mud comes to rest. Under it lies your empty skin, in line with hundreds of others.'],
  [0.18, 'Mats of microbes grow over the mud and seal it. Hardly anything digs in here, so the thin skin stays whole.'],
  [0.36, 'The lagoon dries up again and again. Crystals of salt grow in the mud.'],
  [0.54, 'The mud hardens into fine grey rock, and hundreds of metres of other rock pile up on it.'],
  [0.72, 'Rivers and ice wear them away again, and the old floor of the lagoon comes back to the light, near Utica in New York.'],
  [0.84, 'A fossil hunter splits a slab along its layers.'],
];
export const bertieEpoch = (part: number): string => BERTIE_EPOCHS.filter(([at]) => at <= part).pop()![1];
export const bertieDate = (part: number): string => (part >= 0.84 ? 'Today' : `${Math.max(1, Math.round((BERTIE_AGE * (1 - smooth(0, 0.86, clamp(part)))) / 1e6))} million years ago`);

/** The skin on the mud, before anything covers it, by the share of that time that has passed. */
export const SHED: [number, string][] = [[0, 'One last time your skin splits at the front, and you climb out of it.'], [0.2, 'You swim away. This is not the end of you. But we stay here, with what you left behind.'], [0.46, 'A skin is light. The current picks it up, and sweeps it together with all the others.'], [0.78, 'Everybody who shed here is gone, and their skins lie in a line.']];

export const BERTIE_NOTES: Note[] = [
  { text: 'It is a fossil of you, and it was never you. A fossil is not always a death. Of 655 specimens from this lagoon, only one was judged to be an animal that had died.', evidence: 'fossil', source: SKINS },
  { text: 'How to tell: empty skins are often split at the front, bent, or lie in rows that a current made. That so many lie together may mean that crowds came here to moult.', evidence: 'inferred', source: SKINS },
  { text: 'That a storm brought the mud that covered yours is our guess.', evidence: 'guess' },
  { text: 'The first <i>Eurypterus</i> known to science was found near here in 1818, and was taken for a catfish. Seven years later James De Kay saw that it was an arthropod, and gave it its name.', evidence: 'fossil', source: ['Linda Hall Library', 'https://www.lindahall.org/about/news/scientist-of-the-day/james-ellsworth-de-kay/'] },
  { text: 'Salty Silurian seas left thick beds of salt under New York. People still dig it up to melt the ice on winter roads, and pump it out as brine to make table salt.', evidence: 'fossil', source: ['State of New York', 'https://dec.ny.gov/sites/default/files/2026-08/salt26.pdf'] },
];
export const BERTIE_REMAINS: Record<string, { name: string; note: Note }> = { eurypterus: { name: 'Eurypterus remipes', note: { text: 'Only a thin dark film is left, but it shows every ring of the body, both paddles, and the eyes.', evidence: 'fossil', source: SKINS } } };
export const BERTIE_PLACE = 'The rock is a fine grey dolomite from Passage Gulf, near Utica in New York. <i>Eurypterus</i> is so common in rocks like this that it became the state fossil.';
export const BERTIE_TRUTH: Truth[] = [
  { text: 'Your shape: twelve rings, a tail spike, spiny legs, and two broad paddles behind them. Whole animals are known by the hundred.', evidence: 'fossil', source: SKINS, about: 'eurypterus' },
  { text: 'That nearly every one of them is an empty skin.', evidence: 'fossil', source: SKINS },
  { text: 'That your kind gathered in crowds to moult is the leading idea, but it is still argued about. Whether they also came to mate is less certain, so we left that out.', evidence: 'inferred', source: SKINS },
  { text: 'Your eyes. Their fine lenses were counted on a close relative from slightly younger rock in Ontario.', evidence: 'inferred', source: EYES },
  { text: 'Salt crystals in the rock show that the water was at times too salty for most animals. That it sank and turned to brine within one day is made up.', evidence: 'inferred', source: SETTING },
  { text: '<i>Acutiramus</i> really lived here, about 1.25 m long. That it lifted skins at night and charged the crowd is made up.', evidence: 'inferred', source: BIG, about: 'acutiramus' },
  { text: 'That you followed grown ones for crumbs, hid under skins, and hunted what lived there. No meal of yours has been found here.', evidence: 'guess' },
  { text: 'Your colours, your speed, how small you were at first, and how many times you moulted.', evidence: 'guess' },
];
