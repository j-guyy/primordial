import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { OLENOIDES } from '../data/olenoides.ts';

/**
 * The exoskeleton of Olenoides serratus as one height function over the body plan,
 * cut into head, seven thorax segments and tail shield so that it can flex.
 * Local axes: +z is forwards, y is up, x is sideways. Units are centimetres.
 */
export const HALF = OLENOIDES.bodyLength.value / 2;
export const HEAD_Z = HALF / 3, TAIL_Z = -HALF / 3; // head, thorax and tail are about equally long
const SEGMENTS = OLENOIDES.thoraxSegments.value;
const SEG = (HEAD_Z - TAIL_Z) / SEGMENTS;

export function halfWidth(z: number): number {
  if (z > HEAD_Z) return 2.32 * Math.sqrt(Math.max(0, 1 - ((z - HEAD_Z) / (HALF - HEAD_Z)) ** 2));
  if (z > TAIL_Z) return lerp(2.1, 2.32, (z - TAIL_Z) / (HEAD_Z - TAIL_Z));
  return 2.1 * Math.sqrt(Math.max(0, 1 - ((TAIL_Z - z) / (HALF + TAIL_Z)) ** 2));
}

/** Half width of the raised central lobe: parallel-sided and rounded in front on the head, tapering to the tail. */
export function axisHalf(z: number): number {
  if (z > HEAD_Z) {
    const front = clamp((z - (HALF - 0.75)) / 0.6);
    return 0.66 * Math.sqrt(Math.max(0, 1 - front * front));
  }
  if (z > TAIL_Z) return lerp(0.53, 0.66, (z - TAIL_Z) / (HEAD_Z - TAIL_Z));
  const t = clamp((TAIL_Z - z) / 2.0);
  return 0.53 * Math.sqrt(Math.max(0, 1 - t ** 2.2)) * lerp(1, 0.75, t);
}

const groove = (d: number, w: number) => Math.exp(-((d / w) ** 2));

export interface Sample { y: number; dark: number }
/** A trilobite back as a height function over its outline. */
export interface Form { half: number; halfWidth(z: number): number; surface(x: number, z: number): Sample; base: THREE.Color; dark: THREE.Color; pale: THREE.Color; thick: number }

