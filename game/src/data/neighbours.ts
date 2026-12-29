import type { Creature, Note } from './creatures.ts';

/** Database entries for the animals that share the sea with the three playable ones. */
type Source = [label: string, url: string];
const ROM = (slug: string): Source => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/fossils/${slug}/`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const BRIGGS: Source = ['Briggs, 2015', 'https://doi.org/10.1098/rstb.2014.0313'], FISH: Source = ['Conway Morris and Caron, 2014', 'https://doi.org/10.1038/nature13414'], BANG: Source = ['Royal Ontario Museum', 'https://www.rom.on.ca/blogs/fish-big-bang'];
const WAPTIA: Source = ['Vannier and others, 2018', 'https://doi.org/10.1098/rsos.172206'], EGGS: Source = ['Caron and Vannier, 2016', 'https://doi.org/10.1016/j.cub.2015.11.006'];
const LEGG: Source = ['Legg, 2014', 'https://doi.org/10.1007/s00114-014-1245-4'], ARIA: Source = ['Aria and Caron, 2017', 'https://doi.org/10.1186/s12862-017-1088-7'];
const LOOK = 'Stay close to one and watch it for a few seconds.', AGAIN = 'Watch it again while you live as another of the three animals.', CATCH = 'Watch one from close by for a few seconds, or catch one as Anomalocaris.';
const guess = (text: string): Note => ({ text, evidence: 'guess' });

export const NEIGHBOURS: Creature[] = [
  {
    id: 'marrella', name: 'Marrella', full: 'Marrella splendens', kind: 'Early arthropod', size: 'Up to 2.5 cm long', lengthCm: 2.5, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'A small, feathery swimmer whose head shield sweeps back into long curved spines. Its nickname is the lace crab, though it was not a crab.',
    lived: [
      { text: 'It was an active swimmer that stayed just above the sea floor, rowing with a pair of paddle-shaped limbs.', evidence: 'inferred', source: ROM('marrella-splendens') },
      { text: 'Spines on the inner side of its rear limbs formed a net, which probably caught bits of food from the water and the mud.', evidence: 'inferred', source: ROM('marrella-splendens') },
      { text: 'It grew by moulting. One fossil was buried halfway out of its old skin.', evidence: 'fossil', source: wiki('Marrella') },
      guess('Moving in swarms, and scattering when something big comes near, is chosen for the game.'),
    ],
    known: [
      { text: 'More than 25,000 fossils have been collected, so it is one of the best known animals of its time.', evidence: 'fossil', source: ROM('marrella-splendens') },
      { text: 'It had up to 26 body segments, each with a pair of legs that also carried feathery gills. No eyes have been found.', evidence: 'fossil', source: ROM('marrella-splendens') },
      { text: 'Still argued about: a 1998 study said that its spines shimmered in rainbow colours. Others have questioned that, so it does not shimmer here.', evidence: 'inferred', source: wiki('Marrella') },
    ],
  },
  {
    id: 'waptia', name: 'Waptia', full: 'Waptia fieldensis', kind: 'Early arthropod', size: 'About 1.4 to 6.7 cm long', lengthCm: 6.65, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'It looks a lot like a shrimp, with a thin shield over the front, eyes on stalks, long feelers and a tail fan.',
    lived: [
      { text: 'It swam near the bottom, found its way by sight and touch, and ate small, soft animals.', evidence: 'inferred', source: WAPTIA },
      { text: 'It looked after its young. Some fossils still carry eggs about 2 mm across under the shield, up to 24 of them.', evidence: 'fossil', source: EGGS },
      guess('The sudden flick of the tail that shoots it away is borrowed from living shrimps.'),
    ],
    known: [
      { text: 'Thousands of specimens have been collected.', evidence: 'fossil', source: wiki('Waptia') },
      { text: 'It had four pairs of limbs for walking and feeding, then six pairs with gills for swimming. The five-part rear end has no limbs at all.', evidence: 'fossil', source: WAPTIA },
      { text: 'Family: despite its looks it was not a shrimp. It sits on an early branch of the arthropods that had jaws.', evidence: 'inferred', source: WAPTIA },
    ],
  },
  {
    id: 'metaspriggina', name: 'Metaspriggina', full: 'Metaspriggina walcotti', kind: 'Early fish', size: 'About 6 cm long', lengthCm: 6, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'One of the oldest known fish. It has big eyes that look up and ahead, but no jaws, no bones, and no fins that anyone has found.',
    lived: [
      { text: 'It was an active swimmer, driven by W-shaped blocks of muscle like those in fish today.', evidence: 'inferred', source: FISH },
      { text: 'It had no jaws to bite with, and probably filtered small food from the water.', evidence: 'inferred', source: BANG },
      guess('Swimming in small schools is chosen for the game.'),
    ],
    known: [
      { text: 'It was a mystery until 2012, when a new site called Marble Canyon began to give up dozens of better fossils.', evidence: 'fossil', source: BANG },
      { text: 'Seven pairs of bars held up its gills. The front pair is a little thicker, which may hint at how jaws began: in later fish, the front gill bars became the jaws.', evidence: 'inferred', source: FISH },
      { text: 'Family: an early vertebrate relative, closer to you than Pikaia is.', evidence: 'inferred', source: FISH },
    ],
  },
  {
    id: 'opabinia', name: 'Opabinia', full: 'Opabinia regalis', kind: 'Relative of the first arthropods', size: '4 to 7 cm long, not counting the trunk', lengthCm: 7, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'Five eyes on short stalks, and a bendy trunk with a claw at the end. Nothing alive today looks like it.',
    lived: [
      { text: 'Its trunk could bend back to the mouth, which was under the head and faced backwards. It probably picked up food with the claw and passed it back.', evidence: 'inferred', source: wiki('Opabinia') },
      { text: 'It swam with rows of overlapping flaps along its sides, and steered with a tail like a small fan.', evidence: 'inferred', source: wiki('Opabinia') },
      guess('Feeling through the mud for its food, as it does here, is one idea about how it lived.'),
    ],
    known: [
      { text: 'Fewer than 20 good specimens are known. You are very lucky to meet one.', evidence: 'fossil', source: wiki('Opabinia') },
      { text: 'When a drawing of it was first shown at a scientific meeting in the 1970s, the audience laughed.', source: wiki('Opabinia') },
      { text: 'Family: with Anomalocaris, it shows some of the steps on the way to arthropods such as insects and crabs.', evidence: 'inferred', source: BRIGGS },
      { text: 'Still argued about: whether it had small soft legs under its flaps. They are left out here.', evidence: 'inferred', source: wiki('Opabinia') },
    ],
  },
  {
    id: 'hallucigenia', name: 'Hallucigenia', full: 'Hallucigenia sparsa', kind: 'Lobopod, a walking worm', size: 'Up to 3 cm long', lengthCm: 3, ready: true, toObserve: `${LOOK} Look for them on the stems of sponges.`, toUnderstand: AGAIN,
    intro: 'A soft worm on thin clawed legs, with seven pairs of stiff spines along its back. Its name means that it looked like something from a dream.',
    lived: [
      { text: 'It is often found together with the sponge Vauxia, so it may have climbed on sponges, to eat them or to reach passing food.', evidence: 'inferred', source: ROM('hallucigenia-sparsa') },
      { text: 'The spines are usually explained as protection.', evidence: 'inferred', source: wiki('Hallucigenia') },
      guess('In the game its spines bend the limbs of Anomalocaris. No fossil shows such an attack.'),
    ],
    known: [
      { text: 'In 1977 it was drawn upside down, walking on its spines. In 1991 related fossils from China helped to turn it over.', evidence: 'fossil', source: wiki('Hallucigenia') },
      { text: 'Even then nobody was sure which end was the head. In 2015 a pair of simple eyes and a ring of teeth settled it.', evidence: 'fossil', source: wiki('Hallucigenia') },
      { text: 'Family: usually placed near the velvet worms, which still creep through damp forests today. Its claws are built like theirs, but the link is still debated.', evidence: 'inferred', source: wiki('Hallucigenia') },
    ],
  },
  {
    id: 'wiwaxia', name: 'Wiwaxia', full: 'Wiwaxia corrugata', kind: 'Armoured slug-like animal', size: 'Up to 5 cm long', lengthCm: 5, ready: true, toObserve: LOOK, toUnderstand: AGAIN,
    intro: 'A slow crawler under a coat of overlapping ribbed scales, with two rows of tall spines on its back.',
    lived: [
      { text: 'It crept over the mud on a soft foot like that of a slug, and scraped up food with rows of tiny teeth.', evidence: 'inferred', source: wiki('Wiwaxia') },
      { text: 'The long spines may have been a defence against hunters.', evidence: 'inferred', source: wiki('Wiwaxia') },
      guess('How fast it crawls, and how badly its spines hurt Anomalocaris, are chosen for the game.'),
    ],
    known: [
      { text: 'Scales and spines are often found loose, scattered after the animal died.', evidence: 'fossil', source: wiki('Wiwaxia') },
      { text: 'The smallest known are about 2 mm long, and those under about 1.5 cm have no spines. The spines came as they grew.', evidence: 'fossil', source: wiki('Wiwaxia') },
      { text: 'Still argued about: its family. Many now place it near the molluscs, with snails and squid. Others have argued for the bristle worms.', evidence: 'inferred', source: wiki('Wiwaxia') },
    ],
  },
  {
    id: 'haplophrentis', name: 'Haplophrentis', full: 'Haplophrentis', kind: 'Hyolith, a cone-shelled filter feeder', size: 'Shell up to 4.6 cm long', lengthCm: 4.6, ready: true, toObserve: `${LOOK} Come too close and it shuts its lid.`, toUnderstand: AGAIN,
    intro: 'A cone-shaped shell with a lid. Two curved struts at the front, called helens, propped it up off the mud.',
    lived: [
      { text: 'It sat on the sea floor and held out a crown of 12 to 16 thin tentacles to catch food from the water.', evidence: 'inferred', source: wiki('Haplophrentis') },
      { text: 'The helens seem to have lifted the opening clear of the mud.', evidence: 'inferred', source: wiki('Haplophrentis') },
      { text: 'It was food for Ottoia. Whole shells are found inside the gut of that worm.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      guess('Snapping the lid shut when you come near is a guess from animals that have lids today.'),
    ],
    known: [
      { text: 'For more than a century nobody knew what hyoliths were. Fossils of Haplophrentis with soft parts gave the answer in 2017.', evidence: 'fossil', source: ['Moysiuk and others, 2017', 'https://doi.org/10.1038/nature20804'] },
      { text: 'Family: the tentacles suggest a relative of the brachiopods, or lamp shells, some of which still live in the sea.', evidence: 'inferred', source: ['Moysiuk and others, 2017', 'https://doi.org/10.1038/nature20804'] },
    ],
  },
  {
    id: 'sanctacaris', name: 'Sanctacaris', full: 'Sanctacaris uncata', kind: 'Early relative of spiders and horseshoe crabs', size: '4.6 to 9.3 cm long', lengthCm: 9.3, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'A broad-headed swimmer with five pairs of spiny grasping limbs under its head. The people who found it called it Santa Claws in the field.',
    lived: [
      { text: 'It was probably a hunter. It swam with ten pairs of flap-like limbs and steered with its wide, paddle-shaped tail.', evidence: 'inferred', source: wiki('Sanctacaris') },
      { text: 'It may have eaten animals with hard shells. In the game it leaves you alone.', evidence: 'inferred', source: wiki('Sanctacaris') },
      guess('Its fossils come from Mount Stephen and a different layer of rock, not from the main quarry. It shares this sea so that you can meet it.'),
    ],
    known: [
      { text: 'Its head limbs each carried a second branch like a feeler, for touching as well as grasping.', evidence: 'fossil', source: wiki('Sanctacaris') },
      { text: 'Family: probably an early member of the line that led to spiders, scorpions and horseshoe crabs.', evidence: 'inferred', source: LEGG },
      { text: 'A 2017 study of similar animals agrees that this group was already there in the Cambrian.', evidence: 'inferred', source: ARIA },
    ],
  },
];
