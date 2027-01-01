import * as THREE from 'three/webgpu';
import { KAROO_COAT, KarooHide } from '../creature/karoo-beasts.ts';
import { Herd } from '../creature/flesh.ts';
import { Flock } from '../creature/kit.ts';
import { KnownFlesh } from '../creature/known-flesh.ts';
import { mainBone, Pieces } from '../creature/pieces.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { DAPTO_LYING, DAPTO_NOTES, daptoDate, daptoEpoch, KAROO_LYING, KAROO_NOTES, KAROO_PLACE, KAROO_PROOF, KAROO_REMAINS, KAROO_TRUTH, karooDate, karooEpoch, LYSTRO_LYING, LYSTRO_NOTES, lystroDate, lystroEpoch } from '../data/karoo-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import type { Life } from './life.ts';

const times = (life: Life) => `You had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here`;
/** The words of the ending in the drying valley. */
export const KAROO_STORY: Story = {
  heading: 0, first: 'Rain, after all this time. The river is coming back.', flow: 'Brown water runs over both of you.', under: 'Mud settles on two hunters, side by side.', storm: true, mud: [[0.12, 0.075, 0.045], [0.34, 0.235, 0.15]], remains: KAROO_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.',
  epoch: karooEpoch, dateText: karooDate, notes: KAROO_NOTES, place: KAROO_PLACE, source: KAROO_PROOF, resting: { long: 27, words: KAROO_LYING }, truth: KAROO_TRUTH.inostrancevia, measure: (cm) => `In pieces, from an animal about ${(cm / 100).toFixed(1).replace(/\.0$/, '')} m long`, told: (_, life) => `${times(life)}${life.legacy ? ', and followed the last large animal of the valley through a whole night' : ''}.`,
  each: { daptocephalus: { flow: 'Brown water runs over you.', under: 'Silt settles on your skull.', epoch: daptoEpoch, dateText: daptoDate, notes: DAPTO_NOTES, resting: { long: 24, words: DAPTO_LYING }, truth: KAROO_TRUTH.daptocephalus, measure: (cm) => `A skull, from an animal about ${(cm / 100).toFixed(1).replace(/\.0$/, '')} m long`, told: (_, life) => `${times(life)}${life.legacy ? ', and reached the last water after a night with a hunter behind you' : ''}.` },
    lystrosaurus: { flow: 'Brown water runs over you.', under: 'Mud settles on your dry skin.', epoch: lystroEpoch, dateText: lystroDate, notes: LYSTRO_NOTES, resting: { long: 24, words: LYSTRO_LYING }, truth: KAROO_TRUTH.lystrosaurus, source: ['The study of bodies with skin from the Karoo', 'https://doi.org/10.1016/j.palaeo.2022.111207'], place: 'The rock is a red mudstone, like those of the time after the dying all over the Karoo in South Africa.', measure: (cm) => `A whole animal about ${Math.round(cm)} cm long`, told: (_, life) => `Your line had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here${life.legacy ? ', and held the door for a whole night' : ''}.` } },
};