function surface(x: number, z: number): Sample {
  const W = Math.max(halfWidth(z), 1e-3), a = axisHalf(z), ax = Math.abs(x), u = clamp(ax / W);
  const fullness = Math.pow(W / 2.32, 0.55);
  let dark = 0;
  // Pleural lobes: nearly flat near the axis, then bending down to the margin.
  let y = 0.62 * fullness * (1 - Math.pow(u, 3.1)) + 0.05;
  if (a > 0.02 && ax < a) {
    const k = 1 - (ax / a) ** 2;
    const lift = z > HEAD_Z ? 0.46 : z > TAIL_Z ? 0.36 : 0.36 * (a / 0.53);
    const nose = z > HEAD_Z ? clamp((z - (HALF - 1.25)) / 1.1) : 0;
    y += lift * Math.pow(k, 0.55) * Math.sqrt(1 - nose * nose);
  }
  const axial = a > 0.05 ? groove(ax - a, 0.075) : 0;
  y -= 0.075 * axial; dark += 0.7 * axial;

  if (z > HEAD_Z) {
    // Raised rim, the furrow at the back of the head, faint side furrows and the eye ridge.
    const rim = groove(u - 0.9, 0.035) * smooth(0, 0.3, W);
    y -= 0.07 * rim; dark += 0.5 * rim;
    y += 0.06 * groove(u - 0.97, 0.03);
    const back = groove(z - (HEAD_Z + 0.3), 0.05);
    y -= 0.075 * back; dark += 0.6 * back;
    if (ax < a) for (const fz of [HEAD_Z + 0.75, HEAD_Z + 1.12, HEAD_Z + 1.45]) {
      const f = groove(z - fz + 0.35 * (a - ax), 0.045) * smooth(0.22, 0.6, ax);
      y -= 0.05 * f; dark += 0.35 * f;
    }
    const ridgeZ = lerp(HALF - 0.75, HEAD_Z + 1.05, clamp((ax - 0.55) / 0.75));
    y += 0.06 * groove(z - ridgeZ, 0.07) * smooth(0.5, 0.7, ax) * (1 - smooth(1.25, 1.4, ax));
    const ex = ax - EYE.x, ez = z - EYE.z;
    y += 0.17 * Math.exp(-((ex / 0.26) ** 2 + (ez / 0.4) ** 2));
  } else if (z > TAIL_Z) {
    const t = (((HEAD_Z - z) / SEG) % 1 + 1) % 1;
    if (ax < a) {
      y += 0.075 * Math.sin(Math.PI * t) ** 0.7;
      const f = groove(t - 0.2, 0.09); y -= 0.05 * f; dark += 0.4 * f;
    } else {
      const f = groove(t - 0.32 - 0.34 * u, 0.12) * (1 - smooth(0.8, 0.95, u));
      y += 0.035 * Math.sin(Math.PI * t) - 0.075 * f; dark += 0.55 * f;
    }
    y += 0.03 * t; // each segment tucks under the one in front
  } else {
    const rings = OLENOIDES.pygidialRings.value, d = TAIL_Z - z;
    if (ax < a) {
      const t = (d / (1.95 / rings)) % 1;
      const f = groove(Math.min(t, 1 - t), 0.16); y -= 0.06 * f; dark += 0.5 * f;
    } else {
      const q = (d - 0.6 * (ax - a)) / 0.4, t = ((q % 1) + 1) % 1;
      const f = groove(Math.min(t, 1 - t), 0.16) * (1 - smooth(0.74, 0.9, u)) * smooth(0.25, 0.6, W);
      y -= 0.065 * f; dark += 0.5 * f;
      const fine = groove(Math.abs(t - 0.5), 0.07) * (1 - smooth(0.6, 0.8, u)) * smooth(0.25, 0.6, W);
      y -= 0.025 * fine; dark += 0.15 * fine;
    }
  }
  return { y, dark: clamp(dark) };
}

export const EYE = { x: 1.3, z: HEAD_Z + 0.95 };

const BASE = new THREE.Color(0x7a6036), DARK = new THREE.Color(0x241a0e), PALE = new THREE.Color(0xc2a468), SPINE = new THREE.Color(0xb99a5c);

const OLENOIDES_FORM: Form = { half: HALF, halfWidth, surface, base: BASE, dark: DARK, pale: PALE, thick: 0.09 };
const plate = (z0: number, z1: number, nx: number, nz: number, pivotZ: number, front = z0, back = z1) => formPlate(OLENOIDES_FORM, z0, z1, nx, nz, pivotZ, front, back);

