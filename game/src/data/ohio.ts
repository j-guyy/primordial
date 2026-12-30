import type { Creature } from './creatures.ts';

const WIKI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Isotelus'];
const SURVEY: [string, string] = ['Ohio Geological Survey, 2023', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF6_Shrake_2023.pdf'];

const MEGA: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Megalograptus'];
const MEGASURVEY: [string, string] = ['Ohio Geological Survey, 2021', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'];
const DUSERI: [string, string] = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/atlas/mollusca/cephalopoda/orthocerida/proteoceratidae/treptoceras/treptoceras-duseri/'];
const PETERMAN: [string, string] = ['Peterman and Ritterbush, 2021', 'https://doi.org/10.7717/peerj.11797'];
const JAWS: [string, string] = ['Eriksson and Bergman, 2003', 'https://lup.lub.lu.se/record/309567'];

/** The creature database for the sea over Ohio, about 446 million years ago. */
export const OHIO: Creature[] = [
  {
    id: 'isotelus', name: 'Isotelus', full: 'Isotelus maximus', kind: 'Trilobite', size: 'About 37 cm long when complete, and at least 53 cm judging by one broken piece', lengthCm: 37, ready: true,
    intro: 'A trilobite five times as long as the largest ones of the Cambrian level. Its smooth, broad shell is shaped like a plough, with a head and tail that look much alike.',
    toObserve: 'Follow a burrow to its end and eat the worm.', toUnderstand: 'Survive a moult until your new shell has hardened.',
    lived: [
      { text: 'It probably ploughed along just under the surface of the mud, with only its eyes and part of its back showing.', evidence: 'inferred', source: WIKI },
      { text: 'It ate worms and other soft animals. One digging trace from Ohio, the right size and shape for Isotelus, runs into a worm burrow and cuts it off.', evidence: 'fossil', source: WIKI },
      { text: 'Under its head was a hard, forked plate. It may have worked like the claw of a hammer, to pull worms out of the mud.', evidence: 'inferred', source: WIKI },
      { text: 'It could roll up with the head tucked against the tail, which shut its legs and soft underside inside the hard shell. Young ones have been found that way in Warren County, Ohio.', evidence: 'fossil', source: SURVEY },
      { text: 'That rolling up made a hanging nautiloid let go, that it dug in during storms, and that young ones already hunted worms like the adults are our guesses.', evidence: 'guess' },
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
  {
    id: 'megalograptus', name: 'Megalograptus', full: 'Megalograptus williamsae', kind: 'Sea scorpion', size: 'About 50 cm long', lengthCm: 50, ready: true,
    intro: 'A sea scorpion, distantly related to spiders and scorpions. Its longest pair of limbs is covered in spines and reaches out in front like a rake.',
    toObserve: 'Watch it for a while, or let it chase you.', toUnderstand: 'Escape from it twice. In a calm sea, stay near it for longer.',
    lived: [
      { text: 'It probably grabbed its food with the big spiny limbs and tore it up with the smaller pair in front of them.', evidence: 'inferred', source: MEGA },
      { text: 'Droppings found with a close relative, Megalograptus ohioensis, hold pieces of Isotelus and of its own kind.', evidence: 'fossil', source: MEGASURVEY },
      { text: 'It was probably not built to crush hard shell, so freshly moulted trilobites would have suited it best.', evidence: 'inferred', source: MEGA },
      { text: 'Behind the walking legs it had a pair of paddles. The blades beside its tail spine may have helped it steer.', evidence: 'inferred', source: MEGA },
      { text: 'How fast it was, how long it could chase, and that small ones hunted small Isotelus are chosen for the game.', evidence: 'guess' },
    ],
    known: [
      { text: 'This species was found near Clarksville, Ohio, by Carrie Williams, in a bed full of trilobites. Only pieces are known: a tail blade and bits of the back and limbs.', evidence: 'fossil', source: MEGA },
      { text: 'The animal here takes its shape from Megalograptus ohioensis, a better known relative 49 to 78 cm long from younger rocks in Ohio.', evidence: 'inferred', source: MEGA },
      { text: 'In that relative the great front limbs are about three and a half times as long as the head, and the body is widest at the third segment.', evidence: 'fossil', source: MEGA },
      { text: 'Two pairs of rounded blades sit beside the tail spine. They could close like scissors.', evidence: 'fossil', source: MEGA },
    ],
  },
  {
    id: 'treptoceras', name: 'Treptoceras', full: 'Treptoceras duseri', kind: 'Nautiloid, a relative of squid and octopus', size: 'Shell up to 46 cm long and 5.5 cm wide', lengthCm: 46, ready: true,
    intro: 'An animal with arms and a head like a squid, in a long, straight shell. The shell was divided into chambers, and the animal lived in the last and widest one.',
    toObserve: 'Watch it for a while, or let it drop on you.', toUnderstand: 'Roll up until it lets go, or dodge it twice. In a calm sea, stay near it for longer.',
    lived: [
      { text: 'Models of long, straight shells in water hang with the head down. They move well up and down, but only slowly sideways.', evidence: 'inferred', source: PETERMAN },
      { text: 'Animals like it could have sunk onto food on the sea floor from above, and shot upwards to get away.', evidence: 'inferred', source: PETERMAN },
      { text: 'That Treptoceras ate young trilobites is our guess. No fossil shows what it fed on.', evidence: 'guess' },
    ],
    known: [
      { text: 'One layer of shale in southwest Ohio holds so many of its shells, most of them complete, that it is named after it.', evidence: 'fossil', source: DUSERI },
      { text: 'Some shells still show dark lines running lengthwise. They are thought to be left over from its colour pattern, so the stripes here are real, but their colour is not known.', evidence: 'fossil', source: DUSERI },
      { text: 'Its soft body has never been found. The ten plain arms, the eyes and the skin are guesses based on its living relatives.', evidence: 'guess' },
    ],
  },
  {
    id: 'oenonites', name: 'Oenonites', full: 'Oenonites', kind: 'Jawed bristle worm', size: 'Its length is not known. The largest in the game is about 9 cm', lengthCm: 9, ready: true,
    intro: 'A worm with a set of hard, dark jaws. It is the main food of Isotelus in this sea.',
    toObserve: 'Eat one.', toUnderstand: 'Eat five in one life.',
    lived: [
      { text: 'Bristle worms with jaws were very common here. More than 50,000 of their tiny jaws have been collected around Cincinnati, and Oenonites is usually among the most common kinds.', evidence: 'fossil', source: JAWS },
      { text: 'Digging traces from Ohio show that something the size and shape of Isotelus went after worms in their burrows. Which kind of worm it was is not known.', evidence: 'inferred', source: WIKI },
      { text: 'That it fled along its burrow, and how the burrow showed on the mud, are chosen for the game.', evidence: 'guess' },
    ],
    known: [
      { text: 'Only the jaws are known from here, because the soft body rotted away. The rest of the animal follows living bristle worms.', evidence: 'inferred', source: JAWS },
      { text: 'About 40 to 50 kinds of jawed worm have been told apart in these rocks by their jaws alone.', evidence: 'fossil', source: JAWS },
    ],
  },
];
