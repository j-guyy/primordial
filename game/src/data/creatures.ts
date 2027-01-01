import { CANADACHOIA, CHANCELLORIA, DICTYOPHYCUS, HAZELIA, MARPOLIA, TAKAKKAWIA, VAUXIA } from './rooted.ts';
import type { Evidence } from './olenoides.ts';
import { NEIGHBOURS } from './neighbours.ts';
import { OHIO } from './ohio.ts';
import { CHENGJIANG } from './chengjiang.ts';
import { FEZOUATA } from './fezouata.ts';
import { ZAPLA_LIFE } from './zapla.ts';
import { IOWA } from './iowa.ts';
import { REEF_ANIMALS } from './herefordshire-reef.ts';
import { QUJING } from './qujing.ts';
import { BERTIE } from './bertie.ts';
import { ORSTEN } from './orsten.ts';
import { GOGO_ANIMALS } from './gogo.ts';
import { SHALE_ANIMALS } from './cleveland.ts';
import { RHYNIE_ANIMALS } from './rhynie.ts';
import { MORE_RHYNIE } from './rhynie-more.ts';
import { PLAIN_ANIMALS } from './greenland-plain.ts';
import { GULCH_ANIMALS } from './bear-gulch.ts';
import { POOL_ANIMALS } from './texas.ts';
import { MAT_ANIMALS } from './nilpena.ts';
import { KAROO_ANIMALS } from './karoo.ts';
import { RIFT_ANIMALS } from './madagascar.ts';
import { FOREST_ANIMALS } from './joggins.ts';
import { TIDE_ANIMALS } from './garnett.ts';
import { CAIRO_ANIMALS } from './cairo.ts';

/** The creature database. Text is data, so a new period only needs a new list. */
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
const PREY: [string, string] = ['Bicknell and others, 2023', 'https://doi.org/10.1098/rspb.2023.0638'];
const wiki = (page: string): [string, string] => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];

