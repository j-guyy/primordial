import * as THREE from 'three/webgpu';
import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { SIDNEYIA } from '../data/sidneyia.ts';
import { assemble, type Plate } from './shell.ts';
import type { Anatomy } from './walker.ts';

/**
 * Sidneyia inexpectans: a broad, smooth-backed hunter with a short head, overlapping body plates,
 * a narrow ringed abdomen and a tail fan. Same axes and units as the trilobite.
 */
const HALF = SIDNEYIA.bodyLength.value / 2, HEAD_BACK = HALF - 1.6;
const N = SIDNEYIA.thoraxSegments.value, SEG = 0.93, THORAX_BACK = HEAD_BACK - N * SEG;
const RINGS = SIDNEYIA.abdomenSegments.value, RING = 1.84 / RINGS, FAN = THORAX_BACK - RINGS * RING;
const ABDOMEN = (RINGS * RING) / SIDNEYIA.abdomenLengthToWidth.value / 2;
const WIDTHS = [2.28, 2.52, 2.66, 2.7, 2.62, 2.44, 2.18, 1.86, 1.5];
const BASE = new THREE.Color(0x5e3525), DARK = new THREE.Color(0x1a0d09), PALE = new THREE.Color(0xb08560), PAINT = [BASE, DARK, PALE];

function width(z: number): number {
  if (z > HEAD_BACK) return 2.2 * Math.sqrt(Math.max(0, 1 - ((z - HEAD_BACK) / (HALF - HEAD_BACK)) ** 2.4));
  if (z < THORAX_BACK) return ABDOMEN;
  const t = clamp((HEAD_BACK - z) / SEG - 0.5, 0, N - 1), i = Math.min(N - 2, Math.floor(t)); return lerp(WIDTHS[i], WIDTHS[i + 1], t - i);
}

