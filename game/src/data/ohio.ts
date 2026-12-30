import type { Creature } from './creatures.ts';

const WIKI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Isotelus'];
const SURVEY: [string, string] = ['Ohio Geological Survey, 2023', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF6_Shrake_2023.pdf'];

/** The creature database for the sea over Ohio, about 446 million years ago. */
export const OHIO: Creature[] = [
  {
    id: 'isotelus', name: 'Isotelus', full: 'Isotelus maximus', kind: 'Trilobite', size: 'About 37 cm long when complete, and at least 53 cm judging by one broken piece', lengthCm: 37, ready: true,
    intro: 'A trilobite five times as long as the largest ones of the Cambrian level. Its smooth, broad shell is shaped like a plough, with a head and tail that look much alike.',
    toObserve: 'Plough a furrow a metre long.', toUnderstand: 'Find the empty shell of a nautiloid and go right up to it.',
    lived: [
      { text: 'It probably ploughed along just under the surface of the mud, with only its eyes and part of its back showing.', evidence: 'inferred', source: WIKI },
      { text: 'It ate worms and other soft animals. One digging trace from Ohio, the right size and shape for Isotelus, runs into a worm burrow and cuts it off.', evidence: 'fossil', source: WIKI },
      { text: 'Under its head was a hard, forked plate. It may have worked like the claw of a hammer, to pull worms out of the mud.', evidence: 'inferred', source: WIKI },
      { text: 'Young ones could roll up with the head tucked against the tail. They are often found that way in Ohio.', evidence: 'fossil', source: SURVEY },
      { text: 'It may have crept into the empty shells of nautiloids to shed its own shell in safety.', evidence: 'inferred', source: WIKI },
    ],
    known: [
      { text: 'The largest complete one from Ohio was found while digging at Huffman Dam near Dayton. It is 37 cm long and 25.5 cm wide, and the animal here has the same outline.', evidence: 'fossil', source: WIKI },
      { text: 'One fossil from Ohio kept its legs: at least 26 pairs, most of them small ones under the tail.', evidence: 'fossil', source: WIKI },
      { text: 'Two dark strips along the back, dark spines at the corners of the head and a dark patch under each eye may be traces of its real pattern. The colours themselves are not known.', evidence: 'inferred', source: WIKI },
      { text: 'How fast it walked, and how deep its furrows were, are chosen for the game.', evidence: 'guess' },
      { text: 'It is the state fossil of Ohio. A relative from Canada, Isotelus rex, is the largest complete trilobite known, at up to 72 cm.', evidence: 'fossil', source: WIKI },
    ],
  },
];
