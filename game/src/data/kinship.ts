import type { Creature } from './creatures.ts';

/**
 * Who is related to whom, for an evolution tree that can grow as periods are added. Nothing on the screen shows it yet.
 *
 * Every animal hangs from one branch, and every branch from an older one, up to `life`. A new period only needs a line per animal,
 * and a branch where none fits. Relatives are never listed by hand: they follow from the tree (see `relatives`).
 *
 * `unsure` marks a place that scientists still argue about, or that rests on little. A tree should draw it as a broken line and say why.
 * The sources were found through PubMed, or are the ones the creature database already gives. Branches without either follow the usual textbook order.
 */
export interface Placed { /** The branch it grows from. */ from: string; /** Why this place is not certain. */ unsure?: string; source?: [label: string, url: string] }
export interface Branch extends Placed { name: string; /** In everyday words. */ plain: string }

export const ROOT = 'life';
export const BRANCHES: Record<string, Branch> = {
  life: { from: '', name: 'All life', plain: 'Everything that lives' },
  bacteria: { from: 'life', name: 'Bacteria', plain: 'The smallest living things, each a single cell' },
  greens: { from: 'life', name: 'Viridiplantae', plain: 'Green seaweeds and the plants on land' },
  fungi: { from: 'life', name: 'Fungi', plain: 'Moulds, yeasts and mushrooms, closer to animals than to plants' },
  reds: { from: 'life', name: 'Rhodophyta', plain: 'Red seaweeds' },
  plants: { from: 'greens', name: 'Embryophyta', plain: 'Plants that live on land' },
  animals: { from: 'life', name: 'Animalia', plain: 'All animals' },
  sponges: { from: 'animals', name: 'Porifera', plain: 'Sponges' },
  jellyfish: { from: 'animals', name: 'Medusozoa', plain: 'Jellyfish and their kin' },
  corals: { from: 'animals', name: 'Anthozoa', plain: 'Corals and sea anemones' },
  twosided: { from: 'animals', name: 'Bilateria', plain: 'Animals with a left and a right side' },

  // The branch with the starfish and the fish.
  deuterostomes: { from: 'twosided', name: 'Deuterostomia', plain: 'Starfish, acorn worms, fish and us' },
  echinoderms: { from: 'deuterostomes', name: 'Echinodermata', plain: 'Starfish, sea lilies and sea urchins' },
  halfchordates: { from: 'deuterostomes', name: 'Hemichordata', plain: 'Acorn worms and graptolites' },
  chordates: { from: 'deuterostomes', name: 'Chordata', plain: 'Animals with a stiff rod along the back' },
  vertebrates: { from: 'chordates', name: 'Vertebrata', plain: 'Fish and all animals with a backbone' },
  jawedfish: { from: 'vertebrates', name: 'Gnathostomata', plain: 'Fish with jaws, and everything that came from them' },
  bonyfish: { from: 'jawedfish', name: 'Osteichthyes and kin', plain: 'Bony fish, and all animals with four legs' },

  lobefins: { from: 'bonyfish', name: 'Sarcopterygii', plain: 'Fish with fleshy fins, and all animals with four legs' },
  limbed: { from: 'lobefins', name: 'Tetrapoda and kin', plain: 'The first animals with legs and fingers, and all that came from them, such as frogs, birds and us' },
  temnospondyls: { from: 'limbed', name: 'Temnospondyli', plain: 'Flat-headed animals of rivers and banks, which died out', unsure: 'Most think that frogs and salamanders come from this branch. Some place those elsewhere.' },
  amniotes: { from: 'limbed', name: 'Amniota', plain: 'Animals whose eggs need no water: reptiles, birds, mammals and us' },
  reptiles: { from: 'amniotes', name: 'Reptilia', plain: 'Lizards, turtles, crocodiles, birds and their early relatives' },
  synapsids: { from: 'amniotes', name: 'Synapsida', plain: 'Mammals, us included, and all that stand closer to them than to reptiles' },
  beaked: { from: 'synapsids', name: 'Dicynodontia', plain: 'Plant eaters with a beak, and often two tusks' },
  nearmammals: { from: 'synapsids', name: 'Eutheriodontia', plain: 'Therocephalians and cynodonts. Mammals, us included, came from the cynodonts' },
  archosaurs: { from: 'reptiles', name: 'Archosauriformes', plain: 'Crocodiles, dinosaurs, birds and their early relatives' },

  // The branch with the snails and the bristle worms.
  spiralians: { from: 'twosided', name: 'Spiralia', plain: 'Snails, clams, lamp shells and bristle worms' },
  arrowworms: { from: 'spiralians', name: 'Chaetognatha and kin', plain: 'Arrow worms, small swimming hunters' },
  bristleworms: { from: 'spiralians', name: 'Annelida', plain: 'Bristle worms and earthworms' },
  molluscs: { from: 'spiralians', name: 'Mollusca', plain: 'Snails, clams and squid' },
  headfeet: { from: 'molluscs', name: 'Cephalopoda', plain: 'Squid, octopus and nautiluses' },
  mossanimals: { from: 'spiralians', name: 'Bryozoa', plain: 'Moss animals, which live in colonies' },
  lampshells: { from: 'spiralians', name: 'Brachiopoda', plain: 'Lamp shells' },

  // The branch of the animals that shed their skin.
  moulters: { from: 'twosided', name: 'Ecdysozoa', plain: 'Animals that shed their skin' },
  mudworms: { from: 'moulters', name: 'Priapulida and kin', plain: 'Burrowing worms with a toothed snout' },
  legged: { from: 'moulters', name: 'Panarthropoda', plain: 'Moulting animals with legs' },
  velvetworms: { from: 'legged', name: 'Onychophora and kin', plain: 'Velvet worms and their early relatives' },
  jointed: { from: 'legged', name: 'Arthropoda and kin', plain: 'Animals with jointed legs, and their early relatives' },
  radiodonts: { from: 'jointed', name: 'Radiodonta', plain: 'Anomalocaris and its relatives' },
  arthropods: { from: 'jointed', name: 'Euarthropoda', plain: 'Insects, spiders, crabs, trilobites and their kin' },
  trilobitelike: { from: 'arthropods', name: 'Artiopoda', plain: 'Trilobites and their soft-shelled relatives', unsure: 'Whether they stand closer to the spiders or to the insects and crabs is still argued about.' },
  trilobites: { from: 'trilobitelike', name: 'Trilobita', plain: 'Trilobites' },
  spiderkin: { from: 'arthropods', name: 'Chelicerata and kin', plain: 'Spiders, scorpions, horseshoe crabs and sea scorpions' },
  jawed: { from: 'arthropods', name: 'Mandibulata and kin', plain: 'Arthropods with jaws: insects, crabs and centipedes' },
  shieldbearers: { from: 'jawed', name: 'Hymenocarina', plain: 'Early arthropods under a folded shield' },
  centipedes: { from: 'jawed', name: 'Myriapoda', plain: 'Centipedes and millipedes' },
  crustaceans: { from: 'jawed', name: 'Crustacea and kin', plain: 'Crabs, shrimps and their early relatives' },
  sixlegged: { from: 'crustaceans', name: 'Hexapoda', plain: 'Insects, springtails and all others with six legs' },
  sharks: { from: 'jawedfish', name: 'Chondrichthyes', plain: 'Sharks, rays and rat fish, whose skeleton is gristle' },
};

