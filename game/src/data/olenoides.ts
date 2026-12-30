/**
 * Olenoides serratus: the numbers the model is built from. 1 unit = 1 cm everywhere in the game.
 * Every value is tagged with how sure we are, using the labels from the plan.
 */
export type Evidence = 'fossil' | 'inferred' | 'guess';
export interface Fact<T> { value: T; evidence: Evidence; source: string }

const ROM = 'https://burgess-shale.rom.on.ca/fossils/olenoides-serratus/';
const WIKI = 'https://en.wikipedia.org/wiki/Olenoides';
const LOSSO = 'https://doi.org/10.1186/s12915-025-02335-3';

export const OLENOIDES = {
  bodyLength: { value: 7.2, evidence: 'fossil', source: ROM } as Fact<number>, // adults reach 9 cm
  thoraxSegments: { value: 7, evidence: 'fossil', source: WIKI } as Fact<number>,
  pygidialRings: { value: 6, evidence: 'fossil', source: WIKI } as Fact<number>,
  pygidialSpinePairs: { value: 5, evidence: 'fossil', source: WIKI } as Fact<number>, // four or five
  antennaSegments: { value: 45, evidence: 'fossil', source: WIKI } as Fact<number>, // 40 to 50
  hasCerci: { value: true, evidence: 'fossil', source: WIKI } as Fact<boolean>,
  // Head: a study of 2024, partly on Olenoides, argues for four pairs behind the feelers, not three. Tail: the top of the museum's range of four to six.
  legPairs: { value: { head: 4, thorax: 7, tail: 6 }, evidence: 'inferred', source: 'https://doi.org/10.1111/pala.12723' } as Fact<{ head: number; thorax: number; tail: number }>,
  walksWithBodyRaised: { value: true, evidence: 'inferred', source: LOSSO } as Fact<boolean>,
  digs: { value: true, evidence: 'inferred', source: LOSSO } as Fact<boolean>,
  shortSwims: { value: true, evidence: 'inferred', source: ROM } as Fact<boolean>,
  walkSpeed: { value: 4.2, evidence: 'guess', source: 'Chosen for play' } as Fact<number>, // cm/s
  gait: { value: 'metachronal wave', evidence: 'inferred', source: 'Modelled on living arthropods' } as Fact<string>,
  colour: { value: 'olive brown', evidence: 'guess', source: 'No pigment is known' } as Fact<string>,
};
