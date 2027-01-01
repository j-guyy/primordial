import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the black mud off Cleveland does to each animal that is played there, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const LENGTH: Source = ['Engelman, 2023', 'https://www.mdpi.com/1424-2818/15/3/318'], JAWS: Source = ['Engelman and others, 2025', 'https://doi.org/10.1002/ar.70075'], BACK: Source = ['Johanson and others, 2019', 'https://doi.org/10.26879/872'], SURVEY: Source = ['Ohio Geological Survey, 2025', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF35_Dunkleosteus_Peter_2025.pdf'], CITY: Source = ['Cleveland Historical', 'https://clevelandhistorical.org/items/show/728'], MUSEUM: Source = ['Cleveland Museum of Natural History', 'https://dev.cmnh.org/dunkjaws'];
const TAIL: Source = ['Ferrón and others, 2017', 'https://doi.org/10.7717/peerj.4081'], CRISIS: Source = ['Sallan and Coates, 2010', 'https://doi.org/10.1073/pnas.0914000107'], CLADO: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Cladoselache'], KIN: Source = ['Klug and others, 2023', 'https://doi.org/10.1186/s13358-023-00266-6'], OLDEST: Source = ['Miller and others, 2003', 'https://doi.org/10.1038/nature02001'], LUMP: Source = ['Open Access Government, 2025', 'https://www.openaccessgovernment.org/article/cladoselache-a-puzzling-ancient-shark-like-fish/202090/'], SULFUR: Source = ['Geological Society of America, 2016', 'https://studio.m-anage.com/gsa/2016AM/webprogram/Paper286018.html'], SIEVE: Source = ['Coatham and others, 2020', 'https://doi.org/10.1098/rsos.200272'];
/** The story of one fossil. */
export interface Burial { title: string; /** What is said of the life itself, after the meals and deaths. */ done: string; first: string; then: string; epochs: [number, string][]; splitting: [number, string][]; remains: { name: string; note: Note }; notes: Note[]; fades: string; truth: Truth[] }
/** Seconds: the last swim, the years, and when the words come up beside the open slab. */
export const SINK = 15, YEARS = 24, TOLD = 6.8, SHALE_AGE = 361;
export const dateText = (part: number): string => (part >= 0.86 ? 'Today' : part < 0.2 ? 'The first weeks' : part > 0.7 ? 'The last ice age' : `${Math.max(1, Math.round(SHALE_AGE * (1 - smooth(0.46, 0.72, clamp(part)))))} million years ago`);

const CRASH: [number, string] = [0.2, 'Far above you, life in this sea goes wrong. Within a few million years the armored fish are gone, all of them, everywhere on Earth.'], ICE: [number, string] = [0.7, 'Ice sheets grind over Ohio, and melt away again. New rivers cut into the black rock.'];
const PLACE_NOTES: Note[] = [
  { text: 'At the end of the Devonian, groups of fish that had ruled the seas were lost or nearly so, armored fish among them. Relatives of sharks and ray-finned fish, rare until then, spread afterward.', evidence: 'fossil', source: CRISIS },
  { text: 'Traces of bacteria that live on light and hydrogen sulfide run through this shale. They show that water without oxygen reached up to where there was still light.', evidence: 'fossil', source: SULFUR },
];
export const PLACE = 'The rock is the Cleveland Shale of Ohio. A collector, Jay Terrell, found the first <i>Dunkleosteus</i> in the cliffs of Lake Erie in 1867.', PLACE_SOURCE: Source = SURVEY;
const LAY: Truth = { text: 'How long you lay there before the mud covered you, and your place in the rock.', evidence: 'guess' }, DEAD: Truth = { text: 'That the dead water reached so high, with so sharp an edge, and that animals dived into it on one breath.', evidence: 'guess' };
/** By the animal that is played. What happens at which point of the years is the same for both, so that the pictures fit. */
export const BURIALS: Record<string, Burial> = {
  dunkleosteus: {
    title: 'Your fossil, and the half that is missing', done: 'and brought down an animal larger than yourself', first: 'You have eaten for weeks to come. But you are old, and the water below is still.', then: 'The black water takes you in. No hunter follows you down here, and no crab or worm waits at the bottom.',
    epochs: [[0, 'Your gristle and your flesh rot away. What is left is bone, and all of your bone is in front: the armor, and the blades of your jaws.'], CRASH, [0.46, 'Black mud piles up, in layers thinner than paper. Under their weight it turns to shale, and your armor cracks.'], ICE, [0.86, 'Rocky River, Cleveland, Ohio. In 1928 a museum crew cut armor like yours out of a cliff here.']],
    splitting: [[0, '<b>A cliff of black shale</b> It splits into sheets, and now and then a sheet has bone in it.'], [2.4, '<b>Plates as thick as a board</b> The head, the jaws, the armor of the chest. And behind them, nothing.'], [TOLD, '']],
    remains: { name: 'Dunkleosteus terrelli', note: { text: 'Almost everything known of your kind is armor from the head and the front of the body, often broken apart. The rest of you is rebuilt from relatives and from fish of today.', evidence: 'fossil', source: SURVEY } },
    notes: [{ text: 'One young one from a cliff at Rocky River kept eighteen joints of its back in a row. It is the longest piece of the spine known.', evidence: 'fossil', source: BACK }, { text: 'In 1928 workers of the Cleveland museum found great armor in the valley of the Rocky River. In the 1960s the digging of a highway brought up many more fossils.', evidence: 'fossil', source: CITY }, ...PLACE_NOTES],
    fades: 'Your armor, your jaws and a piece of your back are known. All of you behind the armor goes, and so do your colors.',
    truth: [
      { text: 'The blades and fangs of your jaws, made of bone. You had no teeth.', evidence: 'fossil', source: JAWS, about: 'dunkleosteus' },
      { text: 'Your length. Older books give up to 9 m. A newer study, which compares heads with bodies, says about 3.4 m for most, and about 4.1 m for the largest.', evidence: 'inferred', source: LENGTH },
      { text: 'That you bit, and did not suck your prey in. An older idea had you suck it in by opening your jaws very fast. The newest study of your jaws doubts it.', evidence: 'inferred', source: JAWS },
      { text: 'That your fangs could break armor only once you were nearly half the size of a grown one.', evidence: 'inferred', source: MUSEUM },
      { text: 'Your tail, shaped like that of a fast shark. Traces of stiff fin rays fit it.', evidence: 'inferred', source: TAIL },
      { text: 'That <i>Titanichthys</i> sieved its food, as its weak jaws suggest.', evidence: 'inferred', source: SIEVE, about: 'titanichthys' },
      { text: 'That you hunted it. So is the way you tore at it while it sank, and the sharks that came to steal.', evidence: 'guess' },
      { text: 'What you ate at any size. No meal has been found inside your kind.', evidence: 'guess' }, DEAD,
      { text: 'How you died.', evidence: 'guess' }, LAY,
    ],
  },
  cladoselache: {
    title: 'Your fossil, down to the skin', done: 'and fed on the great ball', first: 'You have never been so full. The others follow the ball away, and you let yourself glide.', then: 'The black water closes over you. Down here nothing will ever touch you.',
    epochs: [[0, 'Nothing down here breathes, so nothing comes to eat you. Your skin stays on, and your last meal stays inside.'], CRASH, [0.46, 'A lump of hard stone grows round you in the mud. Everything beside it is pressed thin as paper. You are not.'], ICE, [0.86, 'Cleveland, Ohio. In the 1880s collectors pulled stone lumps with your kind inside from the banks of streams.']],
    splitting: [[0, '<b>A lump of ironstone from the shale</b> Something in the mud made it grow. Often that was a body.'], [2.4, '<b>Skin, fins, muscle</b> Gristle hardly ever lasts. Here it did.'], [TOLD, '']],
    remains: { name: 'Cladoselache', note: { text: 'The best fossils of your kind show traces of skin, muscle and even organs, which hardly any other fish of your age has left.', evidence: 'fossil', source: CLADO } },
    notes: [{ text: 'Such bodies lie in lumps of ironstone in the black shale around Cleveland. They keep hard parts such as teeth, and soft ones such as gristle and muscle.', evidence: 'fossil', source: LUMP }, { text: 'Many have their last meals inside. Most are small ray-finned fish, and some of those went in tail first.', evidence: 'fossil', source: CLADO }, ...PLACE_NOTES],
    fades: 'Your outline, your skin, your fins, your teeth and your meals are known. Only your colors go.',
    truth: [
      { text: 'Your slender body, your long arm fins, and your tail like a new moon.', evidence: 'fossil', source: CLADO, about: 'cladoselache' },
      { text: 'That you caught small fish from behind. Some lay tail first in the stomachs of your kind.', evidence: 'inferred', source: CLADO, about: 'kentuckia' },
      { text: '<i>Concavicaris</i> as food. It was found in stomachs too.', evidence: 'fossil', source: CLADO, about: 'concavicaris' },
      { text: 'What you are. You were long called the oldest shark. Newer studies place you nearer to the chimaeras, or rat fish, and the question is still debated.', evidence: 'inferred', source: KIN },
      { text: 'That you were not the first. A relative of sharks from Canada, <i>Doliodus</i>, is nearly 50 million years older.', evidence: 'fossil', source: OLDEST },
      { text: 'A riddle: the claspers by which male sharks are known were never found in your kind. Perhaps every good fossil is a female. Nobody knows.', evidence: 'fossil', source: LUMP },
      { text: 'That you circled schools to pack them, and fed on great balls with others of your kind.', evidence: 'guess' },
      { text: 'The giants that burst up from below. No <i>Cladoselache</i> was found inside a <i>Dunkleosteus</i>.', evidence: 'guess', about: 'dunkleosteus' }, DEAD,
      { text: 'How you died.', evidence: 'guess' }, LAY,
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id].epochs.filter(([at]) => at <= part).pop()![1];
