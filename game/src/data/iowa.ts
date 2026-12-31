import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const TEETH: Source = ['Liu and others, 2017', 'https://doi.org/10.1017/jpa.2016.155'], PENTE: Source = ['Lamsdell and others, 2015', 'https://doi.org/10.1186/s12862-015-0443-9'], FAUNA: Source = ['Briggs and others, 2018', 'https://pubs.geoscienceworld.org/gsl/jgs/article/175/6/865/548502'], FIRST: Source = ['Van Roy and others, 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12606246'], SCOTS: Source = ['Aldridge and others, 1993', 'https://doi.org/10.1098/rstb.1993.0082'], WINNE: Source = ['Lamsdell and others, 2015', 'https://doi.org/10.1007/s00114-015-1312-5'];
const LOOK = 'Watch one close by for a while.', FED = 'Have your first meal as this animal, or watch one close by for a while.', GREW = 'Grow up as this animal.', FLED = 'Get away from one, or see it catch something.', CAUGHT = 'Catch one, or watch one close by for a while.', COLOUR: Note = { text: 'The living colours are not known.', evidence: 'guess' };

/** The creature database for the drowned crater at Decorah in Iowa, about 464 million years ago. */
export const IOWA: Creature[] = [
  {
    id: 'iowagnathus', name: 'Iowagnathus', full: 'Iowagnathus grandis', kind: 'Giant conodont', size: 'Perhaps more than 50 cm long', lengthCm: 55, ready: true,
    intro: 'A conodont, one of the eel-shaped animals whose teeth are among the commonest fossils of all. Most were as long as a finger. This one was a giant.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Its mouth held a basket of 15 toothed parts. Whole sets of them have been found lying together.', evidence: 'fossil', source: TEETH }, { text: 'The set was 2 to 3 cm long. Scaled up from smaller conodonts, that makes an animal of perhaps more than half a metre.', evidence: 'inferred', source: TEETH },
      { text: 'That it dived into water without oxygen, to hide and to hunt, is made up for the game.', evidence: 'guess' },
    ],
    known: [
      { text: 'Only its teeth are known. Big eyes, V-shaped muscles and a tail fin are borrowed from small conodonts found whole in Scotland.', evidence: 'inferred', source: SCOTS }, { text: 'About half of all fossils from this place are conodonts, mostly loose teeth. Only about one in ten is a set that stayed together.', evidence: 'fossil', source: FAUNA },
      { text: 'Its sizes as it grew, and its speed, are chosen for play.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'pentecopterus', name: 'Pentecopterus', full: 'Pentecopterus decorahensis', kind: 'Sea scorpion', size: 'Mostly 75 to 100 cm long, perhaps up to 170 cm', lengthCm: 100, ready: true,
    intro: 'A large sea scorpion, named after a Greek warship. When it was described in 2015 it was the oldest sea scorpion known. In 2025 an older one from Morocco was described.', toObserve: LOOK, toUnderstand: FLED,
    lived: [
      { text: 'Its first two pairs of large front limbs were armed with long spines.', evidence: 'fossil', source: PENTE }, { text: 'They were probably used for grasping.', evidence: 'inferred', source: PENTE }, { text: 'It could walk on six legs, and swim with a pair of paddles.', evidence: 'inferred', source: PENTE },
      { text: 'In two young ones, 10 to 15 cm long, the front limbs all look alike. When they changed is not known.', evidence: 'fossil', source: PENTE }, { text: 'That it lay in wait on rocks, sprang at conodonts and ate its own young is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Most of its fossils look like pieces of shed skins, not of dead animals.', evidence: 'inferred', source: PENTE }, { text: 'The top of its head shield was never found, so its eyes are drawn after its relatives.', evidence: 'guess' }, { text: 'The largest, about 1.7 m, is scaled up from plates of its back.', evidence: 'inferred', source: PENTE },
      { text: 'The Moroccan sea scorpion that took away its record is probably a <i>Carcinosoma</i>. You can live as it at Fezouata.', evidence: 'fossil', source: FIRST }, COLOUR,
    ],
  },
  {
    id: 'archeognathus', name: 'Archeognathus', full: 'Archeognathus primus', kind: 'Giant conodont', size: 'Not known. Drawn about 30 cm long', lengthCm: 30, ready: true,
    intro: 'The other giant conodont of the crater. It had only six toothed parts, but heavy ones.', toObserve: LOOK, toUnderstand: FLED,
    lived: [{ text: 'Three pairs of saw-like parts made up its set, more than 13 mm long.', evidence: 'fossil', source: TEETH }, { text: 'It patrols along the edge of the black water and takes small swimmers.', evidence: 'guess' }],
    known: [{ text: 'No study gives a length for it alone, so ours is scaled up from its teeth. Its body here is stout, like that of a conodont from South Africa.', evidence: 'guess' }, { text: 'It was first found in Missouri.', evidence: 'fossil', source: TEETH }, COLOUR],
  },
  {
    id: 'iowaceratiocaris', name: 'Crater Ceratiocaris', full: 'Ceratiocaris winneshiekensis', kind: 'Relative of crabs and shrimps', size: 'Shell 0.3 to 1 cm long', lengthCm: 2.4, ready: true,
    intro: 'A small swimmer with a shell of two halves. Among the larger fossils of the crater, none is more common.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'Its shells lie in the shale in large numbers.', evidence: 'fossil', source: FAUNA }, { text: 'That it swam in swarms, and dived into the black water when chased, is our guess.', evidence: 'guess' }],
    known: [{ text: 'A larger relative lived in the lagoon at Passage Gulf in New York, more than 40 million years later.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Ceratiocaris'] }, COLOUR],
  },
  {
    id: 'decoracaris', name: 'Decoracaris', full: 'Decoracaris hildebrandi', kind: 'Arthropod with a large shield', size: 'Shield up to 8.8 cm long', lengthCm: 16, ready: true,
    intro: 'An animal known from its shield alone, which was large and thin.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'It cruises alone, high over the slope, and watches what is beside and above it.', evidence: 'guess' }, { text: 'When something comes up from the rocks, it darts off, upwards and away.', evidence: 'guess' }], known: [{ text: 'Only the shield is known. Its body, its legs and its eyes are our guess.', evidence: 'guess' }, { text: 'It may have been a thylacocephalan, an odd crustacean with huge eyes. That is not settled.', evidence: 'inferred', source: FAUNA }, { text: 'Its largest shield is almost 9 cm long.', evidence: 'fossil', source: FAUNA }, COLOUR],
  },
  {
    id: 'iosuperstes', name: 'Iosuperstes', full: 'Iosuperstes collisionis', kind: 'Arthropod with two shells', size: 'Shells 1 to 3.2 cm long', lengthCm: 6, ready: true,
    intro: 'A small animal between two shells. Its name means roughly “survivor of the collision”.', toObserve: LOOK, toUnderstand: LOOK,
    lived: [{ text: 'It swims in jerks through open water.', evidence: 'guess' }, { text: 'It shuts its shells and drops when it is startled.', evidence: 'guess' }], known: [{ text: 'Only its shells are known. What it was related to is unknown.', evidence: 'fossil', source: FAUNA }, COLOUR],
  },
  {
    id: 'winneshiekia', name: 'Winneshiekia', full: 'Winneshiekia youngae', kind: 'Early relative of sea scorpions and spiders', size: 'About 6 cm long', lengthCm: 6, ready: true,
    intro: 'A flat animal with a round shield like that of a horseshoe crab. It stands closer to sea scorpions and spiders.', toObserve: CAUGHT, toUnderstand: LOOK,
    lived: [{ text: 'It hovers over the ledges.', evidence: 'guess' }, { text: 'A sea scorpion on the ledge below is what it has to look out for.', evidence: 'guess' }], known: [{ text: 'Four fossils have been found. None of them shows its legs.', evidence: 'fossil', source: WINNE }, { text: 'Its legs and the length of its tail spike are our guess.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'iowafish', name: 'Armoured fish', full: 'Like Astraspis', kind: 'Fish without jaws', size: 'Drawn 13 to 17 cm long', lengthCm: 15, ready: true,
    intro: 'A fish in a coat of small bony plates, without jaws. A few live in the shallows outside the crater.', toObserve: LOOK, toUnderstand: LOOK,
    lived: [{ text: 'It sifts the mud for food.', evidence: 'guess' }, { text: 'It stays in the shallows, where it can see far.', evidence: 'guess' }], known: [{ text: 'Only possible plates of such a fish have been found here. We drew it like <i>Astraspis</i>, a fish from Colorado that lived later.', evidence: 'inferred', source: FAUNA }, COLOUR],
  },
  {
    id: 'leperditicopid', name: 'Bean shell', full: 'A leperditicopid', kind: 'Arthropod with two shells', size: 'Shells 0.8 to 1.8 cm long', lengthCm: 1.8, ready: true,
    intro: 'A small animal between two smooth shells the shape of a bean, like an outsized seed shrimp. What it was related to is not settled.', toObserve: LOOK, toUnderstand: LOOK,
    lived: [{ text: 'It creeps over mud and rock and picks up crumbs.', evidence: 'guess' }, { text: 'It shuts its shells and lies still when something large comes near.', evidence: 'guess' }], known: [{ text: 'Its shells often lie spread open in the shale, like the wings of a butterfly.', evidence: 'fossil', source: FAUNA }, { text: 'Its legs are our guess.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'linguloid', name: 'Tongue shell', full: 'A lingulid brachiopod', kind: 'Lamp shell', size: 'Up to about 2.5 cm long', lengthCm: 3, ready: true,
    intro: 'A shell that is no clam. Lamp shells of this kind still live in warm mud today.', toObserve: LOOK, toUnderstand: LOOK,
    lived: [{ text: 'It strains food from the water that passes.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Lingula_(brachiopod)'] }, { text: 'That it stood in burrows on the edge of the crater is our guess.', evidence: 'guess' }], known: [{ text: 'It is one of the few animals of the sea floor found here.', evidence: 'fossil', source: FAUNA }, COLOUR],
  },
  {
    id: 'iowathreads', name: 'Green threads', full: 'Thread-like algae', kind: 'Seaweed, perhaps a green one', size: 'Drawn 5 to 15 cm long', lengthCm: 10, ready: true,
    intro: 'Soft threads of seaweed. They need light, so they grow only near the top of the slope.', toObserve: 'Look at some from close by.', toUnderstand: 'Look at them for longer.',
    lived: [{ text: 'They hold on to rocks in the bright water.', evidence: 'guess' }, { text: 'Small swimmers hide between them, and a young sea scorpion rakes them out.', evidence: 'guess' }], known: [{ text: 'Thread-like algae lie in the shale. They may have drifted in from shallows nearby.', evidence: 'inferred', source: FAUNA }, { text: 'Their colour, and how thickly they stood, are our guesses.', evidence: 'guess' }],
  },
];
