import * as THREE from 'three/webgpu';
import { rng } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { Limbed, LimbedHide } from '../creature/greenland-limbed.ts';
import { KnownFlesh } from '../creature/known-flesh.ts';
import { Pieces } from '../creature/pieces.ts';
import { GREENLAND_NOTES, GREENLAND_PLACE, GREENLAND_PROOF, GREENLAND_REMAINS, GREENLAND_TRUTH, greenlandDate, greenlandEpoch, LYING, type River } from '../data/greenland-burial.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';
import type { P3 } from '../creature/kit.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import type { Life } from './life.ts';

const times = (life: Life) => `You had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here`, metres = (cm: number) => (cm >= 100 ? `${(cm / 100).toFixed(1).replace(/\.0$/, '')} m` : `${cm} cm`);
const told = (who: River, end: string): Partial<Story> => ({ epoch: greenlandEpoch(who), dateText: greenlandDate(who), notes: GREENLAND_NOTES[who], place: GREENLAND_PLACE[who], source: GREENLAND_PROOF[who], resting: { long: who === 'acanthostega' ? 24 : 21, words: LYING[who] }, truth: GREENLAND_TRUTH[who], told: (_, life) => `${times(life)}${life.legacy ? `, and ${end}` : ''}.` });
/** The words of the three endings on the river plain. The same flood ends them all, but it finds something else each time. */
export const GREENLAND_STORY: Story = {
  heading: 1.4, first: 'It has rained in the hills. The river is rising.', flow: 'Brown water spreads over the plain.', under: 'Silt settles on what is left of you.', storm: true, mud: [[0.12, 0.066, 0.042], [0.27, 0.165, 0.105]], remains: GREENLAND_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.', ...(told('ichthyostega', 'left the hunter of your whole life stranded on the mud') as Pick<Story, 'epoch' | 'dateText' | 'notes' | 'place' | 'source' | 'told' | 'truth'>),
  measure: (cm) => `In pieces, from an animal about ${metres(cm)} long`,
  each: {
    ichthyostega: {},
    acanthostega: { ...told('acanthostega', 'got through the last pool with a great hunter in it'), under: 'Silt settles over the whole school.', measure: (cm) => `About ${cm} cm long, one of a whole school` },
    eusthenodon: { ...told('eusthenodon', 'hunted as nothing else in this river could'), under: 'Silt settles over your skull.', measure: (cm) => `A skull about ${Math.round(cm * 0.27)} cm long, from a fish of about ${metres(cm)}` },
  },
};

/** Makes a head of flesh look like a skull, for the rock only: grooves where its bones meet. The eyes are left out by `socket`. */
const grooved = (P: Pieces, neck: number, wide: number): void => {
  const p = P.herd.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, line = (d: number) => Math.exp(-((d / 0.0023) ** 2)), long = 0.5 - neck;
  for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), z = p.getZ(i), t = (z - neck) / long; if (t < 0 || p.getY(i) < 0) continue; const g = Math.max(line(x), line(x - wide * (1 - 0.5 * t * t)), x < wide ? Math.max(line(z - neck - long * (0.2 + x * 1.5)), line(z - neck - long * (0.62 - x * 2))) : line(z - neck - long * (0.36 + x))); p.setY(i, p.getY(i) - 0.0036 * g); }
  p.needsUpdate = true;
};
/** Leaves an eye out of a skin, so that its socket is empty. */
const socket = (at: P3, r: number) => (p: P3): boolean => Math.hypot(Math.abs(p[0]) - at[0], p[1] - at[1], p[2] - at[2]) > r;
/** The ribs of Ichthyostega: broad blades that overlap, along a row of vertebrae. */
const ribs = (long: number, wide: number): THREE.Group => {
  const g = new THREE.Group(), bone = new THREE.MeshStandardNodeMaterial({ color: 0x9a8560, roughness: 0.8, side: THREE.DoubleSide }), n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), z = (0.5 - t) * long, w = wide * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.1))), back = new THREE.Mesh(new THREE.SphereGeometry(long * 0.052, 12, 8), bone); back.position.set(0, 0.42, z); back.scale.set(1.25, 0.9, 0.95); g.add(back);
    for (const q of [-1, 1]) {
      const at: number[] = [], index: number[] = [], M = 14, K = 6; for (let a = 0; a <= M; a++) for (let b = 0; b <= K; b++) { const u = a / M, v = b / K - 0.5, broad = long * (0.045 + 0.105 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8) * (1 - 0.6 * u ** 4); at.push(q * (0.1 + w * Math.sin(u * 1.35) / Math.sin(1.35)), 0.36 - 0.5 * u * u + (0.5 - 2 * v * v) * 0.1 - v * 0.16, z - u * u * long * 0.17 - u * long * 0.05 + v * broad); }
      for (let a = 0; a < M; a++) for (let b = 0; b < K; b++) { const o = a * (K + 1) + b; index.push(o, o + 1, o + K + 1, o + 1, o + K + 2, o + K + 1); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); m.setIndex(index); m.computeVertexNormals(); g.add(new THREE.Mesh(m, bone));
    }
  }
  return g;
};

