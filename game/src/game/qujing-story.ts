import * as THREE from 'three/webgpu';
import { valve } from '../world/ohio.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { bony, jawbone, only } from '../creature/known.ts';
import { rng } from '../core/noise.ts';
import { MEGA_JOINING, MEGA_NOTES, MEGA_REMAINS, MEGA_RESTING, MEGA_TRUTH, megaDate, megaEpoch, DUNYU_NOTES, DUNYU_REMAINS, DUNYU_RESTING, DUNYU_TRUTH, dunyuDate, dunyuEpoch, JOINING, QUJING_NOTES, QUJING_PLACE, QUJING_REMAINS, QUJING_TRUTH, qujingDate, qujingEpoch, RESTING } from '../data/qujing-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';

/** How far back the armour ends, as a place along a body of length 1 with its head at +0.5: here the animal comes apart. */
export const PARTED = 0.086;
/** Where the head shield of Dunyu ends, horns and all. */
export const SHIELD = 0.155;
/** The words of the ending at Qujing. */
export const QUJING_STORY: Story = {
  heading: 2.2, first: 'Something has given way. A bank of limy mud is on the move.', flow: 'It slides over everything in its path.', epoch: qujingEpoch, dateText: qujingDate, remains: QUJING_REMAINS, notes: QUJING_NOTES, place: QUJING_PLACE, source: ['A 2026 study of the setting', 'https://doi.org/10.3389/fevo.2026.1860860'],
  fine: 'Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.', resting: { long: 17, words: RESTING }, joining: JOINING, truth: QUJING_TRUTH,
  told: (_, life) => `You had ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and won corals of your own.`,
  each: { dunyu: { remains: { dunyu: DUNYU_REMAINS }, epoch: dunyuEpoch, dateText: dunyuDate, notes: DUNYU_NOTES, measure: (cm) => `The head shield of a fish about ${cm} cm long`, joining: undefined, truth: DUNYU_TRUTH, resting: { long: 15, words: DUNYU_RESTING }, told: (_, life) => `You glided over ${life.eaten} bits of food, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and found your kind across the channel.` },
    megamastax: { remains: { megamastax: MEGA_REMAINS }, epoch: megaEpoch, dateText: megaDate, notes: MEGA_NOTES, measure: (cm) => `Jaw, head and part of the body of a fish about ${cm} cm long`, joining: MEGA_JOINING, truth: MEGA_TRUTH, resting: { long: 16, words: MEGA_RESTING }, told: (_, life) => `You swallowed ${life.eaten} meals, died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here, and won the channel from your own kind.` } },
};
/** Muddy limestone in the hills of Yunnan. The fish lies on its side, broken in two behind the armour. */
const ENTELOGNATHUS_ROCK: Rock = {
  drawn: { entelognathus: 9.4 }, sideways: new Set(['entelognathus']), soft: new Set(), relief: { entelognathus: 0.5 },
  face: [[0.25, 0.235, 0.2], [0.41, 0.385, 0.325]], edge: [[0.15, 0.14, 0.12], [0.44, 0.41, 0.34]], stain: [0.36, 0.22, 0.11], film: [[0.045, 0.026, 0.015], [0.5, 0.36, 0.2]], shine: 0.04, floor: [[0.16, 0.12, 0.085], [0.4, 0.33, 0.24]], hills: true, rise: 0.75, halo: 0.12, join: -PARTED * 9.4 + 0.1,
  turns: true,
  press(scene, { id }, size) {
    // Only bone and scales: the fins have rotted away. It lies on its side, seen from +x, with its head on the left.
    const fish = qujingFlock(id, 1, 2.6); bony(fish); fish.room = 0; fish.set(0, { x: 0, y: 0.1, z: 0.1 }, size, 0, -0.03, 0, 0, 0.28); scene.add(fish.mesh);
    // Shells of the bay floor, at the same scale.
    const m = new THREE.MeshStandardNodeMaterial({ color: 0xc9b48c, roughness: 0.7, side: THREE.DoubleSide }), g = valve(), rand = rng(23), k = size / 21;
    for (let i = 0; i < 22; i++) { const o = new THREE.Mesh(g, m), a = rand() * 6.28, up = rand() < 0.5 ? 1 : -1; o.position.set(-3, up * (2 + rand() * 3.4), (rand() - 0.5) * 12.5); o.rotation.set(a, 0, Math.PI / 2 + (rand() - 0.5) * 0.4, 'ZXY'); o.scale.setScalar(1.6 * k * (0.5 + rand() * 0.7)); scene.add(o); }
  },
};
/** Dunyu lies flat, seen from above, and of the whole fish only the shield is there. */
const DUNYU_ROCK: Rock = {
  ...ENTELOGNATHUS_ROCK, join: undefined, lean: 0.85, drawn: { dunyu: 13.5 }, sideways: new Set(), relief: { dunyu: 0.75 },
  press(scene, { id }, size) {
    const fish = qujingFlock(id, 1, 2.6); bony(fish); fish.room = 0; const turn = Math.PI - 0.35, off = size * 0.29; fish.set(0, { x: -Math.sin(turn) * off, y: 0.2, z: -Math.cos(turn) * off }, size, turn, 0, 0, 0, 0); scene.add(fish.mesh);
    const m = new THREE.MeshStandardNodeMaterial({ color: 0xc9b48c, roughness: 0.7, side: THREE.DoubleSide }), g = valve(), rand = rng(41), k = size / 19; for (let i = 0; i < 18; i++) { const o = new THREE.Mesh(g, m), a = rand() * 6.28, r = 4 + rand() * 2.4; o.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); o.rotation.set((rand() - 0.5) * 0.4, rand() * 6.28, (rand() - 0.5) * 0.4); o.scale.setScalar(1.5 * k * (0.5 + rand() * 0.7)); scene.add(o); }
  },
};
/** Megamastax: the jaw came to light first, and the head with the front of the body years later, from another place in the rock. */
const MEGAMASTAX_ROCK: Rock = {
  ...ENTELOGNATHUS_ROCK, drawn: { megamastax: 12 }, sideways: new Set(['megamastax']), relief: { megamastax: 0.6 }, join: -1.9,
  press(scene, { id }, size) {
    // Seen from +x, so that what lies further along z is further to the left.
    const jaw = jawbone(qujingFlock(id, 1, 2.6), true), head = only(jawbone(bony(qujingFlock(id, 1, 2.6)), false), (c, g) => { const at = g.attributes.position, y = at.getY(c[0]); return at.getZ(c[0]) > 0.012 + 0.022 * Math.sin(y * 95) + 0.014 * Math.sin(y * 210 + 1); } /* torn off, not cut */); jaw.room = head.room = 0; jaw.set(0, { x: 0, y: 0.35, z: -1.3 }, size, 0, -0.2, 0, 0, 0); head.set(0, { x: 0, y: 0.1, z: -4.4 }, size, 0, 0.05, 0, 0, 0); scene.add(jaw.mesh, head.mesh);
    const m = new THREE.MeshStandardNodeMaterial({ color: 0xc9b48c, roughness: 0.7, side: THREE.DoubleSide }), g = valve(), rand = rng(67); for (let i = 0; i < 16; i++) { const o = new THREE.Mesh(g, m), a = rand() * 6.28, up = rand() < 0.5 ? 1 : -1; o.position.set(-3, up * (2.1 + rand() * 3.2), (rand() - 0.5) * 12); o.rotation.set(a, 0, Math.PI / 2 + (rand() - 0.5) * 0.4, 'ZXY'); o.scale.setScalar(0.42 * (0.5 + rand() * 0.7)); scene.add(o); }
  },
};
export const kuanti = (id: string): Rock => (id === 'megamastax' ? MEGAMASTAX_ROCK : id === 'dunyu' ? DUNYU_ROCK : ENTELOGNATHUS_ROCK);
