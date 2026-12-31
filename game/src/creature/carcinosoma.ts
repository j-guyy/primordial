import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cameraViewMatrix, float, mix, normalView, normalWorldGeometry, positionViewDirection, smoothstep, texture, uniform, uv, vec3, vec4, vertexColor } from 'three/tsl';
import { clamp, damp, fbm, lerp, smooth } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, HIDE, hollow } from '../world/wet.ts';

/**
 * The sea scorpion that is played, after Carcinosoma: a three-sided head with small eyes near the front, a broad oval body, a narrow flat tail with a
 * flattened tail spine, four pairs of limbs with long curved spines that point forwards as a trap (the second pair the longest), and a pair of paddles.
 * It is one mesh over a skeleton, so that every joint moves and the whole animal is still one draw call. Built 13 units long, head towards +z.
 * Of the Moroccan animal only limbs and pieces of its back are known: the shape follows its later relatives, and colours and movement are our guess.
 */
type P3 = [number, number, number];
const LONG = 13, HALF = LONG / 2, NECK = 3.9, BROAD = 7, NARROW = 5, SEG = 0.66, RING = 0.66, WAIST = NECK - BROAD * SEG, TAIL = WAIST - NARROW * RING, RINGS = BROAD + NARROW;
const WIDE = [1.92, 2.3, 2.52, 2.54, 2.36, 1.98, 1.44, 0.86, 0.78, 0.71, 0.64, 0.58], HIGH = [0.66, 0.72, 0.74, 0.72, 0.66, 0.57, 0.47, 0.33, 0.3, 0.27, 0.25, 0.23];
/** Where each limb leaves the head, how long its joints are, and how thick it is. */
const LEGS = [
  { x: 0.4, z: 5.75, r: 0.17, long: [0.55, 0.55, 0.45, 0.4], spine: 0.42 }, { x: 0.8, z: 5.3, r: 0.27, long: [0.85, 1.45, 1.3, 1.05], spine: 1.15 },
  { x: 1.12, z: 4.8, r: 0.25, long: [0.8, 1.15, 1.05, 0.9], spine: 0.92 }, { x: 1.35, z: 4.35, r: 0.22, long: [0.7, 0.95, 0.85, 0.75], spine: 0.68 },
], JOINTS = 4, OAR = { x: 1.55, z: 4.05, r: 0.36, long: [1.45, 1.15, 2.5], wide: 0.88 };
const col = (h: number) => new THREE.Color(h), INK = col(0x0f0c0b), UMBER = col(0x41301f), RUST = col(0x7d3f22), SAND = col(0xb8925a), CREAM = col(0xc0a67c);

