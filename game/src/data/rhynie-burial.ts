import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the hot springs of Rhynie do to an animal, how it was found, and what was real of the life, for each of the three that can be played. No graphics here. */
type Source = [string, string];
const TRIALS: Source = ['Channing and Edwards, 2003', 'https://doi.org/10.1017/S0263593300000845'], SPRINGS: Source = ['Channing, 2018', 'https://doi.org/10.1098/rstb.2016.0490'], FOUND: Source = ['Edwards, Kenrick and Dolan, 2018', 'https://doi.org/10.1098/rstb.2016.0489'], REVIEW: Source = ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'], LUNGS: Source = ['Kamenz and others, 2008', 'https://doi.org/10.1098/rsbl.2007.0597'], SKIN: Source = ['Long and others, 2024', 'https://doi.org/10.1016/j.asd.2024.101392'], STRAW: Source = ['University of Aberdeen', 'https://www.abdn.ac.uk/rhynie/trig.htm'], WAFER: Source = ['Strullu-Derrien and others, 2023', 'https://doi.org/10.1016/j.isci.2023.107338'], GAIT: Source = ['Garwood and Dunlop, 2014', 'https://doi.org/10.1666/13-088'];
const TAIL: Source = ['University of Aberdeen', 'https://www.abdn.ac.uk/rhynie/collembolan.htm'], SPRING: Source = ['Whalley and Jarzembowski, 1981', 'https://doi.org/10.1038/291317a0'], LANDS: Source = ['Ortega-Jimenez and others, 2022', 'https://doi.org/10.1073/pnas.2211283119'], FANG: Source = ['University of Aberdeen', 'https://www.abdn.ac.uk/rhynie/centipede.htm'], FAUNA: Source = ['Anderson and Trewin, 2003', 'https://doi.org/10.1111/1475-4983.00308'], WINDY: Source = ['Fayers and Trewin, 2003', 'https://doi.org/10.1017/S0263593300000729'];
/** How long the last shelter, the years and the light through the stone last, in seconds. */
export const SHELTER = 9, YEARS = 25, LIGHT = 23;
/** Years ago: 407.1, give or take 2.2 million, is the date that the newest papers print. */
export const AGE = 407;

/** One of the places where the light stops on its way through the stone, by the second: when it leaves the last one and when it is there; and from how near one looks. */
export interface Stop { what: string; from: number; there: number; near: number }
/** The end of one kind of animal. `lie` in its life plays what `rest` says. */
export interface Burial {
  /** What is said in the last shelter, by the second. */ rest: [number, string][];
  /** What happens to the body, each with the point in the count (0 to 1) where it is shown. The last one begins when it is found. */ epochs: [number, string][]; /** The year of that. */ found: string;
  stops: Stop[]; /** Said while the stone is opened and held to the light, by the second at which it appears. */ showing: [number, string][];
  name: string; /** Where in the stone it lies, and what one sees, after its length. */ lies: string; /** What is said of the picture. */ fine: string; notes: Note[]; place: string; placeSource: Source;
  /** What goes when only the evidence is shown, and what was real of the life. */ fades: string; truth: Truth[];
}
/** The pace of the light is the same for all: three stops, and then one looks by oneself. */
const paced = (names: [string, number][]): Stop[] => names.map(([what, near], i) => ({ what, near, from: [10.4, 14, 17.9][i], there: [11.6, 15.2, 19.6][i] }));
const CHERT: [number, string] = [0.56, 'Deep under sand and mud, the silica slowly turns to a harder stone: chert.'], HARDENS: Note = { text: 'It takes months, not days, to turn a plant to stone, in water below about 45 °C.', evidence: 'inferred', source: SPRINGS };

