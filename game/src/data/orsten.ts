import { OSCILLATORIOPSIS } from './rooted.ts';
import type { Creature, Note } from './creatures.ts';

const wiki = (page: string): [string, string] => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const EYES: [string, string] = ['Schoenemann and others, 2012', 'https://doi.org/10.1098/rspb.2011.1888'], REHB: [string, string] = ['Walossek, 1993', 'https://foreninger.uio.no/ngf/FOS/pdfs/F&S_32.pdf'], AGN: [string, string] = ['Eriksson and Horn, 2017', 'https://doi.org/10.1016/j.earscirev.2017.08.004'];
const SKARA_WIKI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Skara_(animal)'];
const GUM: [string, string] = ['Maas and others, 2006', 'https://doi.org/10.1016/j.palwor.2006.10.005'], SKARA: [string, string] = ['Eriksson and others, 2012', 'https://doi.org/10.1371/journal.pone.0042582'], OEL: [string, string] = ['Stein and others, 2008', 'https://www.app.pan.pl/archive/published/app53/app53-461.pdf'], PHOS: [string, string] = ['Olempska and others, 2019', 'https://www.app.pan.pl/article/item/app005532018.html'], THREADS: [string, string] = ['Castellani and others, 2018', 'https://epub.ub.uni-muenchen.de/68092/'], DUNG: [string, string] = ['Maeda and others, 2011', 'https://doi.org/10.2110/palo.2010.p10-042r'];
const LOOK = 'Watch one close by for a while.', AGAIN = 'Watch it again as another of the three animals you can play.', FLED = 'Get away from one.';

