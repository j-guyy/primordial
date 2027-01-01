import { clamp, smooth } from '../core/noise.ts';
import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';

/** What the mudstone of Nooitgedacht teaches, and the years between the last pool and today. No graphics here. Checked in January 2027. */
const BED: [string, string] = ['Botha and others, 2020', 'https://nationalmuseum.co.za/wp-content/uploads/2019/02/Botha-et-al-2020-PTB-paper.pdf'], KAMM: [string, string] = ['Kammerer and others, 2023', 'https://doi.org/10.1016/j.cub.2023.04.007'], BONE: [string, string] = ['Botha, 2024', 'https://doi.org/10.1111/joa.14201'], BENDEL: [string, string] = ['Bendel and others, 2023', 'https://doi.org/10.7717/peerj.15378'], TEETH: [string, string] = ['Kermack, 1956', 'https://www.scilit.com/publications/b80cbf3444c34410898e47d590a2f159'], RAIN: [string, string] = ['Gulbranson and others, 2022', 'https://par.nsf.gov/servlets/purl/10506568'], LEAF: [string, string] = ['Gastaldo and others, 2020', 'https://doi.org/10.1038/s41467-020-15243-7'];
const fossil = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'fossil', source, ...(about ? { about } : {}) }), likely = (text: string, source: [string, string], about?: string): Truth => ({ text, evidence: 'inferred', source, ...(about ? { about } : {}) }), guess = (text: string, about?: string): Truth => ({ text, evidence: 'guess', ...(about ? { about } : {}) });

export type Vale = 'inostrancevia';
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
  { text: 'It lies about 13 meters below the layer that marks the great dying. The last <i>Daptocephalus</i> here lies one meter above it.', evidence: 'fossil', source: BED },
  { text: 'That you starved, that the two of you lay down at the same pool, and that a flood covered you, is our guess.', evidence: 'guess' },
];
export const KAROO_REMAINS: Record<Vale, { name: string; note: Note }> = { inostrancevia: { name: 'Inostrancevia', note: { text: 'Your skull, your backbone as far as the hips, parts of your ribs, your shoulders and breastbone, one thigh bone in its place, and loose bones of an arm and a leg. Your tail and your feet are missing.', evidence: 'fossil', source: BED } } };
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
  fossil('<i>Daptocephalus</i> was among the last large plant eaters here, and disappears just above you in the rock.', BED, 'daptocephalus'),
  guess('That you followed the last one through a whole night, and that it turned on you at a pool.', 'daptocephalus'),
  fossil('<i>Moschorhinus</i> lived beside you, and its kind was still here after the great dying.', KAMM, 'moschorhinus'),
  guess('That it came to your kill, and ran from you.', 'moschorhinus'),
  likely('That the land dried out. Some researchers read falling water, sudden floods and blown dust from these rocks.', BED),
  likely('Others disagree. They find no sign that the whole region dried up, and call that idea premature.', RAIN),
  likely('That trees and horsetails still stood by the river. Their leaves lie in the rocks between the two skeletons of your kind, and a few are known from after the dying.', LEAF),
  guess('That the plain was as bare as this, and how fast it all went. In the game it takes one life. In truth it took many thousands of years.'),
  guess('The silence. There were no birds yet, and no insect that lived here is known to have sung.'),
  guess('Your colors, your bare skin, your speed, and your end.'),
] };
