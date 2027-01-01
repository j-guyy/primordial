import * as THREE from 'three/webgpu';
import { clamp, lerp, noise2, smooth } from '../core/noise.ts';

/** The middle line of the shell of Phragmoceras, as [height, forward], from its tip to its mouth. The living model and the fossil share it. */
export const SHELL_LINE = new THREE.CatmullRomCurve3(([[-0.27, -0.2], [-0.235, -0.3], [-0.13, -0.355], [0.015, -0.3], [0.09, -0.13], [0.095, 0.06], [0.06, 0.22]] as const).map(([y, z]) => new THREE.Vector3(0, y, z)));
/** Half its width from side to side; from its outer to its inner side it is 1.52 times as wide. */
export const shellWide = (t: number, grown = true): number => lerp(0.012, grown ? 0.15 : 0.155, smooth(-0.06, 0.95, t)) * Math.sqrt(clamp(t / 0.045)) * (grown ? 1 - 0.1 * smooth(0.86, 1, t) : 1);
/** The chambers lie between these shares of its length, and behind the last wall is the room the animal lived in. How many there were is a guess. */
export const CHAMBERS = { from: 0.05, to: 0.64, count: 17, bow: 0.5 };
const place = (t: number, a: number, out: number): [number, number, number] => { const c = SHELL_LINE.getPoint(clamp(t)), T = SHELL_LINE.getTangent(clamp(t)), w = shellWide(t) * out, n = Math.cos(a) * w * 1.52 * (Math.cos(a) < 0 ? 0.93 : 1); return [Math.sin(a) * w * (1 - 0.1 * Math.cos(a)), c.y + T.z * n, c.z - T.y * n]; };

/** The fossil, lying on its side with its mouth towards +z: shell on the room it lived in, and further back, where the shell has come off, the filled chambers with the lines of their walls. `size` is its length. */
export function shellFossil(size: number, color = false): THREE.Mesh {
  const NU = 260, NV = 90, p: number[] = [], c: number[] = [], index: number[] = [], K = CHAMBERS;
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const t = i / NU, a = (j / NV) * Math.PI * 2, n = Math.cos(a), edge = K.to - 0.04 + 0.03 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 11), bare = smooth(edge + 0.006, edge - 0.006, t), s = ((t - K.from) / (K.to - K.from)) * K.count + K.bow * (1 - n * n), d = Math.abs(s - Math.round(s)), wall = Math.exp(-((d / 0.1) ** 2)) * bare * smooth(0.03, 0.08, t), rib = 0.5 + 0.5 * Math.sin((t - 0.022 * n) * 330), worn = noise2(t * 21, a * 3);
    const q = place(t, a, 1 - 0.045 * bare - 0.06 * wall + (1 - bare) * (0.014 * rib + 0.03 * Math.exp(-(((t - 0.975) / 0.02) ** 2))) + 0.016 * worn * bare); p.push(...q);
    const tone = lerp(0.62 + 0.3 * rib + 0.1 * worn, 0.94 - 0.6 * wall + 0.1 * worn, bare), pale = bare * (1 - wall); c.push(tone * lerp(0.72, 0.95, pale), tone * lerp(0.5, 0.9, pale), tone * lerp(0.3, 0.78, pale));
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  // Mud that set in the mouth.
  const base = p.length / 3, T = SHELL_LINE.getTangent(1); for (let i = 0; i <= 8; i++) for (let j = 0; j <= NV; j++) { const r = 1 - i / 8, q = place(1, (j / NV) * Math.PI * 2, Math.max(r, 0.001)), on = 0.05 * Math.sqrt(1 - r * r), m = 0.55 + 0.2 * noise2(i * 0.9, j * 0.3); p.push(q[0], q[1] + T.y * on, q[2] + T.z * on); c.push(m * 0.66, m * 0.58, m * 0.45); } for (let i = 0; i < 8; i++) for (let j = 0; j < NV; j++) { const a = base + i * (NV + 1) + j, b = a + NV + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals(); g.rotateZ(Math.PI / 2); g.scale(size, size, size);
  const o = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: color ? 0.5 : 0.8, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; return o;
}
/** The shell cut in two along its middle, as a flat strip facing +z: across is forward, up is up. Its uv holds the share of the length and the way across (0 for the inner side), and `deep` half its width there. */
export function shellCut(): THREE.BufferGeometry {
  const NU = 240, NV = 24, p: number[] = [], uv: number[] = [], deep: number[] = [], index: number[] = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const t = i / NU, n = (j / NV) * 2 - 1, q = place(t, n < 0 ? Math.PI : 0, Math.abs(n) || 1e-5); p.push(q[2], q[1], 0); uv.push(t, j / NV); deep.push(shellWide(t) * 1.52); }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(index); return g;
}
