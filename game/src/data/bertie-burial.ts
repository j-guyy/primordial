import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';
import { clamp, smooth } from '../core/noise.ts';

/** What the rock at Passage Gulf teaches, and the years between the lagoon and today. No graphics here. */
const SKINS: [string, string] = ['Vrazo and Braddy, 2011', 'https://webcentral.uc.edu/eprof/media/attachment/eprofmediafile_2500.pdf'], EYES: [string, string] = ['Anderson and others, 2014', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4126633/'], BIG: [string, string] = ['Ruebenstahl and others, 2024', 'https://doi.org/10.1098/rspb.2024.1184'], STRONG: [string, string] = ['Braddy, 2023', 'https://doi.org/10.3140/bull.geosci.1891'], HUGE: [string, string] = ['Howard and others, 2026', 'https://doi.org/10.1111/pala.70064'], SMALL: [string, string] = ['Dunlop and others, 2008', 'https://doi.org/10.1111/j.1475-4983.2007.00749.x'], FEET: [string, string] = ['Waddington and others, 2015', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4321148'], CLAWS: [string, string] = ['Bicknell and others, 2022', 'https://doi.org/10.7717/peerj.14515'], SETTING: [string, string] = ['Burrow and Rudkin, 2014', 'https://doi.org/10.1371/journal.pone.0104171'];
export const BERTIE_AGE = 420e6;
export const BERTIE_EPOCHS: [number, string][] = [
  [0, 'The mud comes to rest. Under it lies your empty skin, in line with hundreds of others.'],
  [0.18, 'Mats of microbes grow over the mud and seal it. Hardly anything digs in here, so the thin skin stays whole.'],
  [0.36, 'The lagoon dries up again and again. Crystals of salt grow in the mud.'],
  [0.54, 'The mud hardens into fine grey rock, and hundreds of metres of other rock pile up on it.'],
  [0.72, 'Rivers and ice wear them away again, and the old floor of the lagoon comes back to the light, near Utica in New York.'],
  [0.84, 'A fossil hunter splits a slab along its layers.'],
];
/** The same years over the giant's skin. */ export const giantEpoch = (part: number): string => (part < 0.18 ? 'The mud comes to rest. Under it lies your empty skin, with one claw beside it.' : bertieEpoch(part));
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
export const BERTIE_REMAINS: Record<string, { name: string; note: Note }> = { eurypterus: { name: 'Eurypterus remipes', note: { text: 'Only a thin dark film is left, but it shows every ring of the body, both paddles, and the eyes.', evidence: 'fossil', source: SKINS } },
  acutiramus: { name: 'Acutiramus macrophthalmus', note: { text: 'A complete one of about 1.25 m was found at Passage Gulf. Every ring of it can be counted.', evidence: 'fossil', source: BIG } },
  proscorpius: { name: 'Proscorpius osborni', note: { text: 'All 32 known specimens come from a small area near Utica, and 17 of them from Passage Gulf. The eyes, the claws, the feet and the tip of the sting can be made out.', evidence: 'fossil', source: SMALL } } };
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

/** The giant’s own words for the same rock. */
export const GIANT_SHED: [number, string][] = [[0, 'In the deep your skin splits at the front, and you climb out of it for the last time.'], [0.2, 'You row off into the dark. This is not the end of you. But we stay here, with what you left behind.'], [0.46, 'The skin of a giant is thin too. A claw comes loose, and the current takes it.'], [0.8, 'It does not get far.']];
export const GIANT_NOTES: Note[] = [
  { text: 'We buried your last skin, and not you. Nearly all sea scorpion fossils from this lagoon are empty skins. Whether the big one from Passage Gulf is a skin or a body, we could not find out.', evidence: 'fossil', source: SKINS },
  { text: 'That your claw came loose, and that a storm brought the mud, is our guess. But pieces are common: sea scorpions longer than two metres are known from nothing else.', evidence: 'guess', source: BIG },
];
export const GIANT_TRUTH: Truth[] = [
  { text: 'Your shape: a slender body, thin legs, paddles, a broad flat tail, and two long arms with toothed claws. A complete one of about 1.25 m comes from this very place.', evidence: 'fossil', source: BIG, about: 'acutiramus' },
  { text: 'That you saw best when you were young. In a close relative from Ontario, larger animals had less sharp eyes. It had about 1,400 lenses in each eye, and <i>Eurypterus</i> about 4,700.', evidence: 'inferred', source: EYES },
  { text: 'That you needed soft prey. A model of a Czech relative’s claw suited soft or thin-shelled animals, and that includes other sea scorpions.', evidence: 'inferred', source: CLAWS },
  { text: 'That your claws slipped off hard shell. A study from 2023 finds such claws stronger than was thought, and the whole group true hunters. We kept the slipping because it makes the hunt.', evidence: 'guess', source: STRONG },
  { text: 'That <i>Eurypterus</i> came together in crowds to shed. It is the leading idea, but it is still argued about. That it happened at dusk is made up.', evidence: 'inferred', source: SKINS, about: 'eurypterus' },
  { text: 'Cracks from drying mud show that the lagoon did fall dry at times. That the water ran off within minutes, and could strand you, is made up.', evidence: 'inferred', source: SETTING },
  { text: 'The shrimps that raise their heads to look, the young ones that change skins in the dark, and the grown one that hunted you.', evidence: 'guess', about: 'ceratiocaris' },
  { text: 'Your gliding, your speed, how small you were at first, how many times you shed, and your colours.', evidence: 'guess' },
];

/** The scorpion’s own words for the same rock. */
export const pondEpoch = (part: number): string => (part < 0.18 ? 'The mud comes to rest. Under it you lie, whole, no longer than a finger is wide.' : bertieEpoch(part));
export const POND: [number, string][] = [[0, 'You stay at the last pool, among the green stalks. One day you do not move on.'], [0.42, 'Week after week the pool gets smaller.'], [0.78, 'Then the lagoon comes back, all at once, and it is thick with mud.']];
export const POND_NOTES: Note[] = [
  { text: 'We buried a body. Whether the real ones are bodies or empty skins, the studies we read do not say.', evidence: 'guess', source: SMALL },
  { text: 'Something this small only lasts where the mud is very fine and hardly anything digs in it.', evidence: 'inferred', source: SKINS },
  { text: 'That a flood brought the mud is our guess.', evidence: 'guess' },
];
export const POND_TRUTH: Truth[] = [
  { text: 'Your shape: large eyes at the front corners of your head, slim claws, eight legs that get longer towards the back, and a tail with a curved sting.', evidence: 'fossil', source: SMALL, about: 'proscorpius' },
  { text: 'Your size. The eight that could be measured are 1.3 to 4.1 cm long.', evidence: 'fossil', source: SMALL },
  { text: 'That you walked out of the water. No gills and no lungs have been found, so nobody can say what you breathed. You probably stood on the tips of your toes, and some take that as a sign of life in water.', evidence: 'guess', source: FEET },
  { text: 'It may be less simple than from water to land. A scorpion a metre long, about five million years younger, may have spent part of its life in water, perhaps after its ancestors had already lived on land.', evidence: 'inferred', source: HUGE },
  { text: 'That your sting held venom. The tip of the sting is preserved, but venom leaves no trace.', evidence: 'guess', source: SMALL },
  { text: 'That the flat fell dry. Cracks from drying mud are found in these rocks. Pools that vanish within one noon are made up.', evidence: 'inferred', source: SETTING },
  { text: '<i>Leperditia</i> is known from these rocks, and its kind did live in the shallowest water. That it gapes on dry land is made up.', evidence: 'inferred', source: ['Vannier and others, 2001', 'https://doi.org/10.1666/0022-3360(2001)075%3C0075:LAOLDF%3E2.0.CO;2'], about: 'leperditia' },
  { text: '<i>Cooksonia</i> has been found in rocks of this lagoon, but rarely. That it stood round this pool, and as tall as we drew it, is made up.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Bertie_Group'], about: 'cooksonia' },
  { text: 'What you ate, how fast you dried, the long walk with your own kind, and your colours.', evidence: 'guess' },
];
