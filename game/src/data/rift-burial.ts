import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';
import type { Rift } from './rift-skeleton.ts';

/** What becomes of the animals of the Sakamena lake: how each dies, the years in the mud, how its print in a lump of lime is cast in rubber today, and what was real. No graphics here. */
type Source = [string, string];
const LAKE: Source = ['Smith, 2000', 'https://core.ac.uk/download/39674983.pdf'], THESIS: Source = ['Currie’s thesis', 'https://escholarship.mcgill.ca/downloads/5x21tg04h'], WING: Source = ['Study of Coelurosauravus, 2026', 'https://doi.org/10.1111/joa.70058'], HORNS: Source = ['Pritchard and others, 2021', 'https://doi.org/10.7717/peerj.11413'], MOULD: Source = ['A cast beside its print', 'https://www.eurekalert.org/multimedia/948657'], WIKI: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Coelurosauravus'];
const CURRIE: Source = ['Currie, 1981', 'https://wiredspace.wits.ac.za/handle/10539/16296'], STONES: Source = ['Wings, 2007', 'https://app.pan.pl/article/item/app52-001.html'], GATOR: Source = ['Uriona and others, 2019', 'https://doi.org/10.1093/iob/oby008'], NORTH: Source = ['Ketchum and Barrett, 2004', 'https://doi.org/10.1139/e03-084'], THADEO: Source = ['Study of Thadeosaurus, 2025', 'https://doi.org/10.1002/spp2.70008'], SCAN: Source = ['Scan of a stone, 2020', 'https://rst2020-lyon.sciencesconf.org/359433/Buffaetal_Thadeosaurus.pdf'];
const fossil = (text: string, source: Source, about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: Source, about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

/** How long the death takes, how long the years last, and when in the workshop the stone splits, the rubber is poured, it is peeled off, and it lies ready. In seconds. */
export const DYING = 15, YEARS = 26, STRIKES = [1.3, 2.3, 3.3], SPLIT = 3.3, POUR = 8.2, PEEL = 12.4, READY = 17;
const AGE = 256;

export interface Grave {
  name: string; /** Said in the game as it dies, by the share of that time that has passed. */ dying: [number, string][]; /** How the years begin. */ still: string; /** When and how it was found. */ found: [string, string]; /** Said of the two halves of the stone, and of the cast. */ print: string; cast: string;
  note: Note; notes: Note[]; place: string; proof: Source; measure(cm: number): string; fades: string; truth: Truth[];
}
const STONE: Note = { text: 'Mud settles over a body. As it rots, lime hardens round it under about ten centimeters of mud, and closes it into a lump.', evidence: 'inferred', source: LAKE };
const PRINT: Note = { text: 'In most of these lumps the bones have weathered away. Their print is so fine that rubber poured into it shows every bone again.', evidence: 'fossil', source: THESIS };
const PLANTS = guess('How the woods looked. <i>Glossopteris</i>, seed ferns, conifers and a relative of the horsetails are known from these rocks, but not how tall they stood or how close to the water. There was no grass yet, and no flower.');
const AMPHIBIAN = likely('The large amphibian and the hunter with fangs. Only scraps of such animals are known from these rocks, so their shapes are those of relatives.', LAKE, 'riftamphibian');
const FLOOD = likely('The storm. The rocks suggest that floods of cold, muddy water after thunderstorms turned the lake over and killed what lived in it.', LAKE);
const END = guess('Your colors, your speed, and how you died.');
export const GRAVES: Record<Rift, Grave> = {
  coelurosauravus: {
    name: 'Coelurosauravus elivensis', dying: [[0, 'You glide over the cove for years. Then, in another storm, a gust takes you as you leap.'], [0.3, 'It carries you out, farther than any glide has ever taken you. There is no stem out here.'], [0.66, 'Your wings are made for air. The water does not let go of them.']],
    still: 'You sink out of the light. Down here there is no oxygen, and nobody who could pick you apart.', found: ['1907', 'In 1907 and 1908, Captain Colcanap of the French army collects lumps of stone in the south-west of Madagascar. You lie in one of them.'],
    print: 'The bones are gone. Every groove is the print of one, and the long ones held your wings.', cast: 'Rubber fills the print, and your bones stand up again. Count the rods: at least 29 on each side.',
    note: { text: 'Your body, your crest, and the rods of your wings, folded halfway. They ran out from low on your sides. The longest was almost as long as your body without the tail.', evidence: 'fossil', source: WING },
    notes: [PRINT, STONE, { text: 'All the fossils we know of from your kind were collected by Captain Colcanap. Exactly where he found them is not known.', evidence: 'fossil', source: WIKI }, { text: 'That a gust carried you out over the lake is our guess. Something brought an animal of the trees into its mud.', evidence: 'guess' }],
    place: 'The stone comes from the valley of the Sakamena river, in the south-west of Madagascar. The exact place is lost.', proof: ['A fossil and its cast', MOULD[1]], measure: (cm) => `A print, from an animal about ${cm} cm long with its tail`,
    fades: 'Your bones and the rods of your wings are known. The skin between the rods, the end of your tail and your colors are not, and fade to dots.',
    truth: [
      fossil('The rods: at least 29 on each side, a kind of bone that no other group of reptiles had.', WING, 'coelurosauravus'), likely('That skin was stretched between them, and that you glided well. It comes from the shape and size of the wing.', WING), likely('That your hands held the front edge of the wing to steer, as gliding lizards do today.', WING), fossil('The five hollow horns on each side of your crest.', HORNS), likely('That you lived in trees. Your curved claws and even limbs are those of a climber.', WIKI),
      guess('That you swung upright to land, and how far and fast you flew.'), guess('That you ate insects, and caught them in the air. No last meal is known, and no insect is known to us from these rocks.', 'riftflyer'), guess('That grown ones owned trees, and spread their crests at others.'), guess('The cove, and the three crossings.'), FLOOD, guess('That wind broke the forest on the same night, and that you crossed it from falling tree to falling tree.'), AMPHIBIAN, PLANTS, END,
    ],
  },
  hovasaurus: {
    name: 'Hovasaurus boulei', dying: [[0, 'You dive in this lake for years. Then another storm breaks over the hills, and it finds you far out, over the deep.'], [0.3, 'Cold mud pours along the bottom. The foul water rises, and there is no clear place left.'], [0.66, 'The stones that saved you once take you down.']],
    still: 'You come to rest on your belly, with your legs spread. Hundreds of your kind lie around you.', found: ['1925', 'In 1925, the fossil hunter Jean Piveteau collects more than 200 of these lumps, most of them, it seems, on a hill called Mount Eliva.'],
    print: 'The bones are gone, but not their print. Your head and most of your tail stuck out, and were lost.', cast: 'Rubber fills the print. Look between your ribs: those are the pebbles you swallowed.',
    note: { text: 'Your back, your ribs and your limbs, and a heap of pebbles in the belly. Head and tail are usually missing from these lumps, as they are here.', evidence: 'fossil', source: LAKE },
    notes: [PRINT, STONE, { text: 'You lie on your belly, as the others do that were studied at Mount Eliva.', evidence: 'fossil', source: LAKE }, { text: 'At that hill, at least 97 of every 100 animals are of your kind. Most likely the lake itself killed them: a flood of cold mud that turned it over, or poisonous algae.', evidence: 'inferred', source: LAKE }, { text: 'That you died in a second such night is our guess.', evidence: 'guess' }],
    place: 'The stone is a lump of grey siltstone and lime from Mount Eliva, a hill in the south-west of Madagascar.', proof: ['The study of the lake', LAKE[1]], measure: (cm) => `The back and limbs of an animal about ${cm} cm long`,
    fades: 'Your body, your limbs and your deep tail are known. No good skull of a grown one is, so your face fades to dots. So do your colors.',
    truth: [
      fossil('The pebbles in your belly.', CURRIE, 'hovasaurus'), likely('That they were ballast. It is the usual explanation. A review of such stones doubts that they weighed enough to matter much.', STONES), likely('That stones let you stay under for longer. Alligators that were given some dived for longer.', GATOR), guess('How many stones you needed, and that you could not get rid of them.'), fossil('Your tail: more than twice as long as the rest of you, and deep like an oar.', CURRIE), likely('That the young lived mostly in the water, and grown ones went on land more often.', CURRIE),
      guess('That you hunted shrimps and fish, and fell on shoals without a sound.', 'atherstonia'), likely('The dark, cold water below without any oxygen. The rocks show that the lake was deep and lay in layers.', LAKE), FLOOD, guess('That the water sorted itself into clear and foul places, and that you walked out along the bottom.'), AMPHIBIAN, likely('That your kind lived on. Bones from the time after the great dying at the end of the Permian were found in the far north of Madagascar.', NORTH), PLANTS, END,
    ],
  },
  thadeosaurus: {
    name: 'Thadeosaurus colcanapi', dying: [[0, 'You live on this shore for years, between the sun and the water.'], [0.28, 'Nobody knows how you came to lie in the lake. Perhaps it was like this: another storm, and a flood that came down through the woods.'], [0.66, 'The flood takes you with it.']],
    still: 'You sink where the lake is deep enough to be still, not far from the land you came from.', found: ['1907', 'In 1907 and 1908, Captain Colcanap of the French army collects lumps of stone in the south-west of Madagascar. You lie in one of them.'],
    print: 'The bones are gone. What is left is their print, down to the last joint of your toes.', cast: 'Rubber fills the print, and there you are: long toes, strong legs, and a tail that goes on and on.',
    note: { text: 'Your back, your limbs with their long toes, and your long tail. The bones still lie in their places.', evidence: 'fossil', source: THESIS },
    notes: [PRINT, STONE, { text: 'Your bones were not scattered, so the place where you lie cannot have been far from land.', evidence: 'inferred', source: THESIS }, { text: 'In one of these stones a scan found bone that is still there, deep inside where the split did not reach.', evidence: 'fossil', source: SCAN }, { text: 'How you came to be buried is not known. The flood is our guess.', evidence: 'guess' }],
    place: 'The stone comes from the valley of the Sakamena river, in the south-west of Madagascar. It may be from the same place as those of <i>Coelurosauravus</i>, but nobody wrote down where that was.', proof: ['The thesis on these fossils', THESIS[1]], measure: (cm) => `A print, from an animal about ${cm} cm long`,
    fades: 'Your body, your limbs and your long tail are known. Your face is that of relatives, so it fades to dots. So do your colors.',
    truth: [
      fossil('Your long toes, your strong legs, and your tail, about two thirds of your length.', THADEO, 'thadeosaurus'), fossil('That your kind lived here at all ages. Twelve skeletons are surely yours, from young to fully grown.', THADEO), likely('That you lived close to the shore or by a river. Whether you were a land animal or partly a swimmer is not settled.', THADEO), guess('That you got away from each hunter into the world of the other. It is why we put you on both sides of the waterline.'),
      guess('That you warmed up in the sun, as lizards do.'), guess('That you ate insects, and dead fish from the beach. No last meal is known.', 'atherstonia'), FLOOD, guess('The silver beach: that the dead were washed ashore, and who came to eat them.'), AMPHIBIAN, guess('That insects like these lived here. We found none listed from these rocks.', 'riftbug'), PLANTS, END,
    ],
  },
};
export const epochs = (id: Rift): [number, string][] => [[0, GRAVES[id].still], [0.2, 'Mud rains down for season after season. As you rot, lime hardens in the mud around you, and closes you into a lump of stone.'], [0.42, 'The land breaks out of a great southern continent, and becomes an island.'], [0.58, 'The layers above you wear away. Rain gets into the stone and eats your bones. The space they filled stays open.'], [0.74, GRAVES[id].found[1]]];
export const epoch = (id: Rift, part: number): string => epochs(id).filter(([at]) => at <= part).pop()![1];
export const date = (id: Rift, part: number): string => (part > 0.97 ? 'Today' : part >= 0.74 ? GRAVES[id].found[0] : `${Math.max(1, Math.round(AGE * (1 - smooth(0.24, 0.76, clamp(part)))))} million years ago`);
/** What is said in the workshop, by the second at which it appears. */
export const workshop = (id: Rift): [number, string][] => [[0, 'A lump like this looks like any other stone. A few blows along its edge split it.'], [SPLIT + 0.9, GRAVES[id].print], [POUR, 'To see you as you were, liquid rubber is poured into the print. It runs into every groove.'], [PEEL, 'When it has set, it is peeled off.'], [PEEL + 2.4, GRAVES[id].cast]];
