import * as THREE from 'three/webgpu';
import { EELJOINTS, gulchEel, gulchFlock } from '../creature/bear-gulch.ts';
import { Known } from '../creature/known.ts';
import type { Turning } from '../creature/known-body.ts';
import type { Rock } from '../ui/fossil.ts';

/** Where she lies beside him, in lengths of the body: a little further back along his back, with his spine in her mouth. */
export const ABOVE = 0.172, BEHIND = 0.135, HER = 0.96, GAPE = 0.5;
/** Both of them, turning together. Skin and outline are known from fossils, so only the colours go. */
function pairKnown(high: boolean): Turning {
  const fine = high ? 2.4 : 1.6, his = gulchFlock('falcatusmale', 1, fine), hers = gulchFlock('falcatus', 1, fine), a = new Known(his, { step: 9 }), b = new Known(hers, { step: 9 }), group = new THREE.Group(); a.traced = b.traced = false; group.add(a.group, b.group);
  return { group, set(at, size, yaw, bare) { const q = { x: at.x - Math.sin(yaw) * BEHIND * size, y: at.y + ABOVE * size, z: at.z - Math.cos(yaw) * BEHIND * size }; a.set(at, size, yaw, bare); b.set(q, size * HER, yaw, bare); his.set(0, at, size, yaw, 0, 0.6, 0.5, 0.05); hers.set(0, q, size * HER, yaw, -0.05, 2, 0.5, GAPE); } };
}
/** One animal by itself. */
function loneKnown(id: string, high: boolean): Turning { const f = gulchFlock(id, 1, high ? 2.4 : 1.6), a = new Known(f, { step: 9 }), group = new THREE.Group(); a.traced = false; group.add(a.group); return { group, set(at, size, yaw, bare) { a.set(at, size, yaw, bare); f.set(0, at, size, yaw, 0, 0.6, 0.4, 0.05); } }; }
const INK = () => new THREE.MeshStandardNodeMaterial({ color: 0x050302, roughness: 1 });
/** A lone animal on its side, and the meal inside it. */
function alone(scene: THREE.Scene, id: string, size: number): void {
  const dark = INK(), blot = (Y: number, Z: number, a: number, b: number, tilt: number) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), dark); o.position.set(2.2, Y, Z); o.scale.set(0.05, a, b); o.rotation.x = tilt; scene.add(o); };
  if (id === 'thrinacodus') {
    // A long ribbon in a gentle curve. In its belly lies a small shark, head first, with its own eye and fin.
    const f = gulchEel(2.6), at = (t: number): [number, number] => [1.5 * Math.sin(t * 5.6 + 0.5) - 0.4, 5.6 - 11.6 * t + 0.5 * Math.sin(t * 8)]; f.room = 0; f.exact.add(0); for (let i = 0; i < EELJOINTS; i++) { const [y, z] = at(i / (EELJOINTS - 1)); f.spine[i].set(0, y, z); } scene.add(f.mesh); f.set(0, f.spine[0], size, 0, 0, 0, 0.01, 0.3);
    const pale = new THREE.MeshStandardNodeMaterial({ color: 0x8f6a3c, roughness: 1 }), [y, z] = at(0.34), [Y, Z] = at(0.36), slope = Math.atan2(y - Y, z - Z); for (let i = 0; i < 14; i++) { const [v, w] = at(0.235 + 0.016 * i), o = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), pale); o.position.set(1.4, v, w); o.scale.set(0.05, 0.27 * Math.sin(((i + 1.4) / 15.8) * Math.PI) ** 0.5, 0.24); scene.add(o); }
    const g = gulchFlock('falcatusmale', 1, 2); g.room = 0; g.exact.add(0); scene.add(g.mesh); g.set(0, { x: 2.3, y: y - 0.02, z }, 2.5, 0, slope, 0.5, 0.05, 0);
    for (let i = 0; i < 14; i++) { const [v, w] = at(0.47 + 0.006 * i); blot(v + 0.12 * Math.sin(i * 2.3), w, 0.045, 0.07, i); }
  } else {
    // A soft film, and a heap of conodont teeth in the middle of it: small combs and thorns.
    const f = gulchFlock(id, 1, 2.6); f.room = 0; f.exact.add(0); scene.add(f.mesh); f.set(0, { x: 0, y: 0, z: 0.3 }, size, 0, 0.06, 0.4, 0.05, 0); const r = (n: number) => (Math.sin(n * 91.7) * 43758.5) % 1, heap = [[0.05, 0.5], [-0.1, -0.25]]; heap.forEach(([y, z], h) => { for (let i = 0; i < 26; i++) { const a = r(i + h * 40) * 6.28, d = Math.abs(r(i * 3 + h)) ** 0.7; blot(y + Math.sin(a) * d * 0.3, z + Math.cos(a) * d * 0.62, 0.022, 0.1 + 0.07 * Math.abs(r(i * 7)), a * 2); } });
  }
  const shell = new THREE.MeshStandardNodeMaterial({ color: 0xa08c68, roughness: 0.8 }); for (const [Y, Z, s] of [[-3.9, 3.4, 0.2], [3.6, 2.6, 0.15], [-3.9, -3.6, 0.17], [4.1, -3, 0.12], [-4.6, 0.4, 0.13]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), shell); o.position.set(-2, Y, Z); o.scale.set(s * 0.3, s * 0.8, s); o.rotation.x = Y * 2; scene.add(o); }
}
/** Pale, fine-grained limestone in even sheets. Falcatus lies there as a pair, one above the other, and the others alone with what they ate. */
export const LITHOGRAPHIC: Rock = {
  drawn: { falcatus: 10, thrinacodus: 14.5, typhloesus: 8.6 }, sideways: new Set(['falcatus', 'thrinacodus', 'typhloesus']), soft: new Set(['falcatus', 'thrinacodus', 'typhloesus']), relief: { falcatus: 0.3, thrinacodus: 0.34, typhloesus: 0.2 }, face: [[0.36, 0.33, 0.27], [0.56, 0.52, 0.43]], edge: [[0.2, 0.18, 0.145], [0.54, 0.5, 0.41]], stain: [0.5, 0.34, 0.17], film: [[0.035, 0.022, 0.014], [0.36, 0.22, 0.115]], shine: 0.04, floor: [[0.2, 0.18, 0.14], [0.44, 0.4, 0.31]], hills: true, rise: 0.35, halo: 0.3, turns: true, sways: true, warm: 2.1, span: { falcatus: 7.6, thrinacodus: 8.4, typhloesus: 6.4 }, known: (id, high) => (id === 'falcatus' ? pairKnown(high) : loneKnown(id, high)),
  press(scene, remains, size) {
    if (remains.id !== 'falcatus') return alone(scene, remains.id, size);
    // Seen from +x, with both heads on the left. The heads are bent a little apart, as bodies come to rest.
    const his = gulchFlock('falcatusmale', 1, 2.6), hers = gulchFlock('falcatus', 1, 2.6); for (const f of [his, hers]) { f.room = 0; f.exact.add(0); scene.add(f.mesh); } const y = -0.95, z = 0.35;
    his.set(0, { x: 0, y, z }, size, 0, 0.05, 0, 0, 0.1); hers.set(0, { x: 0.6, y: y + ABOVE * size, z: z - BEHIND * size }, size * HER, 0, 0.02, 0, 0, GAPE);
    // What was dark in life and dark in death: the eye and the liver. Shells and scraps of weed lie about.
    const dark = new THREE.MeshStandardNodeMaterial({ color: 0x050302, roughness: 1 }), blot = (Y: number, Z: number, a: number, b: number, tilt: number) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), dark); o.position.set(2.2, Y, Z); o.scale.set(0.05, a, b); o.rotation.x = tilt; scene.add(o); }; for (const [Y, Z, s] of [[y, z, 1], [y + ABOVE * size, z - BEHIND * size, HER]] as const) { blot(Y - 0.13 * s, Z + 1.35 * s, 0.17 * s, 0.85 * s, 0.05); blot(Y - 0.02 * s, Z + 0.1 * s, 0.09 * s, 0.4 * s, -0.1); }
    const shell = new THREE.MeshStandardNodeMaterial({ color: 0xa08c68, roughness: 0.8 }); for (const [Y, Z, s] of [[-3.3, 3.4, 0.2], [3.4, 2.6, 0.15], [-2.9, -4.1, 0.17], [3.9, -3, 0.12], [-4.2, 0.4, 0.13], [2.9, 4.5, 0.11]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), shell); o.position.set(-2, Y, Z); o.scale.set(s * 0.3, s * 0.8, s); o.rotation.x = Y * 2; scene.add(o); }
  },
};
