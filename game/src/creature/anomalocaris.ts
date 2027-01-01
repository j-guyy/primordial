import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { float, mix, normalView, positionViewDirection, sin, smoothstep, texture, uniform, uv, vec3, vec4, vertexColor } from 'three/tsl';
import { Follow } from '../core/motion.ts';
import { jointed } from '../core/thrift.ts';
import { clamp, damp, fbm, lerp, smooth } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, hollow, SOFT } from '../world/wet.ts';
import { watch } from '../core/watch.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import type { Fins } from './swimmer.ts';

/**
 * Anomalocaris canadensis at full size: +z forwards, y up, cm. The trunk is a row of rings that flex; the side flaps are
 * recomputed every frame as one travelling wave; the two front limbs are chains that curl to grab.
 */
const HALF = ANOMALOCARIS.length.value / 2, NECK = 11.2, REAR = -13.4, N = ANOMALOCARIS.flapPairs.value, SEG = (NECK - REAR) / N, NECK_FLAPS = ANOMALOCARIS.neckFlapPairs.value;
const JOINTS = ANOMALOCARIS.limbSegments.value;
const BACK = new THREE.Color(0x2c4247), BELLY = new THREE.Color(0xa08e6c), BLOT = new THREE.Color(0x101b1f), RUST = new THREE.Color(0x7d3f28), PALE = new THREE.Color(0xc49a68);

const core = (z: number) => z > 0 ? lerp(3.35, 2.75, smooth(3, NECK, z)) : lerp(3.35, 1.0, Math.pow(-z / -REAR, 1.25)); // half width of the trunk
const flapSpan = (i: number) => i < 0 ? [2.5, 2.0, 1.6][-1 - i] : i < 4 ? lerp(4.6, 5.9, i / 3) : lerp(5.9, 1.9, ((i - 3) / (N - 4)) ** 1.15);

function skin(g: THREE.BufferGeometry, paint: (x: number, y: number, z: number, c: THREE.Color) => void): THREE.BufferGeometry {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { paint(p.getX(i), p.getY(i), p.getZ(i), c); a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); return g.index ? g.toNonIndexed() : g;
}
const hide = (tall: number, zAt = 0) => (x: number, y: number, z: number, c: THREE.Color) => {
  const n = fbm(x * 0.45 + 90, (z + zAt) * 0.45 + 90, 4, 71), f = fbm(x * 2.6 + 90, (z + zAt) * 2.6 + 90, 3, 73);
  c.copy(BACK).lerp(BLOT, smooth(0.48, 0.7, n) * 0.8).lerp(RUST, smooth(0.55, 0.75, f) * 0.25).lerp(BELLY, smooth(0.15, -0.6, y / tall));
};

/** One closed ring of the trunk with the two bands of gill blades that lie across its back. */
function ring(i: number): THREE.BufferGeometry {
  const front = NECK - i * SEG, mid = front - SEG / 2, nu = 56, nv = 8, pos: number[] = [], idx: number[] = [], uvs: number[] = [];
  for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) {
    const v = j / nv, z = front - v * SEG * 1.22, q = (k / nu) * Math.PI * 2, w = core(Math.max(REAR, z)) * (0.97 + 0.055 * v - 0.05 * smooth(0.86, 1, v)), c = Math.cos(q), s = Math.sin(q);
    pos.push(Math.sign(s) * Math.abs(s) ** 0.85 * w, (c > 0 ? 0.56 : 0.5) * c * w, z - mid); uvs.push((k / nu) * 2, v * 0.5 + i * 0.37);
  }
  for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const a = j * (nu + 1) + k, b = a + 1, d = a + nu + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  const parts = [skin(g, hide(core(mid) * 0.5, mid))], w = core(mid), blades = Math.max(6, Math.round(w * 5));
  for (const side of [1, -1]) for (let k = 0; k < blades; k++) {
    const u = lerp(0.1, 0.86, (k + 0.5) / blades), x = side * u * w, y = 0.56 * w * Math.pow(Math.max(0, 1 - Math.pow(u, 2 / 0.85)), 0.5);
    const b = new THREE.BoxGeometry(0.05, 0.17, SEG * 0.92, 1, 1, 4), p = b.attributes.position as THREE.BufferAttribute;
    for (let n = 0; n < p.count; n++) { const t = p.getZ(n) / (SEG * 0.92) + 0.5; p.setY(n, p.getY(n) * Math.sin(Math.PI * lerp(0.12, 0.95, t)) + 0.05); }
    b.computeVertexNormals(); parts.push(skin(b.rotateZ(-side * u * 0.75).translate(x, y, 0), (_x, _y, _z, c) => c.copy(RUST).lerp(PALE, 0.18 + (k % 3) * 0.07)));
  }
  return mergeGeometries(parts);
}

