import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the mud of the bay at Bear Gulch does to each animal that is played there, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const PAIR: Source = ['Smithsonian Ocean', 'https://ocean.si.edu/node/109261'], LUND: Source = ['Lund, 1985', 'https://www.scilit.com/publications/e21676a05cdd281b75fac11542c5e80e'], BAY: Source = ['Grogan and Lund, 2002', 'https://sciencepress.mnhn.fr/sites/default/files/articles/pdf/g2002n2a2.pdf'], DOUBT: Source = ['University of Montana thesis, 2021', 'https://scholarworks.umt.edu/etd/11787'], MAGAZINE: Source = ['Smithsonian magazine', 'https://www.smithsonianmag.com/science-nature/from-dinosaur-scratches-to-insects-in-amber-how-paleontologists-uncover-prehistoric-courtship-180987244/'], ROCK: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Bear_Gulch_Limestone'], RANCH: Source = ['University of Montana', 'https://umt.edu/paleontology/collections/history.php'], NAME: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Falcatus'];
const EEL: Source = ['Nix Illustration', 'https://nixillustration.com/tag/chondrichthyes/'], THRINA: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Thrinacodus'], MOUTH: Source = ['Conway Morris and Caron, 2022', 'https://doi.org/10.1098/rsbl.2022.0179'], ALIEN: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Typhloesus'];
/** The story of one fossil. `mist` says which way the bad water comes: down over it, or up from the floor. */
export interface Burial { title: string; /** What is said of the life itself, after the meals and deaths. */ done: string; mist: 'sinks' | 'rises'; first: string; then: string; epochs: [number, string][]; splitting: [number, string][]; remains: { name: string; /** Said instead of its length. */ size?: string; note: Note }; notes: Note[]; fades: string; truth: Truth[] }
/** Seconds: the last swim, the years, and when the words come up beside the open slab. */
export const SINK = 14, YEARS = 21, TOLD = 6.8, GULCH_AGE = 326;

const FIRST = 'She has come back to you, and holds on again. Far above, rain drums on the bay.', THEN = 'The milky water sinks over you both. She does not let go.';
const EPOCHS: [number, string][] = [
  [0, 'Limy mud falls like snow. Within a short time it has covered you both, before anything could pick you apart.'], [0.24, 'Layer comes to lie on layer, most of them thin as card. Their weight presses you as flat as a drawing.'],
  [0.46, 'The mud turns to limestone. Your skin, your eyes and the stain of your liver stay as thin films between two sheets.'], [0.66, 'The sea goes, and the land rises. Wind and water carry off what lies above you.'], [0.85, 'Fergus County, Montana. Ranchers came upon the first fossils here in 1968.'],
];
export const dateText = (part: number): string => (part >= 0.85 ? 'Today' : part < 0.24 ? 'The first weeks' : `${Math.max(1, Math.round(GULCH_AGE * (1 - smooth(0.58, 0.86, clamp(part)))))} million years ago`);
const SPLITTING: [number, string][] = [[0, '<b>A thin blade, tapped in between two sheets</b> This limestone splits along its layers.'], [2.4, '<b>Two at once</b> Each half of the slab keeps its own print of you.'], [TOLD, '']];

