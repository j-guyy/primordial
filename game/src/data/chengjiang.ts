import { ALLONNIA, CHINACHOIA, SINOCYLINDRA } from './rooted.ts';
import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const COUNT: Source = ['Zhao and others, 2010', 'https://doi.org/10.1007/s11430-010-4087-8'], DELTA: Source = ['Saleh and others, 2022', 'https://doi.org/10.1038/s41467-022-29246-z'], AGE: Source = ['Yang and others, 2018', 'https://doi.org/10.1144/jgs2017-103'], FISH_BED: Source = ['Han and others, 2006', 'https://doi.org/10.1007/s11434-005-2151-0'];
const CARE: Source = ['Fu and others, 2018', 'https://doi.org/10.1186/s12862-018-1262-6'], DOUBT: Source = ['A 2026 study in PeerJ', 'https://doi.org/10.7717/peerj.20483'], MUD: Source = ['University of Cambridge', 'https://www.cam.ac.uk/node/74862'], SWEEP: Source = ['A 2026 study in Royal Society Open Science', 'https://doi.org/10.1098/rsos.260892'];
const CLAWS: Source = ['Wu and others, 2023', 'https://doi.org/10.1093/nsr/nwad284'], ISO: Source = ['Fu and others, 2011', 'https://doi.org/10.4202/app.2010.0090'], WORM: Source = ['Han and others, 2007', 'https://www.app.pan.pl/article/item/app52-423.html'], BEDS: Source = ['Gaines and others, 2012', 'https://doi.org/10.1073/pnas.1111784109'], RUST: Source = ['Oxford University Museum', 'https://palaeobiology.web.ox.ac.uk/node/982646'], YUN: Source = ['Tian and others, 2022, reported by EurekAlert', 'https://www.eurekalert.org/news-releases/957799'], BRAD: Source = ['Zhai and others, 2019', 'https://doi.org/10.1038/s42003-019-0573-5'];
const EYES: Source = ['Lei and others, 2026', 'https://doi.org/10.1038/s41586-025-09966-0'], YUN_NOT: Source = ['He and others, 2023', 'https://doi.org/10.1126/science.ade9707'];
const HAIYAN: Source = ['Yang and others, 2020', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7544619/'], COLLINS: Source = ['Caron and others, 2010', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2833208'];
const GILLS: Source = ['Ou and others, 2012', 'https://doi.org/10.1186/1741-7007-10-81'], ELDONIA: Source = ['Chen, Zhu and Zhou, 1995', 'https://app.pan.pl/archive/published/app40/app40-213.pdf'], ARMOURED: Source = ['Ramsköld and Hou, 1991', 'https://doi.org/10.1038/351225a0'];
const LOOK = 'Watch one close by for a while.', AGAIN = 'Watch it again as another of the three animals you can play.', FLED = 'Get away from one.';

