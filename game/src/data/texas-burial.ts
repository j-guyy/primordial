import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the red mudstone of Craddock teaches, and the years between the last pool and today. No graphics here. */
const DIG: [string, string] = ['Report from the dig, 2015', 'https://www.texasobserver.org/big-dig/'], CARVED: [string, string] = ['Bakker and others, meeting abstract, 2013', 'https://studio.m-anage.com/gsa/2013SC/webprogram/Paper217245.html'], BURROWS: [string, string] = ['Zoehfeld and others, meeting abstract, 2013', 'https://studio.m-anage.com/gsa/2013AM/webprogram/Paper228458.html'], RIVERS: [string, string] = ['Beck and others, 2016', 'https://www.app.pan.pl/archive/published/app61/app001262014.pdf'], LIVES: [string, string] = ['Study of how Dimetrodon grew, 2026', 'https://doi.org/10.1038/s41598-026-52199-y'], SAIL: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Dimetrodon'];
const HORNS: [string, string] = ['Study of Diplocaulus, 2026', 'https://doi.org/10.1016/j.isci.2026.118471'], SHARK: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Orthacanthus'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type Pool = 'dimetrodon' | 'diplocaulus' | 'orthacanthus';
export const TEXAS_AGE = 280e6, FIND = 0.8;
const FIRST: Record<Pool, string> = { dimetrodon: 'The flood runs off. Your bones lie scattered in the bed of the river, among teeth that others lost over you.', diplocaulus: 'The flood runs over you, and mud fills your burrow to the top. You lie in it as you lay down, curled, with your snout raised.', orthacanthus: 'The flood takes your soft skeleton apart. Your skull is pressed into the mud, and the spine from behind it sinks like a stone.' };
const LAST: Record<Pool, [string, string]> = { dimetrodon: ['1909', 'In 1909, collectors from Chicago find hillsides near Seymour, Texas, that are packed with bones. A century later, others take this old river bed apart layer by layer.'], diplocaulus: ['2013', 'In 2013, diggers from Houston report eight of your kind from this old river bed, nearly complete. Seven lay one above another in the clay.'], orthacanthus: ['2016', 'In 2016, researchers saw spines like yours into thin slices, and count their layers under a microscope.'] };
export const texasEpochs = (id: Pool): [number, string][] => [[0, FIRST[id]], [0.17, 'The river leaves its bed for a new one. Season after season, the old one fills up with mud.'], [0.34, 'Under the weight of younger layers the mud turns to red stone. Iron in it has rusted, and keeps the color of a dry land.'], [0.5, 'The land that will be Texas drifts north, away from the equator.'], [0.66, 'The layers above are worn away. Rain cuts gullies into the soft red stone, and bones come to light.'], [FIND, LAST[id][1]]];
export const texasEpoch = (id: Pool) => (part: number): string => texasEpochs(id).filter(([at]) => at <= part).pop()![1];
export const texasDate = (id: Pool) => (part: number): string => (part >= 0.97 ? 'Today' : part >= FIND ? LAST[id][0] : `${Math.max(1, Math.round((TEXAS_AGE * (1 - smooth(0, FIND + 0.02, clamp(part)))) / 1e6))} million years ago`);

/** The dead animal, before the river comes back, by the share of that time that has passed. */
export const TEXAS_LYING: Record<Pool, [number, string][]> = { dimetrodon: [[0, 'You rule the last pool for years. Then, at the end of another dry season, you lie down beside it and do not get up.'], [0.26, 'The smell carries far over the plain.'], [0.46, 'One of your own kind has come to feed. It loses teeth while it pulls at you, as you always did.'], [0.84, 'Far away in the hills it begins to rain.']], diplocaulus: [[0, 'You live through many droughts. Then comes one that lasts longer. You dig yourself in again, beside another of your kind.'], [0.28, 'Weeks pass. The mud dries from above, and there is no rain.'], [0.44, 'A hunter has found the place. It bites off what sticks out, and cannot pull you free.'], [0.8, 'Far away in the hills it begins to rain. You do not wake.']], orthacanthus: [[0, 'Years later you swim up a river again, to hunt. It falls behind you, and you cannot get back.'], [0.25, 'The pool is warm, and there is no air left in it. You turn on your side.'], [0.45, 'You are easy food. Somebody chews on your head, and leaves a tooth behind.'], [0.82, 'Far away in the hills it begins to rain.']] };

