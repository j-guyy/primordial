import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the hot springs of Rhynie do to an animal in a hollow stem, how it was found, and what was real of the life. No graphics here. */
type Source = [string, string];
const TRIALS: Source = ['Channing and Edwards, 2003', 'https://doi.org/10.1017/S0263593300000845'], SPRINGS: Source = ['Channing, 2018', 'https://doi.org/10.1098/rstb.2016.0490'], FOUND: Source = ['Edwards, Kenrick and Dolan, 2018', 'https://doi.org/10.1098/rstb.2016.0489'], REVIEW: Source = ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'], LUNGS: Source = ['Kamenz and others, 2008', 'https://doi.org/10.1098/rsbl.2007.0597'], SKIN: Source = ['Long and others, 2024', 'https://doi.org/10.1016/j.asd.2024.101392'], STRAW: Source = ['University of Aberdeen', 'https://www.abdn.ac.uk/rhynie/trig.htm'], WAFER: Source = ['Strullu-Derrien and others, 2023', 'https://doi.org/10.1016/j.isci.2023.107338'], GAIT: Source = ['Garwood and Dunlop, 2014', 'https://doi.org/10.1666/13-088'];
/** How long the last shelter, the years and the light through the stone last, in seconds. */
export const SHELTER = 9, YEARS = 25, LIGHT = 23;
/** Years ago: 407.1, give or take 2.2 million, is the date that the newest papers print. */
export const AGE = 407;
/** What is said in the shelter, by the second. */
export const REST: [number, string][] = [[0, 'You fold up in an empty stem, to shed your skin once more.'], [4.6, 'Outside, the water comes back, quietly. Nobody knows how animals like you died. This is our guess.']];
/** What happens to the body and the stem, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, 'The water stays. It has cooled, and it is full of dissolved silica. In living springs, the first of it settles in plants within a month.'],
  [0.2, 'After about a year the silica holds plants firm, down to single cells. How long an animal takes has not been measured.'],
  [0.4, 'Clear silica fills the stem, and you in it. Your lungs, your eyes and your hairs keep their shape.'],
  [0.56, 'Deep under sand and mud, the silica slowly turns to a harder stone: chert.'],
  [0.84, 'Dr William Mackie, a doctor from Elgin, sees odd, flinty stones in the field walls near Rhynie, in Scotland.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.84 ? '1912' : part < 0.2 ? 'The first month' : part < 0.4 ? 'The first year' : `${Math.max(1, Math.round(AGE * (1 - smooth(0.5, 0.84, clamp(part)))))} million years ago`);

/** Where the light stops on its way through the stone, by the second: when it leaves the last one and when it is there; and from how near one looks. */
export const STOPS: { what: 'leg' | 'lung' | 'eye'; from: number; there: number; near: number }[] = [{ what: 'leg', from: 10.4, there: 11.6, near: 5.4 }, { what: 'lung', from: 14, there: 15.2, near: 3.7 }, { what: 'eye', from: 17.9, there: 19.6, near: 1.9 }];
/** Said while the stone is cut and held to the light, by the second at which it appears. */
export const SHOWING: [number, string][] = [
  [0, '<b>A saw cuts the stone</b> The blade is a millimetre thick. That much is lost at every cut.'],
  [5.4, '<b>Then it is held to the light</b> Ground thinner and thinner, the dark stone lets the lamp through.'],
  [10.2, '<b>A leg</b> Cut across, it is a small ring. Round it are the cells of the stem that you hid in.'],
  [13.8, '<b>A book lung</b> Thin leaves with air between them, held apart by tiny pillars. It breathed on land, as spiders do.'],
  [17.7, '<b>Two eyes</b> The clear domes are lenses. They last saw light 407 million years ago.'], [LIGHT - 0.4, ''],
];

export const REMAINS = { name: 'Palaeocharinus', note: { text: 'One trigonotarbid from Rhynie lies inside the straw of a decayed plant stem. Others are said to lie in empty spore cases.', evidence: 'fossil', source: STRAW } as Note };
export const NOTES: Note[] = [
  { text: 'Why they were in there is not known. Hiding from others, waiting for prey and shedding the skin have all been suggested.', evidence: 'inferred', source: STRAW },
  { text: 'In a hot spring of today, silica settled in plants within 30 days, and held them firm by day 330.', evidence: 'inferred', source: TRIALS },
  { text: 'It takes months, not days, to turn a plant to stone, in water below about 45 °C.', evidence: 'inferred', source: SPRINGS },
  { text: 'Slices for the microscope are ground to 30 or 40 thousandths of a millimetre. Thicker ones are clear enough to look down into, layer by layer.', evidence: 'fossil', source: WAFER },
];
export const PLACE = 'Mackie gathered loose blocks from walls and fields. The bed itself lies hidden under the fields, and was first dug up in October 1912.';
export const PLACE_SOURCE = FOUND;

export const TARBID_FADES = 'Your body is known down to its hairs and lungs, so nearly all of it stays. What goes is your colour, and the knobs and spikes in front of your eyes, whose exact place we chose.';
export const TARBID_TRUTH: Truth[] = [
  { text: 'Your shield and its beak, your eyes with up to 15 lenses in each side group, your folding fangs, the paired claws on your feet, and hairs that get denser towards them.', evidence: 'fossil', source: REVIEW, about: 'palaeocharinus' },
  { text: 'Your two pairs of book lungs. Their leaves are held apart by pillars, as in spiders today, so you breathed air.', evidence: 'fossil', source: LUNGS },
  { text: 'Your thick skin of many-sided scales, with pores for wax.', evidence: 'fossil', source: SKIN },
  { text: 'How you walked. It was worked out from the joints of the legs, and from how spiders walk today.', evidence: 'inferred', source: GAIT },
  { text: 'That you hunted. Your fangs and mouth speak for it, but nobody has found a last meal.', evidence: 'inferred', source: REVIEW },
  { text: 'That you felt steps through a stem and dropped on your prey. You had sense organs for strain near the ends of your legs, but no fossil shows how you hunted.', evidence: 'guess' },
  { text: '<i>Crussolum</i> is real, but known only from pieces, found 700 metres away. That it hunted you, we made up.', evidence: 'guess', about: 'crussolum' },
  { text: 'How you died, and that you still shed your skin when fully grown.', evidence: 'guess' },
  { text: 'Your colours, the exact lengths of your legs, how you looked when young, and how fast you grew.', evidence: 'guess' },
];