const BONE = () => new THREE.MeshStandardNodeMaterial({ color: 0x9a8560, roughness: 0.8, side: THREE.DoubleSide });
type At = [x: number, z: number];
/** A backbone that lies on its side along a bent line, with what is left of the ribs on both sides. */
export function backbone(line: At[], thick: number, rib: number, n: number, gone: (i: number, q: number) => boolean): THREE.Group {
  const g = new THREE.Group(), bone = BONE(), way = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z))), at = new THREE.Vector3(), to = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); way.getPointAt(t, at); way.getTangentAt(t, to); const yaw = Math.atan2(to.x, to.z), hold = new THREE.Group(); hold.position.set(at.x, 0, at.z); hold.rotation.y = yaw + 0.05 * Math.sin(i * 7); const r = thick * (0.8 + 0.3 * t), body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, (way.getLength() / n) * 0.82, 12).rotateX(Math.PI / 2), bone); body.position.y = r * 0.45; hold.add(body);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, r * 0.5, r * 0.75), bone); spine.position.set(r * 1.5, r * 0.5, -r * 0.3); spine.rotation.y = 0.35; hold.add(spine); const long = rib * Math.sin(Math.PI * Math.min(1, 0.22 + t * 1.05)) ** 0.7;
    for (const q of [-1, 1]) { if (t > 0.84 || gone(i, q)) continue; const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(q * r, r * 0.5, 0), new THREE.Vector3(q * (r + long * 0.62), r * 0.7, -long * 0.1), new THREE.Vector3(q * (r + long * (q > 0 ? 0.72 : 0.9)), r * 0.25, -long * 0.72)); hold.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, r * 0.26, 6), bone)); } g.add(hold);
  }
  return g;
}
/** A limb bone with its two broad ends. */
export function shaft(x: number, z: number, yaw: number, long: number, thick: number): THREE.Mesh { const p: THREE.Vector2[] = []; for (let i = 0; i <= 18; i++) { const t = i / 18, e = Math.abs(t * 2 - 1); p.push(new THREE.Vector2(i % 18 ? thick * (0.5 + 0.62 * e ** 3) * Math.sqrt(1 - Math.max(0, (e - 0.86) / 0.14) ** 2 * 0.9) : 0, (t - 0.5) * long)); } const m = new THREE.Mesh(new THREE.LatheGeometry(p, 14).rotateX(Math.PI / 2), BONE()); m.position.set(x, thick * 0.4, z); m.rotation.y = yaw; return m; }
/** A flat bone, wider at one end, like a shoulder blade. */
export function blade(x: number, z: number, yaw: number, long: number): THREE.Mesh { const s = new THREE.Shape(); s.moveTo(-0.13, -0.5); s.quadraticCurveTo(-0.07, 0, -0.24, 0.46); s.quadraticCurveTo(0, 0.56, 0.24, 0.44); s.quadraticCurveTo(0.08, 0, 0.17, -0.46); s.quadraticCurveTo(0, -0.58, -0.13, -0.5); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2), BONE()); m.scale.setScalar(long); m.position.set(x, 0, z); m.rotation.y = yaw; return m; }
/** Presses the openings for the eye and behind it into a skull, for the rock only. */
export function dent(P: Pieces, holes: [y: number, z: number, r: number][], above: number): void { const p = P.herd.mesh.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z < above) continue; let k = 0; for (const [a, b, r] of holes) k = Math.max(k, 1 - Math.min(1, Math.max(0, (Math.hypot(y - a, z - b) / r - 0.75) / 0.4))); if (k) p.setX(i, p.getX(i) * (1 - 0.6 * k)); } p.needsUpdate = true; }