const SETTING: Note = { text: 'The bed is a trough of mudstone about 200 meters long, 35 meters wide and 3 meters deep. It filled up in many layers, one on top of the other.', evidence: 'fossil', source: CARVED };
export const TEXAS_NOTES: Record<Pool, Note[]> = { dimetrodon: [
  { text: 'Your kind is the most common animal in many digs here. Nearly complete skeletons are rare. Most bones lie apart.', evidence: 'fossil', source: DIG },
  { text: 'Nearly half of the larger bones of prey bear deep tooth marks, most of them where big muscles were attached. This was reported at a meeting. A full study has not appeared yet.', evidence: 'fossil', source: CARVED },
  { text: 'Teeth that your kind lost while feeding lie in or near the old ponds, and not on what was dry land.', evidence: 'fossil', source: DIG }, SETTING,
  { text: 'That one of your own kind fed on you, and that a flood carried your bones apart, is our guess.', evidence: 'guess' },
], diplocaulus: [
  { text: 'Eight of your kind were found here nearly complete. Seven lay above one another in 43 centimeters of clay, curled up, with their snouts tilted upwards. They were young ones, the diggers told reporters.', evidence: 'fossil', source: BURROWS },
  { text: 'Three of them had bites that took a part of the snout, and one had lost its whole skull.', evidence: 'fossil', source: BURROWS },
  { text: 'Those who dug them up think that <i>Dimetrodon</i> bit them and could not get them out. They reported this at a meeting. A full study has not appeared yet.', evidence: 'inferred', source: BURROWS }, SETTING,
  { text: 'That grown ones dug in the same way, and that you slept through many droughts before this one, is our guess.', evidence: 'guess' },
], orthacanthus: [
  { text: 'The spines grew in layers, probably one each year. Those studied from Texas came from animals of about one to more than four years, all shorter than 2 meters.', evidence: 'inferred', source: RIVERS },
  { text: 'So few old ones and no newborn ones in the rivers: the researchers think that your kind hatched in shallow seas at the coast, and grew up in rivers.', evidence: 'inferred', source: RIVERS },
  { text: 'Skulls of sharks like you were found here with the marks of chewing on them.', evidence: 'fossil', source: DIG }, SETTING,
  { text: 'That you came back, and how you died in the pool, is our guess.', evidence: 'guess' },
] };
export const TEXAS_REMAINS: Record<Pool, { name: string; note: Note }> = { dimetrodon: { name: 'Dimetrodon', note: { text: 'Your skull and lower jaw, a row of your backbone with its long spines, a foot, and teeth that fell out while others fed.', evidence: 'fossil', source: DIG } }, diplocaulus: { name: 'Diplocaulus', note: { text: 'Your skull with its two long horns, and your backbone, curled up as you lay in your burrow. A part of the snout is bitten off.', evidence: 'fossil', source: BURROWS } }, orthacanthus: { name: 'Orthacanthus', note: { text: 'The barbed spine from behind your head, your crushed skull, and some of your two-pronged teeth. The rest of you was gristle, and is gone.', evidence: 'fossil', source: RIVERS } } };
export const TEXAS_PLACE: Record<Pool, string> = { dimetrodon: 'The rock is a red mudstone from a ranch near Seymour in Texas, today a dry scrubland of low red hills.', diplocaulus: 'The rock is a red mudstone from a ranch near Seymour in Texas. The layers with the burrows hold more clay than those round them.', orthacanthus: 'The rock is a red mudstone from a ranch near Seymour in Texas, hundreds of kilometers from any sea of today.' };
export const TEXAS_PROOF: Record<Pool, [string, string]> = { dimetrodon: ['The report from the dig', DIG[1]], diplocaulus: ['The report on the burrows', BURROWS[1]], orthacanthus: ['The study of the spines', RIVERS[1]] };

