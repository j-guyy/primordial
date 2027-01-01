import * as THREE from 'three/webgpu';
import { BeastHide, Beast } from '../creature/redbed-beasts.ts';
import { KnownFlesh } from '../creature/known-flesh.ts';
import { Pieces } from '../creature/pieces.ts';
import type { P3 } from '../creature/kit.ts';
import { TEXAS_LYING, TEXAS_NOTES, TEXAS_PLACE, TEXAS_PROOF, TEXAS_REMAINS, TEXAS_TRUTH, texasDate, texasEpoch } from '../data/texas-burial.ts';
import { BEAST_COAT } from '../periods/texas-models.ts';
import type { Rock } from '../ui/fossil.ts';
import { tooth } from '../world/red-rest.ts';
import type { Story } from './ending.ts';
import type { Life } from './life.ts';

const times = (life: Life) => `You had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here`;
/** The words of the endings at the last pool. */
export const TEXAS_STORY: Story = {
  heading: 0, first: 'The rain has reached the hills. The river is coming back.', flow: 'Red water runs over the mud and takes your bones with it.', under: 'Mud settles on what is left of you.', storm: true, mud: [[0.16, 0.055, 0.032], [0.36, 0.145, 0.085]], remains: TEXAS_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.',
  epoch: texasEpoch('dimetrodon'), dateText: texasDate('dimetrodon'), notes: TEXAS_NOTES.dimetrodon, place: TEXAS_PLACE.dimetrodon, source: TEXAS_PROOF.dimetrodon, resting: { long: 25, words: TEXAS_LYING.dimetrodon }, truth: TEXAS_TRUTH.dimetrodon,
  measure: (cm) => `In pieces, from an animal about ${(cm / 100).toFixed(1).replace(/\.0$/, '')} m long`, told: (_, life) => `${times(life)}${life.legacy ? ', and stood in the flood that swept all others away' : ''}.`,
};

const BONE = () => new THREE.MeshStandardNodeMaterial({ color: 0x9a8560, roughness: 0.8, side: THREE.DoubleSide });
/** A row of vertebrae on its side, each with one long spine. `long` is the length of the longest spine; some are broken, and one is healed after a break. */
function spines(long: number): THREE.Group {
  const g = new THREE.Group(), bone = BONE(), n = 17;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = (t - 0.5) * long * 1.0, bow = 0.16 * long * (t - 0.5) ** 2 * 4, r = long * 0.026, body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), bone); body.scale.set(1.25, 1, 1.1); body.position.set(x, r * 0.5, bow); g.add(body);
    for (const q of [-1, 1]) { const arch = new THREE.Mesh(new THREE.SphereGeometry(r * 0.42, 8, 6), bone); arch.scale.set(1, 0.8, 2); arch.position.set(x + q * r * 0.6, r * 0.5, bow - r * 1.35); g.add(arch); }
    const full = long * (0.72 + 0.28 * Math.sin(Math.PI * (0.15 + 0.75 * t))), lean = (t - 0.5) * 0.5 + 0.03 * Math.sin(i * 5), broken = i === 4 ? 0.55 : i === 12 ? 0.7 : i === 13 ? 0.42 : 0, at: number[] = [], index: number[] = [], M = 40, K = 8;
    for (let a = 0; a <= M; a++) for (let b = 0; b < K; b++) { const u = a / M, v = (b / K) * Math.PI * 2, w = r * (0.5 - 0.34 * u) * (1 + (i === 9 ? 0.9 * Math.exp(-(((u - 0.48) / 0.035) ** 2)) : 0)), d = r * 1.2 + full * u, slip = broken && u > broken ? r * 0.9 : 0, bend = lean + 0.1 * u * Math.sin(i * 3.1); at.push(x + Math.sin(bend) * d + Math.cos(v) * w + slip, r * 0.42 + Math.sin(v) * w, bow - Math.cos(bend) * d - slip * 0.4); }
    for (let a = 0; a < M; a++) { if (broken && Math.abs(a / M - broken) < 0.014) continue; for (let b = 0; b < K; b++) { const o = a * K + b, o1 = a * K + ((b + 1) % K); index.push(o, o + K, o1, o1, o + K, o1 + K); } } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); m.setIndex(index); m.computeVertexNormals(); g.add(new THREE.Mesh(m, bone));
  }
  return g;
}
/** Presses the openings of a skull into its sides, for the rock only: for the eye, for the nose, and the one behind the eye that Dimetrodon shares with us. */
function dent(P: Pieces, at: [P3, number][], above: number): void {
  const p = P.herd.mesh.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z < above) continue; let k = 0; for (const [o, r] of at) k = Math.max(k, 1 - Math.min(1, Math.max(0, (Math.hypot(y - o[1], z - o[2]) / r - 0.75) / 0.4))); if (k) p.setX(i, p.getX(i) * (1 - 0.62 * k)); } p.needsUpdate = true;
}

