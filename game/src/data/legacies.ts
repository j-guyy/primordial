import type { Note } from './creatures.ts';

/** What a grown animal still has to do before the mud comes, in words. `{n}` in a line is a number the game fills in. */
export interface Tale {
  /** The button that starts it, and what it is about. */ button: string; about: string;
  /** What is said at each turn of events. */ news: Record<string, string>;
  /** The card at the end, and the line that goes with the fossil. */ title: string; done: string; proof: Note[]; fossil: string;
}
const guess = (text: string): Note => ({ text, evidence: 'guess' });
const NESTS = { met: 'It follows you now. Lead it to the quiet spot.', laid: 'Eggs are buried here.', coming: 'Something has smelled the eggs, and is coming to dig them up. Go straight at it.', chased: 'It is running from you. The eggs are safe for now.', robbed: 'A nest was dug up and eaten. Bury another one.' };
const SCHOOL = { joined: 'They are following you. Do not go too fast for them.', ground: 'There is plenty of food here. Your group spreads out to feed.', watched: 'A hunter is taking aim at one of your group. Swim straight at it.', saved: 'You spoiled its aim, and it is leaving.', taken: 'It caught one of your group. Stay closer to them.' };
const DUEL = { met: 'This place is taken, by one as big as you. It will not leave without a fight.', rear: 'It is about to charge. Move sideways!', dodged: 'It missed you and is out of breath. Go at it now!', struck: 'You struck it, and it backs off. It will be quicker next time.', beaten: 'It knocked you aside. Wait until it rears up, then move sideways.', won: 'It has had enough. The feeding ground is yours.' };
const STORM = { torn: 'The wave tore at your legs. Shut yourself before the next one gets here.', hollow: 'You reached a quiet hollow. Catch your breath.' };
const UPSTREAM = { torn: 'The current has caught you!' };
const TRACKS = { caught: 'You cut its burrow off, and the worm is yours.', wave: 'The water is getting rough. A surge is coming, full of sand.', torn: 'The surge has torn you loose!', missed: 'The surge washed your mark away. Dig in again, there is another one coming.', laid: 'Your shape is pressed into the mud, with sand on top. It will stay there.' };
const DANCE = { met: 'It has seen you, and starts to go round. Stay beside it.', joined: 'You move as one now. It leads you on.', stops: 'It stops!', ready: 'Get ready.' };
const SHOALS = { ground: 'They shy away from you. Swim round them, along the ring.', tight: 'They are packed tight!', burst: 'You went in too early, and they scattered. Swim round them until they are packed tight.', struck: 'Both claws are full. The rest of the shoal is getting away.' };
const MOULTING = { full: 'You are full, and your skin is getting tight. Find shelter.', missed: 'Not yet. Wait for the rings to meet.', free: 'You are out, a little bigger than before.', looks: 'It is looking up. Hold still!', seen: 'It saw you move!', beaten: 'It knocked you back towards your old skin. Go only while it is busy.', away: 'It has lost you, and your new skin is hardening.' };
const eggs = guess('That a pair buried eggs in several places and guarded them is our guess. The eggs in the game are drawn much too large, or you could not see them.');
const fight = guess('No fossil shows two of them fighting over a place to feed. This fight is our guess.');

