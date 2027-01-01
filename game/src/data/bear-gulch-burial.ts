import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the mud of the bay at Bear Gulch does to a pair of sharks, how they are found, and what was real of this life. No graphics here. */
type Source = [string, string];
const PAIR: Source = ['Smithsonian Ocean', 'https://ocean.si.edu/node/109261'], LUND: Source = ['Lund, 1985', 'https://www.scilit.com/publications/e21676a05cdd281b75fac11542c5e80e'], BAY: Source = ['Grogan and Lund, 2002', 'https://sciencepress.mnhn.fr/sites/default/files/articles/pdf/g2002n2a2.pdf'], DOUBT: Source = ['University of Montana thesis, 2021', 'https://scholarworks.umt.edu/etd/11787'], MAGAZINE: Source = ['Smithsonian magazine', 'https://www.smithsonianmag.com/science-nature/from-dinosaur-scratches-to-insects-in-amber-how-paleontologists-uncover-prehistoric-courtship-180987244/'], ROCK: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Bear_Gulch_Limestone'], RANCH: Source = ['University of Montana', 'https://umt.edu/paleontology/collections/history.php'], NAME: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Falcatus'];
/** Seconds: the last swim, the years, and when the words come up beside the open slab. */
export const SINK = 14, YEARS = 21, TOLD = 6.8, GULCH_AGE = 326;

export const FIRST = 'She has come back to you, and holds on again. Far above, rain drums on the bay.', THEN = 'The milky water sinks over you both. She does not let go.';
/** What happens in the mud, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, 'Limy mud falls like snow. Within a short time it has covered you both, before anything could pick you apart.'], [0.24, 'Layer comes to lie on layer, most of them thin as card. Their weight presses you as flat as a drawing.'],
  [0.46, 'The mud turns to limestone. Your skin, your eyes and the stain of your liver stay as thin films between two sheets.'], [0.66, 'The sea goes, and the land rises. Wind and water carry off what lies above you.'], [0.85, 'Fergus County, Montana. Ranchers came upon the first fossils here in 1968.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.85 ? 'Today' : part < 0.24 ? 'The first weeks' : `${Math.max(1, Math.round(GULCH_AGE * (1 - smooth(0.58, 0.86, clamp(part)))))} million years ago`);
/** Said over the slab as it opens, by the second at which it appears. */
export const SPLITTING: [number, string][] = [[0, '<b>A thin blade, tapped in between two sheets</b> This limestone splits along its layers.'], [2.4, '<b>Two at once</b> Each half of the slab keeps its own print of you.'], [TOLD, '']];

export const REMAINS: { name: string; note: Note } = { name: 'Falcatus falcatus', note: { text: 'One slab from this bay shows two of your kind like this: a male, and above him a second shark without a spine, which has his spine in her mouth.', evidence: 'fossil', source: PAIR } };
export const NOTES: Note[] = [
  { text: 'That they were courting is the likely reading. One slab alone can’t rule out chance.', evidence: 'inferred', source: PAIR },
  { text: 'In the best fossils from here, skin, eyes, liver, spleen and even blood vessels are still seen as coloured films.', evidence: 'fossil', source: BAY },
  { text: 'The limestone is so fine, and so evenly layered, that the fish in it are pressed to thin films.', evidence: 'fossil', source: ROCK },
  { text: 'Scientists disagree about what buried the fish. One view is that muddy rain water without oxygen sank through the bay and smothered them, as it does here. A later study found little sign of such flows.', evidence: 'inferred', source: DOUBT },
];
export const PLACE = 'The rock is Bear Gulch Limestone, which splits into sheets. Ranchers found the first fossils on their land in Montana in 1968.', PLACE_SOURCE: Source = RANCH;
export const FADES = 'Your outline, your skin, your teeth and your spine are known. Your colours go.';
export const TRUTH: Truth[] = [
  { text: 'The spine behind your head, with small teeth on it and on the head. Only grown males have it. Females and the young lack it.', evidence: 'fossil', source: LUND, about: 'falcatus' },
  { text: 'The pair: one shark with the spine of another in her mouth, in a single slab.', evidence: 'fossil', source: PAIR },
  { text: 'That she chose him. Far more males than females were found, and the man who described them thought that males gathered to show off and females chose.', evidence: 'inferred', source: LUND },
  { text: 'That the two died suddenly, perhaps as rain water robbed the bay of its oxygen.', evidence: 'inferred', source: MAGAZINE },
  { text: 'The patches of sunlight, the passes to and fro, and the swim with her weight on you. No fossil shows how they courted.', evidence: 'guess' },
  { text: 'That your rivals only showed off. We found no fossil with signs of a fight between males.', evidence: 'guess' },
  { text: 'The shrimps, the small fish and the drifting weed you lived under. We found no record of a meal of your kind.', evidence: 'guess' },
  { text: 'In 1883, long before whole bodies were known, a spine like yours was named as a fish of its own, <i>Physonemus falcatus</i>.', evidence: 'fossil', source: NAME },
  { text: 'How long you lay there before the mud covered you, and your place in the rock.', evidence: 'guess' },
];
