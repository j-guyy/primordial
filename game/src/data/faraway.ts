import type { Note } from './creatures.ts';

/** An animal of the same period that lived somewhere else. It can be read about from the start, and is never met in the sea. */
export interface FarCard { id: string; name: string; full: string; kind: string; where: string; when: string; size: string; lengthCm: number; intro: string; facts: Note[] }

const REX: [string, string] = ['Rudkin and others, 2003', 'https://www.cambridge.org/core/journals/journal-of-paleontology/article/abs/worlds-biggest-trilobiteisotelus-rex-new-species-from-the-upper-ordovician-of-northern-manitoba-canada/055501529DC4DFBB308024AD413A3B4E'];
const PENTE: [string, string] = ['Lamsdell and others, 2015', 'https://doi.org/10.1186/s12862-015-0443-9'];
const AEGIR: [string, string] = ['Van Roy and others, 2015', 'https://doi.org/10.1038/nature14256'];
const YALE: [string, string] = ['Yale University, 2015', 'https://news.yale.edu/2015/03/11/giant-sea-creature-hints-early-arthropod-evolution'];
const ELLIOTT: [string, string] = ['Elliott, 1987', 'https://doi.org/10.1126/science.237.4811.190'];
const HARDING: [string, string] = ['Dearden and others, 2023', 'https://doi.org/10.1038/s41586-023-06538-y'];
const TAIL: [string, string] = ['Pradel and others, 2006', 'https://doi.org/10.1098/rsbl.2006.0557'];
const GABBOTT: [string, string] = ['Gabbott and others, 1995', 'https://doi.org/10.1038/374800a0'];
const wiki = (page: string): [string, string] => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];

/** Six famous animals of the Ordovician that did not live in Ohio. */
export const FARAWAY: FarCard[] = [
  {
    id: 'isotelusrex', name: 'Isotelus rex', full: 'Isotelus rex', kind: 'Trilobite', where: 'Manitoba, Canada', when: 'About the same time as the sea in Ohio', size: 'More than 70 cm long', lengthCm: 70,
    intro: 'The largest complete trilobite ever found, a close relative of the one you can play.',
    facts: [
      { text: 'It lay in rocks from a warm, shallow sea near the equator, on the shore of Hudson Bay today.', evidence: 'fossil', source: REX },
      { text: 'Almost every other trilobite would have looked small beside it. Most kinds are only a few centimetres long.', evidence: 'fossil', source: wiki('Trilobite') },
      { text: 'The model here is the Ohio <i>Isotelus</i>, because the two are built alike. The real one differs in detail.', evidence: 'guess' },
    ],
  },
  {
    id: 'farPentecopterus', name: 'Pentecopterus', full: 'Pentecopterus decorahensis', kind: 'Sea scorpion', where: 'Iowa, United States', when: 'At least 10 million years before the sea in Ohio', size: 'Mostly 75 to 100 cm long, and perhaps up to 170 cm', lengthCm: 170,
    intro: 'The oldest sea scorpion known when it was described, and an early relative of Megalograptus.',
    facts: [
      { text: 'More than 150 pieces were found, some of them from young animals.', evidence: 'fossil', source: PENTE },
      { text: 'It lived in the water of a crater, about 5.6 km across, that was probably made by a meteorite.', evidence: 'inferred', source: PENTE },
      { text: 'Two pairs of limbs pointed forwards and carried large spines, probably to catch prey.', evidence: 'inferred', source: PENTE },
      { text: 'It has no blades beside its tail, unlike Megalograptus, so it was probably the poorer swimmer of the two.', evidence: 'inferred', source: PENTE },
      { text: 'The greatest length is worked out from a few large pieces, not from a whole animal.', evidence: 'inferred', source: PENTE },
    ],
  },
  {
    id: 'farAegirocassis', name: 'Aegirocassis', full: 'Aegirocassis benmoulai', kind: 'Relative of Anomalocaris', where: 'Morocco', when: 'About 480 million years ago', size: 'More than 2 m long', lengthCm: 200,
    intro: 'A gentle giant that sieved tiny food out of the water, as the largest whales do today.',
    facts: [
      { text: 'Its front limbs carry combs of fine bristles, which suit straining the water, not catching prey.', evidence: 'inferred', source: AEGIR },
      { text: 'Each segment of its body has two pairs of flaps, one above the other. That helped to work out how the legs of insects and crabs began.', evidence: 'fossil', source: AEGIR },
      { text: 'It was one of the largest animals of its time.', evidence: 'inferred', source: YALE },
      { text: 'Where its eyes sat, and its colours, are guesses here. They follow its relatives.', evidence: 'guess' },
    ],
  },
  {
    id: 'astraspis', name: 'Astraspis', full: 'Astraspis desiderata', kind: 'Fish without jaws', where: 'Colorado, United States', when: 'About 458 to 453 million years ago', size: 'About 20 cm long', lengthCm: 20,
    intro: 'An armoured fish. We found no fish reported from the rocks of this level, but this one swam in another sea over North America.',
    facts: [
      { text: 'One fossil shows an eye socket, eight gill openings in a row and the whole tail.', evidence: 'fossil', source: ELLIOTT },
      { text: 'Its armour is made of many small bony plates with star-shaped bumps. Its name means "star shield".', evidence: 'fossil', source: wiki('Astraspis') },
      { text: 'It lived in shallow water close to the shore, probably in a lagoon.', evidence: 'inferred', source: HARDING },
    ],
  },
  {
    id: 'sacabambaspis', name: 'Sacabambaspis', full: 'Sacabambaspis janvieri', kind: 'Fish without jaws', where: 'Bolivia', when: 'More than 450 million years ago', size: 'About 35 cm long', lengthCm: 35,
    intro: 'A fish with both eyes at the very front of its head, like the headlights of a car.',
    facts: [
      { text: 'A flat shield covered its head from above and a deep one from below, and narrow scales covered the rest.', evidence: 'fossil', source: wiki('Sacabambaspis') },
      { text: 'More than 30 were found crowded together. A great storm probably washed fresh water and mud over them.', evidence: 'inferred', source: wiki('Sacabambaspis') },
      { text: 'Only one fossil shows the tail fin well: a fin above, a smaller one below, and a long lobe behind.', evidence: 'fossil', source: TAIL },
      { text: 'It had no other fins, so it probably did not steer well.', evidence: 'guess' },
    ],
  },
  {
    id: 'promissum', name: 'Promissum', full: 'Promissum pulchrum', kind: 'Conodont, an eel-shaped relative of fish', where: 'South Africa', when: 'Near the end of the Ordovician', size: 'About 40 cm long', lengthCm: 40,
    intro: 'For over a century, conodonts were known only from tiny teeth. This giant is one of the few with parts of the body preserved.',
    facts: [
      { text: 'One fossil keeps its eyes, its teeth and some of its muscles, down to the fibres.', evidence: 'fossil', source: GABBOTT },
      { text: 'Muscles around the eyes suggest a fairly well developed brain, and place conodonts among the early relatives of fish.', evidence: 'inferred', source: GABBOTT },
      { text: 'The fossil itself is a piece about 11 cm long. The full length is an estimate.', evidence: 'inferred', source: wiki('Promissum') },
      { text: 'Its fins and the shape of its tail here follow smaller conodonts.', evidence: 'guess' },
    ],
  },
];
