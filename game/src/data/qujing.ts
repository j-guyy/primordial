import { KUANTICRINOID } from './rooted.ts';
import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const doi = (who: string, id: string): Source => [who, `https://doi.org/${id}`];
const FIRST = doi('Zhu and others, 2013', '10.1038/nature12617'), BODY = doi('Nature Communications, 2023', '10.1038/s41467-023-43557-9'), MEGA = doi('Choo and others, 2014', '10.1038/srep05242'), FANGS = doi('Nature, 2026', '10.1038/s41586-025-10008-y'), CUSHIONS: Source = ['The Conversation, 2026', 'https://theconversation.com/new-fossil-reveals-the-weird-tooth-cushions-of-an-apex-predator-from-425-million-years-ago-274122'], GUI = doi('Zhu and others, 2009', '10.1038/nature07855'), HIPS = doi('Zhu and others, 2012', '10.1371/journal.pone.0035103'), QILIN = doi('Zhu and others, 2016', '10.1126/science.aah3764'), FAUNA = doi('Choo and others, 2017', '10.1371/journal.pone.0170929'), SHIELD = doi('Shan and others, 2024', '10.7717/peerj.18760'), SIDES = doi('Gai and others, 2022', '10.1038/s41586-022-04897-6'), WATER = doi('A 2026 study of the setting', '10.3389/fevo.2026.1860860');
const LOOK = 'Watch one close by for a while.', FED = 'Have your first meal as this animal, or watch one close by for a while.', GREW = 'Grow up as this animal.', FLED = 'Get away from one, or see it catch something.', COLOUR: Note = { text: 'The living colours are not known.', evidence: 'guess' };