const PLANTS = guess('Which plants stood at this very spot. Seed plants with fern-like leaves, among them <i>Comia</i>, and conifers are known from rocks of this age in the region. There was no grass yet, and no flower. Stoneworts are old plants of fresh water. That they, and mussels, lived in this river is ours.');
export const TEXAS_TRUTH: Record<Pool, Truth[]> = { dimetrodon: [
  fossil('Your shape: long spines on your back, two kinds of teeth, and a deep, narrow skull.', SAIL, 'dimetrodon'),
  likely('That you were no dinosaur, but a distant relative of the line that led to mammals, and so to us.', SAIL),
  likely('That your sail was there to be seen. It was long taken for a radiator that warmed you in the morning. Newer studies find that less likely, but do not rule it out.', SAIL),
  guess('How two rivals used their sails. Standing side-on and keeping still is made up.'),
  fossil('That your kind lived here at all sizes. Even bones of tiny hatchlings have been found.', DIG),
  guess('That hatchlings crept up on insects while giants walked by, and that grown ones ate their young.'),
  fossil('<i>Diplocaulus</i> dug itself into the mud, and your kind bit off what stuck out.', BURROWS, 'diplocaulus'),
  guess('That you could pull it out. The people who found the burrows think that the bodies stayed stuck.', 'diplocaulus'),
  guess('That you bit <i>Eryops</i>, let go and followed it. No fossil shows how you hunted large prey.', 'eryops'),
  likely('That you ate river sharks. Their chewed skulls lie in the old ponds.', DIG, 'orthacanthus'),
  fossil('It went both ways. Sharks gnawed the bones of your kind here too.', DIG, 'orthacanthus'),
  guess('That you stood in the first flood to snatch them as they passed.'),
  likely('The river that dried out in some seasons. How fast, and that only one pool was left, is ours.', RIVERS),
  likely('That you grew fast. Slices of bones show quick growth in the larger kinds, but how many years it took is still argued. The few minutes here are ours.', LIVES), PLANTS,
  guess('That no insect sang. The oldest known to have chirped by rubbing its wings lived about 15 million years later. An older one may have crackled with its wings, or flashed them.'),
  guess('Your colors, your speed, and your end.'),
], diplocaulus: [
  fossil('Your head with its two long horns, your flat body and your small legs.', HORNS, 'diplocaulus'),
  likely('The skin between your horns and your sides. Resting prints of a relative in Germany show such flaps.', HORNS),
  likely('That you lived on the bottom and ate mostly small animals without a backbone. It was long thought that you flew up at fish on your head as on a wing. A new study of the water around such a head speaks for a life on the bottom.', HORNS),
  guess('That the current threw you up at food. It is the older idea of the wing, and we kept a little of it because it is fun to play.'),
  likely('That your horns made you hard to swallow. They could be over 35 centimeters wide, and the mouth of a river shark opened about 20 to 30. It is an idea, not a proof.', HORNS),
  guess('That you turned your horns to sharks, and pinned others in the mud with your head.'),
  fossil('You dug yourself into the mud and lay there curled, with your snout raised.', BURROWS, 'diplocaulus'),
  guess('That you were fully grown when you did it. Those found in burrows were young ones.'),
  fossil('That sharks hunted you. Fossil droppings of their family hold what is left of your kind.', HORNS, 'orthacanthus'),
  guess('What you needed down there: how long your breath lasted, how deep was deep enough, and that you kept still when you heard steps.'), PLANTS,
  guess('The tiny swimmers you ate as a young one. Small crustaceans are common in ponds like this. Which of them lived here is not known to us.'),
  guess('Your colors, your speed, and your end.'),
], orthacanthus: [
  fossil('The barbed spine behind your head, and your teeth with two long points.', SHARK, 'orthacanthus'),
  likely('Your shape: long and slim, with one fin all along the back. It comes from relatives that were found whole.', SHARK),
  likely('That your kind ate its own young. Droppings of an older relative in Canada hold the teeth of young ones.', SHARK),
  likely('That you grew up in rivers and hatched at the coast.', RIVERS),
  guess('That you already hunted in a stream when you were so small. Newborn ones have not been found here.'),
  guess('That <i>Eryops</i> snapped at you from the bank. With its wide mouth it may well have eaten fish.'),
  likely('The river that dried out in some seasons. The soils beside it cracked in the heat.', RIVERS),
  guess('That <i>Diplocaulus</i> turned its horns to you. That they were too wide for your mouth is one of several ideas.', 'diplocaulus'),
  guess('That <i>Dimetrodon</i> stood in the flood and fished. Chewed shark skulls show that your kind was eaten here, but not how it was caught.', 'dimetrodon'),
  guess('How little air there was in the last pool. Warm, still water is like that today.'), PLANTS,
  guess('Your colors, your speed, and your way back to the sea.'),
] };