export function formPlate(form: Form, z0: number, z1: number, nx: number, nz: number, pivotZ: number, front = z0, back = z1): THREE.BufferGeometry {
  const { half: HALF, halfWidth, surface, base: BASE, dark: DARK, pale: PALE, thick } = form;
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  for (const side of [0, 1]) for (let j = 0; j <= nz; j++) {
    const k = j / nz;
    // Pack rows closer together where the outline closes, so that the ends stay round.
    const z = z0 > HALF - 0.01 ? lerp(z0, z1, 1 - Math.cos((k * Math.PI) / 2))
      : z1 < -HALF + 0.01 ? lerp(z0, z1, Math.sin((k * Math.PI) / 2)) : lerp(z0, z1, k);
    const W = halfWidth(z);
    for (let i = 0; i <= nx; i++) {
      const s = (i / nx) * 2 - 1, x = Math.sin((s * Math.PI) / 2) * 0.35 * W + s * 0.65 * W;
      const p = surface(x, clamp(z, back + 1e-3, front - 1e-3)), u = Math.abs(x) / Math.max(W, 1e-3);
      const y = side === 0 ? p.y : p.y - thick * (1 - u ** 10) * smooth(0, 0.5, W);
      pos.push(x, y, z - pivotZ); uv.push(x * 0.22, z * 0.22);
      const blotch = fbm(x * 1.7 + 40, z * 1.7 + 40, 4, 5), speck = fbm(x * 9 + 40, z * 9 + 40, 2, 9);
      c.copy(BASE).lerp(PALE, smooth(0.45, 0.72, blotch) * 0.65).lerp(DARK, smooth(0.55, 0.75, speck) * 0.35);
      c.lerp(DARK, p.dark * 0.75).lerp(PALE, smooth(0.86, 1, u) * 0.6);
      if (side === 1) c.lerp(PALE, 0.5);
      col.push(c.r, c.g, c.b);
    }
  }
  const row = nx + 1, layer = row * (nz + 1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * row + i, b = a + 1, d = a + row, e = d + 1;
    idx.push(a, b, d, b, e, d);
    const o = layer; idx.push(o + a, o + d, o + b, o + b, o + d, o + e);
  }
  // Close the front and back edges so that no gap shows when the body flexes.
  for (const j of [0, nz]) for (let i = 0; i < nx; i++) {
    const a = j * row + i, b = a + 1, a2 = a + layer, b2 = b + layer;
    if (j === 0) idx.push(a, a2, b, b, a2, b2); else idx.push(a, b, a2, b, b2, a2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** A tapering, curved tube coloured from shell brown at the base to pale at the tip. */
export function spike(points: THREE.Vector3[], radius: number, rings = 14, sides = 8, tip = 0.04, from = BASE, to = SPINE): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, rings, radius, sides, false);
  const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
  const c = new THREE.Color(), centre = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, r = i ? lerp(1, tip, Math.pow(t, 0.85)) : 0.04; // the root is closed too, for whoever looks at it from the front
    curve.getPointAt(t, centre);
    c.copy(from).lerp(to, smooth(0.05, 0.6, t));
    for (let k = 0; k <= sides; k++) {
      const n = i * (sides + 1) + k;
      v.fromBufferAttribute(p, n).sub(centre).multiplyScalar(r).add(centre);
      p.setXYZ(n, v.x, v.y, v.z); col.set([c.r, c.g, c.b], n * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface Plate { geometry: THREE.BufferGeometry; pivotZ: number }

/** Head, thorax segments from front to back, then tail. */
export function buildPlates(): Plate[] {
  const out: Plate[] = [], rand = rng(11);
  const mirror = (f: (s: number) => THREE.BufferGeometry) => [f(1), f(-1)];
  const add = (parts: THREE.BufferGeometry[], pivotZ: number) =>
    out.push(assemble(parts, pivotZ));
  const shift = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, -z);

  const headPivot = HEAD_Z;
  add([plate(HALF, HEAD_Z - 0.04, 150, 96, headPivot, HALF + 1, HEAD_Z),
    ...mirror((s) => shift(spike([V(s * 2.22, 0.12, HEAD_Z + 0.3), V(s * 2.5, 0.12, HEAD_Z - 0.15), V(s * 2.66, 0.1, HEAD_Z - 0.65), V(s * 2.68, 0.07, HEAD_Z - 1.12)], 0.12, 20, 10), headPivot)),
    shift(spike([V(0, 0.98, HEAD_Z + 0.12), V(0, 1.16, HEAD_Z - 0.08), V(0, 1.24, HEAD_Z - 0.38)], 0.07), headPivot),
  ], headPivot);

  for (let i = 0; i < SEGMENTS; i++) {
    const front = HEAD_Z - i * SEG, back = front - SEG, mid = (front + back) / 2, W = halfWidth(mid);
    const j = (rand() - 0.5) * 0.06;
    add([plate(front, back - 0.035, 120, 16, mid, front, back),
      ...mirror((s) => shift(spike([V(s * (W - 0.12), 0.13, mid), V(s * (W + 0.12), 0.09, mid - 0.14), V(s * (W + 0.26), 0.04, mid - 0.42 + j), V(s * (W + 0.3), 0, mid - 0.72 + j)], 0.1, 14, 8), mid)),
      shift(spike([V(0, 1.02, back + 0.1), V(0, 1.18, back - 0.06), V(0, 1.27, back - 0.34)], 0.055), mid),
    ], mid);
  }

  const n = OLENOIDES.pygidialSpinePairs.value, tail: THREE.BufferGeometry[] = [plate(TAIL_Z, -HALF, 130, 90, TAIL_Z)];
  for (let i = 0; i < n; i++) {
    const a = lerp(0.12, 1.3, i / (n - 1)), z = TAIL_Z - Math.sin(a) * 2.36, x = Math.cos(a) * 2.04, len = lerp(0.95, 0.6, i / (n - 1));
    tail.push(...mirror((s) => shift(spike([V(s * x * 0.95, 0.11, z + 0.08), V(s * (x + 0.1), 0.08, z - 0.12), V(s * (x + 0.12), 0.05, z - len * 0.6), V(s * (x + 0.04), 0.03, z - len)], 0.095, 14, 8), TAIL_Z)));
  }
  tail.push(shift(spike([V(0, 0.92, TAIL_Z - 0.25), V(0, 1.08, TAIL_Z - 0.42), V(0, 1.14, TAIL_Z - 0.7)], 0.05), TAIL_Z));
  add(tail, TAIL_Z);
  return out;
}

/** Joins the pieces of one plate and notes where the plate sits along the body, which the bite scar needs. */
export function assemble(parts: THREE.BufferGeometry[], pivotZ: number): Plate {
  const geometry = mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p).map(keepNormals));
  geometry.setAttribute('bodyZ', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(pivotZ), 1));
  return { geometry, pivotZ };
}

