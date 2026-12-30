import type { Fact } from './olenoides.ts';

const MEGA = 'https://en.wikipedia.org/wiki/Megalograptus', ATLAS = 'https://www.ordovicianatlas.org/atlas/mollusca/cephalopoda/orthocerida/proteoceratidae/treptoceras/treptoceras-duseri/';

/** Megalograptus williamsae: known from pieces, so its shape follows its better known relative M. ohioensis. Lengths in cm. */
export const MEGALOGRAPTUS = {
  length: { value: 50, evidence: 'inferred', source: MEGA } as Fact<number>,
  /** The spiny pair of front limbs is about this many times as long as the head shield. */
  armToHead: { value: 3.5, evidence: 'fossil', source: MEGA } as Fact<number>,
  widestSegment: { value: 3, evidence: 'fossil', source: MEGA } as Fact<number>,
  bladePairs: { value: 2, evidence: 'fossil', source: MEGA } as Fact<number>,
};
/** Treptoceras duseri, in cm. */
export const TREPTOCERAS = {
  length: { value: 46, evidence: 'fossil', source: ATLAS } as Fact<number>,
  width: { value: 5.5, evidence: 'fossil', source: ATLAS } as Fact<number>,
  bands: { value: 'dark lengthwise lines on a lighter shell', evidence: 'fossil', source: ATLAS } as Fact<string>,
  arms: { value: 10, evidence: 'guess', source: 'Its soft body has never been found' } as Fact<number>,
};
