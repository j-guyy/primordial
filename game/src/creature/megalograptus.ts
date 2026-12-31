import * as THREE from 'three/webgpu';
import { clamp, damp, fbm, lerp, smooth } from '../core/noise.ts';
import { MEGALOGRAPTUS } from '../data/hunters.ts';
import { assemble, spike, type Plate } from './shell.ts';
import { sheet } from './sidneyia.ts';
import { cameraViewMatrix, normalView, texture as sample, uv, vec4, vertexColor } from 'three/tsl';
import { cuticleTexture } from '../world/textures.ts';
import { HIDE, hollow } from '../world/wet.ts';
import { Walker, type Anatomy, type Ground, type Puff } from './walker.ts';

/**
 * Megalograptus, a sea scorpion. The model is 13 units long like the Sidneyia one, and is scaled up in the game, so that both share
 * the walking and the hunting. The squarish head, the body widest at the third segment, the huge spiny front limbs, the paddles and
 * the blades beside the tail spine follow M. ohioensis. Its back is known to show black scales on light brown skin, as here; the rest of the colours are guesses.
 */
const HALF = 6.5, HEAD = 2.05, HEAD_BACK = HALF - HEAD, BROAD = 7, NARROW = 5, SEG = 0.74, RING = 0.6, TRUNK = HEAD_BACK - BROAD * SEG, END = TRUNK - NARROW * RING;
const WIDTHS = [1.72, 1.98, 2.12, 2.06, 1.92, 1.7, 1.42, 0.92, 0.84, 0.77, 0.7, 0.64], N = BROAD + NARROW;
const BASE = new THREE.Color(0x967a48), DARK = new THREE.Color(0x15110a), PALE = new THREE.Color(0xc9b078), RED = new THREE.Color(0x834826), LIMB = new THREE.Color(0xa07c46), PAINT = [BASE, DARK, PALE];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), EYE = { x: 1.18, y: 0.62, z: HEAD_BACK + 1.42 };

/** Small dark scales in staggered rows, by the distance in units of the model: 1 on a scale, 0 between them. */
const scale = (x: number, z: number) => { const row = Math.floor(z / 0.17), c = x / 0.2 + (row % 2) * 0.5, a = (c - Math.round(c)) * 2, b = (z / 0.17 - row) * 2 - 1; return 1 - smooth(0.45, 0.85, Math.hypot(a, b * 0.9 + 0.25 * a * a)); };

