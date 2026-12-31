import { bertie } from '../creature/bertie.ts';
import { KnownScorpion } from '../creature/known-scorpion.ts';
import type { ScorpionBody } from '../creature/scorpions.ts';
import { rng } from '../core/noise.ts';
import { BERTIE_NOTES, BERTIE_PLACE, BERTIE_REMAINS, BERTIE_TRUTH, bertieDate, bertieEpoch, GIANT_NOTES, GIANT_SHED, GIANT_TRUTH, giantEpoch, POND, POND_NOTES, POND_TRUTH, pondEpoch, SHED } from '../data/bertie-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import { REST as SHELF } from './acutiramus-life.ts';
import { REST } from './eurypterus-life.ts';
import { REST as POND_REST } from './proscorpius-life.ts';
import { parted } from '../creature/loose-claw.ts';

/** The words of the ending in the lagoon: what turns to stone is a skin, and not the animal. */
export const BERTIE_STORY: Story = {
  heading: 2.2, first: 'A storm is coming in over the lagoon.', flow: 'It stirs up the lime mud from one shore to the other.', under: 'Mud rains down on the empty skins.', storm: true, epoch: bertieEpoch, dateText: bertieDate, remains: BERTIE_REMAINS, notes: BERTIE_NOTES, place: BERTIE_PLACE, source: ['The study that counted the skins', 'https://webcentral.uc.edu/eprof/media/attachment/eprofmediafile_2500.pdf'],
  fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.', resting: { long: REST, words: SHED }, truth: BERTIE_TRUTH, measure: (cm) => `An empty skin, ${cm} cm long`,
  told: (_, life) => `You had ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and lived through the night of the great gathering.`,
  each: { acutiramus: { under: 'Mud rains down on your empty skin.', epoch: giantEpoch, notes: GIANT_NOTES, truth: GIANT_TRUTH, resting: { long: SHELF, words: GIANT_SHED }, place: 'The rock is a fine grey dolomite from Passage Gulf, near Utica in New York.', source: ['The study of the biggest sea scorpions', 'https://doi.org/10.1098/rspb.2024.1184'], told: (_, life) => `You had ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and left the shelf before the water did.` },
    proscorpius: { first: 'The flood comes in over the flat.', flow: 'It carries lime mud from all over the lagoon.', under: 'Mud rains down on the pool.', epoch: pondEpoch, notes: POND_NOTES, truth: POND_TRUTH, resting: { long: POND_REST, words: POND }, measure: (cm) => `${cm} cm long`, place: 'The rock is a fine grey dolomite from Passage Gulf, near Utica in New York.', source: ['The study of all known specimens', 'https://doi.org/10.1111/j.1475-4983.2007.00749.x'], told: (_, life) => `You had ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and crossed the open flat to the last pool.` } },
};
/** Fine grey dolomite with dark films in it. */
export const DOLOMITE: Rock = {
  drawn: { eurypterus: 9.6, acutiramus: 10.4, proscorpius: 8.4 }, sideways: new Set(), soft: new Set(), relief: { eurypterus: 0.36, acutiramus: 0.4, proscorpius: 0.5 }, face: [[0.27, 0.262, 0.235], [0.42, 0.405, 0.36]], edge: [[0.17, 0.165, 0.15], [0.46, 0.44, 0.39]], stain: [0.4, 0.3, 0.17], film: [[0.035, 0.024, 0.016], [0.3, 0.2, 0.115]], shine: 0.06, floor: [[0.13, 0.125, 0.11], [0.38, 0.36, 0.31]], hills: true, rise: 0.55, halo: 0.1, turns: true,
  press(scene, { id }, size) {
    if (id === 'proscorpius') { const one = bertie(id, 1, 2), b = one.animal(); one.troupe.room = 0; Object.assign(b, { length: size, dead: true }); b.place(0.2, 0.3, 0.6, Math.PI + 0.5); b.update(1 / 60); one.troupe.show(0, b.pose); scene.add(one.troupe.mesh); return; }
    if (id === 'acutiramus') { const big = bertie(id, 2, 2), b = big.animal() as ScorpionBody; big.troupe.room = 0; Object.assign(b, { length: size, dead: true }); b.place(0.3, 0.3, 0.2, Math.PI + 0.62); b.pitch = 0; b.update(1 / 60); parted(b, big.troupe, 0, 1, 1.5, [-size * 0.1, size * 0.12]); scene.add(big.troupe.mesh); const few = bertie('eurypterus', 3, 1.4), s = few.animal() as ScorpionBody; few.troupe.room = 0; [[-4.4, 2.9, 0.4], [4.6, 1.8, 2.9], [2.6, -4.2, 0.9]].forEach(([x, z, yaw], i) => { Object.assign(s, { length: size * 0.15, dead: true }); s.place(x, 0.2, z, yaw); s.pitch = 0; s.update(1 / 60); few.troupe.show(i, s.pose); }); scene.add(few.troupe.mesh); return; }
    const kind = bertie(id as 'eurypterus', 6, 2), rand = rng(8), one = kind.animal() as ScorpionBody; kind.troupe.room = 0; const lay = (i: number, x: number, z: number, yaw: number, length: number) => { Object.assign(one, { length, dead: true }); one.place(x, 0.3, z, yaw); one.pitch = 0; one.update(1 / 60); kind.troupe.show(i, one.pose); };
    lay(0, 0.1, 0.1, Math.PI + 0.42, size); /* the others only show at the rim of the slab */ [[-5.6, -3.1], [5.5, 3.3], [5.3, -3.6], [-5.4, 3.8], [0.6, -6.4]].forEach(([x, z], i) => lay(i + 1, x, z, Math.PI + 0.42 + (rand() - 0.5) * 0.8 + (i % 2 ? Math.PI : 0), size * (0.62 + rand() * 0.2))); scene.add(kind.troupe.mesh);
  },
  known: (id, high) => new KnownScorpion(high ? 2 : 1.3, id as 'eurypterus'),
};
