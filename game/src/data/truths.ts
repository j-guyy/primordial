import type { Truth } from './qujing-burial.ts';

/**
 * "What was real?" for the animals of Canada, Sweden, China, Morocco and Ohio: what fossils show, what was worked out, and what we made up.
 * `fades` says what the player sees happen to the model. The parts that fade are marked in the models themselves. No graphics here.
 */
export interface Known { fades: string; lines: Truth[] }
type Source = [string, string];
const wiki = (page: string): Source => ['Wikipedia', `https://en.wikipedia.org/wiki/${page}`], ROM = (page: string): Source => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/fossils/${page}/`];
const BITES: Source = ['Bicknell and Smith, 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10613439'], HEAD: Source = ['Hou and Hopkins, 2024', 'https://doi.org/10.1111/pala.12723'], CLASP: Source = ['Losso and Ortega-Hernández, 2022', 'https://doi.org/10.1130/G49872.1'], SOFTFOOD: Source = ['Bicknell and others, 2021', 'https://doi.org/10.1098/rspb.2020.2075'];
const PIKAIA: Source = ['Conway Morris and Caron, 2012', 'https://doi.org/10.1111/j.1469-185X.2012.00220.x'], TURNED: Source = ['Mussini and others, 2024', 'https://doi.org/10.1016/j.cub.2024.05.026'];
const LIMBS: Source = ['Bicknell and others, 2023', 'https://doi.org/10.1098/rspb.2023.0638'], SIGHT: Source = ['Paterson and others, 2020', 'https://doi.org/10.1126/sciadv.abc6721'];
const FISH_BED: Source = ['Han and others, 2006', 'https://doi.org/10.1007/s11434-005-2151-0'], DOUBT: Source = ['A 2026 study in PeerJ', 'https://doi.org/10.7717/peerj.20483'], GUT: Source = ['Zhu and others, 2004', 'https://doi.org/10.1098/rsbl.2004.0194'], BRAIN: Source = ['Liu and others, 2018', 'https://doi.org/10.1098/rspb.2018.0051'];
const CLAWS: Source = ['Wu and others, 2023', 'https://doi.org/10.1093/nsr/nwad284'], MOUTH: Source = ['Cong and others, 2017', 'https://doi.org/10.1186/s12862-017-1049-1'];
const EYES: Source = ['Schoenemann and others, 2012', 'https://doi.org/10.1098/rspb.2011.1888'], REHB: Source = ['Walossek, 1993', 'https://foreninger.uio.no/ngf/FOS/pdfs/F&S_32.pdf'], AGN: Source = ['Eriksson and Horn, 2017', 'https://doi.org/10.1016/j.earscirev.2017.08.004'];
const AEGIR: Source = ['Van Roy and others, 2015', 'https://doi.org/10.1038/nature14256'], NETS: Source = ['Potin and others, 2023', 'https://doi.org/10.3389/fevo.2023.1214109'], LINES: Source = ['Vannier and others, 2019', 'https://doi.org/10.1038/s41598-019-51012-3'], SCORPION: Source = ['Van Roy and others, 2025', 'https://doi.org/10.1098/rspb.2025.2061'];
const RAYMOND: Source = ['Raymond, 1920', 'https://gutenberg.org/files/41695/41695-h/41695-h.htm'], ROLLED: Source = ['Ohio Geological Survey, 2023', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF6_Shrake_2023.pdf'], DROPPINGS: Source = ['Ohio Geological Survey, 2021', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'], RAKE: Source = ['Schmidt and others, 2022', 'https://doi.org/10.1016/j.isci.2021.103662'];
const ATLAS: Source = ['Digital Atlas of Ordovician Life', 'https://www.ordovicianatlas.org/atlas/mollusca/cephalopoda/orthocerida/proteoceratidae/treptoceras/treptoceras-duseri/'], FLOAT: Source = ['Peterman and Ritterbush, 2021', 'https://doi.org/10.7717/peerj.11797'], FREY: Source = ['Frey, 1989', 'https://doi.org/10.1017/S0022336000041238'];
const fossil = (text: string, source: Source, about?: string): Truth => ({ text, evidence: 'fossil', source, about }), likely = (text: string, source: Source, about?: string): Truth => ({ text, evidence: 'inferred', source, about }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', about });
/** Where every part of the model is known. */ const ALL = 'Fossils show every part you see here, so nothing falls away. Only the colours fade, because those are ours.';
const PART = 'What fossils show stays solid. What we borrowed or made up fades, and leaves a cloud of dots.';

export const TRUTHS: Record<string, Known> = {
  olenoides: { fades: ALL, lines: [
    fossil('Your shell, your legs with their gills, and the feelers at both ends. This rock kept them all.', ROM('olenoides-serratus'), 'olenoides'),
    likely('How many legs you had under your head is argued about. We drew four pairs, after a 2024 study. Others count three.', HEAD),
    fossil('Some shells have gaps shaped like bites that had begun to heal, so animals like you were attacked and got away.', BITES),
    guess('That <i>Sidneyia</i> did the biting. It is a good suspect, but no fossil proves it.', 'sidneyia'),
    likely('That you ate soft food. The spines on your legs were too thin to crush shell. Which animals you ate, and at what size, is made up.', SOFTFOOD),
    likely('One fossil has two pairs of short limbs that probably held on to a female, so it was probably a male. We did not draw them.', CLASP),
    guess('That you buried eggs and guarded the nests, how fast you were, and your colours.'),
  ] },
  pikaia: { fades: ALL, lines: [
    fossil('Your flat body with about 100 blocks of muscle, your two feelers, and the small growths behind your head. This comes from a study of 114 fossils.', PIKAIA, 'pikaia'),
    fossil('That you had no eyes. Nobody has found any trace of them.', PIKAIA),
    likely('Which way up you swam. For years you were drawn upside down. We follow the study that turned you over.', TURNED),
    likely('That you ate bits of food from the mud. There is mud in the gut of some fossils.', ROM('pikaia-gracilens')),
    likely('That you are an early relative of every animal with a backbone, on a side branch of the family.', TURNED),
    guess('That your kind swam in schools, hid among sponges, and was hunted by <i>Waptia</i> and <i>Anomalocaris</i>.', 'anomalocaris'),
    guess('Your colours, and how fast you grew.'),
  ] },
  anomalocaris: { fades: ALL, lines: [
    fossil('Your side flaps, tail fan, stalked eyes, round mouth and two spiny limbs. About ten whole bodies come from one quarry. Loose limbs are far more common.', ROM('anomalocaris-canadensis'), 'anomalocaris'),
    likely('How sharp your eyes were. The 24,000 or more lenses were estimated in a close relative from Australia.', SIGHT),
    likely('That you chased soft swimmers in open water. In a computer model your limbs were fast, but too weak for hard shell.', LIMBS),
    likely('That trilobites were too hard for you. Many people used to think they were your main food, and it is still argued about.', LIMBS, 'olenoides'),
    guess('That freshly moulted trilobites were soft enough to eat, and that grown ones hunted the young and those that had just moulted.'),
    guess('That you fought a rival for a feeding ground.'),
    guess('Your speed, how long you could go without food, and your colours.'),
  ] },
  haikouichthys: { fades: PART, lines: [
    fossil('Your skull, gills, bent blocks of muscle, and the fin along your back. More than 500 fossils of your kind are known.', wiki('Haikouichthys'), 'haikouichthys'),
    likely('Your second pair of eyes, the small ones on top. They are two dark spots that used to be taken for nostrils. What they were good for is our guess.', ['Lei and others, 2026', 'https://doi.org/10.1038/s41586-025-09966-0']),
    fossil('That great numbers of you died together. One layer of rock only 5 mm thick is packed with your kind.', FISH_BED),
    guess('That you lived in shoals and were safer there. Dying together does not prove it.'),
    guess('That you fought your way up a current to meet thousands of others.'),
    likely('That you filtered small bits of food out of the water.', wiki('Haikouichthys')),
    guess('That <i>Amplectobelua</i> hunted you, that you stole its scraps, and your colours.', 'amplectobelua'),
  ] },
  fuxianhuia: { fades: ALL, lines: [
    fossil('Your plates, the crowd of legs under them, and the limbs under your head.', wiki('Fuxianhuia'), 'fuxianhuia'),
    likely('Your brain. Dark stains in some heads may be what is left of it, or only traces of microbes.', BRAIN),
    likely('That you may have eaten small animals too. A younger relative from another place in China has bits of tiny trilobites in its gut.', GUT),
    guess('That you shovelled mud into your mouth. Many once thought so, but newer studies doubt it, and nobody knows what those limbs did. We kept it because it is good to play.'),
    guess('That grown ones cared for their young. The idea rests on one slab with a grown animal and four small ones.'),
    likely('A 2026 study thinks that small ones taken for your young belong to another animal. So we kept your young in the game, but only as a guess.', DOUBT),
    guess('That you dug for worms at one size and ran down small animals at the next.'),
    guess('Your colours, and that a cloud of stirred-up mud gave you away to hunters.'),
  ] },
  amplectobelua: { fades: PART, lines: [
    fossil('Your two claws. Hundreds have been found, each with one long spine that closes against the tip.', CLAWS, 'amplectobelua'),
    fossil('Your eleven pairs of flaps and your stalked eyes. Only a few nearly whole bodies are known.', MOUTH),
    likely('How big you were. The largest claw suggests an animal of up to about 90 cm. No whole one that big has been found.', CLAWS),
    fossil('Around your mouth lay smooth and bumpy plates, and behind them toothed ones that could shred food.', MOUTH),
    guess('How those plates fitted together is not known, so the round mouth under your head is our drawing.'),
    guess('What you ate. That you drove a shoal of <i>Isoxys</i> together is made up. Some hunters do it today.', 'isoxys'),
    guess('That big ones hunted small ones, that <i>Omnidens</i> seized you near the bottom, and your colours.', 'omnidens'),
  ] },
  aegirocassis: { fades: PART, lines: [
    fossil('Your size, more than 2 m, and your eleven body segments with two flaps on each side, one above the other.', AEGIR, 'aegirocassis'),
    fossil('The nets on your front limbs. The gaps in them were about half a millimetre wide.', NETS),
    likely('That you lived on tiny drifting life. A net that fine is good for little else.', NETS),
    likely('Your eyes. Nobody has found them, so we put them where your relatives had theirs. Your mouth is missing too.', AEGIR),
    guess('Your childhood. No young one has ever been found.'),
    guess('The rivers of fast water, the swarms you chased, and your last long journey. We borrowed that from whales and whale sharks.'),
    guess('Your colours. The red and yellow of the fossils is only rust.'),
  ] },
  ampyx: { fades: PART, lines: [
    fossil('Your shell without eyes, and your three long spines.', LINES, 'ampyx'),
    fossil('The lines. Twelve of them were measured, with 3 to 22 animals one behind the other, nearly all facing the same way.', LINES),
    likely('Your legs. No fossil of your kind from this rock has kept any. We gave you legs like those of other trilobites. You had feelers too, probably, but we drew none.', LINES),
    likely('How you kept in line: by touching each other with your spines, by smell, or both.', LINES),
    likely('Why you walked in lines. A storm may have set you going, or a journey to a place to breed.', LINES),
    guess('What you ate, and that you froze when a hunter came near.'),
    guess('The dim, clay-like world you felt your way through. It is our way of showing touch and smell. Your colours are ours too.'),
  ] },
  carcinosoma: { fades: PART, lines: [
    fossil('Spiny walking limbs, the toothed base of one limb, and pieces of four plates from your back. That is all there is.', SCORPION, 'carcinosoma'),
    likely('Your body, eyes, tail and paddles. We borrowed them from relatives that lived many millions of years after you.', SCORPION),
    likely('Your name. The question mark stands in front of it because the scientists are not sure you belong to <i>Carcinosoma</i>.', SCORPION),
    likely('That you were a hunter. The spines and the teeth on your limbs point to it.', SCORPION),
    likely('That you could swim, because your family could. No paddle has been found.', SCORPION),
    guess('That you struck from above, dug into the mud, and hunted ahead of a storm.'),
    guess('Your colours. The red and yellow of the fossils is only rust.'),
  ] },
  isotelus: { fades: PART, lines: [
    fossil('Your shell. A famous whole one from Ohio is 37 cm long, and yours has the same outline.', wiki('Isotelus'), 'isotelus'),
    fossil('Your legs, but only just. One fossil from Ohio shows at least 26 pairs, and they are poorly kept.', wiki('Isotelus')),
    likely('Your feelers, which other trilobites had. No good fossil shows them on yours.', wiki('Isotelus')),
    likely('Your gills. Two scientists thought they saw traces of them, and a third looked again and found none.', RAYMOND),
    fossil('That you could roll up. Young ones have been found that way in Ohio.', ROLLED),
    likely('That you hunted worms. In one digging trace of the right size and shape, a worm’s burrow stops just under the head.', wiki('Isotelus')),
    likely('The two dark strips along your back. Some shells have marks that may be left over from the real pattern. The colours are ours.', wiki('Isotelus')),
    guess('That rolling up made a nautiloid let go and kept a sea scorpion out, and what you did at each size.', 'treptoceras'),
  ] },
  treptoceras: { fades: PART, lines: [
    fossil('Your shell, straight and up to 46 cm long, with a row of closed chambers behind you. One layer of rock in Ohio is full of them.', ATLAS, 'treptoceras'),
    fossil('The dark lines along your shell. Some fossils still show them. What colour they were is not known.', ATLAS),
    guess('Your whole soft body. No arm, eye or scrap of skin has ever been found. Ten plain arms are our guess, after your living relatives.'),
    likely('That you hung head down, and moved more easily up and down than sideways. Models of a similar shell did. But yours had mineral weights in its rear chambers, which may have tipped you more level.', FLOAT),
    likely('That you really lived here, close to the sea floor. Your shells did not just drift in.', FREY),
    guess('What you ate, and what hunted you.', 'megalograptus'),
    guess('Your eggs, and that you guarded them.'),
  ] },
  megalograptus: { fades: PART, lines: [
    fossil('A tail blade, bits of the back and bits of the limbs. That is all that is known of your species.', wiki('Megalograptus'), 'megalograptus'),
    likely('The rest of your shape. It follows <i>Megalograptus ohioensis</i>, a relative known from much better fossils in slightly younger rock.', wiki('Megalograptus')),
    likely('That you caught food with the great spiny limbs. A computer model of a close relative fits this.', RAKE),
    likely('That a relative ate <i>Isotelus</i>, and even its own kind. Droppings found with it hold pieces of both, and they are probably its own.', DROPPINGS, 'isotelus'),
    guess('Your childhood. No young one of your species has been found.'),
    guess('That you fought a rival for a feeding ground, and hunted <i>Treptoceras</i> and starfish.', 'treptoceras'),
    likely('The colours of your back. Bits of it show black scales on light brown skin. The colours of your limbs are our guess.', wiki('Megalograptus')),
    guess('How fast you were, and how often you moulted.'),
  ] },
  henningsmoenicaris: { fades: PART, lines: [
    fossil('Your bowl of a shield, your limbs and the five spines on your tail. Whole ones are known, but none is more than about 1 mm long.', EYES, 'henningsmoenicaris'),
    likely('Your eyes on their stalks. They were found loose, and they fit this animal best.', EYES),
    likely('How big you grew. A broken piece of a body suggests at least 2.5 mm. What a grown one looked like is not known, so we drew a larger young one.', EYES),
    likely('That you could judge distance. Both eyes looked at the same spot from two sides.', EYES),
    guess('What you hunted, and that you had to hold still to see well.'),
    guess('The dance with another of your kind.'),
    guess('Your colours. An electron microscope shows none, and the fossils kept none.'),
  ] },
  rehbachiella: { fades: ALL, lines: [
    fossil('Your shape at every size, down to the bristles. About thirty stages of growth are known, and you lived through six of them.', REHB, 'rehbachiella'),
    likely('That there was more to come. Even in the oldest ones the last limbs are unfinished, so the true adult is probably not known.', REHB),
    likely('That you rowed with three pairs of limbs when you were young, and later sieved your food with rows of bristly legs.', REHB),
    likely('That you are an early relative of the fairy shrimps. This is not certain.', wiki('Rehbachiella')),
    guess('What was in the clouds of food, that surges swept them up to you, and who hunted you.'),
    guess('Your last moults in hiding, one after another. They go beyond the oldest fossil.'),
    guess('Your colours. An electron microscope shows none, and the fossils kept none.'),
  ] },
  agnostus: { fades: PART, lines: [
    fossil('Your two shields with the narrow rings between them. They fill whole layers of rock in Sweden.', AGN, 'agnostus'),
    likely('Your limbs, at this size. Only young ones up to about 2 mm long kept theirs, nine pairs of them. We gave a grown one the same.', AGN),
    fossil('That you could shut yourself up like a clam, with everything soft inside.', AGN),
    fossil('That you had no eyes on your back.', AGN),
    likely('That you could tell light from dark. Small organs on your underside probably sensed it.', AGN),
    likely('That you lived close to the soft top of the mud and ate crumbs of dead things.', AGN),
    guess('How long you could go without oxygen, and how you rode out the storms.'),
    guess('Your colours.'),
  ] },
};
