import * as THREE from 'three/webgpu';
import { lerp, rng } from '../core/noise.ts';

/**
 * The underside of Lepidaster as the fossils show it, seen from above: thirteen arms, each with a groove from the mouth to the tip, a row of small plates to both sides of the groove and a row of larger ones along the edge.
 * The number and the lie of the rows follow the description in Herringshaw's thesis in outline only. `size` is how far it is across.
 */
const ARMS = 13, ROWS = 27, MOUTH = 0.1, RIM = 0.45;
/** Half the width of an arm at a distance from the middle, both as shares of the longest arm. */
const half = (r: number): number => (r < RIM ? r * 0.242 : lerp(0.108, 0.034, (r - RIM) / (1 - RIM)));
export function starFossil(size: number, seed = 4): THREE.Group {
  const R = size / 2, g = new THREE.Group(), rand = rng(seed), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3(), c = new THREE.Color();
  const ball = new THREE.SphereGeometry(1, 12, 8), plates: [number, number, number, number, number, number, number][] = [], bed: typeof plates = [];
  for (let i = 0; i < ARMS; i++) {
    const a = ((i + (rand() - 0.5) * 0.22) / ARMS) * Math.PI * 2, bend = (rand() - 0.5) * 0.55, short = 0.9 + rand() * 0.12; let x = Math.cos(a) * MOUTH, z = Math.sin(a) * MOUTH, way = a; const step = ((1 - MOUTH) / ROWS) * short;
    for (let j = 0; j < ROWS; j++) {
      const r = MOUTH + ((j + 0.5) / ROWS) * (1 - MOUTH), w = half(r), nx = -Math.sin(way), nz = Math.cos(way), tone = 0.72 + 0.28 * rand(); x += Math.cos(way) * step; z += Math.sin(way) * step; if (r > RIM * 0.8) way += (bend / ROWS) * 2.2;
      bed.push([x, z, way, step * 1.1, 0.02, w * 0.98, 0.2]); for (const s of [-1, 1]) {
        plates.push([x + nx * s * w * 0.4, z + nz * s * w * 0.4, way + s * 0.35, step * 0.43, 0.022 + 0.01 * rand(), Math.max(0.007, w * 0.2), tone]); plates.push([x + nx * s * w * 0.8, z + nz * s * w * 0.8, way, step * 0.52, 0.03 + 0.014 * (1 - r) + 0.006 * rand(), Math.max(0.009, w * 0.22), tone * (0.9 + 0.2 * rand())]);
      }
    }
    // Small scales fill the disc between the arms.
    for (let j = 0; j < 26; j++) { const b = a + Math.PI / ARMS + (rand() - 0.5) * 0.16, r = lerp(0.2, RIM * 0.98, Math.sqrt(rand())); plates.push([Math.cos(b) * r, Math.sin(b) * r, rand() * 6, 0.012, 0.02 + 0.006 * rand(), 0.009, 0.6 + 0.3 * rand()]); }
    // Pairs of strong plates point at the mouth from between the arms.
    for (const s of [-1, 1]) { const b = a + (Math.PI / ARMS) + s * 0.07; plates.push([Math.cos(b) * (MOUTH + 0.02), Math.sin(b) * (MOUTH + 0.02), b, 0.034, 0.034, 0.011, 1]); }
  }
  const lay = (list: typeof plates, m: THREE.Material) => { const o = new THREE.InstancedMesh(ball, m, list.length); list.forEach(([x, z, w, l, h, b, t], i) => { o.setMatrixAt(i, M.compose(v.set(x * R, 0, z * R), q.setFromEuler(e.set(0, -w, 0)), k.set(l * R, h * R, b * R))); o.setColorAt(i, c.setRGB(t, t * 0.97, t * 0.9)); }); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; g.add(o); };
  lay(bed, new THREE.MeshStandardNodeMaterial({ color: 0x8a7658, roughness: 0.9 })); const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * RIM * 0.93, R * RIM * 0.97, R * 0.03, 52), new THREE.MeshStandardNodeMaterial({ color: 0x9a8562, roughness: 0.9 })); g.add(disc); lay(plates, new THREE.MeshStandardNodeMaterial({ color: 0xe6d3ae, roughness: 0.75 })); return g;
}
