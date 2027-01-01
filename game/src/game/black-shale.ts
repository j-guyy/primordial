import * as THREE from 'three/webgpu';
import { shaleFlock } from '../creature/cleveland.ts';
import { bony, jawbone, Known, part } from '../creature/known.ts';
import type { Turning } from '../creature/known-body.ts';
import type { Flock } from '../creature/kit.ts';
import type { Rock } from '../ui/fossil.ts';

/** Where the head of Dunkleosteus ends, and where its armor does, along a body of length 1 with its middle at 0. */
export const NECK = 0.318, ARMOR = 0.125;
/** What turns in the light on the last screen: Dunkleosteus loses all that lies behind its armor, Cladoselache only its colours. */
function known(id: string, high: boolean): Turning {
  const giant = id === 'dunkleosteus', f = shaleFlock(id, 1, high ? 2.4 : 1.6), a = new Known(f, giant ? { lost: (p) => p.z < ARMOR, step: 0.019 } : { kept: () => true, step: 9 }), group = new THREE.Group(); a.traced = giant; group.add(a.group);
  return { group, set(at, size, yaw, bare) { const q = { x: at.x, y: at.y, z: at.z }; a.set(q, size, yaw, bare); f.set(0, q, size, yaw, 0, 0.6, giant ? 0.25 : 0.4, giant ? 0.3 : 0.05); } };
}
const lay = (scene: THREE.Scene, f: Flock, y: number, z: number, size: number, tilt: number, jaw = 0): void => { f.room = 0; f.exact.add(0); scene.add(f.mesh); f.set(0, { x: 0, y, z }, size, 0, tilt, 0.4, 0, jaw); };
/** Black shale that splits into thin sheets, with the plates of an armored fish in it, or a whole body in a lump of ironstone. */
export const BLACK_SHALE: Rock = {
  drawn: { dunkleosteus: 20, cladoselache: 10.6 }, sideways: new Set(['dunkleosteus', 'cladoselache']), soft: new Set(['cladoselache']), relief: { dunkleosteus: 0.95, cladoselache: 0.5 }, face: [[0.017, 0.0175, 0.02], [0.056, 0.056, 0.059]], edge: [[0.012, 0.012, 0.014], [0.075, 0.074, 0.075]], stain: [0.085, 0.055, 0.034],
  film: [[0.06, 0.036, 0.02], [0.5, 0.36, 0.21]], films: { cladoselache: [[0.05, 0.032, 0.02], [0.5, 0.36, 0.22]] }, shine: 0.16, floor: [[0.016, 0.0165, 0.018], [0.07, 0.069, 0.068]], hills: true, rise: 0.3, halo: 0.35, dark: true, turns: true, warm: 1.25, span: { dunkleosteus: 8.6, cladoselache: 8 }, known,
  press(scene, remains, size) {
    const ink = (c: number) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.9 }), dot = (m: THREE.Material, Y: number, Z: number, a: number, b: number, tilt: number, x = 0) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), m); o.position.set(x, Y, Z); o.scale.set(0.16, a, b); o.rotation.x = tilt; scene.add(o); };
    if (remains.id === 'dunkleosteus') {
      // Broken apart as it was found: the roof of the head, the jaws that have dropped off it, the ring of armor behind, and a short row of joints of the back.
      const make = () => bony(shaleFlock('dunkleosteus', 1, 2.4)), z = -5.3; lay(scene, jawbone(part(make(), NECK, true), false), 0.75, z + 0.35, size, 0.05); lay(scene, jawbone(part(make(), NECK, true), true), -0.85, z + 0.15, size, -0.05, 0.25); lay(scene, jawbone(part(part(make(), NECK, false), ARMOR, true), false), 0.25, z - 0.65, size, -0.09);
      const bone = ink(0xa88a5c); for (let i = 0; i < 18; i++) dot(bone, 1.5 - 0.035 * i + 0.05 * Math.sin(i * 2.1), -3.1 - 0.16 * i, 0.27 - 0.005 * i, 0.06, 0.1 * Math.sin(i * 1.7)); for (const [Y, Z, a, b, t] of [[-3.1, 2.2, 0.5, 0.24, 0.7], [-3.5, -2.1, 0.62, 0.2, -0.5], [3.7, -2.9, 0.34, 0.16, 1.2], [3.9, 1.7, 0.2, 0.42, 0.3]]) dot(bone, Y, Z, a, b, t); return;
    }
    lay(scene, shaleFlock('cladoselache', 1, 2.6), 0.1, 0.1, size, 0.04, 0.12);
    // Small fish in its belly, tails towards its head: swallowed tail first.
    dot(ink(0x080504), -0.2, 0.75, 0.3, 1.25, 0.05, 1.2); for (const [Y, Z, s] of [[-0.27, 1.25, 1.25], [-0.17, 0.2, 1.1]]) { const f = shaleFlock('kentuckia', 1, 1.6); f.room = 0; f.exact.add(0); scene.add(f.mesh); f.set(0, { x: 2, y: Y, z: Z }, s, Math.PI, 0.06, 0.3, 0, 0); } for (let i = 0; i < 15; i++) dot(ink(0x0c0806), -0.16 + 0.03 * Math.sin(i * 2), 2.5 - 0.27 * i, 0.03, 0.045, 0, 2);
    const shell = ink(0x8a7450); for (const [Y, Z, s] of [[-3.7, 3.1, 0.16], [3.8, 2.3, 0.13], [-3.9, -3.2, 0.14], [3.5, -3.6, 0.11]]) dot(shell, Y, Z, s * 0.7, s, Y * 2, -2);
  },
};
