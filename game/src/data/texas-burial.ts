import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the red mudstone of Craddock teaches, and the years between the last pool and today. No graphics here. */
const DIG: [string, string] = ['Report from the dig, 2015', 'https://www.texasobserver.org/big-dig/'], CARVED: [string, string] = ['Bakker and others, meeting abstract, 2013', 'https://studio.m-anage.com/gsa/2013SC/webprogram/Paper217245.html'], BURROWS: [string, string] = ['Zoehfeld and others, meeting abstract, 2013', 'https://studio.m-anage.com/gsa/2013AM/webprogram/Paper228458.html'], RIVERS: [string, string] = ['Beck and others, 2016', 'https://www.app.pan.pl/archive/published/app61/app001262014.pdf'], LIVES: [string, string] = ['Study of how Dimetrodon grew, 2026', 'https://doi.org/10.1038/s41598-026-52199-y'], SAIL: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Dimetrodon'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type Pool = 'dimetrodon';
export const TEXAS_AGE = 280e6, FIND = 0.8;
const FIRST: Record<Pool, string> = { dimetrodon: 'The flood runs off. Your bones lie scattered in the bed of the river, among teeth that others lost over you.' };
const LAST: Record<Pool, [string, string]> = { dimetrodon: ['1909', 'In 1909, collectors from Chicago find hillsides near Seymour, Texas, that are packed with bones. A century later, others take this old river bed apart layer by layer.'] };
export const texasEpochs = (id: Pool): [number, string][] => [[0, FIRST[id]], [0.17, 'The river leaves its bed for a new one. Season after season, the old one fills up with mud.'], [0.34, 'Under the weight of younger layers the mud turns to red stone. Iron in it has rusted, and keeps the color of a dry land.'], [0.5, 'The land that will be Texas drifts north, away from the equator.'], [0.66, 'The layers above are worn away. Rain cuts gullies into the soft red stone, and bones come to light.'], [FIND, LAST[id][1]]];
export const texasEpoch = (id: Pool) => (part: number): string => texasEpochs(id).filter(([at]) => at <= part).pop()![1];
export const texasDate = (id: Pool) => (part: number): string => (part >= 0.97 ? 'Today' : part >= FIND ? LAST[id][0] : `${Math.max(1, Math.round((TEXAS_AGE * (1 - smooth(0, FIND + 0.02, clamp(part)))) / 1e6))} million years ago`);

/** The dead animal, before the river comes back, by the share of that time that has passed. */
export const TEXAS_LYING: Record<Pool, [number, string][]> = { dimetrodon: [[0, 'You rule the last pool for years. Then, at the end of another dry season, you lie down beside it and do not get up.'], [0.26, 'The smell carries far over the plain.'], [0.46, 'One of your own kind has come to feed. It loses teeth while it pulls at you, as you always did.'], [0.84, 'Far away in the hills it begins to rain.']] };

const SETTING: Note = { text: 'The bed is a trough of mudstone about 200 metres long, 35 metres wide and 3 metres deep. It filled up in many layers, one on top of the other, and the soils around it cracked in dry seasons.', evidence: 'fossil', source: CARVED };
export const TEXAS_NOTES: Record<Pool, Note[]> = { dimetrodon: [
  { text: 'Your kind is the most common animal in many digs here. Nearly complete skeletons are rare. Most bones lie apart.', evidence: 'fossil', source: DIG },
  { text: 'Nearly half of the larger bones of prey bear deep tooth marks, most of them where big muscles were attached.', evidence: 'fossil', source: CARVED },
  { text: 'Teeth that your kind lost while feeding lie in or near the old ponds, and not on what was dry land.', evidence: 'fossil', source: DIG }, SETTING,
  { text: 'That one of your own kind fed on you, and that a flood carried your bones apart, is our guess.', evidence: 'guess' },
] };
export const TEXAS_REMAINS: Record<Pool, { name: string; note: Note }> = { dimetrodon: { name: 'Dimetrodon', note: { text: 'Your skull and lower jaw, a row of your backbone with its long spines, a foot, and teeth that fell out while others fed.', evidence: 'fossil', source: DIG } } };
export const TEXAS_PLACE: Record<Pool, string> = { dimetrodon: 'The rock is a red mudstone from a ranch near Seymour in Texas, today a dry scrubland of low red hills.' };
export const TEXAS_PROOF: Record<Pool, [string, string]> = { dimetrodon: ['The report from the dig', DIG[1]] };

const PLANTS = guess('Which plants stood at this very spot. Seed plants with fern-like leaves, among them <i>Comia</i>, and conifers are known from rocks of this age in the region. There was no grass yet, and no flower.');
export const TEXAS_TRUTH: Record<Pool, Truth[]> = { dimetrodon: [
  fossil('Your shape: long spines on your back, two kinds of teeth, and a deep, narrow skull.', SAIL, 'dimetrodon'),
  likely('That you were no dinosaur, but a distant relative of the line that led to mammals, and so to us.', SAIL),
  likely('That your sail was there to be seen. It was long taken for a radiator that warmed you in the morning. Newer studies find that less likely.', SAIL),
  guess('How two rivals used their sails. Standing side-on and keeping still is made up.'),
  fossil('That your kind lived here at all sizes. Even bones of tiny hatchlings have been found.', DIG),
  guess('That hatchlings crept up on insects while giants walked by, and that grown ones ate their young.'),
  fossil('<i>Diplocaulus</i> dug itself into the mud, and your kind bit off what stuck out.', BURROWS, 'diplocaulus'),
  guess('That you could pull it out. The people who found the burrows think that the bodies stayed stuck.', 'diplocaulus'),
  guess('That you bit <i>Eryops</i>, let go and followed it. No fossil shows how you hunted large prey.', 'eryops'),
  likely('That you ate river sharks. Their chewed skulls lie in the old ponds.', DIG, 'orthacanthus'),
  guess('That you stood in the first flood to snatch them as they passed.'),
  likely('The river that dried out in some seasons. How fast, and that only one pool was left, is ours.', RIVERS),
  fossil('How fast you grew is known from slices of bones. The few minutes here are ours.', LIVES), PLANTS,
  guess('That no insect sang. None is known to have done so this early, so you only hear wings.'),
  guess('Your colors, your speed, and your end.'),
] };