function blade(length: number, wide: number, out: number, lift: number, side: number): THREE.BufferGeometry {
  const nu = 14, nv = 22, pos: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = j / nv, u = (i / nu) * 2 - 1, w = wide * Math.pow(Math.sin(Math.PI * (0.08 + 0.87 * v ** 0.8)), 0.7), l = v * length, a = Math.cos(out), b = Math.sin(out), px = u * w;
    pos.push(side * (px * a + l * b), l * lift + 0.12 * (1 - u * u) - 0.1 * v, px * b - l * a); uvs.push(u * 3 + 20, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  return skin(g, (x, y, z, c) => { const n = fbm(x * 0.7 + 50, z * 0.7 + 50, 3, 81), e = clamp(Math.hypot(x, z) / 6); c.copy(BACK).lerp(BLOT, smooth(0.45, 0.65, n) * 0.6).lerp(RUST, e * 0.55).lerp(PALE, smooth(0.8, 1, e) * 0.35); });
}

function tail(): THREE.BufferGeometry {
  const parts = [blade(2.6, 0.75, 0, 0.12, 1), skin(new THREE.SphereGeometry(1, 24, 16).scale(1.0, 0.55, 1.3), hide(0.55, REAR))];
  for (const s of [1, -1]) [[4.6, 1.15, 0.42, 0.34], [4.9, 1.2, 0.78, 0.46], [4.3, 1.1, 1.12, 0.56]].slice(0, ANOMALOCARIS.tailBladePairs.value).forEach(([l, w, o, up], i) => parts.push(blade(l, w, o, up, s).translate(s * 0.35, 0.1, 0.9 - i * 0.55 + 0.4)));
  return mergeGeometries(parts);
}

function head(): THREE.BufferGeometry {
  const parts = [skin(new THREE.SphereGeometry(1, 56, 36).scale(2.85, 1.75, 3.6).translate(0, 0, 13.0 - NECK), hide(1.6, 13))];
  // Head plates: an oval shield on top and one plate on each side.
  const shield = new THREE.SphereGeometry(1, 56, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(2.25, 0.62, 2.2).rotateX(0.12).translate(0, 1.42, 13.6 - NECK);
  parts.push(skin(shield, (x, _y, z, c) => c.copy(RUST).lerp(BLOT, smooth(0.4, 0.7, fbm(x * 1.1 + 30, z * 1.1 + 30, 4, 91)) * 0.8).lerp(PALE, smooth(0.86, 1, Math.hypot(x / 2.25, (z - 13.6 + NECK) / 2.2)) * 0.5)));
  for (const s of [1, -1]) parts.push(skin(new THREE.SphereGeometry(1, 30, 20).scale(0.3, 1.0, 1.7).rotateY(s * 0.28).translate(s * 2.62, -0.35, 13.2 - NECK), (x, _y, z, c) => c.copy(RUST).lerp(BLOT, fbm(x * 1.3 + 8, z * 1.3 + 8, 3, 95) * 0.8)));
  // Mouth: a ring of plates underneath, three of them larger, around a small opening.
  for (let i = 0; i < 30; i++) {
    const q = (i / 30) * Math.PI * 2, big = i % 10 === 0, l = big ? 1.25 : 0.85 + (i % 2) * 0.12;
    parts.push(skin(new THREE.CapsuleGeometry(big ? 0.21 : 0.13, l, 4, 8).rotateZ(Math.PI / 2 - 0.22).translate(0.38 + l / 2 + 0.1, -0.12, 0).rotateY(q).translate(0, -1.72, 12.9 - NECK), (_x, _y, _z, c) => c.copy(PALE).lerp(BLOT, 0.35)));
  }
  for (const s of [1, -1]) parts.push(skin(new THREE.CylinderGeometry(0.42, 0.62, 2.3, 16).rotateZ(s * -1.25).translate(s * 3.25, 0.72, 12.6 - NECK), hide(1, 13)));
  return mergeGeometries(parts);
}

/** One front-limb segment along +x, unit length, with a pair of long spines below that carry smaller spines. */
function podomere(spine: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.5 * (0.8 + 0.22 * Math.sin(Math.PI * t) + 0.14 * smooth(0.75, 0.95, t)) * (i % 8 === 0 ? 0.6 : 1), t)); }
  const parts = [skin(new THREE.LatheGeometry(pts, 18).rotateZ(-Math.PI / 2).scale(1, 1, 0.62), (x, y, _z, c) => c.copy(RUST).lerp(PALE, 0.25 + 0.4 * smooth(0.2, -0.5, y)).lerp(BLOT, 0.7 * smooth(0.82, 0.98, x)))];
  const bone = (_x: number, y: number, _z: number, c: THREE.Color) => c.copy(PALE).lerp(BLOT, 0.55 * smooth(-0.5, -0.5 - spine, y));
  for (const s of [1, -1]) {
    parts.push(skin(new THREE.ConeGeometry(0.085, spine, 7).rotateZ(Math.PI).translate(0, -spine / 2, 0).rotateZ(0.22).rotateX(s * 0.2).translate(0.5, -0.4, s * 0.16), bone));
    for (let k = 1; k <= 3; k++) for (const d of [1, -1]) parts.push(skin(new THREE.ConeGeometry(0.032, spine * 0.3, 5).rotateZ(Math.PI).translate(0, -spine * 0.15, 0).rotateZ(d * 0.8).translate(0.5 + spine * k * 0.05, -0.4 - spine * k * 0.23, s * (0.16 + spine * k * 0.045)), bone));
  }
  return mergeGeometries(parts);
}

