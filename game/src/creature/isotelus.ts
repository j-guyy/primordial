import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { ISOTELUS } from '../data/isotelus.ts';
import { assemble, buildEye, formPlate, spike, type Form, type Plate, type Sample } from './shell.ts';
import type { Anatomy } from './walker.ts';

/**
 * Isotelus maximus. The model is as long as the Olenoides one (7.2 units) and is scaled up five times in the game, so that
 * both share the walking. Its outline follows the Huffman Dam specimen: 37 cm long and 25.5 cm wide.
 */
const HALF = 3.6, WIDE = (HALF * ISOTELUS.width.value) / ISOTELUS.length.value, HEAD_Z = 1.22, TAIL_Z = -1.16, SEGMENTS = ISOTELUS.thoraxSegments.value, SEG = (HEAD_Z - TAIL_Z) / SEGMENTS;
export const ISOTELUS_LENGTH = HALF * 2;

/** A rounded triangle at both ends, almost the same at the head and the tail, with nearly parallel sides between them. */
export function isotelusWidth(z: number): number {
  const end = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(clamp(t), 1.75)), 0.66);
  if (z > HEAD_Z) return WIDE * end((z - HEAD_Z) / (HALF - HEAD_Z));
  if (z > TAIL_Z) { const t = (HEAD_Z - z) / (HEAD_Z - TAIL_Z); return WIDE * (0.9 - 0.02 * t); }
  return WIDE * 0.88 * end((TAIL_Z - z) / (HALF + TAIL_Z));
}
/** The middle lobe is very broad, and only faintly marked off. */
const axis = (z: number) => z > HEAD_Z ? lerp(1.12, 0.86, clamp((z - HEAD_Z) / 1.5)) : z > TAIL_Z ? lerp(0.98, 1.12, (z - TAIL_Z) / (HEAD_Z - TAIL_Z)) : 0.98 * (1 - 0.72 * clamp((TAIL_Z - z) / 2.1));
const groove = (d: number, w: number) => Math.exp(-((d / w) ** 2)), EYE = { x: 1.02, z: HEAD_Z + 0.82 };

function surface(x: number, z: number): Sample {
  const W = Math.max(isotelusWidth(z), 1e-3), ax = Math.abs(x), u = clamp(ax / W), a = axis(z), full = Math.pow(W / WIDE, 0.7), shield = z > HEAD_Z || z < TAIL_Z; let dark = 0;
  // One smooth arch from side to side, which flattens into a brim around the head and the tail.
  let y = 0.05 + 1.02 * full * Math.pow(1 - Math.pow(u, 2.15), 0.92);
  if (shield) { const brim = smooth(0.72, 0.97, u) * smooth(0.1, 0.8, W); y = lerp(y, 0.1 + 0.05 * u, brim * 0.62); y += 0.035 * groove(u - 0.985, 0.02); }
  const end = z > HEAD_Z ? 1 - smooth(HEAD_Z + 1.2, HEAD_Z + 2, z) : z < TAIL_Z ? 1 - smooth(1.2, 2.1, TAIL_Z - z) : 1;
  const furrow = groove(ax - a, shield ? 0.17 : 0.13) * end; y -= (shield ? 0.05 : 0.085) * furrow; if (ax < a) y += 0.055 * (1 - (ax / a) ** 2) * end;
  // The two dark strips along the back, and the dark patch under each eye.
  dark += 0.85 * groove(ax - a, 0.2) * end * (0.75 + 0.25 * Math.sin(z * 5.3));
  if (z > HEAD_Z) {
    const ex = ax - EYE.x, ez = z - EYE.z; y += 0.27 * Math.exp(-(((ex + 0.03) / 0.25) ** 2 + (ez / 0.36) ** 2)); dark += 0.9 * groove(Math.hypot((ex - 0.02) / 1, ez / 1.35) - 0.31, 0.075) * smooth(-0.02, 0.14, ex);
    // The line along which the head splits when it moults.
    const seam = groove(ax - (z > EYE.z ? lerp(EYE.x + 0.12, 0.3, clamp((z - EYE.z) / 1.15)) : lerp(EYE.x + 0.12, 1.75, clamp((EYE.z - z) / 0.82) ** 1.6)), 0.022) * (1 - smooth(HEAD_Z + 1.75, HEAD_Z + 2, z)); y -= 0.022 * seam; dark += 0.35 * seam;
    const back = groove(z - (HEAD_Z + 0.13), 0.05) * smooth(1, 0.85, u); y -= 0.03 * back; dark += 0.25 * back;
  } else if (z > TAIL_Z) {
    const t = ((((HEAD_Z - z) / SEG) % 1) + 1) % 1, bow = Math.sin(Math.PI * t); y += 0.062 * bow ** 0.8 - 0.03 * t;
    if (ax > a) { const f = groove(t - 0.34 - 0.2 * (ax - a), 0.13) * (1 - smooth(0.72, 0.9, u)); y -= 0.05 * f; dark += 0.3 * f; }
    const joint = groove(Math.min(t, 1 - t), 0.09); dark += 0.55 * joint;
  } else {
    const d = TAIL_Z - z, t = (d / 0.23) % 1, ring = groove(Math.min(t, 1 - t), 0.2) * (1 - smooth(0.9, 1.9, d)) * (1 - smooth(a * 0.9, a * 1.7, ax)); y -= 0.018 * ring; dark += 0.18 * ring;
  }
  // Fine terrace lines run round the brim.
  if (shield) { const line = Math.max(0, Math.sin(W * (1 - u) * 62)) * smooth(0.84, 0.92, u) * smooth(0.3, 0.9, W); y += 0.008 * line; dark += 0.22 * line; }
  return { y, dark: clamp(dark) };
}

