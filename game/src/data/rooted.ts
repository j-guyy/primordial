import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const doi = (who: string, id: string): Source => [who, `https://doi.org/${id}`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const FLORAS: Source = ['LoDuca and others, 2017', 'https://commons.emich.edu/fac_sch2017/145'], CHOICE: Source = doi('Lask, 1992', '10.1017/S2475262200007371'), LANG: Source = ['Geological Society of America, 2015', 'https://studio.m-anage.com/gsa/2015NE/webprogram/Paper252544.html'], MEDUSA = doi('LoDuca, 1990', '10.1017/S0022336000018710'), BAY = doi('A 2026 study of the setting', '10.3389/fevo.2026.1860860');
const STONY: Source = doi('Steele-Petrovich, 2009', '10.1111/j.1502-3931.2009.00151.x');
const LOOK = 'Look at some from close by.', LONGER = 'Look at them for longer.', COLOUR: Note = { text: 'Its colour, and how thickly it stood, are our guesses.', evidence: 'guess' };

/** Seaweeds, and animals that look like plants, each on the page of the place where it grows. */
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
  known: [{ text: 'The stony tube bushes nearby, long called corals, are now read as red seaweeds.', evidence: 'inferred', source: STONY }, { text: 'Its fossils come from rocks just below the layer this level is based on. That it still grew here is our guess.', evidence: 'guess', source: CHOICE }, { text: 'Seaweeds of new, more complex shapes spread in the Ordovician, about when animals did too.', evidence: 'fossil', source: FLORAS }, COLOUR],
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

const EATS: Note = { text: 'It strained tiny food out of the water, as living sponges do.', evidence: 'inferred', source: wiki('Sponge') }, NAKED: Source = doi('Cong and others, 2018', '10.1098/rspb.2018.0296'), SHIDELER: Source = ['Shideler, Ohio Geological Survey', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/OFR95_1_Shideler_1995.pdf'];
const BAGS: Note = { text: 'Whether it was a sponge is not settled. A 2018 study found that a close relative grew the way sponges do.', evidence: 'inferred', source: NAKED };
export const TAKAKKAWIA: Creature = {
  id: 'takakkawia', name: 'Takakkawia', full: 'Takakkawia lineata', kind: 'Sponge', size: 'About 4 cm tall', lengthCm: 4, ready: true,
  intro: 'A small sponge with four upright fins. It looks like a plant, but it is an animal.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [EATS, { text: 'That it grew in groups near the bigger sponges is our guess.', evidence: 'guess' }],
  known: [{ text: '1,377 of them were counted in one bed of rock, about 26 in every 1,000 living things found there.', evidence: 'fossil', source: wiki('Takakkawia') }, { text: 'Its four fins are columns of needles that lie side by side.', evidence: 'fossil', source: wiki('Takakkawia') }, COLOUR],
};
export const CHANCELLORIA: Creature = {
  id: 'chancelloria', name: 'Chancelloria', full: 'Chancelloria eros', kind: 'Chancelloriid, perhaps a kin of the sponges', size: 'Drawn 7 to 18 cm tall', lengthCm: 14, ready: true,
  intro: 'A bag-shaped animal with star-shaped spines. It looks like a cactus, but cacti are far younger.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'Its kind stayed in one place, held by a stalk or a bulb at the foot.', evidence: 'fossil', source: NAKED }, { text: 'What it ate is not known.', evidence: 'guess' }],
  known: [{ text: '178 of them were counted in one bed of rock, about 3 in every 1,000 living things found there.', evidence: 'fossil', source: wiki('Chancelloria') }, BAGS, COLOUR],
};
export const ALLONNIA: Creature = {
  id: 'allonnia', name: 'Allonnia', full: 'Allonnia nuda', kind: 'Chancelloriid, perhaps a kin of the sponges', size: 'One was 16 cm long. Larger pieces hint at more than 30 cm', lengthCm: 14, ready: true,
  intro: 'A tall, soft bag with only a few tiny spines. It looks like a cactus, but it was an animal.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'Its kind stayed in one place, held by a stalk or a bulb at the foot.', evidence: 'fossil', source: NAKED }, { text: 'We let it grow only away from the muddy river. That is our guess.', evidence: 'guess' }],
  known: [{ text: 'Its spines were under 2 mm and far apart, except at the top. We draw them larger, so that you can see them.', evidence: 'fossil', source: NAKED }, BAGS, COLOUR],
};
export const CHINACHOIA: Creature = {
  id: 'chinachoia', name: 'Choia from China', full: 'Choia xiaolantianensis', kind: 'Sponge', size: 'Drawn 1.6 to 3.4 cm across. Other kinds of Choia were about 3 cm', lengthCm: 3, ready: true,
  intro: 'A sponge like a low hat, with a wide brim of glassy needles. The same family still lived in Morocco 40 million years later.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [EATS, { text: 'Fossils from Morocco show that its needles held it up off the mud.', evidence: 'inferred', source: wiki('Choia') }],
  known: [{ text: 'It is known from the same rocks as the animals around it.', evidence: 'fossil', source: wiki('Choia') }, COLOUR],
};
export const TETRADIUM: Creature = {
  id: 'tetradium', name: 'Tetradium', full: 'Tetradium huronense', kind: 'Probably a red seaweed', size: 'Drawn 5 to 11 cm tall', lengthCm: 9, ready: true,
  intro: 'A stiff bush of stony tubes. For more than a century it was called a coral. Now it is thought to be a seaweed that built a skeleton.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It is listed from the rocks of this very sea.', evidence: 'fossil', source: SHIDELER }, { text: 'Seaweed needs light, so this one hints at shallow, clear water.', evidence: 'inferred', source: STONY }],
  known: [{ text: 'A 2009 study argued that it was a red seaweed and not an animal.', evidence: 'inferred', source: STONY }, COLOUR],
};
export const STROMATOCERIUM: Creature = {
  id: 'stromatocerium', name: 'Stromatocerium', full: 'Stromatocerium huronense', kind: 'Sponge with a stony skeleton', size: 'Drawn 14 to 38 cm across', lengthCm: 26, ready: true,
  intro: 'It looks like a rock, but it is a sponge that built itself up in thin layers of stone.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It is listed from the rocks of this very sea.', evidence: 'fossil', source: SHIDELER }, { text: 'Only its outermost layer was probably alive.', evidence: 'inferred', source: wiki('Stromatoporoidea') }],
  known: [{ text: 'Its kind first spread in the Ordovician, and later helped to build the great reefs of the Silurian and Devonian.', evidence: 'fossil', source: wiki('Stromatoporoidea') }, { text: 'It was once grouped with corals and jellyfish. Since 1970 its kind has been seen as sponges.', evidence: 'inferred', source: wiki('Stromatoporoidea') }, COLOUR],
};

