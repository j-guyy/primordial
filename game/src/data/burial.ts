import type { Note } from './creatures.ts';

const ROM = (slug: string): [string, string] => ['Royal Ontario Museum', `https://burgess-shale.rom.on.ca/${slug}`];
const LAYERS: [string, string] = ['Mángano and others, 2019', 'https://doi.org/10.1098/rsos.172074'];

/** What the open rock teaches: the same for every animal, then what is special about each. */
export const BURIAL_NOTES: Note[] = [
  { text: 'You were buried by a fast, dense flow of fine mud. Single layers are mostly a few centimetres thick today, after being squashed; some reach about 10 cm. Whether the mud came off a steep cliff or down a gentler slope is still argued about.', evidence: 'inferred', source: LAYERS },
  { text: 'Still argued about: how far the mud carried you. The museum that studies these fossils says that most animals lived close to where they were buried.', evidence: 'inferred', source: ROM('science/the-burgess-shale/the-fossils/the-walcott-quarry-community/') },
  { text: 'In a 2021 experiment, worms tumbled in a tank of muddy water stayed whole for so long that a real flow could have carried them 20 km or more. If so, animals from different places may lie side by side.', evidence: 'inferred', source: ['Bath Enright and others, 2021', 'https://doi.org/10.1038/s43247-021-00176-w'] },
  { text: 'Soft parts survived because the mud was fine and held little oxygen. What is left is mostly a thin film of carbon that shines when you tilt the rock.', evidence: 'fossil', source: ROM('science/the-burgess-shale/geological-background/transforming-the-dead-organisms-into-fossils/') },
  { text: 'A fossil is a weak spot, so shale tends to split right through it. That is why there are two halves, each with its own print.', evidence: 'fossil', source: ROM('science/the-burgess-shale/geological-background/turning-a-mudstone-into-a-shale/') },
];
export const REMAINS: Record<string, { name: string; note: Note }> = {
  olenoides: { name: 'Olenoides serratus', note: { text: 'Most trilobite fossils are only shells. This rock also kept legs, feelers and gills, which is how we know how Olenoides walked.', evidence: 'fossil', source: ROM('fossils/olenoides-serratus/') } },
  pikaia: { name: 'Pikaia gracilens', note: { text: 'An animal this soft almost never becomes a fossil. The muscle blocks and gut in 114 specimens like yours are how we know it is a relative of ours.', evidence: 'fossil', source: ['Conway Morris and Caron, 2012', 'https://doi.org/10.1111/j.1469-185X.2012.00220.x'] } },
  anomalocaris: { name: 'Anomalocaris canadensis', note: { text: 'Whole bodies like yours are very rare. Loose limbs and mouthparts are far more common, and the most complete one known was only found in 1991.', evidence: 'fossil', source: ROM('history/discoveries/') } },
};
export const PLACE = 'The small animals around you are <i>Marrella</i>, among the first fossils Charles Walcott found here in 1909. The ridge is in Yoho National Park, Canada. It is protected, and you can only go there on a guided hike.';
export const PLACE_SOURCE: [string, string] = ['Parks Canada', 'https://parks.canada.ca/pn-np/bc/yoho/activ/burgess/walcott'];