const TARBID: Burial = {
  rest: [[0, 'You fold up in an empty stem, to shed your skin once more.'], [4.6, 'Outside, the water comes back, quietly. Nobody knows how animals like you died. This is our guess.']],
  epochs: [
    [0, 'The water stays. It has cooled, and it is full of dissolved silica. In living springs, the first of it settles in plants within a month.'],
    [0.2, 'After about a year the silica holds plants firm, down to single cells. How long an animal takes has not been measured.'],
    [0.4, 'Clear silica fills the stem, and you in it. Your lungs, your eyes and your hairs keep their shape.'],
    [0.56, 'Deep under sand and mud, the silica slowly turns to a harder stone: chert.'],
    [0.84, 'Dr William Mackie, a doctor from Elgin, sees odd, flinty stones in the field walls near Rhynie, in Scotland.'],
  ],
  found: '1912', stops: paced([['leg', 5.4], ['lung', 3.7], ['eye', 1.9]]),
  showing: [
    [0, '<b>A saw cuts the stone</b> The blade is a millimetre thick. That much is lost at every cut.'],
    [5.4, '<b>Then it is held to the light</b> Ground thinner and thinner, the dark stone lets the lamp through.'],
    [10.2, '<b>A leg</b> Cut across, it is a small ring. Round it are the cells of the stem that you hid in.'],
    [13.8, '<b>A book lung</b> Thin leaves with air between them, held apart by tiny pillars. It breathed on land, as spiders do.'],
    [17.7, '<b>Two eyes</b> The clear domes are lenses. They last saw light 407 million years ago.'], [LIGHT - 0.4, ''],
  ],
  name: 'Palaeocharinus', lies: 'in a stem cut across', fine: 'The slices are cut from the game’s own model, and the stem and the lungs are drawn after descriptions. They are not photographs of a real fossil.',
  notes: [
    { text: 'One trigonotarbid from Rhynie lies inside the straw of a decayed plant stem. Others are said to lie in empty spore cases.', evidence: 'fossil', source: STRAW },
    { text: 'Why they were in there is not known. Hiding from others, waiting for prey and shedding the skin have all been suggested.', evidence: 'inferred', source: STRAW },
    { text: 'In a hot spring of today, silica settled in plants within 30 days, and held them firm by day 330.', evidence: 'inferred', source: TRIALS },
    { text: 'It takes months, not days, to turn a plant to stone, in water below about 45 °C.', evidence: 'inferred', source: SPRINGS },
    { text: 'Slices for the microscope are ground to 30 or 40 thousandths of a millimetre. Thicker ones are clear enough to look down into, layer by layer.', evidence: 'fossil', source: WAFER },
  ],
  place: 'Mackie gathered loose blocks from walls and fields. The bed itself lies hidden under the fields, and was first dug up in October 1912.', placeSource: FOUND,
  fades: 'Your body is known down to its hairs and lungs, so nearly all of it stays. What goes is your colour, and the knobs and spikes in front of your eyes, whose exact place we chose.',
  truth: [
    { text: 'Your shield and its beak, your eyes with up to 15 lenses in each side group, your folding fangs, the paired claws on your feet, and hairs that get denser towards them.', evidence: 'fossil', source: REVIEW, about: 'palaeocharinus' },
    { text: 'Your two pairs of book lungs. Their leaves are held apart by pillars, as in spiders today, so you breathed air.', evidence: 'fossil', source: LUNGS },
    { text: 'Your thick skin of many-sided scales, with pores for wax.', evidence: 'fossil', source: SKIN },
    { text: 'How you walked. It was worked out from the joints of the legs, and from how spiders walk today.', evidence: 'inferred', source: GAIT },
    { text: 'That you hunted. Your fangs and mouth speak for it, but nobody has found a last meal.', evidence: 'inferred', source: REVIEW },
    { text: 'That you felt steps through a stem and dropped on your prey. You had sense organs for strain near the ends of your legs, but no fossil shows how you hunted.', evidence: 'guess' },
    { text: '<i>Crussolum</i> is real, but known only from pieces, found 700 metres away. That it hunted you, we made up.', evidence: 'guess', about: 'crussolum' },
    { text: 'How you died, and that you still shed your skin when fully grown.', evidence: 'guess' },
    { text: 'Your colours, the exact lengths of your legs, how you looked when young, and how fast you grew.', evidence: 'guess' },
  ],
};

