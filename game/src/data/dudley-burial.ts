import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of an animal at Dudley, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const THESIS: Source = ['Herringshaw, doctoral thesis', 'https://core.ac.uk/download/77852.pdf'], BLOG: Source = ['Echinoblog, on Forbes and Herringshaw', 'http://echinoblog.blogspot.com/2010/04/the-worlds-oldest-multi-armed-starfish.html'], COUNCIL: Source = ['Dudley Council, Wren’s Nest', 'https://dudley.gov.uk/things-to-do/nature-reserves/wrens-nest-national-nature-reserve/geology-of-wrens-nest-national-nature-reserve'];
const HILL: Source = ['Geoscientist, 2017', 'https://geolsoc.org.uk/Geoscientist/Archive/August-2017/Wrens-Nest-at-60'], ROCK: Source = ['Geoguide, Wren’s Nest', 'https://geoguide.scottishgeologytrust.org/page/1716.pdf'], SUN: Source = ['Animal Diversity Web', 'https://animaldiversity.org/accounts/Pycnopodia_helianthoides/'], BOATS: Source = ['Deposits, Dudley Canal and Caverns', 'https://depositsmag.com/2026/08/10/geology-museums-of-britain-dudley-canal-and-caverns/'], NEST: Source = ['Wikipedia, Wren’s Nest', 'https://en.wikipedia.org/wiki/Wren%27s_Nest'], SPAR: Source = ['Wooster Geologists', 'https://woostergeologists.scotblogs.wooster.edu/2013/11/03/woosters-fossils-of-the-week-very-common-orthocerid-nautiloids-from-the-siluro-devonian-of-morocco/'], FAMILY: Source = ['Wikipedia, Phragmoceratidae', 'https://en.wikipedia.org/wiki/Phragmoceratidae'];
const MANDA: Source = ['Manda, 2008', 'http://www.geology.cz/bulletin/contents/art2008.01.039'], BANDS: Source = ['Manda and Turek, 2011', 'https://doi.org/10.3140/bull.geosci.1240'], MODEL: Source = ['Peterman and others, 2019', 'https://palaeo-electronica.org/content/2019/2521-cephalopod-hydrostatics'], NAUTILUS: Source = ['Live Science', 'https://www.livescience.com/56313-animal-sex-nautilus.html'], LILIES: Source = ['Watkins and Hurst, 1977', 'https://cambridge.org/core/journals/paleobiology/article/community-relations-of-silurian-crinoids-at-dudley-england/5CF3B1D63CCEFF32E5F5D40448574D91'];
const ASH: Source = ['Ray and others, 2010', 'https://doi.org/10.1017/S0016756809990197'], DATE: Source = ['Cramer and others, 2012', 'https://nora.nerc.ac.uk/id/eprint/19855'], WIKI: Source = ['Wikipedia, Calymene blumenbachii', 'https://en.wikipedia.org/wiki/Calymene_blumenbachii'], BUG: Source = ['Deposits, Calymene', 'https://depositsmag.com/2026/11/11/the-weird-and-wonderful-of-the-silurian-part-1-calymene-blumenbachii-and-its-relevance-to-science-and-the-black-country/'], ARMS: Source = ['Heraldry of the World', 'https://www.heraldry-wiki.com/wiki/Dudley'], CREST: Source = ['Scientific American', 'https://www.scientificamerican.com/blog/symbiartic/the-dudley-bug/'], OPEN: Source = ['The Open University', 'https://www.open.edu/openlearn/science-maths-technology/science/geology/life-the-palaeozoic/content-section-4.1'], BLINDS: Source = ['Losso and others, 2023', 'https://doi.org/10.1098/rspb.2023.2212'], STONE: Source = ['Mineral Auctions, a specimen from Wren’s Nest', 'https://mineralauctions.com/items/important-trilobite-dudley-bug-silurian-classic-locale-65950'];
/** Seconds: the last rest, the years, and when the words come up beside the open slab. */
export const REST = 12, YEARS = 26, TOLD = 6.8, DUDLEY_AGE = 428, FOLDED = 300;
/** When each part of the years begins. The pictures in `hill-years.ts` follow the same marks. */
export const MARKS = { layers: 0.15, fold: 0.34, mine: 0.56, shop: 0.79 };
/** The same for the shell of Phragmoceras, in `shell-years.ts`. */
export const SHELL_MARKS = { inside: 0.19, canal: 0.57, yard: 0.79 };
/** The same for Calymene, in `ball-years.ts`. */
export const BALL_MARKS = { hill: 0.25, roll: 0.55, badge: 0.77 };
const ballDate = (part: number): string => (part >= BALL_MARKS.badge ? '1957' : part >= BALL_MARKS.roll ? 'The eighteenth century' : part < 0.07 ? 'The first days' : `${Math.max(1, Math.round(DUDLEY_AGE * (1 - smooth(0.12, BALL_MARKS.roll - 0.05, clamp(part)))))} million years ago`);
const shellDate = (part: number): string => (part >= SHELL_MARKS.canal ? 'The years around 1800' : part < SHELL_MARKS.inside ? 'The first weeks' : `${Math.max(1, Math.round(DUDLEY_AGE * (1 - smooth(SHELL_MARKS.inside + 0.03, SHELL_MARKS.canal, clamp(part)))))} million years ago`);
export const dateText = (part: number, id = 'lepidaster'): string => id === 'phragmoceras' ? shellDate(part) : id === 'calymene' ? ballDate(part) : (part >= MARKS.shop ? 'About 1850' : part >= MARKS.mine + 0.07 ? 'The years around 1800' : part < MARKS.layers ? 'The first hours' : `${Math.max(1, Math.round(part < MARKS.fold ? DUDLEY_AGE - (DUDLEY_AGE - FOLDED) * smooth(MARKS.layers + 0.04, MARKS.fold + 0.02, part) : FOLDED * (1 - smooth(MARKS.fold + 0.12, MARKS.mine + 0.07, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is limestone from Dudley in England, like that of the old quarries and mines at Castle Hill and Wren’s Nest.', PLACE_SOURCE: Source = HILL;
export const BURIALS: Record<'lepidaster' | 'phragmoceras' | 'calymene', Burial> = {
  lepidaster: {
    title: 'Upside down in the limestone', done: 'and gave your eggs to the swell', first: 'Days later the swell grows once more, and this time it does not stop. You lie flat at the foot of the reef.', then: 'A cloud of mud comes down the slope. It lifts you, and turns you over.',
    epochs: [
      [0, 'The mud settles on you at once. A starfish left lying in the open soon falls apart into hundreds of small plates. You do not.'], [MARKS.layers, 'More mud, more reefs. Layer upon layer turns to limestone, and much later a swamp of giant plants grows far above you.'],
      [MARKS.fold, 'Two continents have met. The whole sea floor is bent upwards like a carpet that is pushed together, and you are tipped with it.'],
      [MARKS.mine, 'Rain wears the land down to a hill. Ironworks want its limestone, and men follow the slanting beds into the dark, and leave pillars to hold up the roof.'], [0.71, 'A light comes near.'],
      [MARKS.shop, 'Dudley, England. Quarrymen earn a little more by selling fossils, and the town has three shops for them.'], [0.92, 'One place in the window is still empty. It is yours.'],
    ],
    splitting: [[0, '<b>A slab of limestone</b> It splits where a layer of mud once ended.'], [2.4, '<b>You lie on your back</b> In the middle is your mouth. A groove runs from it along each arm, where your feet stood.'], [TOLD, '']],
    remains: { name: 'Lepidaster grayi', size: '10.8 cm from tip to tip', note: { text: 'Most fossils of your kind show only their underside. Your skin rots fast, so a whole starfish means that mud buried it alive, or very soon after it died.', evidence: 'fossil', source: THESIS } },
    notes: [
      { text: 'Edward Forbes named your kind in 1850, after John Gray. He was not even sure that it was a starfish.', evidence: 'fossil', source: BLOG }, { text: 'The first one came from Castle Hill in Dudley.', evidence: 'fossil', source: THESIS },
      { text: 'Starfish from this limestone are rare: a thesis of 2004 counts eight of yours. One seems to lie upside down, and may have been turned over on its way.', evidence: 'inferred', source: THESIS },
      { text: 'Storms struck this sea again and again. One cliff at Wren’s Nest shows 25 beds of ripples, each from its own storm.', evidence: 'fossil', source: COUNCIL },
      { text: 'The beds lean at about 24 degrees on one side of the hill and 80 on the other. They were folded late in the Carboniferous.', evidence: 'fossil', source: HILL },
      { text: 'That a quarryman found you by candlelight, and that you lay in a shop window, is our picture. In 1850 there really were three fossil shops in the town.', evidence: 'guess' },
    ],
    fades: 'Your plates are known, above and below. Your colours go, and with them your soft skin and feet: nobody has seen them.',
    truth: [
      { text: 'Your thirteen arms, your wide disc, and the rows of plates on them. Every complete fossil has thirteen.', evidence: 'fossil', source: THESIS, about: 'lepidaster' },
      { text: 'You are the earliest starfish known with so many arms. An older one may still be found.', evidence: 'fossil', source: BLOG },
      { text: 'Your size. The largest fossil measured has arms of 54 mm from the middle to the tip.', evidence: 'fossil', source: THESIS },
      { text: 'Fewer arms when you were small. The smallest one may have had eight to ten, worked out from a part of it.', evidence: 'inferred', source: THESIS },
      { text: 'Hunting. Some say that early starfish sifted mud or ate dead things, others that yours could hunt as sun stars do today. No meal was ever found in one of you.', evidence: 'inferred', source: THESIS },
      { text: 'The reefs, built by corals and layered sponges, with lamp shells and snails between them.', evidence: 'fossil', source: ROCK, about: 'favosites' },
      { text: 'Meadows of sea lilies from 10 cm to a metre tall, about forty to the square metre.', evidence: 'inferred', source: LILIES, about: 'gissocrinus' },
      { text: 'Dawsonoceras in the same rock. That it hunted starfish is made up.', evidence: 'fossil', source: ROCK, about: 'dawsonoceras' },
      { text: 'Rising onto the tips of your arms to spawn. Living sunflower stars do it.', evidence: 'inferred', source: SUN },
      { text: 'Feet that sucked, prying shells open, arms that you let go, and climbing from crown to crown. Living relatives do some of this. No fossil shows that you did.', evidence: 'guess' },
      { text: 'A swell that pushed everybody to and fro to one beat, and your last climb to the top of the reef.', evidence: 'guess' },
      { text: 'How you died, and when.', evidence: 'guess' },
    ],
  },
  phragmoceras: {
    title: 'A shell full of crystal', done: 'and met another of your kind, mouth to mouth', first: 'You have died, and the gas that held up your shell is leaking away. Slowly it sinks to the sand.', then: 'The swell rolls the empty shell to and fro. Then mud takes hold of it.',
    epochs: [
      [0, 'The swell rolls your shell over the sand, and with every turn mud trickles in through the slit that was your mouth.'], [0.12, 'At last it lies still, and is covered.'],
      [SHELL_MARKS.inside, 'Look inside. The front room, where you lived, is full of mud. The small rooms behind it are still empty and dark.'], [0.3, 'Water seeps in, and brings lime with it. Crystals grow from every wall, until they meet in the middle.'],
      [0.44, 'Mud has become limestone. Mountains rise far away, and your bed is tipped on its side.'],
      [SHELL_MARKS.canal, 'Dudley, England. Boats float into the hill on a canal under the ground, and come out heavy with limestone.'], [0.68, 'Nobody has seen you yet. You are only one corner of one stone.'],
      [SHELL_MARKS.yard, 'This stone is meant for the ironworks. What goes into the fire never comes out again.'], [0.885, 'But first the big pieces must be broken.'],
    ],
    splitting: [[0, '<b>A block of limestone</b> The blow has opened it along your side.'], [2.4, '<b>Shell in front, crystal behind</b> Where the shell has come off, each line is the wall of one small room.'], [TOLD, '']],
    remains: { name: 'Phragmoceras', size: '12.5 cm long in the game. We found no measured size from Dudley', note: { text: 'Your shell was made for floating: rooms of gas behind, and you in front. After death such rooms often stayed shut to mud, and filled with clear or white crystal.', evidence: 'inferred', source: SPAR } },
    notes: [
      { text: 'Your shell is strongly bent and widens fast, and the tube that ran through its rooms lies close to the inner side of the bend.', evidence: 'fossil', source: FAMILY },
      { text: 'By the late eighteenth century boats came into the hill at Dudley on a canal, to load limestone inside the mines.', evidence: 'fossil', source: BOATS },
      { text: 'Up to 20,000 tons of limestone were taken from Wren’s Nest in one year, most of it to make iron.', evidence: 'fossil', source: NEST },
      { text: 'How many fossils were burnt that way, nobody can say. That one blow of a hammer saved you is our story.', evidence: 'guess' },
    ],
    fades: 'Your shell is known, and the narrow gaps of your mouth. Your arms, eyes and funnel go, and so do your colours: nobody has seen them.',
    truth: [
      { text: 'Your bent shell, and its mouth: wide open while you were young, and nearly closed by its own edge when you were grown.', evidence: 'fossil', source: MANDA, about: 'phragmoceras' },
      { text: 'Slanting bands on your shell. One English shell of a close kind still shows them. The hue is made up.', evidence: 'fossil', source: BANDS },
      { text: 'Hanging with your arms down, rocking, and swimming slowly. That comes from a computer model of such shells.', evidence: 'inferred', source: MODEL },
      { text: 'Hunting. Strong muscles could pull your head in fast, so larger prey is not ruled out. An older idea is that you sipped only fine food, and the question is open.', evidence: 'inferred', source: MANDA },
      { text: 'Seed shrimps and the trilobite Calymene, which lived here with you. That you ate them is made up.', evidence: 'fossil', source: ROCK, about: 'calymene' },
      { text: 'Dawsonoceras in the same rock. That it hunted you is made up.', evidence: 'fossil', source: ROCK, about: 'dawsonoceras' },
      { text: 'Meeting mouth to mouth, for a long time, with a rival that pushes in. The living nautilus does so. No fossil shows it for you.', evidence: 'inferred', source: NAUTILUS },
      { text: 'Your number of arms, and your eyes and funnel. They are borrowed from living relatives.', evidence: 'guess' },
      { text: 'Shutting yourself in, holding on to corals, and riding the swell from food to food.', evidence: 'guess' },
      { text: 'Your size, and how you died.', evidence: 'guess' },
    ],
  },
  calymene: {
    title: 'The ball in the stone', done: 'and reached the last reef that still stood', first: 'You have reached the top, and there is nowhere higher to go. Ash sinks without an end. You do what you have always done: you roll up.', then: 'This time there is no good moment to open again.',
    epochs: [
      [0, 'Ash and mud cover you while you are still tightly shut.'], [0.07, 'One bed of ash, then lime, then ash again. This sea lay within reach of volcanoes.'], [0.17, 'The reef, the ash and you become one stone.'],
      [BALL_MARKS.hill, 'The sea is long gone, and its floor has become a hill. Rain wears it away, a grain at a time.'], [0.41, 'Something round comes to light.'],
      [BALL_MARKS.roll, 'You are rolling again.'], [0.67, 'Dudley, England. A quarryman’s boot is in the way.'], [0.71, 'He has seen many like you. His people call you a locust, or a bug.'],
      [BALL_MARKS.badge, 'The bug of Dudley becomes its badge. In 1957 the town is granted arms with a trilobite on them.'], [0.89, 'It stands between an anchor and a miner’s lamp.'],
    ],
    splitting: [[0, '<b>A lump of limestone</b> A tap with a hammer opens it around you.'], [2.4, '<b>Shut for 428 million years</b> Your tail is still tucked under the edge of your head. Beside you lies an empty shell that another one shed.'], [TOLD, '']],
    remains: { name: 'Calymene blumenbachii', size: '5.3 cm long when stretched out', note: { text: 'You are found stretched out, and also rolled up tight. A trilobite that is still rolled up was probably covered in one go, before it could open or fall apart.', evidence: 'inferred', source: BUG } },
    notes: [
      { text: 'Quarrymen in the eighteenth century called your kind the Dudley bug or the Dudley locust.', evidence: 'fossil', source: WIKI },
      { text: 'The arms that the town was granted in 1957 show you.', evidence: 'fossil', source: ARMS }, { text: 'You lie there between an anchor and a miner’s lamp. The carving in the film is our own, and not a copy.', evidence: 'fossil', source: CREST },
      { text: 'Ten beds of volcanic ash, 4 to 20 cm thick, are known from this limestone.', evidence: 'fossil', source: ASH }, { text: 'Crystals in the ash at Wren’s Nest give its age: 427.9 million years, give or take 0.7.', evidence: 'fossil', source: DATE },
      { text: 'That a lump fell from the hill and rolled to a boot is our story.', evidence: 'guess' },
    ],
    fades: 'Your shell is known from many fossils. Your colours go, and with them your legs and feelers: those of your relatives are known, yours are not.',
    truth: [
      { text: 'Your shell with its thick nose, its small high eyes and its thirteen rings, and how tightly it closed.', evidence: 'fossil', source: BUG, about: 'calymene' },
      { text: 'Your size. One from Wren’s Nest is 5.3 cm long.', evidence: 'fossil', source: STONE },
      { text: 'How you rolled up. In a relative whose underside is preserved, the plates on the belly slid past each other, and wedge-shaped legs fitted together.', evidence: 'inferred', source: BLINDS },
      { text: 'Leaving your old shell behind as you grew. Most trilobite fossils are such empty shells, and yours had lines along which it opened.', evidence: 'fossil', source: OPEN },
      { text: 'Your food: small living things and scraps on the sea floor. No meal of yours is known. Scraping green film from the reef is made up.', evidence: 'inferred', source: OPEN },
      { text: 'Phragmoceras and Dawsonoceras in the same rock. That they hunted you is made up.', evidence: 'fossil', source: ROCK, about: 'dawsonoceras' },
      { text: 'Rolling on purpose. You could close into a ball, but no fossil shows one rolling down a slope or riding the swell.', evidence: 'guess' },
      { text: 'Driving others from a dead animal by rolling into them.', evidence: 'guess' },
      { text: 'Ash that smothered the reefs. The ash beds are real. The breaks in reef growth are put down to a deepening sea, not to ash.', evidence: 'guess' },
      { text: 'How you died, and when.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as keyof typeof BURIALS].epochs.filter(([at]) => at <= part).pop()![1];