/** The creature database for the bay at Qujing, about 423 million years ago. */
export const QUJING: Creature[] = [
  {
    id: 'entelognathus', name: 'Entelognathus', full: 'Entelognathus primordialis', kind: 'Armoured fish with jaws', size: 'About 21 cm long', lengthCm: 21, ready: true,
    intro: 'A fish in armour with a face a little like yours. Its jaws were made of the same bones as the jaws of all bony fish, and of people.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Plates of bone covered its head and shoulders. Scales covered the rest.', evidence: 'fossil', source: BODY }, { text: 'It had spines in front of the fin on its back and the one under its tail.', evidence: 'fossil', source: BODY },
      { text: 'A groove ran along each side. Fish today feel moving water with such a line. In the game it reaches much further than in a real fish.', evidence: 'inferred', source: BODY }, { text: 'It hides between corals when small, digs in the mud when larger, and fights for a place of its own.', evidence: 'guess' },
    ],
    known: [
      { text: 'Before it was found, most scientists thought that the first fish with jaws looked like sharks, and that bony jaws came later.', evidence: 'inferred', source: FIRST }, { text: 'How big the young were, and how fast they grew, is not known. The sizes here are chosen for play.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'dunyu', name: 'Dunyu', full: 'Dunyu longiforus', kind: 'Armoured fish without jaws', size: 'Head shield up to 8.5 cm long', lengthCm: 19, ready: true,
    intro: 'A flat fish under a wide shield of bone. It had no jaws, and its mouth was on the underside. Its name means “shield fish”.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Its eyes sat on top of the shield and looked up.', evidence: 'fossil', source: SHIELD }, { text: 'The long slit between its eyes let in water, which left again through six pairs of openings underneath.', evidence: 'inferred', source: SHIELD },
      { text: 'A relative, <i>Tujiaaspis</i>, had a long fin along each side. A computer model showed that such fins lift a fish as it swims, like the wings of a glider.', evidence: 'inferred', source: SIDES }, { text: 'It glides over the mud to feed, and hides by lying flat in it.', evidence: 'guess' },
    ],
    known: [
      { text: 'Only its head shield has ever been found. Its body, its fins and its tail are borrowed from <i>Tujiaaspis</i>, which lived about 13 million years earlier.', evidence: 'guess', source: SIDES }, { text: 'So its full length, about 19 cm here, is a guess too, and so is how small the young were.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'megamastax', name: 'Megamastax', full: 'Megamastax amblyodus', kind: 'Early bony fish', size: 'About 1 m long', lengthCm: 105, ready: true,
    intro: 'The largest animal with a backbone known from its time. Its name means “big mouth”.', toObserve: LOOK, toUnderstand: FLED,
    lived: [
      { text: 'It had a long, narrow skull, small eyes and a hooked snout.', evidence: 'fossil', source: FANGS }, { text: 'Fangs for piercing stood on cushions inside its mouth. They suit soft, slippery prey, not shells.', evidence: 'inferred', source: CUSHIONS },
      { text: 'It hunts whatever is near, and gives up on prey that hides between corals.', evidence: 'guess' },
    ],
    known: [
      { text: 'Its length is worked out from its jaws: about 1 m, with estimates from 65 to 122 cm.', evidence: 'inferred', source: MEGA }, { text: 'It was once thought to crush shells. A better skull, described in 2026, showed that the “crushing teeth” were what the cushions stood on.', evidence: 'fossil', source: FANGS },
      { text: 'Its fins and tail follow other early bony fish.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'guiyu', name: 'Guiyu', full: 'Guiyu oneiros', kind: 'Early bony fish', size: 'About 35 cm long', lengthCm: 35, ready: true,
    intro: 'An early bony fish, known from nearly its whole body. Its name means “ghost fish”.', toObserve: LOOK, toUnderstand: FLED,
    lived: [{ text: 'Big spines stood on its back, its chest and its hips, and thick shiny scales covered it.', evidence: 'fossil', source: GUI }, { text: 'Its hips carried plates of bone, as in the armoured fish.', evidence: 'fossil', source: HIPS }, { text: 'It waits at the edge of the corals for small fish, and flees from <i>Megamastax</i>.', evidence: 'guess' }],
    known: [{ text: 'It was first described as a relative of lungfish, and so of us. Some newer studies place it earlier, before the bony fish split up.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Guiyu_oneiros'] }, { text: 'It was long the oldest bony fish known from nearly its whole body. In 2026 a tiny one was described that is about ten million years older.', evidence: 'fossil', source: ['Zhu and others, 2026', 'https://doi.org/10.1038/s41586-026-10125-2'] }, { text: 'Its tail was not preserved. The one here follows other early bony fish.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'qilinyu', name: 'Qilinyu', full: 'Qilinyu rostrata', kind: 'Armoured fish with jaws', size: 'Armour nearly 13 cm long', lengthCm: 20, ready: true,
    intro: 'A long-headed fish in a box of bone, with a mouth and nostrils on the underside. It is named after the qilin, a beast of Chinese legend.', toObserve: LOOK, toUnderstand: 'Watch it for longer.',
    lived: [{ text: 'With its mouth and nostrils underneath, it probably fed on the sea floor.', evidence: 'inferred', source: QILIN }, { text: 'What it picked out of the mud is not known.', evidence: 'guess' }],
    known: [{ text: 'It helps to show how the jaws of bony fish came from the plates of armoured fish.', evidence: 'inferred', source: QILIN }, { text: 'Only the front of it is well known, so the tail and the full length here are guesses.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'spinyfish', name: 'Spiny fish', full: 'Spiny fish', kind: 'Acanthodians, early kin of sharks', size: 'A few centimetres long', lengthCm: 6, ready: true,
    intro: 'Slim little fish with a stiff spine in front of nearly every fin. Only scraps of them have been found here.', toObserve: LOOK, toUnderstand: 'Watch them for longer.',
    lived: [{ text: 'Spiny fish of this group lived in the bay.', evidence: 'fossil', source: FAUNA }, { text: 'They swim in loose groups and dive between the corals when something big comes.', evidence: 'guess' }],
    known: [{ text: 'Today most scientists count them among the first relatives of the sharks.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Acanthodii'] }, { text: 'Their shape and size here follow better known relatives of later times.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'kuantitrilobite', name: 'Trilobite', full: 'Trilobite', kind: 'Trilobite', size: 'Drawn 4 to 7 cm long', lengthCm: 6, ready: true,
    intro: 'Trilobites had already lived in the sea for a hundred million years, and new hunters with jaws were now among them.', toObserve: LOOK, toUnderstand: 'Bite one open, or watch one for longer.',
    lived: [{ text: 'Trilobites lived on the mud of this bay.', evidence: 'fossil', source: WATER }, { text: 'Many trilobites of this time could roll up into a ball.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Trilobite'] }, { text: 'That fish here ate them is likely, but no bitten one has been found.', evidence: 'guess' }],
    known: [{ text: 'We could not find out which kinds lived here, so this is a plain one that stands for them all.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'kuantibrachiopod', name: 'Lamp shell', full: 'Lamp shell', kind: 'Brachiopod', size: 'Drawn 2 to 4 cm wide', lengthCm: 3, ready: true,
    intro: 'It looks like a clam, but is not related to one. Between its two valves a feathery ring strains food from the water.', toObserve: LOOK, toUnderstand: 'Watch it for longer.',
    lived: [{ text: 'Lamp shells lived in this bay.', evidence: 'fossil', source: WATER }, { text: 'They live by straining tiny food from the water, as the few living kinds still do.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Brachiopod'] }],
    known: [{ text: 'The shape here is a plain one that stands for several kinds.', evidence: 'guess' }, { text: 'Their loose valves lie on the mud with bits of sea lily. How much of the sea floor such shell beds covered is our guess, and so are the dark films between them.', evidence: 'guess' }, COLOUR],
  },
  {
    id: 'kuanticoral', name: 'Corals', full: 'Corals', kind: 'Relatives of sea anemones', size: 'Drawn 10 to 40 cm tall', lengthCm: 30, ready: true,
    intro: 'Corals of kinds that have all died out grew on the mud here. Each one is a colony of many small animals.', toObserve: 'Look at some from close by.', toUnderstand: 'Look at them for longer.',
    lived: [{ text: 'Corals grew in this bay.', evidence: 'fossil', source: WATER }, { text: 'How thickly they stood is not known. We found nothing that shows a reef here, so these are loose thickets on mud.', evidence: 'guess' }, { text: 'That fish hid between them is our guess, from how fish use corals today.', evidence: 'guess' }],
    known: [{ text: 'We could not find out which kinds grew here. Bushes, fences, domes and small cups are four shapes that many corals of this age had.', evidence: 'guess' }, { text: 'These old corals are not the ancestors of today’s reef corals. Both groups had sea anemones as relatives.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Rugosa'] }, COLOUR],
  },
  {
    id: 'seedshrimp', name: 'Seed shrimps', full: 'Ostracods', kind: 'Tiny crustaceans in a shell', size: 'Drawn about 1 cm long. Most were around 1 mm', lengthCm: 1, ready: true,
    intro: 'A shrimp-like animal folded up between two small shells, so that it looks like a seed with legs.', toObserve: LOOK, toUnderstand: 'Watch some for longer.',
    lived: [{ text: 'We found no report of them from this bay. We put them here because they lived in seas of this age.', evidence: 'guess', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Ostracod'] }, { text: 'That they sat on corals, dug themselves in and were the food of young fish is our guess.', evidence: 'guess' }],
    known: [{ text: 'Seed shrimps with their legs and gills still in place were found in England, in rocks about as old as these. <i>Colymbosathon</i> was about 5 mm long.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Colymbosathon'] }, { text: 'They are still common today, in the sea and in ponds.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Ostracod'] }, { text: 'We draw them far too large and bright orange, so that you can see what to eat.', evidence: 'guess' }],
  },
  KUANTICRINOID,
];
