import type { Fact } from './olenoides.ts';

/** The two swimmers: the numbers their models and lives are built from. Lengths are cm. */
const ROM = 'https://burgess-shale.rom.on.ca/fossils/pikaia-gracilens/';
const CARON = 'https://doi.org/10.1111/j.1469-185X.2012.00220.x', MUSSINI = 'https://doi.org/10.1016/j.cub.2024.05.026';
const WIKI = 'https://en.wikipedia.org/wiki/Anomalocaris', PREY = 'https://doi.org/10.1098/rspb.2023.0638', TAIL = 'https://doi.org/10.1093/icb/icy014';

export const PIKAIA = {
  length: { value: 5.5, evidence: 'fossil', source: ROM } as Fact<number>,
  heightToWidth: { value: 2, evidence: 'fossil', source: 'https://en.wikipedia.org/wiki/Pikaia' } as Fact<number>,
  myomeres: { value: 100, evidence: 'fossil', source: CARON } as Fact<number>,
  appendagePairs: { value: 9, evidence: 'fossil', source: CARON } as Fact<number>, // at least nine; probably linked to the gills
  eyes: { value: 0, evidence: 'fossil', source: CARON } as Fact<number>,
  nerveCordOnTop: { value: true, evidence: 'inferred', source: MUSSINI } as Fact<boolean>, // the 2024 study turned the animal over
  cruise: { value: 4.4, evidence: 'guess', source: 'Chosen for play' } as Fact<number>, // cm/s
  dart: { value: 8.5, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
};

export const ANOMALOCARIS = {
  length: { value: 36, evidence: 'inferred', source: WIKI } as Fact<number>, // 34 to 38 without front limbs and tail fan
  flapPairs: { value: 13, evidence: 'fossil', source: WIKI } as Fact<number>,
  neckFlapPairs: { value: 3, evidence: 'fossil', source: WIKI } as Fact<number>,
  limbSegments: { value: 14, evidence: 'fossil', source: WIKI } as Fact<number>,
  tailBladePairs: { value: 3, evidence: 'fossil', source: WIKI } as Fact<number>,
  eyeWidth: { value: 3, evidence: 'fossil', source: WIKI } as Fact<number>,
  limbsStretchedForSpeed: { value: true, evidence: 'inferred', source: PREY } as Fact<boolean>,
  tailForTurning: { value: true, evidence: 'inferred', source: TAIL } as Fact<boolean>,
  cruise: { value: 24, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
  dash: { value: 60, evidence: 'guess', source: 'Chosen for play' } as Fact<number>,
};
