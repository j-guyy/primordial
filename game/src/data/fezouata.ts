import { FEZOUATATUBE } from './rooted.ts';
import type { Creature, Note } from './creatures.ts';

type Source = [string, string];
const doi = (who: string, id: string): Source => [who, `https://doi.org/${id}`], wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`];
const AEGIR = doi('Van Roy and others, 2015', '10.1038/nature14256'), NET = doi('Potin and others, 2023', '10.3389/fevo.2023.1214109'), SCORPION = doi('Van Roy and others, 2025', '10.1098/rspb.2025.2061'), LINES = doi('Vannier and others, 2019', '10.1038/s41598-019-51012-3'), PLACES = doi('Saleh and others, 2020', '10.1017/s0016756820000448'), WEB = doi('Soucy and others, 2026', '10.1016/j.isci.2026.116819'), PLANKTON = doi('Servais and others, 2009', '10.1130/GSATG37A.1');
const RAKE = doi('A 2025 study of Falciscaris', '10.4202/app.01278.2025'), PLOUGH = doi('Gutiérrez-Marco and others, 2017', '10.1038/srep39728'), MARRELLID = doi('Drage and others, 2023', '10.3389/fevo.2023.1226924'), SETA = doi('Lustri and others, 2024', '10.1038/s41467-024-48013-w'), BORED = doi('Nanglu and others, 2025', '10.1016/j.isci.2025.113721'), SHELL = doi('Nanglu and others, 2023', '10.1038/s42003-023-05377-x'), SELK = doi('Nanglu and Ortega-Hernández, 2024', '10.1098/rsbl.2024.0042'), STAR = doi('Hunter and Ortega-Hernández, 2021', '10.1098/rsbl.2020.0809'), PLUM = doi('Parry and others, 2019', '10.1098/rspb.2019.1247'), HAIR = doi('Vinther and others, 2017', '10.1038/nature21055'), DECAY = doi('Saleh and others, 2024', '10.1038/s41598-024-71622-w');
const CONES = doi('Lehnert and others, 2016', '10.1016/j.palaeo.2016.03.023'), PANDER = doi('Murdock and Smith, 2021', '10.1002/spp2.1389');
const LOOK = 'Watch one close by for a while. As <i>Ampyx</i>, touch it.', AGAIN = 'Watch it again as another of the three animals you can play.', FLED = 'Get away from one.', GREW = 'Grow up as this animal, or watch it as another one.', FED = 'Have your first meal as this animal, or watch one close by for a while.';
const SPONGES: Source = ['Botting, 2007', 'https://doi.org/10.1016/j.geobios.2007.02.006'];
const COLOUR: Note = { text: 'The living colours are not known. Many fossils here are red and yellow, but that is rust.', evidence: 'guess' };

const SHARP: [string, string] = ['University of Bristol, 2012', 'https://www.bristol.ac.uk/news/2012/8330.html'];
/** The creature database for the cold sea of the Fezouata Shale, about 478 million years ago. */
export const FEZOUATA: Creature[] = [
  {
    id: 'aegirocassis', name: 'Aegirocassis', full: 'Aegirocassis benmoulai', kind: 'Relative of Anomalocaris', size: 'More than 2 m long', lengthCm: 210, ready: true,
    intro: 'One of the largest animals of its time, and it lived on some of the smallest.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Swarms of small swimmers that it chases, the bursts of speed, and the rivers of fast water that it rides are our guess.', evidence: 'guess' },
      { text: 'It combed small drifting life out of the water with fine nets on its front limbs.', evidence: 'inferred', source: AEGIR },
      { text: 'Whether it fed high in the water or near the floor is not known. Here it does both.', evidence: 'guess' },
      { text: 'Young ones have never been found. Their size, their hiding in clouds of food, and the hunters after them are our guess.', evidence: 'guess' },
      { text: 'Circling to whirl up food, and racing to short blooms, are our guess. Some whales and rays circle like this today.', evidence: 'guess' },
      { text: 'The long journey to a bloom, and others gathered there, are our guess. Whales and whale sharks do this today.', evidence: 'guess' },
    ],
    known: [
      { text: 'On each side of its 11 body segments it had two flaps, one above the other. That helped to show how the limbs of insects and crabs began.', evidence: 'fossil', source: AEGIR },
      { text: 'The gaps in its net were about half a millimetre wide.', evidence: 'fossil', source: NET },
      { text: 'Its eyes and its mouth have not been found. Here they sit where its relatives had them.', evidence: 'inferred', source: AEGIR }, COLOUR,
    ],
  },
  {
    id: 'ampyx', name: 'Ampyx', full: 'Ampyx priscus', kind: 'Blind trilobite', size: 'Body about 2 cm long, with spines more than twice as long', lengthCm: 2, ready: true,
    intro: 'A small trilobite without eyes, with three long spines, that walked in lines behind its own kind.', toObserve: 'Have your first meal as this animal, or watch one for a while.', toUnderstand: GREW,
    lived: [
      { text: 'They walked one behind the other, perhaps feeling each other with their long spines, perhaps following a smell.', evidence: 'inferred', source: LINES },
      { text: 'Why they walked in lines is not settled. Storms, or a journey to a place to breed, are the ideas put forward.', evidence: 'inferred', source: LINES },
      { text: 'What it ate is not known. Scraps in the mud are our guess, and so are those that the feet ahead kick up in a line, a nearly grown one taking the lead, and stopping dead to escape a hunter.', evidence: 'guess' },
      { text: 'The dim, clay-like sea floor, the colour round it and the arcs that point to smells and steps are our way of showing touch, smell and tremors. That a line feels more than one alone, and that lone ones join it, are guesses too.', evidence: 'guess' },
    ],
    known: [
      { text: 'Twelve lines were measured, with 3 to 22 animals in each. Nearly all of them face the same way.', evidence: 'fossil', source: LINES },
      { text: 'They were buried suddenly where they walked. Poisonous gas stirred out of the mud is one explanation.', evidence: 'inferred', source: LINES },
      { text: 'These lines are among the oldest signs of animals moving as a group.', evidence: 'inferred', source: LINES }, COLOUR,
    ],
  },
  {
    id: 'carcinosoma', name: '?Carcinosoma', full: '?Carcinosoma aurorae', kind: 'Sea scorpion, the oldest known so far', size: 'Probably no more than 20 to 30 cm long', lengthCm: 25, ready: true,
    intro: 'A hunter known from a handful of pieces. The question mark is the scientists’ own.', toObserve: FED, toUnderstand: GREW,
    lived: [
      { text: 'Its limbs carried long spines, and the base of one had teeth for chewing. It was a hunter.', evidence: 'inferred', source: SCORPION },
      { text: 'That it could swim is worked out from its family. No paddle has been found.', evidence: 'inferred', source: SCORPION },
      { text: 'Later relatives had long curved spines on limbs that point forwards. They may have closed like a trap.', evidence: 'inferred', source: wiki('Carcinosoma') },
      { text: 'Paddles of sea scorpions may have worked like wings, pushing on the way forwards as well as on the way back.', evidence: 'inferred', source: ['Plotnick, 1985', 'https://www.cambridge.org/core/product/89954954F4CB25CD197F5BC4BB1F55D6'] },
      { text: 'Striking from above, digging into the mud, taking small nautiloids in open water, and hunting in front of a storm are our guess. So is the tail raised before a strike.', evidence: 'guess' },
    ],
    known: [
      { text: 'Found so far: spiny walking limbs, the toothed base of one limb, and pieces of four plates from its back.', evidence: 'fossil', source: SCORPION },
      { text: 'A patch of scaly skin hints at a larger one. The big hunter of the open water here is built on that, and its shape is our guess.', evidence: 'guess', source: SCORPION },
      { text: 'Its body, its eyes and its paddles are borrowed here from later relatives.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'falciscaris', name: 'Falciscaris', full: 'Falciscaris', kind: 'Relative of Anomalocaris', size: 'About 1 m long, from its limbs', lengthCm: 95, ready: true,
    intro: 'The giant that raked the mud, with rows of spines curved like sickles.', toObserve: FLED, toUnderstand: AGAIN,
    lived: [{ text: 'It searched the sea floor for prey with its front limbs.', evidence: 'inferred', source: RAKE }, { text: 'Raking in straight lanes, and also catching young swimmers near the floor, are our guess.', evidence: 'guess' }],
    known: [{ text: 'Only its front limbs are known. The rest of the body follows its relatives.', evidence: 'fossil', source: RAKE }, { text: 'Limbs of young ones, up to ten times smaller, already had nearly the same shape.', evidence: 'fossil', source: RAKE }],
  },
  {
    id: 'pseudoangustidontus', name: 'Pseudoangustidontus', full: 'Pseudoangustidontus', kind: 'Relative of Anomalocaris', size: 'Not known. About 50 cm here', lengthCm: 50, ready: true,
    intro: 'A second animal that strained the water with combs, in the same sea as the giant.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It fed on small drifting life, as <i>Aegirocassis</i> did.', evidence: 'inferred', source: NET }, { text: 'Where it feeds here, a cloud is thick, and soon used up. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It is known from its comb-like front limbs. Its size and its body are our guess.', evidence: 'guess', source: NET }, { text: 'Front limbs from this rock belong to several kinds of animals that strained the water, so there was plenty to strain.', evidence: 'fossil', source: NET }],
  },
  {
    id: 'megistaspis', name: 'Megistaspis', full: 'Megistaspis hammondi', kind: 'Trilobite', size: 'About 28 cm without its tail spine', lengthCm: 28, ready: true,
    intro: 'A trilobite as long as a big shoe, that pushed its head through the mud.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It probably fed in the mud. Tracks made by similar trilobites are long furrows.', evidence: 'inferred', source: PLOUGH }, { text: 'The food it turns up for others here is our guess.', evidence: 'guess' }],
    known: [{ text: 'Some fossils keep its legs and its gut. The front legs were stouter and more spiny than the others.', evidence: 'fossil', source: PLOUGH }, { text: 'The size is that of large ones.', evidence: 'fossil', source: wiki('Megistaspis') }],
  },
  {
    id: 'asaphellus', name: 'Asaphellus', full: 'Asaphellus aff. jujuanus', kind: 'Trilobite', size: 'About 4 to 6 cm long', lengthCm: 6, ready: true, intro: 'A smooth, oval trilobite, one of the crowd on this sea floor.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It walked on the silt. What it ate is not known; here it picks through the mud.', evidence: 'guess' }, { text: 'It hurries off when something large comes near. That is our guess too.', evidence: 'guess' }],
    known: [{ text: 'It was found in the same beds as the lines of <i>Ampyx</i>.', evidence: 'fossil', source: LINES }, { text: 'Trilobites from shallower spots here are much smaller than those from deeper ones.', evidence: 'fossil', source: PLACES }],
  },
  {
    id: 'anacheirurus', name: 'Anacheirurus', full: 'Anacheirurus adserai', kind: 'Trilobite', size: 'About 4 to 6 cm long', lengthCm: 5, ready: true, intro: 'A narrow trilobite with free, spiny ends along its sides.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It walked on the silt. That it caught small animals there is our guess.', evidence: 'guess' }, { text: 'Here it is one of the catches of the big rake. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It is listed among the trilobites of this rock, and legs of some have been found.', evidence: 'fossil', source: wiki('Fezouata_Formation') }, { text: 'At one spot in this rock, trilobites of about this size are what is mostly found.', evidence: 'fossil', source: PLACES }],
  },
  {
    id: 'sagenograptus', name: 'Sagenograptus', full: 'Sagenograptus murrayi', kind: 'Floating colony, a graptolite', size: 'About 5 to 12 cm across here', lengthCm: 12, ready: true, intro: 'A net of thin branches, with a tiny animal in every notch.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'Colonies like this drifted in the open sea, and every small animal in them caught its own food.', evidence: 'inferred', source: wiki('Graptolite') }, { text: 'Here they gather where food is thickest, so they show where to go. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It gives its name to the layer of rock that both big animals you can play come from.', evidence: 'fossil', source: SCORPION }, { text: 'Drifting life was spreading through the oceans at about this time.', evidence: 'inferred', source: PLANKTON }],
  },
  {
    id: 'cephalopod', name: 'A small cephalopod', full: 'A small straight-shelled cephalopod', kind: 'Relative of squid and nautilus', size: 'Shell about 4 cm long and 6 mm wide', lengthCm: 4, ready: true, intro: 'A narrow shell with soft arms at one end. The giants of this family came later.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It hangs in the open water here and darts backwards. That is our guess, from living relatives.', evidence: 'guess' }, { text: 'What it caught is not known.', evidence: 'guess' }],
    known: [{ text: 'One empty shell, 39 mm long, had become a home: a colony of tiny animals in tubes grew on it.', evidence: 'fossil', source: SHELL }, { text: 'The shells lying on the mud here are twice as long as an <i>Ampyx</i>.', evidence: 'inferred', source: SHELL }],
  },
  {
    id: 'drepanoistodus', name: 'Drepanoistodus', full: 'Drepanoistodus, a conodont', kind: 'Conodont, most likely an early relative of fish', size: 'About 3 to 4 cm long here, which is our guess', lengthCm: 4, ready: true,
    intro: 'A small swimmer known only from its teeth, each a simple curved cone too small to see well without a magnifying glass.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [
      { text: 'Another conodont with cone-shaped teeth, <i>Panderodus</i>, was a hunter that swallowed fairly large prey. This one may have lived the same way.', evidence: 'inferred', source: PANDER },
      { text: 'Here it snaps up <i>Setapedites</i>, and sea scorpions come after it. That is our guess, and so is how fast it swims.', evidence: 'guess' },
    ],
    known: [
      { text: 'Teeth of this animal and several like it were found near Zagora, in the rocks this level is based on. Most are simple cones.', evidence: 'fossil', source: CONES },
      { text: 'Conodonts had the sharpest teeth ever measured. The tips were only 2 thousandths of a millimetre across, about a twentieth of the width of a hair. They were measured on other kinds.', evidence: 'fossil', source: SHARP },
      { text: 'So few kinds lived here, and none from warm seas, that the scientists see it as the mark of a cold sea near the pole.', evidence: 'inferred', source: CONES },
      { text: 'Its body has never been found. The flat, broad shape here follows <i>Panderodus</i>, which lived about 40 million years later.', evidence: 'inferred', source: PANDER },
      { text: 'The eyes, the fins and the length are our guess. Not even <i>Panderodus</i> has been found with its eyes or tail.', evidence: 'guess' }, COLOUR,
    ],
  },
  {
    id: 'marrellid', name: 'A marrellid', full: 'A marrellid, a relative of Furca', kind: 'Early arthropod', size: 'About 1 to 2 cm long here', lengthCm: 2, ready: true, intro: 'A spiny little relative of <i>Marrella</i> from the Burgess Shale, 30 million years later.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It moved about close to the floor in large numbers. How it lived is our guess.', evidence: 'guess', source: MARRELLID }, { text: 'Here it is prey for the young sea scorpion. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It has been found in large numbers in this rock, so it was one of the common animals.', evidence: 'fossil', source: MARRELLID }, COLOUR],
  },
  {
    id: 'setapedites', name: 'Setapedites', full: 'Setapedites abundantis', kind: 'Early relative of spiders and horseshoe crabs', size: '4 to 7 mm long without its tail spine', lengthCm: 0.6, ready: true, intro: 'As long as a grain of rice, and there were very many of them.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'What it did all day is not known. Here it hops over the mud in small crowds.', evidence: 'guess' }, { text: 'Here it is the first prey of a very young sea scorpion. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It has no eyes that can be seen in the fossils.', evidence: 'fossil', source: SETA }, { text: 'It helps to show how the head of spiders, scorpions and horseshoe crabs came about.', evidence: 'inferred', source: SETA }],
  },
  {
    id: 'babinka', name: 'Babinka', full: 'Babinka', kind: 'Clam', size: 'About 1 cm long', lengthCm: 1.2, ready: true, intro: 'A small clam, half sunk in the silt.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It sat in the mud. How deep, and that it shuts when touched, are our guess.', evidence: 'guess' }, { text: 'Here it takes its food from the water just above the mud, as many clams do today.', evidence: 'guess' }],
    known: [{ text: 'About a third of the shells that were studied have small holes bored into them, probably by a worm that lived on the clam.', evidence: 'fossil', source: BORED }, COLOUR],
  },
  {
    id: 'rhopalocystis', name: 'Rhopalocystis', full: 'Rhopalocystis', kind: 'Early relative of sea lilies', size: 'About 3 cm tall here', lengthCm: 3.5, ready: true, intro: 'A small bud on a stalk, held up into the current.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It stood on the floor and caught food that the water brought.', evidence: 'inferred', source: wiki('Eocrinoidea') }, { text: 'Here it leans the way the water runs, and bends when it is touched. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'It belongs to a group that is now extinct, on the same branch of life as starfish and sea lilies.', evidence: 'inferred', source: wiki('Eocrinoidea') }, COLOUR],
  },
  {
    id: 'choia', name: 'Choia', full: 'Choia', kind: 'Sponge', size: 'About 4 cm across, with its needles', lengthCm: 4, ready: true, intro: 'A sponge like a low hat, with a wide brim of glassy needles.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'Its long needles probably held it up off the soft mud, with its top pointing upwards.', evidence: 'inferred', source: SPONGES }, { text: 'It strained tiny food out of the water, as living sponges do.', evidence: 'inferred', source: SPONGES }],
    known: [{ text: 'Several often lie on one slab. They probably still lie where they lived.', evidence: 'fossil', source: SPONGES }, { text: 'Its needles were up to about 2 cm long.', evidence: 'fossil', source: SPONGES }, COLOUR],
  },
  {
    id: 'pirania', name: 'Pirania', full: 'Pirania', kind: 'Sponge', size: 'About 3 cm tall', lengthCm: 3.4, ready: true, intro: 'A thin upright tube, bristling with blunt spines.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It stood on the mud and strained tiny food out of the water, as living sponges do.', evidence: 'inferred', source: SPONGES }, { text: 'The gardens of sponges on the wide floor are our guess at how thickly they grew. Fossils show that most kinds lived in patches of their own.', evidence: 'guess' }],
    known: [{ text: 'Its body was only about 3 mm wide, with spines up to 8 mm long.', evidence: 'fossil', source: SPONGES }, { text: 'Its relatives are known from the Burgess Shale, about 30 million years older.', evidence: 'fossil', source: SPONGES }, COLOUR],
  },
  {
    id: 'villebrunaster', name: 'Villebrunaster', full: 'Villebrunaster fezouataensis', kind: 'Early relative of starfish', size: 'About 2 to 4 cm across here', lengthCm: 4, ready: true, intro: 'Five broad arms, from the time when starfish were just beginning.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'How it lived is not settled. Here it lies on the silt with its arms spread.', evidence: 'guess' }, { text: 'That it held on with many small feet is our guess, from living starfish.', evidence: 'guess' }],
    known: [{ text: 'It was described as <i>Cantabrigiaster</i> in 2021, and is now called <i>Villebrunaster</i>.', evidence: 'fossil', source: STAR }, { text: 'Its arms still look much like those of a sea lily, and lack parts that all later starfish have.', evidence: 'fossil', source: STAR }],
  },
  {
    id: 'selkirkia', name: 'Selkirkia', full: 'Selkirkia tsering', kind: 'Worm in a tube', size: 'About 2 to 4 cm long here', lengthCm: 3.5, ready: true, intro: 'A worm that lived in a stiff cone, open at both ends.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It lived in the mud, with its spiny snout sticking out. That is worked out from its relatives.', evidence: 'inferred', source: wiki('Selkirkia') }, { text: 'What it ate here is not known.', evidence: 'guess' }],
    known: [{ text: 'The tube was open at both ends.', evidence: 'fossil', source: SELK }, { text: 'Such worms were known from the Cambrian. This one shows that they lived on for some 25 million years more.', evidence: 'fossil', source: SELK }],
  },
  {
    id: 'calvapilosa', name: 'Calvapilosa', full: 'Calvapilosa kroegeri', kind: 'Early mollusc', size: 'From about 1.5 to 12 cm long', lengthCm: 7, ready: true, intro: 'A slug with one small shell plate over its head, and stiff hairs everywhere else.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It crept over the floor and scraped up food with a toothed tongue.', evidence: 'inferred', source: HAIR }, { text: 'That its hairs kept hunters off is our guess.', evidence: 'guess' }],
    known: [{ text: 'It has more than a hundred rows of teeth.', evidence: 'fossil', source: HAIR }, { text: 'It helps to show what the ancestor of chitons looked like.', evidence: 'inferred', source: HAIR }],
  },
  {
    id: 'plumulites', name: 'Plumulites', full: 'Plumulites bengtsoni', kind: 'Armoured worm', size: 'About 2 to 3 cm long here', lengthCm: 3, ready: true, intro: 'A bristle worm under rows of small overlapping plates.', toObserve: LOOK, toUnderstand: AGAIN,
    lived: [{ text: 'It crawled over the floor on its bristles.', evidence: 'inferred', source: PLUM }, { text: 'Here the sea scorpion hunts it. That is our guess.', evidence: 'guess' }],
    known: [{ text: 'For more than a century nobody knew what these plates belonged to.', evidence: 'fossil', source: PLUM }, { text: 'A fossil from here kept the soft body, and it is a bristle worm.', evidence: 'fossil', source: PLUM }],
  },
  FEZOUATATUBE,
];

/** What the open rock teaches here. */
export const FEZOUATA_NOTES: Note[] = [
  { text: 'Storms laid down thin sheets of silt here, and buried what lay on the floor. The sea was perhaps 30 to 150 m deep.', evidence: 'inferred', source: WEB },
  { text: 'Most animals of this rock were already dead and decaying when they were buried. The lines of <i>Ampyx</i> were an exception.', evidence: 'inferred', source: DECAY },
  { text: 'The red and yellow are rust. A mineral called pyrite grew in the bodies, and turned to iron oxide much later.', evidence: 'fossil', source: PLACES },
];
export const FEZOUATA_REMAINS: Record<string, { name: string; note: Note }> = {
  aegirocassis: { name: 'Aegirocassis benmoulai', note: { text: 'Giants like you were kept in three dimensions, inside lumps of hard rock that grew around them in the mud. Most fossils of the time are pressed flat.', evidence: 'fossil', source: AEGIR } },
  ampyx: { name: 'Ampyx priscus', note: { text: 'This line is as long as the one you led. Real ones hold 3 to 22 animals, one behind the other, just as they walked.', evidence: 'fossil', source: LINES } },
  carcinosoma: { name: '?Carcinosoma', note: { text: 'Only a few pieces: spiny limbs and bits of back plate. One of the real fossils may be a skin that was shed. From so little, scientists have to work out the whole hunter.', evidence: 'fossil', source: SCORPION } },
};
export const FEZOUATA_PLACE = 'The place is the stony desert near Zagora in Morocco. Mohamed Ou Said Ben Moula, who collects fossils there, found the first of these soft-bodied animals about the year 2000. Peter Van Roy recognised what they were, and has worked with Ben Moula and his family since. <i>Aegirocassis benmoulai</i> is named after him.';
export const FEZOUATA_SOURCE: Source = ['The Fezouata fossils, Wikipedia', 'https://en.wikipedia.org/wiki/Fezouata_Formation'];