const REMAINS: { name: string; note: Note } = { name: 'Falcatus falcatus', note: { text: 'One slab from this bay shows two of your kind like this: a male, and above him a second shark without a spine, which has his spine in her mouth.', evidence: 'fossil', source: PAIR } };
const NOTES: Note[] = [
  { text: 'That they were courting is the likely reading. One slab alone can’t rule out chance.', evidence: 'inferred', source: PAIR },
  { text: 'In the best fossils from here, skin, eyes, liver, spleen and even blood vessels are still seen as coloured films.', evidence: 'fossil', source: BAY },
  { text: 'The limestone is so fine, and so evenly layered, that the fish in it are pressed to thin films.', evidence: 'fossil', source: ROCK },
  { text: 'Scientists disagree about what buried the fish. One view is that rain washed mud and rotting remains into the bay, which used up the oxygen as they sank, as it does here. A later thesis argues for a different picture of the bay.', evidence: 'inferred', source: DOUBT },
];
export const PLACE = 'The rock is Bear Gulch Limestone, which splits into sheets. Ranchers found the first fossils on their land in Montana in 1968.', PLACE_SOURCE: Source = RANCH;
const FADES = 'Your outline, your skin, your teeth and your spine are known. Your colours go.';
const TRUTH: Truth[] = [
  { text: 'The spine behind your head, with small teeth on it and on the head. Only grown males have it. Females and the young lack it.', evidence: 'fossil', source: LUND, about: 'falcatus' },
  { text: 'The pair: one shark with the spine of another in her mouth, in a single slab.', evidence: 'fossil', source: PAIR },
  { text: 'That she chose him. Far more males than females were found, and the man who described them thought that males gathered to show off and females chose.', evidence: 'inferred', source: LUND },
  { text: 'That the two died suddenly, perhaps as mud washed in by rain robbed the bay of its oxygen.', evidence: 'inferred', source: MAGAZINE },
  { text: 'The patches of sunlight, the passes to and fro, and the swim with her weight on you. No fossil shows how they courted.', evidence: 'guess' },
  { text: 'That your rivals only showed off. We found no fossil with signs of a fight between males.', evidence: 'guess' },
  { text: 'The shrimps, the small fish and the drifting weed you lived under. We found no record of a meal of your kind.', evidence: 'guess' },
  { text: 'In 1883, long before whole bodies were known, a spine like yours was named as a fish of its own, <i>Physonemus falcatus</i>.', evidence: 'fossil', source: NAME },
  { text: 'How long you lay there before the mud covered you, and your place in the rock.', evidence: 'guess' },
];

