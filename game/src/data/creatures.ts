import type { Evidence } from './olenoides.ts';

/** The creature database for the Burgess Shale. Text is data, so a new period only needs a new list. */
export interface Note { text: string; evidence?: Evidence; source?: [label: string, url: string] }
export interface Creature {
  id: string; name: string; full: string; kind: string; size: string; lengthCm: number;
  intro: string; ready: boolean;
  lived: Note[]; known: Note[];
  /** What the player has to do to open the second and third parts. */
  toObserve: string; toUnderstand: string;
}

const ROM = (slug: string): [string, string] => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/fossils/${slug}/`];
const ZACAI: [string, string] = ['Zacaï and others, 2016', 'https://doi.org/10.1016/j.asd.2015.09.003'];
const CRUSH: [string, string] = ['Bicknell and others, 2018', 'https://doi.org/10.1098/rspb.2018.1935'];
const LIMBS: [string, string] = ['Bicknell and others, 2021', 'https://doi.org/10.1098/rspb.2020.2075'];
const LEGS: [string, string] = ['Losso and others, 2025', 'https://doi.org/10.1186/s12915-025-02335-3'];
const TRACE: [string, string] = ['Jensen, 1990', 'https://doi.org/10.1111/j.1502-3931.1990.tb01779.x'];
const HURT: [string, string] = ['Bicknell and Smith, 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10613439'];
const wiki = (page: string): [string, string] => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];

const later = (id: string, name: string): Creature => ({ id, name, full: name, kind: '', size: '', lengthCm: 0, intro: '', ready: false, lived: [], known: [], toObserve: '', toUnderstand: '' });

export const CREATURES: Creature[] = [
  {
    id: 'olenoides', name: 'Olenoides', full: 'Olenoides serratus', kind: 'Trilobite', size: 'Up to 9 cm long', lengthCm: 9, ready: true,
    intro: 'This is you. A trilobite with a hard shell on its back, a pair of legs under every segment, and feelers at both ends.',
    toObserve: 'Dig up a meal and eat it.', toUnderstand: 'Survive a moult until your new shell has hardened.',
    lived: [
      { text: 'It walked over the sea floor, dug into the mud and could probably make short swims.', evidence: 'inferred', source: LEGS },
      { text: 'It ate soft food. The spines at the base of its legs are long and thin, and a computer model shows they were poor at crushing shell.', evidence: 'inferred', source: LIMBS },
      { text: 'Some Cambrian trilobites hunted worms. In Sweden, their digging traces run straight down onto worm burrows, too often to be chance. We do not know that Olenoides did the same.', evidence: 'fossil', source: TRACE },
      { text: 'Like crabs today, it had to shed its whole shell to grow, and was soft until the new one hardened.', evidence: 'inferred', source: HURT },
    ],
    known: [
      { text: 'Shells are common, but the Burgess Shale also kept legs, feelers and gills. That is how we know what was under the shell.', evidence: 'fossil', source: ROM('olenoides-serratus') },
      { text: 'Some specimens carry bite-shaped gaps that had begun to heal, with new spines growing. Those animals were attacked, got away and moulted again.', evidence: 'fossil', source: HURT },
      { text: 'Still argued about: who did the biting. Your scar in the game comes from Sidneyia, but no fossil proves it.', evidence: 'guess' },
      { text: 'Family: an arthropod, like insects, crabs and spiders. Trilobites lasted more than 250 million years and left no living descendants.', source: wiki('Trilobite') },
    ],
  },
  {
    id: 'sidneyia', name: 'Sidneyia', full: 'Sidneyia inexpectans', kind: 'Early arthropod', size: 'At least 16 cm long', lengthCm: 16, ready: true,
    intro: 'The hunter you need to watch for. Broad and smooth, with eyes on stalks, a narrow abdomen and a tail fan.',
    toObserve: 'Be noticed by one, and see how it hunts.', toUnderstand: 'Be caught by one, or get away from two hunts.',
    lived: [
      { text: 'Its last meals are still inside it: mostly small trilobites, with some brachiopods and probably worms.', evidence: 'fossil', source: ZACAI },
      { text: 'It could crush shells. A computer model of its leg bases performs much like the horseshoe crab, which cracks clams today.', evidence: 'inferred', source: CRUSH },
      { text: 'It fed low on the sea floor. It may have scavenged as well as hunted, and does not seem to have been picky.', evidence: 'inferred', source: ZACAI },
      { text: 'How fast it ran, and how far away it could notice you, are chosen for the game.', evidence: 'guess' },
    ],
    known: [
      { text: 'Broken shell collected in a pocket near the end of its gut. Reading that pocket is like reading a menu 505 million years old.', evidence: 'fossil', source: ZACAI },
      { text: 'That is why Sidneyia hunts you here and Anomalocaris does not: young trilobites are found inside this animal.', evidence: 'fossil', source: ZACAI },
      { text: 'Still argued about: how much of its food it caught alive, and how much was already dead.', evidence: 'inferred', source: ZACAI },
      { text: 'Family: an early arthropod on a branch close to the trilobites, but without their hard, mineral shell.', source: wiki('Sidneyia') },
    ],
  },
  {
    id: 'ottoia', name: 'Ottoia', full: 'Ottoia prolifica', kind: 'Priapulid worm', size: '1 to 15 cm long', lengthCm: 15, ready: true,
    intro: 'A burrowing worm with a toothed snout it could turn inside out. The ones you dig up are young.',
    toObserve: 'Eat one.', toUnderstand: 'Eat five.',
    lived: [
      { text: 'It lived in the mud and moved around in it.', evidence: 'inferred', source: ROM('ottoia-prolifica') },
      { text: 'It was a hunter too. Small cone-shaped animals called hyoliths are often found in its gut, swallowed whole.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      { text: 'It also ate the dead: one slab holds nine of them around the body of a Sidneyia.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      { text: 'Trilobites eating it is our guess. Worm-hunting trilobites are known from Cambrian traces elsewhere, and the prey there may have been this kind of worm.', evidence: 'guess', source: TRACE },
    ],
    known: [
      { text: 'Thousands of fossils are known, most of them curled into a U. A dark line down the middle is the gut, still full of mud.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      { text: 'The smallest are about 1 cm long and look like small adults, so they probably did not change shape much as they grew.', evidence: 'inferred', source: ROM('ottoia-prolifica') },
      { text: 'Family: a priapulid. A few kinds of priapulid worm still burrow in sea mud today.', source: wiki('Priapulida') },
    ],
  },
  later('anomalocaris', 'Anomalocaris'), later('pikaia', 'Pikaia'), later('marrella', 'Marrella'), later('hallucigenia', 'Hallucigenia'), later('wiwaxia', 'Wiwaxia'),
];

export const EVIDENCE: Record<Evidence, string> = { fossil: 'Fossil evidence', inferred: 'Inferred', guess: 'Our guess' };