/** The creature database for the storm-stirred sea over Sweden, about 498 million years ago. */
export const ORSTEN: Creature[] = [
  {
    id: 'henningsmoenicaris', name: 'Henningsmoenicaris', full: 'Henningsmoenicaris scutula', kind: 'Relative of the first crustaceans', size: 'Complete ones are 1 mm long or less. A piece of a body hints at 2.5 mm or more', lengthCm: 0.25, ready: true,
    intro: 'A tiny animal under a bowl-shaped shield, with an eye on the end of each of two long stalks.', toObserve: 'Catch your first prey as this animal, or get away from a bigger one.', toUnderstand: 'Grow up as this animal, or watch it as another one.',
    lived: [
      { text: 'Its two eyes looked at the same thing from two sides, so it could judge how far away that thing was. Together they saw almost all the way round.', evidence: 'inferred', source: EYES },
      { text: 'Such eyes suit an animal that looks for its food and picks it out. It may have been a hunter.', evidence: 'inferred', source: EYES },
      { text: 'The eyes worked in daylight, so it probably lived up near the surface. We brought it down closer to the bottom.', evidence: 'inferred', source: EYES },
      { text: 'What it ate, how it grabbed it, that it had to hold still to see well, and what it could catch at each size are our guesses.', evidence: 'guess' },
      { text: 'When you play as something else, it comes for you first. When you have hidden or got away, it goes after another small animal. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Each eye had fewer than 200 facets. A fly has thousands.', evidence: 'fossil', source: EYES },
      { text: 'Even the most complete one found, about half a millimetre long, may still be a larva: a limb was only beginning to grow. The true adult is not known.', evidence: 'fossil', source: wiki('Henningsmoenicaris') },
      { text: 'Still open: whether the eyes are really its own. They were found loose, and they fit this animal best.', evidence: 'inferred', source: EYES },
    ],
  },
  {
    id: 'rehbachiella', name: 'Rehbachiella', full: 'Rehbachiella kinnekullensis', kind: 'Early crustacean', size: 'From 0.16 mm as a first larva to 1.7 mm for the oldest ones found', lengthCm: 0.17, ready: true,
    intro: 'It begins as a speck with three pairs of limbs, and adds rings and limbs to its body each time it moults.', toObserve: 'Have your first meal as this animal, or watch one close by for a while.', toUnderstand: 'Grow as big as the oldest ones known, or watch it as another animal.',
    lived: [
      { text: 'The youngest swam and fed with their three pairs of head limbs.', evidence: 'inferred', source: REHB },
      { text: 'The older ones probably sieved their food out of the water with rows of bristly legs, close to the bottom or on it.', evidence: 'inferred', source: REHB },
      { text: 'What was in the clouds of food, how thick they were, who hunted it, and that it went up to the light and later in among the threads are our guesses.', evidence: 'guess' },
    ],
    known: [
      { text: 'About thirty stages of growth have been told apart. You live through six of them.', evidence: 'fossil', source: REHB },
      { text: 'The oldest ones found have a body of thirteen rings, twelve of them with limbs. The last limbs are not finished, so the true adult is probably unknown.', evidence: 'inferred', source: REHB },
      { text: 'Its name comes from the hill of Kinnekulle in Sweden, where it was found.', evidence: 'fossil', source: wiki('Rehbachiella') },
      { text: 'It may be an early relative of the fairy shrimps, but that is not certain.', evidence: 'inferred', source: wiki('Rehbachiella') },
    ],
  },
  {
    id: 'agnostus', name: 'Agnostus', full: 'Agnostus pisiformis', kind: 'Agnostid, perhaps a relative of the trilobites', size: 'Up to about 10 mm long', lengthCm: 1, ready: true,
    intro: 'Two shields, front and back, that look almost the same, with two narrow rings in between. It could shut like a clam.', toObserve: 'Have your first meal as this animal, or watch one close by for a while.', toUnderstand: 'Grow up as this animal, or watch it as another one.',
    lived: [
      { text: 'It probably lived close to the soft, fluffy top of the mud and ate the crumbs of dead things there.', evidence: 'inferred', source: AGN },
      { text: 'It swam with two pairs of limbs under its head, and was no fast swimmer.', evidence: 'inferred', source: AGN },
      { text: 'It could fold up until the two shields closed tightly on each other, with everything soft inside.', evidence: 'fossil', source: AGN },
      { text: 'How long it could go without oxygen, how it rode out a storm, and where it fed at each size are our guesses.', evidence: 'guess' },
      { text: 'When you play as something else, it sinks to the fluff to feed and rests for long spells. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'It had no eyes on its back. Small organs on its underside probably sensed light.', evidence: 'inferred', source: AGN },
      { text: 'Its empty shields fill whole layers of the rock. This slice of time is named after it: the Agnostus pisiformis zone.', evidence: 'fossil', source: AGN },
      { text: 'Only very small ones kept their limbs, nine pairs of them. Nothing much over 2 mm did, so the limbs of a big one are drawn after those of the young.', evidence: 'inferred', source: AGN },
      { text: 'Its second name means shaped like a pea.', evidence: 'fossil', source: wiki('Agnostus') },
    ],
  },
  {
    id: 'cambropachycope', name: 'Cambropachycope', full: 'Cambropachycope clarksoni', kind: 'Relative of the first crustaceans', size: 'About 1.5 mm long, though one estimate says 4 mm', lengthCm: 0.15, ready: true,
    intro: 'The front of its head is one single, enormous eye. Two pairs of its limbs are paddles.', toObserve: FLED, toUnderstand: AGAIN,
    lived: [
      { text: 'It was probably a hunter that swam after its food.', evidence: 'inferred', source: wiki('Cambropachycope') },
      { text: 'What it hunted is not known. That it goes for the smallest animals here, and how it stares and darts, are our guesses.', evidence: 'guess' },
      { text: 'In the game it is hungry again soon after a meal, and hunts other small animals as well as you. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'The eye is made of many facets, like that of an insect, but there is only one of it.', evidence: 'fossil', source: wiki('Cambropachycope') },
      { text: 'The best fossil is about 1.5 mm long. A later estimate for the whole animal is about 4 mm, so its size is not settled.', evidence: 'fossil', source: wiki('Cambropachycope') },
    ],
  },
  {
    id: 'skara', name: 'Skara', full: 'Skara anulata', kind: 'Early crustacean', size: 'About 1.2 mm long', lengthCm: 0.12, ready: true,
    intro: 'A slim body of rings, with a small shield over the head like an upturned dinghy.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [
      { text: 'A close relative probably brushed and scraped its food together with the limbs of its head, so this one may have done the same.', evidence: 'inferred', source: SKARA },
      { text: 'That it hops along just above the mud is our guess.', evidence: 'guess' },
      { text: 'Here it comes down to the fluff to feed, and moves on when a spot is used up. Where it fed and for how long is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Behind the head it has eleven rings, and only the first of them carries limbs.', evidence: 'fossil', source: SKARA_WIKI },
      { text: 'A close relative was found in China, so its kind lived far apart in the seas of the time.', evidence: 'fossil', source: SKARA_WIKI },
    ],
  },
  {
    id: 'oelandocaris', name: 'Oelandocaris', full: 'Oelandocaris oelandica', kind: 'Relative of the first crustaceans', size: 'Up to about 1 mm long', lengthCm: 0.1, ready: true,
    intro: 'Its two feelers are long and split into three branches, each with stiff bristles.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [
      { text: 'It most likely swam in open water, and swept food towards its mouth with its long feelers.', evidence: 'inferred', source: OEL },
      { text: 'How quickly it darts away is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'All the ones found so far may be young. How big it became is not known.', evidence: 'inferred', source: OEL },
      { text: 'It is an early branch of the family that led to the crustaceans.', evidence: 'inferred', source: OEL },
    ],
  },
  {
    id: 'martinssonia', name: 'Martinssonia', full: 'Martinssonia elongata', kind: 'Relative of the first crustaceans', size: 'About 1.5 mm long', lengthCm: 0.15, ready: true,
    intro: 'A long, blind animal that keeps close to the mud.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [
      { text: 'It probably lived at the bottom and ate crumbs of dead things.', evidence: 'inferred', source: wiki('Martinssonia') },
      { text: 'The way it creeps and kicks here is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'No trace of eyes has been found on it.', evidence: 'fossil', source: wiki('Martinssonia') },
      { text: 'It is known from 21 fossils, larvae of different ages among them.', evidence: 'fossil', source: wiki('Martinssonia') },
    ],
  },
  {
    id: 'hesslandona', name: 'Hesslandona', full: 'Hesslandona', kind: 'Phosphatocopine, a relative of the crustaceans', size: 'Up to about 3 mm long', lengthCm: 0.3, ready: true,
    intro: 'It carries its whole body between two halves of a shield, like a shrimp inside a clam.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [
      { text: 'Its paddles probably drove a current past its body and brought food to its mouth.', evidence: 'inferred', source: PHOS },
      { text: 'Its kind is often found where there was little oxygen at the bottom.', evidence: 'inferred', source: PHOS },
      { text: 'That it snaps shut when something rushes at it is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Animals of its group are the commonest of those found with their limbs in this rock.', evidence: 'fossil', source: GUM },
      { text: 'They look like the ostracods of today, the tiny seed shrimps, but they are not related closely.', evidence: 'inferred', source: PHOS },
    ],
  },
  {
    id: 'shadow', name: 'Unknown hunter', full: 'Unknown hunter', kind: 'Never found', size: 'Our guess is about 2 cm', lengthCm: 1.9, ready: true,
    intro: 'No fossil of it exists. This one is made up, and it is clear as glass so that you never see much more than an outline.', toObserve: FLED, toUnderstand: AGAIN,
    lived: [
      { text: 'Something probably ate the small animals here. An arrow worm is one good suggestion, and its outline is the one we borrowed.', evidence: 'guess' },
      { text: 'Its size, its speed and the way it strikes are all our guesses.', evidence: 'guess' },
    ],
    known: [
      { text: 'This rock only keeps the soft parts of animals up to about 2 mm long. Anything bigger is missing, except for its hard shell.', evidence: 'fossil', source: GUM },
      { text: 'So a gap in the fossils is not the same as an empty sea. We drew a gap here on purpose.', evidence: 'guess' },
    ],
  },
  OSCILLATORIOPSIS,
];