const BASE = new THREE.Color(0x8d7446), DARK = new THREE.Color(0x24130b), PALE = new THREE.Color(0xcdb37a), FORM: Form = { half: HALF, halfWidth: isotelusWidth, surface, base: BASE, dark: DARK, pale: PALE, thick: 0.1 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The forked plate under the mouth. */
function fork(): THREE.BufferGeometry[] {
  const body = new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.62, 0.16, 0.5).translate(0, 0.12, HEAD_Z + 0.95), col = new Float32Array(body.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) BASE.toArray(col, i);
  body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return [body, ...[1, -1].map((s) => spike([V(s * 0.36, 0.08, HEAD_Z + 0.95), V(s * 0.46, 0.02, HEAD_Z + 0.55), V(s * 0.44, 0, HEAD_Z + 0.12)], 0.17, 12, 8, 0.25, BASE, DARK))].map((g) => g.translate(0, 0, -HEAD_Z));
}

function build(): Plate[] {
  const spine = [1, -1].map((s) => {
    // Long, flat spines sweep back from the corners of the head.
    const g = spike([V(s * WIDE * 0.8, 0.12, HEAD_Z + 0.6), V(s * WIDE * 0.925, 0.1, HEAD_Z + 0.05), V(s * WIDE * 0.955, 0.06, HEAD_Z - 0.75), V(s * WIDE * 0.93, 0.03, HEAD_Z - 1.75)], 0.24, 30, 12, 0.05, BASE, DARK), p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.09 + (p.getY(i) - 0.09) * 0.42); g.computeVertexNormals(); return g.translate(0, 0, -HEAD_Z);
  });
  const out = [assemble([formPlate(FORM, HALF, HEAD_Z - 0.05, 150, 110, HEAD_Z, HALF + 1, HEAD_Z), ...spine, ...fork()], HEAD_Z)];
  for (let i = 0; i < SEGMENTS; i++) { const front = HEAD_Z - i * SEG, back = front - SEG, mid = (front + back) / 2; out.push(assemble([formPlate(FORM, front, back - 0.05, 130, 16, mid, front, back)], mid)); }
  out.push(assemble([formPlate(FORM, TAIL_Z, -HALF, 140, 100, TAIL_Z)], TAIL_Z)); return out;
}

const { head, thorax, tail } = ISOTELUS.legPairs.value, rows: [number, number][] = [];
for (let i = 0; i < head; i++) rows.push([HEAD_Z + 0.75 - i * 0.3, 0.84 + i * 0.05]);
for (let i = 0; i < thorax; i++) rows.push([HEAD_Z - (i + 0.5) * SEG, 1]);
for (let i = 0; i < tail; i++) rows.push([TAIL_Z - 0.08 - i * 0.115, lerp(0.88, 0.3, i / (tail - 1))]);
let made: Plate[] | null = null;

export const isotelus: Anatomy = {
  half: HALF, width: WIDE,
  plates: () => (made ??= build()), eyes: () => [1, -1].map((s) => buildEye(s, [0.13, 0.15, 0.27], [EYE.x + 0.02, surface(EYE.x, EYE.z).y - 0.015, EYE.z - HEAD_Z])),
  legs: rows.map(([z, size]) => ({ z, size, hipX: 0.42 * size + 0.08, hipY: 0.1, restX: Math.min(isotelusWidth(z) * 0.84, 0.55 + 1.5 * size), restZ: z + (z > HEAD_Z ? 0.2 : z < TAIL_Z ? -0.12 : -0.05), fore: z > HEAD_Z, gill: z < HEAD_Z })),
  legLength: 2.1, legWidth: 0.2, gillLength: 0.95, ride: 0.56, stride: 1.35,
  belly: { x: 0.72, y: 0.26, z: HALF * 0.8, lift: 0.26 },
  feelers: [{ root: [0.42, -0.02, HALF - 0.75], dir: [0.5, 0.1, 1], length: 3.1, radius: 0.05, rings: 70 }],
  limb: 0x7a5f38, gill: 0x80503a,
  plough: { rate: 2.6, drag: 0.42, radius: 2.15, ahead: 1.25 },
  curl: { hinge: 0.55, turn: 3.32, back: 1.6, lift: 0.95 },
  walk: ISOTELUS.walkSpeed.value, run: ISOTELUS.walkSpeed.value * 1.8, swim: 0, turn: 1.5,
};
