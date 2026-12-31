import type { Note } from './creatures.ts';
import type { Truth } from './qujing-burial.ts';
import { clamp, smooth } from '../core/noise.ts';

/** What the shale under the Upper Iowa River teaches, and the years between the crater and today. No graphics here. */
const TEETH: [string, string] = ['Liu and others, 2017', 'https://doi.org/10.1017/jpa.2016.155'], SCORPION: [string, string] = ['Lamsdell and others, 2015', 'https://doi.org/10.1186/s12862-015-0443-9'], BASIN: [string, string] = ['French and others, 2018', 'https://doi.org/10.1130/B31925.1'], SHALE: [string, string] = ['Briggs and others, 2018', 'https://doi.org/10.1144/jgs2018-101'], SCOTTISH: [string, string] = ['Aldridge and others, 1993', 'https://doi.org/10.1098/rstb.1993.0082'];
export const IOWA_AGE = 464e6;
const count = (part: number): string => (part >= 0.95 ? 'Today' : part >= 0.8 ? '2005' : `${Math.max(1, Math.round((IOWA_AGE * (1 - smooth(0, 0.82, clamp(part)))) / 1e6))} million years ago`);
export const iowaDate = count;
const LATER: [number, string][] = [[0.32, 'Mud fills the crater, layer on thin layer. Nothing digs in it, as nothing can breathe down there.'], [0.5, 'The sea rises and falls. Sandstone covers the crater, and it is forgotten.'], [0.66, 'A river cuts down into the old rock, and a small town, Decorah, grows up beside it.'], [0.8, 'Geologists find strange fossils in dark shale under the bed of the Upper Iowa River.'], [0.9, 'In 2010 part of the river is dammed for a while, and the shale is dug out in blocks, to be split in a laboratory.']];
const told = (first: [number, string][]) => (part: number): string => [...first, ...LATER].filter(([at]) => at <= part).pop()![1];
export const iowaEpoch = told([[0, 'You lie in black mud on the floor of the crater.'], [0.14, 'Your body rots away, and your 15 toothed parts settle on top of each other. They are made of the same mineral as your bones.']]);
export const skinEpoch = told([[0, 'What is left of your skin lies in black mud on the floor of the crater.'], [0.14, 'It has come apart into plates and limbs. But hardly anything eats it here, so even fine hairs last.']]);

/** Before the mud, by the share of that time that has passed. */
export const SUNK: [number, string][] = [[0, 'You have grown old. One day your tail beats slower, and then it stops.'], [0.26, 'You sink over the edge, down the wall that you hunted along.'], [0.52, 'Through the haze, and into the dark. Nothing follows you here.'], [0.8, 'The bottom. It is quite still.']];
export const DROPPED: [number, string][] = [[0, 'One last time your skin splits, and you climb out of it.'], [0.22, 'You leave. But we stay with your old skin, because the current has got hold of it.'], [0.46, 'It slides over the edge and tumbles down the wall.'], [0.74, 'Through the haze, and into the dark. No one who breathes comes here.']];

const HOW: Note[] = [
  { text: 'The mud of the crater had no oxygen in it, and perhaps the water above it had none either. That kept scavengers away, so even soft parts last in this shale.', evidence: 'inferred', source: SHALE },
  { text: 'The crater is 5.6 km across. It was hidden under a town and its river until drill holes and measurements from the air gave it away.', evidence: 'inferred', source: BASIN },
  { text: 'That mud stirred up by a storm covered you is our guess.', evidence: 'guess' },
];
export const IOWA_NOTES: Note[] = [{ text: 'It looks like a little heap of combs, and it is all that is left of you. Sets like this, with every part still together, are rare. Mostly the parts lie scattered.', evidence: 'fossil', source: TEETH }, ...HOW];
export const SKIN_NOTES: Note[] = [{ text: 'It is a fossil of you, and it was never you. Many of the pieces found here are thought to be shed skins. More than 150 pieces are known, and no whole animal.', evidence: 'inferred', source: SCORPION }, ...HOW];
export const IOWA_REMAINS: Record<string, { name: string; note: Note }> = {
  iowagnathus: { name: 'Iowagnathus grandis', note: { text: 'Your 15 toothed parts, up to about 3 cm long together. For a conodont that is huge.', evidence: 'fossil', source: TEETH } },
  pentecopterus: { name: 'Pentecopterus decorahensis', note: { text: 'Plates of the back, spiny limbs and a paddle. The skin is so well kept that it can be lifted off the rock and put under a microscope.', evidence: 'fossil', source: SCORPION } },
};
export const IOWA_PLACE = 'The rock is Winneshiek Shale from Decorah in Iowa. It lies below the river, and can only be reached when the water is held back.';
export const IOWA_SOURCE: [string, string] = ['Briggs and others, 2018', 'https://doi.org/10.1144/jgs2018-101'];
export const IOWA_TRUTH: Truth[] = [
  { text: 'Your 15 toothed parts, and how they lay together. Nothing else of you has ever been found.', evidence: 'fossil', source: TEETH, about: 'iowagnathus' },
  { text: 'Your body: big eyes, blocks of muscle, and a tail fin. We borrowed them from small conodonts from Scotland that were found with their bodies.', evidence: 'inferred', source: SCOTTISH },
  { text: 'Your length. It is scaled up from your teeth, and the study says that you may have been longer than half a metre.', evidence: 'inferred', source: TEETH },
  { text: 'That something ate animals like you. Some droppings in this shale hold conodont parts. Whose droppings they are, nobody knows.', evidence: 'fossil', source: SHALE },
  { text: 'That the bottom had no oxygen. How far up the bad water reached, and that a haze lay on top of it, is made up.', evidence: 'inferred', source: SHALE },
  { text: 'That you dived into the dark with one breath to hunt and to hide, and that a giant <i>Pentecopterus</i> followed you there.', evidence: 'guess', about: 'pentecopterus' },
  { text: 'The steep walls and the piles of rock. The crater was deep, but its edge has worn away, and no one has seen its walls.', evidence: 'inferred', source: BASIN },
  { text: 'Your colours, your speed, and what you ate at each size.', evidence: 'guess' },
];
export const SKIN_TRUTH: Truth[] = [
  { text: 'Your spiny front limbs, your paddles, the rings of your body and your tail spike. All of them are known, but only in pieces.', evidence: 'fossil', source: SCORPION, about: 'pentecopterus' },
  { text: 'The top of your head, with your eyes on it. It has never been found, so we borrowed it from relatives.', evidence: 'guess' },
  { text: 'That your limbs changed as you grew. In the young they all looked much alike, and in the grown the front ones were made for grasping. Two young ones, 10 to 15 cm long, were found. What happened in between is our guess.', evidence: 'fossil', source: SCORPION },
  { text: 'Your length. Most grown ones were 75 to 100 cm long. The giant of 1.7 m is scaled up from plates of its back.', evidence: 'inferred', source: SCORPION },
  { text: 'That you ate conodonts. Some droppings here hold their parts, and you were the largest hunter known from the crater. But nobody can tell whose droppings they are.', evidence: 'inferred', source: SHALE, about: 'iowagnathus' },
  { text: 'That you raked threads, sprang from ledges, and dragged a giant conodont up into the light.', evidence: 'guess' },
  { text: 'When you were described in 2015, you were the oldest sea scorpion known. A piece from Morocco, described in 2025, is older.', evidence: 'fossil', source: ['Van Roy and others, 2025', 'https://doi.org/10.1098/rspb.2025.2061'] },
  { text: 'Your colours, your speed, and how often you shed your skin.', evidence: 'guess' },
];