function build(): Plate[] {
  const out: Plate[] = [];
  // Head: a flat, nearly square shield with a turned-down front edge that carries six small spikes.
  const wide = (v: number) => 1.72 * Math.pow(Math.min(1, (0.02 + v) * 2.6), 0.3);
  out.push(assemble([sheet(90, 40, (u, v) => {
    const z = lerp(HALF, HEAD_BACK - 0.1, v) - 0.34 * Math.abs(u) ** 4 * (1 - v), W = wide(v), bump = 0.2 * Math.exp(-(((Math.abs(u * W) - EYE.x) / 0.32) ** 2 + ((z - EYE.z) / 0.42) ** 2));
    return [u * W, 0.14 + 0.6 * (1 - Math.abs(u) ** 2.6) * smooth(-0.12, 0.42, v) - 0.14 * (1 - smooth(0, 0.12, v)) + bump, z - HEAD_BACK];
  }, (u, v) => 0.45 * smooth(0.93, 1, v) + 0.4 * Math.exp(-(((Math.abs(u) - 0.93) / 0.03) ** 2)), 0.08, PAINT),
  ...Array.from({ length: 6 }, (_, i) => { const x = (i - 2.5) * 0.42, z = HALF - 0.05 - 0.1 * (x / 1.1) ** 4 - HEAD_BACK; return spike([V(x, 0.12, z), V(x, 0, z + 0.05), V(x * 1.04, -0.13, z + 0.06)], 0.06, 6, 6, 0.1, BASE, DARK); })], HEAD_BACK));
  for (let i = 0; i < N; i++) {
    const broad = i < BROAD, L = broad ? SEG : RING, front = broad ? HEAD_BACK - i * SEG : TRUNK - (i - BROAD) * RING, mid = front - L / 2, W = WIDTHS[i], W2 = WIDTHS[Math.min(N - 1, i + 1)] * (i === BROAD - 1 ? 1.3 : 1), H = broad ? 0.62 : 0.52;
    out.push(assemble([sheet(broad ? 96 : 64, 24, (u, v) => {
      const a = Math.abs(u), w = lerp(W, lerp(W, W2, 0.5), v), z = front - v * L * 1.24 - (broad ? 0.32 : 0.12) * a ** 5 * v;
      if (broad) return [u * w, 0.12 + H * (1 - a ** 2.4) * (1 - 0.12 * (1 - v)) + 0.07 * v, z - mid];
      const q = u * Math.PI * 0.8; return [Math.sin(q) * w, 0.38 + Math.cos(q) * w * 0.42 + 0.05 * v, z - mid];
    // Rows of small scales, and a pale back edge on each plate.
    }, (u, v) => 0.5 * smooth(0.8, 0.9, v) * (1 - smooth(0.92, 1, v)) + 0.8 * scale(u * (broad ? W : W * 1.6), v * L) * (1 - smooth(0.78, 0.86, v)), 0.07, PAINT)], mid));
  }
  // The tail spine, with two pairs of rounded blades beside it that could close like scissors.
  const tail = HALF + END, blade = (s: number, length: number, w: number, turn: number, y: number) => sheet(26, 26, (u, v) => { const b = w * Math.pow(Math.sin(Math.PI * Math.pow(0.05 + 0.9 * v, 0.62)), 0.7), px = u * b, l = v * length, bow = s * 0.5 * Math.sin(v * 2.4); return [s * 0.3 + Math.cos(turn * s) * px + Math.sin(turn * s) * l + bow * 0.55, y + 0.07 * (1 - u * u), Math.sin(turn * s) * px - Math.cos(turn * s) * l]; }, (u, v) => 0.35 * Math.exp(-((u / 0.08) ** 2)) + 0.3 * smooth(0.86, 1, v), 0.05, PAINT);
  out.push(assemble([spike([V(0, 0.42, 0.15), V(0, 0.42, -tail * 0.35), V(0, 0.36, -tail * 0.7), V(0, 0.3, -tail)], 0.3, 26, 12, 0.05, BASE, DARK), blade(1, 1.95, 0.52, 0.42, 0.36), blade(-1, 1.95, 0.52, 0.42, 0.36), blade(1, 1.4, 0.42, 0.85, 0.24), blade(-1, 1.4, 0.42, 0.85, 0.24)], END)); return out;
}
/** Kidney-shaped eyes close to the edge of the head. */
function eye(s: number): THREE.BufferGeometry { const g = new THREE.SphereGeometry(1, 30, 20).scale(0.17, 0.17, 0.3), p = g.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) - s * 1.1 * p.getZ(i) ** 2); c.set([0.02, 0.014, 0.01], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g.translate(s * (EYE.x + 0.07), EYE.y, EYE.z - HEAD_BACK); }

let made: Plate[] | null = null;
const leg = (z: number, size: number, restX: number, restZ: number, fore: boolean) => ({ z, size, hipX: 0.62, hipY: -0.06, restX, restZ, fore, gill: false });
/** The short, spiny fourth pair and the slender fifth do the walking here, helped by the small second pair. */
export const megalograptus: Anatomy = {
  half: HALF, width: 2.12, plates: () => (made ??= build()), eyes: () => [eye(1), eye(-1)],
  legs: [leg(HEAD_BACK + 1.45, 0.62, 1.7, HEAD_BACK + 2.3, true), leg(HEAD_BACK + 0.95, 0.86, 2.75, HEAD_BACK + 1.2, true), leg(HEAD_BACK + 0.5, 1, 3.15, HEAD_BACK - 0.5, false), leg(HEAD_BACK + 0.1, 0.95, 2.7, HEAD_BACK - 2, false)],
  legLength: 4.1, legWidth: 0.3, gillLength: 0, ride: 1.05, stride: 2.3, belly: { x: 1.15, y: 0.4, z: 3.2, lift: 0.22, along: 2.2 },
  feelers: [], limb: 0x5a4a28, gill: 0x5a4a28, lid: { y: 0.06, wide: 2.2 }, walk: 3.1, run: 6.2, swim: 6.2, turn: 1.7,
};

