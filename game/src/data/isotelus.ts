import type { Fact } from './olenoides.ts';

const WIKI = 'https://en.wikipedia.org/wiki/Isotelus';

/** Isotelus maximus: the numbers its model is built from, in cm. */
export const ISOTELUS = {
  // The Huffman Dam specimen, the largest complete one from Ohio.
  length: { value: 37, evidence: 'fossil', source: WIKI } as Fact<number>,
  width: { value: 25.5, evidence: 'fossil', source: WIKI } as Fact<number>,
  thoraxSegments: { value: 8, evidence: 'fossil', source: 'https://www.ordovicianatlas.org/atlas/arthropoda/trilobita/asaphida/asaphidae/isotelus/' } as Fact<number>,
  // At least 26 pairs, about 16 of them under the tail.
  legPairs: { value: { head: 3, thorax: 8, tail: 15 }, evidence: 'fossil', source: WIKI } as Fact<{ head: number; thorax: number; tail: number }>,
  longGenalSpines: { value: true, evidence: 'fossil', source: WIKI } as Fact<boolean>,
  // For the model at its own size of 7.2; a full-grown animal comes out at about 12 cm/s.
  walkSpeed: { value: 6.6, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
  colour: { value: 'ochre with two dark strips, dark spines and a dark patch under each eye', evidence: 'inferred', source: WIKI } as Fact<string>,
};