export const BURGESS_SHALE: Creature[] = [
  {
    id: 'olenoides', name: 'Olenoides', full: 'Olenoides serratus', kind: 'Trilobite', size: 'Up to 9 cm long', lengthCm: 9, ready: true,
    intro: 'A trilobite with a hard shell on its back, pairs of legs all along the body, and feelers at both ends.',
    toObserve: 'Dig up a meal and eat it.', toUnderstand: 'Survive a moult until your new shell has hardened.',
    lived: [
      { text: 'It walked over the sea floor and could probably make short swims.', evidence: 'inferred', source: ROM('olenoides-serratus') },
      { text: 'It could probably dig into the mud with its legs. How far they could bend was measured in 28 fossils.', evidence: 'inferred', source: LEGS },
      { text: 'It ate soft food. The spines at the base of its legs are long and thin, and a computer model shows they were poor at crushing shell.', evidence: 'inferred', source: LIMBS },
      { text: 'Some Cambrian trilobites hunted worms. In Sweden, their digging traces run straight down onto worm burrows, too often to be chance. We do not know that Olenoides did the same.', evidence: 'fossil', source: TRACE },
      { text: 'Like crabs today, it had to shed its whole shell to grow, and was soft until the new one hardened.', evidence: 'inferred', source: HURT },
    ],
    known: [
      { text: 'Shells are common, but the Burgess Shale also kept legs, feelers and gills. That is how we know what was under the shell.', evidence: 'fossil', source: ROM('olenoides-serratus') },
      { text: 'Trilobites looked out through crystal. The lenses of their eyes were made of calcite, the mineral in limestone. A 2019 study doubted that they were like this in life, and a later one found no good evidence against it.', evidence: 'inferred', source: ['A 2021 study of trilobite eyes', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8027602'] },
      { text: 'Some specimens carry bite-shaped gaps that had begun to heal, with new spines growing. Those animals were probably attacked, got away and moulted again.', evidence: 'fossil', source: HURT },
      { text: 'Still argued about: how many legs it had under its head. A 2024 study argues for four pairs, not three, and the model here follows it.', evidence: 'inferred', source: ['Hou and Hopkins, 2024', 'https://doi.org/10.1111/pala.12723'] },
      { text: 'Still argued about: who did the biting. Your scar in the game comes from Sidneyia, but no fossil proves it.', evidence: 'guess' },
      { text: 'What it ate at each size is our guess: scraps when very young, then worms, then small swimmers such as Marrella. No gut contents show its food.', evidence: 'guess' },
      { text: 'Family: an arthropod, like insects, crabs and spiders. Trilobites lasted more than 250 million years and left no living descendants.', source: wiki('Trilobite') },
    ],
  },
  {
    id: 'sidneyia', name: 'Sidneyia', full: 'Sidneyia inexpectans', kind: 'Early arthropod', size: 'At least 16 cm long', lengthCm: 16, ready: true,
    intro: 'The hunter that young trilobites need to watch for. Broad and smooth, with eyes on stalks, a narrow abdomen and a tail fan.',
    toObserve: 'As Olenoides, be noticed by one and see how it hunts. In a calm sea, or once you are grown, stay near one.', toUnderstand: 'Be caught by one, or get away from two hunts. In a calm sea, or once you are grown, stay near one for longer.',
    lived: [
      { text: 'Its last meals are still inside it: mostly small trilobites, with some brachiopods and probably worms.', evidence: 'fossil', source: ZACAI },
      { text: 'It could crush shells. A computer model of its leg bases performs much like the horseshoe crab, which cracks clams today.', evidence: 'inferred', source: CRUSH },
      { text: 'It fed low on the sea floor. It may have scavenged as well as hunted, and does not seem to have been picky.', evidence: 'inferred', source: ZACAI },
      { text: 'How fast it ran, and how far away it could notice you, are chosen for the game.', evidence: 'guess' },
    ],
    known: [
      { text: 'Broken shell collected in a pocket near the end of its gut. Reading that pocket is like reading a menu 505 million years old.', evidence: 'fossil', source: ZACAI },
      { text: 'That is why Sidneyia is the main hunter of trilobites here: small trilobites are found inside this animal. They belong to small kinds, such as Elrathina, not to Olenoides.', evidence: 'fossil', source: ZACAI },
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
      { text: 'Small cone-shaped animals called hyoliths are often found in its gut, swallowed whole. Small trilobites have been found there too.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      { text: 'It probably hunted, and it ate the dead too. One slab holds at least five of them around the body of a Sidneyia, and a second slab shows four.', evidence: 'inferred', source: ['Vannier, 2012', 'https://doi.org/10.1371/journal.pone.0052200'] },
      { text: 'Some living priapulids rest upright in their burrows with the tip of the snout at the surface of the mud, or just above it.', evidence: 'inferred', source: ['Kesidis and others, 2019', 'https://doi.org/10.1098/rspb.2018.2505'] },
      { text: 'In the game Ottoia looks out of its burrow in the same way, a little further, and pulls back when something hurries up to it. That is our guess.', evidence: 'guess' },
      { text: 'Trilobites eating it is our guess. Worm-hunting trilobites are known from Cambrian traces elsewhere, and the prey there may have been this kind of worm.', evidence: 'guess', source: TRACE },
    ],
    known: [
      { text: 'Thousands of fossils are known, most of them curled into a U. A dark line down the middle is the gut, sometimes still holding mud or a last meal.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      { text: 'Some worms of this group lived like hermit crabs. In China, four were found tucked inside the empty shells of hyoliths, in rock about 500 million years old. No Ottoia has been found like that.', evidence: 'inferred', source: ['Durham University, 2021', 'https://phys.org/news/2021-11-ancient-penis-worms-hermit-crab.html'] },
      { text: 'The smallest are about 1 cm long and look like small adults, so they probably did not change shape much as they grew.', evidence: 'inferred', source: ROM('ottoia-prolifica') },
      { text: 'Family: a priapulid. A few kinds of priapulid worm still burrow in sea mud today.', source: wiki('Priapulida') },
    ],
  },
  {
    id: 'pikaia', name: 'Pikaia', full: 'Pikaia gracilens', kind: 'Early chordate', size: 'Up to 5.5 cm long', lengthCm: 5.5, ready: true,
    intro: 'A thin, flat swimmer with two small feelers and no eyes. It is one of the oldest known relatives of animals with a backbone, and that includes you.',
    toObserve: 'Feed as one, or catch one.', toUnderstand: 'Live as one until it is fully grown.',
    lived: [
      { text: 'It swam by bending its body from side to side, using rows of muscle blocks. Its muscles seem to have been the slow kind, so it was no sprinter.', evidence: 'inferred', source: ['Lacalli, 2012', 'https://doi.org/10.1186/2041-9139-3-12'] },
      { text: 'Mud in its gut suggests that it fed on bits of food in the mud. It could swim freely but probably spent time on the bottom too.', evidence: 'inferred', source: ROM('pikaia-gracilens') },
      { text: 'It was rare. It makes up only about 3 in every 10,000 animals collected from its rock layer.', evidence: 'fossil', source: ROM('pikaia-gracilens') },
      { text: 'Living in small groups, hiding among sponges, rooting in the mud, feeding high in the water, and being hunted by Waptia when small and by Anomalocaris when larger are choices for the game. No fossil shows any of them.', evidence: 'guess' },
    ],
    known: [
      { text: 'A study of 114 specimens counted about 100 muscle blocks, a head with two lobes and two feelers, and at least nine pairs of small growths behind the head. It found no eyes.', evidence: 'fossil', source: ['Conway Morris and Caron, 2012', 'https://doi.org/10.1111/j.1469-185X.2012.00220.x'] },
      { text: 'A 2024 study argued that it had been drawn upside down for years. It recognised a gut and a nerve cord, and turned the animal over. You are playing the new version.', evidence: 'inferred', source: ['Mussini and others, 2024', 'https://doi.org/10.1016/j.cub.2024.05.026'] },
      { text: 'Family: the branch that leads to all chordates, the group of fish, frogs, birds and people. It is a side branch, not our direct ancestor.', evidence: 'inferred', source: ['Mussini and others, 2024', 'https://doi.org/10.1016/j.cub.2024.05.026'] },
    ],
  },
  {
    id: 'anomalocaris', name: 'Anomalocaris', full: 'Anomalocaris canadensis', kind: 'Radiodont', size: 'About 34 to 38 cm long, not counting front limbs and tail fan', lengthCm: 38, ready: true,
    intro: 'One of the giants of its sea. It swam with rows of side flaps, saw with large eyes on stalks, and seized food with two spiny limbs.',
    toObserve: 'Be hunted by one, watch it catch something, or make a catch as one.', toUnderstand: 'As one, find out which food its limbs cannot handle.',
    lived: [
      { text: 'Its front limbs were built for speed and soft prey. In a computer model they could snap out quickly, but hard shell would have damaged them.', evidence: 'inferred', source: PREY },
      { text: 'It probably chased soft swimmers in bright, open water, with the limbs stretched out in front to slip through the water.', evidence: 'inferred', source: PREY },
      { text: 'Tests on a model suggest that its fan-shaped tail helped it to turn quickly.', evidence: 'inferred', source: ['Sheppard and others, 2018', 'https://doi.org/10.1093/icb/icy014'] },
      { text: 'Its speed, how long it lasts without food, its taste for Pikaia and fresh-moulted trilobites, and which other soft animals it goes after are chosen for the game. So is the idea that grown ones hunted the young.', evidence: 'guess' },
    ],
    known: [
      { text: 'Its name means strange shrimp. The first fossils found were loose front limbs, and they were taken for the bodies of shrimps.', evidence: 'fossil', source: wiki('Anomalocaris') },
      { text: 'It is rare in the main quarry here, with fewer than 50 pieces, mostly loose limbs and mouthparts. About ten whole bodies come from the Raymond Quarry close by.', evidence: 'fossil', source: ROM('anomalocaris-canadensis') },
      { text: 'A close relative from Australia had an estimated 24,000 or more lenses in each eye, among the sharpest eyes of its time.', evidence: 'inferred', source: ['Paterson and others, 2020', 'https://doi.org/10.1126/sciadv.abc6721'] },
      { text: 'Still argued about: whether it ever ate trilobites. Healed bites were long blamed on it, but the 2023 model of its limbs says hard shell was beyond it.', evidence: 'inferred', source: PREY },
      { text: 'Family: a radiodont, an early branch on the way to arthropods such as insects and crabs. None are alive today.', source: wiki('Radiodonta') },
    ],
  },
  ...NEIGHBOURS,
  DICTYOPHYCUS, HAZELIA, VAUXIA, TAKAKKAWIA, CHANCELLORIA, CANADACHOIA, MARPOLIA,
];
/** Every period together. The journal keeps them all, whichever level is open. */
export const CREATURES: Creature[] = [...BURGESS_SHALE, ...CHENGJIANG, ...ORSTEN, ...FEZOUATA, ...ZAPLA_LIFE, ...IOWA, ...OHIO, ...REEF_ANIMALS, ...QUJING, ...BERTIE, ...RHYNIE_ANIMALS, ...MORE_RHYNIE, ...CAIRO_ANIMALS, ...GOGO_ANIMALS, ...SHALE_ANIMALS, ...PLAIN_ANIMALS, ...GULCH_ANIMALS, ...FOREST_ANIMALS, ...TIDE_ANIMALS, ...POOL_ANIMALS, ...RIFT_ANIMALS, ...KAROO_ANIMALS, ...MAT_ANIMALS];

export const EVIDENCE: Record<Evidence, string> = { fossil: 'Fossil evidence', inferred: 'Inferred', guess: 'Our guess' };
