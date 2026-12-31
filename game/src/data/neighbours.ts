import type { Creature, Note } from './creatures.ts';

/** Database entries for the animals that share the sea with the three playable ones. */
type Source = [label: string, url: string];
const ROM = (slug: string): Source => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/fossils/${slug}/`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const BRIGGS: Source = ['Briggs, 2015', 'https://doi.org/10.1098/rstb.2014.0313'], FISH: Source = ['Conway Morris and Caron, 2014', 'https://doi.org/10.1038/nature13414'], BANG: Source = ['Royal Ontario Museum', 'https://www.rom.on.ca/blogs/fish-big-bang'];
const WAPTIA: Source = ['Vannier and others, 2018', 'https://doi.org/10.1098/rsos.172206'], EGGS: Source = ['Caron and Vannier, 2016', 'https://doi.org/10.1016/j.cub.2015.11.006'];
const PINCERS: Source = ['Lerosey-Aubril and Ortega-Hernández, 2026', 'https://doi.org/10.1038/s41586-026-10284-2'];
const LEGG: Source = ['Legg, 2014', 'https://doi.org/10.1007/s00114-014-1245-4'], ARIA: Source = ['Aria and Caron, 2017', 'https://doi.org/10.1186/s12862-017-1088-7'];
const LOOK = 'Stay close to one and watch it for a few seconds.', AGAIN = 'Watch it again while you live as another of the three animals.', CATCH = 'Watch one from close by for a few seconds, or catch one as Anomalocaris.';
const guess = (text: string): Note => ({ text, evidence: 'guess' });

const OVATION: Source = ['Caron and Aria, 2017', 'https://doi.org/10.1186/s12862-016-0858-y'], ARMS: Source = ['Royal Ontario Museum', 'https://www.rom.on.ca/blogs/three-cheers-burgess-shale-newest-oddball-animal-worm-waving-arms'];
const BANFF: Source = ['Caron, 2005', 'https://www.cambridge.org/core/journals/earth-and-environmental-science-transactions-of-royal-society-of-edinburgh/article/abs/banffia-constricta-a-putative-vetulicolid-from-the-middle-cambrian-burgess-shale/BE8BE09A5025A6535DBFB1E2A78E4E82'];
const NERVE: Source = ['Vinther and others, 2025', 'https://doi.org/10.1126/sciadv.adu6990'], SQUID: Source = ['University of Bristol', 'https://www.bristol.ac.uk/news/2025/july/ancient-squid-mystery-solved.html'];
const MOON: [string, string] = ['Moon and others, 2023', 'https://doi.org/10.1098/rspb.2022.2490'];
export const NEIGHBOURS: Creature[] = [
  {
    id: 'marrella', name: 'Marrella', full: 'Marrella splendens', kind: 'Early arthropod', size: 'Up to 2.5 cm long', lengthCm: 2.5, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'A small, feathery swimmer whose head shield sweeps back into long curved spines. Its nickname is the lace crab, though it was not a crab.',
    lived: [
      { text: 'It was an active swimmer that stayed just above the sea floor, rowing with a pair of paddle-shaped limbs.', evidence: 'inferred', source: ROM('marrella-splendens') },
      { text: 'Spines on the inner side of its rear limbs formed a net, which probably caught bits of food from the water and the mud.', evidence: 'inferred', source: ROM('marrella-splendens') },
      { text: 'It grew by moulting. One fossil was buried halfway out of its old skin.', evidence: 'fossil', source: ['García-Bellido and Collins, 2004', 'https://doi.org/10.1038/429040a'] },
      guess('Moving in swarms, and scattering when something big comes near, is chosen for the game.'),
      guess('In the game a hungry swarm looks for a good patch, feeds there, and rests. The patches, and how long a meal lasts, are our guess.'),
    ],
    known: [
      { text: 'More than 25,000 fossils have been collected, so it is one of the best known animals of its time.', evidence: 'fossil', source: ROM('marrella-splendens') },
      { text: 'It had up to 26 body segments, each with a pair of legs that also carried feathery branches, probably gills. No eyes have been found.', evidence: 'fossil', source: ROM('marrella-splendens') },
      { text: 'Still argued about: a 1998 study said that its spines shimmered in rainbow colours. Later work on other animals casts doubt on that, so it does not shimmer here.', evidence: 'inferred', source: wiki('Marrella') },
    ],
  },
  {
    id: 'waptia', name: 'Waptia', full: 'Waptia fieldensis', kind: 'Early arthropod', size: 'About 1.4 to 6.7 cm long', lengthCm: 6.65, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'It looks a lot like a shrimp, with a thin shield over the front, eyes on stalks, long feelers and a tail fan.',
    lived: [
      { text: 'It swam near the bottom, found its way by sight and touch, and ate small, soft animals.', evidence: 'inferred', source: WAPTIA },
      { text: 'It looked after its young. Some fossils still carry eggs about 2 mm across under the shield, up to 24 of them.', evidence: 'fossil', source: EGGS },
      guess('The sudden flick of the tail that shoots it away is borrowed from living shrimps.'),
      guess('Here it hunts Liangshanella and small Marrella when it is hungry. That it hunted soft prey is read from its limbs; which prey is our guess.'),
    ],
    known: [
      { text: 'It is common: nearly 1,900 specimens were available for a study in 2018.', evidence: 'fossil', source: WAPTIA },
      { text: 'Behind its feelers it had jaws, a pair of small mouth limbs, and four pairs of clawed limbs for grabbing food. Then came six pairs of feathery limbs for swimming. The long rear end has no limbs at all.', evidence: 'fossil', source: WAPTIA },
      { text: 'Family: despite its looks it was not a shrimp. It was an early arthropod with jaws, perhaps a distant relative of crustaceans and insects.', evidence: 'inferred', source: WAPTIA },
    ],
  },
  {
    id: 'nectocaris', name: 'Nectocaris', full: 'Nectocaris pteryx', kind: 'Swimming hunter, probably a relative of arrow worms', size: 'Up to 7.2 cm long with its tentacles', lengthCm: 7.2, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'A flat, kite-shaped swimmer with two tentacles and big eyes. It looks like a squid, and for years many thought it was related to them.',
    lived: [
      { text: 'It swam mainly by moving the wide fins along its sides.', evidence: 'inferred', source: ROM('nectocaris-pteryx') },
      { text: 'It probably caught small prey, or picked up dead animals, with its two bendy tentacles.', evidence: 'inferred', source: ROM('nectocaris-pteryx') },
      { text: 'A close relative from Greenland was found with the shields of Isoxys, a swimming arthropod, in its gut.', evidence: 'fossil', source: SQUID },
      guess('Its colours, and hunting Marrella and tiny Liangshanella, are chosen for the game. So is meeting it here so often: most of its fossils come from another quarry nearby, and only two from the main one.'),
    ],
    known: [
      { text: 'About 90 fossils are known.', evidence: 'fossil', source: ROM('nectocaris-pteryx') },
      { text: 'Its two eyes, on short stalks, worked like a camera, as ours do.', evidence: 'inferred', source: ROM('nectocaris-pteryx') },
      { text: 'A mistake put right: in 2010 it was described as an early relative of squid. In 2025 its Greenland relative turned out to have a nerve centre on its belly that is otherwise known only from arrow worms and their fossil relatives.', evidence: 'inferred', source: NERVE },
      { text: 'Still argued about: what the funnel under its head was for. It may have sucked in prey, or squirted out water. In the game it does not swim by jet.', evidence: 'inferred', source: NERVE },
    ],
  },
  {
    id: 'metaspriggina', name: 'Metaspriggina', full: 'Metaspriggina walcotti', kind: 'Early fish', size: 'Up to about 7 cm long', lengthCm: 7, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'One of the oldest known fish. It has big eyes that look ahead and to the sides, but no jaws, no bones, and no fins that anyone has found.',
    lived: [
      { text: 'It swam with W-shaped blocks of muscle, like those in fish today.', evidence: 'inferred', source: FISH },
      { text: 'How well it swam is argued about. With no fins, it may have partly drifted.', evidence: 'inferred', source: ['Lerosey-Aubril and Ortega-Hernández, 2024', 'https://doi.org/10.1098/rsos.240350'] },
      { text: 'It had no jaws to bite with, and probably filtered small food from the water.', evidence: 'inferred', source: BANG },
      guess('Swimming in small schools is chosen for the game. So is meeting it here: most of its fossils come from Marble Canyon, and it was very rare at the main quarry.'),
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
      guess('In the game it picks Liangshanella off the mud when it is hungry. What it really ate is not known.'),
    ],
    known: [
      { text: 'Only 42 specimens are known. You are very lucky to meet one.', evidence: 'fossil', source: ROM('opabinia-regalis') },
      { text: 'When a drawing of it was first shown at a scientific meeting in the 1970s, the audience laughed.', source: BRIGGS },
      { text: 'Family: with Anomalocaris, it shows some of the steps on the way to arthropods such as insects and crabs.', evidence: 'inferred', source: BRIGGS },
      { text: 'Still argued about: whether it had small soft legs under its flaps. They are left out here.', evidence: 'inferred', source: wiki('Opabinia') },
    ],
  },
  {
    id: 'hallucigenia', name: 'Hallucigenia', full: 'Hallucigenia sparsa', kind: 'Lobopod, a walking worm', size: 'Up to 3 cm long', lengthCm: 3, ready: true, toObserve: `${LOOK} Some climb on sponges.`, toUnderstand: AGAIN,
    intro: 'A soft worm on thin clawed legs, with seven pairs of stiff spines along its back. Its name means that it looked like something from a dream.',
    lived: [
      { text: 'It is sometimes found with the sponge Vauxia, so it may have climbed on sponges. Nobody has shown that it ate them.', evidence: 'inferred', source: ROM('hallucigenia-sparsa') },
      { text: 'One slab holds seven tiny ones on a dead animal, probably a comb jelly. They may have been sucking up its soft flesh. This comes from a preprint, which other scientists have not yet reviewed.', evidence: 'inferred', source: ['Preprint, 2025', 'https://www.biorxiv.org/content/10.64898/2025.12.28.696761v1'] },
      { text: 'The spines are usually explained as protection.', evidence: 'inferred', source: wiki('Hallucigenia') },
      guess('In the game its spines bend the limbs of Anomalocaris. No fossil shows such an attack.'),
    ],
    known: [
      { text: 'In 1977 it was drawn upside down, walking on its spines. In 1991 related fossils from China helped to turn it over.', evidence: 'fossil', source: wiki('Hallucigenia') },
      { text: 'Even then nobody was sure which end was the head. In 2015 a pair of simple eyes and a ring of teeth settled it.', evidence: 'fossil', source: ['Smith and Caron, 2015', 'https://doi.org/10.1038/nature14573'] },
      { text: 'Family: usually placed near the velvet worms, which still creep through damp forests today. Its claws are built like theirs, but the link is still debated.', evidence: 'inferred', source: ['Smith and Ortega-Hernández, 2014', 'https://doi.org/10.1038/nature13576'] },
    ],
  },
  {
    id: 'ovatiovermis', name: 'Ovatiovermis', full: 'Ovatiovermis cribratus', kind: 'Lobopod, a legged worm that sieved the water', size: 'About 3 cm long with its limbs stretched out', lengthCm: 3, ready: true, toObserve: `${LOOK} Look for it on the sides of sponges, and do not touch it: it folds flat.`, toUnderstand: AGAIN,
    intro: 'A small, soft worm that stood up and waved its long, bristly arms in the water. Its name means a worm that gives a standing ovation.',
    lived: [
      { text: 'It probably fed by sieving. The bristles on its front limbs stand about 0.2 mm apart, so they could have caught very small living things that drifted past.', evidence: 'inferred', source: OVATION },
      { text: 'Its three back pairs of legs are short and stout, each with one strong, hooked claw. They were better for holding on to something hard than for walking over mud.', evidence: 'inferred', source: OVATION },
      { text: 'It may have lived on sponges. Hazelia was common where it was found, but no fossil shows the two together.', evidence: 'inferred', source: OVATION },
      { text: 'It had no spines or plates to protect it. The scientists who described it wonder whether it tasted bad and had colours to warn others, but fossils cannot show that.', evidence: 'inferred', source: OVATION },
      guess('Its yellow and dark red are our guess, after that idea. Folding flat when something comes close, and creeping on when the water brings no food, are chosen for the game.'),
    ],
    known: [
      { text: 'Only two specimens are known, out of about a quarter of a million Burgess Shale fossils in museums. You are very lucky to meet one.', evidence: 'fossil', source: ARMS },
      { text: 'The second one was found by a visitor on a guided hike.', evidence: 'fossil', source: ARMS },
      { text: 'It has nine pairs of limbs. The first two pairs are the longest, more than half as long as its body, with 20 to 30 pairs of bristles on each limb.', evidence: 'fossil', source: OVATION },
      { text: 'It has two tiny eyes, and a mouth with dozens of very small teeth.', evidence: 'fossil', source: OVATION },
      { text: 'Family: a relative of Hallucigenia, which has armour where this one has none. Its ancestors probably had armour and lost it.', evidence: 'inferred', source: OVATION },
      { text: 'A cousin from nearby Mount Stephen, Collinsovermis, probably caught food in the same way, but had spines all along its back.', evidence: 'inferred', source: wiki('Collinsovermis') },
    ],
  },
  {
    id: 'banffia', name: 'Banffia', full: 'Banffia constricta', kind: 'A twisted animal of unknown family', size: 'Up to 10.5 cm long', lengthCm: 10, ready: true, toObserve: `${LOOK} Look for a group lying on the mud.`, toUnderstand: AGAIN,
    intro: 'A stiff front, a soft ringed back, and the whole body twisted like a screw. Scientists still do not agree on what it was.',
    lived: [
      { text: 'It lived on the sea floor. Mud was found in its gut, so it probably swallowed the loose top layer of the mud and lived on the scraps in it.', evidence: 'inferred', source: ROM('banffia-constricta') },
      { text: 'It probably lived in groups. More than 60 lie together on one slab smaller than a sheet of writing paper.', evidence: 'inferred', source: ROM('banffia-constricta') },
      { text: 'The back half bent much more easily than the front.', evidence: 'inferred', source: ROM('banffia-constricta') },
      guess('How far its body turned is our guess, and no fossil shows how it moved. In the game it pushes itself along slowly by waving its back half, and stops when something comes close.'),
    ],
    known: [
      { text: 'The whole body turns in a spiral, clockwise when you look at it from the front.', evidence: 'fossil', source: BANFF },
      { text: 'The front is covered by two smooth shells that have grown together. The back has 40 to 50 rings.', evidence: 'fossil', source: BANFF },
      { text: 'Around the mouth is a crown of three rings, and behind it a single feeler.', evidence: 'fossil', source: BANFF },
      { text: 'It is rare, though more than 300 have been studied. Most come from the upper layers of one place on Fossil Ridge, the Collins Quarry.', evidence: 'fossil', source: ROM('banffia-constricta') },
      { text: 'Still argued about: its family. It may belong with the vetulicolians, strange two-part animals that are perhaps distant relatives of ours. It lacks the pouches along the sides that most of them have.', evidence: 'inferred', source: ROM('banffia-constricta') },
    ],
  },
  {
    id: 'wiwaxia', name: 'Wiwaxia', full: 'Wiwaxia corrugata', kind: 'Armoured slug-like animal', size: 'Up to 5.5 cm long', lengthCm: 5.5, ready: true, toObserve: LOOK, toUnderstand: AGAIN,
    intro: 'A slow crawler under a coat of overlapping ribbed scales, with two rows of tall spines on its back.',
    lived: [
      { text: 'It crept over the mud on a soft foot like that of a slug, and scraped up food with rows of tiny teeth.', evidence: 'inferred', source: wiki('Wiwaxia') },
      { text: 'The long spines may have been a defence against hunters.', evidence: 'inferred', source: wiki('Wiwaxia') },
      guess('How fast it crawls, and how badly its spines hurt Anomalocaris, are chosen for the game.'),
    ],
    known: [
      { text: 'Scales and spines are often found loose, scattered after the animal died.', evidence: 'fossil', source: wiki('Wiwaxia') },
      { text: 'The smallest known are about 2 mm long, and the spines appear only in those longer than about 1 to 1.5 cm.', evidence: 'fossil', source: wiki('Wiwaxia') },
      { text: 'Still argued about: its family. Its mouthparts and foot look like those of a mollusc, but its scales sit in rows like the bristles of a bristle worm. It may be close to the ancestor of both.', evidence: 'inferred', source: ['Zhang and others, 2015', 'https://doi.org/10.1038/srep14810'] },
    ],
  },
  {
    id: 'haplophrentis', name: 'Haplophrentis', full: 'Haplophrentis carinatus', kind: 'Hyolith, a cone-shelled filter feeder', size: 'Usually about 2.5 cm long, up to 4 cm', lengthCm: 4, ready: true, toObserve: `${LOOK} Come too close and it shuts its lid.`, toUnderstand: AGAIN,
    intro: 'A cone-shaped shell with a lid. Two curved struts at the front, called helens, propped it up off the mud.',
    lived: [
      { text: 'It sat on the sea floor and held out a crown of 12 thin tentacles to catch food from the water.', evidence: 'inferred', source: wiki('Haplophrentis') },
      { text: 'The helens seem to have lifted the opening clear of the mud.', evidence: 'inferred', source: wiki('Haplophrentis') },
      { text: 'It was food for Ottoia. Whole shells are found inside the gut of that worm.', evidence: 'fossil', source: ROM('ottoia-prolifica') },
      guess('Snapping the lid shut when you come near is a guess from animals that have lids today.'),
    ],
    known: [
      { text: 'Fossils with soft parts, described in 2017, showed tentacles on both sides of the mouth. What hyoliths were is still argued about.', evidence: 'fossil', source: ['Moysiuk and others, 2017', 'https://doi.org/10.1038/nature20804'] },
      { text: 'Family: some scientists place them near the lamp shells, which still live in the sea. Others place them with the molluscs, or near the root of both groups.', evidence: 'inferred', source: ['Liu and others, 2020', 'https://doi.org/10.1093/nsr/nwz161'] },
    ],
  },
  {
    id: 'sanctacaris', name: 'Sanctacaris', full: 'Sanctacaris uncata', kind: 'Early relative of spiders and horseshoe crabs', size: '4.6 to 9.3 cm long', lengthCm: 9.3, ready: true, toObserve: CATCH, toUnderstand: AGAIN,
    intro: 'A broad-headed swimmer with five pairs of spiny grasping limbs under its head, and a sixth pair like feelers. The people who found it called it Santa Claws in the field.',
    lived: [
      { text: 'It was probably a hunter. It swam with ten pairs of flap-like limbs and steered with its wide, paddle-shaped tail.', evidence: 'inferred', source: wiki('Sanctacaris') },
      { text: 'It may have eaten animals with hard shells. In the game it leaves you alone.', evidence: 'inferred', source: wiki('Sanctacaris') },
      guess('It shares this sea only so that you can meet it. Its fossils come from an older layer of rock.'),
    ],
    known: [
      { text: 'Only five fossils are known, all from an older layer of rock on Mount Stephen.', evidence: 'fossil', source: wiki('Sanctacaris') },
      { text: 'Its spiny head limbs each carried a second branch like a feeler. The sixth pair was mostly feeler, for touching.', evidence: 'fossil', source: ARIA },
      { text: 'Family: probably an early member of the line that led to spiders, scorpions and horseshoe crabs.', evidence: 'inferred', source: LEGG },
      { text: 'In 2026 a relative with true pincers beside its mouth was described from the Cambrian of Utah. That study confirms the place of this group on the line.', evidence: 'inferred', source: PINCERS },
    ],
  },
  {
    id: 'canadaspis', name: 'Canadaspis', full: 'Canadaspis perfecta', kind: 'Shield-bearing early arthropod', size: 'Shield up to 5.2 cm long', lengthCm: 9, ready: true, toObserve: `${LOOK} Look for herds close to the mud.`, toUnderstand: AGAIN,
    intro: 'One of the commonest animals of this sea. A folded shield covers its head and front half, and a bare, spiny tail sticks out behind.',
    lived: [
      { text: 'It lived close to the sea floor and walked with a ripple of its legs, which may also have lifted it into the water.', evidence: 'inferred', source: ROM('canadaspis-perfecta') },
      { text: 'It probably fed on scraps and small particles, from the mud or the water.', evidence: 'inferred', source: ROM('canadaspis-perfecta') },
      { text: 'Empty shields lie together in the rock, which suggests that many moulted at the same time and place.', evidence: 'inferred', source: ['Haug and others, 2013', 'https://doi.org/10.1186/1741-7007-11-64'] },
      guess('The moving herds are a guess. So is hiding in the middle of one.'),
    ],
    known: [
      { text: 'More than 5,000 specimens are known. It makes up almost 9 in every 100 animals counted in the Walcott Quarry.', evidence: 'fossil', source: ROM('canadaspis-perfecta') },
      { text: 'Only the shield has a published size, 0.8 to 5.2 cm. It covers about half of the body, so the size picture is an estimate.', evidence: 'inferred', source: ROM('canadaspis-perfecta') },
      { text: 'It has eight pairs of two-branched legs, and a tail part of seven rings without any legs.', evidence: 'fossil', source: ROM('canadaspis-perfecta') },
    ],
  },
  {
    id: 'cambroraster', name: 'Cambroraster', full: 'Cambroraster falcatus', kind: 'Mud-raking cousin of Anomalocaris', size: 'Up to 30 cm long', lengthCm: 30, ready: true, toObserve: `${LOOK} It leaves a cloud of mud behind it.`, toUnderstand: AGAIN,
    intro: 'A flat hunter under a huge horseshoe-shaped head shield. Its eyes look up through two notches, and two sets of long, curved rakes hang in front of its mouth.',
    lived: [
      { text: 'It probably pushed its rakes through the mud and sifted out small buried animals, then passed them to its round, toothed mouth.', evidence: 'inferred', source: ['Moysiuk and Caron, 2019', 'https://doi.org/10.1098/rspb.2019.1079'] },
      { text: 'Still argued about: another study says that its rakes were for filtering food out of the water.', evidence: 'inferred', source: ['De Vivo and others, 2021', 'https://doi.org/10.1098/rspb.2021.1176'] },
      guess('The worms, the food and the cloud of mud it leaves behind are guesses about what raking would do. So is hiding in that cloud.'),
      guess('Most of its fossils come from rocks about 40 km away. It shares this sea so that you can meet it.'),
      guess('It moves on when a patch of mud has been raked over, and rests now and then. That is our guess.'),
    ],
    known: [
      { text: 'More than 100 specimens are known, most of them from Marble Canyon and Tokumm Creek. Pieces were also found on Mount Stephen and Mount Field, near this site.', evidence: 'fossil', source: ROM('cambroraster-falcatus') },
      { text: 'Its short body had 11 rings with gills across the back. The last eight carried a pair of flaps each, largest at the front. The first three show smaller gills and no sign of flaps.', evidence: 'fossil', source: ['Moysiuk and Caron, 2019', 'https://doi.org/10.1098/rspb.2019.1079'] },
      { text: 'Its small tail fan was probably made of two pairs of blades.', evidence: 'inferred', source: ['Moysiuk and Caron, 2019', 'https://doi.org/10.1098/rspb.2019.1079'] },
      { text: 'Family: a radiodont, like Anomalocaris, but from a branch with rakes instead of grasping spines.', evidence: 'inferred', source: ['Moysiuk and Caron, 2019', 'https://doi.org/10.1098/rspb.2019.1079'] },
    ],
  },
  {
    id: 'burgessomedusa', name: 'Burgessomedusa', full: 'Burgessomedusa phasmiformis', kind: 'Jellyfish', size: 'Bell up to 20 cm tall', lengthCm: 20, ready: true, toObserve: `${LOOK} Keep away from the tentacles.`, toUnderstand: AGAIN,
    intro: 'A tall, clear bell with more than 90 short tentacles around its rim. It drifts slowly through the water.',
    lived: [
      { text: 'It probably swam by beating its bell, and caught prey with its tentacles.', evidence: 'inferred', source: MOON },
      { text: 'One bell has the remains of a trilobite and another arthropod inside it. It may have caught them, but they could also have been buried together.', evidence: 'inferred', source: MOON },
      guess('Its living relatives sting, so it probably did too. How strong the sting was is our guess, and so is Anomalocaris getting a numb limb from it.'),
      guess('Its fossils come from other beds than most of the animals here. It shares this sea so that you can meet it.'),
      guess('In the game it eats small swimmers that drift under its bell. That is a guess from its living relatives.'),
    ],
    known: [
      { text: 'It was described in 2023 from 182 fossils. Some keep the stomach and what are probably the egg or sperm organs.', evidence: 'fossil', source: MOON },
      { text: 'Jellyfish are almost all water and rot fast, so fossils this good are very rare.', evidence: 'inferred', source: MOON },
      { text: 'Family: a true swimming jellyfish, on the branch that includes the box jellies.', evidence: 'inferred', source: MOON },
    ],
  },
  {
    id: 'liangshanella', name: 'Liangshanella', full: 'Liangshanella burgessensis', kind: 'Bradoriid, a tiny early arthropod with a two-part shell', size: 'Shell about 0.7 to 4.3 mm long', lengthCm: 0.43, ready: true, toObserve: `${LOOK} It is only a few millimetres long, so look closely at the mud.`, toUnderstand: 'Watch it again as the other small animal: Olenoides or Pikaia.',
    intro: 'A crumb-sized animal under a thin shell of two halves, joined along the back. It is the commonest animal in the main quarry.',
    lived: [
      { text: 'It probably lived on the sea floor and fed on scraps or tiny prey.', evidence: 'inferred', source: ROM('liangshanella-burgessensis') },
      { text: 'It was probably food for larger animals.', evidence: 'inferred', source: ROM('liangshanella-burgessensis') },
      guess('Living in patches, darting off when touched, and how many empty shells lie on the mud are chosen for the game.'),
      guess('Each patch of them wanders to where there is food on the mud. That is chosen for the game, and so is who eats them.'),
    ],
    known: [
      { text: 'Thousands have been found. At the main quarry it makes up nearly 12 of every 100 animals counted, more than any other kind.', evidence: 'fossil', source: ROM('liangshanella-burgessensis') },
      { text: 'Its shell was thin and was not hardened with minerals. A straight hinge joined the halves, and small pits inside show where a muscle was attached.', evidence: 'fossil', source: ROM('liangshanella-burgessensis') },
      { text: 'Its limbs and feelers here are borrowed from related animals, because its own are not known. It probably had very small eyes or none, so none are shown.', evidence: 'inferred', source: ROM('liangshanella-burgessensis') },
      { text: 'Family: a bradoriid. Relatives of the same genus lived in what are now China, Australia, Russia, Greenland and Antarctica.', source: ROM('liangshanella-burgessensis') },
    ],
  },
  {
    id: 'elrathina', name: 'Elrathina', full: 'Elrathina cordillerae', kind: 'Trilobite', size: 'About 2 cm long, up to 2.8 cm', lengthCm: 2.8, ready: true, toObserve: LOOK, toUnderstand: AGAIN,
    intro: 'A small, tapering trilobite with a half-round head, a long row of narrow segments and a tiny tail.',
    lived: [
      { text: 'It walked over the mud and probably fed on small particles of food in it.', evidence: 'inferred', source: ROM('elrathina-cordillerae') },
      { text: 'It was probably able to live where the water held very little oxygen.', evidence: 'inferred', source: ROM('elrathina-cordillerae') },
      { text: 'Trilobites of its general type, small ptychopariids, are the main food found inside Sidneyia. Which species they were is harder to say.', evidence: 'fossil', source: ['Zacaï and others, 2016', 'https://doi.org/10.1016/j.asd.2015.09.003'] },
      guess('Its walking speed, and stopping still when something big comes near, are chosen for the game.'),
      guess("In the game it feeds where the mud is rich, and Sidneyia hunts it. Small trilobites of a kind like it were found in Sidneyia's gut."),
    ],
    known: [
      { text: 'About a quarter of the trilobites collected at the main quarry are this one.', evidence: 'fossil', source: ROM('elrathina-cordillerae') },
      { text: 'It has 17 to 19 segments behind the head. The model here has 18.', evidence: 'fossil', source: ROM('elrathina-cordillerae') },
      { text: 'A few rare fossils also keep its feelers and its thin, two-branched limbs.', evidence: 'fossil', source: ROM('elrathina-cordillerae') },
      { text: 'Family: a trilobite, but not a close relative of Olenoides, which belongs to a different order.', source: ROM('elrathina-cordillerae') },
    ],
  },
];
