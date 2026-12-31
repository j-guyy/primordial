import { MEDUSAEGRAPTUS } from './rooted.ts';
import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const doi = (who: string, id: string): Source => [who, `https://doi.org/${id}`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const SKINS: Source = ['Vrazo and Braddy, 2011', 'https://webcentral.uc.edu/eprof/media/attachment/eprofmediafile_2500.pdf'], EYES: Source = ['Anderson and others, 2014', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4126633/'], BIG = doi('Ruebenstahl and others, 2024', '10.1098/rspb.2024.1184'), CLAWS = doi('Bicknell and others, 2022', '10.7717/peerj.14515'), PODS: Source = ['Vannier and others, 2001', 'https://doi.org/10.1666/0022-3360(2001)075%3C0075:LAOLDF%3E2.0.CO;2'], SETTING = doi('Burrow and Rudkin, 2014', '10.1371/journal.pone.0104171'), PADDLES: Source = ['Plotnick, 1985', 'https://www.cambridge.org/core/product/89954954F4CB25CD197F5BC4BB1F55D6'];
const LOOK = 'Watch one close by for a while.', FED = 'Have your first meal as this animal, or watch one close by for a while.', GREW = 'Grow up as this animal.', FLED = 'Get away from one, or see it catch something.', CAUGHT = 'Catch one, or watch one close by for a while.', COLOUR: Note = { text: 'The living colours are not known.', evidence: 'guess' };

/** The creature database for the lagoon at Passage Gulf in New York, about 420 million years ago. */
export const BERTIE: Creature[] = [
  {
    id: 'eurypterus', name: 'Eurypterus', full: 'Eurypterus remipes', kind: 'Sea scorpion', size: 'Usually 13 to 20 cm long', lengthCm: 20, ready: true,
    intro: 'The most common sea scorpion of all, and the state fossil of New York. It walked on spiny legs and rowed with two broad paddles.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Behind its walking legs sat a pair of broad, flat paddles.', evidence: 'fossil', source: wiki('Eurypterus') }, { text: 'It rowed with them, and they may have given lift on both strokes.', evidence: 'inferred', source: PADDLES },
      { text: 'Like all its relatives it had to shed its skin to grow. Here it probably came together in crowds to do so.', evidence: 'inferred', source: SKINS }, { text: 'It rakes small food out of the mud, chases what lives under empty skins, and raids pools.', evidence: 'guess' },
    ],
    known: [
      { text: 'Of 655 specimens from this lagoon, only one was judged to be an animal that had died. Nearly all the others are empty skins.', evidence: 'fossil', source: SKINS }, { text: 'Whether the crowds also came to mate is argued about. The numbers of males and females do not fit the simplest version of that idea.', evidence: 'inferred', source: SKINS },
      { text: 'The eyes of a close relative from Ontario had many small lenses, and it saw well. A skilled hunter could see like that.', evidence: 'inferred', source: EYES }, { text: 'How small it was at first, and how many times it moulted, are chosen for play.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'acutiramus', name: 'Acutiramus', full: 'Acutiramus macrophthalmus', kind: 'Giant sea scorpion', size: 'About 1.25 m long', lengthCm: 125, ready: true,
    intro: 'The giant of the lagoon, with two long arms that ended in toothed claws. Some of its relatives grew longer than a tall person.', toObserve: FED, toUnderstand: 'Grow up as this animal, get away from one, or see it catch something.',
    lived: [
      { text: 'A complete animal of about 1.25 m comes from Passage Gulf itself.', evidence: 'fossil', source: BIG }, { text: 'Its eyes had fewer, larger lenses than those of <i>Eurypterus</i>. It probably saw less sharply, and may have hunted soft or slow animals in dim light.', evidence: 'inferred', source: EYES },
      { text: 'In the same kind of animal, larger ones saw less sharply than smaller ones, so the young probably had the best eyes.', evidence: 'inferred', source: EYES }, { text: 'It feels under empty skins at night, charges the crowd, and eats smaller ones of its own kind.', evidence: 'guess' },
    ],
    known: [
      { text: 'A computer model of the claw of a relative from the Czech Republic suggests that it suited soft prey better than hard shell.', evidence: 'inferred', source: CLAWS }, { text: 'A later study finds the claws of the whole group stronger than that, and its members true hunters.', evidence: 'inferred', source: ['Braddy, 2023', 'https://doi.org/10.3140/bull.geosci.1891'] }, { text: 'That it ate <i>Eurypterus</i> is likely, but no last meal has been found.', evidence: 'inferred', source: wiki('Acutiramus') }, { text: 'How small it was at first, how fast it swam, and how far it could glide are chosen for play.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'dolichopterus', name: 'Dolichopterus', full: 'Dolichopterus', kind: 'Sea scorpion', size: 'About 25 to 30 cm long', lengthCm: 27, ready: true,
    intro: 'A sea scorpion with long, spiny legs and slim paddles, a little larger than <i>Eurypterus</i>.', toObserve: LOOK, toUnderstand: FLED,
    lived: [{ text: 'Its walking legs carried long spines, and its head was nearly square.', evidence: 'fossil', source: wiki('Dolichopterus') }, { text: 'It creeps up on small animals, draws back, and lunges.', evidence: 'guess' }],
    known: [{ text: 'What it ate is not known. That it went for the young of <i>Eurypterus</i> is made up for the game.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'ceratiocaris', name: 'Ceratiocaris', full: 'Ceratiocaris', kind: 'Relative of crabs and shrimps', size: 'Size here not known. Drawn 6 to 9.5 cm long', lengthCm: 8, ready: true,
    intro: 'A swimmer with a shell of two halves around its front, and three spikes at the end of its tail.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'A shell folded over its chest, and its ringed back end stuck out behind.', evidence: 'fossil', source: wiki('Ceratiocaris') }, { text: 'That some of them got stuck in salty hollows is made up. Fish and shrimps in drying pools today do.', evidence: 'guess' }],
    known: [{ text: 'It is listed from these rocks, but we found no size for the ones from here.', evidence: 'guess', source: wiki('Bertie_Group') }, COLOUR],
  },
  {
    id: 'proscorpius', name: 'Proscorpius', full: 'Proscorpius osborni', kind: 'Early scorpion', size: '1.3 to 4.1 cm long', lengthCm: 2.8, ready: true,
    intro: 'One of the oldest scorpions that are well known, with large eyes at the front corners of its head.', toObserve: 'Have your first meal as this animal, or catch one that bolts from under a skin.', toUnderstand: 'Grow up as this animal, or watch one close by for a while.',
    lived: [{ text: 'It had claws, a tail with a sting, and eyes made of many lenses, as insects have.', evidence: 'fossil', source: ['Dunlop and others, 2008', 'https://doi.org/10.1111/j.1475-4983.2007.00749.x'] }, { text: 'It hides under empty skins, stings what is larger than itself, and leaves the water for a while.', evidence: 'guess' }],
    known: [{ text: 'Whether it lived in the water, or at its edge, is not settled. No gills or lungs have been found.', evidence: 'inferred', source: ['Dunlop and others, 2008', 'https://doi.org/10.1111/j.1475-4983.2007.00749.x'] }, { text: 'It probably stood on the tips of its toes.', evidence: 'inferred', source: ['Waddington and others, 2015', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4321148'] }, COLOUR],
  },
  {
    id: 'leperditia', name: 'Leperditia', full: 'Leperditia', kind: 'Large relative of seed shrimps', size: 'Relatives grew 0.5 to 5 cm long. Drawn 0.4 to 0.9 cm', lengthCm: 0.8, ready: true,
    intro: 'It lived between two shells like a bean in its pod, with a straight hinge along the back.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'Its kind stayed in very shallow water near the shore, where salt and heat changed all the time. It could probably stand drying out for a while.', evidence: 'inferred', source: PODS }, { text: 'Its strong jaws may have scraped food from mats of microbes and algae.', evidence: 'inferred', source: PODS }],
    known: [{ text: 'Two species are listed from the Fiddlers Green rocks, to which Passage Gulf belongs.', evidence: 'fossil', source: wiki('Bertie_Group') }, { text: 'That it gapes after a while out of the water, and that scorpions made use of that, is made up.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'diploaspis', name: 'Diploaspis', full: 'Diploaspis', kind: 'Small relative of sea scorpions', size: 'Under 3 cm long', lengthCm: 2.6, ready: true,
    intro: 'A small animal with a rounded head, plates fused over its back, and a pointed tail.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'The plates over the middle of its body were joined into one shield.', evidence: 'fossil', source: wiki('Diploaspis') }, { text: 'It pokes about in the mud and swims short stretches.', evidence: 'guess' }],
    known: [{ text: 'It belongs to the chasmataspidids, a small group close to the sea scorpions.', evidence: 'inferred', source: wiki('Diploaspis') }, COLOUR],
  },
  {
    id: 'naraoia', name: 'Naraoia', full: 'Naraoia', kind: 'Soft-shelled relative of trilobites', size: 'Size here not known. Drawn 2.4 to 4 cm long', lengthCm: 3.4, ready: true,
    intro: 'An old-timer. It had already lived for about a hundred million years, and relatives of it crawled over the mud of the Burgess Shale.', toObserve: LOOK, toUnderstand: 'Watch one close by for a while longer.',
    lived: [{ text: 'Its soft shell had only two parts, with legs and gills underneath.', evidence: 'fossil', source: wiki('Naraoia') }, { text: 'It crawls over the mud and sifts it.', evidence: 'guess' }],
    known: [{ text: 'We found no size for the ones from this lagoon.', evidence: 'guess', source: wiki('Bertie_Group') }, COLOUR],
  },
  {
    id: 'mound', name: 'Microbe mounds', full: 'Thrombolites', kind: 'Built by microbes', size: 'Drawn 16 to 48 cm across', lengthCm: 34, ready: true,
    intro: 'Not an animal, and not a stone. Mats of microbes trapped mud, layer over layer, until mounds stood on the floor of the lagoon.', toObserve: LOOK, toUnderstand: 'Watch one close by for a while longer.',
    lived: [{ text: 'Mounds built by microbes are found in these rocks.', evidence: 'fossil', source: SETTING }, { text: 'Where the water is too salty for most animals to graze, microbes can still build such mounds today, as in Shark Bay in Australia.', evidence: 'inferred', source: wiki('Shark_Bay') }],
    known: [{ text: 'Sea scorpions turn up in rocks with such mounds more often than chance would explain.', evidence: 'fossil', source: ['Vrazo and others, 2017', 'https://www.cambridge.org/core/product/identifier/S009483731600052X/type/journal_article'] }, { text: 'How large and how close together they stood here is made up.', evidence: 'guess' }],
  },
  {
    id: 'cooksonia', name: 'Cooksonia', full: 'Cooksonia', kind: 'One of the first land plants', size: 'A few centimetres tall. Drawn larger, so that you can see it', lengthCm: 14, ready: true,
    intro: 'A plant without leaves, flowers or real roots: only thin green stalks that fork, with a small cap of spores on each tip.', toObserve: 'Swim to the edge of the water.', toUnderstand: LOOK,
    lived: [{ text: 'Its stalks forked, and spores ripened in caps at their tips.', evidence: 'fossil', source: wiki('Cooksonia') }, { text: 'It grows here along the wet edge of the lagoon.', evidence: 'inferred', source: wiki('Bertie_Group') }],
    known: [{ text: 'Its stalks carried water through fine tubes. All large plants that came later do that too.', evidence: 'inferred', source: wiki('Cooksonia') }, { text: 'Whether any animal lived among the plants here is not known. Nobody is sure if the scorpion <i>Proscorpius</i> lived in the water or beside it.', evidence: 'inferred', source: wiki('Proscorpius') }],
  },
  MEDUSAEGRAPTUS,
];