/** Red mudstone of the Clear Fork rocks, in low hills with dry scrub. */
export const RED_MUDSTONE: Rock = {
  drawn: { dimetrodon: 21 }, sideways: new Set(), soft: new Set(), relief: { dimetrodon: 0.6 }, face: [[0.2, 0.066, 0.04], [0.4, 0.165, 0.1]], edge: [[0.12, 0.04, 0.026], [0.42, 0.19, 0.12]], stain: [0.42, 0.4, 0.33], film: [[0.1, 0.075, 0.055], [0.74, 0.66, 0.52]], shine: 0.02, floor: [[0.15, 0.052, 0.032], [0.4, 0.19, 0.12]], hills: true, dry: true, rise: 0.35, turns: true, halo: 0.14, span: { dimetrodon: 7.2 },
  press(scene, _, size) {
    const h = new BeastHide('dimetrodon', 2), E = h.plan.eye, a = new Beast(h), flat = () => 0;
    const P = new Pieces(h, BEAST_COAT.dimetrodon, [['head', 'neck'], ['jaw'], ['legR2'], ['armL0', 'armL1']], (p) => (Math.abs(p[0]) > 0.055 || p[2] > h.plan.neck + 0.004 && !(p[1] > 0.1))); dent(P, [[[0, E.at[1] - 0.004, E.at[2]], E.r * 1.1], [[0, 0.046, E.at[2] - 0.023], 0.0085], [h.plan.nostril, 0.0036]], h.plan.neck); a.stance.length = size; for (let k = 0; k < 30; k++) a.update(1 / 30, { speed: 0, land: 1 }, flat); a.stance.place.set(0, 0, 0); a.stance.aim.identity();
    const lay: [number, number, number, number, number][] = [[1.6, -3.5, 0.5, 1.2, Math.PI / 2], [-3.6, -3.7, 0.3, 1.5, Math.PI / 2], [3.5, 3, 0.3, 0.6, 0], [4.7, -0.1, 0.3, 2.3, 0.3]]; lay.forEach(([x, z, y, yaw, roll], i) => { const m = P.middle(i, a.stance); P.show(i, a.stance, { x: x - m.x, y: y - m.y, z: z - m.z, yaw, roll }, 0); }); scene.add(P.herd.mesh);
    const back = spines(size * 0.3); back.position.set(-1.7, 0, 4.9); back.rotation.y = 0.16; scene.add(back);
    const bone = BONE(), one = tooth(12); for (const [x, z, yaw, big] of [[3.1, 2.2, 0.4, 0.62], [2.4, 5.4, 2.1, 0.5], [-5.9, -1.3, 1.3, 0.56], [-2.6, -5.9, 2.9, 0.44], [5.9, -5.4, 4, 0.6], [3.7, -0.9, 5.2, 0.4], [-0.9, -5.2, 0.9, 0.36]]) { const m = new THREE.Mesh(one, bone); m.position.set(x, 0.12, z); m.rotation.set(0, yaw, Math.PI / 2); m.scale.setScalar(big * 1.25); scene.add(m); }
  },
  known: (_, high) => new KnownFlesh('dimetrodon', high),
};
