import * as THREE from 'three/webgpu';
import { flexiFlock } from '../creature/residents.ts';
import { isotelus } from '../creature/isotelus.ts';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { turning } from '../creature/known-body.ts';
import { Walker } from '../creature/walker.ts';
import { rng } from '../core/noise.ts';
import { OHIO_NOTES, OHIO_PLACE, OHIO_REMAINS, OHIO_SOURCE } from '../data/ohio-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import { plump, ring, scrap, valve } from '../world/ohio.ts';
import type { Story } from './ending.ts';
import { ohioDate, ohioEpoch } from './ohio-years.ts';

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
/** The words of the ending in Ohio. */
export const OHIO_STORY: Story = {
  storm: true, heading: 0, first: 'The light is going. This storm is bigger than any you have known.', flow: 'The waves have churned up the sea floor. Mud is raining down.', under: 'It settles on you faster than you can shake it off.', epoch: ohioEpoch, dateText: ohioDate, remains: OHIO_REMAINS, notes: OHIO_NOTES, place: OHIO_PLACE, source: OHIO_SOURCE,
  fine: 'Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.',
  told: (r, life) => `You ${r.id === 'isotelus' ? `ate ${n(life.eaten, 'worm', 'worms')}` : r.id === 'treptoceras' ? `had ${n(life.eaten, 'meal', 'meals')}` : `made ${n(life.eaten, 'catch', 'catches')}`} and died ${n(life.deaths, 'time', 'times')} on the way here.`,
};

/** A cast of the inside of the shell, 1 long: the walls between the chambers show as grooves, up to the open chamber the animal lived in. */
function cast(): THREE.BufferGeometry {
  const n = 420, live = 0.72, walls = 26, points: THREE.Vector2[] = [], groove = (t: number) => { if (t > live + 0.004) return 0; const at = ((t / live) ** 0.8 * walls) % 1; return Math.exp(-((Math.min(at, 1 - at) / 0.09) ** 2)); };
  for (let i = 0; i <= n; i++) { const t = i / n; points.push(new THREE.Vector2((0.007 + 0.085 * t) * (1 - 0.1 * groove(t)), t - 0.5)); } points.push(new THREE.Vector2(0, 0.49));
  const g = new THREE.LatheGeometry(points, 48), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, k = 0.75 - 0.6 * groove(t) - (t > live ? 0.3 : 0) + 0.12 * Math.sin(t * 37 + p.getX(i) * 60); c.set([0.62 * k, 0.5 * k, 0.34 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.rotateX(Math.PI / 2);
}

const FLAT = { height: () => 0, dig: () => {} }, STILL = { x: 0, z: 0, run: false, swim: false, dig: false };
/** Thin beds of pale limestone and grey shale in a cutting in Ohio, crowded with shells. */
export const CAESAR_CREEK: Rock = {
  drawn: { isotelus: 8.4, treptoceras: 10.4, megalograptus: 8.6 }, sideways: new Set(), soft: new Set(), relief: { isotelus: 0.62, treptoceras: 0.6, megalograptus: 0.16 },
  face: [[0.25, 0.245, 0.225], [0.42, 0.405, 0.36]], edge: [[0.13, 0.135, 0.135], [0.5, 0.475, 0.41]], stain: [0.36, 0.25, 0.14], film: [[0.11, 0.075, 0.048], [0.6, 0.54, 0.43]], films: { treptoceras: [[0.12, 0.075, 0.04], [0.62, 0.52, 0.37]], isotelus: [[0.085, 0.062, 0.045], [0.5, 0.42, 0.32]], megalograptus: [[0.02, 0.013, 0.009], [0.42, 0.33, 0.22]] },
  shine: 0, turns: true, lean: { isotelus: 0.8, megalograptus: 0.8 }, span: { isotelus: 6.6, megalograptus: 6.8, treptoceras: 7.6 }, known: turning, floor: [[0.13, 0.13, 0.12], [0.4, 0.385, 0.34]], hills: true, rise: 0.2, halo: 0,
  press(scene, { id }, size, texture) {
    const bone = (c: number) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide }), put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, z: number, s: number, turn: number, y = 0, tip = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(tip, turn, 0); o.scale.setScalar(s); scene.add(o); return o; };
    if (id === 'treptoceras') { const shell = put(cast(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }), 0.1, 0.1, size, 1.15, 0.6); shell.scale.y *= 0.7; }
    else {
      const sting = id === 'megalograptus', w = sting ? new SeaScorpion(FLAT, () => {}, texture) : new Walker(isotelus, FLAT, () => {}, texture), turn = sting ? 3.5 : 3.55;
      w.size = size / ((sting ? megalograptus : isotelus).half * 2); w.place(0, 0, turn); for (let i = 0; i < 90; i++) { w.update(1 / 60, STILL, () => {}); if (w instanceof SeaScorpion) { w.reach = 0.35; w.pose2(1 / 60); } }
      // Only the hard shell of a trilobite lasts here: its legs and feelers rot away.
      if (!sting) w.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) o.visible = false; });
      scene.add(w.group);
    }
    // The litter of the sea floor, at the same scale as the animal.
    const k = size / ({ isotelus: 37, treptoceras: 46, megalograptus: 50 }[id] ?? 40), rand = rng(41), pale = bone(0xd9cdb2), grey = bone(0xa69d8a), twig = bone(0xc0ab86), shapes: [THREE.BufferGeometry, THREE.Material, number, number][] = [[valve(), pale, 4, 26], [valve(0.45), grey, 3.6, 24], [plump(), pale, 2.6, 7], [scrap(3), twig, 5, 22], [scrap(8), twig, 4, 16], [ring(), grey, 0.8, 18]];
    for (const [g, m, wide, many] of shapes) for (let i = 0; i < many; i++) { const x = (rand() - 0.5) * 13.4, z = (rand() - 0.5) * 12.6, over = rand() < 0.35; put(g, m, x, z, wide * k * (0.6 + rand() * 0.6), rand() * 6.28, -1.2, over ? Math.PI : (rand() - 0.5) * 0.5); }
    const f = flexiFlock(3, 1.4); ([[4.7, -2.6, 0.7, 0], [-4.8, 2.7, 3.9, 0], [3.6, 3.9, 2, 1]] as const).forEach(([x, z, a, act], i) => f.set(i, { x, y: act ? 0.2 : -0.6, z }, 3 * k * 1.15, a, 0, 0, 0, act)); scene.add(f.mesh);
  },
};