/** Dark red siltstone of the Britta Dal Formation, on a bare mountain above a fjord. */
export const SILTSTONE: Rock = {
  drawn: { ichthyostega: 11.4, acanthostega: 6.4, eusthenodon: 25 }, sideways: new Set(), soft: new Set(), relief: { ichthyostega: 0.55, acanthostega: 0.5, eusthenodon: 0.55 }, face: [[0.15, 0.066, 0.046], [0.29, 0.145, 0.1]], edge: [[0.085, 0.036, 0.027], [0.3, 0.15, 0.105]], stain: [0.24, 0.2, 0.15], film: [[0.075, 0.05, 0.036], [0.62, 0.5, 0.36]], shine: 0.02, floor: [[0.085, 0.042, 0.032], [0.25, 0.135, 0.098]], hills: false, turns: true, halo: 0.16,
  press(scene, { id }, size) {
    const flat = () => 0;
    if (id === 'eusthenodon') { // the skull alone, seen from above
      const h = new FishHide('eusthenodon', 2.6), E = h.plan.eye, bare = socket([h.plan.wide(E.z) * Math.sqrt(1 - E.high ** 2) * 0.93, h.plan.mid(E.z) + h.plan.up(E.z) * E.high * 0.93, E.z], E.r * 1.04), f = new Fish(h, 'eusthenodon'), P = new Pieces(h, FISH.eusthenodon, [['head', 'jaw']], (p) => p[2] > 0.226 && bare(p)); f.stance.length = size; f.update(1 / 60, { speed: 0 }); f.stance.place.set(0, 0, 0); f.stance.aim.setFromEuler(new THREE.Euler(0, 0, 0)); const m = P.middle(0, f.stance), c = size * 0.13; P.show(0, f.stance, { x: -m.x + Math.sin(2.55) * -c, y: 0, z: -m.z - Math.cos(2.55) * c, yaw: 2.55 }, 0); grooved(P, 0.226, 0.03); scene.add(P.herd.mesh); return;
    }
    if (id === 'acanthostega') { // one of many, packed like sardines in a tin
      const h = new LimbedHide(id, 'half', 1.5), herd = new Herd(h, 13, COAT[id]), r = rng(12); herd.room = 0; const spots: [number, number, number, number][] = [[0.1, 0.1, 0.45, 1], [-3.1, 0.6, 0.62, 0.95], [3.2, -0.3, 0.2, 1.02], [-4.6, -4, 3.5, 0.9], [4.6, 4.4, 3.4, 0.96], [-1.6, 4.9, 1.7, 0.9], [2.2, -5.2, 1.35, 1], [6.3, -3.6, 0.9, 0.9], [-1.5, -1.9, 1.05, 0.92], [1.7, 2.1, 0.95, 0.88], [-5.7, 2.6, 2.3, 0.9], [-2.6, -5.3, 5.2, 0.94], [5.6, 0.9, 2.5, 0.9]];
      spots.forEach(([x, z, yaw, big], i) => { const a = new Limbed(h, id); a.stance.length = size * big; Object.assign(a, { x, z, yaw: yaw + 0.2 }); for (let k = 0; k < 40 + i * 3; k++) a.update(1 / 30, { speed: 0.1 + r() * 0.2, land: 0, turn: (i % 2 ? 0.8 : -0.8) * (i ? 1 : 0.35), jaw: 0 }, () => -99); a.stance.place.set(x, i ? -0.5 - i * 0.16 : 0.4, z); a.stance.aim.setFromEuler(new THREE.Euler(0, yaw + 0.2, 0)); herd.show(i, a.stance, 0); }); scene.add(herd.mesh); return;
    }
    // Skull, jaw, ribs and a hind foot, lying apart. There are no hands among them, because none has been found.
    const h = new LimbedHide('ichthyostega', 'grown', 2), E = h.plan.eye, bare = socket([E.x * 1.02, h.plan.mid(E.z) + h.plan.up(E.z) * 0.86 - E.r * 0.12, E.z], E.r * 1.03), a = new Limbed(h, 'ichthyostega'), P = new Pieces(h, COAT.ichthyostega, [['neck'], ['jaw'], ['legL2'], ['tail2', 'tail1', 'tail3'], ['armR0', 'armR1']], (p) => p[2] > -0.34 && bare(p)); a.stance.length = size; for (let k = 0; k < 40; k++) a.update(1 / 30, { speed: 0, land: 1 }, flat); a.stance.place.set(0, 0, 0); a.stance.aim.identity();
    const lay: [number, number, number, number, number][] = [[-2.2, -1.2, 0.5, 3.75, 0], [2.6, -3.1, 0.3, 1.1, 0], [-3.4, 3.4, 0.4, 0.7, 0], [5.1, -0.6, 0, 4.6, 1.5], [-0.4, 4.4, 0.4, 1.9, 0]]; lay.forEach(([x, z, y, yaw, roll], i) => { const m = P.middle(i, a.stance); P.show(i, a.stance, { x: x - m.x, y: y - m.y, z: z - m.z, yaw, roll }, 0); }); grooved(P, h.plan.neck, 0.026); scene.add(P.herd.mesh); const side = ribs(4, 1.35); side.position.set(1.7, 0, 1.5); side.rotation.y = 0.35; scene.add(side);
  },
  known: (id, high) => new KnownFlesh(id as River, high),
};
