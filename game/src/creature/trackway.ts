import * as THREE from 'three/webgpu';
import { rng } from '../core/noise.ts';
import { WIDE } from './arthropleura.ts';

/** A print of one foot: a narrow mound, pointed at both ends, 1 long. */
function print(): THREE.BufferGeometry { return new THREE.LatheGeometry([[0, -0.5], [0.07, -0.4], [0.15, -0.2], [0.18, 0], [0.14, 0.22], [0.06, 0.42], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 10).rotateZ(Math.PI / 2); }
/**
 * The trail of an Arthropleura: two rows of close, slanted prints, as in the fossil trails called Diplichnites. `length` is that of the animal and `far` that of the trail, which runs along z
 * round the middle and bends by `bend`. They lie on y = 0, and the mounds stand for sand that had filled the prints.
 */
export function trackway(length: number, far: number, bend: number, material: THREE.Material, seed = 3): THREE.InstancedMesh {
  const r = rng(seed), L = length, step = L * 0.0165, rows = Math.floor(far / step), g = print(), o = new THREE.InstancedMesh(g, material, rows * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
  for (let i = 0; i < rows; i++) for (const k of [-1, 1]) { if (r() < 0.05) continue; const z = (i + 0.5) * step - far / 2 + (r() - 0.5) * step * 0.5, u = z / far, x = bend * Math.cos(u * Math.PI) * far, turn = Math.atan2(-bend * Math.PI * Math.sin(u * Math.PI), 1), w = k * L * (WIDE * 0.42 + 0.016 * (i % 3) + 0.004 * (r() - 0.5)), a = L * (0.034 + 0.01 * r()); o.setMatrixAt(n++, M.compose(at.set(x + Math.cos(turn) * w, 0, z - Math.sin(turn) * w), q.setFromEuler(e.set(0, turn + k * (0.28 + 0.2 * (r() - 0.5)), 0)), s.set(a, a * (0.55 + 0.5 * r()), a * (0.75 + 0.4 * r())))); }
  o.count = n; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o;
}