/** The creature database for the muddy delta at Chengjiang, about 518 million years ago. */
export const CHENGJIANG: Creature[] = [
  {
    id: 'haikouichthys', name: 'Haikouichthys', full: 'Haikouichthys ercaicunensis', kind: 'One of the first fish', size: 'About 2.5 cm long', lengthCm: 2.5, ready: true,
    intro: 'A fish the length of a paper clip, without jaws, bones or scales, and perhaps with four eyes.', toObserve: 'Have your first meal as this animal, or watch one close by for a while.', toUnderstand: 'Grow up as this animal, or watch it as another one.',
    lived: [
      { text: 'It was probably a lively swimmer that filtered small bits of food out of the water.', evidence: 'inferred', source: wiki('Haikouichthys') },
      { text: 'One layer of rock only 5 mm thick is packed with them, so many died together. That they lived in shoals, and were safer there, is our guess.', evidence: 'guess', source: FISH_BED },
      { text: 'What the second pair of eyes was good for is not known. Here it lets you see wider and notice shadows early. That is our guess.', evidence: 'guess' },
      { text: 'That a shoal whirls up food, and that larger ones dare to eat scraps under a feeding hunter, are choices for the game. No fossil shows them.', evidence: 'guess' },
    ],
    known: [
      { text: 'It had a skull, gills, bent blocks of muscle and a fin along its back. More than 500 fossils were known by 2003.', evidence: 'fossil', source: wiki('Haikouichthys') },
      { text: 'A 2026 study reads two dark spots between its eyes as a second, smaller pair of eyes. They used to be taken for nostrils.', evidence: 'inferred', source: EYES },
      { text: 'It is an early relative of every animal with a backbone, and so of you.', evidence: 'inferred', source: wiki('Haikouichthys') },
      { text: 'It had no hard skin to shed, so it grows here without moulting. How long that took is not known.', evidence: 'guess' },
    ],
  },
  {
    id: 'fuxianhuia', name: 'Fuxianhuia', full: 'Fuxianhuia protensa', kind: 'Early relative of insects, spiders and crabs', size: 'From 1 to 8 cm long', lengthCm: 8, ready: true,
    intro: 'A flat walker with a crowd of legs under its plates, and a pair of stout limbs under its head that nobody can quite explain.', toObserve: 'Have your first meal as this animal, or watch one close by for a while.', toUnderstand: 'Grow up as this animal, or watch it as another one.',
    lived: [
      { text: 'In 2013 it was thought to sweep mud into its mouth with the limbs under its head. Newer studies cast doubt on that. We kept it because it is good to play.', evidence: 'guess', source: MUD },
      { text: 'How it fed is not settled. A 2018 study of close relatives points to hunters or scavengers.', evidence: 'inferred', source: ['Yang and others, 2018', 'https://doi.org/10.1038/s41467-017-02754-z'] },
      { text: 'A study from December 2026 finds those limbs were probably too stiff to seize prey. What they did is still not known.', evidence: 'inferred', source: SWEEP },
      { text: 'It may also have caught small animals. A younger relative from another place in China has bits of tiny trilobites in its gut.', evidence: 'inferred', source: ['Zhu and others, 2004', 'https://doi.org/10.1098/rsbl.2004.0194'] },
      { text: 'That it had to stop to swallow, and that a cloud of stirred-up mud drew hunters, is our guess.', evidence: 'guess' },
      { text: 'Digging out worms at one size and running down small animals at the next is our guess. No fossil shows what it ate at each size.', evidence: 'guess' },
      { text: 'That grown ones looked after their young is our guess here. It rests on one fossil that scientists disagree about.', evidence: 'guess', source: CARE },
    ],
    known: [
      { text: 'One reading, from 2018: a grown animal was buried together with four young ones of the same size, so it was caring for them.', evidence: 'inferred', source: CARE },
      { text: 'The other reading, from 2026: some fossils taken for its young belong to another kind of animal, and care for the young is not proven.', evidence: 'inferred', source: DOUBT },
      { text: 'Twelve to seventeen plates cover its middle, with two or three pairs of legs under each. Behind them come fourteen rings without legs.', evidence: 'fossil', source: wiki('Fuxianhuia') },
      { text: 'Dark stains in some heads may be the brain and the nerves to its stalked eyes. Others think microbes left them.', evidence: 'inferred', source: ['Liu and others, 2018', 'https://doi.org/10.1098/rspb.2018.0051'] },
    ],
  },
  {
    id: 'amplectobelua', name: 'Amplectobelua', full: 'Amplectobelua symbrachiata', kind: 'Radiodont, a relative of Anomalocaris', size: 'From about 10 to 90 cm, worked out from its claws', lengthCm: 90, ready: true,
    intro: 'A giant swimmer. On each front limb, one long spine closes against the tip like a pair of pincers.', toObserve: 'Make your first catch as this animal, or get away from a bigger one.', toUnderstand: 'Grow up as this animal, or watch it as another one.',
    lived: [
      { text: 'Its claws could pinch and hold on, so it was probably a hunter that grabbed its prey.', evidence: 'inferred', source: wiki('Amplectobelua') },
      { text: 'What it ate is not known. Soft swimmers as its prey, how often it had to eat, that a big one could take a Fuxianhuia, and that big ones chased small ones are our guesses.', evidence: 'guess' },
      { text: 'In a flood it makes for deeper, dimmer water and stays below the fresh water overhead. The floods are read from the rock; how big swimmers coped with them is our guess.', evidence: 'guess' },
      { text: 'It and Omnidens lived in the same sea. That one seized the other when it swam too low is our guess.', evidence: 'guess' },
      { text: 'Its claws kept nearly the same shape from the smallest to the largest, so young and old probably hunted in much the same way.', evidence: 'inferred', source: CLAWS },
    ],
    known: [
      { text: '432 fossils, most of them claws, were measured to work out how it grew. The biggest belonged to an animal up to about 90 cm long.', evidence: 'fossil', source: CLAWS },
      { text: 'Eleven pairs of flaps drove it along, and two long streamers trailed behind.', evidence: 'fossil', source: wiki('Amplectobelua') },
      { text: 'Under its neck sat six to eight toothed plates that could shred food.', evidence: 'fossil', source: wiki('Amplectobelua') },
    ],
  },
  {
    id: 'yunnanozoon', name: 'Yunnanozoon', full: 'Yunnanozoon lividum', kind: 'Perhaps an early relative of the fish', size: '2 to 6 cm long', lengthCm: 5, ready: true,
    intro: 'A flat-sided swimmer with seven pairs of gill arches and a back cut into segments.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It probably drew in water and took its food out of it.', evidence: 'inferred', source: wiki('Yunnanozoon') }, { text: 'That it swam in swarms is our guess. It is one of the commoner fossils here.', evidence: 'guess' }, { text: 'In the game a swarm sinks towards the mud where there is most to eat, and rests when it is full. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'A study of 127 fossils in 2022 found cells like those of cartilage in the gill arches, and called it one of the oldest relatives of the animals with a backbone.', evidence: 'inferred', source: YUN }, { text: 'In 2023 another team, which had studied more than 8,000 fossils, rejected both claims. The first team stands by them, so its place is still open.', evidence: 'inferred', source: YUN_NOT }],
  },
  {
    id: 'isoxys', name: 'Isoxys', full: 'Isoxys auritus', kind: 'Early arthropod', size: 'The shield is about 1 to 3 cm long', lengthCm: 3, ready: true,
    intro: 'Two thin shells folded over its back, a spine at each end, and a pair of huge round eyes.', toObserve: FLED, toUnderstand: AGAIN,
    lived: [{ text: 'With its big eyes and paddles, it was probably an active animal. Another kind of Isoxys from here had limbs made for seizing prey.', evidence: 'inferred', source: ISO }, { text: 'One study thinks this kind had too stiff a shell to live in open water, and sometimes crawled on the bottom.', evidence: 'inferred', source: ISO }, { text: 'That it hunts little fish is our guess.', evidence: 'guess' }, { text: 'The smaller ones here dart after Kunmingella when they are hungry. That this kind did so is our guess.', evidence: 'guess' }],
    known: [{ text: 'The shells were thin. Under them are eleven pairs of limbs with paddles.', evidence: 'fossil', source: wiki('Isoxys') }, { text: 'Kinds of Isoxys are found from China to Canada and Australia.', evidence: 'fossil', source: wiki('Isoxys') }],
  },
  {
    id: 'leanchoilia', name: 'Leanchoilia', full: 'Leanchoilia illecebrosa', kind: 'Great-appendage arthropod', size: 'A few centimetres. The best-known kind, from Canada, reaches about 5 cm', lengthCm: 3.5, ready: true,
    intro: 'Each of its two great front limbs ends in three long whips.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It probably felt for its food with the whips on its front limbs, and swam with the flaps on its legs.', evidence: 'inferred', source: wiki('Leanchoilia') }, { text: 'How it moves in the game is our guess.', evidence: 'guess' }, { text: 'In the game it feels over the mud for scraps and snatches Kunmingella. What it caught is our guess.', evidence: 'guess' }],
    known: [{ text: 'In the layer packed with Haikouichthys, about four in a hundred fossils are this animal.', evidence: 'fossil', source: FISH_BED }, { text: 'It had two pairs of eyes.', evidence: 'fossil', source: wiki('Leanchoilia') }],
  },
  {
    id: 'eoredlichia', name: 'Eoredlichia', full: 'Eoredlichia intermedia', kind: 'Trilobite', size: 'Up to 12 cm long', lengthCm: 9, ready: true,
    intro: 'A big, hard-shelled trilobite with long cheek spines and eyes like crescent moons.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It walked over the mud on 21 pairs of legs, and could feel ahead with two long antennae.', evidence: 'inferred', source: wiki('Eoredlichia') }, { text: 'That its shell is too hard for Amplectobelua is our guess.', evidence: 'guess' }, { text: 'In the game it walks to rich mud to feed and digs at the worm Cricocosmia. That it ate worms is our guess, from trails left by other trilobites.', evidence: 'guess' }],
    known: [{ text: 'Fifteen rings make up its middle. We left off the long spine that a grown one carried on the ninth.', evidence: 'fossil', source: wiki('Eoredlichia') }, { text: 'It is one of the oldest trilobites whose legs and antennae are known.', evidence: 'fossil', source: wiki('Eoredlichia') }],
  },
  {
    id: 'kunmingella', name: 'Kunmingella', full: 'Kunmingella douvillei', kind: 'Bradoriid, a small arthropod with two shells', size: 'About 5 mm long', lengthCm: 0.5, ready: true,
    intro: 'The commonest animal here: a speck in two little shells, like a swimming seed.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It lived on or just above the mud. That it whirls up when disturbed is our guess.', evidence: 'guess' }, { text: 'Mothers carried 50 to 80 eggs on their last legs.', evidence: 'fossil', source: wiki('Kunmingella') }, { text: 'Here many animals eat it, and it feeds where the mud is rich. Both are our guess.', evidence: 'guess' }],
    known: [{ text: 'About one in four of 18,406 fossils counted from this mud is a Kunmingella.', evidence: 'fossil', source: COUNT }, { text: 'Its close relatives here have limbs preserved in three dimensions, seen with X-rays.', evidence: 'fossil', source: BRAD }],
  },
  {
    id: 'cricocosmia', name: 'Cricocosmia', full: 'Cricocosmia jinningensis', kind: 'Burrowing worm', size: 'A few centimetres. We found no measured length', lengthCm: 5, ready: true,
    intro: 'A thin worm with a row of little spiny plates down each side.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It lived in short, nearly level burrows that were open at both ends, and probably ate scraps in the mud.', evidence: 'inferred', source: WORM }, { text: 'It could have held on to its burrow with the hooks on its tail.', evidence: 'inferred', source: wiki('Cricocosmia') }],
    known: [{ text: 'It is the commonest worm of this mud, about one in seven of all the fossils counted.', evidence: 'fossil', source: COUNT }, { text: 'Its paired plates look much like those of the velvet worms\u2019 early relatives, such as Hallucigenia.', evidence: 'inferred', source: wiki('Cricocosmia') }],
  },
  {
    id: 'diandongia', name: 'Diandongia', full: 'Diandongia pista', kind: 'Lampshell (brachiopod)', size: 'The shell is under 1 cm, on a stalk about twice as long', lengthCm: 1.6, ready: true,
    intro: 'Two small shells on a stalk. It opens them a little to strain its food out of the water.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'Like lampshells today, it held on with its stalk and let water run through its shells.', evidence: 'inferred', source: wiki('Brachiopod') }, { text: 'That it snaps shut when something comes near is our guess.', evidence: 'guess' }],
    known: [{ text: 'About one in nine of the fossils counted here is a Diandongia.', evidence: 'fossil', source: COUNT }, { text: 'Lampshells still live in the sea today. They look like clams, but are not close relatives of theirs.', evidence: 'fossil', source: wiki('Brachiopod') }],
  },
  {
    id: 'herpetogaster', name: 'Herpetogaster', full: 'Herpetogaster haiyanensis', kind: 'Early relative of starfish and acorn worms', size: 'Most are 2.1 to 2.4 cm long, tentacles included', lengthCm: 2.4, ready: true,
    intro: 'A soft body curled like a ram\u2019s horn, held up on a stalk, with two tentacles that branch like little trees.', toObserve: `${LOOK} It pulls itself down if you come too close.`, toUnderstand: AGAIN,
    lived: [{ text: 'It was fixed to the sea floor by its stalk, and probably filtered its food out of the water.', evidence: 'inferred', source: HAIYAN }, { text: 'It may have lived in groups: more than eight lie together on one slab.', evidence: 'inferred', source: HAIYAN }, { text: 'Shells of hyoliths, small cone-shaped animals, lie in its tentacles, mouth and gut. It may have eaten them, or they may have gathered there after it died.', evidence: 'inferred', source: HAIYAN }, { text: 'The stalk could probably be pulled in. That it ducks and folds its tentacles when something comes near is our guess.', evidence: 'guess', source: HAIYAN }],
    known: [{ text: 'Its two tentacles had more than 100 branches. Its mouth was between them.', evidence: 'fossil', source: HAIYAN }, { text: 'The body has at least 11 rings, and in several fossils it is curled to the right.', evidence: 'fossil', source: HAIYAN }, { text: 'A second kind, about 10 million years younger, comes from the Burgess Shale in Canada.', evidence: 'fossil', source: COLLINS }, { text: 'Family: it seems to stand near the root of the group that holds starfish, sea urchins and acorn worms.', evidence: 'inferred', source: COLLINS }],
  },
  {
    id: 'vetulicola', name: 'Vetulicola', full: 'Vetulicola cuneata', kind: 'Swimmer in a stiff box, perhaps a distant relative of ours', size: 'Up to 7 cm long', lengthCm: 7, ready: true,
    intro: 'A box of four stiff plates with a wide open mouth, pushed along by a flat tail.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It probably spent most of its time swimming.', evidence: 'inferred', source: wiki('Vetulicola_cuneata') }, { text: 'Mud was found in its gut, so it may have fed on the sea floor and swum from one good spot to the next.', evidence: 'inferred', source: wiki('Vetulicola_cuneata') }, { text: 'Tiny worms lived inside the front of some of them. One had 88.', evidence: 'fossil', source: wiki('Vetulicola') }, { text: 'That its plates are too hard for Amplectobelua, and that its tail was the weak spot, is our guess.', evidence: 'guess' }],
    known: [{ text: 'Openings along both sides led out from its throat. They may be an early kind of gill slit, like those of fish.', evidence: 'inferred', source: GILLS }, { text: 'The tail has seven parts and sits high, level with the back.', evidence: 'fossil', source: wiki('Vetulicola_cuneata') }, { text: 'Still argued about: its family. It was first taken for an arthropod. Many scientists now place it near the animals that led to fish and to us.', evidence: 'inferred', source: wiki('Vetulicola_cuneata') }, { text: 'Banffia, from the Burgess Shale in Canada, may belong to the same group.', evidence: 'inferred', source: ['Royal Ontario Museum', 'https://burgess-shale.rom.on.ca/fossils/banffia-constricta/'] }],
  },
  {
    id: 'microdictyon', name: 'Microdictyon', full: 'Microdictyon sinicum', kind: 'Lobopod, a legged worm with plates like nets', size: 'Up to about 7.7 cm long', lengthCm: 7.7, ready: true,
    intro: 'A thin worm on ten pairs of soft legs, with round plates like little nets along its sides.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It walked over the sea floor. Its small curved claws seem better for climbing or holding on than for walking on mud.', evidence: 'inferred', source: wiki('Microdictyon') }, { text: 'It is often found with Eldonia, a soft disc-shaped animal, and one Eldonia carries eight young ones. It may have eaten dead Eldonia, or lived with them.', evidence: 'inferred', source: ELDONIA }, { text: 'In the game it looks for what other animals leave of their meals. We do not show Eldonia, and that it ate other scraps is our guess.', evidence: 'guess' }],
    known: [{ text: 'For years only its loose plates were known, from many parts of the world, and nobody knew what they came from. The first whole animals were found here.', evidence: 'fossil', source: wiki('Microdictyon') }, { text: 'It has nine pairs of plates for ten pairs of legs: the last two pairs of legs share one.', evidence: 'fossil', source: wiki('Microdictyon') }, { text: 'Family: a relative of Hallucigenia from Canada, which carries spines where this one has plates.', evidence: 'inferred', source: ARMOURED }],
  },
  {
    id: 'omnidens', name: 'Omnidens', full: 'Omnidens amplus', kind: 'Giant with a ring of teeth', size: 'Up to about 1.5 m, worked out from its mouth alone', lengthCm: 130, ready: true,
    intro: 'A mouth full of teeth, hidden under the mud. Hardly anything else of it is known.', toObserve: 'Get away from one, or watch one from a safe distance.', toUnderstand: AGAIN,
    lived: [{ text: 'It was probably a hunter. That it lies buried in the dim water and waits is our guess.', evidence: 'guess' }, { text: 'In this game it heaves itself out of the mud, opens its mouth slowly and snaps it shut on shoals, and even on Amplectobelua. Nobody knows what it ate, or how fast it really was.', evidence: 'guess' }],
    known: [{ text: 'Only its mouthparts and front limbs have been found. The body you see is our guess.', evidence: 'guess' }, { text: 'If it was built like its relatives, it may have been the largest animal of this sea.', evidence: 'inferred', source: wiki('Omnidens') }],
  },
  {
    id: 'leptomitus', name: 'Leptomitus', full: 'Leptomitus teretiusculus', kind: 'Sponge', size: 'Up to 11 cm tall and about 1.2 cm wide', lengthCm: 11, ready: true,
    intro: 'A slim tube, stiffened with long glassy rods and open at the top.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It stood in the mud and pumped water through its walls to take out its food.', evidence: 'inferred', source: wiki('Sponge') }, { text: 'Sponges are easily choked by mud, so we let them grow only far from the river. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'The size comes from fossils found on Maotianshan, the hill where the first soft-bodied animals of Chengjiang were discovered.', evidence: 'fossil', source: ['The Fossil Forum', 'https://www.thefossilforum.com/collections-database/sponges/leptomitus-teretiusculus-chen-et-al-1989-r2018/'] }, { text: 'Its colour, and the loose fringe around its opening, are our guess.', evidence: 'guess' }],
  },
  SINOCYLINDRA, ALLONNIA, CHINACHOIA,
];