/** A closed skin around a middle line: `f` gives a point by the share of the way along and around, `core` the middle it stands off from. */
function skin(nu: number, nv: number, f: (u: number, v: number) => P3, core: (u: number) => P3, paint: (u: number, v: number, c: THREE.Color) => void, thin: (u: number, v: number) => number = () => 0): THREE.BufferGeometry {
  const pos: number[] = [], rgb: number[] = [], map: number[] = [], let_: number[] = [], idx: number[] = [], c = new THREE.Color(), row = nv + 1;
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const u = i / nu, v = k / nv, p = f(u, v); pos.push(...p); map.push(p[0] * 0.2, p[2] * 0.2 + p[1] * 0.1); paint(u, v, c); const speck = fbm(p[0] * 3.1 + 60, p[2] * 3.1 + p[1] * 2 + 60, 3, 19); c.multiplyScalar(0.72 + 0.56 * speck); rgb.push(c.r, c.g, c.b); let_.push(thin(u, v)); }
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = i * row + k, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(map, 2)); g.setAttribute('thin', new THREE.Float32BufferAttribute(let_, 1)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute; let way = 0; for (let i = 1; i < nu; i++) { const m = core(i / nu); for (let k = 0; k < nv; k += 3) { const q = i * row + k; way += n.getX(q) * (pos[q * 3] - m[0]) + n.getY(q) * (pos[q * 3 + 1] - m[1]) + n.getZ(q) * (pos[q * 3 + 2] - m[2]); } }
  if (way < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  for (let i = 0; i <= nu; i++) { const a = i * row, b = a + nv, m = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); }
  return g;
}
/** A round or flattened rod through points. */
function rod(points: P3[], r: (t: number) => number, paint: (t: number, v: number, c: THREE.Color) => void, nu = 12, nv = 9, flat = 1, thin = 0.15): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), at = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
  const share = (u: number) => clamp((u - 0.04) / 0.92), ref = Math.abs(curve.getTangent(0.4).y) > 0.8 ? side : up;
  return skin(nu, nv, (u, v) => { const s = share(u), end = Math.sin(Math.min(1, Math.min(u, 1 - u) / 0.04) * Math.PI / 2) || 0.01; curve.getPoint(s, at); curve.getTangent(s, t); a.crossVectors(ref, t).normalize(); b.crossVectors(t, a); const q = v * Math.PI * 2, w = Math.max(0.004, r(s) * end); return [at.x + (a.x * Math.cos(q) + b.x * Math.sin(q) * flat) * w, at.y + (a.y * Math.cos(q) + b.y * Math.sin(q) * flat) * w, at.z + (a.z * Math.cos(q) + b.z * Math.sin(q) * flat) * w]; }, (u) => { const p = curve.getPoint(share(u)); return [p.x, p.y, p.z]; }, (u, v, c) => paint(share(u), v, c), () => thin);
}
/** One plate of the body, closed all round: a domed back with a sharp side edge, and a flatter belly. */
function plate(front: number, back: number, w: (v: number) => number, h: (v: number) => number, corner: number, paint: (u: number, x: number, top: boolean, c: THREE.Color) => void, bump: (u: number, x: number) => number = () => 0, nu = 18, nv = 72): THREE.BufferGeometry {
  return skin(nu, nv, (u, v) => { const s = clamp((u - 0.05) / 0.9), end = u < 0.05 ? u / 0.05 : u > 0.95 ? (1 - u) / 0.05 : 1, a = (v - 0.25) * Math.PI * 2, x = Math.sin(a), top = Math.cos(a) >= 0, W = w(s) * Math.max(0.02, end), H = h(s) * Math.max(0.02, end); return [x * W, top ? H * (1 - Math.abs(x) ** 2.3) + bump(s, x) * end : -H * 0.62 * (1 - Math.abs(x) ** 3.4), lerp(front, back, s) - corner * Math.abs(x) ** 7 * s]; },
    (u) => [0, 0, lerp(front, back, u)], (u, v, c) => { const a = (v - 0.25) * Math.PI * 2; paint(clamp((u - 0.05) / 0.9), Math.sin(a), Math.cos(a) >= 0, c); });
}

interface Made { geometry: THREE.BufferGeometry; /** Where each bone starts, and which one it hangs from. */ bones: { at: P3; on: number }[] }
const HEAD = 1, BODY = 2, legBone = (side: number, leg: number, joint: number) => BODY + RINGS + 1 + (side > 0 ? 0 : LEGS.length * JOINTS) + leg * JOINTS + joint, oarBone = (side: number, joint: number) => BODY + RINGS + 1 + LEGS.length * JOINTS * 2 + (side > 0 ? 0 : 3) + joint;

