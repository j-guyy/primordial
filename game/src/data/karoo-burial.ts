import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the mudstone of Nooitgedacht teaches, and the years between the last pool and today. No graphics here. Checked in January 2027. */
const BED: [string, string] = ['Botha and others, 2020', 'https://nationalmuseum.co.za/wp-content/uploads/2019/02/Botha-et-al-2020-PTB-paper.pdf'], KAMM: [string, string] = ['Kammerer and others, 2023', 'https://doi.org/10.1016/j.cub.2023.04.007'], BONE: [string, string] = ['Botha, 2024', 'https://doi.org/10.1111/joa.14201'], BENDEL: [string, string] = ['Bendel and others, 2023', 'https://doi.org/10.7717/peerj.15378'], TEETH: [string, string] = ['Kermack, 1956', 'https://www.scilit.com/publications/b80cbf3444c34410898e47d590a2f159'], RAIN: [string, string] = ['Gulbranson and others, 2022', 'https://par.nsf.gov/servlets/purl/10506568'], LEAF: [string, string] = ['Gastaldo and others, 2020', 'https://doi.org/10.1038/s41467-020-15243-7'];
const SKIN: [string, string] = ['Smith and others, 2022', 'https://doi.org/10.1016/j.palaeo.2022.111207'], DEN: [string, string] = ['Botha-Brink, 2017', 'https://doi.org/10.1080/02724634.2017.1365080'], YOUNG: [string, string] = ['Botha, 2020', 'https://doi.org/10.7717/peerj.10408'], TUSKS: [string, string] = ['Whitney and others, 2021', 'https://doi.org/10.1098/rspb.2021.1670'], TRACKS: [string, string] = ['de Klerk, 2002', 'https://core.ac.uk/download/39674948.pdf'], WALK: [string, string] = ['Brocklehurst and others, 2025', 'https://doi.org/10.1371/journal.pbio.3003188'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type Vale = 'inostrancevia' | 'daptocephalus' | 'lystrosaurus';
export const KAROO_AGE = 252e6, FIND = 0.8;
const EPOCHS: [number, string][] = [[0, 'Mud covers two hunters. Moving water has pushed your loose bones towards the other one.'], [0.14, 'Above you the dying goes on. Most kinds of animals on land disappear, and even more in the sea.'], [0.3, 'But not everything is over. <i>Lystrosaurus</i> walks over the mud that you lie in, and distant relatives of yours are still there. One of their lines leads to us.'], [0.48, 'The mud turns to stone, under layers that grow kilometers thick.'], [0.64, 'The great southern continent breaks apart. Rivers cut into the stone, and leave steep hills.'], [FIND, 'On a farm in South Africa, a skull with saber teeth comes out of a hillside. In 2023, researchers see that it belongs to a kind that was only known from Russia.']];
export const karooEpoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const karooDate = (part: number): string => (part >= 0.97 ? 'Today' : part >= FIND ? '2023' : `${Math.max(1, Math.round((KAROO_AGE * (1 - smooth(0, FIND + 0.02, clamp(part)))) / 1e6))} million years ago`);
/** The last days beside the pool, by the share of that time that has passed. */
export const KAROO_LYING: [number, string][] = [[0, 'The meat lasts for days. Then there is none, and you find no new trail.'], [0.2, 'You lie down beside the last pool, and do not get up.'], [0.4, 'Another hunter comes to drink. It is as thin as you are.'], [0.64, 'It lies down next to you. There is nobody left to fight over.'], [0.85, 'Far away in the hills it begins to rain.']];

export const KAROO_NOTES: Note[] = [
  { text: 'A nearly complete <i>Moschorhinus</i> lay about 15 centimeters from the best skeleton of your kind. How the two came together is not known.', evidence: 'fossil', source: BED },
  { text: 'The loose bones of the larger one had all been moved the same way, towards the smaller one. That speaks for flowing water, and not for somebody who fed on them. There is no tooth mark on either.', evidence: 'inferred', source: BED },
  { text: 'The real one was younger than you. It was still growing fast when it died, and was probably not able to breed yet.', evidence: 'inferred', source: BONE },
  { text: 'It lies about 13 meters below the layer that marks the great dying. The highest <i>Daptocephalus</i> found on this farm lies one meter above it.', evidence: 'fossil', source: BED },
  { text: 'That you starved, that the two of you lay down at the same pool, and that a flood covered you, is our guess.', evidence: 'guess' },
];
export const KAROO_REMAINS: Record<Vale, { name: string; note: Note }> = { inostrancevia: { name: 'Inostrancevia', note: { text: 'Your skull, your backbone as far as the hips, parts of your ribs, your shoulders and breastbone, one thigh bone in its place, and loose bones of an arm and a leg. Your tail and your feet are missing.', evidence: 'fossil', source: BED } }, daptocephalus: { name: 'Daptocephalus', note: { text: 'Your skull with its two tusks. On this farm, most finds of your kind are skulls. Beside it lies a thigh bone that is not yours: it belonged to a <i>Moschorhinus</i>.', evidence: 'fossil', source: BED } }, lystrosaurus: { name: 'Lystrosaurus', note: { text: 'You, whole, on your belly with your legs spread out. Your skin dried onto your bones before the mud came, and its bumps are still there.', evidence: 'fossil', source: SKIN } } };
export const KAROO_PLACE = 'The rock is a brown and grey-green mudstone from a hill near Bethulie in South Africa.', KAROO_PROOF: [string, string] = ['The study of the hill and its fossils', BED[1]];

export const KAROO_TRUTH: Record<Vale, Truth[]> = { inostrancevia: [
  fossil('Your skull with its two long sabers, your back, your shoulders and one thigh.', BED, 'inostrancevia'),
  guess('Your tail, your hands and your feet here are borrowed from relatives. Your length is worked out from a Russian one.', 'inostrancevia'),
  likely('That you were no dinosaur, but a distant relative of the line that leads to mammals, and so to us.', KAMM),
  likely('How you hunted: a short rush, a hold with strong forelegs, and one fast bite. It is read from the bones of a close relative.', BENDEL),
  likely('That a broken saber grows back. Relatives of yours replaced theirs several times. How long it took is not known.', TEETH),
  guess('That you lived on the scraps of a grown one while you were small, and that it kept others away from you.'),
  guess('That you followed smells. Ridges in the noses of your relatives would fit a good nose, but the threads in the wind are ours.'),
  fossil('<i>Lystrosaurus</i>. About fifty of this kind come from this one farm, and it outlived you.', BED, 'lystrosaurus'),
  fossil('<i>Daptocephalus</i> was among the last large plant eaters here. On this farm the highest one lies just above you in the rock.', BED, 'daptocephalus'),
  guess('That you followed the last one through a whole night, and that it turned on you at a pool.', 'daptocephalus'),
  fossil('<i>Moschorhinus</i> lived beside you, and its kind was still here after the great dying.', KAMM, 'moschorhinus'),
  guess('That it came to your kill, and ran from you.', 'moschorhinus'),
  likely('That the land dried out. Some researchers read falling water, sudden floods and blown dust from these rocks.', BED),
  likely('Others disagree. They find no sign that the whole region dried up, and call that idea premature.', RAIN),
  likely('That trees and horsetails still stood by the river. Their leaves lie in the rocks between the two skeletons of your kind, and a few are known from after the dying.', LEAF),
  guess('That the plain was as bare as this, and how fast it all went. In the game it takes one life. In truth it took many thousands of years.'),
  guess('The silence. There were no birds yet, and no insect that lived here is known to have sung.'),
  guess('Your colors, your bare skin, your speed, and your end.'),
], daptocephalus: [
  fossil('You. At least five of your kind were found on this farm, most of them as skulls.', BED, 'daptocephalus'),
  guess('Your length. No body length of your kind has been published, so ours is worked out from large skulls and from relatives.', 'daptocephalus'),
  likely('How you walked: forelegs turned out to the sides, hind legs more upright. That is read from the limb bones of relatives.', WALK),
  likely('Tusks that grow all your life. This was shown in relatives of yours. Your own have not been looked at for it.', TUSKS),
  guess('That every one of your kind had tusks. In one later relative there are two forms, which may be males and females. For yours it is not known.'),
  likely('That you were among others of your kind while you were small. In another part of this region, tracks of two large and four smaller plant eaters run side by side. They may have been a family, but it was another kind, and somewhat older.', TRACKS),
  guess('That the grown ones pulled down branches for you, and that a hunter did not get past them.', 'moschorhinus'),
  guess('That you ran down young trees. You were heavy enough, but nothing shows that your kind did this.'),
  fossil('The trees. Small, tongue-shaped leaves of <i>Glossopteris</i> lie in the rocks of this hill.', LEAF),
  guess('That you dug for water in the dry river. Elephants do that today. For your kind there is no sign of it.'),
  fossil('<i>Lystrosaurus</i>, which shared your tree and your water. About fifty come from this farm, more than of any other animal.', BED, 'lystrosaurus'),
  fossil('<i>Inostrancevia</i>, the largest hunter here. Its best skeleton lies one meter below the highest of your kind on this farm.', BED, 'inostrancevia'),
  guess('That it followed you through a night, stood still when you looked at it, and gave way when you ran at it. When it hunted is not known.', 'inostrancevia'),
  likely('The river that stopped. Some researchers read falling water, sudden floods and blown dust from these rocks.', BED),
  likely('Others disagree. They find no sign that the whole region dried up, and call that idea premature.', RAIN),
  likely('That your kind was almost gone. A few lie still higher in the rock on hills around here, just below the layer of the great dying, and none above it.', BED),
  guess('Your colors, your bare skin with its bumps, your speed, and your end.'),
], lystrosaurus: [
  fossil('You. No animal on land is found as often in the rocks from after the great dying.', YOUNG, 'lystrosaurus'),
  likely('That your line got smaller. But most finds are of young ones, and that so many died young explains it better than dwarfs do.', YOUNG, 'lystrosaurus'),
  guess('That one line runs from the first to the last of the three that you played. The early and the later kinds were cousins, and how they descend from each other is not settled.', 'lystrosaurus'),
  fossil('Your bumpy skin. It is known from dried-out bodies of later ones, found elsewhere in this region.', SKIN),
  fossil('The burrow. A young one of your kind lay whole inside one, elsewhere in this region. On this farm, a burrow half a meter wide held bones of young ones.', DEN),
  guess('That holes led from one to the other, and that you stood at the door for a whole night.'),
  guess('That you dug for roots, and ate shoots and cushions. Your beak and your tusks leave many ways of feeding open.'),
  fossil('<i>Moschorhinus</i> lived here before and after the dying, and was the top hunter for a while.', KAMM, 'moschorhinus'),
  guess('That it took your young, and that your tusks kept it off.', 'moschorhinus'),
  fossil('<i>Proterosuchus</i>. It turns up in this region just after the dying.', ['Smith and Botha, 2005', 'https://sciencepress.mnhn.fr/en/periodiques/comptes-rendus-palevol/4/fasc6-7/recovery-terrestrial-vertebrate-diversity-south-african-karoo-basin-after-end-permian-extinction'], 'proterosuchus'),
  guess('That it lay in the river and waited for you. How much of its life it spent in water is disputed.', 'proterosuchus'),
  likely('The wide, sandy river. Broad sheets of sand lie above the layer of the dying.', BED),
  likely('The heat and the drought. Groups of young ones seem to have died in dry years.', SKIN),
  likely('Others disagree about the drought. They find no sign that the whole region dried up.', RAIN),
  likely('The clubmosses and ferns of the later time are known here from spores. What they looked like is borrowed from elsewhere.', LEAF, 'clubmoss'),
  guess('Your colors, your speed, your warning looks, and your end.'),
] };
const LYS_EPOCHS: [number, string][] = [[0, 'Sand and mud cover you. In the burrows on the bank, others of your kind are still alive.'], [0.12, 'For a while there are more of you than of any other large animal. Your kind walks over Africa, India, China, Russia and Antarctica, which all hang together.'], [0.28, 'Then your kind ends too. But the small ones that lived beside you go on, and from some of them come the mammals. From relatives of the reptile in the river come the dinosaurs.'], [0.5, 'The mud turns to stone, and the land that you walked over breaks into pieces.'], [FIND, 'People find your kind on continents that lie an ocean apart. It is one of the proofs that the continents have moved.']];
export const lystroEpoch = (part: number): string => LYS_EPOCHS.filter(([at]) => at <= part).pop()![1];
export const lystroDate = (part: number): string => (part >= 0.97 ? 'Today' : `${Math.max(1, Math.round((KAROO_AGE * (1 - smooth(0, FIND + 0.14, clamp(part)))) / 1e6))} million years ago`);
/** Its last days, by the share of that time that has passed. */
export const LYSTRO_LYING: [number, string][] = [[0, 'You live to be old. Your young have young of their own.'], [0.2, 'Then a dry year comes, and the river stops. You walk until you cannot any more.'], [0.45, 'You lie down on your belly, with your legs to the sides.'], [0.66, 'Under the sun your skin dries onto your bones. Nobody comes to eat.'], [0.86, 'Far away in the hills it begins to rain.']];
export const LYSTRO_NOTES: Note[] = [
  { text: 'Bodies like this were found in one layer elsewhere in the Karoo: on their bellies, legs spread out, with skin. Many lay close together.', evidence: 'fossil', source: SKIN },
  { text: 'They seem to have died in a drought and dried out before they were buried. Most of them were young.', evidence: 'inferred', source: SKIN },
  { text: 'On the hill where you lived, the later ones are mostly known from bones without skin.', evidence: 'fossil', source: BED },
  { text: 'That you lived to be old is our gift to you. Few of your kind did.', evidence: 'guess' },
];
const DAP_EPOCHS: [number, string][] = [[0, 'Silt covers your skull. What became of the rest of you, nobody knows.'], [0.12, 'A few others of your kind live on for a while. Then there are none. The great dying has reached the large plant eaters.'], [0.3, 'A small cousin of yours, <i>Lystrosaurus</i>, walks on over the land that you leave behind. Your whole group lasts for about fifty million years more.'], [0.5, 'The mud turns to stone, under layers that grow kilometers thick.'], [0.66, 'The great southern continent breaks apart. Rivers cut into the stone, and leave steep hills.'], [FIND, 'On a farm in South Africa, skulls of your kind come out of the hillsides. For a long time they are kept under another name, <i>Dicynodon</i>.']];
export const daptoEpoch = (part: number): string => DAP_EPOCHS.filter(([at]) => at <= part).pop()![1];
export const daptoDate = (part: number): string => (part >= 0.97 ? 'Today' : `${Math.max(1, Math.round((KAROO_AGE * (1 - smooth(0, FIND + 0.14, clamp(part)))) / 1e6))} million years ago`);
/** Its last days, by the share of that time that has passed. */
export const DAPTO_LYING: [number, string][] = [[0, 'You live on by that water for some years. You meet fewer of your kind each year, and then no others.'], [0.2, 'One evening you walk out onto the plain, slowly.'], [0.45, 'You lie down on the warm ground.'], [0.66, 'Small hunters come for what is left. They carry off what they can carry. Your skull is too heavy.'], [0.86, 'Far away in the hills it begins to rain.']];
export const DAPTO_NOTES: Note[] = [
  { text: 'The highest of your kind on this farm was found 12.5 meters below the layer that marks the great dying. On hills around here, a few lie higher.', evidence: 'fossil', source: BED },
  { text: 'A thigh bone of a <i>Moschorhinus</i> lay beside it. Why is not known.', evidence: 'fossil', source: BED },
  { text: 'They were first called <i>Dicynodon</i>, a name that was once given to very many different animals.', evidence: 'fossil', source: BED },
  { text: 'How you died, that small hunters fed on you, and that a flood covered you, is our guess.', evidence: 'guess' },
];
