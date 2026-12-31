import { bertie } from '../creature/bertie.ts';
import { KnownScorpion } from '../creature/known-scorpion.ts';
import type { ScorpionBody } from '../creature/scorpions.ts';
import { rng } from '../core/noise.ts';
import { BERTIE_NOTES, BERTIE_PLACE, BERTIE_REMAINS, BERTIE_TRUTH, bertieDate, bertieEpoch, SHED } from '../data/bertie-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import { REST } from './eurypterus-life.ts';

/** The words of the ending in the lagoon: what turns to stone is a skin, and not the animal. */
export const BERTIE_STORY: Story = {
  heading: 2.2, first: 'A storm is coming in over the lagoon.', flow: 'It stirs up the lime mud from one shore to the other.', under: 'Mud rains down on the empty skins.', storm: true, epoch: bertieEpoch, dateText: bertieDate, remains: BERTIE_REMAINS, notes: BERTIE_NOTES, place: BERTIE_PLACE, source: ['The study that counted the skins', 'https://webcentral.uc.edu/eprof/media/attachment/eprofmediafile_2500.pdf'],
  fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.', resting: { long: REST, words: SHED }, truth: BERTIE_TRUTH, measure: (cm) => `An empty skin, ${cm} cm long`,
  told: (_, life) => `You had ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and lived through the night of the great gathering.`,
};
/** Fine grey dolomite with dark films in it. */
export const DOLOMITE: Rock = {
  drawn: { eurypterus: 9.6 }, sideways: new Set(), soft: new Set(), relief: { eurypterus: 0.36 }, face: [[0.27, 0.262, 0.235], [0.42, 0.405, 0.36]], edge: [[0.17, 0.165, 0.15], [0.46, 0.44, 0.39]], stain: [0.4, 0.3, 0.17], film: [[0.035, 0.024, 0.016], [0.3, 0.2, 0.115]], shine: 0.06, floor: [[0.13, 0.125, 0.11], [0.38, 0.36, 0.31]], hills: true, rise: 0.55, halo: 0.1, turns: true,
  press(scene, { id }, size) {
    const kind = bertie(id as 'eurypterus', 6, 2), rand = rng(8), one = kind.animal() as ScorpionBody; kind.troupe.room = 0; const lay = (i: number, x: number, z: number, yaw: number, length: number) => { Object.assign(one, { length, dead: true }); one.place(x, 0.3, z, yaw); one.pitch = 0; one.update(1 / 60); kind.troupe.show(i, one.pose); };
    lay(0, 0.1, 0.1, Math.PI + 0.42, size); /* the others only show at the rim of the slab */ [[-5.6, -3.1], [5.5, 3.3], [5.3, -3.6], [-5.4, 3.8], [0.6, -6.4]].forEach(([x, z], i) => lay(i + 1, x, z, Math.PI + 0.42 + (rand() - 0.5) * 0.8 + (i % 2 ? Math.PI : 0), size * (0.62 + rand() * 0.2))); scene.add(kind.troupe.mesh);
  },
  known: (_id, high) => new KnownScorpion(high ? 2 : 1.3),
};