const AGNOSTID: Placed['source'] = ['Moysiuk and Caron, 2019', 'https://doi.org/10.1098/rspb.2018.2314'];
const BRADORIIDS: Placed['source'] = ['Hou and others, 2010', 'https://doi.org/10.1098/rspb.2009.2194'], STEMS: Placed['source'] = ['Haug and others, 2010', 'https://doi.org/10.1016/j.asd.2010.01.005'];
const BRADORIID = 'A 2010 study put the bradoriids beside the crustaceans. Few of them keep their soft parts, so this may change.', EARLY = 'It left the line to the crustaceans before their last shared ancestor. In which order these small animals branched off is not certain.';

const JAW: Placed['source'] = ['Ahlberg and Clack, 2020', 'https://doi.org/10.1098/rsos.192117'], PLACODERM = 'It is a placoderm, an armoured fish of a kind that split off before the bony fish and the sharks. In which order the placoderms did is still argued about.',
  LEGS = 'It left the line to frogs, birds and us before their last shared ancestor. In which order the first animals with legs branched off is still argued about.';

const EARLY_REPTILE = 'It is one of several early reptiles that look alike. Most place them on side branches before the living reptiles went separate ways, and in which order is not settled.', SEEDFERN = 'The seed ferns are several lines of early seed plants, and how they belong together is not settled.';