/** What the microscope teaches: the same for every animal, then what is special about each. */
export const ORSTEN_NOTES: Note[] = [
  { text: 'The skin was coated with phosphate soon after death, before it could rot. That is why the fossils are not flat: you can look at them from every side.', evidence: 'inferred', source: GUM },
  { text: 'The phosphate may have come from droppings, which lie thick in this mud.', evidence: 'inferred', source: DUNG },
  { text: 'Klaus Müller found the first site in 1975. Since then, more than one and a half tonnes of this limestone have been dissolved in acid to free animals with their limbs and bristles still on.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Orsten'] },
  { text: 'The threads you swam among are real too. Bacteria like them were found as fossils in Swedish rock of the same age.', evidence: 'fossil', source: THREADS },
  { text: 'Higher up, this same hill is made of younger limestone, from the Ordovician. More than 130 meteorites have turned up in a quarry there. They fell into the sea after an asteroid broke up about 466 million years ago.', evidence: 'fossil', source: ['Schmitz, 2019', 'https://communities.springernature.com/posts/gigantic-asteroid-collision-in-the-ordovician-period-boosted-biodiversity-on-earth'] },
];
export const ORSTEN_REMAINS: Record<string, { name: string; about: string; note: Note }> = {
  henningsmoenicaris: { name: 'Henningsmoenicaris scutula', about: 'You grew too big to be kept whole. All that is left of you is a broken shield. The complete animal beside it is a young one.', note: { text: 'One broken piece of a body is why scientists think this animal grew to at least 2.5 mm. That yours was a shield is our invention.', evidence: 'inferred', source: EYES } },
  rehbachiella: { name: 'Rehbachiella kinnekullensis', about: 'You are small enough to have been kept whole, down to the bristles.', note: { text: 'Fossils like yours made it possible to follow one kind of animal through about thirty stages of growth.', evidence: 'fossil', source: REHB } },
  agnostus: { name: 'Agnostus pisiformis', about: 'You grew too big to be kept whole. All that is left of you is a broken shield. The complete animal beside it is a young one.', note: { text: 'Shields like yours are among the commonest fossils of Sweden. The ones with limbs are all young, and hardly any is over 2 mm.', evidence: 'fossil', source: AGN } },
};
export const MEANWHILE = 'Meanwhile, elsewhere: the Burgess Shale lies about seven million years behind you. The tiny <i>Bredocaris</i>, from the same kind of rock in Sweden, is still to come.';
