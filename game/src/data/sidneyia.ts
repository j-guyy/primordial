import type { Fact } from './olenoides.ts';

/** Sidneyia inexpectans: the numbers the model is built from, tagged the same way as Olenoides. */
const ROM = 'https://burgess-shale.rom.on.ca/fossils/sidneyia-inexpectans/';
const WIKI = 'https://en.wikipedia.org/wiki/Sidneyia';
const YUNNAN = 'https://www.app.pan.pl/archive/published/app68/app010802023.pdf'; // S. malongensis, a smaller relative

export const SIDNEYIA = {
  bodyLength: { value: 13, evidence: 'fossil', source: WIKI } as Fact<number>, // reached at least 16 cm
  thoraxSegments: { value: 9, evidence: 'fossil', source: ROM } as Fact<number>,
  abdomenSegments: { value: 3, evidence: 'inferred', source: ROM } as Fact<number>, // some studies count two
  abdomenLengthToWidth: { value: 1.25, evidence: 'fossil', source: YUNNAN } as Fact<number>, // 1.20 to 1.38
  headLegPairs: { value: 3, evidence: 'inferred', source: WIKI } as Fact<number>, // behind one pair of antennae
  gillPairs: { value: [4, 9], evidence: 'inferred', source: WIKI } as Fact<[number, number]>, // counted from the first leg of the head; not settled, as the museum puts the gills on the last five thorax segments
  proportions: { value: 'wide body, short head, narrow abdomen, tail fan', evidence: 'inferred', source: YUNNAN } as Fact<string>,
  walkSpeed: { value: 3.1, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
  burstSpeed: { value: 6.2, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
  colour: { value: 'dusky red-brown', evidence: 'guess', source: 'No pigment is known' } as Fact<string>,
};