function eyeball(side: number): THREE.BufferGeometry {
  const r = ANOMALOCARIS.eyeWidth.value / 2, g = new THREE.SphereGeometry(r, 64, 44).scale(0.82, 0.92, 1.05).translate(side * 4.55, 1.12, 12.75 - NECK);
  return skin(g, (x, y, z, c) => { const a = Math.atan2(y - 1.12, z - 12.75 + NECK), l = 0.5 + 0.5 * Math.sin(a * 60) * Math.sin(x * 26); c.setRGB(0.05 + 0.03 * l, 0.022 + 0.018 * l, 0.012 + 0.01 * l); });
}

let shapes: { rings: THREE.BufferGeometry[]; head: THREE.BufferGeometry; tail: THREE.BufferGeometry; long: THREE.BufferGeometry; short: THREE.BufferGeometry; eyes: THREE.BufferGeometry } | null = null;
const build = () => (shapes ??= { rings: Array.from({ length: N }, (_, i) => ring(i)), head: head(), tail: tail(), long: podomere(1.55), short: podomere(0.95), eyes: mergeGeometries([eyeball(1), eyeball(-1)]) });

export interface Stance { position: THREE.Vector3; yaw: number; pitch: number; turn: number; size: number; phase: number; effort: number }

export class Radiodont {
  readonly group = new THREE.Group();
  /** 0: limbs held ready, 1: curled shut around prey. `reach` stretches them forwards for speed. */
  grab = 0; reach = 0; readonly soft = uniform(0);
  private parts: { node: THREE.Group; z: number }[] = []; private limbs: THREE.InstancedMesh[] = []; private flaps: THREE.Mesh; /** The front half bends into a turn, and the rest follows a little later. */ private bend = new Follow(); private rear = new Follow(); private arch = new Follow(); private roll = new Follow(); private power = new Follow(); /** The curl of the front limbs at the root and at the tip, which trails behind. */ private curl = 0.13; private tip = 0.13; private lift = 0.3; private wide = 0.13; private fresh = true; private view = { seen: true }; private behind = false; private now = { phase: 0, bend: 0, rear: 0, roll: 0, power: 0, climb: 0, steers: 0 };
  private readonly nu = 9; private readonly nv = 6;