/** What the open rock teaches here. */
export const CHENGJIANG_NOTES: Note[] = [
  { text: 'You lived near the river mouth and were found farther out. Floods and storms carried animals down the slope, so the rock may show together what never lived together.', evidence: 'inferred', source: DELTA },
  { text: 'You were buried by a current of muddy water that ran along the bottom. Single layers here are at most about 8 cm thick today.', evidence: 'inferred', source: BEDS },
  { text: 'The print is the colour of rust, because it is rust. A mineral called pyrite grew in your body, and much later it turned into iron oxide.', evidence: 'fossil', source: RUST },
  { text: 'The mud is at most 518 million years old, about 10 million years older than the Burgess Shale.', evidence: 'inferred', source: AGE },
];
export const CHENGJIANG_REMAINS: Record<string, { name: string; note: Note }> = {
  haikouichthys: { name: 'Haikouichthys ercaicunensis', note: { text: 'Fish like you lie together by the dozen in one thin layer near Haikou. Without bones or scales, only a very quick burial could keep them.', evidence: 'fossil', source: FISH_BED } },
  fuxianhuia: { name: 'Fuxianhuia protensa', note: { text: 'One slab holds a grown animal with four small ones beside it. Whether they were its young is still argued about.', evidence: 'fossil', source: CARE } },
  amplectobelua: { name: 'Amplectobelua symbrachiata', note: { text: 'A whole one like you is a great rarity. Nearly all that is ever found of this animal is a single claw.', evidence: 'fossil', source: CLAWS } },
};
export const CHENGJIANG_PLACE = 'The place is near Haikou, in the hills by Kunming in China. The fossils became famous after Hou Xianguang found soft-bodied animals on the hill of Maotianshan, east of there, in 1984. Meanwhile, elsewhere: <i>Pikaia</i> and <i>Anomalocaris canadensis</i> of the Burgess Shale are still about 10 million years away.';
export const CHENGJIANG_SOURCE: Source = ['World Heritage datasheet', 'http://www.yichuans.me/datasheet/output/site/chengjiang-fossil-site/'];