/** Brown and grey-green mudstone of the Karoo, in steep, dry hills. */
export const KAROO_MUDSTONE: Rock = {
  drawn: { inostrancevia: 26, daptocephalus: 30, lystrosaurus: 11.4 }, sideways: new Set(), soft: new Set(), relief: { inostrancevia: 0.6, daptocephalus: 0.6, lystrosaurus: 0.55 }, face: [[0.13, 0.085, 0.06], [0.32, 0.25, 0.18]], edge: [[0.1, 0.06, 0.042], [0.34, 0.3, 0.21]], stain: [0.3, 0.33, 0.25], film: [[0.1, 0.085, 0.07], [0.78, 0.72, 0.6]], shine: 0.02, floor: [[0.13, 0.085, 0.055], [0.38, 0.28, 0.18]], hills: true, dry: true, rise: 0.8, turns: true, halo: 0.16, span: { inostrancevia: 7.4, daptocephalus: 5.6, lystrosaurus: 5.4 },
  press(scene, r, size) {
    // The later one: a whole body on its belly, seen from above, with its skin shrunk onto its backbone and ribs.
    if (r.id === 'lystrosaurus') { const h = new KarooHide('laterlystrosaurus', 2), a = new Beast(h), H = new Herd(h, 1, KAROO_COAT.laterlystrosaurus); H.room = 0; H.far = 1e9; Flock.eye.x = 1e6; a.stance.length = size; a.put(0, 0, 0, 2.5); for (let k = 0; k < 90; k++) a.update(1 / 30, { speed: 0, land: 1, crouch: 1.25, flat: true, look: -0.3, nod: -0.2, at: { x: 0, y: 0, z: 0, yaw: 2.5 } }, () => 0); H.show(0, a.stance, 0); scene.add(H.mesh); return; }
    const skull = (kind: 'inostrancevia' | 'moschorhinus' | 'daptocephalus', long: number, x: number, z: number, yaw: number) => {
      const h = new KarooHide(kind, 2), E = h.plan.eye, N = h.plan.neck, a = new Beast(h), P = new Pieces(h, KAROO_COAT[kind], [['head', 'neck', 'jaw']], (p) => p[2] > N - 0.01); dent(P, [[E.at[1], E.at[2], E.r * 1.3], [E.at[1] - 0.004, E.at[2] - 0.034, 0.0135]], N); a.stance.length = long; for (let k = 0; k < 30; k++) a.update(1 / 30, { speed: 0, land: 1, jaw: 0.25 }, () => 0); a.stance.place.set(0, 0, 0); a.stance.aim.identity(); const m = P.middle(0, a.stance); P.show(0, a.stance, { x: x - m.x, y: 0.4 - m.y, z: z - m.z, yaw, roll: Math.PI / 2 }, 0); scene.add(P.herd.mesh);
    };
    // The heavy one: its skull on its side, and across from it a thigh bone that somebody else left here.
    if (r.id === 'daptocephalus') { skull('daptocephalus', size, -0.3, -0.5, -1.45); scene.add(shaft(2.6, 2.9, 1.15, 2, 0.2)); return; }
    // The larger one above, its skull to the left and its backbone as far as the hip; the smaller one below it, and between them the bones that the water moved.
    skull('inostrancevia', size, -2.6, -3.1, -1.35); scene.add(backbone([[-2.5, -2.9], [-0.6, -3.5], [2.2, -3.6], [5.3, -2.9]], 0.27, 1.75, 21, (i, q) => (i * 7 + q * 3) % 5 === 0 || (q > 0 && i > 11)), blade(-1.5, -1.75, 0.5, 2.1), blade(0.1, -5.1, 2.4, 1.5), shaft(5.6, -1.4, 0.5, 2.9, 0.34));
    scene.add(shaft(-0.2, 0.1, 1.2, 2.5, 0.36), shaft(2.5, 0.35, 1.45, 2.1, 0.2), shaft(3.1, -0.5, 1.3, 1.9, 0.18), shaft(-4.6, 1.2, 0.9, 2.5, 0.27));
    skull('moschorhinus', size * 0.56, -2.9, 3.9, -1.75); scene.add(backbone([[-2.8, 3.8], [-0.9, 3.4], [1.3, 3.5], [3.6, 4.3]], 0.15, 1, 22, (i, q) => (i * 5 + q) % 9 === 0), shaft(-1.8, 5.1, 2.4, 1.3, 0.15), shaft(-2.5, 5.9, 0.5, 1.05, 0.1), shaft(3.9, 5.4, 0.3, 1.4, 0.15));
  },
  known: (id, high) => { if (id === 'daptocephalus') { const h = new KarooHide('daptocephalus', high ? 1.2 : 0.7); return new KnownFlesh(id, high, { art: new Beast(h), coat: KAROO_COAT.daptocephalus, made: new Float32Array(h.points).map((_, i) => (/^(head|jaw)$/.test(h.bones[mainBone(h, i)].name) ? 0 : 1)), step: 0.0085, dot: 0.0018 }); } if (id === 'lystrosaurus') { const h = new KarooHide('laterlystrosaurus', high ? 1.2 : 0.7); return new KnownFlesh(id, high, { art: new Beast(h), coat: KAROO_COAT.laterlystrosaurus, made: new Float32Array(h.points), step: 0.0085, dot: 0.0018 }); } const h = new KarooHide('inostrancevia', high ? 1.2 : 0.7), { data, wide } = h.raw; void data; void wide; return new KnownFlesh('inostrancevia', high, { art: new Beast(h), coat: KAROO_COAT.inostrancevia, made: new Float32Array(h.points).map((_, i) => (/^(tail\d|(arm|leg).2|legL\d)$/.test(h.bones[mainBone(h, i)].name) ? 1 : 0)), step: 0.0085, dot: 0.0018 }); },
};
