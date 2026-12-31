import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const doi = (who: string, id: string): Source => [who, `https://doi.org/${id}`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const FLORAS: Source = ['LoDuca and others, 2017', 'https://commons.emich.edu/fac_sch2017/145'], CHOICE: Source = doi('Lask, 1992', '10.1017/S2475262200007371'), LANG: Source = ['Geological Society of America, 2015', 'https://studio.m-anage.com/gsa/2015NE/webprogram/Paper252544.html'], MEDUSA = doi('LoDuca, 1990', '10.1017/S0022336000018710'), BAY = doi('A 2026 study of the setting', '10.3389/fevo.2026.1860860');
const LOOK = 'Look at some from close by.', LONGER = 'Look at them for longer.', COLOUR: Note = { text: 'Its colour, and how thickly it stood, are our guesses.', evidence: 'guess' };

/** Seaweeds, and one animal that looks like a plant, each on the page of the place where it grows. */
export const SINOCYLINDRA: Creature = {
  id: 'sinocylindra', name: 'Sinocylindra', full: 'Sinocylindra yunnanensis', kind: 'Seaweed, probably a green one', size: 'Threads 2 to 4 cm long, thinner than half a millimetre', lengthCm: 4, ready: true,
  intro: 'A real seaweed, not an animal: soft threads that never forked. The sponges that stand farther out only look like plants.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'Its fossils are found curled and bent, so the threads were soft.', evidence: 'fossil', source: wiki('Sinocylindra') }, { text: 'Seaweed needs light, so we made it thickest in the shallow water near the river. That small animals hid in it is our guess too.', evidence: 'guess' }],
  known: [{ text: 'Seaweeds of the Cambrian were small and simple. Larger, more branched kinds took over in the Ordovician.', evidence: 'fossil', source: FLORAS }, { text: 'Another common “seaweed” from here, <i>Fuxianospira</i>, may be nothing but droppings. So we left it out.', evidence: 'inferred', source: ['The Fossil Forum', 'https://www.thefossilforum.com/collections-database/plants/fuxianospira-gyrata-chen-and-zhou-1997-r2206/'] }, { text: 'We draw the threads a little thicker and longer, so that you can see them.', evidence: 'guess' }, COLOUR],
};
export const DICTYOPHYCUS: Creature = {
  id: 'dictyophycus', name: 'Dictyophycus', full: 'Dictyophycus gracilis', kind: 'Seaweed, perhaps a red one', size: 'Lobes about 2.5 cm long', lengthCm: 4, ready: true,
  intro: 'One of the few seaweeds of this sea, with small leafy lobes like a net. Most of what looks like a plant here is a sponge, and sponges are animals.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It held on to the sea floor, and is usually found torn off.', evidence: 'fossil', source: wiki('Dictyophycus') }, { text: 'Seaweeds stayed small and simple in the Cambrian.', evidence: 'fossil', source: FLORAS }],
  known: [{ text: '308 of them were counted in one bed of rock, about 6 in every 1,000 living things found there. Sponges were far more common.', evidence: 'fossil', source: wiki('Dictyophycus') }, { text: 'That it was a red seaweed is likely, but not certain.', evidence: 'inferred', source: wiki('Dictyophycus') }, COLOUR],
};
export const CYCLOCRINITES: Creature = {
  id: 'cyclocrinites', name: 'Cyclocrinites', full: 'Cyclocrinites darwini', kind: 'Green seaweed', size: 'A ball 1 to 5 cm across', lengthCm: 5, ready: true,
  intro: 'A seaweed shaped like a ball, tiled with small facets. The sea lilies and most of the bushes around it are animals. The small red-brown tube bushes were long called corals, and are now thought to be seaweeds too.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It probably grew on rubble in shallow, sunny water.', evidence: 'inferred', source: CHOICE }, { text: 'Many of the balls broke off and rolled into the hollows between ripples.', evidence: 'inferred', source: CHOICE }],
  known: [{ text: 'Tube bushes of the kind long called <i>Tetradium</i> are now read as red seaweeds rather than corals.', evidence: 'inferred', source: ['Steele-Petrovich 2009, Lethaia', 'https://doi.org/10.1111/j.1502-3931.2009.00151.x'] }, { text: 'Its fossils come from rocks just below the layer this level is based on. That it still grew here is our guess.', evidence: 'guess', source: CHOICE }, { text: 'Seaweeds of new, more complex shapes spread in the Ordovician, about when animals did too.', evidence: 'fossil', source: FLORAS }, COLOUR],
};
export const KUANTICRINOID: Creature = {
  id: 'kuanticrinoid', name: 'Sea lilies', full: 'Sea lilies', kind: 'Crinoids, kin of the starfish', size: 'Drawn 8 to 21 cm tall', lengthCm: 18, ready: true,
  intro: 'It looks like a flower, but it is an animal. It stood on a stalk and held out feathery arms to catch food that drifted by.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'Pieces of their stalks lie in the rock layer just below that of the fish.', evidence: 'fossil', source: BAY }, { text: 'They strained food from the water, as sea lilies still do.', evidence: 'inferred', source: wiki('Crinoid') }],
  known: [{ text: 'We could not find out which kind it was, so this is a plain one.', evidence: 'guess' }, { text: 'We found no report of seaweed from this bay. Some probably grew here, but we do not draw any.', evidence: 'guess' }, COLOUR],
};
export const MEDUSAEGRAPTUS: Creature = {
  id: 'medusaegraptus', name: 'Medusaegraptus', full: 'Medusaegraptus', kind: 'Green seaweed', size: 'Drawn 4 to 11 cm tall. We found no published size', lengthCm: 9, ready: true,
  intro: 'A seaweed like a soft bottle-brush. It was first taken for a graptolite, which is an animal.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'Seaweeds are found in the rocks of this lagoon, together with the sea scorpions. Most have not been described yet.', evidence: 'fossil', source: LANG }, { text: 'We chose this one because it grew in great numbers in a slightly older sea over New York. That it lived in the lagoon is our guess.', evidence: 'guess', source: MEDUSA }, { text: 'It stands on the open mud and round the mounds, and keeps out of the hollows, where the water turns to brine.', evidence: 'guess' }],
  known: [{ text: 'A 1990 study showed that it was a seaweed, of a group of green ones that still lives in warm seas.', evidence: 'inferred', source: MEDUSA }, { text: 'Kelp and other large brown seaweeds are not known from this time.', evidence: 'inferred', source: ['Choi and others, 2024', 'https://doi.org/10.1016/j.cub.2023.12.069'] }, COLOUR],
};