function make(): Made {
  const parts: THREE.BufferGeometry[] = [], bones: Made['bones'] = [{ at: [0, 0, NECK - 1.6], on: -1 }, { at: [0, 0, NECK], on: 0 }];
  const add = (bone: number, ...list: THREE.BufferGeometry[]) => { for (const g of list) { const n = g.attributes.position.count, i = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = bone; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); parts.push(g); } };
  // Head: broad behind and narrow in front, with a rim, and a low swelling under each eye.
  const wide = (t: number) => lerp(1.86, 0.66, t ** 1.15) * Math.pow(Math.max(0, 1 - t ** 7), 0.5), eye: P3 = [0.62, 0.52, 5.62];
  add(HEAD, plate(NECK - 0.12, HALF, (t) => wide(t) + 0.02, (t) => 0.16 + 0.56 * Math.pow(1 - t, 0.55), 0, (t, x, top, c) => { const a = Math.abs(x); if (!top) { c.copy(CREAM).lerp(UMBER, 0.35 + 0.3 * smooth(0.6, 1, a)); return; } c.copy(UMBER).lerp(INK, 0.55 * smooth(0.55, 0.15, Math.abs(a - 0.34) * 3)).lerp(SAND, 0.75 * smooth(0.8, 0.95, a)).lerp(SAND, 0.4 * Math.exp(-((a / 0.09) ** 2)) * (1 - t)).lerp(INK, 0.8 * smooth(0.09, 0, t)); }, (t, x) => { const w = wide(t) * x, z = lerp(NECK, HALF, t); return 0.13 * Math.exp(-(((Math.abs(w) - eye[0]) / 0.24) ** 2 + ((z - eye[2]) / 0.3) ** 2)) + 0.05 * Math.exp(-((x / 0.12) ** 2)) - 0.05 * Math.exp(-(((Math.abs(x) - 0.88) / 0.04) ** 2)); }, 34, 84));
  for (const s of [1, -1]) {
    const ball = (at: P3, r: P3, paint: (u: number, c: THREE.Color) => void) => skin(12, 16, (u, v) => { const a = Math.max(0.02, Math.min(Math.PI - 0.02, u * Math.PI)), q = v * Math.PI * 2; return [at[0] + Math.sin(a) * Math.cos(q) * r[0], at[1] + Math.cos(a) * r[1], at[2] + Math.sin(a) * Math.sin(q) * r[2]]; }, () => at, (u, _, c) => paint(u, c), () => 2); // 2 marks an eye for the material
    add(HEAD, ball([s * eye[0], eye[1] + 0.01, eye[2]], [0.18, 0.17, 0.26], (_, c) => c.setRGB(0.03, 0.02, 0.012)), ball([s * 0.11, 0.62, 4.9], [0.05, 0.05, 0.05], (_, c) => c.setRGB(0.03, 0.02, 0.012)));
    // The little pincers in front of the mouth.
    add(HEAD, rod([[s * 0.16, -0.14, 6.1], [s * 0.2, -0.2, 6.55], [s * 0.13, -0.25, 6.85]], (t) => 0.13 * (1 - 0.7 * t), (t, _, c) => c.copy(RUST).lerp(INK, t), 9, 8), rod([[s * 0.24, -0.2, 6.45], [s * 0.29, -0.23, 6.7], [s * 0.2, -0.27, 6.88]], (t) => 0.06 * (1 - 0.8 * t), (_, __, c) => c.copy(INK), 6, 6));
  }
  // Body and tail, each plate sliding under the one before.
  for (let i = 0; i < RINGS; i++) {
    const broad = i < BROAD, L = broad ? SEG : RING, z = broad ? NECK - i * SEG : WAIST - (i - BROAD) * RING, W = WIDE[i], next = WIDE[Math.min(RINGS - 1, i + 1)] * (i === BROAD - 1 ? 1.35 : 1), H = HIGH[i]; bones.push({ at: [0, 0, z], on: i ? BODY + i - 1 : 0 });
    add(BODY + i, plate(z + 0.1, z - L * 1.16, (t) => lerp(W * 0.95, (W + next) / 2 + 0.05, smooth(0, 1, t)), (t) => H * lerp(0.86, 1.06, t), broad ? 0.42 : 0.24, (t, x, top, c) => {
      const a = Math.abs(x); if (!top) { c.copy(CREAM).lerp(UMBER, 0.25 + 0.5 * smooth(0.85, 1, t)); return; }
      c.copy(UMBER).lerp(INK, 0.75 * smooth(0.5, 0.12, t)).lerp(RUST, 0.55 * smooth(0.3, 0.75, t) * (1 - smooth(0.45, 0.8, a))); c.lerp(SAND, (broad ? 0.8 : 0.6) * Math.exp(-(((a - 0.42) / 0.13) ** 2) - ((t - 0.66) / 0.2) ** 2)).lerp(SAND, 0.75 * smooth(0.84, 0.97, a)).lerp(CREAM, 0.6 * smooth(0.91, 0.96, t)).lerp(INK, 0.6 * Math.exp(-(((t - 0.87) / 0.035) ** 2)));
    }, (t, x) => 0.05 * Math.exp(-((x / 0.09) ** 2)) * t + (broad ? 0.035 : 0.025) * Math.max(0, Math.sin(x * W * 13)) ** 2 * Math.exp(-(((t - 0.84) / 0.07) ** 2)), 22, broad ? 84 : 44));
  }
  // The tail spine: a flat blade, broadest near its root, with a saw edge.
  bones.push({ at: [0, 0, TAIL], on: BODY + RINGS - 1 });
  add(BODY + RINGS, plate(TAIL + 0.12, -HALF, (t) => (0.56 + 0.2 * Math.sin(Math.min(1, t * 2.6) * Math.PI / 1.4)) * Math.pow(1 - t, 0.62) * (1 + 0.07 * Math.sin(t * 60)) + 0.03, (t) => 0.23 * (1 - 0.75 * t), 0, (t, x, top, c) => { c.copy(top ? UMBER : CREAM).lerp(RUST, 0.6 * smooth(0.1, 0.4, t)).lerp(INK, smooth(0.45, 0.95, t)).lerp(SAND, 0.65 * smooth(0.75, 0.95, Math.abs(x)) * (1 - t)); }, (t, x) => 0.07 * Math.exp(-((x / 0.13) ** 2)) * (1 - t), 36, 40));
  // Limbs. At rest every joint points straight ahead; the pose bends them.
  for (const s of [1, -1]) LEGS.forEach((leg, n) => {
    let z = leg.z; leg.long.forEach((L, j) => {
      const b = legBone(s, n, j), r0 = leg.r * lerp(1, 0.5, j / 3), r1 = leg.r * lerp(0.86, 0.3, j / 3); bones[b] = { at: [s * leg.x, -0.16, z], on: j ? b - 1 : HEAD }; const at = z;
      add(b, rod([[s * leg.x, -0.16, z - 0.08], [s * leg.x, -0.12, z + L * 0.5], [s * leg.x, -0.16, z + L * 1.05]], (t) => lerp(r0, r1, t) * (1 + 0.22 * Math.exp(-(((t - 0.92) / 0.08) ** 2)) + 0.12 * Math.sin(t * Math.PI)), (t, v, c) => c.copy(UMBER).lerp(RUST, 0.8 * smooth(0.15, 0.6, t)).lerp(SAND, 0.8 * Math.exp(-(((t - 0.9) / 0.07) ** 2))).lerp(INK, 0.6 * smooth(0.12, 0, t) + (j === 3 ? 0.5 * t : 0)).lerp(CREAM, 0.25 * Math.max(0, -Math.sin(v * Math.PI * 2))), 16, 11));
      // Two long curved spines at each joint, one to each side, that close like the bars of a cage.
      if (j) for (const [k, q] of [0.5, 0.96].entries()) for (const e of [1, -1]) { const l = leg.spine * [0, 0.85, 1, 0.72][j] * (k ? 1.12 : 0.8), x = s * leg.x, p = at + L * q; add(b, rod([[x + e * r1 * 0.5, -0.2, p], [x + e * (r1 + l * 0.22), -0.18 - l * 0.45, p + l * 0.12], [x + e * (r1 + l * 0.2), -0.18 - l * 0.86, p + l * 0.42], [x + e * (r1 + l * 0.08), -0.18 - l, p + l * 0.72]], (t) => 0.075 * (0.6 + leg.spine * 0.4) * (1 - 0.9 * t), (t, _, c) => c.copy(RUST).lerp(INK, smooth(0.05, 0.55, t)), 11, 6, 1, 0.3)); }
      if (j === 3) add(b, rod([[s * leg.x, -0.16, z + L], [s * leg.x, -0.22, z + L + 0.32], [s * leg.x, -0.42, z + L + 0.62]], (t) => r1 * (1 - 0.92 * t), (_, __, c) => c.copy(INK), 9, 7)); z += L;
    });
  });
  // Paddles: two stout joints and a broad oval blade with a dark, scaly edge.
  for (const s of [1, -1]) {
    let z = OAR.z; const x = s * OAR.x; OAR.long.forEach((L, j) => {
      const b = oarBone(s, j), at = z; bones[b] = { at: [x, -0.08, z], on: j ? b - 1 : HEAD };
      if (j < 2) add(b, rod([[x, -0.08, z - 0.2], [x, -0.03, z + L * 0.5], [x, -0.08, z + L * 1.06]], (t) => OAR.r * lerp(1, 0.84, (t + j) / 2) * (1 + 0.16 * Math.sin(t * Math.PI)), (t, v, c) => c.copy(UMBER).lerp(RUST, 0.6 * Math.sin(t * Math.PI)).lerp(SAND, 0.75 * Math.exp(-(((t - 0.9) / 0.07) ** 2))).lerp(CREAM, 0.3 * Math.max(0, -Math.sin(v * Math.PI * 2))), 16, 14, 0.75));
      else add(b, skin(34, 40, (u, v) => { const a = v * Math.PI * 2, w = OAR.wide * Math.pow(Math.max(0.0004, Math.sin(Math.PI * clamp(0.09 + 0.91 * u) ** 1.25)), 0.62) * (1 + 0.025 * Math.sin(u * 70) * smooth(0.5, 0.8, u)), c = Math.cos(a); return [x + c * w, -0.08 + Math.sin(a) * 0.13 * (1 - 0.65 * u) * Math.min(1, w * 3), at - 0.12 + u * (L + 0.12)]; }, (u) => [x, -0.08, at + u * L], (u, v, c) => { const a = Math.abs(Math.cos(v * Math.PI * 2)); c.copy(RUST).lerp(SAND, 0.75 * smooth(0.95, 0.35, a) * (1 - 0.55 * u)).lerp(INK, 0.9 * smooth(0.55, 1, Math.max(a * 0.92, u * 0.98)) + 0.55 * Math.exp(-(((u - 0.52) / 0.02) ** 2))).lerp(INK, 0.3 * Math.max(0, Math.sin(u * 46))); }, (u) => 0.3 + 0.5 * u)); z += L;
    });
  }
  return { geometry: mergeGeometries(parts), bones };
}
let made: Made | null = null;

