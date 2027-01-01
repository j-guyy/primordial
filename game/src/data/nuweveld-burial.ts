import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the river silt of the Nuweveld teaches, and the years between the burrow and today. No graphics here. Checked in January 2027. */
const SPIRAL: [string, string] = ['Smith, 1987', 'https://doi.org/10.1016/0031-0182(87)90030-7'], HUDDLE: [string, string] = ['Smith and Evans, 1995', 'https://core.ac.uk/download/39674996.pdf'], NEST: [string, string] = ['Smith and others, 2021', 'https://doi.org/10.1016/j.palaeo.2021.110311'], DIG: [string, string] = ['Ray and Chinsamy, 2003', 'https://doi.org/10.1111/1475-4983.00292'], TUSK: [string, string] = ['Sullivan and others, 2003', 'https://doi.org/10.1098/rspb.2002.2189'], GORG: [string, string] = ['Bendel and others, 2023', 'https://doi.org/10.7717/peerj.15378'], CYNO: [string, string] = ['Botha and others, 2007', 'https://zenodo.org/record/5429120'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type Digger = 'diictodon';
export const NUWEVELD_AGE = 257e6, FIND = 0.8;
const EPOCHS: [number, string][] = [[0, 'Silt fills your home from the door to the last chamber. You lie in it as you went to sleep.'], [0.12, 'Above you the river moves on across the plain. Others of your kind dig new doors into the new ground.'], [0.26, 'About five million years later comes the greatest of all dyings. A few burrowers live through it. One of them is a cousin of yours, <i>Lystrosaurus</i>.'], [0.46, 'The silt in your tunnel turns to stone, a little harder than the stone round it.'], [0.64, 'The great southern continent breaks apart. Rain and wind wear the land down into steep steps.'], [FIND, 'In the Karoo of South Africa, twisted casts of stone stick out of the slopes. In the 1980s, researchers find out who dug them: animals like you still lie inside.']];
export const nuweveldEpoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const nuweveldDate = (part: number): string => (part >= 0.97 ? 'Today' : part >= FIND ? 'The 1980s' : `${Math.max(1, Math.round((NUWEVELD_AGE * (1 - smooth(0, FIND + 0.02, clamp(part)))) / 1e6))} million years ago`);
/** The last evening, by the share of that time that has passed. */
export const DIICTODON_LYING: [number, string][] = [[0, 'The water goes down. You dig your home clean again, and your young grow up and dig homes of their own.'], [0.2, 'Years later, at the end of a hot day, you walk down into the cool once more.'], [0.45, 'You turn round in your chamber, and curl up.'], [0.64, 'You sleep. You do not wake up again.'], [0.85, 'Far away, above the ground, it begins to rain.']];

export const DIICTODON_NOTES: Note[] = [
  { text: 'Skeletons of your kind lie curled up inside casts of burrows. So it is known who dug them.', evidence: 'fossil', source: SPIRAL },
  { text: 'A cast forms when silt fills an empty tunnel and turns to stone. Nothing could pull the body apart in there, so its bones stayed together.', evidence: 'inferred', source: SPIRAL },
  { text: 'They may have gone down there mostly to get away from heat and cold. Some end chambers also held newborn young.', evidence: 'inferred', source: NEST },
  { text: 'How they died is not known. That you died asleep, and that a flood filled your burrow afterwards, is our guess.', evidence: 'guess' },
];
export const NUWEVELD_REMAINS: Record<Digger, { name: string; note: Note }> = { diictodon: { name: 'Diictodon', note: { text: 'Your whole skeleton, curled up, in the stone that fills the end of your burrow. Skeletons like this were found in burrows near this farm.', evidence: 'fossil', source: HUDDLE } } };
export const NUWEVELD_PLACE = 'The rock is a grey-green and brown mudstone, like that of the slopes below the Nuweveld mountains in South Africa.', NUWEVELD_PROOF: [string, string] = ['The study that showed who dug the burrows', SPIRAL[1]];

export const NUWEVELD_TRUTH: Record<Digger, Truth[]> = { diictodon: [
  fossil('You. Within a hundred meters on this river bank lay ten young ones of your kind.', HUDDLE, 'diictodon'),
  fossil('The burrow: one door, a tunnel that slants down, and a wider chamber at its end.', SPIRAL),
  guess('The bends of yours are your own work. Some real ones wound down like a corkscrew. Side tunnels, and a second way out, have not been found.'),
  likely('That you dug it yourself. Your arms were short and strong, and your hands broad.', DIG),
  likely('That many burrows stood close together and did not join.', DIG),
  likely('That the chamber kept you cool by day and warm at night. The finders think that this is what burrows were mainly for.', NEST),
  fossil('The newborn young. In one end chamber, a grown one lay with the arm bone of a newborn. In another place, a tusked skull lay on the skull of a baby. Both come from other farms.', NEST),
  likely('That those with tusks were males, and that fathers helped with the young. The finders put it forward as a possibility.', NEST),
  likely('Not every grown one had tusks. They seem to have been a mark of one sex, and not a tool for digging.', TUSK),
  guess('That you carried your young out of a flood, and stopped the door with earth.'),
  guess('That a parent scratched food free for you, and stood guard.'),
  guess('That you followed roots under the ground. What your kind ate is read from its beak. Roots and low plants would both fit.'),
  fossil('<i>Gorgonops</i>. It lived at this time. The skeleton that ours is made from was found near Fraserburg, not on this farm.', GORG, 'gorgonops'),
  guess('That it listened for you from above, and dug at your door.', 'gorgonops'),
  fossil('<i>Charassognathus</i>, one of the oldest known cynodonts, the branch that leads to us. It is known from one skull and a few bones.', CYNO, 'charassognathus'),
  guess('That it hunted newborn <i>Diictodon</i>.', 'charassognathus'),
  likely('The wide plain with a winding river, and a lake that shrank in dry years.', HUDDLE),
  guess('Your colors, your bare skin, your speed, and your end.'),
] };
