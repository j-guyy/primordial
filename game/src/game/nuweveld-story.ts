import * as THREE from 'three/webgpu';
import { KnownFlesh } from '../creature/known-flesh.ts';
import { NUWEVELD_COAT, NuweveldHide } from '../creature/nuweveld-beasts.ts';
import { Pieces } from '../creature/pieces.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { DIICTODON_LYING, DIICTODON_NOTES, NUWEVELD_PLACE, NUWEVELD_PROOF, NUWEVELD_REMAINS, NUWEVELD_TRUTH, nuweveldDate, nuweveldEpoch } from '../data/nuweveld-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import { backbone, dent, shaft } from './karoo-story.ts';
import type { Life } from './life.ts';

const times = (life: Life) => `You had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here`;
/** The words of the ending in the burrow. */
export const NUWEVELD_STORY: Story = {
  heading: 0, first: 'The river is over its banks. Water finds your door.', flow: 'Silt runs down the tunnel.', under: 'It settles round you, as fine as flour.', storm: true, below: true, mud: [[0.1, 0.075, 0.046], [0.32, 0.25, 0.16]], remains: NUWEVELD_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.',
  epoch: nuweveldEpoch, dateText: nuweveldDate, notes: DIICTODON_NOTES, place: NUWEVELD_PLACE, source: NUWEVELD_PROOF, resting: { long: 26, words: DIICTODON_LYING }, truth: NUWEVELD_TRUTH.diictodon, measure: (cm) => `Curled up, from an animal about ${Math.round(cm)} cm long`, told: (_, life) => `${times(life)}${life.legacy ? ', and carried two young out of a flood' : ''}.`,
};
/** The bones of a curled-up animal, each where the living one holds it. */
function curled(scene: THREE.Scene, size: number): void {
  const h = new NuweveldHide('diictodon', 2), a = new Beast(h), N = h.plan.neck, E = h.plan.eye, P = new Pieces(h, NUWEVELD_COAT.diictodon, [['head', 'neck', 'jaw']], (p) => p[2] > N - 0.01), s = a.stance; dent(P, [[E.at[1], E.at[2], E.r * 1.35], [E.at[1] - 0.002, E.at[2] - 0.045, 0.021], [E.at[1] - 0.012, E.at[2] + 0.034, 0.006]], N); s.length = size; a.put(0, 0, 0, 2.3); for (let k = 0; k < 150; k++) a.update(1 / 30, { speed: 0, land: 1, crouch: 1.05, curl: 1.25, flat: true, at: { x: 0, y: 0, z: 0, yaw: 2.3 } }, () => 0);
  const at = (n: string) => { const v = s.at[h.id(n)].clone().applyQuaternion(s.aim).multiplyScalar(size).add(s.place); return [v.x, v.z] as [number, number]; };
  const all = ['head', 'neck', 'ribs', 'loin', 'hip', 'tail3', 'tail6'].map(at), mid = (k: 0 | 1) => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2, mx = mid(0), mz = mid(1); s.place.x -= mx; s.place.z -= mz - 0.5;
  // The skull lies on its side, where the eye and the wide opening behind it show.
  const n = at('neck'), f = at('head'), b = new Beast(h); b.stance.length = size; for (let k = 0; k < 30; k++) b.update(1 / 30, { speed: 0, land: 1, jaw: 0.12 }, () => 0); b.stance.place.set(0, 0, 0); b.stance.aim.identity(); const m = P.middle(0, b.stance); P.show(0, b.stance, { x: f[0] - m.x, y: 0.4 - m.y, z: f[1] - m.z, yaw: Math.atan2(f[0] - n[0], f[1] - n[1]), roll: Math.PI / 2 }, 0); scene.add(P.herd.mesh);
  scene.add(backbone(['neck', 'chest', 'ribs', 'loin', 'hip', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'].map(at), size * 0.017, size * 0.085, 40, (i, q) => i > 23 || (i * 5 + q) % 11 === 0));
  for (const l of ['armL', 'armR', 'legL', 'legR']) { const [p, q, r] = [0, 1, 2].map((i) => at(l + i)); for (const [u, v, w] of [[p, q, 0.021], [q, r, 0.015]] as [[number, number], [number, number], number][]) { const long = Math.hypot(v[0] - u[0], v[1] - u[1]); if (long > size * 0.02) scene.add(shaft((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, Math.atan2(v[0] - u[0], v[1] - u[1]), long * 0.96, size * w)); } }
}
/** Grey-green and brown mudstone of the Karoo, in steep, dry steps. */
export const NUWEVELD_MUDSTONE: Rock = {
  drawn: { diictodon: 15 }, sideways: new Set(), soft: new Set(), relief: { diictodon: 0.6 }, face: [[0.1, 0.095, 0.07], [0.29, 0.27, 0.2]], edge: [[0.1, 0.07, 0.05], [0.32, 0.28, 0.2]], stain: [0.34, 0.25, 0.16], film: [[0.1, 0.085, 0.07], [0.8, 0.74, 0.62]], shine: 0.02, floor: [[0.13, 0.09, 0.06], [0.38, 0.29, 0.19]], hills: true, dry: true, rise: 0.9, turns: true, halo: 0.16, span: { diictodon: 6 },
  press(scene, _r, size) { curled(scene, size); },
  known: (id, high) => { const h = new NuweveldHide('diictodon', high ? 1.2 : 0.7); return new KnownFlesh(id, high, { art: new Beast(h), coat: NUWEVELD_COAT.diictodon, made: new Float32Array(h.points), step: 0.0085, dot: 0.0018 }); },
};