/** The joints of one limb: how far each turns outwards and how far it dips. */
type Pose = [number, number][];
const pose = (f: (n: number) => Pose): Pose[] => LEGS.map((_, n) => f(n));
/** Eases to a stop at `most` instead of passing it. */
const held = (v: number, most: number, soft = 0.3): number => (v <= most - soft ? v : most - soft * Math.exp((most - soft - v) / soft));
/** Held loosely forwards while it swims; stretched back along the body at full speed; thrown wide to strike; shut round a catch; and standing on the mud. */
const CARRY = pose((n) => [[0.42 + n * 0.36, n ? -0.16 : 0.12], [0.18, 0.34], [-0.5, 0.34], [-0.55, 0.22]]), TRAIL = pose((n) => [[n ? 1.86 + n * 0.12 : 0.5, 0.46], [n ? 0.42 : 0, 0.06], [0.22, 0.02], [0.1, 0]]);
const OPEN = pose((n) => [[0.62 + n * 0.4, n ? -0.72 + n * 0.14 : 0.02], [0.1, 0.1], [-0.34, 0.3], [-0.42, 0.38]]), SHUT = pose((n) => [[0.34 + n * 0.3, 0.24], [-0.3, 0.3], [-0.92, 0.42], [-0.95, 0.35]]);
const STAND = pose((n) => [[0.6 + n * 0.42, n ? -0.32 + n * 0.08 : 0.12], [0.16, 0.34], [0, 0.62], [0, 0.42]]), LIMP = pose((n) => [[0.5 + n * 0.34, 0.3], [-0.3, 0.5], [-0.6, 0.7], [-0.7, 0.6]]);