type Pose = [turn: number, dip: number][];
const REST: Pose = [[0.95, -0.42], [0.05, -0.12], [-0.35, 0.16], [-0.5, 0.24], [-0.5, 0.2], [-0.35, 0.14], [-0.25, 0.1]];
const REACH: Pose = [[0.36, -0.2], [0, 0], [-0.08, 0.08], [-0.12, 0.1], [-0.12, 0.08], [-0.15, 0.06], [-0.2, 0.05]];
const HOLD: Pose = [[0.85, -0.3], [-0.1, 0.05], [-0.8, 0.3], [-0.95, 0.25], [-0.55, 0.2], [-0.4, 0.1], [-0.3, 0.1]];
const LONG = HEAD * MEGALOGRAPTUS.armToHead.value, SHARE = [0.09, 0.18, 0.21, 0.19, 0.15, 0.11, 0.07];

/** One joint of a limb along +z: narrow where it sits in the one before, a little waisted, with a thickened rim round its far end. */
function joint(L: number, r: number, from: THREE.Color, to: THREE.Color, thin = 0.8): THREE.BufferGeometry {
  const rings = 30, sides = 22, pos: number[] = [], col: number[] = [], at: number[] = [], idx: number[] = [], c = new THREE.Color(), row = sides + 1;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
    const t = j / rings, a = (i / sides) * Math.PI * 2, up = Math.cos(a), rim = Math.exp(-(((t - 0.93) / 0.035) ** 2)), open = lerp(0.5, 1, smooth(0, 0.13, t)) * lerp(1, thin, t) * (1 - 0.06 * Math.sin(Math.PI * t)) * (1 + 0.1 * rim) * (1 - 0.45 * smooth(0.965, 1, t));
    const R = r * open * (j === 0 || j === rings ? 0.3 : 1), z = lerp(-0.06, L * 1.03, t); pos.push(Math.sin(a) * R, up * R * 0.9 + 0.02 * L * Math.sin(Math.PI * t), z); at.push(z * 0.62, i / sides);
    const blotch = fbm(Math.sin(a) * 1.4 + 20, z * 2.1 + up * 0.8 + 20, 3, 5); // dark above, paler below, darkest where it bends
    c.copy(from).lerp(to, 0.25 + 0.6 * smooth(0.42, 0.68, blotch)).lerp(DARK, 0.28 * smooth(-0.1, 0.9, up) + 0.45 * Math.exp(-(((t - 0.86) / 0.04) ** 2)) + 0.6 * (1 - smooth(0.02, 0.12, t))).lerp(PALE, 0.35 * rim + 0.22 * smooth(-0.2, -0.9, up)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = j * row + i, b = a + 1, d = a + row, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

let parts: { arm: THREE.BufferGeometry[]; limb: THREE.BufferGeometry; paddle: THREE.BufferGeometry } | null = null;
function limbs() {
  if (parts) return parts;
  const arm = SHARE.map((share, i) => {
    const L = LONG * share, r = lerp(0.3, 0.11, i / 6), g = [joint(L, r, LIMB, RED)];
    // Paired spines along the inner side, longest in the middle of the limb.
    if (i > 0) for (let k = 0, n = i === 6 ? 1 : 3; k < n; k++) { const z = L * (k + 0.75) / (n + 0.4), long = (i < 6 ? 0.62 + 0.55 * Math.sin((i / 6) * 3) : 0.5) * (1 + 0.25 * (k % 2)); for (const s of [1, -1]) g.push(spike([V(s * r * 0.3, -r * 0.05, z), V(s * (r + long * 0.32), -long * 0.55, z + 0.1), V(s * (r + long * 0.36), -long, z + 0.34)], 0.07, 12, 9, 0.05, RED, DARK)); }
    if (i === 6) g.push(spike([V(0, 0, L), V(0, -0.02, L + 0.35), V(0, -0.14, L + 0.7)], 0.09, 10, 9, 0.05, RED, DARK));
    return assemble(g, 0).geometry;
  });
  const limb = assemble([joint(0.75, 0.25, LIMB, LIMB, 0.95), joint(1.05, 0.235, LIMB, LIMB, 0.85).translate(0, 0, 0.7)], 0).geometry;
  const paddle = assemble([sheet(24, 24, (u, v) => { const w = 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(0.07 + 0.86 * v, 1.5)), 0.75); return [u * w, 0.05 * (1 - u * u), v * 2.2]; }, (u, v) => 0.4 * Math.exp(-((u / 0.05) ** 2)) + 0.25 * smooth(0.8, 0.95, Math.abs(u)) + (Math.abs(v - 0.42) < 0.02 ? 0.5 : 0), 0.08, PAINT)], 0).geometry;
  return (parts = { arm, limb, paddle });
}