/** A double-walled plate from a map of (across -1..1, along 0..1) to a point; `shade` darkens it. */
export function sheet(nu: number, nv: number, point: (u: number, v: number) => [number, number, number], shade: (u: number, v: number) => number, thick = 0.07, [BASE, DARK, PALE] = PAINT): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], c = new THREE.Color(), row = nu + 1, layer = row * (nv + 1);
  for (const side of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const s = (i / nu) * 2 - 1, u = lerp(s, Math.sin((s * Math.PI) / 2), 0.5), v = j / nv, [x, y, z] = point(u, v);
    pos.push(x, y - side * thick * (1 - Math.abs(u) ** 10), z); uv.push(x * 0.2, z * 0.2);
    const blotch = fbm(x * 0.9 + 60, z * 0.9 + 60, 4, 15), speck = fbm(x * 7 + 60, z * 7 + 60, 2, 19);
    c.copy(BASE).lerp(PALE, smooth(0.5, 0.78, blotch) * 0.4).lerp(DARK, smooth(0.5, 0.72, speck) * 0.4).lerp(DARK, clamp(shade(u, v))).lerp(PALE, smooth(0.9, 1, Math.abs(u)) * 0.45);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i, b = a + 1, d = a + row, e = d + 1, o = layer;
    idx.push(a, b, d, b, e, d, o + a, o + d, o + b, o + b, o + d, o + e);
  }
  for (const j of [0, nv]) for (let i = 0; i < nu; i++) { const a = j * row + i, b = a + 1, p = a + layer, q = b + layer; if (j === 0) idx.push(a, p, b, b, p, q); else idx.push(a, b, p, b, q, p); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function buildPlates(): Plate[] {
  const out: Plate[] = [], arch = (u: number, h: number) => h * (1 - Math.abs(u) ** 2.3) + 0.12;
  // Head: a short, wide shield with a notch on each side that the stalked eyes look out of.
  out.push(assemble([sheet(110, 48, (u, v) => {
    const z = lerp(HALF, HEAD_BACK - 0.12, 1 - Math.cos((v * Math.PI) / 2)), notch = 0.42 * Math.exp(-(((z - EYE.z) / 0.3) ** 2));
    const W = Math.max(0.02, width(Math.max(z, HEAD_BACK + 0.001)) - notch * smooth(0.7, 1, Math.abs(u)));
    return [u * W, arch(u, 0.88 * Math.pow(W / 2.2, 0.7)) - 0.05 * Math.exp(-(((Math.abs(u) - 0.88) / 0.04) ** 2)), z - HEAD_BACK];
  }, (u, v) => 0.5 * Math.exp(-(((Math.abs(u) - 0.88) / 0.05) ** 2)) + 0.35 * smooth(0.9, 1, v))], HEAD_BACK));

  for (let i = 0; i < N; i++) {
    const front = HEAD_BACK - i * SEG, mid = front - SEG / 2, W = WIDTHS[i], W2 = WIDTHS[Math.min(N - 1, i + 1)], sweep = lerp(0.12, 0.75, i / (N - 1)), H = 0.95 * Math.pow(W / 2.7, 0.6);
    out.push(assemble([sheet(96, 18, (u, v) => {
      const a = Math.abs(u), w = lerp(W, lerp(W, W2, 0.4), v), z = front - v * SEG * 1.3 - sweep * a ** 3 * (0.35 + 0.65 * v) + 0.1 * (1 - v) * a ** 6;
      // Each plate slopes up to its back edge and rides over the front of the next one.
      return [u * w, arch(u, H) + 0.1 * v - 0.05 * Math.exp(-(((v - 0.16) / 0.05) ** 2)) * (1 - a ** 6), z - mid];
    }, (u, v) => 0.55 * Math.exp(-(((v - 0.16) / 0.06) ** 2)) + 0.6 * smooth(0.86, 1, v) + 0.12 * (Math.sin(v * 60) > 0.6 ? 1 : 0))], mid));
  }
  for (let i = 0; i < RINGS; i++) {
    const front = THORAX_BACK - i * RING, mid = front - RING / 2;
    out.push(assemble([sheet(64, 14, (u, v) => {
      const q = u * Math.PI * 0.72, r = ABDOMEN * lerp(1.02, 0.94, i / RINGS + v / RINGS) * (1 + 0.05 * v);
      return [Math.sin(q) * r, 0.42 + Math.cos(q) * r * 0.72 + 0.03 * v, front - v * RING * 1.14 - mid];
    }, (_, v) => 0.6 * smooth(0.82, 1, v) + 0.4 * (1 - smooth(0, 0.12, v)))], mid));
  }
  // Tail fan: a central plate with a broad fluke on each side.
  const blade = (length: number, wide: number, x: number, turn: number, y: number) => sheet(36, 30, (u, v) => {
    const w = wide * Math.sin(Math.PI * Math.pow(0.06 + 0.86 * v, 0.72)), px = u * w, l = v * length;
    return [x + Math.cos(turn) * px + Math.sin(turn) * l, y + 0.1 * (1 - u * u) - 0.16 * v, Math.sin(turn) * px - Math.cos(turn) * l];
  }, (u, v) => 0.35 * Math.exp(-((u / 0.06) ** 2)) + 0.18 * (Math.sin(u * 40) > 0.4 ? 1 : 0) * smooth(0.3, 0.7, v), 0.05);
  out.push(assemble([blade(1.45, 0.5, 0, 0, 0.5), blade(1.75, 0.62, 0.34, 0.62, 0.4), blade(1.75, 0.62, -0.34, -0.62, 0.4)], FAN + 0.12));
  return out;
}

const EYE = { x: 2.02, y: 0.5, z: HEAD_BACK + 0.62 };

function buildEye(side: number): THREE.BufferGeometry {
  const stalk = new THREE.CapsuleGeometry(0.11, 0.42, 6, 14).rotateZ(side * -1.1).translate(side * (EYE.x - 0.16), EYE.y - 0.1, 0);
  const ball = new THREE.SphereGeometry(0.27, 40, 28).scale(0.85, 0.9, 1.1).translate(side * (EYE.x + 0.1), EYE.y + 0.05, 0);
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  return assemble([paint(stalk, BASE), paint(ball, new THREE.Color(0x0a0605))], 0).geometry.translate(0, 0, EYE.z - HEAD_BACK);
}

const headLegs = SIDNEYIA.headLegPairs.value, [g0, g1] = SIDNEYIA.gillPairs.value;
let made: Plate[] | null = null;

export const sidneyia: Anatomy = {
  half: HALF, width: 2.7,
  plates: () => (made ??= buildPlates()), eyes: () => [buildEye(1), buildEye(-1)],
  legs: Array.from({ length: headLegs + N }, (_, i) => {
    const z = i < headLegs ? HALF - 0.75 - i * 0.42 : HEAD_BACK - (i - headLegs + 0.5) * SEG, size = i < headLegs ? 0.7 + i * 0.08 : lerp(1, 0.62, Math.max(0, (i - headLegs - 4) / (N - 5)));
    return { z, size, hipX: Math.min(0.75, width(z) * 0.34), hipY: 0.12, restX: width(z) * 0.82 + 0.75 * size, restZ: z + (i < headLegs ? 0.7 - i * 0.2 : i > headLegs + 5 ? -0.45 : 0), fore: i < headLegs, gill: i + 1 >= g0 && i + 1 <= g1 };
  }),
  legLength: 3.9, legWidth: 0.36, gillLength: 1.6, ride: 1.25, stride: 2.5,
  belly: { x: 0.95, y: 0.42, z: HALF * 0.74, lift: 0.3 },
  feelers: [{ root: [0.55, 0.1, HALF - 0.45], dir: [0.6, 0.1, 1], length: 5.6, radius: 0.075, rings: 60 }],
  limb: 0x553424, gill: 0x6e3a2e,
  walk: SIDNEYIA.walkSpeed.value, run: SIDNEYIA.burstSpeed.value, swim: SIDNEYIA.burstSpeed.value, turn: 1.7,
};