const ROM = (page: string): Source => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/${page}/`];
export const VAUXIA: Creature = {
  id: 'vauxia', name: 'Vauxia', full: 'Vauxia gracilenta', kind: 'Sponge', size: 'Up to 8 cm tall', lengthCm: 7, ready: true,
  intro: 'It branches like a small bush, but it is a sponge, and sponges are animals. Each branch is a hollow tube with an opening at its tip.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It was fixed to the sea floor, and strained tiny food out of the water that passed through its walls.', evidence: 'inferred', source: ROM('creatures/filterers') }, { text: 'The small animal <i>Herpetogaster</i> has been found holding on to its branches.', evidence: 'fossil', source: wiki('Vauxia') }],
  known: [{ text: 'It is rare in the main quarry, at fewer than 1 in every 2,000 living things, but more common in others nearby.', evidence: 'fossil', source: ROM('creatures/filterers') }, { text: 'Its skeleton was a soft net like that of a bath sponge, without glassy needles.', evidence: 'fossil', source: ROM('creatures/filterers') }, COLOUR],
};
export const HAZELIA: Creature = {
  id: 'hazelia', name: 'Hazelia', full: 'Hazelia', kind: 'Sponge', size: 'Up to 15 cm tall', lengthCm: 11, ready: true,
  intro: 'A thin-walled cup, and one of the commonest living things on this sea floor. It is a sponge, which is an animal.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It was fixed to the sea floor. Water passed through small canals in its wall, which held back the food.', evidence: 'inferred', source: ROM('fossils/hazelia-palmata') }, { text: 'That it grew in groves, with bare mud between them, is our guess.', evidence: 'guess' }],
  known: [{ text: 'It makes up 9.5% of all the living things counted in the main quarry.', evidence: 'fossil', source: ROM('fossils/hazelia-palmata') }, { text: 'Its thin walls were built of small needles, packed close together.', evidence: 'fossil', source: ROM('fossils/hazelia-palmata') }, { text: 'There were several kinds. The outline of each one here is ours.', evidence: 'guess' }, COLOUR],
};
export const CANADACHOIA: Creature = {
  id: 'canadachoia', name: 'Choia from Canada', full: 'Choia', kind: 'Sponge', size: 'About 3 cm across', lengthCm: 3, ready: true,
  intro: 'A sponge like a low hat, with a wide brim of glassy needles. Its relatives also lived in China and Morocco.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [EATS, { text: 'It was long thought to lie flat on the mud. Fossils from Morocco show that its needles held it up.', evidence: 'inferred', source: wiki('Choia') }],
  known: [{ text: '127 of them were counted in one bed of rock, about 2 in every 1,000 living things found there.', evidence: 'fossil', source: wiki('Choia') }, COLOUR],
};
export const MARPOLIA: Creature = {
  id: 'marpolia', name: 'Marpolia', full: 'Marpolia spissa', kind: 'Threads, probably of bacteria', size: 'Drawn 0.6 to 3 cm tall', lengthCm: 2, ready: true,
  intro: 'A tuft of fine green threads. It looks like seaweed, but it was probably a colony of bacteria that lived on light.', toObserve: LOOK, toUnderstand: LONGER,
  lived: [{ text: 'It may have drifted freely or grown on other things. No foothold has been found, so tufts that stand on the mud are our guess.', evidence: 'guess', source: wiki('Marpolia') }, { text: 'Living colonies of this kind of bacteria make their food from light.', evidence: 'inferred', source: wiki('Cyanobacteria') }],
  known: [{ text: '40 of them were counted in one bed of rock, fewer than 1 in every 1,000 living things found there.', evidence: 'fossil', source: wiki('Marpolia') }, { text: 'It also looks like some living green seaweeds, so it may have been one.', evidence: 'inferred', source: wiki('Marpolia') }, COLOUR],
};