/** The limbs wear the same skin as the back. */
function skin(size: number): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, ior: HIDE }), t = sample(cuticleTexture(size), uv().mul(2)) as any, n = t.xy.sub(0.5).mul(0.3);
  m.roughnessNode = t.a.mul(-0.2).add(0.62); m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(n.x, 0, n.y, 0)).xyz).normalize(); m.colorNode = vec4(vertexColor().rgb.mul(t.a.mul(0.8).add(0.6)).mul(hollow(t.b, 0.7)), 1); return m;
}

/** The walking body, with the limbs that only this animal has. `reach` stretches the front pair forwards and `hold` folds it to the mouth, each 0 to 1. */
export class SeaScorpion extends Walker {
  reach = 0; hold = 0; private r = 0; private h = 0; private arms: { side: number; joints: THREE.Group[] }[] = []; private oars: { side: number; root: THREE.Group; blade: THREE.Group }[] = []; private clock = Math.random() * 9;
  constructor(ground: Ground, puff: Puff, texture: number) {
    super(megalograptus, ground, puff, texture); const { arm, limb, paddle } = limbs(), m = skin(texture), mesh = (g: THREE.BufferGeometry) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
    for (const side of [1, -1]) {
      const joints: THREE.Group[] = []; let on: THREE.Object3D = this.head;
      arm.forEach((g, i) => { const j = new THREE.Group(); j.rotation.order = 'YXZ'; if (i) j.position.z = LONG * SHARE[i - 1]; else j.position.set(side * 0.62, 0.16, HEAD - 0.5); j.add(mesh(g)); on.add(j); on = j; joints.push(j); }); this.arms.push({ side, joints });
      const root = new THREE.Group(), blade = new THREE.Group(); root.rotation.order = blade.rotation.order = 'YXZ'; root.position.set(side * 1.3, -0.2, 0.25); blade.position.z = 1.7; blade.add(mesh(paddle)); root.add(mesh(limb), blade); this.head.add(root); this.oars.push({ side, root, blade });
    }
  }
  /** Moves the front limbs and the paddles. */
  pose2(dt: number): void {
    this.clock += dt; this.r = damp(this.r, this.reach, this.reach > this.r ? 13 : 4, dt); this.h = damp(this.h, this.hold, 9, dt);
    for (const { side, joints } of this.arms) joints.forEach((j, i) => { const f = (n: 0 | 1) => lerp(lerp(REST[i][n], REACH[i][n], this.r), HOLD[i][n], this.h), sway = Math.sin(this.clock * 1.1 - i * 0.5 + side) * 0.035; j.rotation.set(f(1) + sway * 0.6 + this.h * 0.12 * Math.sin(this.clock * 7 + i), side * (f(0) + sway), 0); });
    const v = Math.hypot(this.velocity.x, this.velocity.z) / this.size, beat = clamp(v / 5), t = this.clock * 7;
    for (const { side, root, blade } of this.oars) { root.rotation.set(0.14 + 0.1 * beat * Math.cos(t), side * (1.95 + 0.36 * beat * Math.sin(t)), 0); blade.rotation.set(-0.12, side * (0.32 + 0.2 * beat * Math.sin(t - 0.9)), side * beat * 0.9 * Math.cos(t)); /* kept low and well out, so that they pass beside the back and never through it */ }
  }
}
