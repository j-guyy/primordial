import type { Creature, Note } from './creatures.ts';
import { HEREFORDSHIRE } from './herefordshire.ts';

/** The database of the dark reef of England. */
const g = (text: string): Note => ({ text, evidence: 'guess' }), LOOK = 'Watch one close by for a while.', GROW = 'Watch it as another animal.';
const SHINE = g('That the water shone wherever something moved is our guess. Some seed shrimps make light today, but how old that is among them is not known to reach back this far.'), SIZE: Note = { text: 'Animals much like it came in more sizes than the few fossils show, so we let it grow larger.', evidence: 'guess' };
const TELL: Record<string, { intro: string; lived: Note[]; observe?: string; understand?: string }> = {
  pauline: { intro: 'A seed shrimp about as long as a grain of rice, in a shell of two halves. Its swimming limbs, gills and eyes were all kept in stone.', lived: [g('It feeds on scraps when small, catches larvae when half grown, and eats dead worms when large.'), g('It leaves a puff of light behind to fool a hunter, as some small sea animals do today.'), SHINE], observe: 'Have your first meals.', understand: 'Grow up as this animal.' },
  haliestes: { intro: 'One of the oldest known sea spiders. Its body is shorter than a fingernail is wide, but its legs reach far out to every side.', lived: [g('It hangs still in the dark and comes to whatever shines. No meal of it is known. Its describers suggest that it fed on sponges, shellfish or sea lilies and their kin.'), g('Its legs glow red here, so that you can see it coming. That it could see light is a guess too: only a bump where eyes may have sat is known.'), g('The ones that hunt a larger Pauline are up to twice as long as the largest of the three fossils.')], observe: 'Get away from one, or see it catch something.' },
  nymphatelina: { intro: 'Another seed shrimp. One was found with her eggs still inside her shell, and one with parasites on it.', lived: [g('It swims in short bursts and feeds near the bottom.'), SHINE] },
  offacolus: { intro: 'A tiny relative of horseshoe crabs, and one of the most common animals in this ash.', lived: [g('They wander over the mud and scatter when something comes close.'), SHINE] },
  kenostrychus: { intro: 'A bristle worm with two bundles of bristles on each side of every ring.', lived: [g('It leaves a long line of light as it crawls. A dead one is a feast for a large Pauline.'), SHINE] },
  aquilonifer: { intro: 'An arthropod in which no eyes were found, and that seems to fly its young like kites, each in a capsule on a long thread.', lived: [g('It walks slowly over the mud with its young in tow.'), SHINE] },
  sollasina: { intro: 'A relative of sea cucumbers with dozens of armoured tube feet.', lived: [g('It creeps about in search of scraps.'), SHINE] },
  tanazios: { intro: 'A long arthropod with horns on its head and dozens of pairs of legs.', lived: [g('It is the giant of this small world, and harmless to you.'), SHINE] },
  rhamphoverritor: { intro: 'A relative of barnacles. The young swam freely before they settled down on a stalk.', lived: [g('The larva hangs in the water and darts away in short streaks. That Pauline hunted it is a guess.'), SHINE] },
  graptolite: { intro: 'A colony of small animals that drifted through the sea in a row of cups.', lived: [g('It drifts overhead and shines faintly as it turns.'), SHINE] },
  carduispongia: { intro: 'A sponge like a small thistle. Sponges made up about a sixth of all the fossils in this ash, and this one was the most common of them.', lived: [g('It stands in dense patches here, where small animals hide from long legs.'), { text: 'Like sponges today, it lived by filtering tiny scraps out of the water.', evidence: 'inferred', source: HEREFORDSHIRE.carduispongia.source }], observe: LOOK },
};
export const REEF_ANIMALS: Creature[] = Object.entries(TELL).map(([id, t]) => {
  const k = HEREFORDSHIRE[id], mm = k.lengthCm * 10; return { id, name: k.name, full: k.name, kind: k.kind, size: `About ${mm < 10 ? mm.toFixed(1).replace(/\.0$/, '') : Math.round(mm)} mm long`, lengthCm: k.lengthCm, ready: true, intro: t.intro, toObserve: t.observe ?? LOOK, toUnderstand: t.understand ?? GROW,
    lived: t.lived, known: [...k.known.map((n) => (n.evidence === 'guess' ? n : { ...n, source: k.source })), ...(k.found ? [{ text: `Known from: ${k.found.toLowerCase()}.`, evidence: 'fossil', source: k.source } as Note] : id === 'haliestes' ? [SIZE] : []), g(`What we made up in the model: ${k.made.charAt(0).toLowerCase()}${k.made.slice(1)}`)] };
});