function keepNormals(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

/** Kidney-shaped compound eye with a lens pattern raised out of the surface. */
export function buildEye(side: number, size = [0.14, 0.15, 0.31], at = [EYE.x + 0.04, surface(EYE.x, EYE.z).y - 0.01, EYE.z - HEAD_Z]): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 96, 64);
  const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.atan2(z, x) * 26, ph = y * 22;
    const lens = Math.max(0, Math.cos(th + (Math.round(ph) % 2) * Math.PI) * Math.cos(ph * Math.PI));
    const r = 1 + 0.01 * lens;
    x *= size[0] * r; y *= size[1] * r; z *= size[2] * r;
    x -= 0.55 * z * z; // bowed outwards
    p.setXYZ(i, side * x, y, z);
    const v = 0.012 + 0.02 * lens; col.set([v * 1.6, v, v * 0.6], i * 3);
  }
  if (side < 0) g.setIndex(Array.from(g.index!.array).map((_, i, a) => a[i - (i % 3) + [0, 2, 1][i % 3]]));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g.translate(side * at[0], at[1], at[2]);
}

/** One leg segment along +x, one unit long, with the spines trilobites carry underneath. */
export function buildPodomere(spines: boolean): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(0.5 * (0.72 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.22 * smooth(0.8, 0.95, t)) * (i === 0 || i === 10 ? 0.55 : 1), t));
  }
  const body = new THREE.LatheGeometry(pts, 12).rotateZ(-Math.PI / 2).toNonIndexed();
  const parts = [body];
  if (spines) for (const [t, len, z] of [[0.35, 0.75, 0.15], [0.62, 0.9, -0.15], [0.9, 1.1, 0]] as const) {
    parts.push(new THREE.ConeGeometry(0.1, len, 5).rotateZ(Math.PI + 0.35).translate(t + 0.05, -0.42 - len / 2, z).toNonIndexed());
  }
  for (const g of parts) g.computeVertexNormals();
  return mergeGeometries(parts);
}

/** The feathery gill branch: a blade with a comb of flat lamellae. Runs along +x, one unit long. */
export function buildGill(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(1, 0.035, 0.12, 10, 1, 1).translate(0.5, 0, 0).toNonIndexed()];
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26, len = 0.5 * Math.sin(Math.PI * (0.18 + 0.76 * t));
    parts.push(new THREE.BoxGeometry(0.02, 0.012, len, 1, 1, 4).rotateX(0.18).rotateY(0.25).translate(t + 0.06, -0.02, -len / 2 - 0.04).toNonIndexed());
  }
  return mergeGeometries(parts);
}

export { SEG as SEGMENT_LENGTH };
