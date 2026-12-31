import { BATOSTOMA, CYCLOCRINITES, CYPHOTRYPA, GLYPTOCRINUS, GREWINGKIA, STROMATOCERIUM, TETRADIUM } from './rooted.ts';
import type { Creature } from './creatures.ts';

const WIKI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Isotelus'];
const SURVEY: [string, string] = ['Ohio Geological Survey, 2023', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF6_Shrake_2023.pdf'];

const MEGA: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Megalograptus'];
const MEGASURVEY: [string, string] = ['Ohio Geological Survey, 2021', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'];
const SPINES: [string, string] = ['Schmidt and others, 2022', 'https://doi.org/10.1016/j.isci.2021.103662'];
const DUSERI: [string, string] = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/atlas/mollusca/cephalopoda/orthocerida/proteoceratidae/treptoceras/treptoceras-duseri/'];
const PETERMAN: [string, string] = ['Peterman and Ritterbush, 2021', 'https://doi.org/10.7717/peerj.11797'];
const WARD: [string, string] = ['Ward, 1982', 'https://doi.org/10.1017/S0094837300007168'];
const FREY: [string, string] = ['Frey, 1989', 'https://doi.org/10.1017/S0022336000041238'];
const BOHEMIA: [string, string] = ['Acta Palaeontologica Polonica, 2020', 'https://doi.org/10.4202/app.00721.2020'];
const SURVEYP: [string, string] = ['US Geological Survey, Professional Paper 1066-P', 'https://pubs.usgs.gov/pp/1066p/report.pdf'];
const GIANTS: [string, string] = ['Scientific Reports, 2025', 'https://doi.org/10.1038/s41598-025-13940-1'];
const JAWS: [string, string] = ['Eriksson and Bergman, 2003', 'https://lup.lub.lu.se/record/309567'];

const HUNDA7: [string, string] = ['Hunda and Hughes, 2007', 'https://trilobyte.ucr.edu/sites/g/files/rcwecm4886/files/2020-07/hundahughes2007.pdf'];
const HUNDA6: [string, string] = ['Hunda and others, 2006', 'https://trilobyte.ucr.edu/sites/g/files/rcwecm4886/files/2020-07/hundaetal2006.pdf'];
const FLEXI: [string, string] = ['Wikipedia', 'https://en.wikipedia.org/wiki/Flexicalymene'];
const LIMBS: [string, string] = ['Losso and others, 2023', 'https://doi.org/10.1098/rspb.2023.2212'];
const BLAKE: [string, string] = ['Blake and Guensburg, 1994', 'https://doi.org/10.1111/j.1502-3931.1994.tb01415.x'];
const STARS: [string, string] = ['Stratigraphy of the Cincinnati Region', 'https://stratigrafia.org/cincy/fauna/asteroidea/Promopalaeaster.html'];
const STARSIZE: [string, string] = ['US Geological Survey, Professional Paper 1066', 'https://pubs.usgs.gov/publication/pp1066AG'];
const BOWSHER: [string, string] = ['Bowsher, 1955', 'https://kuscholarworks.ku.edu/handle/1808/3792'];
const MOATS: [string, string] = ['Dattilo, Meyer and Dewing, 2007', 'https://studio.m-anage.com/gsa/2007SC/webprogram/Paper120032.html'];
const GAPE: [string, string] = ['Dattilo and others, 2024', 'https://doi.org/10.1111/pala.12697'];
const ATLAS: [string, string] = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/'];
const AMBO: [string, string] = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/atlas/mollusca/bivalvia/pterioida/ambonychiidae/ambonychia/'];
const CARNEY: [string, string] = ['Digital Atlas of Ordovician Life', 'https://ordovicianatlas.org/atlas/echinodermata/edrioasteroidea/isorophida/hemicystitidae/carneyella/carneyella-pliea'];
const EDRIO: [string, string] = ['Florida Museum', 'https://www.floridamuseum.ufl.edu/fossilproject/blog/fossil-edrioasteroids/'];
const GRAPT: [string, string] = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/atlas/hemichordata/graptolithina/graptoloidea/diplograptidae/arnheimograptus/'];
const ARNHEIM: [string, string] = ['Mitchell, 1975', 'https://core.ac.uk/download/159555958.pdf'];
const RICHMOND: [string, string] = ['Ohio State University thesis, 1993', 'https://kb.osu.edu/items/6108dba6-551c-5885-b9fe-5523fb76094d'];
const SCOTLAND: [string, string] = ['Aldridge and others, 1993', 'https://doi.org/10.1098/rstb.1993.0082'];
const SOOM: [string, string] = ['Gabbott and others, 1995', 'https://doi.org/10.1038/374800a0'];
const CORE: [string, string] = ['Sweet and others, 1974', 'https://core.ac.uk/download/76310531.pdf'];

const SHARP: [string, string] = ['University of Bristol, 2012', 'https://www.bristol.ac.uk/news/2012/8330.html'];
/** The creature database for the sea over Ohio, about 446 million years ago. */
export const OHIO: Creature[] = [
  {
    id: 'isotelus', name: 'Isotelus', full: 'Isotelus maximus', kind: 'Trilobite', size: 'About 37 cm long when complete, and at least 53 cm judging by one broken piece', lengthCm: 37, ready: true,
    intro: 'A trilobite five times as long as the largest ones of the Cambrian level. Its smooth, broad shell is shaped like a plough, with a head and tail that look much alike.',
    toObserve: 'As Isotelus, follow a burrow to its end and eat the worm. As Treptoceras, stay near a grown one. As Megalograptus, catch a young one.', toUnderstand: 'As Isotelus, survive a moult until your new shell has hardened. As Treptoceras, drop on a young one that has rolled up. As Megalograptus, find and eat one that has just moulted.',
    lived: [
      { text: 'It probably ploughed along just under the surface of the mud, with only its eyes and part of its back showing.', evidence: 'inferred', source: WIKI },
      { text: 'It ate worms and other soft animals. In one digging trace from Ohio, the right size and shape for Isotelus, a worm’s burrow stops just under the head.', evidence: 'inferred', source: WIKI },
      { text: 'Under its head was a hard, forked plate. It may have worked like the claw of a hammer, to pull worms out of the mud.', evidence: 'inferred', source: WIKI },
      { text: 'It could roll up with the head tucked against the tail, which shut its legs and soft underside inside the hard shell. Young ones have been found that way in Warren County, Ohio.', evidence: 'fossil', source: SURVEY },
      { text: 'That rolling up made a hanging nautiloid let go and kept a sea scorpion out, that it dug in during storms, and that young ones already hunted worms like the adults are our guesses.', evidence: 'guess' },
      { text: 'In the game it follows grown ones when young, digs straight down on worms at 15 cm and runs down small trilobites at 25 cm. What it did at each size is not known.', evidence: 'guess' },
      { text: 'It may have crept into the empty shells of nautiloids to shed its own shell in safety.', evidence: 'inferred', source: WIKI },
      { text: 'In the game grown ones plough where the mud is rich and move on when it is worked over. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'A famous whole one from Ohio was found while digging at Huffman Dam near Dayton. It is 37 cm long and 25.5 cm wide, and the animal here has the same outline.', evidence: 'fossil', source: WIKI },
      { text: 'One fossil from Ohio kept its legs: at least 26 pairs, most of them small ones under the tail.', evidence: 'fossil', source: WIKI },
      { text: 'Two dark strips along the back, dark spines at the corners of the head and a dark patch under each eye may be traces of its real pattern. The colours themselves are not known.', evidence: 'inferred', source: WIKI },
      { text: 'How fast it walked, and how deep its furrows were, are chosen for the game.', evidence: 'guess' },
      { text: 'It is the state fossil of Ohio. A relative from Canada, Isotelus rex, is the largest complete trilobite known, at up to 72 cm.', evidence: 'fossil', source: WIKI },
    ],
  },
  {
    id: 'megalograptus', name: 'Megalograptus', full: 'Megalograptus williamsae', kind: 'Sea scorpion', size: 'About 50 cm long', lengthCm: 50, ready: true,
    intro: 'A sea scorpion, distantly related to spiders and scorpions. Its longest pair of limbs is covered in spines and reaches out in front like a rake.',
    toObserve: 'Watch it for a while, or let it chase you. As Megalograptus, catch your first meal.', toUnderstand: 'Escape from it twice. In a calm sea, stay near it for longer. As Megalograptus, survive a moult until your new skin has hardened.',
    lived: [
      { text: 'It probably grabbed its food with the big spiny limbs and tore it up with the smaller pair in front of them. A computer model of the limbs of a close relative fits this.', evidence: 'inferred', source: SPINES },
      { text: 'Droppings found with a close relative, Megalograptus ohioensis, hold pieces of Isotelus and of its own kind.', evidence: 'fossil', source: MEGASURVEY },
      { text: 'It was probably not built to crush hard shell, so freshly moulted trilobites would have suited it best.', evidence: 'inferred', source: MEGA },
      { text: 'Behind the walking legs it had a pair of paddles. The blades beside its tail spine may have helped it steer.', evidence: 'inferred', source: MEGA },
      { text: 'It may also have raked the sea floor for food.', evidence: 'inferred', source: MEGASURVEY },
      { text: 'How fast it was, how long it could swim or go hungry, how often it moulted, and that others hunted it just after a moult are chosen for the game. No young ones have been found.', evidence: 'guess' },
      { text: 'At 39 cm it can also seize a Treptoceras by its arms here. No fossil shows that it did.', evidence: 'guess' },
      { text: 'Here it also catches conodonts. Droppings from a sea of about the same age in South Africa hold broken conodont teeth. Sea scorpions are one of several animals that could have left them.', evidence: 'guess', source: ['Palaeontology, 2006', 'https://palass.org/publications/palaeontology-journal/archive/49/4/article_pp857-871'] },
      { text: 'That it took starfish, and the clams they had pulled open, is our guess.', evidence: 'guess' },
      { text: 'In the game it also hunts Flexicalymene, young Isotelus and smaller ones of its own kind. Droppings of a close relative hold the last two. Flexicalymene is our guess.', evidence: 'guess' },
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
    toObserve: 'Watch it for a while, or let it drop on you. As Treptoceras, drop on a meal.', toUnderstand: 'As Isotelus, roll up until it lets go, or dodge it twice. As Treptoceras, add a new chamber to your shell.',
    lived: [
      { text: 'Models of a similar long shell hang with the head down in water. They move well up and down, but only slowly sideways.', evidence: 'inferred', source: PETERMAN },
      { text: 'Treptoceras had mineral weights in its rear chambers, which those models lacked. They may have tipped it more level.', evidence: 'inferred', source: ATLAS },
      { text: 'Animals like it could have sunk onto food on the sea floor from above, and shot upwards to get away.', evidence: 'inferred', source: PETERMAN },
      { text: 'It never moulted. Its shell grew at the wide end, and each time the body moved forward it closed off another chamber behind it.', evidence: 'inferred', source: ATLAS },
      { text: 'In living Nautilus a new chamber starts out full of liquid and is drained through a tube of living tissue that runs through all the chambers. Treptoceras had such a tube too. In the game this takes seconds instead of weeks.', evidence: 'inferred', source: WARD },
      { text: 'It lived here, close to the sea floor, and its empty shells did not just drift in from elsewhere.', evidence: 'inferred', source: FREY },
      { text: 'That Treptoceras ate small trilobites and worms is our guess, and so is what hunted it. No fossil shows either.', evidence: 'guess' },
      { text: 'That it followed a ploughing Isotelus for worms, and robbed sea scorpions of their catch once it was big, is made up for the game.', evidence: 'guess' },
      { text: 'How fast it drifted, how often it could jet, and that a cracked chamber leaked for a while are chosen for the game.', evidence: 'guess' },
      { text: 'In the game the others drop on Flexicalymene as well as on you. No fossil shows it.', evidence: 'guess' },
    ],
    known: [
      { text: 'One layer of shale in southwest Ohio holds so many of its shells, most of them complete, that it is named after it.', evidence: 'fossil', source: DUSERI },
      { text: 'Some shells still show dark lines running lengthwise. They are thought to be left over from its colour pattern, so the stripes here are real, but their colour is not known.', evidence: 'fossil', source: DUSERI },
      { text: 'Straight-shelled relatives of about the same age began with a first chamber only 1 to 3 mm wide, so the young were tiny. The game starts later, at 5 cm.', evidence: 'inferred', source: BOHEMIA },
      { text: 'Its soft body has never been found. The ten plain arms, the eyes and the skin are guesses based on its living relatives.', evidence: 'guess' },
    ],
  },
  {
    id: 'endocerid', name: 'Endocerid', full: 'Endoceras or Cameroceras', kind: 'Giant nautiloid, a relative of squid and octopus', size: 'About 2 m in the game. How large it grew here is not known', lengthCm: 200, ready: true,
    intro: 'The largest shells of this time belong to the endocerids. They were built like Treptoceras, but could be several times as long.',
    toObserve: 'Play as Treptoceras. Watch it for a while, or let it come down after you.', toUnderstand: 'Get away from it twice, by hiding beside something or jetting out from under its arms. In a calm sea, stay near it for longer.',
    lived: [
      { text: 'Like other long, straight shells it probably hung head down in the water.', evidence: 'inferred', source: PETERMAN },
      { text: 'That it hung in open water, came down on smaller nautiloids and closed its arms over them is our guess. What it ate is not known.', evidence: 'guess' },
      { text: 'Here it also takes the smaller Treptoceras around you. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Large straight shells of this group are found in the same Ohio rocks as Treptoceras.', evidence: 'fossil', source: SURVEYP },
      { text: 'Experts disagree on whether the big Ohio shells should be called Endoceras or Cameroceras. That is why the game uses the name of the whole group.', evidence: 'fossil', source: SURVEYP },
      { text: 'The longest piece known from anywhere is 3 m long. Lengths of 9 m have often been printed, but no fossil that long exists.', evidence: 'fossil', source: GIANTS },
      { text: 'Its soft body and its colours are not known. The arms here follow Treptoceras.', evidence: 'guess' },
    ],
  },
  {
    id: 'oenonites', name: 'Oenonites', full: 'Oenonites', kind: 'Jawed bristle worm', size: 'Its length is not known. The largest in the game is about 9 cm', lengthCm: 9, ready: true,
    intro: 'A worm with a set of hard, dark jaws. In the game it is food for both Isotelus and Treptoceras.',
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
  {
    id: 'flexicalymene', name: 'Flexicalymene', full: 'Flexicalymene retrorsa', kind: 'Trilobite', size: 'About 3 cm long', lengthCm: 3, ready: true,
    intro: 'A small trilobite with a rough shell in three high ridges. When something comes too close, it rolls into a ball.',
    toObserve: 'Watch one, or make it roll up.', toUnderstand: 'Make one roll up, then wait close by until it opens again.',
    lived: [
      { text: 'It rolled up tightly, often. In one Ohio layer, 25 of 52 complete ones were found as balls.', evidence: 'fossil', source: HUNDA6 },
      { text: 'Many of the rolled-up ones were probably alive just before a storm buried them in mud.', evidence: 'inferred', source: HUNDA7 },
      { text: 'Plates under its belly slid over one another as it curled, and its legs had room to fold away inside.', evidence: 'inferred', source: LIMBS },
      { text: 'That it rolled up when a larger animal came near, and could be knocked along like a ball, are our guesses.', evidence: 'guess' },
      { text: 'In the game it seeks out rich mud, feeds and rests, and now and then a hunter catches it before it has rolled up. That is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Its body has 13 segments between the head and the tail, and its shell is covered in fine grains.', evidence: 'fossil', source: HUNDA7 },
      { text: 'Those buried in soft mud lay scattered instead of packed in a crowd, so here they live on their own.', evidence: 'inferred', source: HUNDA6 },
      { text: 'It is among the best known fossils of the Cincinnati region.', evidence: 'fossil', source: FLEXI },
      { text: 'Its colours are not known.', evidence: 'guess' },
    ],
  },
  {
    id: 'promopalaeaster', name: 'Promopalaeaster', full: 'Promopalaeaster', kind: 'Starfish', size: 'Arms up to about 4 cm long, measured on one species', lengthCm: 8, ready: true,
    intro: 'A starfish that already fed much as starfish do today, about 446 million years ago.',
    toObserve: 'Stay close to one and watch it.', toUnderstand: 'Stay near one until it has opened its clam.',
    lived: [
      { text: 'One was found wrapped around a clam, in the position in which many living starfish feed.', evidence: 'fossil', source: BLAKE },
      { text: 'So it probably pulled the two halves of the shell apart with the small feet under its arms.', evidence: 'inferred', source: BLAKE },
      { text: 'How fast it crept and fed is not known. Living starfish take hours over a clam, so the game hurries it along.', evidence: 'guess' },
    ],
    known: [
      { text: 'Several species have been named from the same Ohio rocks. Experts still argue about which of them belong together, so the game gives only the first half of its name.', evidence: 'fossil', source: STARS },
      { text: 'The longest arms measured on one species were a little over 4 cm.', evidence: 'fossil', source: STARSIZE },
      { text: 'The clam was probably <i>Cuneamya</i>, which lived partly buried in the mud. How large it grew here is our guess.', evidence: 'guess' },
    ],
  },
  {
    id: 'cyclonema', name: 'Cyclonema', full: 'Cyclonema bilix', kind: 'Sea snail', size: 'About 2 cm high', lengthCm: 2, ready: true,
    intro: 'A snail that lived on top of sea lilies and most likely ate their droppings.',
    toObserve: 'Watch one, or find three of them up on sea lilies.', toUnderstand: 'Find five of them up on sea lilies.',
    lived: [
      { text: 'Fossils show it sitting on the cup of the sea lily Glyptocrinus, right over the opening where the waste came out.', evidence: 'fossil', source: BOWSHER },
      { text: 'It was probably feeding on that waste. Whether it also harmed the sea lily is still argued about.', evidence: 'inferred', source: BOWSHER },
      { text: 'That some crept over the mud from one sea lily to the next is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Its shell is about as high as it is wide, with fine ridges that follow the coil.', evidence: 'fossil', source: ATLAS },
      { text: 'It could hold on facing any way round, so it seems to have moved about on its sea lily.', evidence: 'inferred', source: BOWSHER },
      { text: 'Its soft body and its colours are not known. They follow living snails.', evidence: 'guess' },
    ],
  },
  {
    id: 'rafinesquina', name: 'Rafinesquina', full: 'Rafinesquina alternata', kind: 'Lamp shell (brachiopod)', size: 'About 4 cm wide', lengthCm: 4, ready: true,
    intro: 'Its empty shells cover this sea floor. The living ones lay among them with their two halves open, filtering food from the water.',
    toObserve: 'Watch living ones, or make three of them snap shut.', toUnderstand: 'See one dig itself out after a storm, or make eight of them snap shut.',
    lived: [
      { text: 'Some fossils lie inside a shallow ring, about 5 mm wide, dug into the mud around the shell.', evidence: 'fossil', source: MOATS },
      { text: 'The likely reason is that a buried one clapped its halves together and squirted water until it was free.', evidence: 'inferred', source: MOATS },
      { text: 'Its hinge let it open 40 to 45 degrees, much wider than was long thought.', evidence: 'inferred', source: GAPE },
      { text: 'That it also snapped shut and hopped when an animal came close is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'It looks like a clam but is not one. Lamp shells are a separate branch of animals, and a few kinds are still alive.', evidence: 'fossil', source: ATLAS },
      { text: 'Fine ribs of different strengths spread from its straight hinge.', evidence: 'fossil', source: ATLAS },
      { text: 'It was long thought to lie with its bulging half down. The rings in the mud, and what grew on its shell, point to bulging half up, as here.', evidence: 'inferred', source: GAPE },
    ],
  },
  {
    id: 'ambonychia', name: 'Ambonychia', full: 'Ambonychia alata', kind: 'Clam', size: 'About 6 cm across', lengthCm: 5.8, ready: true,
    intro: 'A clam that did not dig itself in. It held on by a tuft of threads, much as mussels do today.',
    toObserve: 'Come so close to one that it shuts.', toUnderstand: 'Find one with a Carneyella on its side.',
    lived: [
      { text: 'Its two halves leave a gap at the front, below the beak. Threads came out there and tied it down.', evidence: 'inferred', source: AMBO },
      { text: 'It stayed in one place above the mud and filtered its food from the water.', evidence: 'inferred', source: AMBO },
      { text: 'Other animals grew on it, among them small relatives of starfish such as Carneyella.', evidence: 'fossil', source: EDRIO },
      { text: 'That it held on to moss animals here, and how quickly it shut, are our guesses.', evidence: 'guess' },
    ],
    known: [
      { text: 'Each half has 24 to 28 strong ribs that spread from the beak.', evidence: 'fossil', source: ATLAS },
      { text: 'One measured shell is 58 mm high, 56 mm broad and 20 mm thick.', evidence: 'fossil', source: ATLAS },
      { text: 'Older books call it <i>Byssonychia</i>, after the threads.', evidence: 'fossil', source: ATLAS },
      { text: 'Its colours and its soft body are not known.', evidence: 'guess' },
    ],
  },
  {
    id: 'carneyella', name: 'Carneyella', full: 'Carneyella pilea', kind: 'Edrioasteroid, a relative of starfish', size: 'About 1.5 cm across', lengthCm: 1.5, ready: true,
    intro: 'A disc no bigger than a button that spent its life fixed to a shell. Edrioasteroids died out long ago.',
    toObserve: 'Find three of them.', toUnderstand: 'Find six of them. Look on empty nautiloid shells, on clams and on living Rafinesquina.',
    lived: [
      { text: 'Animals like this grew on hard things, most often on the shells of Rafinesquina and Ambonychia.', evidence: 'fossil', source: EDRIO },
      { text: 'Five grooves on top carried food to the mouth in the middle, probably with tiny hairs and slime.', evidence: 'inferred', source: EDRIO },
      { text: 'Small plates covered the grooves. That they opened to feed and shut in danger, as here, is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'Its grooves are shorter and straighter than those of its larger neighbour <i>Isorophus</i>.', evidence: 'fossil', source: CARNEY },
      { text: 'It is found in several layers around Cincinnati, including the one this level is based on.', evidence: 'fossil', source: CARNEY },
      { text: 'We found no scientific measurement. The size here follows one specimen from a fossil dealer.', evidence: 'guess' },
    ],
  },
  {
    id: 'graptolites', name: 'Graptolites', full: 'Graptolites', kind: 'Drifting colonies', size: 'Each colony about 1 cm long', lengthCm: 1, ready: true,
    intro: 'Each saw-edged thread is a colony of many tiny animals. Every tooth of the saw is the cup that one of them lived in.',
    toObserve: 'Stay close to a drifting cloud of them.', toUnderstand: 'Meet three clouds of them.',
    lived: [
      { text: 'Colonies like these drifted in open water and filtered their food from it.', evidence: 'inferred', source: GRAPT },
      { text: 'That they drifted in loose clouds, and so close to the bottom, is our guess.', evidence: 'guess' },
      { text: 'The feeding arms are not known from fossils. They follow small animals alive today that are thought to be their nearest relatives.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Graptolite'] },
    ],
    known: [
      { text: 'Tiny graptolites of this kind come from the Arnheim rocks of Ohio, just below the layer this level is based on.', evidence: 'fossil', source: ARNHEIM },
      { text: 'We found none reported from this very layer, so their being here is a guess.', evidence: 'guess' },
      { text: 'In rock they are usually flat, dark marks that look like pencil writing. Their name means "writing on stone".', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Graptolite'] },
    ],
  },
  {
    id: 'amorphognathus', name: 'Amorphognathus', full: 'Amorphognathus ordovicicus', kind: 'Conodont, most likely an early relative of fish', size: 'About 4 to 5 cm long here, which is our guess', lengthCm: 5, ready: true,
    intro: 'A slim swimmer with big eyes and no jaws. Only its teeth are known, and they are so useful for telling the age of rocks that a stretch of time is named after them.',
    toObserve: 'Watch a few of them close by for a while.', toUnderstand: 'Watch them again as another of the three animals you can play.',
    lived: [
      { text: 'It swam by bending its body from side to side, as an eel does. That follows from the blocks of muscle in its relatives.', evidence: 'inferred', source: SCOTLAND },
      { text: 'A giant relative, <i>Promissum</i>, had muscles made for steady cruising rather than for sudden bursts.', evidence: 'inferred', source: SOOM },
      { text: 'That it swam in loose groups, picked small food off the mud and fled from bigger animals is our guess.', evidence: 'guess' },
    ],
    known: [
      { text: 'A few of its teeth were found in Indiana, close to the bottom of the rock layer this level is based on. It was rare there.', evidence: 'fossil', source: RICHMOND },
      { text: 'Conodonts had the sharpest teeth ever measured. The tips were only 2 thousandths of a millimetre across, about a twentieth of the width of a hair. They were measured on other kinds.', evidence: 'fossil', source: SHARP },
      { text: 'Other conodonts, such as <i>Phragmodus</i>, were far more common around Cincinnati, in slightly older rocks. We found no list for this very layer.', evidence: 'fossil', source: CORE },
      { text: 'Its body has never been found. The shape, the large eyes and the tail fin follow relatives from Scotland, 2 to 5.5 cm long, that lived over 100 million years later.', evidence: 'inferred', source: SCOTLAND },
      { text: 'It belongs to the same family as <i>Promissum</i> from South Africa, which you can find under "Meanwhile, far away".', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Balognathidae'] },
      { text: 'Its length and its colours are our guess.', evidence: 'guess' },
    ],
  },
  BATOSTOMA, CYPHOTRYPA, GREWINGKIA, GLYPTOCRINUS, CYCLOCRINITES, TETRADIUM, STROMATOCERIUM,
];
