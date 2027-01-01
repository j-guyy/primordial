import * as THREE from 'three/webgpu';
import { mix, mx_noise_float, positionGeometry, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng } from '../core/noise.ts';
import { Stance } from './flesh.ts';
import { SKIN, WalkerHide } from './joggins-walkers.ts';
import type { P3 } from './kit.ts';
import { rib, shaft, spool } from './loose-bones.ts';
import { Pieces } from './pieces.ts';

const V = THREE.Vector3;
/** A plate of the shoulder, a flat diamond 1 long. */
function plate(): THREE.BufferGeometry { const g = new THREE.SphereGeometry(0.5, 14, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) * 0.62 * (1 - 0.5 * Math.abs(z))); p.setY(i, p.getY(i) * 0.16); } g.computeVertexNormals(); return g; }
/**
 * A Dendrerpeton that sand covered before it could fall apart: every bone still beside the next, seen from above, as in the block from the beach at Joggins. The tip of
 * the tail is missing, as it is in the real one. Or a Petrolacosaurus from the quiet mud of Garnett, with its long neck, long thin legs and whole tail, or its stouter neighbour "Haptodus" with a deep skull and long ribs; `young` is 1 for a hatchling. It lies on y = 0 with its head towards +z; `length` is that of the whole animal.
 */