const SPRINGTAIL: Burial = {
  rest: [[0, 'You settle into the slime at the edge of the pool, to shed your skin once more.'], [4.6, 'The water rises, quietly, and this time it stays. Nobody knows how animals like you died. This is our guess.']],
  epochs: [
    [0, 'The water covers the slime. It is full of dissolved silica. In living springs, the first of it settles in plants within a month.'],
    [0.2, 'Silica coats the threads of the slime, one by one, and hardens round you. How long an animal takes has not been measured.'],
    [0.4, 'Clear silica closes over the slime, and over you in it. You are whole, from your feelers to your fork.'],
    CHERT,
    [0.84, 'The dark stones of Rhynie hold more than plants. In 1926, four tiny heads in them are described: the first of your kind.'],
  ],
  found: '1926', stops: paced([['fork', 3.4], ['tube', 2.9], ['eye', 1.5]]),
  showing: [
    [0, '<b>The stone is broken up</b> Springtails turned up in small chips of it, looked through one by one.'],
    [5.4, '<b>A chip is held to the light</b> Where chert is thin, one can look right into it.'],
    [10.2, '<b>The fork</b> Folded under the belly. It snapped down and threw you into the air. Its two thin ends point forward.'],
    [13.8, '<b>The tube under your belly</b> Springtails today drink and hold on with theirs. In the fossils it is poorly kept.'],
    [17.7, '<b>The eyes</b> A few tiny lenses in a group, behind the feelers. There is another group on the other side.'], [LIGHT - 0.4, ''],
  ],
  name: 'Rhyniella', lies: 'in the slime of a pool, seen from the side in a chip of chert', fine: 'The picture is cut from the game’s own model, and the slime round it is drawn after descriptions. It is not a photograph of a real fossil.',
  notes: [
    { text: 'Your fossils come mostly from chert that formed in wet places, together with algae, threads of fungi, cyanobacteria and droppings.', evidence: 'fossil', source: TAIL },
    { text: 'The first four, described by Hirst and Maulik in 1926, were only heads. Later finds showed legs and the middle of the body.', evidence: 'fossil', source: TAIL },
    { text: 'A whole rear end with its leaping fork was first described in 1981.', evidence: 'fossil', source: SPRING },
    { text: 'Some thought that you were a modern springtail that had crept into a crack. But the stone closes all round you, so you are as old as it is.', evidence: 'fossil', source: TAIL },
    HARDENS,
  ],
  place: 'Small blocks of chert were broken into splinters to find you, and then looked at under a microscope.', placeSource: TAIL,
  fades: 'Your head, your legs and your rear end are known, so most of you stays. How long your fork and legs are is our choice. What goes is your colour, and your hairs, which we took from living springtails.',
  truth: [
    { text: 'Your heart-shaped head, feelers of four joints, a small group of simple eyes on each side, and one claw on each foot.', evidence: 'fossil', source: TAIL, about: 'rhyniella' },
    { text: 'The fork that you leapt with.', evidence: 'fossil', source: SPRING },
    { text: 'The tube under your belly. There is a trace of it in some fossils, but it is poorly kept.', evidence: 'fossil', source: REVIEW },
    { text: 'That you ate tiny fungi, spores and rot. Most springtails do today, and your jaws could grind.', evidence: 'inferred', source: REVIEW },
    { text: 'That you lived beside pools, and perhaps on top of them. Your fossils come mostly from wet places.', evidence: 'inferred', source: TAIL },
    { text: 'How you turned in the air and landed on your feet. Some springtails that live on water do so today.', evidence: 'inferred', source: LANDS },
    { text: 'How far you leapt. We chose that, as we chose the length of your fork.', evidence: 'guess' },
    { text: 'That <i>Palaeocharinus</i> and the centipede hunted you. Both were hunters, but nobody has found a last meal.', evidence: 'guess', about: 'palaeocharinus' },
    { text: 'How you died, your colours, your hairs, how large you were when young, and how fast you grew.', evidence: 'guess' },
  ],
};