  constructor(texSize: number) {
    const S = build(), hide = this.material(texSize, 0.5), shine = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.1, ior: EYE });
    const add = (g: THREE.BufferGeometry, z: number, m: THREE.Material = hide) => { const node = new THREE.Group(), mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; node.add(mesh); this.group.add(node); this.parts.push({ node, z }); return node; };
    const front = add(S.head, NECK), eyes = new THREE.Mesh(S.eyes, shine); eyes.castShadow = true; front.add(eyes);
    S.rings.forEach((g, i) => add(g, NECK - (i + 0.5) * SEG)); add(S.tail, REAR, this.material(texSize, 0.5, THREE.DoubleSide));
    for (const g of [S.long, S.short]) { const m = new THREE.InstancedMesh(g, hide, JOINTS); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.limbs.push(m); front.add(m); }

    const total = (N + NECK_FLAPS) * 2, row = this.nu + 1, each = row * (this.nv + 1), col = new Float32Array(total * each * 3), uvs = new Float32Array(total * each * 2), idx: number[] = [], c = new THREE.Color();
    for (let f = 0; f < total; f++) for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) {
      const n = f * each + j * row + i, u = i / this.nu, v = j / this.nv, spot = fbm(u * 3 + f * 1.7 + 20, v * 2 + 20, 3, 97);
      c.copy(BACK).lerp(BLOT, smooth(0.45, 0.65, spot) * 0.7).lerp(RUST, 0.6 * u * u).lerp(PALE, 0.55 * smooth(0.82, 1, u)); col.set([c.r, c.g, c.b], n * 3); uvs.set([u, v], n * 2);
      if (i < this.nu && j < this.nv) { const a = n, b = n + 1, d = n + row, e = d + 1; if (f % 2) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * each * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(total * each * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx);
    const web = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.5, ior: SOFT, side: THREE.DoubleSide });
    const ray = smoothstep(0.55, 1, sin(uv().y.mul(58)).abs()).mul(smoothstep(0.98, 0.5, uv().x)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(1.6);
    const tone = mix(vertexColor().rgb.mul(mix(float(1), float(0.55), ray)), vec3(0.62, 0.52, 0.42), this.soft.mul(0.7));
    web.colorNode = vec4(tone, 1); web.emissiveNode = tone.mul(uv().x.mul(0.22).add(0.04)).add(tone.mul(rim).mul(0.25)); // thin flaps glow a little against the light
    this.flaps = new THREE.Mesh(g, web); this.flaps.castShadow = this.flaps.receiveShadow = true; this.flaps.frustumCulled = false; this.group.add(this.flaps);
    this.view = jointed(this.group, this.group, HALF * 2.2, HALF * 1.3, () => { if (this.behind) this.shape(); });
  }

  private material(size: number, rough: number, side: THREE.Side = THREE.FrontSide): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, side, ior: SOFT }), t = texture(cuticleTexture(size), uv().mul(2)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(3);
    const tone = mix(vertexColor().rgb.mul(t.a.mul(0.7).add(0.65)).mul(hollow(t.b, 0.7)), vec3(0.62, 0.52, 0.42), this.soft.mul(0.7));
    m.roughnessNode = t.a.mul(-0.2).add(rough + 0.12); m.colorNode = vec4(tone, 1); m.emissiveNode = tone.mul(rim).mul(0.3); return m;
  }

  /** Where the limbs close, in world space. */
  mouth(out: THREE.Vector3): THREE.Vector3 { return this.group.localToWorld(out.set(0, -4.3, HALF - 0.2)); } // inside the loop that they curl into

  pose(dt: number, s: Stance): void {
    if (this.fresh) { this.fresh = false; this.power.set(s.effort); } // nothing here ever changes from one frame to the next, however suddenly its owner makes up its mind
    const lean = clamp(s.turn * 0.035, -0.05, 0.05), bend = this.bend.to(lean, 8, dt), rear = this.rear.to(bend * 1.1, 6, dt), roll = this.roll.to(clamp(-s.turn * 0.42, -0.6, 0.6), 7, dt), power = this.power.to(s.effort, 7, dt), climb = this.arch.to(0.008 * Math.sin(s.phase * 0.5) + clamp(s.pitch, -0.6, 0.6) * 0.006, 6, dt), steers = bend / 0.035;
    watch.see?.(this, 0, { x: s.position.x, y: s.position.y, z: s.position.z, length: s.size * HALF * 2, yaw: s.yaw, pitch: s.pitch, phase: s.phase, effort: power, act: this.grab, bend: bend * 10, roll });
    const g = this.group; g.position.copy(s.position); g.scale.setScalar(s.size); g.rotation.set(-s.pitch, s.yaw, roll, 'YXZ'); g.updateMatrixWorld(true);
    this.now = { phase: s.phase, bend, rear, roll, power, climb, steers };
    // Front limbs: a chain that bends the same way at every joint. The tips follow the roots, so that they whip shut and unroll.
    this.curl = damp(this.curl, lerp(lerp(0.13, 0.035, this.reach), 0.36, this.grab), 22, dt); this.tip = damp(this.tip, this.curl, 14, dt); this.lift = damp(this.lift, lerp(0.32, 0.05, this.reach), 9, dt); this.wide = damp(this.wide, lerp(0.13, -0.035, this.grab), 22, dt);
    if (this.view.seen) this.shape(); else this.behind = true;
  }
  /** Puts every part where it belongs. Out of view it is left for later. */
  private shape(): void {
    this.behind = false; const s = this.now, { bend, rear, roll, power, climb, steers } = s;
    const cx = (z: number) => ((z > 0 ? bend : rear) * z * z) / 2, cy = (z: number) => (climb * z * z) / 2, turn = (z: number) => (z > 0 ? bend : rear) * z;
    for (const p of this.parts) { p.node.position.set(cx(p.z), cy(p.z), p.z); p.node.rotation.set(-climb * p.z, turn(p.z), 0); }
    // The fan at the end is its rudder: it swings further into the turn than the body, and stays more level.
    const fan = this.parts[this.parts.length - 1].node.rotation; fan.z = roll * -0.5; fan.y -= rear * 5;

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
    for (const side of [1, -1]) {
      let a = this.lift + 0.05 * Math.sin(s.phase * 0.4 + side), x = 1.15 * side, y = -0.75, z = 16.0 - NECK; const spread = side * this.wide;
      for (let i = 0; i < JOINTS; i++) {
        const l = i === 0 ? 2.0 : lerp(1.25, 0.5, i / (JOINTS - 1)), w = lerp(1.25, 0.26, (i / (JOINTS - 1)) ** 0.85);
        // Local +x runs along the limb; bending turns it down and then back towards the mouth.
        q.setFromEuler(e.set(0, -Math.PI / 2 + spread, 0, 'YXZ')); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a));
        this.limbs[i % 2].setMatrixAt((i >> 1) + (side > 0 ? 0 : JOINTS / 2), m.compose(at.set(x, y, z), q, size.set(l * 1.06, w, w)));
        const f = new THREE.Vector3(l, 0, 0).applyQuaternion(q); x += f.x; y += f.y; z += f.z; a += lerp(this.curl, this.tip, i / (JOINTS - 1)) * (i === 0 ? 0.4 : 1);
      }
    }
    for (const l of this.limbs) l.instanceMatrix.needsUpdate = true;

    // Side flaps: every pair a little later than the one in front, so that a wave runs down the body.
    const P = this.flaps.geometry.attributes.position as THREE.BufferAttribute, A = P.array as Float32Array; let n = 0;
    for (let k = -NECK_FLAPS; k < N; k++) for (const side of [1, -1]) {
      const L = flapSpan(k), z0 = NECK - (k + 0.35) * SEG * (k < 0 ? 0.75 : 1), w = core(clamp(z0, REAR, NECK)) * (k < 0 ? 0.93 : 0.94), chord = k < 0 ? 1.5 : SEG * lerp(1.95, 1.5, k / N), beat = lerp(0.12, 0.34, power) * (k < 0 ? 0.6 : 1), steer = 1 + clamp(steers * side * -0.25, -0.5, 0.5);
      for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) {
        const u = i / this.nu, v = j / this.nv, wave = s.phase - k * 0.52 - u * 0.8 - v * 0.7, z = z0 - 0.42 * u * L * (0.4 + 0.6 * u) - (v - 0.15) * chord * (1 - 0.82 * u ** 2.4), x = side * (w + u * L), lift = Math.sin(wave) * beat * steer * u * (0.55 + 0.45 * u) * L * 1.25 + 0.1 - 0.28 * v * (1 - u) - 0.1 * u * L * 0.3;
        const t = turn(z0), dz = z - z0; A[n++] = x * Math.cos(t) + Math.sin(t) * dz + cx(z0); A[n++] = lift + cy(z0); A[n++] = z0 + dz * Math.cos(t) - x * Math.sin(t);
      }
    }
    P.needsUpdate = true;
    // Normals straight from each flap's grid, which is much quicker than the general routine.
    const Q = this.flaps.geometry.attributes.normal as THREE.BufferAttribute, B = Q.array as Float32Array, row = this.nu + 1, rows = this.nv + 1, each = row * rows; n = 0;
    for (let f = 0; f < A.length / 3 / each; f++) for (let j = 0; j < rows; j++) for (let i = 0; i < row; i++) {
      const o = f * each, l = (o + j * row + Math.max(0, i - 1)) * 3, r = (o + j * row + Math.min(this.nu, i + 1)) * 3, u = (o + Math.max(0, j - 1) * row + i) * 3, d = (o + Math.min(this.nv, j + 1) * row + i) * 3, sign = f % 2 ? -1 : 1;
      const ax = A[r] - A[l], ay = A[r + 1] - A[l + 1], az = A[r + 2] - A[l + 2], bx = A[d] - A[u], by = A[d + 1] - A[u + 1], bz = A[d + 2] - A[u + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = sign / (Math.hypot(x, y, z) || 1);
      B[n++] = x * k; B[n++] = y * k; B[n++] = z * k;
    }
    Q.needsUpdate = true;
  }
}

export const anomalocarisFins: Fins = { cruise: ANOMALOCARIS.cruise.value, dash: ANOMALOCARIS.dash.value, turn: 1.35, climb: 11, keel: 4.2, ceiling: 70, dashTime: 2.4, rest: 5, bulk: { front: 21, back: 19, wide: 8, tall: 3.2 } };
export { HALF as ANOMALOCARIS_HALF };