export class JointedBones {
  readonly group = new THREE.Group(); private skull: Pieces;
  constructor(length: number, high: boolean, kind: 'dendrerpeton' | 'petrolacosaurus' | 'haptodus' = 'dendrerpeton', young = 0, seed = 11) {
    const L = length, slim = kind === 'petrolacosaurus', stout = kind === 'haptodus', whole = slim || stout, flip = slim && seed % 2 ? -1 : 1, r = rng(seed), h = new WalkerHide(kind, young, (high ? 2.6 : 1.5) * (slim ? 1.25 : 1)), P = h.plan, bone = new THREE.MeshStandardMaterial({ color: 0xd3bf98, roughness: 0.6 }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new V(), size = new V();
    interface Bit { x: number; z: number; long: number; wide?: number; yaw: number; y?: number }
    const lay = (g: THREE.BufferGeometry, all: Bit[]) => { const o = new THREE.InstancedMesh(g, bone, all.length); all.forEach((b, i) => o.setMatrixAt(i, M.compose(at.set(b.x * L, (b.y ?? 0.006) * L, b.z * L), q.setFromEuler(e.set((r() - 0.5) * 0.06, b.yaw + (r() - 0.5) * 0.07, 0)), size.set(b.long * (b.wide ?? 1) * L, b.long * (b.wide ?? 1) * L, b.long * L)))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); };
    // The back lies in a shallow curve, and its tail bends farther.
    const bend = (z: number) => (slim ? flip * (0.02 * Math.sin((z - 0.05) * 7) + 0.9 * clamp(z - 0.3) ** 1.6 - 1.15 * clamp(0.02 - z) ** 2) : stout ? 0.03 * Math.sin((z + 0.05) * 5.5) + 0.95 * clamp(-0.1 - z) ** 1.9 : 0.035 * Math.sin((z + 0.1) * 5) - 0.16 * clamp(-0.12 - z) ** 1.5 * 2), slope = (z: number) => (bend(z + 0.004) - bend(z - 0.004)) / 0.008, turned = (x: number, z: number, d: number): [number, number] => { const a = Math.atan(slope(z)); return [bend(z) + x * Math.cos(a) + d * Math.sin(a), z - x * Math.sin(a) + d * Math.cos(a)]; };
    const back: Bit[] = []; for (let z = P.neck - 0.006; z > (whole ? -0.49 : -0.41);) { const tail = clamp((P.hip - z) / (slim ? 0.52 : stout ? 0.46 : 0.4)), nape = slim && z > P.arm.root[2] + 0.012, long = slim ? (nape ? 0.0135 : lerp(0.0108, 0.0078, tail)) : stout ? lerp(0.0152, 0.0088, tail) : lerp(0.0185, 0.0125, tail); back.push({ x: bend(z), z, long: long * 1.04, wide: slim ? (nape ? 0.8 : 1.15 - 0.72 * tail) : stout ? 1.3 - 0.9 * tail : 1.25 - 0.45 * tail, yaw: Math.atan(slope(z)), y: 0.011 }); z -= long * 1.1; } lay(spool(), back);
    // Short, nearly straight ribs on both sides, the longest just behind the shoulders.
    const ribs: Bit[] = []; for (const b of back) if (b.z < P.neck - 0.02 && b.z > P.hip + 0.01) for (const s of [-1, 1]) { if (slim && b.z > P.arm.root[2] + 0.02) continue; const long = slim ? 0.03 + 0.019 * Math.exp(-(((b.z - P.arm.root[2] + 0.06) / 0.075) ** 2)) : stout ? 0.04 + 0.032 * Math.exp(-(((b.z - P.arm.root[2] + 0.07) / 0.09) ** 2)) : 0.031 + 0.03 * Math.exp(-(((b.z - P.arm.root[2] + 0.025) / 0.075) ** 2)), [x, z] = turned(s * (long * 0.46 + 0.012), b.z, -0.012); ribs.push({ x, z, long, wide: slim ? 0.8 : 1, yaw: Math.atan(slope(b.z)) + (s > 0 ? 0.42 : Math.PI - 0.42), y: 0.004 }); } lay(rib(), ribs);
    const limbs: Bit[] = [], toes: Bit[] = [], rod = (a: [number, number], b: [number, number], wide: number, into = limbs) => into.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, long: Math.hypot(b[0] - a[0], b[1] - a[1]), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), wide });
    for (const s of [-1, 1]) for (const fore of [true, false]) {
      const l = fore ? P.arm : P.leg, swing = fore ? (s > 0 ? 0.35 : -0.15) : s > 0 ? -0.45 : 0.1, up = slim ? 0.078 : 0.072, low = slim ? 0.076 : stout ? 0.062 : 0.05, thin = slim ? 0.6 : 1, root = turned(s * (fore ? 0.045 : 0.03), l.root[2], 0), A = s * (Math.PI / 2 + (fore ? 0.35 : -0.3) - swing), B = s * (Math.PI / 2 - (fore ? 0.75 : 0.95) - swing), knee: [number, number] = [root[0] + Math.sin(A) * up, root[1] + Math.cos(A) * up], foot: [number, number] = [knee[0] + Math.sin(B) * low, knee[1] + Math.cos(B) * low];
      rod(root, knee, (fore || !slim ? 1.25 : 1.5) * thin); for (const d of [-0.006, 0.006]) { const c: [number, number] = [Math.cos(B) * d, -Math.sin(B) * d]; rod([knee[0] + c[0] + Math.sin(B) * 0.006, knee[1] + c[1] + Math.cos(B) * 0.006], [foot[0] + c[0], foot[1] + c[1]], 0.85 * (slim ? 0.68 : 1)); }
      l.toes.forEach((k, i) => { const w = B + s * ((i / (l.toes.length - 1) - 0.5) * 1.15 + 0.15); let p: [number, number] = [foot[0] + Math.sin(w) * 0.016, foot[1] + Math.cos(w) * 0.016]; for (const part of slim ? [0.017, 0.0115, 0.0085, 0.0055] : stout ? [0.0165, 0.011, 0.0085, 0.0065] : [0.019, 0.013, 0.009]) { const long = part * k, b: [number, number] = [p[0] + Math.sin(w) * long, p[1] + Math.cos(w) * long]; rod(p, b, slim ? 1 : 1.35, toes); p = [b[0] + Math.sin(w) * 0.002, b[1] + Math.cos(w) * 0.002]; } });
    }
    lay(shaft(), limbs); lay(shaft(), toes); const sh = P.arm.root[2]; lay(plate(), [[0, 0.0, 0.085, 0], [0.034, 0.012, 0.06, 1.1], [-0.034, 0.012, 0.06, -1.1], [0.03, -0.006, 0.05, 0.25], [-0.03, -0.006, 0.05, -0.25]].map((b) => (slim ? b.map((n, i) => (i < 3 ? n * 0.55 : n)) : b)).map(([x, z, long, yaw]) => { const [a, b] = turned(x, sh + z, 0); return { x: a, z: b, long, yaw, y: 0.001 }; }));
    lay(plate(), [1, -1].map((s) => { const [x, z] = turned(s * 0.019, P.hip, 0); return { x, z, long: slim ? 0.04 : 0.05, wide: 0.9, yaw: s * 0.35, y: 0.003 }; }));
    // The skull lies where it was, with its jaw under it. Openings are left for the eyes.
    const E = P.eye, eye: P3 = [E.x, P.mid(E.z) + P.up(E.z) * 0.74, E.z], s = new Stance(h); s.length = L; s.place.set(0, 0, 0); this.skull = new Pieces(h, { ...SKIN[kind], blotch: undefined } as any, [['neck'], ['jaw']], (p) => p[2] > P.neck + 0.004 && Math.hypot(Math.abs(p[0]) - eye[0], (p[1] - eye[1]) * 0.6, p[2] - eye[2]) > E.r * (slim ? 1.35 : 1.15)); { const m = this.skull.herd.mesh.material as THREE.MeshPhysicalNodeMaterial; m.colorNode = vec4(mix(vec3(0.46, 0.36, 0.2), vec3(0.67, 0.54, 0.33), (mx_noise_float((positionGeometry as any).mul(60)) as any).add(0.7).clamp(0, 1)), 1) as any; }
    for (const i of [0, 1]) this.skull.show(i, s, { x: bend(P.neck) * L, y: (slim ? 0.004 : 0.012) * L, z: 0, yaw: slim ? Math.atan(slope(P.neck)) : 0, roll: 0 }, 0); this.group.add(this.skull.herd.mesh);
  }
}