const SHEETS: [number, string] = [0.24, 'Layer comes to lie on layer, most of them thin as card. Their weight presses you as flat as a drawing.'], LAND: [number, string] = [0.66, 'The sea goes, and the land rises. Wind and water carry off what lies above you.'], HILLS: [number, string] = [0.85, 'Fergus County, Montana. Ranchers came upon the first fossils here in 1968.'], BLADE: [number, string] = [0, '<b>A thin blade, tapped in between two sheets</b> This limestone splits along its layers.'];
const FILMS = NOTES[1], DEBATE: Note = { text: 'Scientists disagree about what killed the fish of this bay. One view is that after heavy rain, sinking mud and rotting remains used up the oxygen. A later thesis argues for a different picture of the bay.', evidence: 'inferred', source: DOUBT };
/** By the animal that is played. What a part of an ending says happens at which point is the same for all of them, so that the pictures fit. */
export const BURIALS: Record<string, Burial> = {
  falcatus: { title: 'Your fossil, and hers', done: 'and were chosen', mist: 'sinks', first: FIRST, then: THEN, epochs: EPOCHS, splitting: SPLITTING, remains: REMAINS, notes: NOTES, fades: FADES, truth: TRUTH },
  thrinacodus: {
    title: 'Your fossil, with a full belly', done: 'and dived once too often', mist: 'rises', first: 'One more lies down there, deeper than the rest. You still have room for it.', then: 'You have it. But the milky water has risen above you, and your breath is gone.',
    epochs: [[0, 'Limy mud falls like snow. It covers you where you lie, with your last meals still in your belly.'], SHEETS, [0.46, 'The mud turns to limestone. Your long body stays as a thin film between two sheets, and what you ate stays inside it.'], LAND, HILLS],
    splitting: [BLADE, [2.4, '<b>A long, dark ribbon</b> And in the middle of it lies something that is not you.'], [TOLD, '']],
    remains: { name: 'Thrinacodus gracia', note: { text: 'Whole bodies of your kind were found in this bay: up to a metre long, and as slender as an eel.', evidence: 'fossil', source: THRINA } },
    notes: [{ text: 'Meals were still inside: shrimp-like animals, and the smaller relatives of sharks <i>Harpagofututor</i> and <i>Falcatus</i>. You ate all three.', evidence: 'fossil', source: THRINA }, FILMS, DEBATE],
    fades: 'Your long body, your teeth and your meals are known. Your colours go, and how you lived among the sponges is our guess.',
    truth: [
      { text: 'Your slender body, about a metre long, with a pointed snout.', evidence: 'fossil', source: THRINA, about: 'thrinacodus' },
      { text: 'What you ate. Shrimp-like animals, <i>Harpagofututor</i> and <i>Falcatus</i> were found in the gut of your kind.', evidence: 'fossil', source: THRINA, about: 'harpagofututor' },
      { text: 'That a body like yours fitted into narrow places.', evidence: 'inferred', source: EEL },
      { text: 'That you lived among the sponges, wound yourself round them and struck from there. No fossil shows how you hunted.', evidence: 'guess' },
      { text: 'That your young ate shrimps, and shut them in with their own bodies.', evidence: 'guess' },
      { text: 'The dives for stunned fish. That this bay at times held water without oxygen is one view among several. That anybody fed in it is made up.', evidence: 'guess' },
      { text: 'For a long time only teeth of your kind were known, each with three points, from many parts of the world. The bodies from this bay showed what they belonged to.', evidence: 'fossil', source: THRINA },
      { text: 'The stripes, the small fins and the shape of the tail.', evidence: 'guess' },
      { text: 'How you died. That you sank into bad water, full, is made up.', evidence: 'guess' },
      { text: 'How long you lay there before the mud covered you, and your place in the rock.', evidence: 'guess' },
    ],
  },
  typhloesus: {
    title: 'Your fossil, and a riddle', done: 'and met the great swarm', mist: 'rises', first: 'The swarm is gone, and you are too full to follow it. You let yourself sink.', then: 'Down here the milky water is still. So are you.',
    epochs: [[0, 'Limy mud falls like snow. You have no bones, no shell, nothing hard. Mud this fine may be what kept you.'], SHEETS, [0.46, 'The mud turns to limestone. Of you there is a pale film left, and a heap of tiny teeth that were never yours.'], LAND, HILLS],
    splitting: [BLADE, [2.4, '<b>A film, a fin, and a heap of tiny teeth</b> Whoever finds this will be puzzled.'], [TOLD, '']],
    remains: { name: 'Typhloesus wellsi', note: { text: 'In 1973 fossils like yours were hailed as the long-sought animal behind conodonts, tiny teeth known by the million. Then it turned out that the teeth were only its food.', evidence: 'fossil', source: ALIEN } },
    notes: [{ text: 'In 2022 a toothed organ was described inside your kind: two rows of about twenty teeth, each a fifth of a millimetre high.', evidence: 'fossil', source: MOUTH }, { text: 'It may make you a distant relative of snails. That is not settled, and some of your body still fits no known group.', evidence: 'inferred', source: MOUTH }, DEBATE],
    fades: 'Your outline, your tail fin, the toothed organ and your meals are known. Your colours go. What kind of animal you were stays open.',
    truth: [
      { text: 'Your soft, spindle-shaped body, up to about 9 cm long, with one big tail fin held by rays, and a pair of keels below.', evidence: 'fossil', source: MOUTH, about: 'typhloesus' },
      { text: 'Your food. The remains in the gut of your kind are mostly those of conodont animals.', evidence: 'fossil', source: MOUTH, about: 'conodont' },
      { text: 'The toothed organ, and that it could be turned out through the mouth.', evidence: 'inferred', source: MOUTH },
      { text: 'That you shot it at your prey. Those who described it call a quick, strong throw only conceivable.', evidence: 'guess' },
      { text: 'Your life as a tiny drifter in the currents. Nobody has found a young one that was known for sure.', evidence: 'guess' },
      { text: 'The disc-shaped organ near your tail. It was named for iron, but tests reported in 2022 found none, and nobody knows what it did. That it was rust-red is our guess.', evidence: 'fossil', source: MOUTH },
      { text: 'Folding your fin to hide, and being half see-through. No fossil shows how you hid, or from whom.', evidence: 'guess' },
      { text: 'The great swarm, and its one pass through the bay.', evidence: 'guess' },
      { text: 'What you are. Conodont animal, worm, something of its own, relative of snails: all were proposed. This one is still open.', evidence: 'inferred', source: ALIEN },
      { text: 'How long you lay there before the mud covered you, and your place in the rock.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id].epochs.filter(([at]) => at <= part).pop()![1];