export interface Moves {
  x: number; y: number; z: number; length: number; yaw: number; pitch: number; roll?: number;
  /** Speed as a share of its cruising speed, how hard it turns (-1 to 1), and whether it sprints. */ speed: number; turn?: number; dash?: boolean;
  /** Legs thrown open (0 to 1), shut round something, standing on the mud, dug into it, and how soft its skin is. */ open?: number; grip?: number; stand?: number; dug?: number; soft?: number; alive?: boolean;
}

export class CarcinosomaBody {
  readonly root = new THREE.Group(); readonly mesh: THREE.SkinnedMesh; private bones: THREE.Bone[]; private rest: THREE.Vector3[]; private soft = uniform(0); private mud = uniform(0); /** 1 for an empty skin. */ readonly husk = uniform(0);
  private clock = Math.random() * 6; private slow = Math.random() * 6; private s = { drive: 0, dash: 0, open: 0, grip: 0, stand: 0, dug: 0, turn: 0, limp: 0, nod: 0 }; private was = 0;
  /** Goes up by one with every stroke of the paddles. */ strokes = 0; /** How hard it is pushing right now, 0 to 1. */ thrust = 0;
  constructor(size = 512) {
    const { geometry, bones } = (made ??= make()); this.bones = bones.map((b) => { const o = new THREE.Bone(); o.rotation.order = 'YXZ'; o.position.set(...b.at); return o; });
    bones.forEach((b, i) => { if (b.on >= 0) { this.bones[b.on].add(this.bones[i]); this.bones[i].position.sub(new THREE.Vector3(...bones[b.on].at)); } }); this.rest = this.bones.map((b) => b.position.clone());
    this.mesh = new THREE.SkinnedMesh(geometry, this.coat(size)); this.mesh.add(this.bones[0]); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.rotation.order = 'YXZ'; this.root.add(this.mesh);
  }
  private coat(size: number): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, side: THREE.DoubleSide }), t = texture(cuticleTexture(size), uv().mul(4)) as any, f = texture(cuticleTexture(size), uv().mul(1.3)) as any, thin = attribute('thin', 'float') as any, eye = thin.greaterThan(1.5).select(float(1), float(0)), lace = thin.min(1).mul(float(1).sub(eye));
    const n = t.xy.sub(0.5).mul(0.42).add(f.xy.sub(0.5).mul(0.3)).mul(float(1).sub(eye)), normal = (normalView as any).add(cameraViewMatrix.mul(vec4(n.x, 0, n.y, 0)).xyz).normalize(); m.normalNode = normal;
    const hard = (vertexColor() as any).rgb.pow(1.12).mul(t.a.mul(0.75).add(0.68)).mul(hollow(t.b, 0.75)), pale = mix(vec3(0.8, 0.68, 0.52), hard, 0.22), shed = vec3(0.62, 0.5, 0.33).mul(t.a.mul(0.5).add(0.6)), up = smoothstep(0.1, 0.75, (normalWorldGeometry as any).y);
    const coat = mix(mix(hard, pale, (this.soft as any).mul(float(1).sub(eye))), shed, this.husk as any), silt = vec3(0.21, 0.205, 0.16).mul(f.a.mul(0.6).add(0.6));
    m.colorNode = vec4(mix(coat, silt, up.mul(smoothstep(float(1).sub(this.mud as any), float(1.25).sub(this.mud as any), f.a.mul(0.5).add(t.a.mul(0.5)).add(0.2))).mul(0.92).mul(float(1).sub(eye))), 1); m.roughnessNode = mix(t.a.mul(-0.26).add(0.62), float(0.08), eye); m.iorNode = mix(float(HIDE + 0.05), float(EYE), eye);
    // Light comes through paddles, spines and a skin that is new or empty, and catches the edges of the rest.
    const rim = float(1).sub(normal.dot(positionViewDirection).abs()).pow(2.4), glow = lace.mul(0.5).add((this.soft as any).mul(0.35)).add((this.husk as any).mul(0.6)); m.emissiveNode = coat.mul(rim.mul(glow.add(0.28)).add(glow.mul(0.12)).add(0.03)); return m;
  }
  place(m: Moves): void { const k = m.length / LONG; this.root.position.set(m.x, m.y, m.z); this.root.rotation.set(-m.pitch, m.yaw, m.roll ?? 0); this.root.scale.setScalar(k); this.root.visible = m.length > 0; }

  /** Moves every joint. The body rides on its own strokes: it nods and lifts as the paddles pull, and the pull runs down the tail as a wave. */
  update(dt: number, m: Moves): void {
    const S = this.s, alive = m.alive ?? true, small = Math.pow(clamp(m.length / 25, 0.08, 8), 0.3), ease = (k: keyof typeof S, to: number, rate: number) => (S[k] = damp(S[k], to, rate, dt));
    const drive = ease('drive', alive ? clamp(m.speed, 0, 1.2) : 0, 5), dash = ease('dash', m.dash ? 1 : 0, 7), open = ease('open', m.open ?? 0, 13), grip = ease('grip', m.grip ?? 0, 20), stand = ease('stand', m.stand ?? 0, 6), dug = ease('dug', m.dug ?? 0, 3), turn = ease('turn', clamp(m.turn ?? 0, -1, 1), 6), limp = ease('limp', alive ? 0 : 1, 1.6); ease('nod', clamp((m.pitch - this.was) / Math.max(dt, 1e-3), -2, 2), 5); this.was = m.pitch;
    this.soft.value = m.soft ?? 0; this.mud.value = dug * 0.95; const was = Math.floor(this.clock / (Math.PI * 2)); this.clock += (dt * (1.9 + 5.4 * Math.min(1, drive) + 5.5 * dash) * (1 - 0.75 * dug) * (1 - limp)) / small; this.slow += dt * (1 - limp); this.strokes += Math.max(0, Math.floor(this.clock / (Math.PI * 2)) - was);
    const amp = (0.34 + 0.72 * Math.min(1, drive) + 0.14 * dash) * (1 - 0.85 * dug) * (1 - limp) * (1 - 0.6 * open), q = this.clock + 0.42 * Math.sin(this.clock), pull = Math.max(0, -Math.sin(q)); this.thrust = pull * amp; const B = this.bones, set = (i: number, x: number, y: number, z = 0) => B[i].rotation.set(x, y, z);
    B[0].position.copy(this.rest[0]); B[0].position.y += (0.34 * amp * Math.cos(q - 0.5) - 1.2 * dug); B[0].position.z += 0.28 * amp * pull; set(0, -0.07 * amp * Math.sin(q) - 0.2 * open + 0.05 * dug, 0.05 * turn, 0); set(HEAD, 0.09 * amp * Math.sin(q + 0.5) - 0.12 * open + 0.1 * grip, 0.24 * turn + 0.03 * Math.sin(this.slow * 0.7));
    // A wave up and down the flat tail, a bend into every turn, and a tail thrown up over the back before a strike.
    for (let i = 0; i <= RINGS; i++) { const t = i / RINGS, a = lerp(0.012, 0.135, t ** 1.4) * amp, lag = i * 0.4; set(BODY + i, a * Math.sin(this.clock - lag + 1.2) + open * (i > 5 ? 0.17 : 0.03) - grip * (i > 6 ? 0.12 : 0.02) - S.nod * 0.035 * t + 0.02 * t * Math.sin(this.slow * 0.9 - i * 0.3) + limp * (i > 6 ? -0.07 : -0.02), -turn * lerp(0.05, 0.15, t) + 0.026 * t * Math.sin(this.slow * 0.63 - i * 0.35)); }
    const trail = clamp(dash * (1 - open) * (1 - grip)), walk = stand * (1 - open) * (1 - grip);
    for (const s of [1, -1]) {
      LEGS.forEach((_, n) => { for (let j = 0; j < JOINTS; j++) {
        const mixed = (k: 0 | 1) => { let v = lerp(CARRY[n][j][k], TRAIL[n][j][k], trail); v = lerp(v, STAND[n][j][k], walk); v = lerp(v, OPEN[n][j][k], open); v = lerp(v, SHUT[n][j][k], grip); return lerp(v, LIMP[n][j][k], limp); };
        const beat = this.clock - n * 0.75 - j * 0.45, sway = (0.05 + 0.1 * amp) * (1 - grip), step = Math.sin(this.slow * (3 + 9 * drive) - n * 1.9 + (s > 0 ? 0 : Math.PI)) * walk * clamp(drive * 3), chew = grip * 0.09 * Math.sin(this.slow * 13 + n * 1.7 + j * 0.6 + (s > 0 ? 0 : 1.3)), grope = 0.05 * Math.sin(this.slow * 1.3 + n * 2.1 + s) * (1 - grip) * (1 - limp);
        set(legBone(s, n, j), mixed(1) + sway * Math.sin(beat) * (j ? 0.8 : 0.5) + chew + (j === 0 ? -0.22 * Math.max(0, Math.cos(this.slow * (3 + 9 * drive) - n * 1.9 + (s > 0 ? 0 : Math.PI))) * walk * clamp(drive * 3) : 0) + grope, s * (mixed(0) + sway * 0.8 * Math.cos(beat) + (j === 0 ? 0.3 * step : 0) + chew * 0.5 - s * turn * 0.12 * (j < 2 ? 1 : 0)));
      } });
      // The paddles row together. The blade stands up to pull back and lies flat to slide forwards; in a turn the outer one pulls harder and the inner one brakes.
      const outer = clamp(1 - s * turn * 0.65, 0.2, 1.5), a = amp * outer, brake = Math.max(0, s * turn) * 0.5, sweep = Math.cos(q), back = smooth(-0.15, 0.55, -Math.sin(q)), hold = open * 0.5 + dug * 0.55 + limp * 0.4;
      // Each joint stops short of the side of the body, so that no blade cuts through the back.
      const hip = held(1.5 - 0.74 * a * sweep - brake * 0.5 + hold * 0.7, 2.2), knee = held(hip + 0.22 + 0.5 * a * (1 - back) - 0.12 * a * sweep, 2.3), tip = held(knee + 0.16 + 0.3 * a * Math.sin(q - 0.8), 2.38);
      set(oarBone(s, 0), -0.12 - 0.42 * a * Math.sin(q + 0.35) + 0.3 * dug + 0.25 * limp - 0.35 * open, s * hip);
      set(oarBone(s, 1), 0.1 - 0.16 * a * Math.sin(q - 0.5), s * (knee - hip), 0);
      set(oarBone(s, 2), 0.05 - 0.22 * a * Math.sin(q - 0.9), s * (tip - knee), -s * (a * (1.25 * back - 0.28 * (1 - back)) + brake * 1.1 + 0.12));
    }
    this.root.updateMatrixWorld(true); this.mesh.skeleton.update(); // the renderer does this only once for each frame of the browser, which is too seldom for one that is stepped by hand
  }
  /** Leaves an empty skin behind, in the pose it has now. */
  shed(): CarcinosomaBody { const h = new CarcinosomaBody(); h.husk.value = 1; h.bones.forEach((b, i) => { b.rotation.copy(this.bones[i].rotation); b.position.copy(this.bones[i].position); }); h.root.position.copy(this.root.position); h.root.rotation.copy(this.root.rotation); h.root.scale.copy(this.root.scale); return h; }
}