const CENTIPEDE: Burial = {
  rest: [[0, 'You lie down among fallen stems, at the edge of a pool.'], [4.6, 'The water comes back, quietly. Nobody knows how animals like you died. This is our guess.']],
  epochs: [
    [0, 'You come apart. Water moves the pieces: a leg here, a feeler there. Soon nobody could tell that they belong together.'],
    [0.2, 'The water is full of dissolved silica. It coats each piece. How long that takes for an animal has not been measured.'],
    [0.4, 'Clear silica fills the gaps between the fallen stems. Hard skin keeps its shape in it, down to the bristles.'],
    CHERT,
    [0.84, 'Loose blocks in a field at Windyfield, 700 metres from Rhynie’s first chert, lead to a second one. A trench reaches it.'],
  ],
  found: '1997', stops: paced([['leg', 6.4], ['feeler', 4.2], ['fangs', 7.6]]),
  showing: [
    [0, '<b>A saw cuts the stone</b> The blade is a millimetre thick. Nobody knows which of your pieces it goes through.'],
    [5.4, '<b>Then it is held to the light</b> Ground thinner and thinner, the dark stone lets the lamp through.'],
    [10.2, '<b>Pieces of legs</b> Ridges run along them, toothed like a saw. Cut across, a leg has five sides.'],
    [13.8, '<b>The end of a feeler</b> It is two and a half millimetres long, with at least 21 rings, and bristles on each.'],
    [17.7, '<b>The fangs</b> Two strong claws on a split plate with spines. The rest of you was never found together.'], [LIGHT - 0.4, ''],
  ],
  name: 'Crussolum', lies: 'in pieces among fallen stems', fine: 'The fangs are cut from the game’s own model. The leg, the feeler and the stone round them are drawn after descriptions. They are not photographs of a real fossil.',
  notes: [
    { text: 'Only pieces of you are known: the ring with the fangs, the end of a feeler, joints of legs, and bits of arched skin.', evidence: 'fossil', source: FANG },
    { text: 'They were described in 2003, with many other animals with jointed legs from Windyfield.', evidence: 'fossil', source: FAUNA },
    { text: 'That you were about 35 mm long was worked out from the size of the pieces.', evidence: 'inferred', source: FANG },
    HARDENS,
  ],
  place: 'Loose blocks on the ground gave Windyfield away. Drilling and trenches reached the chert itself in 1997.', placeSource: WINDY,
  fades: 'Almost all of you goes. What stays is the fangs, the end of one feeler and three joints of one leg. We drew the rest from house centipedes of today.',
  truth: [
    { text: 'Your fangs, and the spines on the plate between them.', evidence: 'fossil', source: FANG, about: 'crussolum' },
    { text: 'The toothed ridges on your legs, and the many rings of your feelers.', evidence: 'fossil', source: FANG },
    { text: 'That you belong with the long-legged house centipedes. Your fangs closely match theirs.', evidence: 'inferred', source: FANG },
    { text: 'That you ran after prey in the open, and did not burrow. House centipedes live that way.', evidence: 'inferred', source: REVIEW },
    { text: 'That your bite was poisonous. All living centipedes have venom, but no gland of yours is known.', evidence: 'inferred', source: REVIEW },
    { text: 'Your 15 pairs of legs and your large eyes. Both come from living relatives.', evidence: 'inferred', source: REVIEW },
    { text: 'What you hunted. Springtails and relatives of spiders lived here, but nobody has found a last meal.', evidence: 'guess', about: 'rhyniella' },
    { text: 'How you died, your colours, how large you were when young, and how fast you grew.', evidence: 'guess' },
  ],
};

export type Buried = 'palaeocharinus' | 'rhyniella' | 'crussolum';
export const BURIALS: Record<Buried, Burial> = { palaeocharinus: TARBID, rhyniella: SPRINGTAIL, crussolum: CENTIPEDE };
export const burialOf = (id: string): Burial => BURIALS[id as Buried] ?? TARBID;
export const epoch = (b: Burial, part: number): string => b.epochs.filter(([at]) => at <= part).pop()![1];
export const dateText = (b: Burial, part: number): string => (part >= 0.84 ? b.found : part < 0.2 ? 'The first month' : part < 0.4 ? 'The first year' : `${Math.max(1, Math.round(AGE * (1 - smooth(0.5, 0.84, clamp(part)))))} million years ago`);
