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
const MOULTING = { full: 'You are full, and your skin is getting tight. Find shelter.', missed: 'Not yet. Wait for the rings to meet.', free: 'You are out, a little bigger than before.', looks: 'It is looking up. Hold still!', seen: 'It saw you move!', beaten: 'It knocked you back towards your old skin. Go only while it is busy.', away: 'It has lost you, and your new skin is hardening.' };
const eggs = guess('That a pair buried eggs in several places and guarded them is our guess. The eggs in the game are drawn much too large, or you could not see them.');
const fight = guess('No fossil shows two of them fighting over a place to feed. This fight is our guess.');

export const LEGACIES: Record<string, Tale> = {
  olenoides: {
    button: 'Find a mate and bury your eggs', about: 'There is one thing left to do. Find another of your kind, and bury your eggs where they are safe.', news: NESTS,
    title: 'Three nests are safe', done: '<p>The mud has closed over the eggs of three nests, and <i>Sidneyia</i> has given up.</p>',
    proof: [{ text: 'One grown male has two pairs of short, bent limbs that probably held on to the female, much as horseshoe crabs do today.', evidence: 'fossil', source: ['Losso and Ortega-Hernández, 2022', 'https://doi.org/10.1130/G49872.1'] }, eggs], fossil: 'Before the mud came, you left three nests of eggs.',
  },
  isotelus: {
    button: 'Find a mate and bury your eggs', about: 'There is one thing left to do. Find another of your kind, and bury your eggs where they are safe.', news: NESTS,
    title: 'Three nests are safe', done: '<p>The eggs of three nests lie deep in the mud, and the young sea scorpion has given up.</p>',
    proof: [{ text: 'Trilobite eggs are known from another kind, <i>Triarthrus</i>. They were about 0.2 mm across and lay under the edge of the head.', evidence: 'fossil', source: ['Hegna and others, 2017', 'https://www.earthmagazine.org/article/first-trilobite-eggs-found-fools-gold/'] }, { text: 'Several kinds of trilobite came together in crowds of one size, probably to moult and to mate.', evidence: 'inferred', source: ['University of Cincinnati, 2011', 'https://uc.edu/news/articles/legacy/enews/2011/03/e13304.html'] }, eggs], fossil: 'Before the storm came, you left three nests of eggs.',
  },
  treptoceras: {
    button: 'Find a mate and leave your eggs', about: 'There is one thing left to do. Find another of your kind, and leave your eggs in quiet places on the sea floor.', news: { ...NESTS, laid: 'Eggs are stuck to the bottom here.', robbed: 'A cluster was torn loose and eaten. Lay another one.', coming: 'A young sea scorpion is after the eggs. Get close to it, and it will leave.' },
    title: 'Three clusters are safe', done: '<p>Three clusters of eggs sit on the sea floor, and the young sea scorpion has given up.</p>',
    proof: [{ text: 'The first chamber of a relative of about this age suggests egg-shaped eggs, about 3 mm long.', evidence: 'inferred', source: ['Aubrechtová and others, 2020', 'https://app.pan.pl/archive/published/app65/app007212020.html'] }, guess('Nobody has found the eggs of <i>Treptoceras</i>. Where it laid them, and that it guarded them, is our guess.')], fossil: 'Before the storm came, you left three clusters of eggs.',
  },
  megalograptus: {
    button: 'Win a feeding ground', about: 'The best feeding ground near here belongs to another <i>Megalograptus</i>, as big as you. Take it.', news: DUEL,
    title: 'The feeding ground is yours', done: '<p>Your rival has gone, and nothing on this stretch of the sea floor will stand up to you.</p>',
    proof: [{ text: 'Droppings of a close relative hold broken pieces of its own kind, so they did turn on each other.', evidence: 'fossil', source: ['Ohio Geological Survey, 2021', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'] }, fight], fossil: 'Before the storm came, you won a feeding ground from a rival.',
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
    proof: [{ text: 'One layer of rock only 5 mm thick is packed with this fish, so great numbers of them were in one place when they died.', evidence: 'fossil', source: ['Fish bed at Jianshan, 2005', 'https://doi.org/10.1007/s11434-005-2151-0'] }, { text: 'It had blocks of muscle along its body, as fish still do.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Haikouichthys'] }, guess('That it swam up a current, rested behind sponges and gathered in one place is our guess.')], fossil: 'Before the flood came, you swam up the current to thousands of your kind.',
  },
  amplectobelua: {
    button: 'Win a feeding ground', about: 'The richest swarms out here belong to another <i>Amplectobelua</i>, as big as you. Take them.', news: DUEL,
    title: 'The feeding ground is yours', done: '<p>Your rival has gone, and the swarms of the deeper water are yours.</p>', proof: [fight], fossil: 'Before the flood came, you won a feeding ground from a rival.',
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
    button: 'Win a hunting ground', about: 'The best place to hunt belongs to another of your kind, as big as you. Take it.', news: DUEL,
    title: 'The hunting ground is yours', done: '<p>Your rival has gone, and the clear water here is yours to watch over.</p>', proof: [fight], fossil: 'Before the mud came, you won a hunting ground from a rival.',
  },
};
/** The line about the last chapter that goes with a fossil, if it was finished. */
export const legacyLine = (id: string, life: { legacy: number } | undefined): string => (life?.legacy && LEGACIES[id] ? ` ${LEGACIES[id].fossil}` : '');
