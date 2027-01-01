import * as THREE from 'three/webgpu';
import { clamp, rng } from '../core/noise.ts';
import { Stance } from './flesh.ts';
import { SKIN, WalkerHide } from './joggins-walkers.ts';
import type { P3 } from './kit.ts';
import { Pieces } from './pieces.ts';

const V = THREE.Vector3;
/** A long bone along z, 1 long, thin in the middle and knobbed at both ends. */
export function shaft(): THREE.BufferGeometry { const p: THREE.Vector2[] = [[0, -0.5], [0.08, -0.49], [0.105, -0.45], [0.085, -0.4], [0.052, -0.3], [0.043, 0], [0.05, 0.28], [0.075, 0.4], [0.092, 0.45], [0.07, 0.49], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 9).rotateX(Math.PI / 2); }
/** One bone of the back: a spool with a low crest and two stubs at its sides. */
export function spool(): THREE.BufferGeometry {
  const body = new THREE.LatheGeometry([[0, -0.5], [0.3, -0.5], [0.33, -0.42], [0.2, -0.1], [0.2, 0.1], [0.33, 0.42], [0.3, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 9).rotateX(Math.PI / 2).toNonIndexed(), crest = new THREE.BoxGeometry(0.1, 0.42, 0.6).translate(0, 0.36, 0).toNonIndexed(), side = new THREE.BoxGeometry(1.15, 0.1, 0.26).translate(0, 0.14, 0).toNonIndexed(), parts = [body, crest, side], g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(parts.flatMap((q) => [...q.attributes[n].array]), 3)); return g;
}
/** A rib, bent like a bow, 1 from end to end. */
export const rib = (): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-0.5, 0, 0), new V(-0.34, 0, 0.13), new V(0, 0, 0.21), new V(0.33, 0, 0.13), new V(0.5, 0, -0.01)]), 14, 0.024, 6);
/** A splinter of charcoal: a broken block with sharp edges. */
function coal(): THREE.BufferGeometry { const c: number[][] = []; for (let i = 0; i < 8; i++) { const w = (k: number) => 0.13 * Math.sin(i * 7.3 + k * 2.9); c.push([(i & 1 ? 0.5 : -0.5) + w(1), (i & 2 ? 0.2 : -0.2) + w(2) * 0.4, (i & 4 ? 0.27 : -0.27) + w(3) * 0.8]); } const p: number[] = []; for (const [a, b, d, e] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) for (const i of [a, d, b, a, e, d]) p.push(...c[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; }

/**
 * What is left of one Hylonomus in a hollow tree: bones lying loose among charcoal, never a skeleton that still hangs together, as none has been found in these trees.
 * `length` is that of the whole animal. They lie on y = 0 inside a circle of `spread`, which `keep` can narrow.
 */
export class LooseBones {
  /** Bones and charcoal, and the bones alone. */ readonly group = new THREE.Group(); readonly bones = new THREE.Group(); private skull: Pieces;
  constructor(length: number, spread: number, high: boolean, seed = 4, keep: (x: number, z: number) => boolean = () => true) {
    const L = length, r = rng(seed), bone = new THREE.MeshStandardMaterial({ color: 0xd3bf98, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.5 }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new V(), size = new V(), taken: [number, number, number][] = [[-0.06 * L, -0.02 * L, 0.1 * L], [0.1 * L, 0.11 * L, 0.06 * L]];
    /** A free spot, near `x`, `z` if that is given: each bone slid away from where it lay, but not far. */
    const spot = (x: number, z: number, loose: number, room: number): [number, number] => { for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * loose * (1 + i / 40), p: [number, number] = [x + Math.sin(a) * d, z + Math.cos(a) * d]; if (Math.hypot(...p) < spread && keep(...p) && taken.every(([tx, tz, tr]) => Math.hypot(tx - p[0], tz - p[1]) > tr + room)) { taken.push([...p, room]); return p; } } return keep(x, z) ? [x, z] : [x * 0.6, -Math.abs(z) * 0.6]; };
    const lay = (g: THREE.BufferGeometry, m: THREE.Material, all: { x: number; z: number; long: number; thick?: number; yaw: number; tip?: number; y?: number }[]) => { const o = new THREE.InstancedMesh(g, m, all.length); all.forEach((b, i) => o.setMatrixAt(i, M.compose(at.set(b.x, b.y ?? 0.1 * b.long, b.z), q.setFromEuler(e.set((r() - 0.5) * 0.16, b.yaw, b.tip ?? 0)), size.set(b.long * (b.thick ?? 1), b.long * (b.thick ?? 1), b.long)))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; (m === black ? this.group : this.bones).add(o); };
    // The back came apart into short runs: along this line its bones lay, once.
    const line = (t: number): [number, number, number] => [(-0.02 + 0.13 * Math.sin(t * 5.2 + 0.5)) * L, (0.17 - 0.52 * t) * L, Math.cos(t * 5.2 + 0.5) * 0.9]; const back = Array.from({ length: 30 }, (_, i) => { const t = (i + 0.5) / 30, [x, z, yaw] = line(t), [a, b] = spot(x, z, 0.045 * L, 0.009 * L), tail = clamp((t - 0.5) * 2); return { x: a, z: b, long: L * (0.0235 - 0.012 * tail), yaw: -yaw + (r() - 0.5) * (r() < 0.4 ? 3 : 0.7), tip: r() < 0.4 ? 1.4 : (r() - 0.5) * 0.8, y: L * 0.007 }; }); lay(spool(), bone, back);
    const limbs = [0.058, 0.056, 0.05, 0.05, 0.044, 0.043, 0.04, 0.039].map((k, i) => { const fore = i > 3, [x, z] = spot((i % 2 ? 0.12 : -0.14) * L, (fore ? 0.06 : -0.14) * L, 0.08 * L, 0.017 * L); return { x, z, long: L * k * 1.15, yaw: r() * 6.3, y: L * 0.005 }; }); lay(shaft(), bone, limbs);
    lay(shaft(), bone, Array.from({ length: 26 }, (_, i) => { const [x, z] = spot((i % 2 ? 0.16 : -0.17) * L, (i % 4 > 1 ? 0.02 : -0.2) * L, 0.07 * L, 0.006 * L); return { x, z, long: L * (0.013 + 0.008 * r()), thick: 1.15, yaw: r() * 6.3, y: L * 0.002 }; }));
    lay(rib(), bone, Array.from({ length: 20 }, (_, i) => { const [x, z] = spot((i % 2 ? 0.07 : -0.08) * L, (0.06 - 0.011 * i) * L, 0.06 * L, 0.008 * L); return { x, z, long: L * (0.04 + 0.018 * r()), yaw: r() * 6.3, y: L * 0.003 }; }));
    lay(coal(), black, Array.from({ length: 60 }, () => { const a = r() * 6.3, d = Math.sqrt(r()) * spread * 0.95, [x, z] = spot(Math.sin(a) * d, Math.cos(a) * d, 0.05 * L, 0.012 * L); return { x, z, long: L * (0.014 + 0.046 * r() ** 2.5), thick: 0.35 + 0.6 * r(), yaw: r() * 6.3, y: L * 0.004 }; }));
    // The skull, which is known well, and the lower jaw beside it.
    const h = new WalkerHide('hylonomus', 0, high ? 3 : 1.7), E = h.plan.eye, eye: P3 = [E.x, h.plan.mid(E.z) + h.plan.up(E.z) * 0.42, E.z], s = new Stance(h); s.length = L; s.place.set(0, 0, 0); this.skull = new Pieces(h, { ...SKIN.hylonomus, blotch: undefined } as any, [['neck'], ['jaw']], (p) => p[2] > h.plan.neck + 0.006 && Math.hypot(Math.abs(p[0]) - eye[0], p[1] - eye[1], p[2] - eye[2]) > E.r * 1.12); this.skull.pale.value = 1;
    for (const [i, x, z, y, yaw, roll] of [[0, -0.06, -0.02, 0.02, 2.3, 0.55], [1, 0.1, 0.11, 0.014, 0.7, 0]]) { const m = this.skull.middle(i, s), c = L * 0.06; this.skull.show(i, s, { x: x * L - m.x - Math.sin(yaw) * c, y: y * L - m.y, z: z * L - m.z - Math.cos(yaw) * c, yaw, roll }, 0); } this.bones.add(this.skull.herd.mesh); this.group.add(this.bones);
  }
}