const FAT: Placed['source'] = ['Bobrovskiy and others, 2018', 'https://doi.org/10.1126/science.aat7228'];
/** The branch each animal grows from, including the ones that lived far away. */
export const KIN: Record<string, Placed> = {
  // The sea of the first large animals. Most of them fit no living group, and all that can be said is that they were animals
  dickinsonia: { from: 'animals', unsure: 'Traces of animal fat show that it was one. Which living animals it stood closest to is not settled.', source: FAT }, costata: { from: 'animals', unsure: 'It belongs beside <i>Dickinsonia tenuis</i>, whose own place is not settled.', source: FAT }, yorgia: { from: 'animals', unsure: 'It is a relative of <i>Dickinsonia</i>, whose own place is not settled.' },
  kimberella: { from: 'twosided', unsure: 'Many place it near the molluscs, as it had a stiff back and raked for food. Others keep it outside them.', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Kimberella'] }, ikaria: { from: 'twosided', unsure: 'Its shape and its trails suggest a front, a back and muscles. The fossils are too small to show more.', source: ['Evans and others, 2020', 'https://doi.org/10.1073/pnas.2001045117'] },
  uncus: { from: 'moulters', unsure: 'It is the oldest one named so far, and known only by its outline.', source: ['Hughes and others, 2024', 'https://doi.org/10.1016/j.cub.2024.10.030'] },
  spriggina: { from: 'animals', unsure: 'It was once taken for a worm or an early trilobite. What it was is still open.' }, parvancorina: { from: 'animals', unsure: 'It was once placed near the arthropods for its shield. No legs have been found to prove that.' }, quaestio: { from: 'animals', unsure: 'It moved by itself, and its left and right sides differed. No living group is known to hold it.' },
  tribrachidium: { from: 'animals', unsure: 'No living animal is built in threes as it was.' }, obamus: { from: 'animals', unsure: 'Only its ring shape is known.' }, attenborites: { from: 'animals', unsure: 'It is a wrinkled bag without any organs, so even this much is not certain.' }, funisia: { from: 'animals', unsure: 'It may stand near the corals or the sponges. Nothing in it proves either.' }, arborea: { from: 'animals', unsure: 'It was probably an animal or a colony of them, and it is not clear which.' },
  coronacollina: { from: 'sponges', unsure: 'It is built much like a sponge of the Cambrian, and may not be one.' }, flabellophyton: { from: 'greens', unsure: 'It was most likely a seaweed. Of which colour is not known.' },

  // Seaweeds, and animals that look like plants
  sinocylindra: { from: 'greens', unsure: 'It is only a bare thread, so there is little to tell which seaweeds it belongs with.' }, dictyophycus: { from: 'reds', unsure: 'Its net-like lobes suggest a red seaweed. Nothing finer is preserved that could prove it.' },
  cyclocrinites: { from: 'greens' }, medusaegraptus: { from: 'greens' }, kuanticrinoid: { from: 'echinoderms' },
  takakkawia: { from: 'sponges' }, vauxia: { from: 'sponges' }, hazelia: { from: 'sponges' }, canadachoia: { from: 'sponges' },
  marpolia: { from: 'bacteria', unsure: 'It also looks like some living green seaweeds, so it may have been one.', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Marpolia'] }, chinachoia: { from: 'sponges' }, stromatocerium: { from: 'sponges' }, chancelloria: { from: 'sponges', unsure: 'Its bag-shaped body grew the way sponges do, but no pores have been found.', source: ['Cong and others, 2018', 'https://doi.org/10.1098/rspb.2018.0296'] }, allonnia: { from: 'sponges', unsure: 'Its bag-shaped body grew the way sponges do, but no pores have been found.', source: ['Cong and others, 2018', 'https://doi.org/10.1098/rspb.2018.0296'] },
  tetradium: { from: 'reds', unsure: 'It was long called a coral. A 2009 study reads it as a red seaweed.', source: ['Steele-Petrovich, 2009', 'https://doi.org/10.1111/j.1502-3931.2009.00151.x'] },
  batostoma: { from: 'mossanimals' }, cyphotrypa: { from: 'mossanimals' }, grewingkia: { from: 'corals' }, glyptocrinus: { from: 'echinoderms' }, fezouatatube: { from: 'sponges' }, seedshrimp: { from: 'crustaceans' },
  oscillatoriopsis: { from: 'bacteria' },
  // Burgess Shale
  olenoides: { from: 'trilobites' }, elrathina: { from: 'trilobites' }, sidneyia: { from: 'trilobitelike' },
  ottoia: { from: 'mudworms' }, pikaia: { from: 'chordates', unsure: 'It is a side branch near the start of the chordates. Exactly where it splits off is still argued about.', source: ['Mussini and others, 2024', 'https://doi.org/10.1016/j.cub.2024.05.026'] },
  anomalocaris: { from: 'radiodonts' }, cambroraster: { from: 'radiodonts' }, opabinia: { from: 'jointed' },
  marrella: { from: 'jawed', unsure: 'A 2025 study of a relative puts its family near the first arthropods with jaws. Earlier work placed it elsewhere.', source: ['Liu and others, 2025', 'https://doi.org/10.1038/s41598-025-03544-0'] },
  waptia: { from: 'shieldbearers' }, canadaspis: { from: 'shieldbearers' }, sanctacaris: { from: 'spiderkin', source: ['Lerosey-Aubril and Ortega-Hernández, 2026', 'https://doi.org/10.1038/s41586-026-10284-2'] },
  metaspriggina: { from: 'vertebrates' }, hallucigenia: { from: 'velvetworms', source: ['Smith and Caron, 2015', 'https://doi.org/10.1038/nature14573'] },
  wiwaxia: { from: 'spiralians', unsure: 'It has features of the molluscs and of the bristle worms, and may be close to the ancestor of both.', source: ['Zhang and others, 2015', 'https://doi.org/10.1038/srep14810'] },
  haplophrentis: { from: 'spiralians', unsure: 'A 2017 study found it close to the lamp shells. Others see hyoliths as relatives of the molluscs.', source: ['Moysiuk and others, 2017', 'https://doi.org/10.1038/nature20804'] },
  ovatiovermis: { from: 'velvetworms', unsure: 'It is a relative of Hallucigenia. Whether the two belong right beside the velvet worms, or lower down among the first animals with legs, is not certain.' },
  banffia: { from: 'deuterostomes', unsure: 'It may belong with the vetulicolians, which are perhaps distant relatives of ours. Scientists still do not agree on what it was.', source: ['Royal Ontario Museum', 'https://burgess-shale.rom.on.ca/fossils/banffia-constricta/'] },
  burgessomedusa: { from: 'jellyfish' }, liangshanella: { from: 'crustaceans', unsure: BRADORIID, source: BRADORIIDS },
  nectocaris: { from: 'arrowworms', unsure: 'For years it was thought to be an early relative of the squid. A 2025 study of a close relative put it beside the arrow worms.', source: ['Vinther and others, 2025', 'https://doi.org/10.1126/sciadv.adu6990'] },
  // Chengjiang
  haikouichthys: { from: 'vertebrates' }, yunnanozoon: { from: 'vertebrates', unsure: 'It has been placed in several very different groups. A 2022 study calls it one of the oldest relatives of the animals with a backbone. In 2023 another team rejected that.', source: ['He and others, 2023', 'https://doi.org/10.1126/science.ade9707'] },
  fuxianhuia: { from: 'jawed', unsure: 'Some see hints of the arthropods with jaws in its head and brain. A study of December 2026 finds a simpler head, and places it lower on the tree.', source: ['Yu and others, 2026', 'https://doi.org/10.1098/rsos.260892'] },
  amplectobelua: { from: 'radiodonts' }, isoxys: { from: 'jointed', source: ['Zhang and others, 2023', 'https://doi.org/10.1098/rspb.2023.0335'] },
  leanchoilia: { from: 'spiderkin', unsure: 'Its great front limbs may be the forerunners of the fangs of spiders. A 2026 study of a relative supports this. Others place it before the spiders split off.', source: ['Liu and others, 2026', 'https://doi.org/10.1038/s41586-026-10713-2'] },
  eoredlichia: { from: 'trilobites' }, kunmingella: { from: 'crustaceans', unsure: BRADORIID, source: BRADORIIDS },
  cricocosmia: { from: 'mudworms', unsure: 'Its group is placed near the burrowing worms, or near the start of all animals that shed their skin.' },
  herpetogaster: { from: 'deuterostomes', unsure: 'It is an early relative of the starfish and the acorn worms. Which of the two it is closer to is not certain.' },
  vetulicola: { from: 'deuterostomes', unsure: 'It was first taken for an arthropod. Many scientists now place it near the animals that led to fish and to us.' }, microdictyon: { from: 'velvetworms', unsure: 'It is a relative of Hallucigenia. Whether the two belong right beside the velvet worms, or lower down among the first animals with legs, is not certain.' },
  diandongia: { from: 'lampshells' }, omnidens: { from: 'legged', unsure: 'Only its mouth and front limbs are known. They hint at a relative of the first arthropods.' }, leptomitus: { from: 'sponges' },
  // Kinnekulle. The unknown hunter is made up, so it has no place here.
  henningsmoenicaris: { from: 'crustaceans', unsure: EARLY, source: STEMS }, cambropachycope: { from: 'crustaceans', unsure: EARLY, source: STEMS }, oelandocaris: { from: 'crustaceans', unsure: EARLY, source: STEMS }, martinssonia: { from: 'crustaceans', unsure: EARLY, source: STEMS },
  hesslandona: { from: 'crustaceans', source: STEMS }, rehbachiella: { from: 'crustaceans', unsure: 'It may be an early relative of the fairy shrimps, but that is not certain.' }, skara: { from: 'crustaceans' },
  agnostus: { from: 'trilobitelike', unsure: 'A 2019 study makes the agnostids the sister group of the other trilobites. Others saw them as early relatives of the crustaceans.', source: AGNOSTID },
  // Fezouata
  aegirocassis: { from: 'radiodonts' }, falciscaris: { from: 'radiodonts' }, pseudoangustidontus: { from: 'radiodonts' },
  ampyx: { from: 'trilobites' }, megistaspis: { from: 'trilobites' }, asaphellus: { from: 'trilobites' }, anacheirurus: { from: 'trilobites' },
  carcinosoma: { from: 'spiderkin', unsure: 'It is a sea scorpion, but only a few pieces are known, so its place among them is not certain.' }, setapedites: { from: 'spiderkin' },
  marrellid: { from: 'jawed', unsure: 'It goes wherever Marrella goes, and where that is has changed more than once.', source: ['Liu and others, 2025', 'https://doi.org/10.1038/s41598-025-03544-0'] },
  sagenograptus: { from: 'halfchordates' }, cephalopod: { from: 'headfeet' }, babinka: { from: 'molluscs' }, calvapilosa: { from: 'molluscs' }, plumulites: { from: 'bristleworms' }, selkirkia: { from: 'mudworms' },
  choia: { from: 'sponges' }, pirania: { from: 'sponges' }, rhopalocystis: { from: 'echinoderms' }, villebrunaster: { from: 'echinoderms' },
  // Ohio
  isotelus: { from: 'trilobites' }, flexicalymene: { from: 'trilobites' }, megalograptus: { from: 'spiderkin' }, treptoceras: { from: 'headfeet' }, endocerid: { from: 'headfeet' }, oenonites: { from: 'bristleworms' },
  promopalaeaster: { from: 'echinoderms' }, carneyella: { from: 'echinoderms' }, cyclonema: { from: 'molluscs' }, ambonychia: { from: 'molluscs' }, rafinesquina: { from: 'lampshells' }, graptolites: { from: 'halfchordates' },
  // Far away
  isotelusrex: { from: 'trilobites' }, pentecopterus: { from: 'spiderkin' }, astraspis: { from: 'vertebrates' }, sacabambaspis: { from: 'vertebrates' },
  promissum: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' },
  drepanoistodus: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' },
  amorphognathus: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' },
  // The crater in Iowa
  iowagnathus: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' },
  archeognathus: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' },
  iowaceratiocaris: { from: 'crustaceans', unsure: 'Most place Ceratiocaris near the first relatives of the mantis shrimps and crabs, but its soft parts are poorly known.' }, winneshiekia: { from: 'spiderkin' },
  decoracaris: { from: 'crustaceans', unsure: 'Only its shield is known. It may have been a thylacocephalan, an odd kind of crustacean, but that is not settled.' }, iosuperstes: { from: 'crustaceans', unsure: 'Little more than its two shells is known, so its place is a guess.' },
  iowafish: { from: 'vertebrates', unsure: 'Only possible plates of it have been found.' }, leperditicopid: { from: 'crustaceans', unsure: 'It was long taken for a kind of seed shrimp, but that is not settled.' }, linguloid: { from: 'lampshells' }, iowathreads: { from: 'greens', unsure: 'It is only a bare thread, so there is little to tell which seaweeds it belongs with.' },
  // The dark reef of Herefordshire
  pauline: { from: 'crustaceans', source: ['Siveter and others, 2013', 'https://doi.org/10.1098/rspb.2012.2664'] }, nymphatelina: { from: 'crustaceans' }, rhamphoverritor: { from: 'crustaceans' }, offacolus: { from: 'spiderkin' }, haliestes: { from: 'spiderkin', unsure: 'It is a sea spider. Most place the sea spiders beside all other relatives of the spiders, but their exact place has been argued about for long.' },
  tanazios: { from: 'jawed', unsure: 'It was described as a relative of the crustaceans. Where it stands among the arthropods with jaws is not settled.' }, aquilonifer: { from: 'jawed', unsure: 'Its describers place it near the origin of the arthropods with jaws, but only one fossil is known.', source: ['Briggs and others, 2016', 'https://doi.org/10.1073/pnas.1600489113'] },
  kenostrychus: { from: 'bristleworms' }, sollasina: { from: 'echinoderms', source: ['Rahman and others, 2019', 'https://doi.org/10.1098/rspb.2018.2792'] }, graptolite: { from: 'halfchordates' }, platyceras: { from: 'molluscs' }, nautiloid: { from: 'headfeet' }, carimersa: { from: 'trilobitelike', unsure: 'Its closest relatives are the aglaspidids, a small group with a hard, spiny tail. Only one fossil of it is known.', source: ['Briggs and others, 2023', 'https://doi.org/10.1098/rsos.230661'] }, carduispongia: { from: 'sponges' },
  // The bay at Qujing
  entelognathus: { from: 'jawedfish', unsure: 'It has the jaw bones of a bony fish and the armour of a placoderm. Most place it just before the bony fish and the sharks went separate ways.', source: ['Zhu and others, 2013', 'https://doi.org/10.1038/nature12617'] }, qilinyu: { from: 'jawedfish', unsure: 'It stands close to Entelognathus, just before the bony fish and the sharks went separate ways. The exact order is still argued about.' },
  dunyu: { from: 'vertebrates', unsure: 'It is one of the galeaspids, armoured fish without jaws from China and Vietnam. They stand closer to the fish with jaws than lampreys do.' },
  megamastax: { from: 'bonyfish', unsure: 'It was first seen as a relative of lungfish. A study of 2026 places it before all the bony fish alive today split up.', source: ['Nature, 2026', 'https://doi.org/10.1038/s41586-025-10008-y'] }, guiyu: { from: 'bonyfish', unsure: 'It was first seen as a relative of lungfish. Some newer studies place it before the bony fish of today split up.' },
  spinyfish: { from: 'jawedfish', unsure: 'Most now count the spiny fish among the first relatives of the sharks, but those of this bay are known only from scraps.' }, kuantitrilobite: { from: 'trilobites' }, kuantibrachiopod: { from: 'lampshells' }, kuanticoral: { from: 'corals' },
  // The mudflat at the Sierra de Zapla
  sprout: { from: 'plants', unsure: 'Only its spores are known. Most place their maker with the first land plants or just before them, and some doubt that it lived on land at all.', source: ['Strother and Taylor, 2024', 'https://www.mdpi.com/1424-2818/16/7/428'] },
  'zapla-fungus': { from: 'fungi', unsure: 'No fungus was found in these rocks. We guess that one lived here, as the partners of living land plants do.' }, 'zapla-mat': { from: 'bacteria', unsure: 'Films like these are made by many microbes together, bacteria and algae among them. Which ones lived here is not known.' },
  // The lagoon at Passage Gulf
  eurypterus: { from: 'spiderkin' }, acutiramus: { from: 'spiderkin' }, dolichopterus: { from: 'spiderkin' }, proscorpius: { from: 'spiderkin' }, diploaspis: { from: 'spiderkin', unsure: 'It belongs to the chasmataspidids. Whether they are one group, and how close it stands to the sea scorpions, is still argued about.' },
  leperditia: { from: 'crustaceans', unsure: 'Long counted among the seed shrimps. Its soft parts are hardly known, and those who studied its group call them only arthropods.' },
  ceratiocaris: { from: 'crustaceans', unsure: 'Most place it near the first relatives of the mantis shrimps and crabs, but its soft parts are poorly known.' }, naraoia: { from: 'trilobitelike' },
  mound: { from: 'bacteria', unsure: 'Mounds like these are built by mats of many microbes, mostly bacteria. Which ones lived here is not known.' }, cooksonia: { from: 'plants', unsure: 'It is one of the first plants with stalks that fork. Plants under this name may not all be closely related.' },
  // The hot springs of Rhynie
  palaeocharinus: { from: 'spiderkin', unsure: 'It belongs to the trigonotarbids, which died out. They stand close to the spiders, but how close is still argued about.', source: ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'] },
  giant: { from: 'spiderkin', unsure: 'It is known only from thin slices through its body. They show a trigonotarbid, but not of which kind.', source: ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'] },
  eophalangium: { from: 'spiderkin' }, protacarus: { from: 'spiderkin' }, rhyniella: { from: 'sixlegged' },
  crussolum: { from: 'centipedes', unsure: 'Only pieces of it are known. They look most like the house centipedes alive today.', source: ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'] },
  // The reef front at Gogo
  austroptyctodus: { from: 'jawedfish', unsure: PLACODERM }, mcnamaraspis: { from: 'jawedfish', unsure: PLACODERM }, kimberleyichthys: { from: 'jawedfish', unsure: PLACODERM }, eastmanosteus: { from: 'jawedfish', unsure: PLACODERM }, compagopiscis: { from: 'jawedfish', unsure: PLACODERM }, incisoscutum: { from: 'jawedfish', unsure: PLACODERM }, bothriolepis: { from: 'jawedfish', unsure: PLACODERM },
  onychodus: { from: 'lobefins', unsure: 'Most place it among the first lobe-finned fish. Exactly where it branches off is not settled.' }, gogonasus: { from: 'lobefins' }, ngamugawi: { from: 'lobefins' }, moythomasia: { from: 'bonyfish' },
  montecaris: { from: 'crustaceans', unsure: 'Most place its group near the first relatives of the mantis shrimps and crabs, but its soft parts are poorly known.' }, ostracod: { from: 'crustaceans' }, goniatite: { from: 'headfeet' }, gogonautiloid: { from: 'headfeet' }, snail: { from: 'molluscs' }, lampshell: { from: 'lampshells' },
  // The sea over Cleveland
  dunkleosteus: { from: 'jawedfish', unsure: PLACODERM }, gorgonichthys: { from: 'jawedfish', unsure: PLACODERM }, titanichthys: { from: 'jawedfish', unsure: PLACODERM }, gymnotrachelus: { from: 'jawedfish', unsure: PLACODERM },
  cladoselache: { from: 'sharks', unsure: 'It was long called the oldest shark. Several newer studies place it nearer to the rat fish of today, and others before sharks and rat fish went separate ways.', source: ['Klug and others, 2023', 'https://doi.org/10.1186/s13358-023-00266-6'] },
  ctenacanthus: { from: 'sharks', unsure: 'It is usually placed nearer to the sharks of today than Cladoselache is, but how near is not settled.' }, shalestethacanthus: { from: 'sharks', unsure: 'It belongs to the symmoriiforms. Some place them near the rat fish, others before sharks and rat fish went separate ways.' },
  tegeolepis: { from: 'bonyfish' }, shaleconodont: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' }, kentuckia: { from: 'bonyfish' }, concavicaris: { from: 'crustaceans', unsure: 'It belongs to the thylacocephalans. Most place them among the crustaceans, but where exactly is still argued about.' }, driftwood: { from: 'plants', unsure: 'This page holds a whole community: the log of a tree, and the sea lilies and lamp shells on it, which are animals from other branches.' },
  // The river plain in East Greenland
  ichthyostega: { from: 'limbed', unsure: LEGS, source: JAW }, acanthostega: { from: 'limbed', unsure: LEGS, source: JAW }, brittagnathus: { from: 'limbed', unsure: 'Only its lower jaw is known. It has features of the older limbed animals and of the later ones.', source: JAW },
  eusthenodon: { from: 'lobefins' }, holoptychius: { from: 'lobefins' }, oervigia: { from: 'lobefins' }, remigolepis: { from: 'jawedfish', unsure: PLACODERM },
  // The bay at Bear Gulch
  falcatus: { from: 'sharks', unsure: 'It belongs to the symmoriiforms. Some place them near the rat fish, others before sharks and rat fish went separate ways.' }, stethacanthus: { from: 'sharks', unsure: 'It belongs to the symmoriiforms. Some place them near the rat fish, others before sharks and rat fish went separate ways.' },
  thrinacodus: { from: 'sharks', unsure: 'A study of 2019 places it with Phoebodus, near the sharks of today.', source: ['Frey and others, 2019', 'https://doi.org/10.1098/rspb.2019.1336'] }, harpagofututor: { from: 'sharks' }, belantsea: { from: 'sharks', unsure: 'It is a petalodont, known mostly from teeth. Most place them closer to the rat fish than to the sharks.' },
  echinochimaera: { from: 'sharks' }, squatinactis: { from: 'sharks' },
  typhloesus: { from: 'twosided', unsure: 'Its toothed organ may make it a distant relative of snails. Parts of its body fit no known group, so nobody can place it for sure.', source: ['Conway Morris and Caron, 2022', 'https://doi.org/10.1098/rsbl.2022.0179'] },
  conodont: { from: 'vertebrates', unsure: 'Most place the conodonts among the early jawless fish. Which of them they are closest to is still argued about.' }, allenypterus: { from: 'lobefins' }, kalops: { from: 'bonyfish' }, shrimp: { from: 'crustaceans' }, arborispongia: { from: 'sponges' }, starfish: { from: 'echinoderms' },
  spinyshells: { from: 'twosided', unsure: 'This page holds five kinds of animals from different branches: lamp shells, clams, moss animals, sea lilies, and cones that many place beside the jellyfish.' }, weed: { from: 'life', unsure: 'Those who described it think of a brown seaweed like kelp. Brown seaweeds are neither plants nor animals, and this one is not certain. The clams on it are molluscs.' },
  syllipsimopodi: { from: 'headfeet', unsure: 'Those who named it place it with octopus and vampire squid. Others take it for a relative with a chambered shell, further from both.', source: ['Klug and others, 2023', 'https://doi.org/10.1038/s41467-023-42842-x'] },
  // The forest at Joggins
  hylonomus: { from: 'amniotes', unsure: 'It is often called the first reptile. A study of 2025 places it just outside the group of living reptiles, birds and mammals, and others still count it in.', source: ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'] },
  dendrerpeton: { from: 'temnospondyls' }, calligenethlon: { from: 'limbed', unsure: 'It is an embolomere. Most place its kind a little closer to reptiles and mammals than to frogs, and others before those went separate ways.' },
  arthropleura: { from: 'centipedes', unsure: 'Its first whole heads, described in 2024, mix features of millipedes and centipedes. That study places it closest to the millipedes.', source: ['Lhéritier and others, 2024', 'https://doi.org/10.1126/sciadv.adp6362'] }, 'joggins-millipede': { from: 'centipedes' },
  pygocephalus: { from: 'crustaceans' }, 'channel-shark': { from: 'sharks', unsure: 'Only teeth of its kind are known from Joggins. Most place the xenacanths on a side branch before the sharks and rays of today.' }, brodia: { from: 'sixlegged' }, 'litter-insect': { from: 'sixlegged', unsure: 'This page stands for several kinds of insects.' }, 'joggins-scorpion': { from: 'spiderkin' }, dendropupa: { from: 'molluscs' },
  scaletree: { from: 'plants' }, seedfern: { from: 'plants', unsure: 'The seed ferns are several lines of early seed plants, and how they belong together is not settled.' }, calamites: { from: 'plants' }, cordaites: { from: 'plants', unsure: 'It is a seed plant, and most place it near the conifers.' },
  // The forest at Cairo
  groenlandaspis: { from: 'jawedfish', unsure: PLACODERM }, portalodus: { from: 'sharks', unsure: 'Only its teeth are known. They look like those of a few other early shark relatives, and how close those stand to living sharks is not settled.' }, 'cairo-acanthodian': { from: 'sharks', unsure: 'The spiny fish are several lines. Most studies now place them on the way to the sharks.' }, 'cairo-lobefin': { from: 'lobefins' }, 'clam-shrimp': { from: 'crustaceans' }, 'cairo-crawler': { from: 'centipedes', unsure: 'This page stands for several kinds of many-legged animals.' },
  archaeopteris: { from: 'plants', unsure: 'It spread by spores, but its wood is like that of a conifer. Most place it close to the line that led to the seed plants.' }, eospermatopteris: { from: 'plants', unsure: 'It is a cladoxylopsid. Most place those near the ancestors of ferns and horsetails.' }, aneurophytes: { from: 'plants', unsure: 'Most place them close to the line that led to the seed plants.' }, archanodon: { from: 'molluscs' },
  // The shore at Garnett
  petrolacosaurus: { from: 'amniotes', unsure: 'It was long called the oldest known animal on the line to living reptiles. Studies of 2023 and 2025 disagree on whether it belongs on that line or outside it.', source: ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'] },
  haptodus: { from: 'synapsids' }, ianthasaurus: { from: 'synapsids' }, 'garnett-ophiacodont': { from: 'synapsids' }, actiobates: { from: 'temnospondyls', unsure: 'Only one flattened fossil is known, perhaps of a very young animal, so some studies leave it out.' }, synaptotylus: { from: 'lobefins' },
  garnettius: { from: 'spiderkin' }, euchoroptera: { from: 'sixlegged' }, 'garnett-swarm': { from: 'sixlegged', unsure: 'This page stands for several kinds of winged insects.' }, 'garnett-roach': { from: 'sixlegged', unsure: 'These insects looked like cockroaches, but come from before the living cockroaches.' },
  'garnett-cordaites': { from: 'plants', unsure: 'It is a seed plant, and most place it near the conifers.' }, 'garnett-calamites': { from: 'plants' },
  walchia: { from: 'plants' }, neuropteris: { from: 'plants', unsure: 'The seed ferns are several lines of early seed plants, and how they belong together is not settled.' }, pecopteris: { from: 'plants' }, taeniopteris: { from: 'plants', unsure: 'Leaves of this shape were borne by more than one kind of plant.' },
  // The last pool in Texas
  dimetrodon: { from: 'synapsids' }, edaphosaurus: { from: 'synapsids' }, varanosaurus: { from: 'synapsids' }, eryops: { from: 'temnospondyls' }, trimerorhachis: { from: 'temnospondyls' },
  diplocaulus: { from: 'limbed', unsure: 'It is a nectridean. Whether its kind stands close to frogs and salamanders, close to reptiles and mammals, or before they all went separate ways is still argued about.' },
  orthacanthus: { from: 'sharks', unsure: 'It is a xenacanth, one of the river sharks that died out. Most place them on a side branch before the sharks and rays of today.' },
  // The deep lake in Madagascar
  coelurosauravus: { from: 'reptiles', unsure: 'It belongs to the weigeltisaurids, the first gliders with a backbone. They died out, and a study of 2021 places them before all living reptiles went separate ways.', source: ['Pritchard and others, 2021', 'https://doi.org/10.7717/peerj.11413'] },
  hovasaurus: { from: 'reptiles', unsure: EARLY_REPTILE }, thadeosaurus: { from: 'reptiles', unsure: EARLY_REPTILE }, acerosodontosaurus: { from: 'reptiles', unsure: EARLY_REPTILE }, claudiosaurus: { from: 'reptiles', unsure: 'It was once seen as a forerunner of the plesiosaurs. Now most place it on a side branch before the living reptiles went separate ways.', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Claudiosaurus'] },
  barasaurus: { from: 'reptiles', unsure: 'It is a procolophonoid. Its kind was long set apart as the parareptiles, and whether those are one branch of their own is argued about.', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Procolophonoidea'] },
  oudenodon: { from: 'beaked' }, theriodont: { from: 'synapsids', unsure: 'Only scraps of it are known here. They belong to this branch, but not to any named animal.' }, riftamphibian: { from: 'temnospondyls', unsure: 'Only scraps are known here, and which animal they come from is not settled.' },
  atherstonia: { from: 'bonyfish' }, riftshrimp: { from: 'crustaceans' }, riftbug: { from: 'sixlegged', unsure: 'This page stands for insects in general. None has been named from these rocks.' }, riftflyer: { from: 'sixlegged', unsure: 'This page stands for insects in general. None has been named from these rocks.' },
  stonewort: { from: 'greens' }, glossopteris: { from: 'plants', unsure: 'It is a seed plant. Which of the living ones it is closest to is not settled.' }, schizoneura: { from: 'plants' }, lepidopteris: { from: 'plants', unsure: SEEDFERN }, thinnfeldia: { from: 'plants', unsure: SEEDFERN }, conifer: { from: 'plants' }, lycopod: { from: 'plants' },

  // The dying valley in South Africa
  inostrancevia: { from: 'synapsids', unsure: 'It is a gorgonopsian. That these stand close to the line that led to mammals is clear, but not which of the other branches was nearest to them.' },
  moschorhinus: { from: 'nearmammals' }, ictidosuchoides: { from: 'nearmammals' }, olivierosuchus: { from: 'nearmammals' }, karoocynodont: { from: 'nearmammals', unsure: 'It is a cynodont, but which one is not settled.', source: ['Botha and others, 2020', 'https://nationalmuseum.co.za/wp-content/uploads/2019/02/Botha-et-al-2020-PTB-paper.pdf'] },
  lystrosaurus: { from: 'beaked' }, daptocephalus: { from: 'beaked' }, dicynodontoides: { from: 'beaked' }, proterosuchus: { from: 'archosaurs' }, grylloblattid: { from: 'sixlegged', unsure: 'Which of these old insects truly belong with the living ice crawlers is argued about.' },
  karooglossopteris: { from: 'plants', unsure: 'It is a seed plant. Which of the living ones it is closest to is not settled.' }, karootree: { from: 'plants', unsure: 'Only a trunk is known here, and what kind of tree it was is not settled.' }, clubmoss: { from: 'plants' }, paracalamites: { from: 'plants' }, trizygia: { from: 'plants' }, karoofern: { from: 'plants' },
};
/** Animals in the database that no scientist can place, because they are made up. */
export const UNPLACED = ['shadow'];

/** The branches from this animal down to the root, nearest first. */
export function lineage(id: string): string[] { const out: string[] = []; for (let b = KIN[id]?.from; b && !out.includes(b); b = BRANCHES[b]?.from) out.push(b); return out; }
/** Its closest relatives among these animals, and the branch they share. */
export function relatives(id: string, among: Pick<Creature, 'id'>[]): { branch: string; ids: string[] } | null {
  for (const branch of lineage(id)) { const ids = among.map((c) => c.id).filter((x) => x !== id && lineage(x).includes(branch)); if (ids.length) return { branch, ids }; } return null;
}