export const LEGACIES: Record<string, Tale> = {
  lepidaster: {
    button: 'Climb to the top of the reef', about: 'Evening comes, and the swell is growing. All over the reef, others of your kind are climbing. At the top the water runs fastest, and it carries eggs far away.',
    news: {},
    title: 'What the swell took', done: '<p>Your eggs are mixed with those of the others now, and the swell carries them out over the sand. Each could become a speck that drifts for weeks, before it settles somewhere and grows arms.</p>',
    proof: [{ text: 'Many starfish alive today let their eggs and milt go into the open water. Sunflower stars rise onto the tips of their arms to do it.', evidence: 'inferred', source: ['Animal Diversity Web', 'https://animaldiversity.org/accounts/Pycnopodia_helianthoides/'] }, guess('That <i>Lepidaster</i> climbed to the top of a reef, met others there and rose on its arms. No fossil shows how it bred.'), guess('How strong the swells were, and that they came in sets with one great one.')], fossil: 'Before the end, you climbed to the top of the reef one evening, and gave your eggs to the swell.',
  },
  phragmoceras: {
    button: 'Find another of your kind', about: 'Somewhere along the reef another <i>Phragmoceras</i> has closed its shell down to narrow gaps, as you have. Grown ones like you can meet in only one way: mouth to mouth.',
    news: {},
    title: 'Mouth to mouth', done: '<p>The swell rocks you both, and neither of you lets go. In a while you will part. Somewhere under a coral there may soon be eggs, and out of each comes a shell with its mouth wide open.</p>',
    proof: [{ text: 'Nautilus mates face to face and stays joined for hours. Sometimes other males push in.', evidence: 'inferred', source: ['Live Science', 'https://www.livescience.com/56313-animal-sex-nautilus.html'] }, { text: 'The narrow mouth appears only late in life, so it may be a sign of being grown up.', evidence: 'inferred', source: ['Manda, 2008', 'http://www.geology.cz/bulletin/contents/art2008.01.039'] }, guess('No fossil shows how <i>Phragmoceras</i> met or mated. The partner at the coral, the rival and the great swells are ours.')], fossil: 'Before the end, you met another of your kind, mouth to mouth in the swell.',
  },
  calymene: {
    button: 'Get to high ground', about: 'The light is turning strange today. Something like snow is coming down through the water, and it does not melt.',
    news: {},
    title: 'The last reef', done: '<p>Below you there is nothing but grey mud, and ash is still falling. You have done what your kind always does when something is wrong. You roll up, and wait.</p>',
    proof: [{ text: 'Ash from volcanoes lies in this rock in at least ten thin layers, from 4 to 20 cm thick.', evidence: 'fossil', source: ['Ray and others, 2010', 'https://doi.org/10.1017/S0016756809990197'] }, { text: 'Reefs here stopped growing more than once. The rock suggests that the sea grew deeper then.', evidence: 'inferred', source: ['Ray and others, 2010', 'https://doi.org/10.1017/S0016756809990197'] }, guess('That a fall of ash turned the low ground to mud and ended this reef is our story. So is a trilobite that rolled across it.')], fossil: 'Before the end, you rolled from reef to reef while ash fell, and reached the last one that still stood.',
  },
  palaeocharinus: {
    button: 'Feel the ground', about: 'Something is changing. The stems tremble more often, and the water leaves less of the ground dry each time. Climb a tall stem and feel what is coming.',
    news: { spring: 'All stems tremble at once. This time the water will not stop. Hold on!', floods: 'The great fallen trunk is the only place that stays dry. Cross over the <b>pale stems</b>, as they still hold air. <b>Dark ones sink.</b>', swells: 'The stems tremble: the water is about to surge. Climb a <b>living stem</b>!', surge: 'The water surges!', ebbs: 'The surge is over. Go on, over the pale stems.', ashore: 'You are on the great trunk, high and dry.' },
    title: 'The rising spring', done: '<p>Steam drifts over the drowned thicket. You sit on the great trunk, and the water comes no higher.</p>',
    proof: [{ text: 'Hot springs flooded this place again and again. Silica in their water filled and coated the plants, and turned them to stone.', evidence: 'fossil', source: ['Dunlop and Garwood, 2018', 'https://doi.org/10.1098/rstb.2016.0493'] }, guess('That dead stems floated, and that animals crossed on them, is our guess. So is how hot the water was here, and how fast it rose.'), guess('Nobody knows whether <i>Prototaxites</i>, the great trunk, stood or lay here. It matches no fungus known today.')], fossil: 'Before the end, you crossed a drowned thicket over floating stems.',
  },
  rhyniella: {
    button: 'Go to the pool', about: 'Clouds have come up, and it is about to rain. On the other side of the pool, the plants have only just died, and nobody has eaten there yet. You are light enough to walk on water.',
    news: { rains: 'The wind blows you back. But each drop sends out a wave. <b>Leap as a wave from behind lifts you</b>, and it throws you far.', ducked: 'The drop pushed you under, and you popped up again, still dry. Get out of red rings!', across: 'Ground under your feet again, and food all round.' },
    title: 'The skin of the pool', done: '<p>You crossed a pool that would take you minutes to walk round, and the water never got hold of you.</p>',
    proof: [{ text: 'Springtails that live on ponds today leap off the water, turn upright in the air within 20 thousandths of a second, and land on their feet 85 times out of 100. A drop of water on the tube under the belly helps them stick.', evidence: 'inferred', source: ['Ortega-Jimenez and others, 2022', 'https://doi.org/10.1073/pnas.2211283119'] }, guess('That <i>Rhyniella</i> lived like that, and that it used the waves of raindrops, we made up. Its fossils come mostly from rock that formed in wet places.')], fossil: 'Before the end, you crossed a pool in the rain, on the skin of the water.',
  },
  crussolum: {
    button: 'Hunt the giant', about: 'One hunter here is heavier than you: the giant trigonotarbid that lay in wait for you when you were small. Now you are the faster one. Run it down.',
    news: { bolt: 'It bolts for its hole! <b>Cut off its way.</b>', grip: 'You have a leg of it! Now it turns on you. <b>Get out of the red ring!</b>', whirled: 'It bit at nothing, and runs again. After it!', slipped: 'It has got into its hole. It has others, and will come out of one of them.', again: 'There it is again. Creep up on it, or get between it and the white ring.', won: 'Your legs close round it, and this time they hold.' },
    title: 'The long run', done: '<p>Nothing on this ground is faster than you. The giant is yours, and it lasts you for days.</p>',
    proof: [{ text: 'A living house centipede winds the ends of its legs round prey like a lasso, and can hold several animals while it runs on.', evidence: 'inferred', source: ['Kenning, Müller and Sombke, 2017', 'https://doi.org/10.7717/peerj.4023'] }, { text: 'It runs at least half a metre in a second, and sheds a leg to get away.', evidence: 'inferred', source: ['Barutia and Sombke, 2024', 'https://doi.org/10.1186/s12983-024-00544-0'] }, guess('That <i>Crussolum</i> hunted giant trigonotarbids, and that those ran to holes, we made up. No fossil shows what it ate.')], fossil: 'Before the end, you ran down the giant of the thicket.',
  },
  hylonomus: {
    button: 'Let the dry season come', about: 'It has not rained for weeks. The leaves crackle under your feet, and far off in the scrub there is smoke. When the wind turns, the fire will come this way.',
    news: {},
    title: 'The fire', done: '<p>The fire has gone over you. Outside, the ground is black, and smoke drifts between the trunks. Down here it stayed cool.</p>',
    proof: [{ text: 'Fires were common in forests like this. Charcoal lies in the rock again and again, and the skeletons in the hollow trees were always found together with it.', evidence: 'fossil', source: ['Calder and others, 2026', 'https://doi.org/10.1016/j.pgeola.2026.101177'] }, { text: 'Fire may have made the hollows in the first place. Scars at the foot of a trunk would have been doors, and the trunk a den. Those who studied them last think so, but it is not proven.', evidence: 'inferred', source: ['Calder and others, 2026', 'https://doi.org/10.1016/j.pgeola.2026.101177'] }, guess('That <i>Hylonomus</i> ran from a fire, lay flat on damp ground and sat it out in a hollow trunk, we made up. So is how fast this fire moves.')], fossil: 'Before the end, you outran a forest fire and let it pass over your hollow tree.',
  },
  ianthasaurus: {
    button: 'Wait for the dry weeks', about: 'For weeks the tide stays low, and the sun bakes the flat as hard as stone. Others of your kind live in the wood on its far side. Nothing grows out there, and nothing hides you. Hunters stand on both sides.',
    news: {},
    title: 'Across the bare ground', done: '<p>Two sails stand side by side at the edge of the wood. Nobody runs, and nobody hides. This is what yours was for.</p>',
    proof: [{ text: 'A study of the spines of sail-backed animals, yours among them, found little that speaks for warming up in the sun. Some of what it saw fits showing off to others.', evidence: 'inferred', source: ['Huttenlocker and others, 2011', 'https://www.palass.org/publications/palaeontology-journal/archive/54/3/article_pp573-590'] }, { text: 'The spines had small knobs on both sides. They grew slowly, step by step, as you grew up.', evidence: 'fossil', source: ['Huttenlocker and others, 2011', 'https://www.palass.org/publications/palaeontology-journal/archive/54/3/article_pp573-590'] }, guess('That the sail hid you from in front and scared off hunters from the side, we made up from how flat it was. So are the crossing, and the weeks without a tide.')], fossil: 'Before the end, you crossed open ground between hunters, and answered another sail with your own.',
  },
  dickinsonia: {
    button: 'Let the storm come', about: 'Far out the sea has turned brown. This is no surge that comes and goes. It will lift everything that is flat and wide, and you are the flattest and widest animal there is.',
    news: {},
    title: 'The long glide', done: '<p>The water is clear again. Behind you lies a sea floor swept bare, and under you a mat where nobody has ever fed. Your row of pale prints is the first thing written on it.</p>',
    proof: [{ text: 'The beds at Nilpena were laid down by storms, one on top of the other. Each one buried a sea floor just as it was.', evidence: 'inferred', source: ['Evans and others, 2015', 'https://astrobiology.nasa.gov/nai/media/medialibrary/2015/07/Evans_et_al._2015.pdf'] }, { text: 'Currents did lift the edges of <i>Dickinsonia</i>, and folded them over. So it was not fixed to the ground.', evidence: 'fossil', source: ['Evans and others, 2015', 'https://astrobiology.nasa.gov/nai/media/medialibrary/2015/07/Evans_et_al._2015.pdf'] }, { text: 'Rows and groups of pale prints, each as large as a body, show where it had fed and moved on.', evidence: 'fossil', source: ['Evans and others, 2023', 'https://doi.org/10.1111/pala.12635'] }, guess('That one ever rode a storm and steered, we made up. Most of those that were torn loose probably died.'), guess('That it chose clean ground and lay down in tidy rows is how we read its prints for the game.')], fossil: 'Before the end, a storm carried you over the whole sea floor, and you held on at the last clean mat.',
  },
  kimberella: {
    button: 'Let the storm come', about: 'The fronds have been leaning for hours, and the water tastes of sand. You are too round to fly and too slow to flee. This storm will simply cover you.',
    news: {},
    title: 'Out of the sand', done: '<p>You break through into grey light. The sea floor you knew is gone, and a smooth new one lies over it. You are the first to leave a mark on it.</p>',
    proof: [{ text: 'In Russia, tracks lead up through the sand of a storm to small <i>Kimberella</i> that were on their way out. None of them got there.', evidence: 'fossil', source: ['Ivantsov and Zakrevskaya, 2022', 'https://doi.org/10.1134/S0031030121060083'] }, guess('Only young ones are known to have climbed like that. That a grown one did, and got out, is our guess.'), guess('That it pulled in under its cape when the sand pressed down, and that it changed sides to climb, we made up.')], fossil: 'Before the end, a storm buried you, and you climbed out.',
  },
  ikaria: {
    button: 'Let the storm come', about: 'The ground shakes, and it will not stop. When it does, the whole sea floor will lie under fresh sand, with everybody who lived on it. For them it is the end. For you it is the greatest feast there has ever been.',
    news: {},
    title: 'The feast under the storm', done: '<p>You are out. Behind you the sand has turned black, and nothing lives in it. But your winding trail runs through it from one body to the next.</p>',
    proof: [{ text: 'Winding trails of this width, in thin sheets of sand, are found at Nilpena. Their maker had a front and a back, and searched for its way: it turned towards something.', evidence: 'inferred', source: ['Evans and others, 2020', 'https://doi.org/10.1073/pnas.2001045117'] }, { text: 'They run where sand was thin enough for oxygen, and some run into the buried bodies of larger animals.', evidence: 'fossil', source: ['Evans and others, 2020', 'https://doi.org/10.1073/pnas.2001045117'] }, guess('That it smelled its food, went from body to body in one night, and raced against the black sand, is our guess.')], fossil: 'Before the end, you fed on five dead animals under the sand of a storm.',
  },
  haptodus: {
    button: 'Wait for the highest tide', about: 'Once in a year the sea comes higher than ever. It will shut you in on an island, together with others. One of them is twice your size. Its home is flooded too.',
    news: {},
    title: 'The closing island', done: '<p>The sand lies dry again, and a long line of footprints leads from it to the trees. They are yours. You have eaten well on an island that was not yours.</p>',
    proof: [{ text: 'Footprints of land animals in drying mud were found in this very rock, in two kinds. So somebody did walk over the flat while it lay open. Who made them is not settled.', evidence: 'fossil', source: ['Wehrbein, 2017', 'https://esirc.emporia.edu/handle/123456789/3564'] }, { text: 'The teeth of your kind were pointed, and had no cutting edges. That fits a hunter of small animals.', evidence: 'inferred', source: ['Huttenlocker and others, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8672069'] }, guess('The island, the animals shut in on it, and that you hunted under the nose of a larger hunter, we made up. So is how high the water came.')], fossil: 'Before the end, you shared a sinking island with a hunter twice your size, and ate first.',
  },
  groenlandaspis: {
    button: 'Follow the water out', about: 'The rain has stopped, and the flood begins to run off. Soon the wood will fall dry, pool by pool. There is a way back to deep water, along the lowest ground between the trees. But one pool after another is shut behind a sill of mud and roots.',
    news: {},
    title: 'Out with the last of the water', done: '<p>Behind you the forest stands on wet mud again. In the pools between its roots, others are still swimming in circles. They came in with the same flood, and found no way out.</p>',
    proof: [{ text: 'At Cairo, fish lie on the floor of the forest, between the large roots of two trees that stood side by side. They were probably trapped there as a flood ran off.', evidence: 'fossil', source: ['Khudadad and others, 2021', 'https://doi.org/10.1371/journal.pone.0255565'] }, guess('The way out, its sills and its dead ends, and how fast the water fell, we made up.'), guess('That a shark hunted along the last deep gully is made up as well.')], fossil: 'Before the end, you followed the falling water out of the forest.',
  },
  petrolacosaurus: {
    button: 'Wait for the lowest tide', about: 'A few times a year the sea draws back farther than ever. Then even the bed of the channel lies bare, and swarms rise on bars of sand that nobody has walked on for months. But the water always comes back.',
    news: {},
    title: 'Ahead of the water', done: '<p>Behind you there is only water, where you ran a moment ago. It comes up to the first trees, and no farther.</p>',
    proof: [{ text: 'The rock at Garnett was laid down in a channel near the sea, in thin layers that many take for the work of tides. Others think of an estuary, a lagoon or a stream.', evidence: 'inferred', source: ['Wehrbein, 2017', 'https://esirc.emporia.edu/handle/123456789/3564'] }, guess('That the channel ever ran nearly dry, that there were bars and fords in it, and how high and fast the tide rose.'), guess('That <i>Petrolacosaurus</i> crossed it for insects, and raced the water home, we made up. Its long, slender legs suggest a quick animal, but no fossil shows how fast it was.')], fossil: 'Before the end, you crossed the bed of the channel at the lowest tide, and outran the sea.',
  },
  dendrerpeton: {
    button: 'Wait for the night', about: 'When it is dark, others of your kind lie in the black pools between the trees. Call, and somebody may answer. But others listen too.',
    news: {},
    title: 'The night of calling', done: '<p>Somebody of your kind has come out of the dark, pool by pool, to the sound of your voice. The hunter has gone. Soon there will be eggs in quiet water.</p>',
    proof: [{ text: 'A small rod of bone in its ear sits as it does in frogs. Many take it for a sign that it heard sounds in the air, but this is still argued over.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Dendrerpeton'] }, guess('That it called at all is our guess. No voice leaves a fossil. Frogs, its distant relatives, call from pools at night, and some hunters find them by it.'), guess('That <i>Calligenethlon</i> hunted by night, and came to a call, we made up.')], fossil: 'Before the end, you called from pool to pool through a whole night, until somebody came.',
  },  arthropleura: {
    button: 'Leave the river', about: 'Upstream it has been raining for days, and the river stands high between its banks. Higher ground lies on the other side of the forest. Floods leave jams of driftwood across the way, and nobody here is as strong as you.',
    news: {},
    title: 'The flood', done: '<p>Brown water fills the forest behind you, but it comes no higher. You have broken a way through every jam.</p>',
    proof: [{ text: 'Floods came over this land season after season, and buried whole forests standing up.', evidence: 'inferred', source: ['Calder and others, 2026', 'https://doi.org/10.1016/j.pgeola.2026.101177'] }, { text: 'Trails show that <i>Arthropleura</i> walked on dry ground and in shallow water.', evidence: 'inferred', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Arthropleura'] }, guess('That it held on against waves and broke through driftwood, and that smaller animals followed it, we made up.')], fossil: 'Before the end, you broke through the jams of a flood and led others to higher ground.',
  },
  pauline: {
    button: 'Go to the lights', about: 'Far above the mud, small lights blink in the dark. They are your own kind. Rise to them, call, and answer when they call back.',
    news: { there: 'You are among your own kind.', step: '', gone: 'That string has faded. Call again.', joined: 'It swims with you now.', clear: 'The hunter has passed, and the lights come back.' },
    title: 'The whole sea answers', done: '<p>Four strangers swim with you, and all round you strings of light climb through the dark.</p>',
    proof: [{ text: 'Some seed shrimps court this way today. The males leave strings of light in the water as they swim. That habit is thought to have begun about 200 million years ago (between 151 and 248), long after your time.', evidence: 'inferred', source: ['Ellis, Goodheart and others, 2023', 'https://doi.org/10.1093/sysbio/syac057'] }, guess('No fossil shows that <i>Pauline</i> made light, or that it gathered. The seed shrimps that shine today belong to other families.')], fossil: 'Before the ash came, you called in the dark, and the whole sea answered.',
  },
  carimersa: {
    button: 'Go to the falling lights', about: 'High above the reef a cloud of tiny, shining cells is sinking through the dark. Others of your kind have seen it too. Rise to it, and fill your basket of limbs.',
    news: { there: 'The lights are coming down. Glide through them, and go down with them.', wave: 'More of them are sinking.', shape: 'Something long and dark blots out the lights. Its eyes shine: get out of its line!', clear: 'It is gone, and the lights still fall.', spilled: 'It ran into you, and some of your lights are lost.' },
    title: 'Your limbs are full of lights', done: '<p>You have caught more than you can eat, and they still glow between your limbs as you sink back to the reef.</p>',
    proof: [{ text: 'About fifteen radiolarians and two small snails lay between the limbs of the only fossil. It is the first find from this ash that shows a hunter with its prey.', evidence: 'fossil', source: ['Briggs and others, 2023', 'https://doi.org/10.1098/rsos.230661'] }, guess('That radiolarians came down in a shining cloud, and that others of its kind gathered under it, is our guess.')], fossil: 'Before the ash came, you filled your limbs with falling lights.',
  },
  olenoides: {
    button: 'Find a mate and bury your eggs', about: 'There is one thing left to do. Find another of your kind, and bury your eggs where they are safe.', news: NESTS,
    title: 'Three nests are safe', done: '<p>The mud has closed over the eggs of three nests, and <i>Sidneyia</i> has given up.</p>',
    proof: [{ text: 'One fossil has two pairs of short limbs that look made for holding on to a female, much as horseshoe crabs do today. So it was probably a male.', evidence: 'inferred', source: ['Losso and Ortega-Hernández, 2022', 'https://doi.org/10.1130/G49872.1'] }, eggs], fossil: 'Before the mud came, you left three nests of eggs.',
  },
  isotelus: {
    button: 'Leave your mark', about: 'Nothing here is bigger than you, and nothing digs like you. Hunt the biggest worms, and leave your own shape in the mud, where the storms will cover it with sand.', news: TRACKS,
    title: 'Your marks will last', done: '<p>Three times the sand has covered the hollow you dug. The mud under it will turn to stone, and so will the sand, with your shape between them.</p>',
    proof: [{ text: 'A trace from the rocks of southwestern Ohio shows a hollow that was probably dug by <i>Isotelus</i>. A worm’s burrow stops just under its head.', evidence: 'fossil', source: ['Brandt and others, 1995', 'https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/12985745'] }, { text: 'Hollows like these, called <i>Rusophycus</i>, can be up to 31 cm long.', evidence: 'fossil', source: ['Ordovician Atlas', 'https://www.ordovicianatlas.org/atlas/ichnofossils/rusophycus/'] }, guess('That it chased worms along their burrows, and lay in its hollow while a storm covered it, is our guess.')], fossil: 'Before the storm came, you left your shape in the mud three times.',
  },
  treptoceras: {
    button: 'Find a mate and leave your eggs', about: 'There is one thing left to do. Find another of your kind, and leave your eggs in quiet places on the sea floor.', news: { ...NESTS, laid: 'Eggs are stuck to the bottom here.', robbed: 'A cluster was torn loose and eaten. Lay another one.', coming: 'A young sea scorpion is after the eggs. Get close to it, and it will leave.' },
    title: 'Three clusters are safe', done: '<p>Three clusters of eggs sit on the sea floor, and the young sea scorpion has given up.</p>',
    proof: [{ text: 'The first chamber of a relative of about this age suggests egg-shaped eggs, about 3 mm long.', evidence: 'inferred', source: ['Aubrechtová and others, 2020', 'https://app.pan.pl/archive/published/app65/app007212020.html'] }, guess('Nobody has found the eggs of <i>Treptoceras</i>. Where it laid them, and that it guarded them, is our guess.')], fossil: 'Before the storm came, you left three clusters of eggs.',
  },
  megalograptus: {
    button: 'Win a feeding ground', about: 'The best feeding ground near here belongs to another <i>Megalograptus</i>, as big as you. Take it.', news: DUEL,
    title: 'The feeding ground is yours', done: '<p>Your rival has gone, and nothing on this stretch of the sea floor will stand up to you.</p>',
    proof: [{ text: 'Droppings found with a close relative hold broken pieces of its own kind, so they probably turned on each other.', evidence: 'inferred', source: ['Ohio Geological Survey, 2021', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'] }, fight], fossil: 'Before the storm came, you won a feeding ground from a rival.',
  },
  pikaia: {
    button: 'Lead others of your kind', about: 'You are not the only one. Gather others of your kind, and lead them to a good place to feed.', news: SCHOOL,
    title: 'Your school is fed', done: '<p>{n} <i>Pikaia</i> have eaten their fill, and the young <i>Anomalocaris</i> has gone to look elsewhere.</p>',
    proof: [guess('Whether <i>Pikaia</i> swam in schools is not known. That you led one is our guess, and so is the hunter.')], fossil: 'Before the mud came, you led a school of your kind to food.',
  },
  anomalocaris: {
    button: 'Win a feeding ground', about: 'There is rich hunting near here, but another grown <i>Anomalocaris</i> holds it. Take it.', news: DUEL,
    title: 'The feeding ground is yours', done: '<p>Your rival has gone, and the best hunting in this part of the sea is yours.</p>', proof: [fight], fossil: 'Before the mud came, you won a feeding ground from a rival.',
  },
  haikouichthys: {
    button: 'Swim up the current', about: 'Your kind is gathering up the current, in greater numbers than you have ever seen. The water runs hard against you, but you have what few animals here have: a back full of muscle. Go to them.', news: UPSTREAM,
    title: 'You are one of thousands', done: '<p>Behind the last sponges the water is alive with fish. You have fought your way up to all the others of your kind.</p>',
    proof: [{ text: 'One layer of rock only 5 mm thick is packed with this fish, so great numbers of them were in one place when they died.', evidence: 'fossil', source: ['Han and others, 2006', 'https://doi.org/10.1007/s11434-005-2151-0'] }, { text: 'It had blocks of muscle along its body, as fish still do.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Haikouichthys'] }, guess('That it swam up a current, rested behind sponges and gathered in one place is our guess.')], fossil: 'Before the flood came, you swam up the current to thousands of your kind.',
  },
  amplectobelua: {
    button: 'Hunt a whole shoal', about: 'You are the biggest hunter here, and small catches no longer fill you. A great shoal of <i>Isoxys</i> is passing. Drive it together, and take it with both claws.', news: SHOALS,
    title: 'The great hunt', done: '<p>Three times you drove the shoal together, and three times you came out with full claws. No other hunter in this sea can do that.</p>', proof: [{ text: 'Each claw had one long spine that closed against the tip like a pincer, good for grasping prey.', evidence: 'fossil', source: ['Cong and others, 2017', 'https://doi.org/10.1186/s12862-017-1049-1'] }, guess('That <i>Isoxys</i> swam in such big shoals, and that a hunter drove them together by swimming round them, is our guess. Some hunters do it today.')], fossil: 'Before the flood came, you hunted a whole shoal.',
  },
  agnostus: {
    button: 'Ride out the great storm', about: 'The biggest storm of your life is on its way, and the mud here is going bad. You are the one animal here that can shut itself up like a ball. Let the waves roll you to clean ground.', news: STORM,
    title: 'You rode out the storm', done: '<p>The waves have rolled you from hollow to hollow, and the water is growing quiet. Here the mud is clean, and there is plenty to graze on.</p>',
    proof: [{ text: 'It could fold up until its two shields closed tightly on each other, with everything soft inside.', evidence: 'fossil', source: ['Eriksson and Horn, 2017', 'https://doi.org/10.1016/j.earscirev.2017.08.004'] }, { text: 'On this very hill its empty shields lie lined up by a current, among layers that storms probably laid down.', evidence: 'fossil', source: ['Terfelt, 2003', 'https://app.pan.pl/archive/published/app48/app48-409.pdf'] }, guess('That it let the waves roll it along, and held on to the mud when they ran back, is our guess.')], fossil: 'Before the mud came, you rode out the greatest storm of your life.',
  },
  rehbachiella: {
    button: 'Shed your last skins', about: 'Your last limbs are only stumps, so you are not done growing. Moult three more times, and become what nobody has ever found.', news: MOULTING,
    title: 'Bigger than any ever found', done: '<p>You have shed your skin three more times, and your last limbs are whole. <i>Cambropachycope</i> got nothing but an empty skin.</p>',
    proof: [{ text: 'It grew in more than thirty steps, and even the largest one found still had unfinished limbs.', evidence: 'fossil', source: ['Walossek, 1993', 'https://foreninger.uio.no/ngf/FOS/pdfs/F&S_32.pdf'] }, guess('The grown animal is not known. How big it got, where it moulted, and that a hunter came for its empty skin is our guess.')], fossil: 'Before the mud came, you outgrew every other one ever found.',
  },
  henningsmoenicaris: {
    button: 'Dance up to the light', about: 'Your big eyes were made for the light, and for finding others of your kind in it. One is waiting in the clear water. Dance with it.', news: DANCE,
    title: 'A dance in the light', done: '<p>Round and round you have danced, up into the bright water, and other pairs have joined in. There will be young ones here soon.</p>', proof: [{ text: 'Its eyes sat on stalks and were made for bright light.', evidence: 'inferred', source: ['Schoenemann and others, 2012', 'https://doi.org/10.1098/rspb.2011.1888'] }, guess('How it found a partner is not known. This dance is our guess. In some small crustaceans of today, one follows the other along a winding path before they mate.')], fossil: 'Before the mud came, you danced up into the light with another of your kind.',
  },
};
/** The line about the last chapter that goes with a fossil, if it was finished. */
export const legacyLine = (id: string, life: { legacy: number } | undefined): string => (life?.legacy && LEGACIES[id] ? ` ${LEGACIES[id].fossil}` : '');
